export type BudgetScope = "run" | "daily" | "user_daily";
export type BudgetMode = "warn" | "block";

export interface BudgetAlert {
  scope: BudgetScope;
  mode: BudgetMode;
  limitUSD: number;
  actualUSD: number;
  runId: string;
  userId?: string;
  message: string;
}

export interface BudgetPolicy {
  maxRunCostUSD?: number;
  maxDailyCostUSD?: number;
  maxUserDailyCostUSD?: number;
  /**
   * "warn" (default) invokes onAlert without stopping calls.
   * "block" invokes onAlert and throws BudgetExceededError before executing
   * another provider call once the run, daily, or per-user UTC-daily limit is reached.
   */
  mode?: BudgetMode;
  onAlert?: (alert: BudgetAlert) => void | Promise<void>;
}

export class BudgetExceededError extends Error {
  readonly alert: BudgetAlert;

  constructor(alert: BudgetAlert) {
    super(alert.message);
    this.name = "BudgetExceededError";
    this.alert = alert;
  }
}

export function validateBudgetPolicy(policy: BudgetPolicy): void {
  for (const [key, value] of [
    ["maxRunCostUSD", policy.maxRunCostUSD],
    ["maxDailyCostUSD", policy.maxDailyCostUSD],
    ["maxUserDailyCostUSD", policy.maxUserDailyCostUSD],
  ] as const) {
    if (value !== undefined && (!Number.isFinite(value) || value < 0)) {
      throw new Error(`${key} must be a non-negative finite number`);
    }
  }
}

export function utcDayStart(timestampMs: number): number {
  const d = new Date(timestampMs);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function buildBudgetAlert(
  scope: BudgetScope,
  mode: BudgetMode,
  limitUSD: number,
  actualUSD: number,
  runId: string,
  userId?: string,
): BudgetAlert {
  const userLabel = userId ? ` user=${userId}` : "";
  return {
    scope,
    mode,
    limitUSD,
    actualUSD,
    runId,
    ...(userId ? { userId } : {}),
    message: `VRTrace ${scope} budget exceeded: $${actualUSD.toFixed(6)} >= $${limitUSD.toFixed(6)} (run ${runId}${userLabel})`,
  };
}
