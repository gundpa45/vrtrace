import { NextResponse } from "next/server";
import { BudgetExceededError, ProviderError, type FallbackTarget } from "vrtrace";
import {
  DEMO_PROJECT,
  GEMINI_MODEL,
  GROQ_MODEL,
  getDemoTracer,
  getProviders,
  getStorage,
  getUserUsageToday,
  isValidUserId,
} from "@/lib/vrtrace";

export const dynamic = "force-dynamic";

const rateWindowMs = 60_000;
const maxPerUserPerWindow = 20;
const rateBuckets = new Map<string, number[]>();

function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const list = (rateBuckets.get(userId) ?? []).filter((t) => now - t < rateWindowMs);
  if (list.length >= maxPerUserPerWindow) return false;
  list.push(now);
  rateBuckets.set(userId, list);
  return true;
}

type ChatBody = {
  userId?: unknown;
  prompt?: unknown;
  mode?: unknown;
  includeTool?: unknown;
  simulateGroqOutage?: unknown;
};

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-origin request rejected" }, { status: 403 });
  }

  let body: ChatBody;
  try {
    body = (await req.json()) as ChatBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const userId = typeof body.userId === "string" ? body.userId.trim() : "";
  if (!isValidUserId(userId)) {
    return NextResponse.json(
      { error: "userId must be 1-64 chars (letters, digits, '.', '_', '-')" },
      { status: 400 },
    );
  }

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt || prompt.length > 4000) {
    return NextResponse.json(
      { error: "prompt must be between 1 and 4000 characters" },
      { status: 400 },
    );
  }

  const mode = body.mode === "groq" || body.mode === "gemini" ? body.mode : "fallback";
  const includeTool = body.includeTool === true;
  const simulateGroqOutage = body.simulateGroqOutage === true;

  if (!checkRateLimit(userId)) {
    return NextResponse.json({ error: "Rate limit exceeded; wait a minute" }, { status: 429 });
  }

  const { groq, gemini } = getProviders();
  const tracer = getDemoTracer();
  const storage = getStorage();
  const run = await tracer.startRun({ project: DEMO_PROJECT, userId });

  try {
    let contextNote = "";
    let parentSpanId: string | undefined;

    if (includeTool) {
      const ctx = await tracer.traceTool(
        "get_runtime_context",
        { userId, mode },
        () => ({
          utcTimestamp: new Date().toISOString(),
          user: userId,
          project: DEMO_PROJECT,
        }),
        { runId: run.id },
      );
      contextNote = `\n\n[Context tool output: ${JSON.stringify(ctx)}]`;
      const spans = await storage.getSpans(run.id);
      parentSpanId = spans[0]?.id;
    }

    const fullPrompt = `${prompt}${contextNote}`;
    const spanCtx = {
      runId: run.id,
      ...(parentSpanId ? { parentId: parentSpanId } : {}),
    };

    const groqTarget: FallbackTarget | null = simulateGroqOutage
      ? {
          provider: {
            name: "groq",
            async call() {
              throw new ProviderError(503, "Simulated Groq outage for fallback testing");
            },
          },
          model: GROQ_MODEL,
        }
      : groq
        ? { provider: groq, model: GROQ_MODEL }
        : null;

    let response;
    if (mode === "groq") {
      if (!groqTarget) {
        return NextResponse.json({ error: "GROQ_API_KEY is not configured" }, { status: 503 });
      }
      response = await tracer.traceModel(
        groqTarget.provider,
        { model: groqTarget.model, prompt: fullPrompt },
        spanCtx,
      );
    } else if (mode === "gemini") {
      if (!gemini) {
        return NextResponse.json({ error: "GEMINI_API_KEY is not configured" }, { status: 503 });
      }
      response = await tracer.traceModel(
        gemini,
        { model: GEMINI_MODEL, prompt: fullPrompt },
        spanCtx,
      );
    } else {
      const targets: FallbackTarget[] = [];
      if (groqTarget) targets.push(groqTarget);
      if (gemini) targets.push({ provider: gemini, model: GEMINI_MODEL });
      if (targets.length === 0) {
        return NextResponse.json(
          { error: "Neither GROQ_API_KEY nor GEMINI_API_KEY is configured" },
          { status: 503 },
        );
      }
      response = await tracer.traceWithFallback(targets, fullPrompt, spanCtx);
    }

    await tracer.endRun(run.id);
    const endedRun = await storage.getRun(run.id);
    const spans = await storage.getSpans(run.id);
    const usage = await getUserUsageToday(userId);

    return NextResponse.json({
      answer: response.text,
      run: endedRun,
      spansCount: spans.length,
      attempts: spans.map((s) => ({
        kind: s.kind,
        provider: s.provider,
        model: s.model,
        status: s.status,
        latencyMs: Math.max(0, s.endAt - s.startAt),
        costUSD: s.costUSD,
        error: s.error,
      })),
      usage,
      dashboardUrl: `http://localhost:3001/runs/${run.id}`,
    });
  } catch (err) {
    await tracer.endRun(run.id).catch(() => {});
    if (err instanceof BudgetExceededError) {
      const usage = await getUserUsageToday(userId).catch(() => null);
      return NextResponse.json(
        {
          error: err.message,
          budgetExceeded: true,
          runId: run.id,
          usage,
          dashboardUrl: `http://localhost:3001/runs/${run.id}`,
        },
        { status: 429 },
      );
    }
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "LLM request failed",
        runId: run.id,
        dashboardUrl: `http://localhost:3001/runs/${run.id}`,
      },
      { status: 502 },
    );
  }
}
