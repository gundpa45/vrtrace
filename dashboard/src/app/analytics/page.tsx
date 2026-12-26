import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { formatCost } from "@/lib/vrtrace";
import { loadOwnedAnalytics } from "@/lib/tenant";
import { SeedButton } from "@/components/SeedButton";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    redirect("/auth/sign-in");
  }

  const { rollup, dailyBudgetUSD, todayCostUSD } = await loadOwnedAnalytics(
    session.user.id,
    200,
  );

  const maxDayCost = Math.max(0.000001, ...rollup.byDay.map((d) => d.costUSD));
  const maxProviderCost = Math.max(0.000001, ...rollup.byProvider.map((p) => p.costUSD));
  const maxProjectCost = Math.max(0.000001, ...rollup.byProject.map((p) => p.costUSD));
  const maxUserCost = Math.max(0.000001, ...rollup.byUser.map((u) => u.costUSD));
  const avgCostPerRun = rollup.totalRuns > 0 ? rollup.totalCostUSD / rollup.totalRuns : 0;

  const budgetPct =
    dailyBudgetUSD !== null ? Math.min(100, (todayCostUSD / dailyBudgetUSD) * 100) : 0;
  const overBudget = dailyBudgetUSD !== null && todayCostUSD >= dailyBudgetUSD;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.025em] text-[#0b0b0f]">
            Cost &amp; Analytics
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Roll-ups by day, project, provider, and model across your latest 200 runs.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-[13px] font-medium text-zinc-700 transition hover:bg-zinc-50"
          >
            View runs
          </Link>
          <SeedButton />
        </div>
      </div>

      {/* KPI cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5">
          <p className="text-xs font-medium text-zinc-500">Total spend</p>
          <p className="mt-2 font-mono text-[26px] font-semibold tracking-tight text-[#0b0b0f] tabular-nums">
            {formatCost(rollup.totalCostUSD)}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5">
          <p className="text-xs font-medium text-zinc-500">Avg cost / run</p>
          <p className="mt-2 font-mono text-[26px] font-semibold tracking-tight text-[#0b0b0f] tabular-nums">
            {formatCost(avgCostPerRun)}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5">
          <p className="text-xs font-medium text-zinc-500">Total tokens</p>
          <p className="mt-2 font-mono text-[26px] font-semibold tracking-tight text-[#0b0b0f] tabular-nums">
            {(rollup.totalInputTokens + rollup.totalOutputTokens).toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5">
          <p className="text-xs font-medium text-zinc-500">Today (UTC)</p>
          <p className="mt-2 font-mono text-[26px] font-semibold tracking-tight text-[#0b0b0f] tabular-nums">
            {formatCost(todayCostUSD)}
          </p>
        </div>
      </section>

      {/* Budget meter */}
      <section className="rounded-2xl border border-zinc-200/90 bg-white p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#0b0b0f]">Daily budget</h2>
            <p className="text-xs text-zinc-500">
              {dailyBudgetUSD !== null
                ? `${formatCost(todayCostUSD)} of ${formatCost(dailyBudgetUSD)} used today (UTC).`
                : "Set DAILY_BUDGET_USD in dashboard/.env.local to track a daily spend limit."}
            </p>
          </div>
          {dailyBudgetUSD !== null && (
            <span
              className={`inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                overBudget
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : budgetPct >= 80
                    ? "border-amber-200 bg-amber-50 text-amber-700"
                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              {overBudget ? "Budget exceeded" : `${budgetPct.toFixed(1)}% used`}
            </span>
          )}
        </div>
        {dailyBudgetUSD !== null && (
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-zinc-100">
            <div
              className={`h-full rounded-full transition-all ${
                overBudget ? "bg-rose-500" : budgetPct >= 80 ? "bg-amber-500" : "bg-[#0b0b0f]"
              }`}
              style={{ width: `${Math.max(2, budgetPct)}%` }}
            />
          </div>
        )}
      </section>

      {rollup.totalRuns === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-[#fafafa] p-16 text-center">
          <p className="text-sm font-semibold text-[#0b0b0f]">No analytics data yet</p>
          <p className="mt-1 text-xs text-zinc-500">
            Seed demo runs to see daily spend, provider, project, and model roll-ups.
          </p>
        </div>
      ) : (
        <>
          {/* Daily spend bar chart */}
          <section className="rounded-2xl border border-zinc-200/90 bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#0b0b0f]">Spend by day (UTC)</h2>
              <span className="text-xs text-zinc-400">{rollup.byDay.length} active day(s)</span>
            </div>
            <div className="mt-6 flex h-44 items-end gap-3 overflow-x-auto pb-2">
              {rollup.byDay.map((day) => {
                const heightPct =
                  day.costUSD > 0 ? Math.max(8, (day.costUSD / maxDayCost) * 100) : 4;
                return (
                  <div
                    key={day.date}
                    className="flex min-w-[64px] flex-1 flex-col items-center gap-2"
                    title={`${day.date}: ${formatCost(day.costUSD)} across ${day.runs} run(s)`}
                  >
                    <span className="font-mono text-[11px] text-zinc-500 tabular-nums">
                      {formatCost(day.costUSD)}
                    </span>
                    <div className="flex h-28 w-full max-w-[56px] items-end rounded-lg bg-zinc-100 p-1">
                      <div
                        className={`w-full rounded-md ${
                          day.errorRuns > 0 ? "bg-rose-500" : "bg-[#0b0b0f]"
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="font-mono text-[11px] text-zinc-500">{day.date.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Provider, Project & User breakdown */}
          <section className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-6">
              <h2 className="text-sm font-semibold text-[#0b0b0f]">By provider</h2>
              <div className="mt-4 space-y-4">
                {rollup.byProvider.map((item) => {
                  const pct =
                    item.costUSD > 0 ? Math.max(4, (item.costUSD / maxProviderCost) * 100) : 2;
                  return (
                    <div key={item.provider} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#0b0b0f]">{item.provider}</span>
                        <span className="font-mono text-zinc-600 tabular-nums">
                          {item.spans} spans · {formatCost(item.costUSD)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
                        <div className="h-full rounded-full bg-[#0b0b0f]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200/90 bg-white p-6">
              <h2 className="text-sm font-semibold text-[#0b0b0f]">By project</h2>
              <div className="mt-4 space-y-4">
                {rollup.byProject.map((item) => {
                  const pct =
                    item.costUSD > 0 ? Math.max(4, (item.costUSD / maxProjectCost) * 100) : 2;
                  return (
                    <div key={item.project} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-medium text-[#0b0b0f]">{item.project}</span>
                        <span className="font-mono text-zinc-600 tabular-nums">
                          {item.runs} runs · {formatCost(item.costUSD)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
                        <div className="h-full rounded-full bg-zinc-700" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200/90 bg-white p-6">
              <h2 className="text-sm font-semibold text-[#0b0b0f]">By user</h2>
              <div className="mt-4 space-y-4">
                {rollup.byUser.map((item) => {
                  const pct =
                    item.costUSD > 0 ? Math.max(4, (item.costUSD / maxUserCost) * 100) : 2;
                  return (
                    <div key={item.userId} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-medium text-[#0b0b0f]">{item.userId}</span>
                        <span className="font-mono text-zinc-600 tabular-nums">
                          {item.runs} runs · {formatCost(item.costUSD)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
                        <div className="h-full rounded-full bg-zinc-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Model table */}
          <section className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white">
            <div className="border-b border-zinc-200/80 bg-[#fafafa] px-5 py-3">
              <h2 className="text-xs font-semibold text-zinc-900">Models</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-zinc-100 text-[11px] font-medium tracking-[0.03em] text-zinc-500 uppercase">
                    <th className="px-5 py-3">Model</th>
                    <th className="px-5 py-3 text-right">Spans</th>
                    <th className="px-5 py-3 text-right">Errors</th>
                    <th className="px-5 py-3 text-right">Tokens (in / out)</th>
                    <th className="px-5 py-3 text-right">Avg latency</th>
                    <th className="px-5 py-3 text-right">Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-xs">
                  {rollup.byModel.map((m) => (
                    <tr key={m.key} className="hover:bg-[#fafafa]">
                      <td className="px-5 py-3 font-mono font-medium text-[#0b0b0f]">{m.key}</td>
                      <td className="px-5 py-3 text-right font-mono text-zinc-600 tabular-nums">
                        {m.spans}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-zinc-600 tabular-nums">
                        {m.errorSpans}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-zinc-600 tabular-nums">
                        {m.inputTokens.toLocaleString()} / {m.outputTokens.toLocaleString()}
                      </td>
                      <td className="px-5 py-3 text-right font-mono text-zinc-600 tabular-nums">
                        {m.avgLatencyMs}ms
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-medium text-[#0b0b0f] tabular-nums">
                        {formatCost(m.costUSD)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
