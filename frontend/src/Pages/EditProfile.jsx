import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button, Container } from "../Components";
import appwriteService from "../services/api";
import { Image } from "lucide-react";
import { login } from "../Store/authSlice";

function EditProfile() {
  const userData = useSelector((state) => state.auth.userData);
  const dispatch = useDispatch();

  const [name, setName] = useState(userData?.name || "");
  const [bio, setBio] = useState(userData?.bio || "");
  const [avatar, setAvatar] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError("");
    setMessage("");
    if (
      !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      setAvatar(null);
      setPreview(null);
      setError("Choose a JPEG, PNG, WebP, or GIF image up to 5 MB.");
      e.currentTarget.value = "";
      return;
    }

    setAvatar(file);
    setPreview(URL.createObjectURL(file));
  };

  const handleSave = async () => {
    if (!userData) return;
    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length > 80) {
      setError("Name must be between 1 and 80 characters.");
      return;
    }
    if (bio.trim().length > 500) {
      setError("Bio must be 500 characters or fewer.");
      return;
    }

    setMessage("");
    setError("");
    try {
      setLoading(true);

      const profile = await appwriteService.updateUserProfile({
        name: trimmedName,
        bio: bio.trim(),
      });
      dispatch(login(profile.user));

      if (avatar) {
        const uploaded = await appwriteService.uploadAvatar(avatar);
        const result = await appwriteService.updateUserAvatar(userData.$id, uploaded.$id);
        dispatch(login(result.user));
        setAvatar(null);
        setPreview(null);
      }

      setName(trimmedName);
      setMessage("Profile updated successfully.");
    } catch (saveError) {
      setError(saveError.message || "Profile changes could not be saved.");
    } finally {
      setLoading(false);
    }
  };

  const avatarSrc = preview
    ? preview
    : userData?.avatar
    ? appwriteService.getAvatarPreview(userData.avatar)
    : null;

  return (
    <Container>
      <div className="max-w-3xl mx-auto py-12 px-4">

        {/* HEADER */}
        <div className="text-center mb-10">
          <h1 className="editorial-title text-5xl text-[var(--ink)]">
            Edit Profile
          </h1>
          <p className="text-[var(--ink-muted)] mt-2">
            Update your personal information
          </p>
        </div>

        {/* CARD */}
        <div className="border-y border-[var(--border)] bg-[var(--surface)] p-6 sm:p-8 md:p-10">

          {/* AVATAR */}
          <div className="flex flex-col items-center mb-8">

            <div className="relative">
              <div className="rounded-full border border-[var(--gold)] p-1">

                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt="avatar"
                    className="w-32 h-32 rounded-full object-cover border-4 border-[var(--surface)]"
                  />
                ) : (
                  <div className="w-32 h-32 rounded-full bg-[var(--burgundy-deep)] flex items-center justify-center text-white text-4xl font-black editorial-title">
                    {userData?.name?.charAt(0)?.toUpperCase()}
                  </div>
                )}

              </div>

              {/* upload button */}
              <label className="absolute bottom-2 right-2 w-9 h-9 bg-[var(--surface)] text-[var(--burgundy)] rounded-full flex items-center justify-center border border-[var(--border)] cursor-pointer hover:scale-110 transition">
                <Image size={16} />
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={handleAvatarChange}
                />
              </label>
            </div>

            <p className="text-sm text-[var(--ink-muted)] mt-3">
              Click to update profile photo
            </p>
          </div>

          {/* FORM */}
          <div className="space-y-5">

            {/* NAME */}
            <div>
              <label className="text-sm text-[var(--ink-muted)]">Name</label>
              <input
                value={name}
                maxLength={80}
                onChange={(e) => setName(e.target.value)}
                className="w-full mt-1 px-4 py-3 border border-[var(--border)] bg-[var(--paper)] text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]"
                placeholder="Enter your name"
              />
            </div>

            <div>
              <label className="text-sm text-[var(--ink-muted)]" htmlFor="profile-bio">Author bio</label>
              <textarea
                id="profile-bio"
                value={bio}
                maxLength={500}
                rows={4}
                onChange={(event) => setBio(event.target.value)}
                className="w-full mt-1 px-4 py-3 border border-[var(--border)] bg-[var(--paper)] text-[var(--ink)] focus:outline-none focus:ring-2 focus:ring-[var(--gold)]"
                placeholder="A few words about the stories you love to tell"
              />
              <p className="mt-1 text-right text-xs text-[var(--ink-muted)]">{bio.length}/500</p>
            </div>

            {/* EMAIL */}
            <div>
              <label className="text-sm text-[var(--ink-muted)]">Email</label>
              <input
                value={userData?.email || ""}
                disabled
                className="w-full mt-1 px-4 py-3 border border-[var(--border)] bg-[var(--surface-muted)] text-[var(--ink-muted)]"
              />
            </div>

          </div>

          {error && <p className="mt-4 text-sm text-[var(--burgundy)]" role="alert">{error}</p>}
          {message && <p className="mt-4 text-sm text-[var(--ink)]" role="status">{message}</p>}

          {/* SAVE BUTTON */}
          <Button
            onClick={handleSave}
            disabled={loading}
            className="w-full mt-8 py-3 rounded-none"
          >
            {loading ? "Saving..." : "Save Changes"}
          </Button>

        </div>
      </div>
    </Container>
  );
}

export default EditProfile;