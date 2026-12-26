import { NextResponse } from "next/server";
import { z } from "zod";
import { runSchema, spanSchema } from "vrtrace";
import { authenticateApiKey } from "@/lib/api-keys";
import { TenantConflictError, saveOwnedRunAndSpans } from "@/lib/tenant";

export const dynamic = "force-dynamic";

const maxPayloadBytes = 2 * 1024 * 1024;
const rateWindowMs = 60_000;
const maxPerKeyPerWindow = 120;
const rateBuckets = new Map<string, number[]>();

const ingestSchema = z.object({
  run: runSchema,
  spans: z.array(spanSchema).max(100, "At most 100 spans per request").default([]),
});

function checkKeyRateLimit(keyId: string): boolean {
  const now = Date.now();
  const list = (rateBuckets.get(keyId) ?? []).filter((t) => now - t < rateWindowMs);
  if (list.length >= maxPerKeyPerWindow) return false;
  list.push(now);
  rateBuckets.set(keyId, list);
  return true;
}

export async function POST(req: Request) {
  const contentLength = Number(req.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > maxPayloadBytes) {
    return NextResponse.json({ error: "Payload too large (max 2MB)" }, { status: 413 });
  }

  let authInfo: { keyId: string; ownerId: string } | null;
  try {
    authInfo = await authenticateApiKey(req.headers.get("authorization"));
  } catch {
    return NextResponse.json({ error: "Authentication check failed" }, { status: 500 });
  }

  if (!authInfo) {
    return NextResponse.json({ error: "Invalid or missing API key" }, { status: 401 });
  }

  if (!checkKeyRateLimit(authInfo.keyId)) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return NextResponse.json({ error: "Could not read body" }, { status: 400 });
  }
  if (rawText.length > maxPayloadBytes) {
    return NextResponse.json({ error: "Payload too large (max 2MB)" }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = ingestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid ingest payload", issues: parsed.error.issues.slice(0, 5) },
      { status: 400 },
    );
  }

  const { run, spans } = parsed.data;
  if (run.id.length > 128 || /[\u0000-\u001f\u007f]/.test(run.id)) {
    return NextResponse.json({ error: "Invalid run id" }, { status: 400 });
  }
  if (spans.some((s) => s.runId !== run.id)) {
    return NextResponse.json(
      { error: "Every span.runId must match run.id" },
      { status: 400 },
    );
  }
  if (spans.some((s) => s.id.length > 128 || /[\u0000-\u001f\u007f]/.test(s.id))) {
    return NextResponse.json({ error: "Invalid span id" }, { status: 400 });
  }

  try {
    await saveOwnedRunAndSpans(authInfo.ownerId, run, spans);
    return NextResponse.json(
      { ingested: true, runId: run.id, spansCount: spans.length },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof TenantConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    return NextResponse.json({ error: "Failed to ingest trace" }, { status: 500 });
  }
}
