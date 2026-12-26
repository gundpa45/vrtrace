"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Send,
  User,
  Wrench,
} from "lucide-react";

const PRESET_USERS = ["usr_alice", "usr_bob", "usr_charlie"];
type Mode = "fallback" | "groq" | "gemini";

type UsageInfo = {
  runsToday: number;
  costTodayUSD: number;
  limitUSD: number;
};

type Attempt = {
  kind: string;
  provider: string;
  model: string;
  status: string;
  latencyMs: number;
  costUSD: number;
  error?: string;
};

type ChatResult = {
  answer: string;
  run: {
    id: string;
    status: string;
    startAt: number;
    endAt?: number;
    totalCostUSD: number;
  };
  attempts: Attempt[];
  usage: UsageInfo;
  dashboardUrl: string;
};

function fmtCost(v: number): string {
  if (v === 0) return "$0.00";
  if (v < 0.0001) return `$${v.toFixed(6)}`;
  return `$${v.toFixed(5)}`;
}

export default function DemoHomePage() {
  const [userId, setUserId] = useState("usr_alice");
  const [mode, setMode] = useState<Mode>("fallback");
  const [includeTool, setIncludeTool] = useState(true);
  const [simulateGroqOutage, setSimulateGroqOutage] = useState(false);
  const [prompt, setPrompt] = useState(
    "Give me 3 crisp tips for debugging AI agent latency.",
  );
  const [loading, setLoading] = useState(false);
  const [usage, setUsage] = useState<UsageInfo | null>(null);
  const [error, setError] = useState<{ message: string; dashboardUrl?: string } | null>(null);
  const [result, setResult] = useState<ChatResult | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const res = await fetch(`/api/usage?userId=${encodeURIComponent(userId)}`);
      if (!res.ok) return;
      const data = (await res.json()) as UsageInfo;
      if (active) setUsage(data);
    }
    load();
    return () => {
      active = false;
    };
  }, [userId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId,
          prompt,
          mode,
          includeTool,
          simulateGroqOutage,
        }),
      });
      const data = await res.json();
      if (data.usage) setUsage(data.usage);
      if (!res.ok) {
        setError({ message: data.error ?? `Request failed (${res.status})`, dashboardUrl: data.dashboardUrl });
        return;
      }
      setResult(data as ChatResult);
    } catch {
      setError({ message: "Network error sending request" });
    } finally {
      setLoading(false);
    }
  }

  const pct = usage ? Math.min(100, (usage.costTodayUSD / usage.limitUSD) * 100) : 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.025em] text-[#0b0b0f]">
          Real AI App Demo
        </h1>
        <p className="mt-1.5 text-sm text-zinc-500">
          Every prompt runs live through Groq or Gemini, tags the active user, enforces a
          daily budget, and writes a full trace straight to Neon Postgres.
        </p>
      </div>

      {/* User switcher + live daily budget */}
      <section className="rounded-2xl border border-zinc-200/90 bg-[#fafafa] p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
              <User className="h-3.5 w-3.5" />
              <span>Active user (demo identity switcher)</span>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {PRESET_USERS.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setUserId(id)}
                  className={`cursor-pointer rounded-full px-3 py-1 font-mono text-xs font-medium transition ${
                    userId === id
                      ? "bg-[#0b0b0f] text-white"
                      : "border border-zinc-200 bg-white text-zinc-600 hover:text-[#0b0b0f]"
                  }`}
                >
                  {id}
                </button>
              ))}
              <input
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="custom_id"
                className="w-32 rounded-full border border-zinc-200 bg-white px-3 py-1 font-mono text-xs text-zinc-900 outline-none focus:border-zinc-400"
              />
            </div>
          </div>

          <div className="min-w-[200px] rounded-xl border border-zinc-200 bg-white p-3">
            <div className="flex items-center justify-between text-[11px] text-zinc-500">
              <span>Today (UTC)</span>
              <span className="font-mono">{usage?.runsToday ?? 0} runs</span>
            </div>
            <div className="mt-1 font-mono text-sm font-semibold text-[#0b0b0f] tabular-nums">
              {usage ? `${fmtCost(usage.costTodayUSD)} / ${fmtCost(usage.limitUSD)}` : "—"}
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-100">
              <div
                className={`h-full rounded-full ${pct >= 100 ? "bg-rose-500" : "bg-[#0b0b0f]"}`}
                style={{ width: `${Math.max(usage?.costTodayUSD ? 4 : 0, pct)}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Prompt composer */}
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-zinc-200/90 bg-white p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 rounded-full bg-[#f4f4f5] p-1">
            {(["fallback", "groq", "gemini"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium transition ${
                  mode === m
                    ? "bg-white text-[#0b0b0f] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "text-zinc-500 hover:text-zinc-900"
                }`}
              >
                {m === "fallback" ? "Smart fallback" : m === "groq" ? "Groq" : "Gemini"}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600">
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={includeTool}
                onChange={(e) => setIncludeTool(e.target.checked)}
                className="accent-[#0b0b0f]"
              />
              <span>Trace tool call</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={simulateGroqOutage}
                onChange={(e) => setSimulateGroqOutage(e.target.checked)}
                className="accent-[#0b0b0f]"
              />
              <span>Simulate Groq 503 outage</span>
            </label>
          </div>
        </div>

        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          maxLength={4000}
          placeholder="Ask anything..."
          className="w-full resize-none rounded-xl border border-zinc-200 bg-[#fafafa] p-3.5 text-sm text-[#0b0b0f] placeholder-zinc-400 outline-none transition focus:border-zinc-400 focus:bg-white"
        />

        <div className="flex items-center justify-between">
          <span className="text-xs text-zinc-400">
            Project tag: <span className="font-mono text-zinc-600">vrtrace-demo</span>
          </span>
          <button
            type="submit"
            disabled={loading || !prompt.trim()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#0b0b0f] px-5 py-2 text-[13px] font-medium text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>{loading ? "Running..." : "Send prompt"}</span>
          </button>
        </div>
      </form>

      {/* Error card */}
      {error && (
        <div className="flex items-start justify-between gap-4 rounded-2xl border border-rose-200 bg-rose-50 p-5">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <p className="text-xs font-semibold text-rose-800">Request stopped</p>
              <p className="mt-0.5 text-xs text-rose-700">{error.message}</p>
            </div>
          </div>
          {error.dashboardUrl && (
            <a
              href={error.dashboardUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-200 bg-white px-3 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
            >
              Inspect trace
              <ArrowUpRight className="h-3 w-3" />
            </a>
          )}
        </div>
      )}

      {/* Result + VRTrace receipt */}
      {result && (
        <section className="space-y-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-6">
            <p className="text-[11px] font-semibold tracking-wide text-zinc-400 uppercase">
              Assistant reply
            </p>
            <div className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#0b0b0f]">
              {result.answer}
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-[#fafafa] p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-[#0b0b0f]">Recorded in VRTrace</p>
                <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                  {result.run.id} · {result.attempts.length} span(s) ·{" "}
                  {fmtCost(result.run.totalCostUSD)}
                </p>
              </div>
              <a
                href={result.dashboardUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#0b0b0f] px-4 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800"
              >
                <span>Inspect trace in VRTrace</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="mt-4 space-y-2">
              {result.attempts.map((a, idx) => (
                <div
                  key={`${a.provider}-${a.model}-${idx}`}
                  className="flex items-center justify-between rounded-xl border border-zinc-200/80 bg-white px-3.5 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    {a.kind === "tool" ? (
                      <Wrench className="h-3.5 w-3.5 text-zinc-500" />
                    ) : a.status === "error" ? (
                      <AlertCircle className="h-3.5 w-3.5 text-rose-500" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    )}
                    <span className="font-mono font-medium text-[#0b0b0f]">
                      {a.provider}/{a.model}
                    </span>
                    {a.error && (
                      <span className="hidden truncate text-[11px] text-rose-600 sm:inline">
                        ({a.error})
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                    {a.latencyMs}ms · {fmtCost(a.costUSD)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
