import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { auth } from "@/lib/auth/server";
import {
  formatCost,
  formatDuration,
  formatTimestamp,
} from "@/lib/vrtrace";
import { getOwnedRun, getOwnedSpans } from "@/lib/tenant";
import { StatusBadge } from "@/components/RunsTable";
import { TraceWaterfall } from "@/components/TraceWaterfall";

export const dynamic = "force-dynamic";

export default async function RunDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    redirect("/auth/sign-in");
  }

  const { id } = await params;
  const run = await getOwnedRun(session.user.id, id);

  if (!run) {
    notFound();
  }

  const spans = await getOwnedSpans(session.user.id, id);
  const totalInputTokens = spans.reduce((sum, s) => sum + s.inputToken, 0);
  const totalOutputTokens = spans.reduce((sum, s) => sum + s.outputToken, 0);

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition hover:text-[#0b0b0f]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Runs</span>
        </Link>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="truncate font-mono text-xl font-semibold tracking-tight text-[#0b0b0f]">
                {run.id}
              </h1>
              <StatusBadge status={run.status} />
            </div>
            <p className="mt-1 text-xs text-zinc-500">
              Started {formatTimestamp(run.startAt)} · Project{" "}
              <span className="font-mono text-zinc-700">{run.project ?? "default"}</span> · User{" "}
              <span className="font-mono text-zinc-700">{run.userId ?? "anonymous"}</span>
            </p>
          </div>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5">
          <p className="text-xs font-medium text-zinc-500">Duration</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#0b0b0f] tabular-nums">
            {formatDuration(run.startAt, run.endAt)}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5">
          <p className="text-xs font-medium text-zinc-500">Total cost</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#0b0b0f] tabular-nums">
            {formatCost(run.totalCostUSD)}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5">
          <p className="text-xs font-medium text-zinc-500">Spans</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#0b0b0f] tabular-nums">
            {spans.length}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5">
          <p className="text-xs font-medium text-zinc-500">Tokens (in / out)</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#0b0b0f] tabular-nums">
            {totalInputTokens.toLocaleString()} / {totalOutputTokens.toLocaleString()}
          </p>
        </div>
      </section>

      <TraceWaterfall spans={spans} />
    </div>
  );
}
