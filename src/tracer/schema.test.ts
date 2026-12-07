import { describe, it, expect } from "vitest";
import { spanSchema } from "./schema.js";

const validSpan = {
  id: "span_1",
  runId: "run_1",
  kind: "model",
  provider: "groq",
  model: "llama-3.3-70b-versatile",
  input: "hello",
  output: "hi there",
  startAt: 1000,
  endAt: 1450,
  inputToken: 5,
  outputToken: 8,
  costUSD: 0.0001,
  status: "success",
};

describe("spanSchema", () => {
  it("accepts a valid span", () => {
    expect(spanSchema.safeParse(validSpan).success).toBe(true);
  });

  // TODO: rejects a bad status, e.g. "banana"
  // TODO: rejects a span with a missing field, e.g. no runId
  // TODO: accepts a span without parentId
});