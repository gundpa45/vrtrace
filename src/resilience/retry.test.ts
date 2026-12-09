import { describe, it, expect, vi } from "vitest";
import { withRetry, isRetryable } from "./retry.js";
import { ProviderError } from "../provider/errors.js";

describe("withRetry", () => {
  it("returns the result without retrying on success", async () => {
    const fn = vi.fn().mockResolvedValue("ok");

    expect(await withRetry(fn, { baseDelayMs: 0 })).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("retries and succeeds on the third attempt", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new ProviderError(503, "down"))
      .mockRejectedValueOnce(new ProviderError(429, "slow"))
      .mockResolvedValue("ok");

    expect(await withRetry(fn, { maxAttempts: 3, baseDelayMs: 0 })).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("gives up after maxAttempts and throws the last error", async () => {
    const fn = vi.fn().mockRejectedValue(new ProviderError(500, "boom"));

    await expect(withRetry(fn, { maxAttempts: 3, baseDelayMs: 0 })).rejects.toThrow("boom");
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("does not retry a 401", async () => {
    const fn = vi.fn().mockRejectedValue(new ProviderError(401, "bad key"));

    await expect(withRetry(fn, { baseDelayMs: 0 })).rejects.toThrow("bad key");
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe("isRetryable", () => {
  it("retries timeouts, rate limits and server errors", () => {
    for (const status of [408, 429, 500, 503]) {
      expect(isRetryable(new ProviderError(status, "x"))).toBe(true);
    }
  });

  it("does not retry client errors", () => {
    for (const status of [400, 401, 403, 404]) {
      expect(isRetryable(new ProviderError(status, "x"))).toBe(false);
    }
  });

  it("retries non-HTTP failures such as network errors", () => {
    expect(isRetryable(new TypeError("fetch failed"))).toBe(true);
  });
});