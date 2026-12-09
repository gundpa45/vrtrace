import type { StorageAdapter } from "../storage/adapter.js";
import type { Run } from "./run.js";
import type {
  Provider,
  ModelRequest,
  ModelResponse,
} from "../provider/type.js";

export function createTracer(storage: StorageAdapter) {
  return {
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
        costUSD: 0, // pricing table comes in Week 2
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

      await storage.saveSpan({
        ...base,
        output: response.text,
        endAt: Date.now(),
        inputToken: response.inputTokens,
        outputToken: response.outputTokens,
        status: "success",
      });

      return response;
    },

    async endRun(runId: string): Promise<void> {
      const run = await storage.getRun(runId);
      if (!run) throw new Error(`Run not found: ${runId}`);

      const spans = await storage.getSpans(runId);
      const totalCostUSD = spans.reduce((sum, s) => sum + s.costUSD, 0);
      const status = spans.some((s) => s.status === "error") ? "error" : "success";

      await storage.saveRun({ ...run, endAt: Date.now(), status, totalCostUSD });
    },
  };
}