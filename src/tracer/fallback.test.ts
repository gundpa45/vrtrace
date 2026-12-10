import { describe, it, expect, vi } from "vitest";
import { MemoryStorage } from "../storage/memory.js";
import { createTracer } from "./tracer.js";

const ok = (name: string, text: string) => ({
  name,
  call: vi.fn(async () => ({ text, inputTokens: 1, outputTokens: 1 })),
});

const bad = (name: string, message: string) => ({
  name,
  call: vi.fn(async () => {
    throw new Error(message);
  }),
});

describe("traceWithFallback", () => {
  it("uses the first provider when it works", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage);
    const run = await tracer.startRun();
    const a = ok("a", "from a");
    const b = ok("b", "from b");

    const res = await tracer.traceWithFallback(
      [{ provider: a, model: "m" }, { provider: b, model: "m" }],
      "hi",
      { runId: run.id },
    );

    expect(res.text).toBe("from a");
    expect(b.call).not.toHaveBeenCalled();
    expect(await storage.getSpans(run.id)).toHaveLength(1);
  });

  it("falls back to the next provider and records both attempts", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage);
    const run = await tracer.startRun();

    const res = await tracer.traceWithFallback(
      [{ provider: bad("a", "down"), model: "m" }, { provider: ok("b", "from b"), model: "m" }],
      "hi",
      { runId: run.id },
    );

    const spans = await storage.getSpans(run.id);

    expect(res.text).toBe("from b");
    expect(spans.map((s) => s.provider)).toEqual(["a", "b"]);
    expect(spans.map((s) => s.status)).toEqual(["error", "success"]);
  });

  it("throws the last error when every provider fails", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage);
    const run = await tracer.startRun();

    await expect(
      tracer.traceWithFallback(
        [{ provider: bad("a", "first"), model: "m" }, { provider: bad("b", "second"), model: "m" }],
        "hi",
        { runId: run.id },
      ),
    ).rejects.toThrow("second");

    expect(await storage.getSpans(run.id)).toHaveLength(2);
  });

  it("throws when the provider list is empty", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage);
    const run = await tracer.startRun();

    await expect(
      tracer.traceWithFallback([], "hi", { runId: run.id }),
    ).rejects.toThrow();
  });
});