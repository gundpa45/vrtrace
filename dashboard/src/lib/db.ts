import { Pool } from "pg";

const globalForPool = globalThis as typeof globalThis & {
  __vrtraceDashboardPool?: Pool;
};

export function getPool(): Pool {
  if (!globalForPool.__vrtraceDashboardPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is missing. Configure dashboard/.env.local.");
    }
    globalForPool.__vrtraceDashboardPool = new Pool({ connectionString });
  }
  return globalForPool.__vrtraceDashboardPool;
}
