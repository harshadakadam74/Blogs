import { useEffect, useState } from "react";
import { Bell, Mail, UserPlus } from "lucide-react";
import apiService from "../../services/api";
import Button from "../Button";

function NotificationSettings() {
  const [emailNotifications, setEmailNotifications] = useState(false);
  const [newFollowerAlerts, setNewFollowerAlerts] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiService.getNotificationSettings()
      .then((settings) => {
        if (!active || !settings) return;
        setEmailNotifications(Boolean(settings.emailNotifications));
        setNewFollowerAlerts(Boolean(settings.newFollowerAlerts));
      })
      .catch((loadError) => {
        if (active) setError(loadError.message || "Notification settings could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const saveNotificationSettings = async () => {
    setSaving(true);
    setMessage("");
    setError("");
    try {
      await apiService.updateNotificationSettings({
        emailNotifications,
        newFollowerAlerts,
      });
      setMessage("Notification preferences saved.");
    } catch (saveError) {
      setError(saveError.message || "Notification preferences could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div id="notifications" className="mx-auto mt-10 max-w-3xl rounded-2xl border border-gray-200 bg-white p-6 shadow-sm md:p-10">
      <div className="mb-8 flex items-center gap-3">
        <Bell className="text-gray-800" />
        <h2 className="text-xl font-semibold text-gray-800 md:text-2xl">Notifications</h2>
      </div>

      <div className="space-y-4">
        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-gray-200 p-5 hover:bg-gray-50">
          <span className="flex items-start gap-3">
            <Mail className="mt-1 text-gray-500" size={20} />
            <span>
              <span className="block font-medium text-gray-800">Email Notifications</span>
              <span className="block text-sm text-gray-500">Account updates and activity alerts.</span>
            </span>
          </span>
          <input
            type="checkbox"
            checked={emailNotifications}
            disabled={loading || saving}
            onChange={(event) => setEmailNotifications(event.target.checked)}
            aria-label="Email notifications"
            className="h-5 w-5 accent-pink-700"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-gray-200 p-5 hover:bg-gray-50">
          <span className="flex items-start gap-3">
            <UserPlus className="mt-1 text-gray-500" size={20} />
            <span>
              <span className="block font-medium text-gray-800">New Followers</span>
              <span className="block text-sm text-gray-500">Get notified when someone follows you.</span>
            </span>
          </span>
          <input
            type="checkbox"
            checked={newFollowerAlerts}
            disabled={loading || saving}
            onChange={(event) => setNewFollowerAlerts(event.target.checked)}
            aria-label="New follower alerts"
            className="h-5 w-5 accent-pink-700"
          />
        </label>
      </div>

      {error && <p className="mt-4 text-sm text-red-600" role="alert">{error}</p>}
      {message && <p className="mt-4 text-sm text-green-700" role="status">{message}</p>}
      <div className="mt-8 flex justify-end">
        <Button type="button" onClick={saveNotificationSettings} disabled={loading || saving}>
          {saving ? "Saving..." : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}

export default NotificationSettings;
