import { describe, it, expect } from "vitest";
import { MemoryStorage } from "../storage/memory.js";
import { compareEvals, runEval } from "./eval.js";
import {
  exactMatch,
  includesAll,
  jsonValid,
  maxCost,
  maxLatency,
  regexMatch,
} from "./scorers.js";

describe("eval scorers", () => {
  const base = {
    testCase: { id: "c1", prompt: "p", expected: "Hello World" },
    costUSD: 0.002,
    latencyMs: 120,
  };

  it("scores exactMatch, includesAll, regexMatch, jsonValid, maxCost, maxLatency", async () => {
    expect((await exactMatch({ ignoreCase: true })({ ...base, output: " hello world " })).passed).toBe(true);
    expect((await includesAll(["hello", "world"])({ ...base, output: "Hello, world!" })).passed).toBe(true);
    expect((await includesAll(["hello", "missing"])({ ...base, output: "Hello" })).score).toBeCloseTo(0.5);
    expect((await regexMatch(/world$/i, "g")({ ...base, output: "Hello World" })).passed).toBe(true);
    expect((await jsonValid()({ ...base, output: '{"ok":true}' })).passed).toBe(true);
    expect((await jsonValid()({ ...base, output: "nope" })).passed).toBe(false);
    expect((await maxCost(0.001)({ ...base, output: "" })).passed).toBe(false);
    expect((await maxLatency(200)({ ...base, output: "" })).passed).toBe(true);
  });
});

describe("runEval and compareEvals", () => {
  it("runs cases, records traced runs, and detects regressions", async () => {
    const storage = new MemoryStorage();
    const cases = [
      { id: "greet", prompt: "greet", expected: "hello" },
      { id: "math", prompt: "2+2", expected: "4" },
    ];
    const pricing = {
      "v1/m": { inputPerMillionUSD: 1, outputPerMillionUSD: 1 },
      "v2/m": { inputPerMillionUSD: 1, outputPerMillionUSD: 1 },
    };

    const baseline = await runEval({
      label: "v1",
      project: "evals",
      storage,
      provider: {
        name: "v1",
        call: async ({ prompt }) => ({
          text: prompt === "greet" ? "hello" : "4",
          inputTokens: 100,
          outputTokens: 100,
        }),
      },
      model: "m",
      cases,
      scorers: [exactMatch()],
      pricing,
    });

    const candidate = await runEval({
      label: "v2",
      project: "evals",
      storage,
      provider: {
        name: "v2",
        call: async ({ prompt }) => ({
          text: prompt === "greet" ? "hello" : "5",
          inputTokens: 100,
          outputTokens: 100,
        }),
      },
      model: "m",
      cases,
      scorers: [exactMatch()],
      pricing,
    });

    expect(baseline.passRate).toBe(1);
    expect(candidate.passRate).toBe(0.5);
    expect(await storage.listRuns({ project: "evals" })).toHaveLength(4);

    const diff = compareEvals(baseline, candidate);
    expect(diff.hasRegression).toBe(true);
    expect(diff.regressions.map((r) => r.id)).toEqual(["math"]);
    expect(diff.scoreDelta).toBeCloseTo(-0.5);
  });

  it("records execution errors as failed cases instead of aborting the suite", async () => {
    const storage = new MemoryStorage();
    const result = await runEval({
      storage,
      provider: {
        name: "flaky",
        call: async ({ prompt }) => {
          if (prompt === "bad") throw new Error("boom");
          return { text: "ok", inputTokens: 1, outputTokens: 1 };
        },
      },
      model: "m",
      cases: [
        { id: "bad", prompt: "bad", expected: "ok" },
        { id: "good", prompt: "good", expected: "ok" },
      ],
      scorers: [exactMatch()],
    });

    expect(result.passedCount).toBe(1);
    expect(result.failedCount).toBe(1);
    expect(result.cases[0]?.error).toBe("boom");
  });
});
