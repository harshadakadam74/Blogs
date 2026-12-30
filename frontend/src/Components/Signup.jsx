import { useState } from "react";
import authService from "../services/auth";
import { Link, useNavigate } from "react-router-dom";
import { login } from "../Store/authSlice";
import { Button } from "./index";
import { useDispatch } from "react-redux";
import { useForm } from "react-hook-form";

const fieldClass = "w-full border-b border-[var(--border)] bg-transparent px-0 py-3 text-[var(--ink)] outline-none transition placeholder:text-[var(--ink-muted)] focus:border-[var(--burgundy)]";

const Signup = () => {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const dispatch = useDispatch();
  const { register, handleSubmit, formState: { isSubmitting, errors } } = useForm();

  const create = async (data) => {
    setError("");
    try {
      const createdUser = await authService.createAccount(data);
      if (createdUser) {
        const currentUser = await authService.getCurrentUser();
        if (currentUser) dispatch(login(currentUser));
        navigate("/");
      }
    } catch (signupError) {
      setError(signupError.message);
    }
  };

  return (
    <main className="min-h-[calc(100vh-80px)] grid bg-[var(--paper)] lg:grid-cols-2">
      <section className="hidden lg:flex lg:flex-col lg:justify-between border-r border-[var(--border)] bg-[var(--burgundy-deep)] p-12 text-[#F5EFE6]">
        <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[var(--gold)]">Join the journal</p>
        <blockquote className="max-w-xl editorial-title text-6xl leading-[0.95]">
          Give your ideas a beautiful place to live.
        </blockquote>
        <p className="text-sm text-[#F5EFE6]/70">Read. Write. Discover.</p>
      </section>
      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--burgundy)]">Create an account</p>
          <h1 className="mt-3 editorial-title text-5xl leading-none">Join Scriptora</h1>
          <p className="mt-4 text-sm text-[var(--ink-muted)]">
            Already a writer? <Link to="/login" className="font-semibold text-[var(--burgundy)] underline underline-offset-4">Sign in</Link>
          </p>
          {error && <p className="mt-5 border-l-2 border-[var(--burgundy)] pl-3 text-sm text-[var(--burgundy)]" role="alert">{error}</p>}
          <form onSubmit={handleSubmit(create)} className="mt-8 space-y-6">
            <div>
              <label htmlFor="signup-name" className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Full name</label>
              <input id="signup-name" autoComplete="name" className={fieldClass} placeholder="Your name" {...register("name", { required: "Name is required", maxLength: 80 })} />
              {errors.name && <p className="mt-2 text-xs text-[var(--burgundy)]">{errors.name.message}</p>}
            </div>
            <div>
              <label htmlFor="signup-email" className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Email</label>
              <input id="signup-email" type="email" autoComplete="email" className={fieldClass} placeholder="you@example.com" {...register("email", { required: "Email is required", pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email" } })} />
              {errors.email && <p className="mt-2 text-xs text-[var(--burgundy)]">{errors.email.message}</p>}
            </div>
            <div>
              <label htmlFor="signup-password" className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--ink-muted)]">Password</label>
              <input id="signup-password" type="password" autoComplete="new-password" className={fieldClass} placeholder="At least 8 characters" {...register("password", { required: "Password is required", minLength: { value: 8, message: "Use at least 8 characters" } })} />
              {errors.password && <p className="mt-2 text-xs text-[var(--burgundy)]">{errors.password.message}</p>}
            </div>
            <Button type="submit" disabled={isSubmitting} className="w-full rounded-none">
              {isSubmitting ? "Creating account..." : "Create account"}
            </Button>
          </form>
        </div>
      </section>
    </main>
  );
};

export default Signup;
