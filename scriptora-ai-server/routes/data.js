import express from "express";
import { ObjectId } from "mongodb";
import sanitizeHtml from "sanitize-html";
import { getDatabase, getFilesBucket } from "../db.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";

const router = express.Router();
const maxTitleLength = 160;
const maxSlugLength = 180;
const maxContentLength = 100000;
const maxCommentLength = 3000;
const richTextOptions = {
  allowedTags: [
    ...sanitizeHtml.defaults.allowedTags,
    "img",
    "h1",
    "h2",
    "h3",
    "h4",
    "u",
    "s",
    "del",
    "ins",
    "figure",
    "figcaption",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "pre",
    "code",
  ],
  allowedAttributes: {
    ...sanitizeHtml.defaults.allowedAttributes,
    a: ["href", "name", "target", "rel"],
    img: ["src", "alt", "title", "width", "height"],
    th: ["colspan", "rowspan"],
    td: ["colspan", "rowspan"],
    code: ["class"],
    pre: ["class"],
  },
  allowedSchemes: ["http", "https", "mailto"],
};

function cleanRichText(value) {
  return sanitizeHtml(value, richTextOptions);
}

function documentView(document, kind = "document") {
  if (!document) return null;
  const { _id, createdAt, updatedAt, ...fields } = document;
  return {
    ...fields,
    $id: kind === "post" ? document.slug : _id.toString(),
    ...(createdAt && { $createdAt: createdAt.toISOString() }),
    ...(updatedAt && { $updatedAt: updatedAt.toISOString() }),
  };
}

function findPostFilter(id) {
  return ObjectId.isValid(id)
    ? { $or: [{ _id: new ObjectId(id) }, { slug: id }] }
    : { slug: id };
}

function documentsResponse(documents, kind) {
  const views = documents.map((document) => documentView(document, kind));
  return { documents: views, total: views.length };
}

function requireOwner(user, ownerId) {
  return ownerId === user._id.toString();
}

async function ensureOwnedImage(fileId, userId, kind) {
  if (!ObjectId.isValid(fileId)) {
    const error = new Error("Choose a valid uploaded image.");
    error.status = 400;
    throw error;
  }
  const [file] = await getFilesBucket().find({ _id: new ObjectId(fileId) }).toArray();
  if (file?.metadata?.ownerId !== userId || file.metadata.kind !== kind) {
    const error = new Error("The selected image is not available to this account.");
    error.status = 400;
    throw error;
  }
}

async function ensureActivePost(postId) {
  const post = await posts().findOne({ slug: postId, status: "active" }, { projection: { _id: 1 } });
  if (!post) {
    const error = new Error("Story not found.");
    error.status = 404;
    throw error;
  }
}

function userView(user) {
  return {
    $id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatar: user.avatar || null,
    bio: user.bio || "",
    role: user.role || "user",
    $createdAt: user.createdAt?.toISOString?.() || null,
  };
}

async function createNotification({ recipientId, actorId, actorName, type, postId = null, postTitle = null }) {
  if (!recipientId || recipientId === actorId) return;
  await getDatabase().collection("notifications").insertOne({
    recipientId,
    actorId,
    actorName,
    type,
    postId,
    postTitle,
    read: false,
    createdAt: new Date(),
  });
}

const posts = () => getDatabase().collection("posts");

router.get("/posts/featured", async (_req, res) => {
  const documents = await posts()
    .find({ status: "active", featured: true })
    .sort({ createdAt: -1 })
    .limit(6)
    .toArray();
  return res.json(documentsResponse(documents, "post"));
});

router.get("/writers/popular", async (_req, res) => {
  const writers = await posts().aggregate([
    { $match: { status: "active", userId: { $exists: true, $ne: "" } } },
    {
      $group: {
        _id: "$userId",
        authorName: { $first: "$authorName" },
        authorAvatar: { $first: "$authorAvatar" },
        publishedCount: { $sum: 1 },
      },
    },
    { $sort: { publishedCount: -1, authorName: 1 } },
    { $limit: 5 },
  ]).toArray();
  return res.json({
    documents: writers.map(({ _id, ...writer }) => ({ userId: _id, ...writer })),
    total: writers.length,
  });
});

