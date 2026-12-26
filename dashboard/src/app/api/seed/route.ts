import { NextResponse } from "next/server";
import { getStorage } from "@/lib/vrtrace";

export const dynamic = "force-dynamic";

export async function POST() {
  const storage = getStorage();
  const now = Date.now();

  // Demo run 1: clean multi-step agent run (model -> tool -> final model synthesis)
  const successRunId = crypto.randomUUID();
  const planSpanId = crypto.randomUUID();
  const toolSpanId = crypto.randomUUID();
  const finalSpanId = crypto.randomUUID();

  await storage.saveSpan({
    id: planSpanId,
    runId: successRunId,
    kind: "model",
    provider: "groq",
    model: "openai/gpt-oss-120b",
    input: "Summarize today's deployment failures and check error logs.",
    output: "Calling fetch_logs({ service: 'billing', window: '6h' }).",
    startAt: now - 4200,
    endAt: now - 3840,
    inputToken: 312,
    outputToken: 48,
    costUSD: (312 * 0.33 + 48 * 0.71) / 1_000_000,
    status: "success",
  });

  await storage.saveSpan({
    id: toolSpanId,
    runId: successRunId,
    parentId: planSpanId,
    kind: "tool",
    provider: "local",
    model: "fetch_logs",
    input: { service: "billing", window: "6h", severity: "error" },
    output: { count: 2, topError: "Upstream timeout after 15000ms" },
    startAt: now - 3810,
    endAt: now - 3520,
    inputToken: 0,
    outputToken: 0,
    costUSD: 0,
    status: "success",
  });

  await storage.saveSpan({
    id: finalSpanId,
    runId: successRunId,
    parentId: planSpanId,
    kind: "model",
    provider: "groq",
    model: "openai/gpt-oss-120b",
    input: { prompt: "Write a 2-line incident summary", logs: 2 },
    output: "Billing logged 2 upstream timeout errors in the last 6 hours. Increase retry backoff or add a fallback provider.",
    startAt: now - 3490,
    endAt: now - 2910,
    inputToken: 520,
    outputToken: 64,
    costUSD: (520 * 0.33 + 64 * 0.71) / 1_000_000,
    status: "success",
  });

  const successTotal =
    (312 * 0.33 + 48 * 0.71) / 1_000_000 + (520 * 0.33 + 64 * 0.71) / 1_000_000;

  await storage.saveRun({
    id: successRunId,
    startAt: now - 4200,
    endAt: now - 2910,
    status: "success",
    totalCostUSD: successTotal,
  });

  // Demo run 2: fallback recovery (Groq 429 error -> Gemini success)
  const fallbackRunId = crypto.randomUUID();
  const groqCost = 0;
  const geminiCost = (280 * 0.1 + 92 * 0.4) / 1_000_000;

  await storage.saveSpan({
    id: crypto.randomUUID(),
    runId: fallbackRunId,
    kind: "model",
    provider: "groq",
    model: "openai/gpt-oss-120b",
    input: "Generate release notes for vrtrace v0.2.0.",
    output: undefined,
    startAt: now - 1600,
    endAt: now - 1180,
    inputToken: 0,
    outputToken: 0,
    costUSD: groqCost,
    status: "error",
    error: "Groq request failed (429): rate limit exceeded for organization",
  });

  await storage.saveSpan({
    id: crypto.randomUUID(),
    runId: fallbackRunId,
    kind: "model",
    provider: "gemini",
    model: "gemini-2.5-flash",
    input: "Generate release notes for vrtrace v0.2.0.",
    output: "Added Neon Postgres storage (`vrtrace/postgres`), `listRuns()` pagination, and a Next.js trace inspector dashboard.",
    startAt: now - 1150,
    endAt: now - 320,
    inputToken: 280,
    outputToken: 92,
    costUSD: geminiCost,
    status: "success",
  });

  await storage.saveRun({
    id: fallbackRunId,
    startAt: now - 1600,
    endAt: now - 320,
    status: "error",
    totalCostUSD: groqCost + geminiCost,
  });

  return NextResponse.json({ created: [successRunId, fallbackRunId] }, { status: 201 });
}
