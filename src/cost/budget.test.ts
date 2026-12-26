import { describe, it, expect, vi } from "vitest";
import { MemoryStorage } from "../storage/memory.js";
import { createTracer } from "../tracer/tracer.js";
import { BudgetExceededError, validateBudgetPolicy } from "./budget.js";

describe("budget policy", () => {
  it("rejects negative or non-finite limits", () => {
    expect(() => validateBudgetPolicy({ maxRunCostUSD: -1 })).toThrow();
    expect(() => validateBudgetPolicy({ maxDailyCostUSD: Number.NaN })).toThrow();
  });

  it("alerts in warn mode without stopping execution", async () => {
    const onAlert = vi.fn();
    const storage = new MemoryStorage();
    const tracer = createTracer(storage, {
      pricing: { "fake/m": { inputPerMillionUSD: 1000, outputPerMillionUSD: 0 } },
      budget: { maxRunCostUSD: 0.005, mode: "warn", onAlert },
    });

    const provider = {
      name: "fake",
      call: async () => ({ text: "hi", inputTokens: 10, outputTokens: 0 }),
    };
    const run = await tracer.startRun();
    const res = await tracer.traceModel(provider, { model: "m", prompt: "hi" }, { runId: run.id });

    expect(res.text).toBe("hi");
    expect(onAlert).toHaveBeenCalledTimes(1);
    expect(onAlert.mock.calls[0]?.[0]).toMatchObject({ scope: "run", mode: "warn" });
  });

  it("blocks before calling provider once run limit is reached", async () => {
    const onAlert = vi.fn();
    const call = vi.fn(async () => ({ text: "hi", inputTokens: 10, outputTokens: 0 }));
    const storage = new MemoryStorage();
    const tracer = createTracer(storage, {
      pricing: { "fake/m": { inputPerMillionUSD: 1000, outputPerMillionUSD: 0 } },
      budget: { maxRunCostUSD: 0.01, mode: "block", onAlert },
    });

    const run = await tracer.startRun();
    await tracer.traceModel({ name: "fake", call }, { model: "m", prompt: "1" }, { runId: run.id });
    expect(call).toHaveBeenCalledTimes(1);

    await expect(
      tracer.traceModel({ name: "fake", call }, { model: "m", prompt: "2" }, { runId: run.id }),
    ).rejects.toBeInstanceOf(BudgetExceededError);
    expect(call).toHaveBeenCalledTimes(1);
  });

  it("does not fall back to another provider on BudgetExceededError", async () => {
    const fallbackCall = vi.fn(async () => ({ text: "fallback", inputTokens: 1, outputTokens: 1 }));
    const storage = new MemoryStorage();
    const tracer = createTracer(storage, {
      budget: { maxRunCostUSD: 0, mode: "block" },
    });

    const run = await tracer.startRun();
    await expect(
      tracer.traceWithFallback(
        [
          { provider: { name: "a", call: fallbackCall }, model: "m" },
          { provider: { name: "b", call: fallbackCall }, model: "m" },
        ],
        "hi",
        { runId: run.id },
      ),
    ).rejects.toBeInstanceOf(BudgetExceededError);
    expect(fallbackCall).not.toHaveBeenCalled();
  });

  it("enforces maxDailyCostUSD across runs on the same UTC day", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage, {
      pricing: { "fake/m": { inputPerMillionUSD: 1000, outputPerMillionUSD: 0 } },
      budget: { maxDailyCostUSD: 0.01, mode: "block" },
    });
    const provider = {
      name: "fake",
      call: async () => ({ text: "hi", inputTokens: 10, outputTokens: 0 }),
    };

    const run1 = await tracer.startRun();
    await tracer.traceModel(provider, { model: "m", prompt: "1" }, { runId: run1.id });
    await tracer.endRun(run1.id);

    const run2 = await tracer.startRun();
    await expect(
      tracer.traceModel(provider, { model: "m", prompt: "2" }, { runId: run2.id }),
    ).rejects.toBeInstanceOf(BudgetExceededError);
  });

  it("enforces maxUserDailyCostUSD independently per userId", async () => {
    const storage = new MemoryStorage();
    const tracer = createTracer(storage, {
      pricing: { "fake/m": { inputPerMillionUSD: 1000, outputPerMillionUSD: 0 } },
      budget: { maxUserDailyCostUSD: 0.01, mode: "block" },
    });
    const provider = {
      name: "fake",
      call: async () => ({ text: "hi", inputTokens: 10, outputTokens: 0 }),
    };

    const alice1 = await tracer.startRun({ userId: "usr_alice" });
    await tracer.traceModel(provider, { model: "m", prompt: "1" }, { runId: alice1.id });
    await tracer.endRun(alice1.id);

    // Bob is unaffected by Alice's spend.
    const bob1 = await tracer.startRun({ userId: "usr_bob" });
    await expect(
      tracer.traceModel(provider, { model: "m", prompt: "1" }, { runId: bob1.id }),
    ).resolves.toMatchObject({ text: "hi" });
    await tracer.endRun(bob1.id);

    // Alice's next run is blocked.
    const alice2 = await tracer.startRun({ userId: "usr_alice" });
    await expect(
      tracer.traceModel(provider, { model: "m", prompt: "2" }, { runId: alice2.id }),
    ).rejects.toBeInstanceOf(BudgetExceededError);
  });
});