router.get("/posts/by-user/:userId", requireAuth, async (req, res) => {
  const filter = { userId: req.params.userId };
  if (!requireOwner(req.user, req.params.userId)) filter.status = "active";
  const documents = await posts().find(filter).sort({ createdAt: -1 }).toArray();
  return res.json(documentsResponse(documents, "post"));
});

router.get("/posts", async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 50));
  const search = String(req.query.search || "").trim().slice(0, 200);
  const category = String(req.query.category || "").trim().slice(0, 60);
  const sort = String(req.query.sort || "latest");
  const filter = { status: "active" };
  if (category && category !== "All") filter.category = category;
  if (search) {
    filter.$text = { $search: search };
  }

  const sortBy = sort === "oldest"
    ? { createdAt: 1 }
    : sort === "popular"
      ? { views: -1, createdAt: -1 }
      : sort === "trending"
        ? { views: -1, createdAt: -1 }
        : { createdAt: -1 };

  const [documents, total] = await Promise.all([
    posts().find(filter).sort(sortBy).skip((page - 1) * limit).limit(limit).toArray(),
    posts().countDocuments(filter),
  ]);
  return res.json({
    ...documentsResponse(documents, "post"),
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  });
});

router.get("/posts/:id/engagement", optionalAuth, async (req, res) => {
  const post = await posts().findOne(findPostFilter(req.params.id));
  if (!post || (post.status !== "active" && post.userId !== req.user?._id.toString())) {
    return res.status(404).json({ error: "Story not found." });
  }

  const postId = post.slug;
  const userId = req.user?._id.toString();
  const [total, like] = await Promise.all([
    getDatabase().collection("likes").countDocuments({ postId }),
    userId
      ? getDatabase().collection("likes").findOne({ postId, userId })
      : null,
  ]);
  return res.json({ total, liked: Boolean(like), likeId: like?._id.toString() || null });
});

router.get("/posts/:id", optionalAuth, async (req, res) => {
  const post = await posts().findOne(findPostFilter(req.params.id));
  if (!post || (post.status !== "active" && post.userId !== req.user?._id.toString())) {
    return res.status(404).json({ error: "Story not found." });
  }
  if (post.status === "active") {
    await posts().updateOne({ _id: post._id }, { $inc: { views: 1 } });
  }
  return res.json(documentView(
    post.status === "active" ? { ...post, views: (post.views || 0) + 1 } : post,
    "post",
  ));
});

router.post("/posts", requireAuth, async (req, res) => {
  const { title, slug, content, featuredImage, status, category, type, featured, subtitle, tags, metaTitle, metaDescription } = req.body || {};
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.trim().length > maxTitleLength ||
    typeof slug !== "string" ||
    !/^[a-zA-Z0-9_-]+$/.test(slug) ||
    slug.length > maxSlugLength ||
    typeof content !== "string" ||
    !content.trim() ||
    content.length > maxContentLength
  ) {
    return res.status(400).json({ error: "Enter a valid title, slug, and story content." });
  }
  if (!["active", "inactive"].includes(status)) {
    return res.status(400).json({ error: "Story status must be active or inactive." });
  }
  if (typeof featuredImage !== "string" || !featuredImage) {
    return res.status(400).json({ error: "A featured image is required." });
  }
  if (
    (category !== undefined && (typeof category !== "string" || category.length > 60)) ||
    (type !== undefined && (typeof type !== "string" || type.length > 60)) ||
    (featured !== undefined && typeof featured !== "boolean") ||
    (subtitle !== undefined && (typeof subtitle !== "string" || subtitle.length > 240)) ||
    (metaTitle !== undefined && (typeof metaTitle !== "string" || metaTitle.length > 160)) ||
    (metaDescription !== undefined && (typeof metaDescription !== "string" || metaDescription.length > 320)) ||
    (tags !== undefined && (!Array.isArray(tags) || tags.length > 12 || tags.some((tag) => typeof tag !== "string" || tag.length > 40)))
  ) {
    return res.status(400).json({ error: "Story metadata is invalid." });
  }

  const safeContent = cleanRichText(content);
  if (!safeContent.trim()) {
    return res.status(400).json({ error: "Story content must include readable text or images." });
  }
  await ensureOwnedImage(featuredImage, req.user._id.toString(), "post");

  const now = new Date();
  const post = {
    title: title.trim(),
    slug: slug.trim(),
    content: safeContent,
    featuredImage,
    status,
    category: (category || "").trim(),
    type: (type || "Story").trim(),
    userId: req.user._id.toString(),
    authorName: req.user.name,
    authorAvatar: req.user.avatar || null,
    featured: Boolean(featured),
    subtitle: (subtitle || "").trim(),
    tags: Array.isArray(tags) ? [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))] : [],
    metaTitle: (metaTitle || "").trim(),
    metaDescription: (metaDescription || "").trim(),
    createdAt: now,
    updatedAt: now,
  };
  const result = await posts().insertOne(post);
  post._id = result.insertedId;
  return res.status(201).json(documentView(post, "post"));
});

