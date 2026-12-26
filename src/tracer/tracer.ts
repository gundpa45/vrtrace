import type { StorageAdapter } from "../storage/adapter.js";
import type { Run } from "./run.js";
import type {
  Provider,
  ModelRequest,
  ModelResponse,
} from "../provider/type.js";
import { calculateCost, priceKey, type PricingTable } from "../cost/pricing.js";

export interface FallbackTarget {
  provider: Provider;
  model: string;
}

export function createTracer(
  storage: StorageAdapter,
  options: { pricing?: PricingTable } = {},
) {
  const pricing: PricingTable = options.pricing ?? {};
  const tracer = {
    async startRun(): Promise<Run> {
      const run: Run = {
        id: crypto.randomUUID(),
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