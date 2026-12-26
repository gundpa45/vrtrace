import type { Provider } from "./type.js";
import {
  ProviderError,
  assertSafeModelName,
  truncateErrorBody,
} from "./errors.js";

export function createGroqProvider(apiKey: string): Provider {
  if (!apiKey?.trim()) {
    throw new Error("Groq API key is required");
  }

  return {
    name: "groq",
    async call(request) {
      assertSafeModelName(request.model, { allowSlash: true });

      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: request.model,
          messages: [{ role: "user", content: request.prompt }],
        }),
        ...(request.signal ? { signal: request.signal } : {}),
      });

      if (!res.ok) {
        throw new ProviderError(
          res.status,
          `Groq request failed (${res.status}): ${truncateErrorBody(await res.text())}`,
        );
      }
      const data = await res.json();

      return {
        text: data.choices?.[0]?.message?.content ?? "",
        inputTokens: data.usage?.prompt_tokens ?? 0,
        outputTokens: data.usage?.completion_tokens ?? 0,
      };
    },
  };
}