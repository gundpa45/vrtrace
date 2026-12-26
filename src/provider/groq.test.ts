import { describe, it, expect, vi, afterEach } from "vitest";
import { createGroqProvider } from "./groq.js";
import { ProviderError } from "./errors.js";

afterEach(() => {
  vi.unstubAllGlobals(); // so the fake fetch doesn't leak into other tests
});

describe("createGroqProvider", () => {
  it("throws a ProviderError carrying the status when the request fails", async () => {
    vi.stubGlobal("fetch", async () => ({
      ok: false,
      status: 401,
      text: async () => "bad key",
    }));

    const groq = createGroqProvider("x");
    const err = await groq.call({ model: "m", prompt: "hi" }).catch((e) => e);

    expect(err).toBeInstanceOf(ProviderError);
    expect(err.status).toBe(401);
  });

  it("returns text and token counts on success", async () => {
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        choices: [{ message: { content: "hello" } }],
        usage: { prompt_tokens: 3, completion_tokens: 2 },
      }),
    }));

    const groq = createGroqProvider("x");
    const result = await groq.call({ model: "m", prompt: "hi" });

    expect(result).toEqual({ text: "hello", inputTokens: 3, outputTokens: 2 });
  });

  it("defaults missing content and usage fields instead of throwing", async () => {
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      status: 200,
      json: async () => ({}),
    }));

    const groq = createGroqProvider("x");
    expect(await groq.call({ model: "m", prompt: "hi" })).toEqual({
      text: "",
      inputTokens: 0,
      outputTokens: 0,
    });
  });
});