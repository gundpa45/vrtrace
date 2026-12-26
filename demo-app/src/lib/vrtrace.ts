import { PostgresStorage } from "vrtrace/postgres";
import {
  createGeminiProvider,
  createGroqProvider,
  createTracer,
  withResilience,
  type PricingTable,
  type Provider,
} from "vrtrace";

export const DEMO_PROJECT = "vrtrace-demo";
export const GROQ_MODEL = "openai/gpt-oss-120b";
export const GEMINI_MODEL = "gemini-3.5-flash";

export const DEMO_PRICING: PricingTable = {
  [`groq/${GROQ_MODEL}`]: { inputPerMillionUSD: 0.33, outputPerMillionUSD: 0.71 },
  [`gemini/${GEMINI_MODEL}`]: { inputPerMillionUSD: 0.1, outputPerMillionUSD: 0.4 },
};

const globalForDemo = globalThis as typeof globalThis & {
  __vrtraceDemoStorage?: PostgresStorage;
};

export function getStorage(): PostgresStorage {
  if (!globalForDemo.__vrtraceDemoStorage) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is missing in demo-app/.env.local");
    globalForDemo.__vrtraceDemoStorage = new PostgresStorage(url);
  }
  return globalForDemo.__vrtraceDemoStorage;
}

export function getUserDailyBudgetUSD(): number {
  const raw = process.env.DEMO_USER_DAILY_BUDGET_USD;
  const parsed = raw !== undefined && raw.trim() !== "" ? Number(raw) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0.005;
}

export function getDemoTracer() {
  return createTracer(getStorage(), {
    pricing: DEMO_PRICING,
    budget: {
      maxUserDailyCostUSD: getUserDailyBudgetUSD(),
      mode: "block",
    },
  });
}

export function isValidUserId(value: string): boolean {
  return /^[A-Za-z0-9._-]{1,64}$/.test(value);
}

export function getProviders(): { groq: Provider | null; gemini: Provider | null } {
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  return {
    groq: groqKey
      ? withResilience(createGroqProvider(groqKey), {
          timeoutMs: 20_000,
          retry: { maxAttempts: 2, baseDelayMs: 300, jitter: true },
        })
      : null,
    gemini: geminiKey
      ? withResilience(createGeminiProvider(geminiKey), {
          timeoutMs: 20_000,
          retry: { maxAttempts: 2, baseDelayMs: 300, jitter: true },
        })
      : null,
  };
}

export async function getUserUsageToday(userId: string): Promise<{
  runsToday: number;
  costTodayUSD: number;
  limitUSD: number;
}> {
  const now = new Date();
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const runs = await getStorage().listRuns({ userId, limit: 200 });
  const todayRuns = runs.filter((r) => r.startAt >= todayStart);
  const costTodayUSD = todayRuns.reduce((sum, r) => sum + r.totalCostUSD, 0);
  return {
    runsToday: todayRuns.length,
    costTodayUSD,
    limitUSD: getUserDailyBudgetUSD(),
  };
}
