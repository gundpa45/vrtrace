import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { formatCost } from "@/lib/vrtrace";
import { listOwnedRuns } from "@/lib/tenant";
import { RunsTable, type StatusFilter } from "@/components/RunsTable";
import { SeedButton } from "@/components/SeedButton";

export const dynamic = "force-dynamic";

function parseFilter(value?: string): StatusFilter {
  if (value === "success" || value === "error" || value === "running") {
    return value;
  }
  return "all";
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    redirect("/auth/sign-in");
  }

  const { status } = await searchParams;
  const initialFilter = parseFilter(status);
  const runs = await listOwnedRuns(session.user.id, { limit: 100 });

  const totalRuns = runs.length;
  const successCount = runs.filter((r) => r.status === "success").length;
  const errorCount = runs.filter((r) => r.status === "error").length;
  const totalCost = runs.reduce((sum, r) => sum + r.totalCostUSD, 0);
  const successRate = totalRuns > 0 ? Math.round((successCount / totalRuns) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.025em] text-[#0b0b0f]">
            Runs
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Monitor every agent execution, fallback, latency, and cost in one place.
          </p>
        </div>
        <SeedButton />
      </div>

      {/* KPI cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5">
          <p className="text-xs font-medium text-zinc-500">Total runs</p>
          <p className="mt-2 font-mono text-[26px] font-semibold tracking-tight text-[#0b0b0f] tabular-nums">
            {totalRuns}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5">
          <p className="text-xs font-medium text-zinc-500">Success rate</p>
          <p className="mt-2 font-mono text-[26px] font-semibold tracking-tight text-[#0b0b0f] tabular-nums">
            {totalRuns > 0 ? `${successRate}%` : "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5">
          <p className="text-xs font-medium text-zinc-500">Total cost</p>
          <p className="mt-2 font-mono text-[26px] font-semibold tracking-tight text-[#0b0b0f] tabular-nums">
            {formatCost(totalCost)}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5">
          <p className="text-xs font-medium text-zinc-500">Errored runs</p>
          <p className="mt-2 font-mono text-[26px] font-semibold tracking-tight text-[#0b0b0f] tabular-nums">
            {errorCount}
          </p>
        </div>
      </section>

      {/* Runs table or empty state */}
      {runs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-[#fafafa] px-6 py-20 text-center">
          <p className="text-sm font-semibold text-[#0b0b0f]">No runs recorded yet</p>
          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-zinc-500">
            Seed two sample traces into Neon Postgres to explore the waterfall — a nested
            agent run and a Groq-to-Gemini fallback recovery.
          </p>
          <div className="mt-6">
            <SeedButton label="Seed demo runs" />
          </div>
        </div>
      ) : (
        <RunsTable runs={runs} initialFilter={initialFilter} />
      )}
    </div>
  );
}
