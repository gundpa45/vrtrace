import { describe, it, expect } from "vitest";
import { spanSchema } from "./schema.js";

const validSpan = {
  id: "span_1",
  runId: "run_1",
  kind: "model" as const,
  provider: "groq",
  model: "llama-3.3-70b-versatile",
  input: "hello",
  output: "hi there",
  startAt: 1000,
  endAt: 1450,
  inputToken: 5,
  outputToken: 8,
  costUSD: 0.0001,
  status: "success" as const,
};

describe("spanSchema", () => {
  it("accepts a valid span", () => {
    expect(spanSchema.safeParse(validSpan).success).toBe(true);
  });

  it("accepts a span without parentId", () => {
    expect(spanSchema.safeParse(validSpan).success).toBe(true);
    expect(spanSchema.safeParse({ ...validSpan, parentId: "span_0" }).success).toBe(true);
  });

  it("rejects an unknown status", () => {
    expect(spanSchema.safeParse({ ...validSpan, status: "banana" }).success).toBe(false);
  });

  it("rejects a span with no runId", () => {
    const { runId, ...noRunId } = validSpan;
    expect(spanSchema.safeParse(noRunId).success).toBe(false);
  });
});