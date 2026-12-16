import { describe, it, expect } from "vitest";
import { MemoryStorage } from "../storage/memory.js";
import { createTracer } from "../tracer/tracer.js";

const provider = {
  name: "fake",
  call: async () => ({ text: "hi", inputTokens: 1000, outputTokens: 2000 }),
};
const pricing = { "fake/m": { inputPerMillionUSD: 1, outputPerMillionUSD: 2 } };

describe("tracer cost", () => {
  it("uses the default Groq price when no pricing option is passed", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage);
    const run = await tracer.startRun();
    const groqProvider = {
      name: "groq",
      call: async () => ({ text: "hi", inputTokens: 77, outputTokens: 38 }),
    };

    await tracer.traceModel(
      groqProvider,
      { model: "openai/gpt-oss-120b", prompt: "hi" },
      { runId: run.id },
    );
    await tracer.endRun(run.id);

    const [span] = await storage.getSpans(run.id);
    const endedRun = await storage.getRun(run.id);
    expect(span?.costUSD).toBeCloseTo((77 * 0.33 + 38 * 0.71) / 1_000_000);
    expect(endedRun?.totalCostUSD).toBeCloseTo(span?.costUSD ?? 0);
  });

  it("computes span cost from the pricing table", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage, { pricing });
    const run = await tracer.startRun();

    await tracer.traceModel(provider, { model: "m", prompt: "hi" }, { runId: run.id });

    const [span] = await storage.getSpans(run.id);
    expect(span?.costUSD).toBeCloseTo(0.005); // 0.001 for input + 0.004 for output
  });

  it("totals the cost on the run when it ends", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage, { pricing });
    const run = await tracer.startRun();

    await tracer.traceModel(provider, { model: "m", prompt: "a" }, { runId: run.id });
    await tracer.traceModel(provider, { model: "m", prompt: "b" }, { runId: run.id });
    await tracer.endRun(run.id);

    expect((await storage.getRun(run.id))?.totalCostUSD).toBeCloseTo(0.01);
  });

  it("records cost 0 for a model that is not in the table", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage, { pricing });
    const run = await tracer.startRun();

    await tracer.traceModel(provider, { model: "unknown", prompt: "hi" }, { runId: run.id });

    const [span] = await storage.getSpans(run.id);
    expect(span?.costUSD).toBe(0);
  });
});