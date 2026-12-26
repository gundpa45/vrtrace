"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth/client";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      setError("Reset token is missing or invalid.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { error: authError } = await authClient.resetPassword({
        newPassword,
        token,
      });
      if (authError) {
        setError(authError.message || "Could not reset password.");
        return;
      }
      setDone(true);
      setTimeout(() => router.replace("/auth/sign-in"), 1200);
    } catch {
      setError("Could not reset password. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-2xl border border-zinc-200/90 bg-white p-7">
      <h1 className="text-xl font-semibold tracking-tight text-[#0b0b0f]">
        Choose new password
      </h1>
      <p className="mt-1 text-xs text-zinc-500">
        Enter a new password (at least 8 characters).
      </p>

      {done ? (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-800">
          Password updated. Redirecting to sign in…
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="new-password" className="block text-xs font-medium text-zinc-700">
              New password
            </label>
            <input
              id="new-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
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
            disabled={loading || !token}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#0b0b0f] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{loading ? "Updating..." : "Update password"}</span>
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

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="h-64 w-full max-w-sm rounded-2xl border border-zinc-200/90 bg-white" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
