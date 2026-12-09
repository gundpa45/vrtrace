import { describe, it, expect } from "vitest";
import { MemoryStorage } from "../storage/memory.js";
import { createTracer } from "./tracer.js";

const spanFor = (
  runId: string,
  id: string,
  costUSD: number,
  status: "success" | "error",
) => ({
  id,
  runId,
  kind: "model" as const,
  provider: "fake",
  model: "m",
  input: "hello",
  output: "hi",
  startAt: 1000,
  endAt: 1100,
  inputToken: 5,
  outputToken: 8,
  costUSD,
  status,
});

describe("tracer", () => {
  it("startRun saves a running run", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage);

    const run = await tracer.startRun();

    expect(run.status).toBe("running");
    expect(await storage.getRun(run.id)).toEqual(run);
  });

  it("traceModel records a success span", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage);
    const run = await tracer.startRun();

    const fakeProvider = {
      name: "fake",
      call: async () => ({ text: "hi", inputTokens: 5, outputTokens: 8 }),
    };

    const response = await tracer.traceModel(
      fakeProvider,
      { model: "m", prompt: "hello" },
      { runId: run.id },
    );
    const spans = await storage.getSpans(run.id);

    expect(response.text).toBe("hi");
    expect(spans).toHaveLength(1);
    expect(spans[0]?.status).toBe("success");
    expect(spans[0]?.output).toBe("hi");
  });

  it("traceModel records an error span and rethrows", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage);
    const run = await tracer.startRun();

    const failingProvider = {
      name: "fake",
      call: async () => {
        throw new Error("boom");
      },
    };

    await expect(
      tracer.traceModel(failingProvider, { model: "m", prompt: "hello" }, { runId: run.id }),
    ).rejects.toThrow("boom");

    const spans = await storage.getSpans(run.id);

    expect(spans).toHaveLength(1);
    expect(spans[0]?.status).toBe("error");
    expect(spans[0]?.error).toBe("boom");
  });

  it("endRun totals cost and marks the run success", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage);
    const run = await tracer.startRun();
    await storage.saveSpan(spanFor(run.id, "s1", 0.25, "success"));
    await storage.saveSpan(spanFor(run.id, "s2", 0.5, "success"));

    await tracer.endRun(run.id);
    const ended = await storage.getRun(run.id);

    expect(ended?.status).toBe("success");
    expect(ended?.totalCostUSD).toBeCloseTo(0.75);
    expect(ended?.endAt).toBeDefined();
  });

  it("endRun marks the run error when any span failed", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage);
    const run = await tracer.startRun();
    await storage.saveSpan(spanFor(run.id, "s1", 0, "success"));
    await storage.saveSpan(spanFor(run.id, "s2", 0, "error"));

    await tracer.endRun(run.id);

    expect((await storage.getRun(run.id))?.status).toBe("error");
  });
});