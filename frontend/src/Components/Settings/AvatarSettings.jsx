import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Camera } from "lucide-react";
import apiService from "../../services/api";
import { login } from "../../Store/authSlice";
import Button from "../Button";

const supportedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const maxFileSize = 5 * 1024 * 1024;

function AvatarSettings() {
  const userData = useSelector((state) => state.auth.userData);
  const dispatch = useDispatch();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const handleAvatarSelect = (event) => {
    const selected = event.currentTarget.files?.[0] || null;
    setError("");
    setMessage("");
    if (!selected) {
      setFile(null);
      setPreview("");
      return;
    }
    if (!supportedTypes.includes(selected.type) || selected.size > maxFileSize) {
      setFile(null);
      setPreview("");
      setError("Choose a JPEG, PNG, WebP, or GIF image up to 5 MB.");
      event.currentTarget.value = "";
      return;
    }
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  };

  const handleUploadAvatar = async () => {
    if (!file || !userData) {
      setError("Choose an image before saving.");
      return;
    }

    setLoading(true);
    setError("");
    setMessage("");
    try {
      const uploaded = await apiService.uploadAvatar(file);
      const result = await apiService.updateUserAvatar(userData.$id, uploaded.$id);
      dispatch(login(result.user));
      setFile(null);
      setPreview("");
      setMessage("Profile photo updated.");
    } catch (uploadError) {
      setError(uploadError.message || "The profile photo could not be updated.");
    } finally {
      setLoading(false);
    }
  };

  const currentAvatar = preview || (
    userData?.avatar ? apiService.getAvatarPreview(userData.avatar) : ""
  );

  return (
    <div id="avatar" className="mx-auto mt-10 max-w-3xl rounded-2xl border border-gray-200 bg-white p-6 shadow-sm md:p-10">
      <h2 className="text-center text-xl font-semibold text-gray-800 md:text-2xl">
        Edit Profile Photo
      </h2>
      <p className="mt-1 text-center text-sm text-gray-500">
        Choose a new profile picture for your account.
      </p>

      <div className="mt-8 flex flex-col items-center">
        <div className="relative">
          {currentAvatar ? (
            <img
              src={currentAvatar}
              alt="Profile preview"
              className="h-36 w-36 rounded-full border border-gray-200 object-cover md:h-44 md:w-44"
            />
          ) : (
            <div className="flex h-36 w-36 items-center justify-center rounded-full border border-gray-200 bg-gray-100 text-4xl font-semibold text-gray-600 md:h-44 md:w-44">
              {userData?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>
          )}
          <label className="absolute bottom-2 right-2 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/80 text-white shadow-md">
            <Camera size={16} />
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              onChange={handleAvatarSelect}
            />
          </label>
        </div>

        <label className="mt-6 flex w-full max-w-md cursor-pointer flex-col items-center justify-center rounded-xl border border-gray-200 p-6 text-center hover:bg-gray-50">
          <span className="text-sm font-medium text-gray-700">
            {file ? file.name : "Choose a profile photo"}
          </span>
          <span className="mt-1 text-xs text-gray-400">JPG, PNG, WebP, or GIF up to 5 MB</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="sr-only"
            onChange={handleAvatarSelect}
          />
        </label>

        {error && <p className="mt-4 text-sm text-red-600" role="alert">{error}</p>}
        {message && <p className="mt-4 text-sm text-green-700" role="status">{message}</p>}
        <Button
          type="button"
          className="mt-6"
          disabled={loading || !file}
          onClick={handleUploadAvatar}
        >
          {loading ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}

export default AvatarSettings;
