import type { Run } from "../tracer/run.js";
import type { Span } from "../tracer/schema.js";
import { priceKey } from "./pricing.js";

export interface DailyCostBucket {
  date: string; // YYYY-MM-DD (UTC)
  runs: number;
  errorRuns: number;
  costUSD: number;
}

export interface ProjectCostBucket {
  project: string;
  runs: number;
  errorRuns: number;
  costUSD: number;
}

export interface UserCostBucket {
  userId: string;
  runs: number;
  errorRuns: number;
  costUSD: number;
}

export interface ProviderCostBucket {
  provider: string;
  spans: number;
  errorSpans: number;
  inputTokens: number;
  outputTokens: number;
  costUSD: number;
}

export interface ModelCostBucket {
  key: string;
  provider: string;
  model: string;
  spans: number;
  errorSpans: number;
  inputTokens: number;
  outputTokens: number;
  avgLatencyMs: number;
  costUSD: number;
}

export interface CostRollup {
  totalRuns: number;
  successRuns: number;
  errorRuns: number;
  runningRuns: number;
  totalSpans: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCostUSD: number;
  byDay: DailyCostBucket[];
  byProject: ProjectCostBucket[];
  byUser: UserCostBucket[];
  byProvider: ProviderCostBucket[];
  byModel: ModelCostBucket[];
}

function toUtcDay(timestampMs: number): string {
  return new Date(timestampMs).toISOString().slice(0, 10);
}

export function computeCostRollup(runs: Run[], spans: Span[]): CostRollup {
  const days = new Map<string, DailyCostBucket>();
  const projects = new Map<string, ProjectCostBucket>();
  const users = new Map<string, UserCostBucket>();
  const providers = new Map<string, ProviderCostBucket>();
  const models = new Map<string, ModelCostBucket & { totalLatencyMs: number }>();

  let successRuns = 0;
  let errorRuns = 0;
  let runningRuns = 0;
  let totalCostUSD = 0;

  for (const run of runs) {
    if (run.status === "success") successRuns++;
    else if (run.status === "error") errorRuns++;
    else runningRuns++;
    totalCostUSD += run.totalCostUSD;

    const date = toUtcDay(run.startAt);
    const dayBucket = days.get(date) ?? { date, runs: 0, errorRuns: 0, costUSD: 0 };
    dayBucket.runs++;
    if (run.status === "error") dayBucket.errorRuns++;
    dayBucket.costUSD += run.totalCostUSD;
    days.set(date, dayBucket);

    const projectName = run.project?.trim() || "default";
    const projBucket = projects.get(projectName) ?? {
      project: projectName,
      runs: 0,
      errorRuns: 0,
      costUSD: 0,
    };
    projBucket.runs++;
    if (run.status === "error") projBucket.errorRuns++;
    projBucket.costUSD += run.totalCostUSD;
    projects.set(projectName, projBucket);

    const userKey = run.userId?.trim() || "anonymous";
    const userBucket = users.get(userKey) ?? {
      userId: userKey,
      runs: 0,
      errorRuns: 0,
      costUSD: 0,
    };
    userBucket.runs++;
    if (run.status === "error") userBucket.errorRuns++;
    userBucket.costUSD += run.totalCostUSD;
    users.set(userKey, userBucket);
  }

  let totalInputTokens = 0;
  let totalOutputTokens = 0;

  for (const span of spans) {
    totalInputTokens += span.inputToken;
    totalOutputTokens += span.outputToken;
    const latency = Math.max(0, span.endAt - span.startAt);

    const prov = providers.get(span.provider) ?? {
      provider: span.provider,
      spans: 0,
      errorSpans: 0,
      inputTokens: 0,
      outputTokens: 0,
      costUSD: 0,
    };
    prov.spans++;
    if (span.status === "error") prov.errorSpans++;
    prov.inputTokens += span.inputToken;
    prov.outputTokens += span.outputToken;
    prov.costUSD += span.costUSD;
    providers.set(span.provider, prov);

    const key = priceKey(span.provider, span.model);
    const model = models.get(key) ?? {
      key,
      provider: span.provider,
      model: span.model,
      spans: 0,
      errorSpans: 0,
      inputTokens: 0,
      outputTokens: 0,
      avgLatencyMs: 0,
      costUSD: 0,
      totalLatencyMs: 0,
    };
    model.spans++;
    if (span.status === "error") model.errorSpans++;
    model.inputTokens += span.inputToken;
    model.outputTokens += span.outputToken;
    model.costUSD += span.costUSD;
    model.totalLatencyMs += latency;
    models.set(key, model);
  }

  return {
    totalRuns: runs.length,
    successRuns,
    errorRuns,
    runningRuns,
    totalSpans: spans.length,
    totalInputTokens,
    totalOutputTokens,
    totalCostUSD,
    byDay: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
    byProject: [...projects.values()].sort((a, b) => b.costUSD - a.costUSD || b.runs - a.runs),
    byUser: [...users.values()].sort((a, b) => b.costUSD - a.costUSD || b.runs - a.runs),
    byProvider: [...providers.values()].sort((a, b) => b.costUSD - a.costUSD || b.spans - a.spans),
    byModel: [...models.values()]
      .map(({ totalLatencyMs, ...rest }) => ({
        ...rest,
        avgLatencyMs: rest.spans > 0 ? Math.round(totalLatencyMs / rest.spans) : 0,
      }))
      .sort((a, b) => b.costUSD - a.costUSD || b.spans - a.spans),
  };
}
