import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Search } from "lucide-react";
import appwriteService from "../services/api";
import { Container, PostCard } from "../Components";
import EditorialImage from "../Components/EditorialImage";

function cleanExcerpt(post, limit = 180) {
  const text = post?.content?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() || "";
  return text.length > limit ? `${text.slice(0, limit - 3)}...` : text;
}

function readingTime(post) {
  const words = post?.content?.replace(/<[^>]+>/g, " ").trim().split(/\s+/).filter(Boolean).length || 0;
  return `${Math.max(1, Math.ceil(words / 200))} min read`;
}

function rankWriters(posts) {
  const authors = new Map();
  posts.forEach((post) => {
    if (!post.userId) return;
    const author = authors.get(post.userId) || {
      userId: post.userId,
      authorName: post.authorName,
      authorAvatar: post.authorAvatar,
      publishedCount: 0,
    };
    author.publishedCount += 1;
    authors.set(post.userId, author);
  });
  return [...authors.values()]
    .sort((a, b) => b.publishedCount - a.publishedCount)
    .slice(0, 5);
}

const Home = () => {
  const [posts, setPosts] = useState([]);
  const [featuredPosts, setFeaturedPosts] = useState([]);
  const [trendingPosts, setTrendingPosts] = useState([]);
  const [popularWriters, setPopularWriters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterMessage, setNewsletterMessage] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    Promise.all([
      appwriteService.getPosts({ limit: 50 }),
      appwriteService.getFeaturedPosts(),
      appwriteService.getPosts({ sort: "popular", limit: 12 }),
      appwriteService.getPopularWriters().catch((writersError) => {
        if (writersError.status === 404) return null;
        throw writersError;
      }),
    ])
      .then(([all, featured, popular, writers]) => {
        if (!active) return;
        setPosts(all?.documents || []);
        setFeaturedPosts(featured?.documents || []);
        setTrendingPosts(popular?.documents || []);
        setPopularWriters(writers?.documents || rankWriters(all?.documents || []));
      })
      .catch((loadError) => active && setError(loadError.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const featured = featuredPosts[0] || posts[0];
  const editorsPicks = (featuredPosts.length ? featuredPosts : posts).slice(0, 4);
  const trending = trendingPosts;
  const categories = [...new Map(posts.filter((post) => post.category).map((post) => [post.category, post])).values()].slice(0, 6);
  const recommended = useMemo(() => {
    const recentIds = new Set(posts.slice(0, 6).map((post) => post.$id));
    return [...posts]
      .filter((post) => post.$id !== featured?.$id && !recentIds.has(post.$id))
      .sort((a, b) => (b.views || 0) - (a.views || 0))
      .slice(0, 3);
  }, [posts, featured?.$id]);

  if (loading) {
    return (
      <main className="min-h-[70vh] bg-[var(--paper)] px-4 py-24">
        <Container>
          <div className="animate-pulse">
            <div className="h-5 w-32 bg-[var(--surface-muted)]" />
            <div className="mt-8 h-20 max-w-3xl bg-[var(--surface-muted)]" />
            <div className="mt-10 h-[520px] bg-[var(--surface-muted)]" />
          </div>
        </Container>
      </main>
    );
  }

  if (error) {
    return (
      <main className="min-h-[60vh] bg-[var(--paper)] px-4 py-24 text-center">
        <Container>
          <h1 className="editorial-title text-5xl">Stories are temporarily unavailable</h1>
          <p className="mt-4 text-[var(--ink-muted)]" role="alert">{error}</p>
        </Container>
      </main>
    );
  }

  return (
    <main className="overflow-hidden bg-[var(--paper)]">
      <section className="px-4 pb-9 pt-8 sm:pb-12 sm:pt-10 lg:pb-16">
        <Container>
          <div className="grid items-center gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
            <div className="py-2 lg:py-8">
              <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--burgundy)] sm:text-[11px]">
                Independent voices / thoughtful ideas
              </p>
              <h1 className="mt-5 max-w-2xl editorial-title text-[clamp(3.5rem,7.6vw,7.25rem)] font-semibold leading-[0.83] tracking-[-0.035em]">
                Stories Worth <em className="block pt-2 font-normal text-[var(--burgundy)]">Your Time.</em>
              </h1>
              <p className="mt-6 max-w-md text-sm leading-6 text-[var(--ink-muted)] sm:text-base sm:leading-7">
                A journal of thoughtful ideas, original perspectives and stories that stay with you.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-5">
                <Link to="/all-posts" className="inline-flex items-center gap-2 bg-[var(--burgundy)] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.14em] text-white transition hover:bg-[var(--burgundy-deep)]">
                  Discover stories <ArrowRight size={15} />
                </Link>
                <form
                  className="flex min-w-[190px] flex-1 items-center border-b border-[var(--border)] pb-2 sm:max-w-[260px]"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (search.trim()) navigate(`/all-posts?search=${encodeURIComponent(search.trim())}`);
                  }}
                >
                  <Search size={16} className="mr-2 shrink-0 text-[var(--ink-muted)]" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-xs text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]"
                    placeholder="Search the journal"
                    aria-label="Search stories"
                  />
                </form>
              </div>
            </div>

            {featured ? (
              <article className="min-w-0">
                <Link to={`/post/${featured.$id}`} className="group block">
                  <div className="relative">
                    <EditorialImage
                      fileId={featured.featuredImage}
                      className="aspect-[4/3] sm:aspect-[16/10]"
                      imageClassName="transition-transform duration-700 group-hover:scale-[1.025]"
                      loading="eager"
                    />
                    <span className="absolute left-4 top-4 bg-[var(--surface)]/95 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--burgundy)] sm:left-5 sm:top-5">
                      Featured story
                    </span>
                  </div>
                  <div className="grid gap-4 border-b border-[var(--border)] pb-5 pt-5 sm:grid-cols-[1fr_auto] sm:items-end">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--burgundy)]">
                        {featured.category || "From the journal"}
                      </p>
                      <h2 className="mt-2 editorial-title text-3xl font-semibold leading-[0.98] sm:text-4xl">
                        {featured.title}
                      </h2>
                      {cleanExcerpt(featured, 140) && (
                        <p className="mt-3 max-w-xl text-xs leading-5 text-[var(--ink-muted)] sm:text-sm sm:leading-6">
                          {cleanExcerpt(featured, 140)}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 sm:justify-end">
                      {featured.authorAvatar ? (
                        <EditorialImage fileId={featured.authorAvatar} className="h-9 w-9 shrink-0 rounded-full" />
                      ) : (
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--gold)] editorial-title text-lg text-[var(--burgundy)]">
                          {featured.authorName?.charAt(0)?.toUpperCase() || "S"}
                        </span>
                      )}
                      <div className="text-[10px] leading-5 text-[var(--ink-muted)]">
                        <p className="font-semibold text-[var(--ink)]">{featured.authorName || "Scriptora writer"}</p>
                        <p>
                          {featured.$createdAt && `${new Date(featured.$createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })} · `}
                          {readingTime(featured)}
                        </p>
                      </div>
                    </div>
                  </div>
                </Link>
              </article>
            ) : (
              <div className="grid aspect-[4/3] place-items-center border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center sm:aspect-[16/10]">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--burgundy)]">The journal is open</p>
                  <h2 className="mt-3 editorial-title text-3xl">Be the first to share a story.</h2>
                  <Link to="/add-post" className="mt-4 inline-flex border-b border-[var(--ink)] pb-1 text-xs font-bold uppercase tracking-[0.12em]">Write your story</Link>
                </div>
              </div>
            )}
          </div>
        </Container>
      </section>

      {editorsPicks.length > 0 && (
        <section className="px-4 py-10 md:py-14">
          <Container>
            <div className="mb-9 flex items-end justify-between border-b border-[var(--ink)] pb-4">
              <h2 className="editorial-title text-5xl sm:text-6xl">Editor&apos;s Picks</h2>
              <Link to="/all-posts" className="hidden text-xs font-bold uppercase tracking-[0.14em] sm:inline">View all</Link>
            </div>
            <div className="grid gap-8 md:grid-cols-3">
              {editorsPicks.map((post, index) => (
                <div key={post.$id} className={index === 1 ? "md:mt-16" : ""}>
                  <PostCard {...post} featured />
                </div>
              ))}
            </div>
          </Container>
        </section>
      )}

      {trending.length > 0 && (
        <section className="border-y border-[var(--border)] px-4 py-10 md:py-14">
          <Container>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--burgundy)]">Most read</p>
            <div className="flex items-end justify-between gap-4">
              <h2 className="mt-3 editorial-title text-5xl sm:text-6xl">Trending Stories</h2>
              <Link to="/all-posts?sort=trending" className="shrink-0 border-b border-[var(--ink)] pb-2 text-[10px] font-bold uppercase tracking-[0.14em] sm:text-xs">View all</Link>
            </div>
            <div className="mt-8 grid auto-rows-[180px] grid-cols-1 gap-4 sm:grid-cols-2 lg:auto-rows-[190px] lg:grid-cols-4 lg:gap-5">
              {trending.map((post, index) => (
                <Link
                  key={post.$id}
                  to={`/post/${post.$id}`}
                  className={`group relative min-w-0 overflow-hidden bg-[var(--surface-muted)] ${index === 0 ? "sm:col-span-2 lg:row-span-2" : index === 3 || index === 6 ? "lg:row-span-2" : ""}`}
                >
                  <EditorialImage
                    fileId={post.featuredImage}
                    className="h-full min-h-[220px] transition-transform duration-700 group-hover:scale-[1.025] lg:min-h-0"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/5" />
                  <div className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-5">
                    <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/80">{post.category || "Story"} <span className="px-1.5">·</span> {readingTime(post)}</p>
                    <h3 className={`mt-2 editorial-title font-semibold leading-[0.98] ${index === 0 ? "text-3xl sm:text-4xl lg:text-5xl" : "text-2xl sm:text-3xl"}`}>{post.title}</h3>
                    {index === 0 && <p className="mt-2 text-xs text-white/75">{post.authorName || "Scriptora writer"}</p>}
                  </div>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}

      {posts.length > 0 && (
        <section className="px-4 py-10 md:py-14">
          <Container>
            <div className="mb-10 flex items-end justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--burgundy)]">The latest</p>
                <h2 className="mt-3 editorial-title text-5xl sm:text-6xl">Fresh from the Journal</h2>
              </div>
              <Link to="/all-posts" className="hidden border-b border-[var(--ink)] pb-2 text-xs font-bold uppercase tracking-[0.14em] sm:block">Explore all</Link>
            </div>
            <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {posts.slice(0, 6).map((post, index) => (
                <div key={post.$id} className={index === 0 ? "sm:col-span-2 lg:col-span-2" : ""}>
                  <PostCard {...post} imageLayout={index === 0 ? "landscape" : "standard"} />
                </div>
              ))}
            </div>
          </Container>
        </section>
      )}

      {categories.length > 0 && (
        <section className="border-y border-[var(--border)] px-4 py-10 md:py-14">
          <Container>
            <h2 className="editorial-title text-5xl sm:text-6xl">Explore Categories</h2>
            <div className="mt-9 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
              {categories.map((post) => (
                <Link key={post.category} to={`/all-posts?category=${encodeURIComponent(post.category)}`} className="group border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors hover:border-[var(--burgundy)]">
                  <EditorialImage fileId={post.featuredImage} className="aspect-[4/3]" imageClassName="grayscale-[15%] transition-all group-hover:grayscale-0" />
                  <h3 className="mt-4 editorial-title text-2xl">{post.category}</h3>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--ink-muted)]">Explore stories</p>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}

      {popularWriters.length > 0 && (
        <section className="px-4 py-10 md:py-14">
          <Container>
            <h2 className="editorial-title text-5xl sm:text-6xl">Popular Writers</h2>
            <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {popularWriters.map((writer) => (
                <div key={writer.userId} className="border-t border-[var(--border)] pt-5">
                  {writer.authorAvatar ? (
                    <EditorialImage fileId={writer.authorAvatar} className="h-20 w-20 rounded-full" />
                  ) : (
                    <div className="grid h-20 w-20 place-items-center rounded-full bg-[var(--surface-muted)] editorial-title text-3xl text-[var(--burgundy)]">
                      {writer.authorName?.charAt(0)?.toUpperCase() || "S"}
                    </div>
                  )}
                  <h3 className="mt-4 editorial-title text-2xl">{writer.authorName || "Scriptora writer"}</h3>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">{writer.publishedCount} {writer.publishedCount === 1 ? "published story" : "published stories"}</p>
                </div>
              ))}
            </div>
          </Container>
        </section>
      )}

      {recommended.length > 0 && (
        <section className="border-y border-[var(--border)] px-4 py-10 md:py-14">
          <Container>
            <div className="mb-8 flex items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--burgundy)]">A few more for you</p>
                <h2 className="mt-3 editorial-title text-5xl sm:text-6xl">Recommended Stories</h2>
              </div>
              <Link to="/all-posts?sort=popular" className="shrink-0 border-b border-[var(--ink)] pb-2 text-[10px] font-bold uppercase tracking-[0.14em] sm:text-xs">More to read</Link>
            </div>
            <div className="grid gap-8 md:grid-cols-3">
              {recommended.map((post, index) => (
                <div key={post.$id} className={index === 1 ? "md:mt-10" : ""}>
                  <PostCard {...post} />
                </div>
              ))}
            </div>
          </Container>
        </section>
      )}

      {posts.length === 0 && (
        <section className="px-4 py-12">
          <Container>
            <div className="border-y border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--burgundy)]">A new journal begins</p>
              <h2 className="mt-3 editorial-title text-4xl sm:text-5xl">Be the first to share a story.</h2>
              <Link to="/add-post" className="mt-6 inline-flex items-center gap-2 bg-[var(--burgundy)] px-5 py-3 text-xs font-bold uppercase tracking-[0.12em] text-white">
                Write a story <ArrowRight size={15} />
              </Link>
            </div>
          </Container>
        </section>
      )}

      <section className="px-4 pb-12 pt-6">
          <Container>
            <div className="grid items-center gap-8 bg-[var(--burgundy-deep)] px-7 py-10 text-[#F5EFE6] md:grid-cols-[1fr_420px] md:px-12 md:py-14">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--gold)]">The Scriptora Letter</p>
                <h2 className="mt-3 max-w-xl editorial-title text-5xl leading-none">A thoughtful story, delivered occasionally.</h2>
              </div>
              <form
                className="flex border-b border-[#F5EFE6]/50 pb-3"
                onSubmit={async (event) => {
                  event.preventDefault();
                  setNewsletterMessage("");
                  try {
                    await appwriteService.subscribeNewsletter(newsletterEmail);
                    setNewsletterEmail("");
                    setNewsletterMessage("Subscription confirmed.");
                  } catch (subscribeError) {
                    setNewsletterMessage(subscribeError.message || "Subscription could not be saved.");
                  }
                }}
              >
                <input type="email" required value={newsletterEmail} onChange={(event) => setNewsletterEmail(event.target.value)} className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-[#F5EFE6]/60" placeholder="Your email address" aria-label="Email address" />
                <button type="submit" className="text-xs font-bold uppercase tracking-[0.15em]">Subscribe</button>
              </form>
              {newsletterMessage && <p className="mt-3 text-xs text-[#F5EFE6]" role="status">{newsletterMessage}</p>}
            </div>
          </Container>
        </section>
    </main>
  );
};

export default Home;