router.put("/posts/:id", requireAuth, async (req, res) => {
  const current = await posts().findOne(findPostFilter(req.params.id));
  if (!current || !requireOwner(req.user, current.userId)) {
    return res.status(404).json({ error: "Story not found." });
  }

  const fields = ["title", "content", "featuredImage", "status", "category", "type", "featured", "subtitle", "tags", "metaTitle", "metaDescription"];
  const updates = Object.fromEntries(
    fields.filter((field) => req.body?.[field] !== undefined).map((field) => [field, req.body[field]]),
  );
  if (!Object.keys(updates).length) {
    return res.status(400).json({ error: "No story updates were provided." });
  }
  if (updates.status !== undefined && !["active", "inactive"].includes(updates.status)) {
    return res.status(400).json({ error: "Story status must be active or inactive." });
  }
  if (updates.title !== undefined) {
    if (typeof updates.title !== "string" || !updates.title.trim() || updates.title.trim().length > maxTitleLength) {
      return res.status(400).json({ error: "Enter a valid story title." });
    }
    updates.title = updates.title.trim();
  }
  if (updates.content !== undefined) {
    if (typeof updates.content !== "string" || updates.content.length > maxContentLength) {
      return res.status(400).json({ error: "Story content is invalid or too long." });
    }
    updates.content = cleanRichText(updates.content);
    if (!updates.content.trim()) {
      return res.status(400).json({ error: "Story content must include readable text or images." });
    }
  }
  if (updates.category !== undefined && (typeof updates.category !== "string" || updates.category.length > 60)) {
    return res.status(400).json({ error: "Story category is invalid." });
  }
  if (updates.type !== undefined && (typeof updates.type !== "string" || updates.type.length > 60)) {
    return res.status(400).json({ error: "Story type is invalid." });
  }
  if (updates.featured !== undefined && typeof updates.featured !== "boolean") {
    return res.status(400).json({ error: "Featured must be a boolean." });
  }
  if (updates.subtitle !== undefined && (typeof updates.subtitle !== "string" || updates.subtitle.length > 240)) {
    return res.status(400).json({ error: "Subtitle is invalid." });
  }
  if (updates.tags !== undefined) {
    if (!Array.isArray(updates.tags) || updates.tags.length > 12 || updates.tags.some((tag) => typeof tag !== "string" || tag.length > 40)) {
      return res.status(400).json({ error: "Tags are invalid." });
    }
    updates.tags = [...new Set(updates.tags.map((tag) => tag.trim()).filter(Boolean))];
  }
  if (updates.metaTitle !== undefined && (typeof updates.metaTitle !== "string" || updates.metaTitle.length > 160)) {
    return res.status(400).json({ error: "SEO title is invalid." });
  }
  if (updates.metaDescription !== undefined && (typeof updates.metaDescription !== "string" || updates.metaDescription.length > 320)) {
    return res.status(400).json({ error: "Meta description is invalid." });
  }
  if (updates.featuredImage !== undefined && updates.featuredImage !== null && typeof updates.featuredImage !== "string") {
    return res.status(400).json({ error: "Featured image is invalid." });
  }
  if (updates.featuredImage) {
    await ensureOwnedImage(updates.featuredImage, req.user._id.toString(), "post");
  }

  await posts().updateOne({ _id: current._id }, { $set: { ...updates, updatedAt: new Date() } });
  return res.json(documentView({ ...current, ...updates, updatedAt: new Date() }, "post"));
});

