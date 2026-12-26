"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { error: authError } = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });
      if (authError) {
        setError(authError.message || "Could not send reset email.");
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Could not send reset email. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-2xl border border-zinc-200/90 bg-white p-7">
      <h1 className="text-xl font-semibold tracking-tight text-[#0b0b0f]">
        Reset password
      </h1>
      <p className="mt-1 text-xs text-zinc-500">
        Enter your account email and we&apos;ll send you a reset link.
      </p>

      {submitted ? (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800">
          If an account exists for <span className="font-medium">{email}</span>, a password
          reset link has been sent.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-medium text-zinc-700">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-[#fafafa] px-3.5 py-2 text-sm text-[#0b0b0f] placeholder-zinc-400 outline-none transition focus:border-zinc-400 focus:bg-white"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#0b0b0f] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{loading ? "Sending..." : "Send reset link"}</span>
          </button>
        </form>
      )}

      <p className="mt-5 text-center text-xs text-zinc-500">
        <Link href="/auth/sign-in" className="font-medium text-[#0b0b0f] underline underline-offset-4">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
