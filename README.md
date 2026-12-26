# VRTrace

**A black box recorder for AI agents.**

VRTrace is a TypeScript library that wraps your LLM calls so you can see what your agent did, keep it running when a provider fails, and know what it cost.

> VR is "we are" in Hindi: we trace it together.

> **v0.1 is an early release.** The tracer, resilience layer, cost tracking, and storage work and are tested. The eval runner and the dashboard are planned for later versions.

## Install

```bash
npm install vrtrace
```

Requires Node 22.13 or newer. ESM only.

## What it does

| Module | Status | Job |
| --- | --- | --- |
| **Tracer** | Ready | Records every model call as a span (input, output, latency, tokens, cost). Spans nest under a run. |
| **Resilience** | Ready | Retries with backoff, per-attempt timeouts, and fallback to another provider. |
| **Cost tracker** | Ready | Computes the cost of each span from a pricing table you supply, and totals it per run. |
| **Storage** | Ready | In-memory by default, SQLite for data that survives a restart. |
| **Eval runner** | Planned | Run test cases against your agent and compare versions to catch regressions. |
| **Dashboard** | Planned | A small web app to browse runs, costs, and results. |

## Quick start

```ts
import {
  createTracer,
  createGroqProvider,
  withResilience,
  MemoryStorage,
} from "vrtrace";

const storage = new MemoryStorage();

const tracer = createTracer(storage, {
  // Prices are per 1M tokens. VRTrace ships no built-in prices, because they change.
  // Copy yours from the provider's pricing page. Models missing here cost 0.
  pricing: {
    "groq/openai/gpt-oss-120b": {
      inputPerMillionUSD: 0.33,
      outputPerMillionUSD: 0.71,
    },
  },
});

// Wrap any provider with retries and a timeout
const groq = withResilience(createGroqProvider(process.env.GROQ_API_KEY!), {
  timeoutMs: 15_000,
  retry: { maxAttempts: 3 },
});

const run = await tracer.startRun();

const response = await tracer.traceModel(
  groq,
  { model: "openai/gpt-oss-120b", prompt: "Say hello in one sentence." },
  { runId: run.id },
);

await tracer.endRun(run.id);

console.log(response.text);
console.log(await storage.getRun(run.id)); // status, total cost
console.log(await storage.getSpans(run.id)); // every recorded call
```

The pricing key is the provider name, a slash, and the model name exactly as you pass it to the call.

## Keep your data between runs

```ts
import { SqliteStorage } from "vrtrace/sqlite";

const storage = new SqliteStorage("./vrtrace.db");
```

This uses the SQLite module built into Node. It is still marked experimental in some Node versions, so you may see a warning when it loads. Add `*.db` to your `.gitignore`.

## Fall back to another provider

```ts
import { createGeminiProvider } from "vrtrace";

const gemini = createGeminiProvider(process.env.GEMINI_API_KEY!);

await tracer.traceWithFallback(
  [
    { provider: groq, model: "openai/gpt-oss-120b" },
    { provider: gemini, model: "gemini-3.5-flash" },
  ],
  "Say hello in one sentence.",
  { runId: run.id },
);
```

Every attempt is recorded as its own span, so a failed call shows up as an error span followed by the success from the next provider. If every provider fails, the last error is thrown.

## Custom providers

A provider is any object with a `name` and a `call` method:

```ts
import type { Provider } from "vrtrace";

const myProvider: Provider = {
  name: "my-provider",
  async call(request) {
    // request.model, request.prompt, request.signal
    return { text: "...", inputTokens: 0, outputTokens: 0 };
  },
};
```

Throw `ProviderError(status, message)` for HTTP-style failures, so the retry logic can tell a rate limit (retry) from a bad key (don't).

## Known limitations

- The Gemini provider is tested against mocked responses. Live verification is still pending.
- A model missing from the pricing table is recorded with cost 0.
- No budgets or alerts yet.
- ESM only. No CommonJS build.

## Project structure

```
src/
  index.ts        public entry point
  tracer/         schemas and span recording
  provider/       Groq and Gemini, plus the provider interface
  resilience/     retries, timeouts, fallback wrapper
  cost/           pricing table and cost calculation
  storage/        adapter interface, in-memory, and SQLite
```

## Development

```bash
git clone https://github.com/gundpa45/vrtrace.git
cd vrtrace
npm install
npm test
npm run typecheck
npm run build
```

## Roadmap

- [x] Schemas, tracer, and storage adapter
- [x] In-memory and SQLite storage
- [x] Groq and Gemini providers
- [x] Retries, timeouts, and provider fallback
- [x] Cost tracking
- [ ] Published to npm (v0.1)
- [ ] Verify the Gemini provider against the live API
- [ ] Eval runner and regression comparison
- [ ] Dashboard
- [ ] Budgets and alerts
- [ ] Used in a real project (ClipForge or Velo)

## Contributing

Issues and pull requests are welcome.

## License

MIT — see [LICENSE](./LICENSE).