router.patch("/posts/:id/featured", requireAuth, async (req, res) => {
  const current = await posts().findOne(findPostFilter(req.params.id));
  if (!current || !requireOwner(req.user, current.userId)) {
    return res.status(404).json({ error: "Story not found." });
  }
  if (typeof req.body?.featured !== "boolean") {
    return res.status(400).json({ error: "Featured must be a boolean." });
  }
  const featured = req.body.featured;
  await posts().updateOne({ _id: current._id }, { $set: { featured, updatedAt: new Date() } });
  return res.json(documentView({ ...current, featured, updatedAt: new Date() }, "post"));
});

router.delete("/posts/:id", requireAuth, async (req, res) => {
  const current = await posts().findOne(findPostFilter(req.params.id));
  if (!current || !requireOwner(req.user, current.userId)) {
    return res.status(404).json({ error: "Story not found." });
  }

  const database = getDatabase();
  const postId = current.slug;
  await Promise.all([
    posts().deleteOne({ _id: current._id }),
    database.collection("likes").deleteMany({ postId }),
    database.collection("bookmarks").deleteMany({ postId }),
    database.collection("comments").deleteMany({ postId }),
  ]);
  return res.json({ success: true });
});

router.patch("/users/me", requireAuth, async (req, res) => {
  const updates = {};
  if (req.body?.bio !== undefined) {
    if (typeof req.body.bio !== "string" || req.body.bio.trim().length > 500) {
      return res.status(400).json({ error: "Bio must be 500 characters or fewer." });
    }
    updates.bio = req.body.bio.trim();
  }
  if (req.body?.name !== undefined) {
    if (typeof req.body.name !== "string") {
      return res.status(400).json({ error: "Name must be between 1 and 80 characters." });
    }
    const name = req.body.name.trim();
    if (!name || name.length > 80) return res.status(400).json({ error: "Name must be between 1 and 80 characters." });
    updates.name = name;
  }
  if (req.body?.avatar !== undefined) {
    if (req.body.avatar !== null && typeof req.body.avatar !== "string") {
      return res.status(400).json({ error: "Choose a valid uploaded avatar." });
    }
    updates.avatar = req.body.avatar || null;
    if (updates.avatar) {
      await ensureOwnedImage(updates.avatar, req.user._id.toString(), "avatar");
    }
  }
  if (!Object.keys(updates).length) {
    return res.status(400).json({ error: "No profile updates were provided." });
  }

  await getDatabase().collection("users").updateOne({ _id: req.user._id }, { $set: updates });
  const user = { ...req.user, ...updates };
  await posts().updateMany(
    { userId: req.user._id.toString() },
    { $set: { ...(updates.name && { authorName: updates.name }), ...(updates.avatar !== undefined && { authorAvatar: updates.avatar }) } },
  );
  return res.json({ user: userView(user) });
});

router.get("/likes", requireAuth, async (req, res) => {
  const filter = { userId: req.user._id.toString() };
  if (req.query.postId) filter.postId = String(req.query.postId);
  const documents = await getDatabase().collection("likes").find(filter).sort({ createdAt: -1 }).toArray();
  return res.json(documentsResponse(documents));
});

