import { describe, it, expect, vi, afterEach } from "vitest";
import { createGeminiProvider } from "./gemini.js";
import { ProviderError } from "./errors.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createGeminiProvider", () => {
  it("calls generateContent and maps text and token counts", async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "hello" }] } }],
        usageMetadata: { promptTokenCount: 3, candidatesTokenCount: 2 },
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);

    const gemini = createGeminiProvider("secret");
    const result = await gemini.call({ model: "some-model", prompt: "hi" });

    expect(result).toEqual({ text: "hello", inputTokens: 3, outputTokens: 2 });

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toContain("/models/some-model:generateContent");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("secret");
  });

  it("throws a ProviderError carrying the status when the request fails", async () => {
    vi.stubGlobal("fetch", async () => ({
      ok: false,
      status: 429,
      text: async () => "rate limited",
    }));

    const gemini = createGeminiProvider("x");
    const err = await gemini.call({ model: "m", prompt: "hi" }).catch((e) => e);

    expect(err).toBeInstanceOf(ProviderError);
    expect(err.status).toBe(429);
  });
});