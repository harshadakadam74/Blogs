import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { FileText, Heart, Users, UserPlus } from "lucide-react";
import apiService from "../../services/api";

function AccountStats() {
  const userData = useSelector((state) => state.auth.userData);
  const [stats, setStats] = useState({
    posts: 0,
    likes: 0,
    followers: 0,
    following: 0,
  });
  const [loading, setLoading] = useState(Boolean(userData));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!userData) return undefined;

    let active = true;
    Promise.all([
      apiService.getPostsByUser(userData.$id),
      apiService.getUserLikes(),
      apiService.getFollowers(userData.$id),
      apiService.getFollowing(userData.$id),
    ])
      .then(([posts, likes, followers, following]) => {
        if (!active) return;
        setStats({
          posts: posts.documents.length,
          likes: likes.documents.length,
          followers: followers.documents.length,
          following: following.documents.length,
        });
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Account stats could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userData]);

  const items = [
    { title: "Posts", value: stats.posts, icon: FileText, color: "text-emerald-600", bg: "bg-emerald-50" },
    { title: "Likes", value: stats.likes, icon: Heart, color: "text-red-500", bg: "bg-red-50" },
    { title: "Followers", value: stats.followers, icon: Users, color: "text-blue-600", bg: "bg-blue-50" },
    { title: "Following", value: stats.following, icon: UserPlus, color: "text-purple-600", bg: "bg-purple-50" },
  ];

  return (
    <div id="stats" className="mx-auto mt-8 w-full max-w-5xl">
      <h2 className="mb-6 text-center text-2xl font-bold">Account Stats</h2>
      {error && <p className="mb-4 text-center text-sm text-red-600" role="alert">{error}</p>}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="rounded-3xl bg-white p-6 shadow-lg">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm uppercase text-gray-500">{item.title}</h3>
                  <p className={`mt-3 text-4xl font-black ${item.color}`}>
                    {loading ? "—" : item.value}
                  </p>
                </div>
                <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${item.bg}`}>
                  <Icon size={26} className={item.color} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default AccountStats;
