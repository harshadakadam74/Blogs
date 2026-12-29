import { KeyRound, Shield } from "lucide-react";
import { useNavigate } from "react-router-dom";

function SecuritySettings() {
  const navigate = useNavigate();

  return (
    <div
      id="security"
      className="mx-auto mt-10 max-w-3xl rounded-2xl border border-gray-200 bg-white p-6 shadow-sm md:p-10"
    >
      <h2 className="mb-8 flex items-center gap-2 text-xl font-semibold text-gray-800 md:text-2xl">
        <Shield className="text-gray-800" />
        Security
      </h2>

      <div className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 p-5">
        <div className="flex items-center gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-gray-100">
            <KeyRound className="text-gray-700" size={20} />
          </div>
          <div>
            <h3 className="font-medium text-gray-800">Change Password</h3>
            <p className="text-sm text-gray-500">Update your account password.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => navigate("/change-password")}
          className="rounded-xl bg-blue-100 px-4 py-2 text-sm font-medium text-blue-700 transition hover:bg-blue-200"
        >
          Change
        </button>
      </div>
    </div>
  );
}

export default SecuritySettings;
