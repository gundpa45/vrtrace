import { describe, it, expect, vi, afterEach } from "vitest";
import { createAnthropicProvider } from "./anthropic.js";
import { ProviderError } from "./errors.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createAnthropicProvider", () => {
  it("validates apiKey and maxTokens", () => {
    expect(() => createAnthropicProvider("  ")).toThrow("Anthropic API key is required");
    expect(() => createAnthropicProvider("k", { maxTokens: 0 })).toThrow("maxTokens must be a positive integer");
  });

  it("calls Anthropic messages API and concatenates text blocks", async () => {
    const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => ({
      ok: true,
      status: 200,
      json: async () => ({
        content: [
          { type: "thinking", text: "hidden" },
          { type: "text", text: "Hello " },
          { type: "text", text: "Claude!" },
        ],
        usage: { input_tokens: 12, output_tokens: 5 },
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);

    const claude = createAnthropicProvider("secret", { maxTokens: 256 });
    const res = await claude.call({ model: "claude-sonnet-4-5", prompt: "Hi" });

    expect(res).toEqual({ text: "Hello Claude!", inputTokens: 12, outputTokens: 5 });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    const headers = init.headers as Record<string, string>;
    expect(headers["x-api-key"]).toBe("secret");
    expect(headers["anthropic-version"]).toBe("2023-06-01");
    expect(JSON.parse(init.body as string).max_tokens).toBe(256);
  });

  it("throws truncated ProviderError on failure", async () => {
    vi.stubGlobal("fetch", async () => ({
      ok: false,
      status: 429,
      text: async () => "x".repeat(800),
    }));

    const claude = createAnthropicProvider("secret");
    const err = await claude.call({ model: "claude-sonnet-4-5", prompt: "Hi" }).catch((e) => e);

    expect(err).toBeInstanceOf(ProviderError);
    expect(err.status).toBe(429);
    expect(err.message).toContain("[truncated]");
    expect(err.message.length).toBeLessThan(600);
  });

  it("defaults missing content and usage fields safely", async () => {
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      status: 200,
      json: async () => ({}),
    }));

    const claude = createAnthropicProvider("secret");
    expect(await claude.call({ model: "claude-sonnet-4-5", prompt: "Hi" })).toEqual({
      text: "",
      inputTokens: 0,
      outputTokens: 0,
    });
  });

  it("rejects unsafe model names", async () => {
    const claude = createAnthropicProvider("secret");
    await expect(claude.call({ model: "../bad?x=1", prompt: "hi" })).rejects.toThrow(
      "Invalid model name",
    );
  });
});
