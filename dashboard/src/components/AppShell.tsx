"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertCircle, BarChart3, CheckCircle2, Database, KeyRound, Layers } from "lucide-react";
import { SignOutButton } from "./SignOutButton";

function BrandMark() {
  return (
    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0b0b0f] text-white">
      <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4" aria-hidden="true">
        <rect x="3" y="7" width="2.2" height="6" rx="1.1" fill="currentColor" />
        <rect x="6.9" y="4" width="2.2" height="12" rx="1.1" fill="currentColor" />
        <rect x="10.8" y="6" width="2.2" height="8" rx="1.1" fill="currentColor" />
        <rect x="14.7" y="8.2" width="2.2" height="3.6" rx="1.1" fill="currentColor" />
      </svg>
    </span>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: { name?: string | null; email: string } | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  if (pathname.startsWith("/auth")) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#fafafa] px-4 py-12">
        <Link href="/" className="mb-8 flex items-center gap-2.5">
          <BrandMark />
          <span className="text-[17px] font-semibold tracking-tight text-[#0b0b0f]">
            VRTrace
          </span>
        </Link>
        {children}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-zinc-200/80 bg-[#fafafa] px-3.5 py-5 md:flex">
        <div>
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-opacity hover:opacity-80"
          >
            <BrandMark />
            <div className="flex items-baseline gap-1.5">
              <span className="text-[15px] font-semibold tracking-tight text-[#0b0b0f]">
                VRTrace
              </span>
              <span className="text-[11px] font-medium text-zinc-400">v0.3</span>
            </div>
          </Link>

          <div className="mt-7">
            <p className="px-2.5 text-[11px] font-medium tracking-[0.06em] text-zinc-400 uppercase">
              Observability
            </p>
            <nav className="mt-2 space-y-0.5">
              <Link
                href="/"
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-zinc-900 transition hover:bg-zinc-200/60"
              >
                <Layers className="h-4 w-4 text-zinc-600" />
                <span>All runs</span>
              </Link>
              <Link
                href="/?status=success"
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-zinc-600 transition hover:bg-zinc-200/60 hover:text-zinc-900"
              >
                <CheckCircle2 className="h-4 w-4 text-zinc-500" />
                <span>Succeeded</span>
              </Link>
              <Link
                href="/?status=error"
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-zinc-600 transition hover:bg-zinc-200/60 hover:text-zinc-900"
              >
                <AlertCircle className="h-4 w-4 text-zinc-500" />
                <span>Errors</span>
              </Link>
              <Link
                href="/analytics"
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-zinc-600 transition hover:bg-zinc-200/60 hover:text-zinc-900"
              >
                <BarChart3 className="h-4 w-4 text-zinc-500" />
                <span>Cost &amp; Analytics</span>
              </Link>
              <Link
                href="/settings"
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-zinc-600 transition hover:bg-zinc-200/60 hover:text-zinc-900"
              >
                <KeyRound className="h-4 w-4 text-zinc-500" />
                <span>API Keys &amp; Settings</span>
              </Link>
            </nav>
          </div>
        </div>

        <div className="space-y-2.5">
          {user && (
            <div className="rounded-xl border border-zinc-200/90 bg-white p-3">
              <p className="truncate text-xs font-medium text-[#0b0b0f]">
                {user.name || user.email}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-zinc-500">{user.email}</p>
              <div className="mt-2.5">
                <SignOutButton />
              </div>
            </div>
          )}

          <div className="rounded-xl border border-zinc-200/90 bg-white p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="h-3.5 w-3.5 text-zinc-700" />
                <span className="text-xs font-medium text-zinc-900">Neon Postgres</span>
              </div>
              <span className="h-2 w-2 rounded-full bg-emerald-500" title="Connected" />
            </div>
            <p className="mt-1 text-[11px] text-zinc-500">
              Branch: <span className="font-mono text-zinc-700">production</span>
            </p>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col bg-white">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-zinc-200/80 bg-white/95 px-4 backdrop-blur md:hidden">
          <Link href="/" className="flex items-center gap-2">
            <BrandMark />
            <span className="text-sm font-semibold tracking-tight text-[#0b0b0f]">
              VRTrace
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/settings"
              className="rounded-full border border-zinc-200 px-2.5 py-1 text-[11px] font-medium text-zinc-700"
            >
              Keys
            </Link>
            <Link
              href="/analytics"
              className="rounded-full border border-zinc-200 px-2.5 py-1 text-[11px] font-medium text-zinc-700"
            >
              Analytics
            </Link>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Neon
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-8 lg:px-10 lg:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
