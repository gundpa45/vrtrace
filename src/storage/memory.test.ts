import { describe, it, expect } from "vitest";
import { MemoryStorage } from "./memory.js";

const run = {
  id: "run_1",
  startAt: 1000,
  status: "running" as const,
  totalCostUSD: 0,
};

const makeSpan = (id: string, runId: string, startAt: number) => ({
  id,
  runId,
  kind: "model" as const,
  provider: "groq",
  model: "llama-3.3-70b-versatile",
  input: "hello",
  output: "hi",
  startAt,
  endAt: startAt + 100,
  inputToken: 5,
  outputToken: 8,
  costUSD: 0.0001,
  status: "success" as const,
});

describe("MemoryStorage", () => {
  it("saves a run and gets it back", async () => {
    const store = new MemoryStorage();
    await store.saveRun(run);
    expect(await store.getRun("run_1")).toEqual(run);
  });

  it("returns undefined for an unknown run", async () => {
    const store = new MemoryStorage();
    expect(await store.getRun("nope")).toBeUndefined();
  });

  // TODO: getSpans returns spans sorted by startAt (save the later one first)
  // TODO: saving the same span id twice gives one span, not two
  // TODO: spans from another run don't show up
});