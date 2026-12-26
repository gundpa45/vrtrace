import { describe, it, expect } from "vitest";
import { computeCostRollup } from "./rollup.js";

describe("computeCostRollup", () => {
  it("aggregates totals by day, project, provider, and model", () => {
    const day1 = Date.UTC(2026, 11, 25, 10, 0, 0);
    const day2 = Date.UTC(2026, 11, 26, 12, 0, 0);

    const rollup = computeCostRollup(
      [
        { id: "r1", project: "clipforge", userId: "usr_alice", startAt: day1, endAt: day1 + 500, status: "success", totalCostUSD: 0.02 },
        { id: "r2", project: "clipforge", userId: "usr_alice", startAt: day2, endAt: day2 + 800, status: "error", totalCostUSD: 0.03 },
        { id: "r3", startAt: day2, status: "running", totalCostUSD: 0.01 },
      ],
      [
        {
          id: "s1",
          runId: "r1",
          kind: "model",
          provider: "groq",
          model: "m1",
          input: "a",
          output: "b",
          startAt: day1,
          endAt: day1 + 200,
          inputToken: 100,
          outputToken: 50,
          costUSD: 0.02,
          status: "success",
        },
        {
          id: "s2",
          runId: "r2",
          kind: "model",
          provider: "anthropic",
          model: "claude-sonnet-4-5",
          input: "a",
          output: undefined,
          startAt: day2,
          endAt: day2 + 400,
          inputToken: 200,
          outputToken: 0,
          costUSD: 0.03,
          status: "error",
          error: "429",
        },
      ],
    );

    expect(rollup.totalRuns).toBe(3);
    expect(rollup.successRuns).toBe(1);
    expect(rollup.errorRuns).toBe(1);
    expect(rollup.runningRuns).toBe(1);
    expect(rollup.totalCostUSD).toBeCloseTo(0.06);
    expect(rollup.totalInputTokens).toBe(300);
    expect(rollup.totalOutputTokens).toBe(50);

    expect(rollup.byDay.map((d) => d.date)).toEqual(["2026-12-25", "2026-12-26"]);
    expect(rollup.byDay[1]?.errorRuns).toBe(1);
    expect(rollup.byDay[1]?.costUSD).toBeCloseTo(0.04);

    expect(rollup.byProject[0]?.project).toBe("clipforge");
    expect(rollup.byProject[0]?.costUSD).toBeCloseTo(0.05);
    expect(rollup.byProject[1]?.project).toBe("default");

    expect(rollup.byUser[0]?.userId).toBe("usr_alice");
    expect(rollup.byUser[0]?.costUSD).toBeCloseTo(0.05);
    expect(rollup.byUser[1]?.userId).toBe("anonymous");

    expect(rollup.byProvider[0]?.provider).toBe("anthropic");
    expect(rollup.byModel[0]?.avgLatencyMs).toBe(400);
  });
});
