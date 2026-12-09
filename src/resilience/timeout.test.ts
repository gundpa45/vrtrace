import { describe, it, expect } from "vitest";
import { withTimeout } from "./timeout.js";
import { ProviderError } from "../provider/errors.js";

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

describe("withTimeout", () => {
  it("returns the result when fn finishes in time", async () => {
    expect(await withTimeout(async () => "ok", 100)).toBe("ok");
  });

  it("rejects with a 408 ProviderError when fn is too slow", async () => {
    const err = await withTimeout(async () => {
      await wait(200);
      return "late";
    }, 20).catch((e) => e);

    expect(err).toBeInstanceOf(ProviderError);
    expect(err.status).toBe(408);
  });

  it("aborts the signal on timeout", async () => {
    let seen: AbortSignal | undefined;

    await withTimeout(async (signal) => {
      seen = signal;
      await wait(200);
    }, 20).catch(() => {});

    expect(seen?.aborted).toBe(true);
  });

  it("passes through the function's own errors", async () => {
    await expect(
      withTimeout(async () => {
        throw new Error("boom");
      }, 100),
    ).rejects.toThrow("boom");
  });
});