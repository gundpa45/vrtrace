"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import type { Run } from "vrtrace";

function formatCost(costUSD: number): string {
  if (costUSD === 0) return "$0.00";
  if (costUSD < 0.0001) return `$${costUSD.toFixed(6)}`;
  if (costUSD < 0.01) return `$${costUSD.toFixed(5)}`;
  return `$${costUSD.toFixed(4)}`;
}

function formatDuration(startAt: number, endAt?: number): string {
  if (endAt === undefined) return "running";
  const ms = Math.max(0, endAt - startAt);
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

function formatTimestamp(ts: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(ts));
}

const STATUS_FILTERS = ["all", "success", "error", "running"] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export function StatusBadge({ status }: { status: Run["status"] }) {
  if (status === "success") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Success
      </span>
    );
  }
  if (status === "error") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        Error
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
      Running
    </span>
  );
}

export function RunsTable({
  runs,
  initialFilter = "all",
}: {
  runs: Run[];
  initialFilter?: StatusFilter;
}) {
  const [filter, setFilter] = useState<StatusFilter>(initialFilter);
  const [query, setQuery] = useState("");

  useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return runs.filter((run) => {
      if (filter !== "all" && run.status !== filter) return false;
      if (q) {
        const hay = `${run.id} ${run.project ?? ""} ${run.userId ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [runs, filter, query]);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit items-center gap-1 rounded-full bg-[#f4f4f5] p-1">
          {STATUS_FILTERS.map((item) => {
            const active = filter === item;
            const count =
              item === "all" ? runs.length : runs.filter((r) => r.status === item).length;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium capitalize transition ${
                  active
                    ? "bg-white text-[#0b0b0f] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                    : "text-zinc-500 hover:text-zinc-900"
                }`}
              >
                {item} <span className="ml-1 opacity-60 tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ID, project, or user..."
            className="w-full rounded-full border border-zinc-200 bg-[#fafafa] py-1.5 pr-3.5 pl-8.5 text-xs text-zinc-900 placeholder-zinc-400 outline-none transition focus:border-zinc-400 focus:bg-white"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-zinc-200/80 bg-[#fafafa] text-[11px] font-medium tracking-[0.03em] text-zinc-500 uppercase">
                <th className="px-5 py-3">Run ID</th>
                <th className="px-5 py-3">Project</th>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Started</th>
                <th className="px-5 py-3 text-right">Duration</th>
                <th className="px-5 py-3 text-right">Cost</th>
                <th className="w-10 px-3 py-3" aria-hidden="true" />
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-xs text-zinc-500">
                    No runs match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((run) => (
                  <tr key={run.id} className="group transition hover:bg-[#fafafa]">
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/runs/${run.id}`}
                        className="font-mono text-[13px] font-medium text-[#0b0b0f] underline-offset-4 group-hover:underline"
                      >
                        {run.id}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex rounded-full bg-[#f4f4f5] px-2 py-0.5 font-mono text-[11px] text-zinc-700">
                        {run.project ?? "default"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-zinc-600">
                      {run.userId ?? "anonymous"}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={run.status} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-zinc-500 tabular-nums">
                      {formatTimestamp(run.startAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs text-zinc-700 tabular-nums">
                      {formatDuration(run.startAt, run.endAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-xs font-medium text-[#0b0b0f] tabular-nums">
                      {formatCost(run.totalCostUSD)}
                    </td>
                    <td className="px-3 py-3.5 text-right">
                      <Link
                        href={`/runs/${run.id}`}
                        aria-label={`Inspect run ${run.id}`}
                        className="inline-flex text-zinc-300 transition group-hover:translate-x-0.5 group-hover:text-zinc-700"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
