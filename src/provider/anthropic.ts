import type { Provider } from "./type.js";
import {
  ProviderError,
  assertSafeModelName,
  truncateErrorBody,
} from "./errors.js";

export interface AnthropicOptions {
  maxTokens?: number;
}

type AnthropicBlock = {
  type?: unknown;
  text?: unknown;
};

export function createAnthropicProvider(
  apiKey: string,
  options: AnthropicOptions = {},
): Provider {
  if (!apiKey?.trim()) {
    throw new Error("Anthropic API key is required");
  }
  const maxTokens = options.maxTokens ?? 1024;
  if (!Number.isInteger(maxTokens) || maxTokens <= 0) {
    throw new Error("maxTokens must be a positive integer");
  }

  return {
    name: "anthropic",
    async call(request) {
      assertSafeModelName(request.model, { allowSlash: true });

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: request.model,
          max_tokens: maxTokens,
          messages: [{ role: "user", content: request.prompt }],
        }),
        ...(request.signal ? { signal: request.signal } : {}),
      });

      if (!res.ok) {
        throw new ProviderError(
          res.status,
          `Anthropic request failed (${res.status}): ${truncateErrorBody(await res.text())}`,
        );
      }

      const data = await res.json();
      const blocks: AnthropicBlock[] = Array.isArray(data.content) ? data.content : [];
      const text = blocks
        .filter((b): b is { type: "text"; text: string } => b?.type === "text" && typeof b.text === "string")
        .map((b) => b.text)
        .join("");

      return {
        text,
        inputTokens: data.usage?.input_tokens ?? 0,
        outputTokens: data.usage?.output_tokens ?? 0,
      };
    },
  };
}
