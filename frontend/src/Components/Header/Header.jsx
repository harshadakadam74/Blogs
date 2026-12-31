import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { Menu, Moon, Plus, Search, Sun, X } from "lucide-react";
import { Container, Logo } from "../index";

function Header() {
  const authStatus = useSelector((state) => state.auth.status);
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    window.localStorage.setItem("scriptora-theme", dark ? "dark" : "light");
  }, [dark]);

  const closeAndNavigate = (path) => {
    setMenuOpen(false);
    navigate(path);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--paper)_92%,transparent)] backdrop-blur-xl">
      <Container>
        <nav className="flex h-20 items-center justify-between" aria-label="Primary navigation">
          <Link to="/" aria-label="Scriptora home"><Logo /></Link>
          <div className="hidden items-center gap-7 lg:flex">
            <Link className="nav-link" to="/all-posts">Discover</Link>
            <Link className="nav-link" to="/all-posts?sort=trending">Trending</Link>
            <Link className="nav-link" to="/all-posts?sort=latest">Stories</Link>
            {authStatus && <Link className="nav-link" to="/ai-studio">AI Studio</Link>}
          </div>
          <div className="hidden items-center gap-3 lg:flex">
            <button type="button" onClick={() => closeAndNavigate("/all-posts")} className="grid h-10 w-10 place-items-center text-[var(--ink)]" aria-label="Search stories">
              <Search size={18} />
            </button>
            <button type="button" onClick={() => setDark((value) => !value)} className="grid h-10 w-10 place-items-center border-l border-[var(--border)] pl-3" aria-label={dark ? "Use light theme" : "Use dark theme"}>
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {authStatus ? (
              <>
                <Link to="/profile" className="px-3 text-sm font-semibold">Profile</Link>
                <Link to="/settings" className="px-2 text-sm font-semibold">Settings</Link>
                <Link to="/add-post" className="inline-flex h-11 items-center gap-2 bg-[var(--burgundy)] px-5 text-xs font-bold uppercase tracking-[0.12em] text-white">
                  <Plus size={16} /> Write
                </Link>
              </>
            ) : (
              <>
                <Link to="/login" className="px-3 text-sm font-semibold">Log in</Link>
                <Link to="/signup" className="inline-flex h-11 items-center bg-[var(--burgundy)] px-5 text-xs font-bold uppercase tracking-[0.12em] text-white">Join</Link>
              </>
            )}
          </div>
          <button type="button" onClick={() => setMenuOpen((value) => !value)} className="grid h-11 w-11 place-items-center lg:hidden" aria-expanded={menuOpen} aria-label="Toggle navigation">
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </nav>
        {menuOpen && (
          <div className="border-t border-[var(--border)] pb-5 pt-3 lg:hidden">
            <div className="grid gap-1">
              {[
                ["Discover", "/all-posts"],
                ["Trending", "/all-posts?sort=trending"],
                ["Stories", "/all-posts?sort=latest"],
                ...(authStatus ? [["AI Studio", "/ai-studio"], ["Write", "/add-post"], ["Profile", "/profile"], ["Settings", "/settings"]] : [["Log in", "/login"], ["Join", "/signup"]]),
              ].map(([label, path]) => (
                <button key={path} type="button" onClick={() => closeAndNavigate(path)} className="border-b border-[var(--border)] py-4 text-left font-serif text-xl">
                  {label}
                </button>
              ))}
              <button type="button" onClick={() => setDark((value) => !value)} className="mt-3 flex items-center gap-2 py-3 text-sm">
                {dark ? <Sun size={17} /> : <Moon size={17} />}
                <span>{dark ? "Light theme" : "Dark theme"}</span>
              </button>
            </div>
          </div>
        )}
      </Container>
    </header>
  );
}

export default Header;