router.post("/likes", requireAuth, async (req, res) => {
  const postId = String(req.body?.postId || "");
  if (!postId) return res.status(400).json({ error: "Story id is required." });
  const post = await posts().findOne({ slug: postId, status: "active" });
  if (!post) {
    const error = new Error("Story not found.");
    error.status = 404;
    throw error;
  }
  const result = await getDatabase().collection("likes").updateOne(
    { postId, userId: req.user._id.toString() },
    { $setOnInsert: { postId, userId: req.user._id.toString(), createdAt: new Date() } },
    { upsert: true },
  );
  const like = await getDatabase().collection("likes").findOne({
    postId,
    userId: req.user._id.toString(),
  });
  if (result.upsertedCount) {
    await createNotification({
      recipientId: post.userId,
      actorId: req.user._id.toString(),
      actorName: req.user.name,
      type: "like",
      postId,
      postTitle: post.title,
    });
  }
  return res.status(result.upsertedCount ? 201 : 200).json(documentView(like));
});

router.delete("/likes/:id", requireAuth, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Like not found." });
  const result = await getDatabase().collection("likes").deleteOne({
    _id: new ObjectId(req.params.id),
    userId: req.user._id.toString(),
  });
  if (!result.deletedCount) return res.status(404).json({ error: "Like not found." });
  return res.json({ success: true });
});

router.get("/comments", async (req, res) => {
  const postId = String(req.query.postId || "");
  if (!postId) return res.status(400).json({ error: "Story id is required." });
  await ensureActivePost(postId);
  const documents = await getDatabase().collection("comments")
    .find({ postId })
    .sort({ createdAt: 1 })
    .toArray();
  return res.json(documentsResponse(documents));
});

router.post("/comments", requireAuth, async (req, res) => {
  const postId = typeof req.body?.postId === "string" ? req.body.postId : "";
  const comment = typeof req.body?.comment === "string" ? req.body.comment.trim() : "";
  const parentCommentId = typeof req.body?.parentCommentId === "string" ? req.body.parentCommentId : null;
  if (!postId || !comment || comment.length > maxCommentLength) {
    return res.status(400).json({ error: "Story id and a comment under 3000 characters are required." });
  }
  const post = await posts().findOne({ slug: postId, status: "active" });
  if (!post) {
    const error = new Error("Story not found.");
    error.status = 404;
    throw error;
  }
  if (parentCommentId && !ObjectId.isValid(parentCommentId)) {
    return res.status(400).json({ error: "The reply target is invalid." });
  }
  const document = {
    postId,
    userId: req.user._id.toString(),
    authorName: req.user.name,
    comment,
    ...(parentCommentId && { parentCommentId }),
    createdAt: new Date(),
  };
  const result = await getDatabase().collection("comments").insertOne(document);
  document._id = result.insertedId;
  await createNotification({
    recipientId: post.userId,
    actorId: req.user._id.toString(),
    actorName: req.user.name,
    type: parentCommentId ? "reply" : "comment",
    postId,
    postTitle: post.title,
  });
  return res.status(201).json(documentView(document));
});

router.patch("/comments/:id", requireAuth, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Comment not found." });
  const comment = typeof req.body?.comment === "string" ? req.body.comment.trim() : "";
  if (!comment || comment.length > maxCommentLength) {
    return res.status(400).json({ error: "Comment must contain 1 to 3000 characters." });
  }
  const result = await getDatabase().collection("comments").findOneAndUpdate(
    { _id: new ObjectId(req.params.id), userId: req.user._id.toString() },
    { $set: { comment, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!result) return res.status(404).json({ error: "Comment not found." });
  return res.json(documentView(result));
});

router.delete("/comments/:id", requireAuth, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Comment not found." });
  const database = getDatabase();
  const result = await database.collection("comments").deleteOne({
    _id: new ObjectId(req.params.id),
    userId: req.user._id.toString(),
  });
  if (!result.deletedCount) return res.status(404).json({ error: "Comment not found." });
  await database.collection("comments").deleteMany({ parentCommentId: req.params.id });
  return res.json({ success: true });
});

router.get("/bookmarks", requireAuth, async (req, res) => {
  const filter = { userId: req.user._id.toString() };
  if (req.query.postId) filter.postId = String(req.query.postId);
  const documents = await getDatabase().collection("bookmarks")
    .find(filter)
    .sort({ createdAt: -1 })
    .toArray();
  return res.json(documentsResponse(documents));
});

