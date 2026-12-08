import type { StorageAdapter } from "../storage/adapter.js";
import type { Run } from "./run.js";
import {Provider,ModelRequest,ModelResponse} from "../provider/type.js"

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
  const id = crypto.randomUUID();
  const startAt = Date.now();

  const response = await provider.call(request);

  await storage.saveSpan({
    id,
    runId: ctx.runId,
    parentId: ctx.parentId,
    kind: "model",
    provider: provider.name,
    model: request.model,
    input: request.prompt,
    output: response.text,
    startAt,
    endAt: Date.now(),
    inputToken: response.inputTokens,
    outputToken: response.outputTokens,
    costUSD: 0, // pricing table comes in Week 2
    status: "success",
  });

  return response;
},
  };
}

