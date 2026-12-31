import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, Link } from "react-router-dom";
import appwriteService from "../services/api";
import authService from "../services/auth";
import {
  LogOut,
  UserPen,
  Image,
  LockKeyhole,
  BellRing,
  SunMoon,
  ChartLine,
} from "lucide-react";

import { login, logout } from "../Store/authSlice";

function Settings() {
  const userData = useSelector((state) => state.auth.userData);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [profileName, setProfileName] = useState(userData?.name || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [actionError, setActionError] = useState("");

  const [totalPosts, setTotalPosts] = useState(0);
  const [likedPosts, setLikedPosts] = useState(0);
  const [followers, setFollowers] = useState(0);
  const [following, setFollowing] = useState(0);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");

  useEffect(() => {
    if (!userData) return;

    let isMounted = true;

    const fetchStats = async () => {
      setStatsLoading(true);
      try {
        setStatsError("");
        const [posts, likes, followersRes, followingRes] = await Promise.all([
          appwriteService.getPostsByUser(userData.$id),
          appwriteService.getUserLikes(userData.$id),
          appwriteService.getFollowers(userData.$id),
          appwriteService.getFollowing(userData.$id),
        ]);

        if (!isMounted) return;

        setTotalPosts(posts?.documents?.length ?? 0);
        setLikedPosts(likes?.documents?.length ?? 0);
        setFollowers(followersRes?.documents?.length ?? 0);
        setFollowing(followingRes?.documents?.length ?? 0);
      } catch (error) {
        if (isMounted) setStatsError(error.message || "Account statistics could not be loaded.");
      } finally {
        if (isMounted) setStatsLoading(false);
      }
    };

    fetchStats();

    return () => {
      isMounted = false;
    };
  }, [userData]);


  const handleSaveProfile = async () => {
    const name = profileName.trim();
    if (!name || name.length > 80) {
      setProfileMessage("");
      setActionError("Name must be between 1 and 80 characters.");
      return;
    }

    setSavingProfile(true);
    setProfileMessage("");
    setActionError("");
    try {
      const response = await appwriteService.updateUserName(userData.$id, name);
      dispatch(login(response.user));
      setProfileName(response.user.name);
      setProfileMessage("Profile name updated.");
    } catch (error) {
      setActionError(error.message || "Profile settings could not be saved.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = async () => {
    setActionError("");
    try {
      await authService.logout();
      dispatch(logout());
      navigate("/login", { replace: true });
    } catch (error) {
      setActionError(error.message || "You could not be signed out. Please try again.");
    }
  };

  return (
    <div className="editorial-page min-h-screen bg-[var(--paper)] py-8">
      <div className="max-w-4xl mx-auto px-4">
        <h1 className="text-2xl font-semibold text-center  text-gray-900 mb-5">
          {" "}
          Settings
        </h1>

        <div className="lg:hidden bg-white rounded-2xl overflow-hidden mx-4 mt-4 shadow-sm">
          <nav className="divide-y divide-gray-100">
            <Link
              to="/profile"
              className="flex items-center text-center gap-3 active:bg-gray-50 px-4 py-4 text-sm hover:text-pink-700 transition"
            >
              <UserPen size={18} />
              <span>Profile</span>
            </Link>
            <Link
              to="/settings/avatar"
              className="flex items-center text-center gap-3 active:bg-gray-50 px-4 py-4 text-sm hover:text-pink-700 transition"
            >
              <Image size={18} />
              <span>Avatar</span>
            </Link>
            <Link
              to="/settings/security"
              className="flex items-center text-center gap-3 active:bg-gray-50 px-4 py-4 text-sm hover:text-pink-700 transition"
            >
              <LockKeyhole size={18} />
              <span>Security</span>
            </Link>
            <Link
              to="/settings/notifications"
              className="flex items-center text-center gap-3 active:bg-gray-50 px-4 py-4 text-sm hover:text-pink-700 transition"
            >
              <BellRing size={18} />
              <span>Notification</span>
            </Link>
            <Link
              to="/settings/appearance"
              className="flex items-center text-center gap-3 active:bg-gray-50 px-4 py-4 text-sm hover:text-pink-700 transition"
            >
              <SunMoon size={18} />
              <span>Appearance</span>
            </Link>
            <Link
              to="/settings/stats"
              className="flex items-center text-center gap-3 active:bg-gray-50 px-4 py-4 text-sm hover:text-pink-700 transition"
            >
              <ChartLine size={18} />
              <span>Account Stats</span>
            </Link>

            <button
              onClick={handleLogout}
              className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-red-500 hover:bg-red-50 transition"
            >
              <LogOut size={18} />
              <span>Logout</span>
            </button>
          </nav>
        </div>

        <div className="lg:flex   lg:gap-10">
          {/* Sidebar */}
          <div className="hidden lg:block bg-white rounded-3xl p-6 shadow-lg h-fit lg:sticky lg:top-24">
            <div className="bg-white rounded-2xl shadow-sm p-6">
              <nav className="divide-y divide-gray-100">
                <Link
                  to={`/profile`}
                  className="flex items-center gap-3 px-4 py-4 text-sm hover:bg-gray-50"
                >
                  <UserPen size={18} />

                  <span>Profile</span>
                </Link>

                <Link
                  to={`/settings/avatar`}
                  className="flex items-center gap-3 px-4 py-4 text-sm hover:bg-gray-50"
                >
                  <Image size={18} />

                  <span>Avatar</span>
                </Link>

                <Link
                  to={`/settings/security`}
                  className="flex items-center gap-3 px-4 py-4 text-sm hover:bg-gray-50"
                >
                  <LockKeyhole size={18} />

                  <span>Security</span>
                </Link>

                <Link
                  to={`/settings/notifications`}
                  className="flex items-center gap-3 px-4 py-4 text-sm hover:bg-gray-50"
                >
                  <BellRing size={18} />

                  <span>Notifications</span>
                </Link>

                <Link
                  to={`/settings/appearance`}
                  className="flex items-center gap-3 px-4 py-4 text-sm hover:bg-gray-50"
                >
                  <SunMoon size={18} />

                  <span>Appearance</span>
                </Link>

                <Link
                  to={`/settings/stats`}
                  className="flex items-center gap-3 px-4 py-4 text-sm hover:bg-gray-50"
                >
                  <ChartLine size={18} />

                  <span>Stats</span>
                </Link>

                <button
                  onClick={handleLogout}
                  className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-red-500 hover:bg-red-50 transition"
                >
                  <LogOut size={18} />

                  <span>Logout</span>
                </button>
              </nav>
            </div>
          </div>

          <div
            id="profile"
            className="bg-white border w-full border-gray-200 rounded-xl p-6 scroll-mt-24"
          >
            {/* Header */}

            <div className="mb-6">
              <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                <UserPen size={20} className="text-gray-700" />

                <span>Profile Information</span>
              </h2>

              <p className="text-sm text-gray-500 mt-1">
                Update your personal information and profile details.
              </p>
            </div>

            {/* Form */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-1 gap-6">
                {/* Full Name */}
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Full Name
                  </label>

                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder="Enter your full name"
                    className="
          w-full
          bg-[#fafafa]
          border border-gray-200
          rounded-lg
          px-4 py-3
          text-sm
          focus:outline-none
          focus:border-gray-400
        "
                  />
                </div>

                {/* Email */}
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Email Address
                  </label>

                  <input
                    type="email"
                    disabled
                    value={userData?.email || ""}
                    className="
          w-full
          bg-gray-100
          border border-gray-200
          rounded-lg
          px-4 py-3
          text-sm
          text-gray-500
          cursor-not-allowed
        "
                  />
                </div>
              </div>

              {/* Save Button */}
              <div className="flex justify-end">
                <button
                  onClick={handleSaveProfile}
                  disabled={savingProfile}
                  className="
       w-full
        px-5 py-3
        text-sm font-semibold
        text-white
        bg-black
        rounded-lg
        hover:bg-gray-900
        transition
        mt-3
      "
                >
                  {savingProfile ? "Saving..." : "Save Changes"}
                </button>
              </div>
              {actionError && <p className="mt-3 text-sm text-red-600" role="alert">{actionError}</p>}
              {profileMessage && <p className="mt-3 text-sm text-green-700" role="status">{profileMessage}</p>}
            </div>

            <div
              id="stats"
              className="bg-white border border-gray-200 rounded-xl p-6 scroll-mt-24 mt-6"
            >
              {/* Header */}

              <h2 className="text-base font-semibold text-gray-900 mb-4">
                Account Stats
              </h2>
              {statsError && <p className="mb-3 text-sm text-[var(--burgundy)]" role="alert">{statsError}</p>}

              {/* Stats list */}

              <div className="divide-y divide-gray-200">
                <div className="flex items-center justify-between py-3">
                  <span className="text-sm text-gray-600">Posts</span>

                  <span className="text-sm font-semibold text-gray-900">
                    {statsLoading ? "Loading..." : statsError ? "—" : totalPosts}
                  </span>
                </div>

                <div className="flex items-center justify-between py-3">
                  <span className="text-sm text-gray-600">Liked Posts</span>

                  <span className="text-sm font-semibold text-gray-900">
                    {statsLoading ? "Loading..." : statsError ? "—" : likedPosts}
                  </span>
                </div>

                <div className="flex items-center justify-between py-3">
                  <span className="text-sm text-gray-600">Followers</span>

                  <span className="text-sm font-semibold text-gray-900">
                    {statsLoading ? "Loading..." : statsError ? "—" : followers}
                  </span>
                </div>

                <div className="flex items-center justify-between py-3">
                  <span className="text-sm text-gray-600">Following</span>

                  <span className="text-sm font-semibold text-gray-900">
                    {statsLoading ? "Loading..." : statsError ? "—" : following}
                  </span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}

export default Settings;
