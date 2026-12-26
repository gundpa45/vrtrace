"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth/client";

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { error: authError } = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      if (authError) {
        setError(authError.message || "Could not create account.");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Could not create account. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-2xl border border-zinc-200/90 bg-white p-7">
      <h1 className="text-xl font-semibold tracking-tight text-[#0b0b0f]">Create account</h1>
      <p className="mt-1 text-xs text-zinc-500">
        Create your VRTrace dashboard login (stored securely in Neon Auth).
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="name" className="block text-xs font-medium text-zinc-700">
            Name
          </label>
          <input
            id="name"
            type="text"
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="mt-1.5 w-full rounded-xl border border-zinc-200 bg-[#fafafa] px-3.5 py-2 text-sm text-[#0b0b0f] placeholder-zinc-400 outline-none transition focus:border-zinc-400 focus:bg-white"
          />
        </div>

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

        <div>
          <label htmlFor="password" className="block text-xs font-medium text-zinc-700">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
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
          disabled={loading}
          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#0b0b0f] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{loading ? "Creating account..." : "Create account"}</span>
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-zinc-500">
        Already have an account?{" "}
        <Link href="/auth/sign-in" className="font-medium text-[#0b0b0f] underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </div>
  );
}