router.post("/bookmarks", requireAuth, async (req, res) => {
  const postId = String(req.body?.postId || "");
  if (!postId) return res.status(400).json({ error: "Story id is required." });
  await ensureActivePost(postId);
  const result = await getDatabase().collection("bookmarks").updateOne(
    { postId, userId: req.user._id.toString() },
    { $setOnInsert: { postId, userId: req.user._id.toString(), createdAt: new Date() } },
    { upsert: true },
  );
  const bookmark = await getDatabase().collection("bookmarks").findOne({
    postId,
    userId: req.user._id.toString(),
  });
  return res.status(result.upsertedCount ? 201 : 200).json(documentView(bookmark));
});

router.delete("/bookmarks/:id", requireAuth, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Bookmark not found." });
  const result = await getDatabase().collection("bookmarks").deleteOne({
    _id: new ObjectId(req.params.id),
    userId: req.user._id.toString(),
  });
  if (!result.deletedCount) return res.status(404).json({ error: "Bookmark not found." });
  return res.json({ success: true });
});

router.get("/follows", requireAuth, async (req, res) => {
  const database = getDatabase();
  if (req.query.followingId) {
    const followingId = String(req.query.followingId);
    if (!requireOwner(req.user, followingId)) return res.status(403).json({ error: "You can only view your own followers." });
    const documents = await database.collection("follows").find({ followingId }).sort({ createdAt: -1 }).toArray();
    const results = await Promise.all(documents.map(async (follow) => {
      const follower = await database.collection("users").findOne({ _id: new ObjectId(follow.followerId) });
      return { ...follow, followerName: follower?.name || "user" };
    }));
    return res.json(documentsResponse(results));
  }
  if (req.query.followerId) {
    const followerId = String(req.query.followerId);
    if (!requireOwner(req.user, followerId)) return res.status(403).json({ error: "You can only view users you follow." });
    const documents = await database.collection("follows").find({ followerId }).sort({ createdAt: -1 }).toArray();
    return res.json(documentsResponse(documents));
  }
  return res.status(400).json({ error: "A followerId or followingId is required." });
});

router.get("/follows/check", requireAuth, async (req, res) => {
  const followingId = String(req.query.followingId || "");
  if (!followingId) return res.status(400).json({ error: "User id is required." });
  const follow = await getDatabase().collection("follows").findOne({
    followerId: req.user._id.toString(),
    followingId,
  });
  return res.json({ documents: follow ? [documentView(follow)] : [], total: follow ? 1 : 0 });
});

router.post("/follows", requireAuth, async (req, res) => {
  const followingId = String(req.body?.followingId || "");
  const followerId = req.user._id.toString();
  if (!followingId || followingId === followerId || !ObjectId.isValid(followingId)) {
    return res.status(400).json({ error: "Choose a valid user to follow." });
  }
  const target = await getDatabase().collection("users").findOne({ _id: new ObjectId(followingId) });
  if (!target) return res.status(404).json({ error: "User not found." });
  const result = await getDatabase().collection("follows").updateOne(
    { followerId, followingId },
    { $setOnInsert: { followerId, followingId, createdAt: new Date() } },
    { upsert: true },
  );
  const follow = await getDatabase().collection("follows").findOne({ followerId, followingId });
  if (result.upsertedCount) {
    await createNotification({
      recipientId: followingId,
      actorId: followerId,
      actorName: req.user.name,
      type: "follow",
    });
  }
  return res.status(result.upsertedCount ? 201 : 200).json(documentView(follow));
});

router.delete("/follows/:id", requireAuth, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Follow not found." });
  const result = await getDatabase().collection("follows").deleteOne({
    _id: new ObjectId(req.params.id),
    followerId: req.user._id.toString(),
  });
  if (!result.deletedCount) return res.status(404).json({ error: "Follow not found." });
  return res.json({ success: true });
});

router.post("/newsletter", async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  await getDatabase().collection("newsletterSubscriptions").updateOne(
    { email },
    { $setOnInsert: { email, subscribedAt: new Date(), active: true } },
    { upsert: true },
  );
  return res.status(201).json({ success: true });
});

