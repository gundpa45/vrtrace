import { PostgresStorage } from "vrtrace/postgres";
import { computeCostRollup, type CostRollup } from "vrtrace";

const globalForStorage = globalThis as typeof globalThis & {
  __vrtracePostgres?: PostgresStorage;
};

export function getStorage(): PostgresStorage {
  if (!globalForStorage.__vrtracePostgres) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is missing. Copy it into dashboard/.env.local.");
    }
    globalForStorage.__vrtracePostgres = new PostgresStorage(connectionString);
  }
  return globalForStorage.__vrtracePostgres;
}

export async function loadAnalytics(limit = 200): Promise<{
  rollup: CostRollup;
  dailyBudgetUSD: number | null;
  todayCostUSD: number;
}> {
  const storage = getStorage();
  const runs = await storage.listRuns({ limit });
  const spanGroups = await Promise.all(runs.map((run) => storage.getSpans(run.id)));
  const spans = spanGroups.flat();
  const rollup = computeCostRollup(runs, spans);

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayCostUSD = rollup.byDay.find((d) => d.date === todayKey)?.costUSD ?? 0;

  const rawBudget = process.env.DAILY_BUDGET_USD;
  const parsedBudget = rawBudget !== undefined && rawBudget.trim() !== "" ? Number(rawBudget) : NaN;
  const dailyBudgetUSD =
    Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : null;

  return { rollup, dailyBudgetUSD, todayCostUSD };
}

export function formatCost(costUSD: number): string {
  if (costUSD === 0) return "$0.00";
  if (costUSD < 0.0001) return `$${costUSD.toFixed(6)}`;
  if (costUSD < 0.01) return `$${costUSD.toFixed(5)}`;
  return `$${costUSD.toFixed(4)}`;
}

export function formatDuration(startAt: number, endAt?: number): string {
  if (endAt === undefined) return "running";
  const ms = Math.max(0, endAt - startAt);
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

export function formatTimestamp(ts: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(ts));
}
