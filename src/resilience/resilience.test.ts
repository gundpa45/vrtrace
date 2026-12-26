import { describe, it, expect, vi } from "vitest";
import { withResilience } from "./resilience.js";
import { ProviderError } from "../provider/errors.js";
import type { ModelRequest } from "../provider/type.js";

const reply = { text: "hi", inputTokens: 1, outputTokens: 1 };

describe("withResilience", () => {
  it("keeps the provider name", () => {
    const p = withResilience({ name: "groq", call: async () => reply });
    expect(p.name).toBe("groq");
  });

  it("retries a flaky provider until it succeeds", async () => {
    const call = vi
      .fn()
      .mockRejectedValueOnce(new ProviderError(503, "down"))
      .mockResolvedValue(reply);
    const p = withResilience({ name: "x", call }, { retry: { baseDelayMs: 0 } });

    expect(await p.call({ model: "m", prompt: "hi" })).toEqual(reply);
    expect(call).toHaveBeenCalledTimes(2);
  });

  it("times out a call that hangs", async () => {
    const hanging = { name: "x", call: () => new Promise<never>(() => {}) };
    const p = withResilience(hanging, { timeoutMs: 20, retry: { maxAttempts: 1 } });

    const err = await p.call({ model: "m", prompt: "hi" }).catch((e:any) => e);

    expect(err).toBeInstanceOf(ProviderError);
    expect(err.status).toBe(408);
  });

  it("gives every attempt an abort signal", async () => {
    const call = vi.fn(async (_req: ModelRequest) => reply);
    const p = withResilience({ name: "x", call });

    await p.call({ model: "m", prompt: "hi" });

    expect(call.mock.calls[0]![0].signal).toBeInstanceOf(AbortSignal);
  });

  it("propagates caller abort signals without discarding timeout", async () => {
    let seen: AbortSignal | undefined;
    const call = vi.fn(async (req: ModelRequest) => {
      seen = req.signal;
      return reply;
    });
    const controller = new AbortController();
    controller.abort();

    const p = withResilience({ name: "x", call }, { timeoutMs: 1000, retry: { maxAttempts: 1 } });
    await p.call({ model: "m", prompt: "hi", signal: controller.signal });

    expect(seen?.aborted).toBe(true);
  });
});