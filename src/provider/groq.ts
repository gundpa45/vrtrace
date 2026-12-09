import type { Provider } from "./type.js";
import {ProviderError} from "./errors.js" 


export function createGroqProvider(apiKey: string): Provider {
  return {
    name: "groq",
    async call(request) {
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
      });

        if (!res.ok) {
        throw new ProviderError(
          res.status,
          `Groq request failed (${res.status}): ${await res.text()}`,
        );
      }
      const data = await res.json();

      return {
        text: data.choices[0].message.content,
        inputTokens: data.usage.prompt_tokens,
        outputTokens: data.usage.completion_tokens,
        signal:request.signal
      };
    },
  };
}