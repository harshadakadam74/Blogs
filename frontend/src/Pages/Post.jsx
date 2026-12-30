import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import appwriteService from "../services/api";
import { Container } from "../Components";
import parse from "html-react-parser";
import DOMPurify from "dompurify";
import { useSelector } from "react-redux";
import { Button } from "../Components/index";
import EditorialImage from "../Components/EditorialImage";
import {
  ArrowUp,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Heart,
  Link2,
  MessageCircle,
  MessageSquare,
  Share2,
} from "lucide-react";

const Post = () => {
  const [postState, setPostState] = useState({
    slug: null,
    post: null,
    loading: true,
    error: "",
  });
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);
  const [likeDoc, setLikeDoc] = useState(null);
  const [comment, setComment] = useState("");
  const [comments, setComments] = useState([]);
  const [bookmarked, setBookmarked] = useState(false);
  const [bookmarkDoc, setBookmarkDoc] = useState(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followDoc, setFollowDoc] = useState(null);
  const [relatedPosts, setRelatedPosts] = useState([]);
  const [authorPostCount, setAuthorPostCount] = useState(0);
  const [progress, setProgress] = useState(0);
  const [toc, setToc] = useState([]);
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState("");
  const contentRef = useRef(null);

  const { slug } = useParams();
  const navigate = useNavigate();
  const userData = useSelector((state) => state.auth.userData);
  const post = postState.slug === slug ? postState.post : null;
  const loading = postState.slug !== slug || postState.loading;
  const loadError = postState.slug === slug ? postState.error : "";

  const pageUrl = typeof window !== "undefined" ? window.location.href : "";

  const excerpt = (text) => {
    if (!text) return "";
    const plain = text
      .replace(/<[^>]+>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    return plain.length > 160 ? `${plain.slice(0, 157)}...` : plain;
  };

  const calculateReadingTime = (text) => {
    if (!text) return "1 min read";
    const words = text
      .replace(/<[^>]+>/g, "")
      .trim()
      .split(/\s+/).length;
    const minutes = Math.max(1, Math.ceil(words / 200));
    return `${minutes} min read`;
  };

  useEffect(() => {
    if (!slug) return undefined;

    let active = true;
    appwriteService.getPost(slug)
      .then((response) => {
        if (active) setPostState({ slug, post: response, loading: false, error: "" });
      })
      .catch((error) => {
        if (active) {
          setPostState({
            slug,
            post: null,
            loading: false,
            error: error.message || "Story could not be loaded.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!post) return;

    window.scrollTo({ top: 0, behavior: "instant" });

    let isMounted = true;

    const fetchEngagement = async () => {
      try {
        const engagement = await appwriteService.getPostEngagement(post.$id);
        if (!isMounted) return;
        setLikes(engagement.total);
        setLiked(engagement.liked);
        setLikeDoc(engagement.likeId);
      } catch (error) {
        if (isMounted) setActionError(error.message || "Likes could not be loaded.");
      }
    };

    const fetchComments = async () => {
      try {
        const commentData = await appwriteService.getComments(post.$id);
        if (isMounted) setComments(commentData?.documents ?? []);
      } catch (error) {
        if (isMounted) setActionError(error.message || "Comments could not be loaded.");
      }
    };

    const fetchAuthorAndRelatedPosts = async () => {
      try {
        const postsData = await appwriteService.getPosts();
        if (!isMounted || !postsData?.documents) return;
        const authorPosts = postsData.documents.filter((item) => item.userId === post.userId);
        setAuthorPostCount(authorPosts.length);
        setRelatedPosts(
          postsData.documents
            .filter((item) => item.$id !== post.$id && item.category === post.category)
            .slice(0, 3),
        );
      } catch (error) {
        if (isMounted) setActionError(error.message || "Related stories could not be loaded.");
      }
    };

    const checkFollow = async () => {
      if (!userData || userData.$id === post.userId) return;
      try {
        const result = await appwriteService.getUserFollow(userData.$id, post.userId);
        if (!isMounted) return;
        setIsFollowing(Boolean(result.documents?.length));
        setFollowDoc(result.documents?.[0]?.$id || null);
      } catch (error) {
        if (isMounted) setActionError(error.message || "Follow status could not be loaded.");
      }
    };

    fetchEngagement();
    fetchComments();
    fetchAuthorAndRelatedPosts();
    checkFollow();

    return () => {
      isMounted = false;
    };
  }, [post, userData]);

  useEffect(() => {
    if (!post || !contentRef.current) return;
    const headings = Array.from(
      contentRef.current.querySelectorAll("h2, h3, h4"),
    );
    const extracted = headings.map((heading) => {
      if (!heading.id) {
        heading.id = heading.textContent
          .toLowerCase()
          .replace(/\s+/g, "-")
          .replace(/[^a-z0-9-]/g, "");
      }
      return {
        id: heading.id,
        text: heading.textContent,
        level: Number(heading.tagName.substring(1)),
      };
    });
    setToc(extracted);
  }, [post, comments]);

  useEffect(() => {
    if (!post || !contentRef.current) return;

    const updateProgress = () => {
      const article = contentRef.current;
      const top = article.getBoundingClientRect().top + window.scrollY - 140;
      const height = article.offsetHeight;
      const scroll = window.scrollY - top;
      const percent = Math.round(
        (scroll / (height - window.innerHeight + 220)) * 100,
      );
      setProgress(Math.min(100, Math.max(0, percent)));
    };

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress);
    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, [post]);

  useEffect(() => {
    if (!post || !userData) return;

    let isMounted = true;

    const checkBookmark = async () => {
      try {
        const res = await appwriteService.getUserBookmark(
          post.$id,
          userData.$id,
        );
        if (!isMounted) return;
        if (res.documents.length > 0) {
          setBookmarked(true);
          setBookmarkDoc(res.documents[0].$id);
        } else {
          setBookmarked(false);
          setBookmarkDoc(null);
        }
      } catch (error) {
        if (isMounted) setActionError(error.message || "Bookmark status could not be loaded.");
      }
    };

    checkBookmark();

    return () => {
      isMounted = false;
    };
  }, [post, userData]);

  const handleLike = async () => {
    if (!userData) {
      navigate("/login");
      return;
    }
    setActionError("");
    try {
      if (liked && likeDoc) {
        await appwriteService.removeLike(likeDoc);
      } else if (!liked) {
        await appwriteService.addLike(post.$id);
      }
      const engagement = await appwriteService.getPostEngagement(post.$id);
      setLikes(engagement.total);
      setLiked(engagement.liked);
      setLikeDoc(engagement.likeId);
    } catch (error) {
      setActionError(error.message || "The like could not be updated.");
    }
  };

  const handleBookmark = async () => {
    if (!userData) {
      navigate("/login");
      return;
    }
    setActionError("");
    try {
      if (bookmarked) {
        await appwriteService.removeBookmark(bookmarkDoc);
        setBookmarked(false);
        setBookmarkDoc(null);
      } else {
        const bookmark = await appwriteService.addBookmark(post.$id);
        setBookmarked(true);
        setBookmarkDoc(bookmark.$id);
      }
    } catch (error) {
      setActionError(error.message || "The bookmark could not be updated.");
    }
  };

  const handleFollow = async () => {
    if (!userData || !post) {
      navigate("/login");
      return;
    }
    setActionError("");
    try {
      if (isFollowing && followDoc) {
        await appwriteService.unfollowUser(followDoc);
        setIsFollowing(false);
        setFollowDoc(null);
      } else if (!isFollowing) {
        const doc = await appwriteService.followUser(userData.$id, post.userId);
        setFollowDoc(doc.$id);
        setIsFollowing(true);
      }
    } catch (error) {
      setActionError(error.message || "The follow could not be updated.");
    }
  };

  const handleComment = async () => {
    if (!comment.trim() || !userData) return;
    setActionError("");
    try {
      const newComment = await appwriteService.addComment({
        postId: post.$id,
        comment,
      });
      setComments((prev) => [...prev, newComment]);
      setComment("");
    } catch (error) {
      setActionError(error.message || "Your comment could not be posted.");
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(pageUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch (error) {
      setActionError(error.message || "The story link could not be copied.");
    }
  };

  const scrollToHeading = (id) => {
    const element = document.getElementById(id);
    if (!element) return;
    window.scrollTo({
      top: element.getBoundingClientRect().top + window.scrollY - 100,
      behavior: "smooth",
    });
  };

  if (!post) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[var(--paper)] px-4">
        <div className="w-full max-w-lg border border-[var(--border)] bg-[var(--surface)] px-8 py-10 text-center sm:px-12">
          {loading && <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--burgundy)]" />}
          <h2 className="mt-6 editorial-title text-3xl text-[var(--ink)]">
            {loadError || "Preparing your story"}
          </h2>
          <p className="mt-3 text-sm text-[var(--ink-muted)]" role={loadError ? "alert" : "status"}>
            {loadError ? (
              <Link to="/all-posts" className="text-[var(--burgundy)] underline">Back to stories</Link>
            ) : (
              "Loading the article for reading."
            )}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="reading-page relative min-h-screen bg-[var(--paper)] pb-24">
      <div className="fixed inset-x-0 top-0 z-50 h-1 bg-[var(--border)]">
        <div
          className="h-full bg-[var(--burgundy)] transition-all duration-200"
          style={{ width: `${progress}%` }}
        />
      </div>
      <Container>
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <section className="mb-8 border-b border-[var(--border)] bg-[var(--surface)] px-5 py-8 sm:px-10 sm:py-12 md:px-14">
            <div className="space-y-6">
              <span className="inline-flex border border-[var(--border)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--burgundy)]">
                {post.category || "From the journal"}
              </span>
              <h1 className="editorial-title max-w-5xl text-4xl font-semibold leading-[0.94] tracking-tight text-[var(--ink)] sm:text-6xl lg:text-7xl">
                {post.title}
              </h1>
              {excerpt(post.content) && (
                <p className="max-w-3xl text-base leading-7 text-[var(--ink-muted)] sm:text-lg sm:leading-8">
                  {excerpt(post.content)}
                </p>
              )}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  {post.authorAvatar ? (
                    <EditorialImage fileId={post.authorAvatar} alt="" className="h-12 w-12 rounded-full" />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--gold)] editorial-title text-xl text-[var(--burgundy)]">
                      {(post.authorName || "S").charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <p className="text-sm font-semibold text-[var(--ink)]">
                      {post.authorName || "Scriptora writer"}
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {post.$createdAt && new Date(post.$createdAt).toLocaleDateString(undefined, {
                        month: "long",
                        year: "numeric",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <span className="inline-flex items-center gap-2 border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--ink-muted)]">
                    <Heart className="h-4 w-4 text-[var(--burgundy)]" /> {likes} Likes
                  </span>
                  <span className="inline-flex items-center gap-2 border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--ink-muted)]">
                    <span className="h-2 w-2 rounded-full bg-[var(--gold)]" />{" "}
                    {calculateReadingTime(post.content)}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border)] pt-4">
                <button
                  onClick={handleLike}
                  className={`inline-flex items-center gap-2 border px-4 py-2.5 text-xs font-semibold transition ${liked ? "border-[var(--burgundy)] bg-[var(--burgundy)] text-white" : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--burgundy)]"}`}
                >
                  <Heart className="h-4 w-4" /> {liked ? "Liked" : "Like"}
                </button>
                <button
                  onClick={handleBookmark}
                  className={`inline-flex items-center gap-2 border px-4 py-2.5 text-xs font-semibold transition ${bookmarked ? "border-[var(--burgundy)] bg-[var(--burgundy)] text-white" : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--burgundy)]"}`}
                >
                  {bookmarked ? (
                    <BookmarkCheck className="h-4 w-4" />
                  ) : (
                    <Bookmark className="h-4 w-4" />
                  )}{" "}
                  {bookmarked ? "Saved" : "Bookmark"}
                </button>
                <button
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-2 border border-[var(--burgundy)] bg-[var(--burgundy)] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[var(--burgundy-deep)]"
                >
                  <Link2 className="h-4 w-4" />{" "}
                  {copied ? "Link Copied" : "Copy Link"}
                </button>
              </div>
            </div>
          </section>
          {actionError && (
            <p className="mb-6 border-l-2 border-[var(--burgundy)] bg-[var(--surface)] p-4 text-sm text-[var(--burgundy)]" role="alert">
              {actionError}
            </p>
          )}
          <section className="mb-10 overflow-hidden">
            <EditorialImage
              fileId={post.featuredImage}
              alt={post.title}
              className="aspect-[16/9] max-h-[620px] sm:aspect-[2/1]"
              imageClassName="object-cover"
              loading="eager"
            />
          </section>
          <div className="lg:grid lg:grid-cols-[1.75fr_0.85fr] gap-10">
            <article className="space-y-10">
              <div className="rounded-sm border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-8">
                <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--burgundy)]">
                      The story
                    </p>
                    <h2 className="mt-3 editorial-title text-3xl font-semibold text-[var(--ink)]">
                      A closer look
                    </h2>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-3xl bg-slate-50 p-4 text-center">
                      <p className="text-sm text-slate-500">Words</p>
                      <p className="mt-2 text-lg font-bold text-slate-900">
                        {post.content
                          ?.replace(/<[^>]+>/g, "")
                          .split(/\s+/)
                          .filter(Boolean).length ?? 0}
                      </p>
                    </div>
                    <div className="rounded-3xl bg-slate-50 p-4 text-center">
                      <p className="text-sm text-slate-500">Comments</p>
                      <p className="mt-2 text-lg font-bold text-slate-900">
                        {comments.length}
                      </p>
                    </div>
                    <div className="rounded-3xl bg-slate-50 p-4 text-center">
                      <p className="text-sm text-slate-500">Author</p>
                      <p className="mt-2 text-lg font-bold text-slate-900">
                        {post.authorName || "Scriptora"}
                      </p>
                    </div>
                    <div className="rounded-3xl bg-slate-50 p-4 text-center">
                      <p className="text-sm text-slate-500">Read time</p>
                      <p className="mt-2 text-lg font-bold text-slate-900">
                        {calculateReadingTime(post.content)}
                      </p>
                    </div>
                  </div>
                </div>
                <div
                  ref={contentRef}
                  className="prose prose-lg prose-slate mt-8 max-w-none"
                >
                  {parse(DOMPurify.sanitize(post.content))}
                </div>
              </div>
              <section className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-[32px] bg-white border border-pink-100 shadow-xl p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm uppercase tracking-[0.24em] text-pink-500 font-semibold">
                        Author
                      </p>
                      <h3 className="mt-3 text-2xl font-black text-slate-900">
                        {post.authorName || "Author"}
                      </h3>
                    </div>
                    <div className="w-16 h-16 rounded-full bg-gradient-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] flex items-center justify-center text-white text-xl font-bold shadow-lg">
                      {(post.authorName || "S").charAt(0).toUpperCase()}
                    </div>
                  </div>
                  <div className="mt-6 grid gap-3 text-sm text-slate-700">
                    <div className="flex items-center justify-between rounded-3xl bg-slate-50 px-4 py-4">
                      <span>Posts</span>
                      <strong>{authorPostCount}</strong>
                    </div>
                  </div>
                  {userData && post.userId !== userData.$id && (
                    <button
                      onClick={handleFollow}
                      className={`mt-6 w-full rounded-full px-5 py-3 text-sm font-semibold transition ${isFollowing ? "bg-slate-100 text-slate-900 border border-slate-200" : "bg-gradient-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white shadow-lg"}`}
                    >
                      {isFollowing ? "Following" : "Follow"}
                    </button>
                  )}
                </div>
                <div className="rounded-[32px] bg-white border border-pink-100 shadow-xl p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm uppercase tracking-[0.24em] text-pink-500 font-semibold">
                        Related
                      </p>
                      <h3 className="mt-3 text-2xl font-black text-slate-900">
                        Related posts
                      </h3>
                    </div>
                    <span className="text-sm text-slate-500">
                      Same category
                    </span>
                  </div>
                  <div className="mt-6 space-y-4">
                    {relatedPosts.length > 0 ? (
                      relatedPosts.map((item) => (
                        <Link
                          key={item.$id}
                          to={`/post/${item.$id}`}
                          className="block rounded-3xl border border-slate-100 bg-slate-50 p-5 transition hover:border-pink-200 hover:bg-white"
                        >
                          <p className="text-sm uppercase tracking-[0.24em] text-pink-500 font-semibold">
                            {item.category || "Story"}
                          </p>
                          <h4 className="mt-3 text-lg font-bold text-slate-900">
                            {item.title}
                          </h4>
                          <p className="mt-2 text-sm text-slate-500 line-clamp-2">
                            {excerpt(item.content)}
                          </p>
                        </Link>
                      ))
                    ) : (
                      <p className="text-sm text-slate-500">
                        No related posts available yet.
                      </p>
                    )}
                  </div>
                </div>
              </section>
              <section className="rounded-[32px] bg-white border border-pink-100 shadow-xl p-6">
                <div className="flex items-center justify-between gap-4 mb-6">
                  <div>
                    <p className="text-sm uppercase tracking-[0.24em] text-pink-500 font-semibold">
                      Discussion
                    </p>
                    <h3 className="mt-2 text-2xl font-black text-slate-900">
                      Comments
                    </h3>
                    <p className="text-sm text-slate-500">
                      {comments.length}{" "}
                      {comments.length === 1 ? "Comment" : "Comments"}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-pink-50 px-4 py-2 text-sm font-semibold text-pink-700">
                    <MessageCircle className="h-4 w-4" /> Community
                  </div>
                </div>
                <div className="rounded-[28px] bg-slate-50 p-5">
                  <textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    rows={4}
                    placeholder={
                      userData
                        ? "Write a comment..."
                        : "Login to leave a comment."
                    }
                    disabled={!userData}
                    className="w-full resize-none rounded-3xl border border-slate-200 bg-white p-4 text-slate-800 outline-none transition focus:border-pink-300 focus:ring-4 focus:ring-pink-100"
                  />
                  <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-sm text-slate-500">
                      Share your thoughts and help the community.
                    </p>
                    <Button
                      onClick={handleComment}
                      disabled={!userData || !comment.trim()}
                    >
                      Post Comment
                    </Button>
                  </div>
                </div>
                <div className="mt-6 space-y-4">
                  {comments.length > 0 ? (
                    comments.map((item) => (
                      <div
                        key={item.$id}
                        className="rounded-[28px] border border-slate-100 bg-white p-5 shadow-sm"
                      >
                        <div className="flex items-start gap-4">
                          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white font-bold text-lg">
                            {item.authorName?.charAt(0).toUpperCase() || "S"}
                          </div>
                          <div className="flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="font-semibold text-slate-900">
                                  {item.authorName || "Anonymous"}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {new Date(
                                    item.createdAt,
                                  ).toLocaleDateString()}
                                </p>
                              </div>
                            </div>
                            <p className="mt-4 text-slate-700 leading-7">
                              {item.comment}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="rounded-[28px] border border-dashed border-pink-200 bg-pink-50 p-10 text-center text-slate-600">
                      No comments yet. Be the first to start the conversation.
                    </div>
                  )}
                </div>
              </section>
            </article>
            <aside className="space-y-6">
              <div className="sticky top-28 space-y-5">
                <div className="rounded-[32px] bg-white border border-pink-100 shadow-xl p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm uppercase tracking-[0.24em] text-pink-500 font-semibold">
                        Share
                      </p>
                      <h3 className="mt-2 text-xl font-bold text-slate-900">
                        Spread the word
                      </h3>
                    </div>
                    <Share2 className="h-6 w-6 text-pink-500" />
                  </div>
                  <div className="mt-5 grid gap-3">
                    <a
                      href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(pageUrl)}&text=${encodeURIComponent(post.title)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-between rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 transition hover:border-pink-200 hover:bg-white"
                    >
                      <ExternalLink className="h-4 w-4 text-sky-500" /> Twitter
                    </a>
                    <a
                      href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(pageUrl)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-between rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 transition hover:border-pink-200 hover:bg-white"
                    >
                      <ExternalLink className="h-4 w-4 text-sky-700" /> LinkedIn
                    </a>
                    <a
                      href={`https://facebook.com/sharer/sharer.php?u=${encodeURIComponent(pageUrl)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-between rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 transition hover:border-pink-200 hover:bg-white"
                    >
                      <ExternalLink className="h-4 w-4 text-blue-600" />{" "}
                      Facebook
                    </a>
                    <a
                      href={`https://api.whatsapp.com/send?text=${encodeURIComponent(post.title + " " + pageUrl)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-between rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 transition hover:border-pink-200 hover:bg-white"
                    >
                      <MessageSquare className="h-4 w-4 text-emerald-600" />{" "}
                      WhatsApp
                    </a>
                    <button
                      onClick={handleCopyLink}
                      className="inline-flex items-center justify-between rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 transition hover:border-pink-200 hover:bg-white"
                    >
                      <Link2 className="h-4 w-4 text-slate-700" />{" "}
                      {copied ? "Copied" : "Copy Link"}
                    </button>
                  </div>
                </div>
                <div className="rounded-[32px] bg-white border border-pink-100 shadow-xl p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm uppercase tracking-[0.24em] text-pink-500 font-semibold">
                        Contents
                      </p>
                      <h3 className="mt-2 text-xl font-bold text-slate-900">
                        On this page
                      </h3>
                    </div>
                    <span className="text-sm text-slate-500">
                      Smooth scroll
                    </span>
                  </div>
                  <div className="mt-5 space-y-2">
                    {toc.length > 0 ? (
                      toc.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => scrollToHeading(item.id)}
                          className={`w-full text-left transition rounded-3xl px-4 py-3 text-sm ${item.level === 2 ? "font-semibold text-slate-900" : "text-slate-600"} hover:bg-pink-50`}
                        >
                          {item.text}
                        </button>
                      ))
                    ) : (
                      <p className="text-sm text-slate-500">
                        The table of contents will appear after the article
                        loads.
                      </p>
                    )}
                  </div>
                </div>
                <div className="rounded-[32px] bg-white border border-pink-100 shadow-xl p-6">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm uppercase tracking-[0.24em] text-pink-500 font-semibold">
                        Sidebar
                      </p>
                      <h3 className="mt-2 text-xl font-bold text-slate-900">
                        Quick tools
                      </h3>
                    </div>
                    <ArrowUp className="h-6 w-6 text-slate-600" />
                  </div>
                  <div className="mt-5 space-y-3">
                    <div className="rounded-3xl bg-slate-50 px-4 py-4 text-sm text-slate-700">
                      <span className="font-semibold">Reading progress:</span>{" "}
                      {Math.max(0, Math.min(progress, 100))}%
                    </div>
                    <div className="rounded-3xl bg-slate-50 px-4 py-4 text-sm text-slate-700">
                      <span className="font-semibold">Bookmark:</span>{" "}
                      {bookmarked ? "Saved" : "Tap to save"}
                    </div>
                  </div>
                </div>
              </div>
            </aside>
          </div>
          <div className="lg:hidden fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-slate-200 bg-white/95 px-4 py-3 shadow-2xl backdrop-blur-md">
            <button
              onClick={handleLike}
              className="inline-flex items-center justify-center rounded-full bg-pink-500 p-3 text-white shadow-lg"
            >
              <Heart className="h-4 w-4" />
            </button>
            <button
              onClick={handleBookmark}
              className="inline-flex items-center justify-center rounded-full bg-slate-900 p-3 text-white shadow-lg"
            >
              {bookmarked ? (
                <BookmarkCheck className="h-4 w-4" />
              ) : (
                <Bookmark className="h-4 w-4" />
              )}
            </button>
            <button
              onClick={handleCopyLink}
              className="inline-flex items-center justify-center rounded-full bg-slate-100 p-3 text-slate-900"
            >
              <Link2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Container>
    </div>
  );
};

export default Post;
