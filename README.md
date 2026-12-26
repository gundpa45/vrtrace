# VRTrace

**A black box recorder for AI agents.**

VRTrace is a TypeScript library that wraps your LLM calls so you can see what your agent did, keep it running when a provider fails, and know what it cost.

> VR is "we are" in Hindi: we trace it together.

> **v0.3** includes model & tool tracing, Groq/Gemini/Anthropic providers, resilience (retries, jitter/caps, timeouts, AbortSignal composition, fallback), cost roll-ups, budgets & alerts, eval runner & regression diffing, Memory/SQLite/Neon Postgres storage, and the Next.js dashboard.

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
| **Providers** | Ready | Groq, Gemini (live-verified), and Anthropic (Claude) with model-name validation and error-body truncation. |
| **Storage** | Ready | In-memory, SQLite (`vrtrace/sqlite`), and Neon/Postgres (`vrtrace/postgres`), with `listRuns({ limit, project, userId })`. |
| **Budgets & roll-ups** | Ready | `BudgetPolicy` (`warn`/`block` run, daily, and per-user daily limits) and `computeCostRollup()` by day, project, user, provider, and model. |
| **Eval runner** | Ready | `runEval()` + `compareEvals()` with built-in scorers (`exactMatch`, `includesAll`, `regexMatch`, `jsonValid`, `maxCost`, `maxLatency`). |
| **Dashboard** | Ready | ElevenLabs-inspired Next.js UI in `dashboard/` with runs list, trace waterfall, analytics charts, daily budget meter, and CSP/security headers. |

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

## Use Postgres (Neon)

Install the optional `pg` driver, then import from `vrtrace/postgres`:

```bash
npm install pg
```

```ts
import { PostgresStorage } from "vrtrace/postgres";

// Pooled DATABASE_URL for normal app queries
const storage = new PostgresStorage(process.env.DATABASE_URL!);

// Direct/unpooled DATABASE_URL_UNPOOLED for schema migrations
await storage.migrate(process.env.DATABASE_URL_UNPOOLED);
```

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

## Trace tool calls

```ts
const logs = await tracer.traceTool(
  "fetch_logs",
  { service: "billing", window: "6h" },
  async () => queryLogs("billing"),
  { runId: run.id, parentId: planSpanId },
);
```

## Claude (Anthropic), budgets, roll-ups, and evals

```ts
import {
  createAnthropicProvider,
  createTracer,
  computeCostRollup,
  runEval,
  compareEvals,
  exactMatch,
} from "vrtrace";

const claude = createAnthropicProvider(process.env.ANTHROPIC_API_KEY!, {
  maxTokens: 1024,
});

const tracer = createTracer(storage, {
  pricing: {
    "anthropic/claude-sonnet-4-5": { inputPerMillionUSD: 3, outputPerMillionUSD: 15 },
  },
  budget: {
    maxRunCostUSD: 0.05,
    maxDailyCostUSD: 2.0,
    mode: "block",
    onAlert: (alert) => console.warn(alert.message),
  },
});

const run = await tracer.startRun({ project: "clipforge", userId: "usr_alice" });
await tracer.traceModel(claude, { model: "claude-sonnet-4-5", prompt: "Hi" }, { runId: run.id });
await tracer.endRun(run.id);

const rollup = computeCostRollup(
  await storage.listRuns(),
  await storage.getSpans(run.id),
);

const baseline = await runEval({
  storage,
  provider: claude,
  model: "claude-sonnet-4-5",
  cases: [{ id: "greeting", prompt: "Reply OK", expected: "OK" }],
  scorers: [exactMatch()],
});
```

## Dashboard security env flags

- `DAILY_BUDGET_USD` — optional daily UTC spend limit displayed on `/analytics`.
- `VRTRACE_DISABLE_SEED=true` — disables `POST /api/seed` in public/production deployments.

## Known limitations

- The Anthropic provider is unit-tested against mocked responses (live API verification pending).
- A model missing from the pricing table is recorded with cost 0.
- ESM only. No CommonJS build.

## Project structure

```
src/
  index.ts        public entry point
  tracer/         schemas, model/tool tracing, fallback
  provider/       Groq, Gemini, Anthropic, and safety guards
  resilience/     retries (with cap/jitter), timeouts, AbortSignal.any wrapper
  cost/           pricing table, budgets/alerts, and cost roll-ups
  eval/           eval runner, scorers, and regression comparison
  storage/        adapter interface, in-memory, SQLite, and Postgres
dashboard/        Next.js dashboard (runs, waterfall, cost analytics)
demo-app/         Live AI assistant app ("Pulse AI") wired with VRTrace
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
- [x] In-memory, SQLite, and Neon Postgres storage (`listRuns({ limit, project })`)
- [x] Groq, Gemini (live-verified), and Anthropic providers
- [x] Retries, timeouts, and provider fallback
- [x] Cost tracking, roll-ups, and budgets/alerts
- [x] Tool span tracing (`traceTool()`)
- [x] Eval runner and regression comparison
- [x] Published to npm (`v0.1`, `v0.2`)
- [x] Dashboard with trace waterfall and cost analytics
- [ ] Live-verify Anthropic provider
- [ ] Used in a real project (ClipForge or Velo)

## Contributing

Issues and pull requests are welcome.

## License

MIT — see [LICENSE](./LICENSE).
