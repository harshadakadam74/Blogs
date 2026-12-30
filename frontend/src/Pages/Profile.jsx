import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Image, PenLine } from "lucide-react";
import { Button, Container, PostCard } from "../Components";
import EditorialImage from "../Components/EditorialImage";
import appwriteService from "../services/api";
import { login } from "../Store/authSlice";

function Profile() {
  const userData = useSelector((state) => state.auth.userData);
  const dispatch = useDispatch();
  const [posts, setPosts] = useState([]);
  const [stats, setStats] = useState(null);
  const [loadedUserId, setLoadedUserId] = useState(null);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [error, setError] = useState("");
  const loading = loadedUserId !== userData?.$id;

  useEffect(() => {
    if (!userData) return undefined;
    let active = true;
    Promise.all([
      appwriteService.getPostsByUser(userData.$id),
      appwriteService.getDashboard(),
    ])
      .then(([postResponse, dashboard]) => {
        if (!active) return;
        setPosts(postResponse?.documents || []);
        setStats(dashboard?.stats || {});
        setError("");
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Your profile could not be loaded.");
      })
      .finally(() => {
        if (active) setLoadedUserId(userData.$id);
      });
    return () => { active = false; };
  }, [userData]);

  const publishedPosts = useMemo(
    () => posts.filter((post) => post.status === "active"),
    [posts],
  );

  const handleAvatarUpload = async (event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setError("");
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Choose a JPEG, PNG, WebP, or GIF image up to 5 MB.");
      event.currentTarget.value = "";
      return;
    }
    setAvatarLoading(true);
    try {
      const uploaded = await appwriteService.uploadAvatar(file);
      const result = await appwriteService.updateUserAvatar(userData.$id, uploaded.$id);
      dispatch(login(result.user));
    } catch (uploadError) {
      setError(uploadError.message || "Profile photo could not be updated.");
    } finally {
      setAvatarLoading(false);
      input.value = "";
    }
  };

  const profileStats = [
    { label: "Published stories", value: stats?.published ?? publishedPosts.length, to: "/profile/posts" },
    { label: "Total reads", value: stats?.views },
    { label: "Followers", value: stats?.followers, to: "/profile/followers" },
    { label: "Following", value: stats?.following, to: "/profile/following" },
    { label: "Bookmarks", value: stats?.bookmarks, to: "/profile/bookmarks" },
    { label: "Blog likes", value: stats?.likes },
  ].filter((stat) => stat.value !== undefined && stat.value !== null);

  return (
    <main className="min-h-screen bg-[var(--paper)] py-8 sm:py-12">
      <Container>
        <div className="mx-auto max-w-6xl px-4">
          <section className="border-y border-[var(--border)] bg-[var(--surface)] px-5 py-8 sm:px-10 sm:py-12">
            <div className="flex flex-col gap-7 sm:flex-row sm:items-center sm:gap-10">
              <div className="relative mx-auto sm:mx-0">
                {userData?.avatar ? (
                  <EditorialImage
                    fileId={userData.avatar}
                    alt={`${userData.name} profile`}
                    className="h-32 w-32 rounded-full border border-[var(--border)] sm:h-40 sm:w-40"
                  />
                ) : (
                  <div className="grid h-32 w-32 place-items-center rounded-full border border-[var(--gold)] bg-[var(--surface-muted)] editorial-title text-5xl text-[var(--burgundy)] sm:h-40 sm:w-40 sm:text-6xl">
                    {userData?.name?.charAt(0)?.toUpperCase() || "S"}
                  </div>
                )}
                <label className="absolute bottom-1 right-1 grid h-10 w-10 cursor-pointer place-items-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--burgundy)]" aria-label="Update profile photo">
                  {avatarLoading ? <span className="text-xs">...</span> : <Image size={17} />}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="sr-only"
                    onChange={handleAvatarUpload}
                    disabled={avatarLoading}
                  />
                </label>
              </div>
              <div className="min-w-0 flex-1 text-center sm:text-left">
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--burgundy)]">Writer&apos;s profile</p>
                <h1 className="mt-2 editorial-title text-5xl leading-none sm:text-6xl">{userData?.name}</h1>
                {userData?.bio && <p className="mt-3 text-sm text-[var(--ink-muted)]">{userData.bio}</p>}
                <div className="mt-5 flex flex-wrap justify-center gap-3 sm:justify-start">
                  <Link to="/edit-profile"><Button className="rounded-none px-5 py-2.5 text-xs uppercase tracking-[0.12em]"><PenLine size={15} /> Edit profile</Button></Link>
                  <Link to="/add-post" className="inline-flex items-center border border-[var(--border)] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.12em]">Write a story</Link>
                </div>
              </div>
            </div>
            <div className="mt-9 grid grid-cols-2 border-t border-[var(--border)] pt-5 sm:grid-cols-3 lg:grid-cols-6">
              {profileStats.map((stat) => {
                const content = (
                  <>
                    <span className="editorial-title text-3xl text-[var(--ink)]">{stat.value}</span>
                    <span className="mt-1 block text-[10px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">{stat.label}</span>
                  </>
                );
                return stat.to ? (
                  <Link key={stat.label} to={stat.to} className="border-r border-[var(--border)] px-3 py-3 text-center transition-colors last:border-r-0 hover:bg-[var(--paper)]">
                    {content}
                  </Link>
                ) : (
                  <div key={stat.label} className="border-r border-[var(--border)] px-3 py-3 text-center last:border-r-0">
                    {content}
                  </div>
                );
              })}
            </div>
          </section>

          {error && <p className="mt-6 border-l-2 border-[var(--burgundy)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--burgundy)]" role="alert">{error}</p>}

          <section className="py-10 sm:py-14">
            <div className="mb-7 flex items-end justify-between border-b border-[var(--ink)] pb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--burgundy)]">From the author</p>
                <h2 className="mt-2 editorial-title text-4xl sm:text-5xl">Published stories</h2>
              </div>
              {!loading && <span className="text-xs text-[var(--ink-muted)]">{publishedPosts.length} {publishedPosts.length === 1 ? "story" : "stories"}</span>}
            </div>

            {loading ? (
              <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading published stories">
                {[0, 1, 2].map((item) => <div key={item} className="aspect-[4/3] animate-pulse bg-[var(--surface-muted)]" />)}
              </div>
            ) : publishedPosts.length > 0 ? (
              <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
                {publishedPosts.map((post) => <PostCard key={post.$id} {...post} />)}
              </div>
            ) : (
              <div className="border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-12 text-center">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--burgundy)]">The first page is still unwritten</p>
                <h3 className="mt-3 editorial-title text-3xl">You haven&apos;t published a story yet.</h3>
                <p className="mt-2 text-sm text-[var(--ink-muted)]">Your published writing will appear here for readers to discover.</p>
                <Link to="/add-post" className="mt-6 inline-flex bg-[var(--burgundy)] px-5 py-3 text-xs font-bold uppercase tracking-[0.12em] text-white">Publish your first story</Link>
              </div>
            )}
          </section>
        </div>
      </Container>
    </main>
  );
}

export default Profile;
