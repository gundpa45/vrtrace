import type { StorageAdapter } from "../storage/adapter.js";
import type { Run } from "./run.js";
import type {
  Provider,
  ModelRequest,
  ModelResponse,
} from "../provider/type.js";
import { calculateCost, priceKey, type PricingTable } from "../cost/pricing.js";
import {
  BudgetExceededError,
  buildBudgetAlert,
  utcDayStart,
  validateBudgetPolicy,
  type BudgetPolicy,
} from "../cost/budget.js";

export interface FallbackTarget {
  provider: Provider;
  model: string;
}

export interface TracerOptions {
  pricing?: PricingTable;
  budget?: BudgetPolicy;
}

export interface StartRunOptions {
  project?: string;
  userId?: string;
}

export function createTracer(
  storage: StorageAdapter,
  options: TracerOptions = {},
) {
  const pricing: PricingTable = options.pricing ?? {};
  const budget = options.budget;
  if (budget) {
    validateBudgetPolicy(budget);
  }

  async function computeCurrentSpend(runId: string): Promise<{
    runCostUSD: number;
    dailyCostUSD: number;
    userDailyCostUSD: number;
    userId?: string;
  }> {
    const runSpans = await storage.getSpans(runId);
    const runCostUSD = runSpans.reduce((sum, s) => sum + s.costUSD, 0);
    const currentRun = await storage.getRun(runId);
    const userId = currentRun?.userId;

    let dailyCostUSD = runCostUSD;
    let userDailyCostUSD = runCostUSD;

    const needsDaily =
      budget?.maxDailyCostUSD !== undefined ||
      (budget?.maxUserDailyCostUSD !== undefined && userId !== undefined);

    if (needsDaily) {
      const todayStart = utcDayStart(Date.now());
      const runs = await storage.listRuns();
      let otherDailyCost = 0;
      let otherUserDailyCost = 0;

      for (const r of runs) {
        if (r.id === runId || r.startAt < todayStart) continue;
        let cost = r.totalCostUSD;
        // Include ended runs' totalCostUSD; active running runs sum their spans live.
        if (r.status === "running") {
          const otherSpans = await storage.getSpans(r.id);
          cost = otherSpans.reduce((sum, s) => sum + s.costUSD, 0);
        }
        otherDailyCost += cost;
        if (userId !== undefined && r.userId === userId) {
          otherUserDailyCost += cost;
        }
      }
      dailyCostUSD = otherDailyCost + runCostUSD;
      userDailyCostUSD = otherUserDailyCost + runCostUSD;
    }

    return {
      runCostUSD,
      dailyCostUSD,
      userDailyCostUSD,
      ...(userId ? { userId } : {}),
    };
  }

  async function checkBudget(runId: string, phase: "before" | "after"): Promise<void> {
    if (!budget) return;
    if (
      budget.maxRunCostUSD === undefined &&
      budget.maxDailyCostUSD === undefined &&
      budget.maxUserDailyCostUSD === undefined
    ) {
      return;
    }

    const mode = budget.mode ?? "warn";
    if (phase === "before" && mode !== "block") return;

    const { runCostUSD, dailyCostUSD, userDailyCostUSD, userId } =
      await computeCurrentSpend(runId);

    if (budget.maxRunCostUSD !== undefined && runCostUSD >= budget.maxRunCostUSD) {
      const alert = buildBudgetAlert("run", mode, budget.maxRunCostUSD, runCostUSD, runId, userId);
      await budget.onAlert?.(alert);
      if (phase === "before" && mode === "block") {
        throw new BudgetExceededError(alert);
      }
    }

    if (budget.maxDailyCostUSD !== undefined && dailyCostUSD >= budget.maxDailyCostUSD) {
      const alert = buildBudgetAlert(
        "daily",
        mode,
        budget.maxDailyCostUSD,
        dailyCostUSD,
        runId,
        userId,
      );
      await budget.onAlert?.(alert);
      if (phase === "before" && mode === "block") {
        throw new BudgetExceededError(alert);
      }
    }

    if (
      budget.maxUserDailyCostUSD !== undefined &&
      userId !== undefined &&
      userDailyCostUSD >= budget.maxUserDailyCostUSD
    ) {
      const alert = buildBudgetAlert(
        "user_daily",
        mode,
        budget.maxUserDailyCostUSD,
        userDailyCostUSD,
        runId,
        userId,
      );
      await budget.onAlert?.(alert);
      if (phase === "before" && mode === "block") {
        throw new BudgetExceededError(alert);
      }
    }
  }

  const tracer = {
    async startRun(runOptions?: StartRunOptions): Promise<Run> {
      const run: Run = {
        id: crypto.randomUUID(),
        ...(runOptions?.project ? { project: runOptions.project } : {}),
        ...(runOptions?.userId ? { userId: runOptions.userId } : {}),
        startAt: Date.now(),
        status: "running",
        totalCostUSD: 0,
      };
      await storage.saveRun(run);
      return run;
    },

    async traceModel(
      provider: Provider,
      request: ModelRequest,
      ctx: { runId: string; parentId?: string },
    ): Promise<ModelResponse> {
      await checkBudget(ctx.runId, "before");

      const base = {
        id: crypto.randomUUID(),
        runId: ctx.runId,
        parentId: ctx.parentId,
        kind: "model" as const,
        provider: provider.name,
        model: request.model,
        input: request.prompt,
        startAt: Date.now(),
        costUSD: 0,
      };

      let response: ModelResponse;
      try {
        response = await provider.call(request);
      } catch (err) {
        await storage.saveSpan({
          ...base,
          output: undefined,
          endAt: Date.now(),
          inputToken: 0,
          outputToken: 0,
          status: "error",
          error: err instanceof Error ? err.message : String(err),
        });
        throw err; // never swallow the failure
      }

      const price = pricing[priceKey(provider.name, request.model)];
      const costUSD = price
        ? calculateCost(price, response.inputTokens, response.outputTokens)
        : 0;

      await storage.saveSpan({
        ...base,
        costUSD,
        output: response.text,
        endAt: Date.now(),
        inputToken: response.inputTokens,
        outputToken: response.outputTokens,
        status: "success",
      });

      await checkBudget(ctx.runId, "after");

      return response;
    },

    async traceTool<T>(
      name: string,
      input: unknown,
      fn: () => Promise<T> | T,
      ctx: { runId: string; parentId?: string; provider?: string },
    ): Promise<T> {
      const base = {
        id: crypto.randomUUID(),
        runId: ctx.runId,
        parentId: ctx.parentId,
        kind: "tool" as const,
        provider: ctx.provider ?? "local",
        model: name,
        input,
        startAt: Date.now(),
        inputToken: 0,
        outputToken: 0,
        costUSD: 0,
      };

      let output: T;
      try {
        output = await fn();
      } catch (err) {
        await storage.saveSpan({
          ...base,
          output: undefined,
          endAt: Date.now(),
          status: "error",
          error: err instanceof Error ? err.message : String(err),
        });
        throw err;
      }

      await storage.saveSpan({
        ...base,
        output,
        endAt: Date.now(),
        status: "success",
      });

      return output;
    },

    async traceWithFallback(
      targets: FallbackTarget[],
      prompt: string,
      ctx: { runId: string; parentId?: string },
    ): Promise<ModelResponse> {
      if (targets.length === 0) {
        throw new Error("traceWithFallback needs at least one provider");
      }

      let lastError: unknown;
      for (const target of targets) {
        try {
          return await tracer.traceModel(
            target.provider,
            { model: target.model, prompt },
            ctx,
          );
        } catch (err) {
          if (err instanceof BudgetExceededError) throw err;
          lastError = err; // traceModel already recorded the error span
        }
      }
      throw lastError;
    },

    async endRun(runId: string): Promise<void> {
      const run = await storage.getRun(runId);
      if (!run) throw new Error(`Run not found: ${runId}`);

      const spans = await storage.getSpans(runId);
      const totalCostUSD = spans.reduce((sum, s) => sum + s.costUSD, 0);
      const lastSpan = spans.at(-1);
      const status = lastSpan?.status === "error" ? "error" : "success";

      await storage.saveRun({ ...run, endAt: Date.now(), status, totalCostUSD });
    },
  };

  return tracer;
}