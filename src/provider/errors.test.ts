import { describe, it, expect } from "vitest";
import { ProviderError, assertSafeModelName, truncateErrorBody } from "./errors.js";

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

describe("provider guards", () => {
  it("truncates oversized error bodies", () => {
    expect(truncateErrorBody("short", 10)).toBe("short");
    expect(truncateErrorBody("a".repeat(20), 10)).toBe("a".repeat(10) + "…[truncated]");
  });

  it("rejects unsafe model names and enforces slash rule", () => {
    expect(() => assertSafeModelName("openai/gpt-oss-120b", { allowSlash: true })).not.toThrow();
    expect(() => assertSafeModelName("gemini-2.5-flash", { allowSlash: false })).not.toThrow();
    expect(() => assertSafeModelName("gemini/../../secret", { allowSlash: false })).toThrow();
    expect(() => assertSafeModelName("m?key=1", { allowSlash: true })).toThrow();
    expect(() => assertSafeModelName("m\r\n", { allowSlash: true })).toThrow();
  });
});