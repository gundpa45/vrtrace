import {
  computeCostRollup,
  runSchema,
  spanSchema,
  type CostRollup,
  type Run,
  type Span,
} from "vrtrace";
import { getPool } from "./db";

type RunRow = {
  id: string;
  project: string | null;
  user_id: string | null;
  start_at: string | number;
  end_at: string | number | null;
  status: string;
  total_cost_usd: number;
};

type SpanRow = {
  id: string;
  run_id: string;
  parent_id: string | null;
  kind: string;
  provider: string;
  model: string;
  input: unknown;
  output: unknown;
  start_at: string | number;
  end_at: string | number;
  input_token: string | number;
  output_token: string | number;
  cost_usd: number;
  status: string;
  error: string | null;
};

export class TenantConflictError extends Error {
  constructor(message = "Resource ID belongs to another workspace") {
    super(message);
    this.name = "TenantConflictError";
  }
}

const toJson = (value: unknown): string | null =>
  value === undefined ? null : JSON.stringify(value);

const parseRunRow = (row: RunRow): Run =>
  runSchema.parse({
    id: row.id,
    project: row.project ?? undefined,
    userId: row.user_id ?? undefined,
    startAt: Number(row.start_at),
    endAt: row.end_at === null ? undefined : Number(row.end_at),
    status: row.status,
    totalCostUSD: row.total_cost_usd,
  });

const parseSpanRow = (row: SpanRow): Span =>
  spanSchema.parse({
    id: row.id,
    runId: row.run_id,
    parentId: row.parent_id ?? undefined,
    kind: row.kind,
    provider: row.provider,
    model: row.model,
    input: row.input === null ? undefined : row.input,
    output: row.output === null ? undefined : row.output,
    startAt: Number(row.start_at),
    endAt: Number(row.end_at),
    inputToken: Number(row.input_token),
    outputToken: Number(row.output_token),
    costUSD: row.cost_usd,
    status: row.status,
    error: row.error ?? undefined,
  });

export async function listOwnedRuns(
  ownerId: string,
  options?: { limit?: number; project?: string; userId?: string },
): Promise<Run[]> {
  const rawLimit = options?.limit ?? 100;
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(500, Math.floor(rawLimit))) : 100;

  const params: Array<string | number> = [ownerId];
  const clauses = ["owner_id = $1"];

  if (options?.project) {
    params.push(options.project);
    clauses.push(`project = $${params.length}`);
  }
  if (options?.userId) {
    params.push(options.userId);
    clauses.push(`user_id = $${params.length}`);
  }
  params.push(limit);

  const result = await getPool().query<RunRow>(
    `SELECT id, project, user_id, start_at, end_at, status, total_cost_usd
     FROM runs
     WHERE ${clauses.join(" AND ")}
     ORDER BY start_at DESC
     LIMIT $${params.length}`,
    params,
  );
  return result.rows.map(parseRunRow);
}

export async function getOwnedRun(ownerId: string, runId: string): Promise<Run | undefined> {
  const result = await getPool().query<RunRow>(
    `SELECT id, project, user_id, start_at, end_at, status, total_cost_usd
     FROM runs
     WHERE id = $1 AND owner_id = $2`,
    [runId, ownerId],
  );
  const row = result.rows[0];
  return row ? parseRunRow(row) : undefined;
}

export async function getOwnedSpans(ownerId: string, runId: string): Promise<Span[]> {
  const result = await getPool().query<SpanRow>(
    `SELECT s.id, s.run_id, s.parent_id, s.kind, s.provider, s.model, s.input, s.output,
            s.start_at, s.end_at, s.input_token, s.output_token, s.cost_usd, s.status, s.error
     FROM spans s
     INNER JOIN runs r ON r.id = s.run_id
     WHERE s.run_id = $1 AND r.owner_id = $2
     ORDER BY s.start_at ASC`,
    [runId, ownerId],
  );
  return result.rows.map(parseSpanRow);
}

