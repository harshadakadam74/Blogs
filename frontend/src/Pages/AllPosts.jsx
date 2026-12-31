import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import appwriteService from "../services/api";
import { Button, Container, PostCard } from "../Components";
import { Search } from "lucide-react";
import { Link } from "react-router-dom";

const AllPosts = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const categories = [
    "All",
    "Technology",
    "Programming",
    "AI",
    "Education",
    "LifeStyle",
  ];
  const postsPerPage = 6;
  const searchTerm = searchParams.get("search") || "";
  const selectedCategory = searchParams.get("category") || "All";
  const hasActiveFilters = Boolean(searchTerm.trim()) || selectedCategory !== "All";
  const requestedSort = searchParams.get("sort");
  const sortTerm = ["latest", "oldest", "popular", "trending"].includes(requestedSort)
    ? requestedSort
    : "latest";
  const requestedPage = Number(searchParams.get("page"));
  const currentPage = Number.isInteger(requestedPage) && requestedPage > 0
    ? requestedPage
    : 1;

  const [loadState, setLoadState] = useState({
    key: null,
    posts: [],
    total: 0,
    pages: 1,
    error: "",
  });
  const requestKey = JSON.stringify([searchTerm, selectedCategory, sortTerm, currentPage]);
  const loading = loadState.key !== requestKey;
  const loadError = loading ? "" : loadState.error;

  const updateSearchParams = (updates, { resetPage = false, replace = false } = {}) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      Object.entries(updates).forEach(([key, value]) => {
        if (value) next.set(key, value);
        else next.delete(key);
      });
      if (resetPage) next.delete("page");
      return next;
    }, { replace });
  };

  useEffect(() => {
    let active = true;
    appwriteService.getPosts({
      search: searchTerm,
      category: selectedCategory,
      sort: sortTerm,
      page: currentPage,
      limit: postsPerPage,
    })
      .then((result) => {
        if (active) {
          const documents = Array.isArray(result?.documents) ? result.documents : [];
          const total = Number.isFinite(result?.total) ? result.total : documents.length;
          const pages = Math.max(
            1,
            Number.isFinite(result?.pages)
              ? result.pages
              : Math.ceil(total / postsPerPage),
          );
          setLoadState({ key: requestKey, posts: documents, total, pages, error: "" });
        }
      })
      .catch((error) => {
        if (active) {
          setLoadState({
            key: requestKey,
            posts: [],
            total: 0,
            pages: 1,
            error: error.message || "Posts could not be loaded.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [searchTerm, selectedCategory, sortTerm, currentPage, requestKey]);

  useEffect(() => {
    if (loading || !loadState.total || currentPage <= loadState.pages) return;
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set("page", String(loadState.pages));
      return next;
    }, { replace: true });
  }, [currentPage, loadState.pages, loadState.total, loading, setSearchParams]);

  const posts = loading ? [] : loadState.posts;
  const total = loading ? 0 : loadState.total;
  const totalPages = loading ? 1 : loadState.pages;

  return (
    <main className="min-h-screen bg-[var(--paper)] py-8 text-[var(--ink)] sm:py-12">
      <Container>
        <div className="mx-auto max-w-6xl px-4">
          <header className="border-b border-[var(--ink)] pb-7">
            <div className="flex flex-wrap items-end justify-between gap-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--burgundy)]">Scriptora journal</p>
                <h1 className="mt-3 editorial-title text-5xl leading-none sm:text-7xl">Explore stories.</h1>
                <p className="mt-4 max-w-2xl text-sm leading-6 text-[var(--ink-muted)] sm:text-base">
                  Discover thoughtful perspectives and ideas shared by writers around the world.
                </p>
              </div>
              <Link to="/add-post" className="border-b border-[var(--ink)] pb-2 text-[10px] font-bold uppercase tracking-[0.14em]">Write a story</Link>
            </div>
          </header>

          <section className="border-b border-[var(--border)] py-6 sm:py-8" aria-label="Filter stories">
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="flex min-w-0 flex-1 items-center border border-[var(--border)] bg-[var(--surface)] px-4 focus-within:border-[var(--burgundy)]">
                  <Search size={17} className="mr-3 shrink-0 text-[var(--ink-muted)]" />
                  <label htmlFor="search-posts" className="sr-only">Search stories</label>
                  <input
                    id="search-posts"
                    type="text"
                    value={searchTerm}
                    onChange={(event) => {
                      updateSearchParams(
                        { search: event.target.value },
                        { resetPage: true, replace: true },
                      );
                    }}
                    placeholder="Search stories, writers and topics"
                    className="min-w-0 flex-1 bg-transparent py-3.5 text-sm outline-none placeholder:text-[var(--ink-muted)]"
                  />
                </div>
                <Button
                  type="button"
                  onClick={() => {
                    updateSearchParams(
                      { search: searchTerm.trim() },
                      { resetPage: true, replace: true },
                    );
                  }}
                  className="rounded-none px-5 py-3 text-xs uppercase tracking-[0.12em]"
                >
                  Search
                </Button>
                <label className="sr-only" htmlFor="story-sort">Sort stories</label>
                <select
                  id="story-sort"
                  value={sortTerm}
                  onChange={(event) => updateSearchParams(
                    { sort: event.target.value === "latest" ? "" : event.target.value },
                    { resetPage: true },
                  )}
                  className="border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--ink)] outline-none focus:border-[var(--burgundy)]"
                >
                  <option value="latest">Latest</option>
                  <option value="oldest">Oldest</option>
                  <option value="popular">Most popular</option>
                  <option value="trending">Trending</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-2">
                {categories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    onClick={() => updateSearchParams(
                      { category: category === "All" ? "" : category },
                      { resetPage: true },
                    )}
                    aria-pressed={selectedCategory === category}
                    className={`border px-3.5 py-2 text-[10px] font-bold uppercase tracking-[0.1em] transition ${
                      selectedCategory === category
                        ? "border-[var(--burgundy)] bg-[var(--burgundy)] text-white"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--burgundy)] hover:text-[var(--burgundy)]"
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {loadError ? (
            <div className="my-10 border-l-2 border-[var(--burgundy)] bg-[var(--surface)] px-5 py-4 text-sm text-[var(--burgundy)]" role="alert">{loadError}</div>
          ) : loading ? (
            <div className="grid gap-x-7 gap-y-10 py-8 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading stories" role="status">
              {[0, 1, 2, 3, 4, 5].map((item) => <div key={item} className="animate-pulse">
                <div className="aspect-[4/3] bg-[var(--surface-muted)]" />
                <div className="mt-5 h-3 w-1/3 bg-[var(--surface-muted)]" />
                <div className="mt-3 h-8 w-4/5 bg-[var(--surface-muted)]" />
                <div className="mt-3 h-4 w-full bg-[var(--surface-muted)]" />
              </div>)}
            </div>
          ) : total > 0 ? (
            <>
              <div className="grid gap-x-7 gap-y-10 py-8 sm:grid-cols-2 lg:grid-cols-3">
                {posts.map((post) => <PostCard key={post.$id} {...post} />)}
              </div>
              <nav className="flex flex-col items-center justify-between gap-4 border-t border-[var(--border)] py-5 text-sm sm:flex-row" aria-label="Story pagination">
                <p className="text-[var(--ink-muted)]">Page {currentPage} of {totalPages} <span className="px-2">·</span>{total} stories</p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateSearchParams({ page: currentPage > 2 ? String(currentPage - 1) : "" })}
                    disabled={currentPage === 1}
                    className="border border-[var(--border)] px-4 py-2 text-xs font-semibold transition hover:border-[var(--burgundy)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSearchParams({ page: String(currentPage + 1) })}
                    disabled={currentPage === totalPages}
                    className="border border-[var(--burgundy)] bg-[var(--burgundy)] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[var(--burgundy-deep)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </nav>
            </>
          ) : (
            <div className="border-b border-[var(--border)] px-4 py-16 text-center sm:py-24">
              <Search size={26} className="mx-auto text-[var(--gold)]" />
              <h2 className="mt-4 editorial-title text-3xl">{hasActiveFilters ? "No stories match your filters." : "No stories published yet."}</h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--ink-muted)]">
                {hasActiveFilters ? "Try a different search or category to discover more of the journal." : "When writers publish, their stories will appear here."}
              </p>
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={() => updateSearchParams({ search: "", category: "" }, { resetPage: true })}
                  className="mt-5 border-b border-[var(--ink)] pb-1 text-xs font-bold uppercase tracking-[0.12em]"
                >
                  Clear filters
                </button>
              ) : (
                <Link to="/add-post" className="mt-5 inline-flex border-b border-[var(--ink)] pb-1 text-xs font-bold uppercase tracking-[0.12em]">Write the first story</Link>
              )}
            </div>
          )}
        </div>
      </Container>
    </main>
  );
};

export default AllPosts;
