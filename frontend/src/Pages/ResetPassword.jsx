import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import authService from "../services/auth";

function ResetPassword() {
  const { register, handleSubmit, getValues, formState: { isSubmitting } } = useForm();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState("");

  const resetPassword = async ({ password }) => {
    setError("");
    try {
      await authService.completePasswordReset(searchParams.get("token"), password);
      navigate("/login", { replace: true });
    } catch (resetError) {
      setError(resetError.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-gradient-to-br from-pink-50 via-white to-purple-50">
      <div className="w-full max-w-md bg-white/70 backdrop-blur-md border border-pink-100 rounded-3xl shadow-xl p-8">
        <h1 className="text-3xl font-black text-center text-gray-900">
          Reset Password
        </h1>
        <p className="text-center text-gray-500 mt-2 mb-6">
          Choose a new password for your account.
        </p>
        {error && (
          <p className="mb-4 text-center text-red-600" role="alert">
            {error}
          </p>
        )}
        <form onSubmit={handleSubmit(resetPassword)} className="space-y-5">
          <input
            type="password"
            autoComplete="new-password"
            placeholder="New password"
            className="w-full rounded-2xl border border-pink-100 bg-white/80 px-4 py-3 outline-none focus:ring-4 focus:ring-pink-100"
            {...register("password", { required: true, minLength: 8 })}
          />
          <input
            type="password"
            autoComplete="new-password"
            placeholder="Confirm new password"
            className="w-full rounded-2xl border border-pink-100 bg-white/80 px-4 py-3 outline-none focus:ring-4 focus:ring-pink-100"
            {...register("confirmPassword", {
              required: true,
              validate: (value) => value === getValues("password") || "Passwords do not match",
            })}
          />
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-2xl py-3 font-semibold text-white bg-gradient-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF]"
          >
            Set New Password
          </button>
        </form>
        <Link to="/login" className="block mt-5 text-center text-sm text-pink-700">
          Back to sign in
        </Link>
      </div>
    </div>
  );
}

export default ResetPassword;
