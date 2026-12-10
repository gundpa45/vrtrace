import { describe, it, expect } from "vitest";
import { calculateCost, priceKey } from "./pricing.js";

describe("calculateCost", () => {
  it("prices input and output tokens per million", () => {
    const price = { inputPerMillionUSD: 2, outputPerMillionUSD: 6 };
    expect(calculateCost(price, 1_000_000, 1_000_000)).toBeCloseTo(8);
  });

  it("handles small token counts", () => {
    const price = { inputPerMillionUSD: 1, outputPerMillionUSD: 0 };
    expect(calculateCost(price, 500, 0)).toBeCloseTo(0.0005);
  });
});

describe("priceKey", () => {
  it("joins provider and model", () => {
    expect(priceKey("groq", "some-model")).toBe("groq/some-model");
  });
});