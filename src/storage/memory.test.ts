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

  it("returns spans sorted by startAt", async () => {
  const store = new MemoryStorage();
  await store.saveSpan(makeSpan("s2", "run_1", 2000)); // later one saved first
  await store.saveSpan(makeSpan("s1", "run_1", 1000));

  const spans = await store.getSpans("run_1");

  expect(spans.map((s) => s.id)).toEqual(["s1", "s2"]);
});

it("keeps one span when the same id is saved twice", async () => {
  const store = new MemoryStorage();
  await store.saveSpan(makeSpan("s1", "run_1", 1000));
  await store.saveSpan(makeSpan("s1", "run_1", 1000));

  expect(await store.getSpans("run_1")).toHaveLength(1);
});

it("does not return spans from another run", async () => {
  const store = new MemoryStorage();
  await store.saveSpan(makeSpan("s1", "run_1", 1000));
  await store.saveSpan(makeSpan("s2", "run_2", 1000));

  const spans = await store.getSpans("run_1");

  expect(spans.map((s) => s.id)).toEqual(["s1"]);
});

it("lists runs newest first and respects limit", async () => {
  const store = new MemoryStorage();
  await store.saveRun({ ...run, id: "r1", startAt: 1000 });
  await store.saveRun({ ...run, id: "r3", startAt: 3000 });
  await store.saveRun({ ...run, id: "r2", startAt: 2000 });

  expect((await store.listRuns()).map((r) => r.id)).toEqual(["r3", "r2", "r1"]);
  expect((await store.listRuns({ limit: 2 })).map((r) => r.id)).toEqual(["r3", "r2"]);
  expect(await store.listRuns({ limit: 0 })).toEqual([]);
});

it("filters runs by project and userId", async () => {
  const store = new MemoryStorage();
  await store.saveRun({ ...run, id: "r1", project: "clipforge", userId: "usr_alice", startAt: 1000 });
  await store.saveRun({ ...run, id: "r2", project: "velo", userId: "usr_bob", startAt: 2000 });

  expect((await store.listRuns({ project: "velo" })).map((r) => r.id)).toEqual(["r2"]);
  expect((await store.listRuns({ userId: "usr_alice" })).map((r) => r.id)).toEqual(["r1"]);
});
});