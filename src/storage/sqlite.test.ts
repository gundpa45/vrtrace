import { describe, it, expect } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SqliteStorage } from "./sqlite.js";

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
  model: "m",
  input: "hello",
  output: "hi",
  startAt,
  endAt: startAt + 100,
  inputToken: 5,
  outputToken: 8,
  costUSD: 0.0001,
  status: "success" as const,
});

describe("SqliteStorage", () => {
  it("saves a run and gets it back", async () => {
    const store = new SqliteStorage();
    await store.saveRun(run);
    expect(await store.getRun("run_1")).toEqual(run);
    store.close();
  });

  it("returns undefined for an unknown run", async () => {
    const store = new SqliteStorage();
    expect(await store.getRun("nope")).toBeUndefined();
    store.close();
  });

  it("returns spans sorted by startAt", async () => {
    const store = new SqliteStorage();
    await store.saveSpan(makeSpan("s2", "run_1", 2000));
    await store.saveSpan(makeSpan("s1", "run_1", 1000));

    const spans = await store.getSpans("run_1");

    expect(spans.map((s) => s.id)).toEqual(["s1", "s2"]);
    store.close();
  });

  it("keeps one span when the same id is saved twice", async () => {
    const store = new SqliteStorage();
    await store.saveSpan(makeSpan("s1", "run_1", 1000));
    await store.saveSpan(makeSpan("s1", "run_1", 1000));

    expect(await store.getSpans("run_1")).toHaveLength(1);
    store.close();
  });

  it("does not return spans from another run", async () => {
    const store = new SqliteStorage();
    await store.saveSpan(makeSpan("s1", "run_1", 1000));
    await store.saveSpan(makeSpan("s2", "run_2", 1000));

    expect((await store.getSpans("run_1")).map((s) => s.id)).toEqual(["s1"]);
    store.close();
  });

  it("round-trips structured input/output and optional fields", async () => {
    const store = new SqliteStorage();
    const span = {
      ...makeSpan("s1", "run_1", 1000),
      parentId: "p1",
      input: { messages: [{ role: "user", text: "hi" }] },
      output: ["a", "b"],
      status: "error" as const,
      error: "boom",
    };
    await store.saveSpan(span);

    const [saved] = await store.getSpans("run_1");

    expect(saved).toEqual(span);
    store.close();
  });

  it("keeps data after the database is closed and reopened", async () => {
    const dir = mkdtempSync(join(tmpdir(), "vrtrace-"));
    const file = join(dir, "test.db");
    try {
      const first = new SqliteStorage(file);
      await first.saveRun(run);
      await first.saveSpan(makeSpan("s1", "run_1", 1000));
      first.close();

      const second = new SqliteStorage(file);
      expect(await second.getRun("run_1")).toEqual(run);
      expect(await second.getSpans("run_1")).toHaveLength(1);
      second.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("lists runs newest first and respects limit", async () => {
    const store = new SqliteStorage();
    await store.saveRun({ ...run, id: "r1", startAt: 1000 });
    await store.saveRun({ ...run, id: "r3", startAt: 3000 });
    await store.saveRun({ ...run, id: "r2", startAt: 2000 });

    expect((await store.listRuns()).map((r) => r.id)).toEqual(["r3", "r2", "r1"]);
    expect((await store.listRuns({ limit: 2 })).map((r) => r.id)).toEqual(["r3", "r2"]);
    expect(await store.listRuns({ limit: 0 })).toEqual([]);
    store.close();
  });

  it("persists and filters runs by project and userId", async () => {
    const store = new SqliteStorage();
    await store.saveRun({ ...run, id: "r1", project: "clipforge", userId: "usr_alice", startAt: 1000 });
    await store.saveRun({ ...run, id: "r2", project: "velo", userId: "usr_bob", startAt: 2000 });

    expect((await store.getRun("r1"))?.project).toBe("clipforge");
    expect((await store.getRun("r1"))?.userId).toBe("usr_alice");
    expect((await store.listRuns({ project: "clipforge" })).map((r) => r.id)).toEqual(["r1"]);
    expect((await store.listRuns({ userId: "usr_bob" })).map((r) => r.id)).toEqual(["r2"]);
    store.close();
  });
});