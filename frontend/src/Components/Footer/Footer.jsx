import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Link to="/" className="editorial-title text-3xl font-bold tracking-[0.08em]">SCRIPTORA</Link>
            <p className="mt-3 max-w-xs text-sm leading-6 text-[var(--ink-muted)]">A premium home for beautiful stories, creative ideas and inspiring writers.</p>
          </div>
          <div>
            <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--burgundy)]">Discover</h2>
            <div className="mt-4 grid gap-3 text-sm"><Link to="/all-posts">All stories</Link><Link to="/all-posts?sort=trending">Trending</Link><Link to="/all-posts?sort=latest">Latest</Link></div>
          </div>
          <div>
            <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--burgundy)]">Scriptora</h2>
            <div className="mt-4 grid gap-3 text-sm"><Link to="/profile">Profile</Link><Link to="/add-post">Write a story</Link></div>
          </div>
          <div>
            <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--burgundy)]">Information</h2>
          </div>
        </div>
        <div className="mt-12 flex flex-col gap-3 border-t border-[var(--border)] pt-6 text-xs text-[var(--ink-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Scriptora. Stories worth your time.</p>
          <p>Independent publishing</p>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
