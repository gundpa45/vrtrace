"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Cpu, Wrench } from "lucide-react";
import type { Span } from "vrtrace";

function formatCost(costUSD: number): string {
  if (costUSD === 0) return "$0.00";
  if (costUSD < 0.0001) return `$${costUSD.toFixed(6)}`;
  if (costUSD < 0.01) return `$${costUSD.toFixed(5)}`;
  return `$${costUSD.toFixed(4)}`;
}

function formatValue(value: unknown): string {
  if (value === undefined) return "—";
  if (typeof value === "string") return value;
  return JSON.stringify(value, null, 2);
}

function computeDepths(spans: Span[]): Map<string, number> {
  const byId = new Map(spans.map((s) => [s.id, s]));
  const memo = new Map<string, number>();

  function depth(span: Span, seen = new Set<string>()): number {
    if (memo.has(span.id)) return memo.get(span.id)!;
    if (!span.parentId || !byId.has(span.parentId) || seen.has(span.id)) {
      memo.set(span.id, 0);
      return 0;
    }
    seen.add(span.id);
    const d = depth(byId.get(span.parentId)!, seen) + 1;
    memo.set(span.id, d);
    return d;
  }

  for (const span of spans) depth(span);
  return memo;
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  async function onCopy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  }

  return (
    <button
      type="button"
      onClick={onCopy}
      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-500 transition hover:text-zinc-900"
    >
      {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

export function TraceWaterfall({ spans }: { spans: Span[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(spans[0]?.id ?? null);

  const { minStart, totalRange, depths } = useMemo(() => {
    if (spans.length === 0) {
      return { minStart: 0, totalRange: 1, depths: new Map<string, number>() };
    }
    const min = Math.min(...spans.map((s) => s.startAt));
    const max = Math.max(...spans.map((s) => s.endAt));
    return {
      minStart: min,
      totalRange: Math.max(1, max - min),
      depths: computeDepths(spans),
    };
  }, [spans]);

  const selected = spans.find((s) => s.id === selectedId) ?? spans[0];

  if (spans.length === 0) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-[#fafafa] p-12 text-center text-sm text-zinc-500">
        No spans were recorded for this run.
      </div>
    );
  }

  const inputText = selected ? formatValue(selected.input) : "—";
  const outputText = selected ? formatValue(selected.output) : "—";

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      {/* Waterfall list */}
      <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white">
        <div className="flex items-center justify-between border-b border-zinc-200/80 bg-[#fafafa] px-5 py-3">
          <span className="text-xs font-semibold text-zinc-900">Trace waterfall</span>
          <div className="flex items-center gap-4 font-mono text-[11px] text-zinc-400 tabular-nums">
            <span>0ms</span>
            <span>{Math.round(totalRange / 2)}ms</span>
            <span>{totalRange}ms</span>
          </div>
        </div>

        <div className="divide-y divide-zinc-100">
          {spans.map((span) => {
            const isSelected = span.id === selected?.id;
            const duration = Math.max(0, span.endAt - span.startAt);
            const leftPct = ((span.startAt - minStart) / totalRange) * 100;
            const widthPct = Math.max(2, (duration / totalRange) * 100);
            const depth = depths.get(span.id) ?? 0;

            return (
              <button
                key={span.id}
                type="button"
                onClick={() => setSelectedId(span.id)}
                className={`block w-full cursor-pointer px-5 py-4 text-left transition ${
                  isSelected
                    ? "bg-[#f4f4f5] shadow-[inset_2px_0_0_#0b0b0f]"
                    : "hover:bg-[#fafafa]"
                }`}
              >
                <div
                  className="flex items-center justify-between gap-3"
                  style={{ paddingLeft: `${depth * 20}px` }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                        span.status === "error"
                          ? "border-rose-200 bg-rose-50 text-rose-600"
                          : span.kind === "tool"
                            ? "border-zinc-200 bg-white text-zinc-700"
                            : "border-zinc-200 bg-white text-[#0b0b0f]"
                      }`}
                    >
                      {span.kind === "tool" ? (
                        <Wrench className="h-3.5 w-3.5" />
                      ) : (
                        <Cpu className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-medium text-[#0b0b0f]">
                        {span.provider}/{span.model}
                      </p>
                      <p className="text-[11px] text-zinc-400 capitalize">
                        {span.kind} · {span.status}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-3 font-mono text-[11px] text-zinc-500 tabular-nums">
                    <span>{duration}ms</span>
                    <span className="font-medium text-[#0b0b0f]">
                      {formatCost(span.costUSD)}
                    </span>
                  </div>
                </div>

                <div
                  className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-100"
                  style={{
                    marginLeft: `${depth * 20}px`,
                    width: `calc(100% - ${depth * 20}px)`,
                  }}
                >
                  <div
                    className={`h-full rounded-full ${
                      span.status === "error"
                        ? "bg-rose-500"
                        : span.kind === "tool"
                          ? "bg-zinc-400"
                          : "bg-[#0b0b0f]"
                    }`}
                    style={{
                      marginLeft: `${Math.min(98, leftPct)}%`,
                      width: `${Math.min(100 - Math.min(98, leftPct), widthPct)}%`,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inspector panel */}
      {selected && (
        <aside className="flex flex-col gap-5 rounded-2xl border border-zinc-200/90 bg-white p-6 lg:sticky lg:top-8 lg:self-start">
          <div className="border-b border-zinc-100 pb-4">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-[#f4f4f5] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-zinc-700 uppercase">
                {selected.kind}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize ${
                  selected.status === "error"
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    selected.status === "error" ? "bg-rose-500" : "bg-emerald-500"
                  }`}
                />
                {selected.status}
              </span>
            </div>
            <h2 className="mt-2.5 truncate font-mono text-sm font-semibold text-[#0b0b0f]">
              {selected.provider}/{selected.model}
            </h2>
            <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-400">
              {selected.id}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-zinc-200/80 bg-[#fafafa] p-3">
              <dt className="text-[11px] text-zinc-500">Latency</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-[#0b0b0f] tabular-nums">
                {Math.max(0, selected.endAt - selected.startAt)}ms
              </dd>
            </div>
            <div className="rounded-xl border border-zinc-200/80 bg-[#fafafa] p-3">
              <dt className="text-[11px] text-zinc-500">Cost</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-[#0b0b0f] tabular-nums">
                {formatCost(selected.costUSD)}
              </dd>
            </div>
            <div className="rounded-xl border border-zinc-200/80 bg-[#fafafa] p-3">
              <dt className="text-[11px] text-zinc-500">Input tokens</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-[#0b0b0f] tabular-nums">
                {selected.inputToken.toLocaleString()}
              </dd>
            </div>
            <div className="rounded-xl border border-zinc-200/80 bg-[#fafafa] p-3">
              <dt className="text-[11px] text-zinc-500">Output tokens</dt>
              <dd className="mt-1 font-mono text-sm font-semibold text-[#0b0b0f] tabular-nums">
                {selected.outputToken.toLocaleString()}
              </dd>
            </div>
          </dl>

          {selected.parentId && (
            <div className="text-[11px] text-zinc-500">
              Parent span{" "}
              <span className="font-mono text-zinc-800">{selected.parentId}</span>
            </div>
          )}

          {selected.error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5">
              <div className="text-[11px] font-semibold tracking-wide text-rose-700 uppercase">
                Error
              </div>
              <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-xs text-rose-900">
                {selected.error}
              </pre>
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
                Input
              </span>
              {selected.input !== undefined && <CopyButton value={inputText} />}
            </div>
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-zinc-200/80 bg-[#fafafa] p-3.5 font-mono text-xs leading-relaxed text-zinc-900">
              {inputText}
            </pre>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">
                Output
              </span>
              {selected.output !== undefined && <CopyButton value={outputText} />}
            </div>
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-zinc-200/80 bg-[#fafafa] p-3.5 font-mono text-xs leading-relaxed text-zinc-900">
              {outputText}
            </pre>
          </div>
        </aside>
      )}
    </div>
  );
}
