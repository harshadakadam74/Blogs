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
    <main className="grid min-h-[calc(100vh-80px)] place-items-center bg-[var(--paper)] px-5 py-12">
      <div className="w-full max-w-md border-y border-[var(--border)] py-10">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--burgundy)]">Secure your account</p>
        <h1 className="mt-3 editorial-title text-5xl leading-none">Choose a new password</h1>
        {error && <p className="mt-5 border-l-2 border-[var(--burgundy)] pl-3 text-sm text-[var(--burgundy)]" role="alert">{error}</p>}
        <form onSubmit={handleSubmit(resetPassword)} className="mt-8 space-y-6">
          <div>
            <label htmlFor="reset-password" className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">New password</label>
            <input id="reset-password" type="password" autoComplete="new-password" className="mt-2 w-full border-b border-[var(--border)] bg-transparent py-3 outline-none focus:border-[var(--burgundy)]" {...register("password", { required: true, minLength: 8 })} />
          </div>
          <div>
            <label htmlFor="reset-confirm" className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Confirm password</label>
            <input id="reset-confirm" type="password" autoComplete="new-password" className="mt-2 w-full border-b border-[var(--border)] bg-transparent py-3 outline-none focus:border-[var(--burgundy)]" {...register("confirmPassword", { required: true, validate: (value) => value === getValues("password") || "Passwords do not match" })} />
          </div>
          <button type="submit" disabled={isSubmitting} className="w-full bg-[var(--burgundy)] px-6 py-3 text-xs font-bold uppercase tracking-[0.12em] text-white disabled:opacity-50">
            {isSubmitting ? "Saving..." : "Set new password"}
          </button>
        </form>
        <Link to="/login" className="mt-6 block text-center text-sm font-semibold text-[var(--burgundy)]">Back to sign in</Link>
      </div>
    </main>
  );
}

export default ResetPassword;