router.get("/notifications", requireAuth, async (req, res) => {
  const database = getDatabase();
  const filter = { recipientId: req.user._id.toString() };
  const [documents, unreadCount] = await Promise.all([
    database.collection("notifications").find(filter).sort({ createdAt: -1 }).limit(50).toArray(),
    database.collection("notifications").countDocuments({ ...filter, read: false }),
  ]);
  return res.json({ documents: documents.map((item) => documentView(item)), unreadCount });
});

router.patch("/notifications/read", requireAuth, async (req, res) => {
  await getDatabase().collection("notifications").updateMany(
    { recipientId: req.user._id.toString(), read: false },
    { $set: { read: true, updatedAt: new Date() } },
  );
  return res.json({ success: true });
});

router.patch("/notifications/:id/read", requireAuth, async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) return res.status(404).json({ error: "Notification not found." });
  const result = await getDatabase().collection("notifications").updateOne(
    { _id: new ObjectId(req.params.id), recipientId: req.user._id.toString() },
    { $set: { read: true, updatedAt: new Date() } },
  );
  if (!result.matchedCount) return res.status(404).json({ error: "Notification not found." });
  return res.json({ success: true });
});

router.get("/dashboard", requireAuth, async (req, res) => {
  const database = getDatabase();
  const userId = req.user._id.toString();
  const userPosts = await posts().find({ userId }).toArray();
  const activePosts = userPosts.filter((post) => post.status === "active");
  const slugs = activePosts.map((post) => post.slug);
  const [likes, comments, followers, following, bookmarks] = await Promise.all([
    slugs.length ? database.collection("likes").countDocuments({ postId: { $in: slugs } }) : 0,
    slugs.length ? database.collection("comments").countDocuments({ postId: { $in: slugs } }) : 0,
    database.collection("follows").countDocuments({ followingId: userId }),
    database.collection("follows").countDocuments({ followerId: userId }),
    database.collection("bookmarks").countDocuments({ userId }),
  ]);
  const recentPosts = activePosts
    .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
    .slice(0, 5)
    .map((post) => documentView(post, "post"));
  const popularPosts = activePosts
    .sort((a, b) => (b.views || 0) - (a.views || 0))
    .slice(0, 5)
    .map((post) => documentView(post, "post"));
  return res.json({
    stats: {
      published: activePosts.length,
      drafts: userPosts.filter((post) => post.status !== "active").length,
      views: activePosts.reduce((sum, post) => sum + (post.views || 0), 0),
      likes,
      comments,
      followers,
      following,
      bookmarks,
    },
    recentPosts,
    popularPosts,
  });
});

router.get("/settings/notifications", requireAuth, async (req, res) => {
  const settings = await getDatabase().collection("userSettings").findOne({
    userId: req.user._id.toString(),
  });
  if (!settings) return res.status(404).json({ error: "Notification settings not found." });
  return res.json(documentView(settings));
});

router.patch("/settings/notifications", requireAuth, async (req, res) => {
  const fields = ["emailNotifications", "newFollowerAlerts"];
  const updates = Object.fromEntries(
    fields.filter((field) => req.body?.[field] !== undefined).map((field) => [field, req.body[field]]),
  );
  if (
    !Object.keys(updates).length ||
    Object.values(updates).some((value) => typeof value !== "boolean")
  ) {
    return res.status(400).json({ error: "Provide boolean notification preferences." });
  }
  const defaults = {
    createdAt: new Date(),
    ...Object.fromEntries(fields.filter((field) => updates[field] === undefined).map((field) => [field, false])),
  };
  await getDatabase().collection("userSettings").updateOne(
    { userId: req.user._id.toString() },
    { $set: { ...updates, updatedAt: new Date() }, $setOnInsert: defaults },
    { upsert: true },
  );
  const saved = await getDatabase().collection("userSettings").findOne({
    userId: req.user._id.toString(),
  });
  return res.json(documentView(saved));
});

export default router;
