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

  it("endRun marks the run error when the last span failed", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage);
    const run = await tracer.startRun();
    await storage.saveSpan(spanFor(run.id, "s1", 0, "success"));
    await storage.saveSpan(spanFor(run.id, "s2", 0, "error"));

    await tracer.endRun(run.id);

    expect((await storage.getRun(run.id))?.status).toBe("error");
  });

  it("endRun marks the run success when a later fallback span recovered", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage);
    const run = await tracer.startRun();
    await storage.saveSpan({ ...spanFor(run.id, "s1", 0, "error"), startAt: 1000, error: "429" });
    await storage.saveSpan({ ...spanFor(run.id, "s2", 0.1, "success"), startAt: 1200 });

    await tracer.endRun(run.id);

    const ended = await storage.getRun(run.id);
    expect(ended?.status).toBe("success");
    expect(ended?.totalCostUSD).toBeCloseTo(0.1);
  });

  it("traceTool records a success tool span with structured input/output", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage);
    const run = await tracer.startRun();

    const result = await tracer.traceTool(
      "fetch_logs",
      { service: "billing" },
      async () => ({ count: 2 }),
      { runId: run.id, parentId: "root_1" },
    );

    expect(result).toEqual({ count: 2 });
    const [span] = await storage.getSpans(run.id);
    expect(span?.kind).toBe("tool");
    expect(span?.provider).toBe("local");
    expect(span?.model).toBe("fetch_logs");
    expect(span?.parentId).toBe("root_1");
    expect(span?.input).toEqual({ service: "billing" });
    expect(span?.output).toEqual({ count: 2 });
    expect(span?.costUSD).toBe(0);
    expect(span?.status).toBe("success");
  });

  it("traceTool records an error span and rethrows", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage);
    const run = await tracer.startRun();

    await expect(
      tracer.traceTool(
        "fetch_logs",
        { service: "billing" },
        async () => {
          throw new Error("db timeout");
        },
        { runId: run.id },
      ),
    ).rejects.toThrow("db timeout");

    const [span] = await storage.getSpans(run.id);
    expect(span?.kind).toBe("tool");
    expect(span?.status).toBe("error");
    expect(span?.error).toBe("db timeout");
  });
});