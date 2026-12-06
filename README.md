# VRTrace

**A black box recorder for AI agents.**

VRTrace is a TypeScript library that wraps your LLM calls (Claude, Gemini, Groq) so you can see what your agent did, keep it running when a provider fails, track what it costs, and tell whether a change made it better or worse.

> VR is "we are" in Hindi: we trace it together.

> **Status: early development.** The span schema is the first piece in place. Nothing is published to npm yet, and the API below is planned and may change.

## Why

AI agents fail in ways that are hard to see: a call times out, an answer comes back broken, costs spike, or a prompt tweak quietly makes results worse. Most developers have no record of what happened. VRTrace is that record, plus the safety net around it.

## What it will do

| Module | Job |
| --- | --- |
| **Tracer** | Records every model or tool call as a span (input, output, latency, tokens, cost). Spans nest, so a full agent run becomes a tree. |
| **Resilience** | Retries with backoff, timeouts, and fallback to another provider. |
| **Cost tracker** | Rolls spans up per run, per day, or per project, with budgets and alerts. |
| **Eval runner** | Runs test cases against your agent and compares versions to catch regressions. |

Everything talks to storage through an adapter. SQLite is the default, and other databases can be added later without touching the core.

## Planned usage

Subject to change while the API settles.

```ts
import { trace } from "vrtrace";

const result = await trace.model(
  { provider: "groq", model: "llama-3.3-70b-versatile" },
  () => callYourModel(prompt),
);
```

## Project structure

```
src/
  index.ts        public entry point
  tracer/         Zod schemas and span recording
  providers/      Claude, Gemini, Groq
  resilience/     retries, timeouts, fallback
  cost/           pricing, roll-ups, budgets
  evals/          test cases, scorers, comparison
  storage/        adapter interface and SQLite
```

A small Next.js dashboard for viewing runs, costs, and eval results will live in its own folder, outside the published package.

## Tech stack

TypeScript on Node, Zod for schemas, Vitest for tests, tsup for bundling, SQLite behind a storage adapter.

## Development

```bash
git clone <your-repo-url>
cd vrtrace
npm install
npm test
```

## Roadmap

- [x] Project setup (strict TypeScript, Vitest, tsup)
- [x] Span schema
- [ ] Run schema
- [ ] Storage adapter and SQLite implementation
- [ ] Provider interface and first provider (Groq)
- [ ] Tracer: wrap a real model call and record it
- [ ] Retries, timeouts, and provider fallback
- [ ] Cost tracker with budgets
- [ ] npm release v0.1
- [ ] Eval runner and regression comparison
- [ ] Dashboard
- [ ] Used in a real project (ClipForge or Velo)

## Contributing

Issues and pull requests are welcome once v0.1 is out. Until then, feel free to open an issue with ideas.

## License

MIT. Add a `LICENSE` file to match.