import { PostgresStorage } from "vrtrace/postgres";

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
