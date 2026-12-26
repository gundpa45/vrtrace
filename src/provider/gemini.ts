import type { Provider } from "./type.js";
import {
  ProviderError,
  assertSafeModelName,
  truncateErrorBody,
} from "./errors.js";

export function createGeminiProvider(apiKey: string): Provider {
  if (!apiKey?.trim()) {
    throw new Error("Gemini API key is required");
  }

  return {
    name: "gemini",
    async call(request) {
      assertSafeModelName(request.model, { allowSlash: false });

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(request.model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "x-goog-api-key": apiKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: request.prompt }] }],
          }),
          ...(request.signal ? { signal: request.signal } : {}),
        },
      );

      if (!res.ok) {
        throw new ProviderError(
          res.status,
          `Gemini request failed (${res.status}): ${truncateErrorBody(await res.text())}`,
        );
      }

      const data = await res.json();

      return {
        text: data.candidates?.[0]?.content?.parts?.[0]?.text ?? "",
        inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
        outputTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
      };
    },
  };
}