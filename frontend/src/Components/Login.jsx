import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { login as authLogin } from "../Store/authSlice";
import { Button } from "./index";
import { useDispatch } from "react-redux";
import authService from "../services/auth";
import { useForm } from "react-hook-form";

const fieldClass = "w-full border-b border-[var(--border)] bg-transparent px-0 py-3 text-[var(--ink)] outline-none transition placeholder:text-[var(--ink-muted)] focus:border-[var(--burgundy)]";

function Login() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { register, handleSubmit, formState: { isSubmitting, errors } } = useForm();
  const [error, setError] = useState("");

  const login = async (data) => {
    setError("");
    try {
      await authService.login(data);
      const userData = await authService.getCurrentUser();
      if (userData) dispatch(authLogin(userData));
      navigate("/");
    } catch (loginError) {
      setError(loginError.message);
    }
  };

  return (
    <main className="min-h-[calc(100vh-80px)] grid bg-[var(--paper)] lg:grid-cols-2">
      <section className="hidden lg:flex lg:flex-col lg:justify-between border-r border-[var(--border)] bg-[var(--burgundy-deep)] p-12 text-[#F5EFE6]">
        <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[var(--gold)]">The Scriptora Journal</p>
        <blockquote className="max-w-xl editorial-title text-6xl leading-[0.95]">
          “The world needs stories only you can tell.”
        </blockquote>
        <p className="text-sm text-[#F5EFE6]/70">Stories worth your time.</p>
      </section>
      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--burgundy)]">Welcome back</p>
          <h1 className="mt-3 editorial-title text-5xl leading-none">Sign in</h1>
          <p className="mt-4 text-sm text-[var(--ink-muted)]">
            New to Scriptora? <Link to="/signup" className="font-semibold text-[var(--burgundy)] underline underline-offset-4">Create an account</Link>
          </p>
          {error && <p className="mt-5 border-l-2 border-[var(--burgundy)] pl-3 text-sm text-[var(--burgundy)]" role="alert">{error}</p>}
          <form onSubmit={handleSubmit(login)} className="mt-8 space-y-6">
            <div>
              <label htmlFor="login-email" className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Email</label>
              <input id="login-email" type="email" autoComplete="username" className={fieldClass} placeholder="you@example.com" {...register("email", { required: "Email is required", pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email" } })} />
              {errors.email && <p className="mt-2 text-xs text-[var(--burgundy)]">{errors.email.message}</p>}
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Password</label>
                <Link to="/forgot-password" className="text-xs text-[var(--burgundy)] underline underline-offset-4">Forgot password?</Link>
              </div>
              <input id="login-password" type="password" autoComplete="current-password" className={fieldClass} placeholder="Enter your password" {...register("password", { required: "Password is required", minLength: 8 })} />
              {errors.password && <p className="mt-2 text-xs text-[var(--burgundy)]">{errors.password.message}</p>}
            </div>
            <Button type="submit" disabled={isSubmitting} className="w-full rounded-none">
              {isSubmitting ? "Signing in..." : "Sign in"}
            </Button>
          </form>
        </div>
      </section>
    </main>
  );
}

export default Login;
