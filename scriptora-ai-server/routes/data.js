import express from "express";
import { ObjectId } from "mongodb";
import { getDatabase, getFilesBucket } from "../db.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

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
    $createdAt: user.createdAt?.toISOString?.() || null,
  };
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

router.get("/posts/by-user/:userId", requireAuth, async (req, res) => {
  const filter = { userId: req.params.userId };
  if (!requireOwner(req.user, req.params.userId)) filter.status = "active";
  const documents = await posts().find(filter).sort({ createdAt: -1 }).toArray();
  return res.json(documentsResponse(documents, "post"));
});

router.get("/posts", async (req, res) => {
  const documents = await posts()
    .find({ status: "active" })
    .sort({ createdAt: -1 })
    .toArray();
  return res.json(documentsResponse(documents, "post"));
});

router.get("/posts/:id", requireAuth, async (req, res) => {
  const post = await posts().findOne(findPostFilter(req.params.id));
  if (!post || (post.status !== "active" && !requireOwner(req.user, post.userId))) {
    return res.status(404).json({ error: "Story not found." });
  }
  return res.json(documentView(post, "post"));
});

router.post("/posts", requireAuth, async (req, res) => {
  const { title, slug, content, featuredImage, status, category, type, featured } = req.body || {};
  if (!String(title || "").trim() || !String(slug || "").trim() || !String(content || "").trim()) {
    return res.status(400).json({ error: "Title, slug, and content are required." });
  }
  if (!["active", "inactive"].includes(status)) {
    return res.status(400).json({ error: "Story status must be active or inactive." });
  }
  if (!featuredImage) {
    return res.status(400).json({ error: "A featured image is required." });
  }
  await ensureOwnedImage(featuredImage, req.user._id.toString(), "post");

  const now = new Date();
  const post = {
    title: String(title).trim(),
    slug: String(slug).trim(),
    content,
    featuredImage: featuredImage || null,
    status,
    category: String(category || ""),
    type: String(type || "Story"),
    userId: req.user._id.toString(),
    authorName: req.user.name,
    authorAvatar: req.user.avatar || null,
    featured: Boolean(featured),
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

  const fields = ["title", "content", "featuredImage", "status", "category", "type", "featured"];
  const updates = Object.fromEntries(
    fields.filter((field) => req.body?.[field] !== undefined).map((field) => [field, req.body[field]]),
  );
  if (updates.status !== undefined && !["active", "inactive"].includes(updates.status)) {
    return res.status(400).json({ error: "Story status must be active or inactive." });
  }
  if (updates.title !== undefined && !String(updates.title).trim()) {
    return res.status(400).json({ error: "Story title cannot be empty." });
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
  const featured = Boolean(req.body?.featured);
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
  if (req.body?.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name) return res.status(400).json({ error: "Name cannot be empty." });
    updates.name = name;
  }
  if (req.body?.avatar !== undefined) {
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
  await ensureActivePost(postId);
  const result = await getDatabase().collection("likes").updateOne(
    { postId, userId: req.user._id.toString() },
    { $setOnInsert: { postId, userId: req.user._id.toString(), createdAt: new Date() } },
    { upsert: true },
  );
  const like = await getDatabase().collection("likes").findOne({
    postId,
    userId: req.user._id.toString(),
  });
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
  const documents = await getDatabase().collection("comments")
    .find({ postId })
    .sort({ createdAt: 1 })
    .toArray();
  return res.json(documentsResponse(documents));
});

router.post("/comments", requireAuth, async (req, res) => {
  const postId = String(req.body?.postId || "");
  const comment = String(req.body?.comment || "").trim();
  if (!postId || !comment) return res.status(400).json({ error: "Story id and comment are required." });
  await ensureActivePost(postId);
  const document = {
    postId,
    userId: req.user._id.toString(),
    authorName: req.user.name,
    comment,
    createdAt: new Date(),
  };
  const result = await getDatabase().collection("comments").insertOne(document);
  document._id = result.insertedId;
  return res.status(201).json(documentView(document));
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

router.get("/settings/notifications", requireAuth, async (req, res) => {
  const settings = await getDatabase().collection("userSettings").findOne({
    userId: req.user._id.toString(),
  });
  if (!settings) return res.status(404).json({ error: "Notification settings not found." });
  return res.json(documentView(settings));
});

router.patch("/settings/notifications", requireAuth, async (req, res) => {
  const settings = {
    userId: req.user._id.toString(),
    emailNotifications: Boolean(req.body?.emailNotifications),
    newFollowerAlerts: Boolean(req.body?.newFollowerAlerts),
    updatedAt: new Date(),
  };
  await getDatabase().collection("userSettings").updateOne(
    { userId: settings.userId },
    { $set: settings, $setOnInsert: { createdAt: new Date() } },
    { upsert: true },
  );
  const saved = await getDatabase().collection("userSettings").findOne({ userId: settings.userId });
  return res.json(documentView(saved));
});

export default router;
