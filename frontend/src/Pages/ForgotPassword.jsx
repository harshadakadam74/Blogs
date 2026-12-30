import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import authService from "../services/auth";

function ForgotPassword() {
  const { register, handleSubmit, formState: { isSubmitting } } = useForm();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const resetPassword = async (data) => {
    setError("");
    setMessage("");
    try {
      await authService.resetPassword(data.email);
      setMessage("If that address is registered and email is configured, a reset link will be sent.");
    } catch (resetError) {
      setError(resetError.message);
    }
  };

  return (
    <main className="grid min-h-[calc(100vh-80px)] place-items-center bg-[var(--paper)] px-5 py-12">
      <div className="w-full max-w-md border-y border-[var(--border)] py-10">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--burgundy)]">Account recovery</p>
        <h1 className="mt-3 editorial-title text-5xl leading-none">Forgot password</h1>
        <p className="mt-4 text-sm leading-6 text-[var(--ink-muted)]">Enter the email address connected to your Scriptora account.</p>
        {message && <p className="mt-5 border-l-2 border-[var(--gold)] pl-3 text-sm text-[var(--ink)]" role="status">{message}</p>}
        {error && <p className="mt-5 border-l-2 border-[var(--burgundy)] pl-3 text-sm text-[var(--burgundy)]" role="alert">{error}</p>}
        <form onSubmit={handleSubmit(resetPassword)} className="mt-8 space-y-6">
          <div>
            <label htmlFor="forgot-email" className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Email</label>
            <input id="forgot-email" type="email" autoComplete="email" className="mt-2 w-full border-b border-[var(--border)] bg-transparent py-3 outline-none placeholder:text-[var(--ink-muted)] focus:border-[var(--burgundy)]" placeholder="you@example.com" {...register("email", { required: true })} />
          </div>
          <button type="submit" disabled={isSubmitting} className="w-full bg-[var(--burgundy)] px-6 py-3 text-xs font-bold uppercase tracking-[0.12em] text-white disabled:opacity-50">
            {isSubmitting ? "Sending..." : "Send reset link"}
          </button>
        </form>
        <Link to="/login" className="mt-6 block text-center text-sm font-semibold text-[var(--burgundy)]">Back to sign in</Link>
      </div>
    </main>
  );
}

export default ForgotPassword;
