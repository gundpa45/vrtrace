import { describe, it, expect } from "vitest";
import { ProviderError } from "./errors.js";

describe("ProviderError", () => {
  it("keeps the status and message", () => {
    const err = new ProviderError(429, "slow down");

    expect(err.status).toBe(429);
    expect(err.message).toBe("slow down");
    expect(err.name).toBe("ProviderError");
  });

  it("is an Error and a ProviderError", () => {
    const err = new ProviderError(401, "bad key");

    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(ProviderError);
  });
});