import { describe, it, expect } from "vitest";
import { runSchema } from "./run.js";

const validRun = {
  id: "run_1",
  startAt: 1000,
  endAt: 2000,
  status: "success" as const,
  totalCostUSD: 0.5,
};

describe("runSchema", () => {
  it("accepts a valid run", () => {
    expect(runSchema.safeParse(validRun).success).toBe(true);
  });

  it("accepts a run that has not ended yet (no endAt)", () => {
    const { endAt, ...running } = validRun;
    expect(runSchema.safeParse({ ...running, status: "running" }).success).toBe(true);
  });

  it("rejects an unknown status", () => {
    expect(runSchema.safeParse({ ...validRun, status: "banana" }).success).toBe(false);
  });
});