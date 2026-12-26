import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";
import { saveOwnedRunAndSpans } from "@/lib/tenant";

export const dynamic = "force-dynamic";

const seedWindowMs = 60_000;
const maxSeedsPerWindow = 10;
const seedBuckets = new Map<string, number[]>();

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

export async function POST(req: Request) {
  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (process.env.VRTRACE_DISABLE_SEED === "true") {
    return NextResponse.json({ error: "Demo seeding is disabled" }, { status: 403 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-origin request rejected" }, { status: 403 });
  }

  const now = Date.now();
  const ownerId = session.user.id;
  const timestamps = (seedBuckets.get(ownerId) ?? []).filter((t) => now - t < seedWindowMs);
  if (timestamps.length >= maxSeedsPerWindow) {
    return NextResponse.json({ error: "Too many seed requests; wait a moment" }, { status: 429 });
  }
  timestamps.push(now);
  seedBuckets.set(ownerId, timestamps);

  try {
    // Demo run 1 (clipforge): nested multi-step agent run (model -> tool -> final model)
    const successRunId = crypto.randomUUID();
    const planSpanId = crypto.randomUUID();
    const successTotal =
      (312 * 0.33 + 48 * 0.71) / 1_000_000 + (520 * 0.33 + 64 * 0.71) / 1_000_000;

    await saveOwnedRunAndSpans(
      ownerId,
      {
        id: successRunId,
        project: "clipforge",
        userId: "usr_alice",
        startAt: now - 4200,
        endAt: now - 2910,
        status: "success",
        totalCostUSD: successTotal,
      },
      [
        {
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
        },
        {
          id: crypto.randomUUID(),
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
        },
        {
          id: crypto.randomUUID(),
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
        },
      ],
    );

    // Demo run 2 (velo): recovered fallback (Groq 429 error -> Gemini success)
    const fallbackRunId = crypto.randomUUID();
    const geminiCost = (280 * 0.1 + 92 * 0.4) / 1_000_000;

    await saveOwnedRunAndSpans(
      ownerId,
      {
        id: fallbackRunId,
        project: "velo",
        userId: "usr_bob",
        startAt: now - 2400,
        endAt: now - 1100,
        status: "success",
        totalCostUSD: geminiCost,
      },
      [
        {
          id: crypto.randomUUID(),
          runId: fallbackRunId,
          kind: "model",
          provider: "groq",
          model: "openai/gpt-oss-120b",
          input: "Generate release notes for vrtrace v0.3.0.",
          output: undefined,
          startAt: now - 2400,
          endAt: now - 1980,
          inputToken: 0,
          outputToken: 0,
          costUSD: 0,
          status: "error",
          error: "Groq request failed (429): rate limit exceeded for organization",
        },
        {
          id: crypto.randomUUID(),
          runId: fallbackRunId,
          kind: "model",
          provider: "gemini",
          model: "gemini-3.5-flash",
          input: "Generate release notes for vrtrace v0.3.0.",
          output: "Added multi-tenant workspace isolation, API keys, ingest endpoint, and Neon Auth.",
          startAt: now - 1940,
          endAt: now - 1100,
          inputToken: 280,
          outputToken: 92,
          costUSD: geminiCost,
          status: "success",
        },
      ],
    );

    // Demo run 3 (clipforge): Claude analysis run (previous day for multi-day chart)
    const claudeRunId = crypto.randomUUID();
    const yesterday = now - 86_400_000;
    const claudeCost = (950 * 3 + 310 * 15) / 1_000_000;

    await saveOwnedRunAndSpans(
      ownerId,
      {
        id: claudeRunId,
        project: "clipforge",
        userId: "usr_alice",
        startAt: yesterday - 900,
        endAt: yesterday,
        status: "success",
        totalCostUSD: claudeCost,
      },
      [
        {
          id: crypto.randomUUID(),
          runId: claudeRunId,
          kind: "model",
          provider: "anthropic",
          model: "claude-sonnet-4-5",
          input: "Review prompt regression results and flag risky changes.",
          output: "Case `math` regressed from 1.0 to 0.0 after prompt shortening; keep the step-by-step instruction.",
          startAt: yesterday - 900,
          endAt: yesterday,
          inputToken: 950,
          outputToken: 310,
          costUSD: claudeCost,
          status: "success",
        },
      ],
    );

    return NextResponse.json(
      { created: [successRunId, fallbackRunId, claudeRunId] },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "Failed to seed demo runs" }, { status: 500 });
  }
}