export async function loadOwnedAnalytics(
  ownerId: string,
  limit = 200,
): Promise<{
  rollup: CostRollup;
  dailyBudgetUSD: number | null;
  todayCostUSD: number;
}> {
  const runs = await listOwnedRuns(ownerId, { limit });
  const spanGroups = await Promise.all(runs.map((run) => getOwnedSpans(ownerId, run.id)));
  const spans = spanGroups.flat();
  const rollup = computeCostRollup(runs, spans);

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayCostUSD = rollup.byDay.find((d) => d.date === todayKey)?.costUSD ?? 0;

  const rawBudget = process.env.DAILY_BUDGET_USD;
  const parsedBudget =
    rawBudget !== undefined && rawBudget.trim() !== "" ? Number(rawBudget) : NaN;
  const dailyBudgetUSD =
    Number.isFinite(parsedBudget) && parsedBudget > 0 ? parsedBudget : null;

  return { rollup, dailyBudgetUSD, todayCostUSD };
}

export async function saveOwnedRunAndSpans(
  ownerId: string,
  run: Run,
  spans: Span[],
): Promise<void> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");

    const existingRun = await client.query<{ owner_id: string | null }>(
      `SELECT owner_id FROM runs WHERE id = $1 FOR UPDATE`,
      [run.id],
    );
    if (existingRun.rows[0] && existingRun.rows[0].owner_id !== ownerId) {
      throw new TenantConflictError("Run ID already belongs to another account");
    }

    await client.query(
      `INSERT INTO runs (id, owner_id, project, user_id, start_at, end_at, status, total_cost_usd)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO UPDATE SET
         project = EXCLUDED.project,
         user_id = EXCLUDED.user_id,
         start_at = EXCLUDED.start_at,
         end_at = EXCLUDED.end_at,
         status = EXCLUDED.status,
         total_cost_usd = EXCLUDED.total_cost_usd`,
      [
        run.id,
        ownerId,
        run.project ?? null,
        run.userId ?? null,
        run.startAt,
        run.endAt ?? null,
        run.status,
        run.totalCostUSD,
      ],
    );

    if (spans.length > 0) {
      const spanIds = spans.map((s) => s.id);
      const conflicts = await client.query<{ id: string }>(
        `SELECT s.id
         FROM spans s
         INNER JOIN runs r ON r.id = s.run_id
         WHERE s.id = ANY($1::text[]) AND (r.owner_id IS DISTINCT FROM $2)`,
        [spanIds, ownerId],
      );
      if (conflicts.rows.length > 0) {
        throw new TenantConflictError("Span ID already belongs to another account");
      }

      for (const span of spans) {
        await client.query(
          `INSERT INTO spans
             (id, run_id, parent_id, kind, provider, model, input, output,
              start_at, end_at, input_token, output_token, cost_usd, status, error)
           VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, $10, $11, $12, $13, $14, $15)
           ON CONFLICT (id) DO UPDATE SET
             run_id = EXCLUDED.run_id,
             parent_id = EXCLUDED.parent_id,
             kind = EXCLUDED.kind,
             provider = EXCLUDED.provider,
             model = EXCLUDED.model,
             input = EXCLUDED.input,
             output = EXCLUDED.output,
             start_at = EXCLUDED.start_at,
             end_at = EXCLUDED.end_at,
             input_token = EXCLUDED.input_token,
             output_token = EXCLUDED.output_token,
             cost_usd = EXCLUDED.cost_usd,
             status = EXCLUDED.status,
             error = EXCLUDED.error`,
          [
            span.id,
            run.id,
            span.parentId ?? null,
            span.kind,
            span.provider,
            span.model,
            toJson(span.input),
            toJson(span.output),
            span.startAt,
            span.endAt,
            span.inputToken,
            span.outputToken,
            span.costUSD,
            span.status,
            span.error ?? null,
          ],
        );
      }
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
