import { Client, Pool } from "pg";
import type { StorageAdapter, ListRunsOptions } from "./adapter.js";
import { runSchema, type Run } from "../tracer/run.js";
import { spanSchema, type Span } from "../tracer/schema.js";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  project TEXT,
  user_id TEXT,
  start_at BIGINT NOT NULL,
  end_at BIGINT,
  status TEXT NOT NULL,
  total_cost_usd DOUBLE PRECISION NOT NULL
);
ALTER TABLE runs ADD COLUMN IF NOT EXISTS project TEXT;
ALTER TABLE runs ADD COLUMN IF NOT EXISTS user_id TEXT;
CREATE INDEX IF NOT EXISTS idx_runs_start_at ON runs (start_at DESC);
CREATE INDEX IF NOT EXISTS idx_runs_project ON runs (project, start_at DESC);
CREATE INDEX IF NOT EXISTS idx_runs_user_id ON runs (user_id, start_at DESC);
CREATE TABLE IF NOT EXISTS spans (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  parent_id TEXT,
  kind TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  input JSONB,
  output JSONB,
  start_at BIGINT NOT NULL,
  end_at BIGINT NOT NULL,
  input_token BIGINT NOT NULL,
  output_token BIGINT NOT NULL,
  cost_usd DOUBLE PRECISION NOT NULL,
  status TEXT NOT NULL,
  error TEXT
);
CREATE INDEX IF NOT EXISTS idx_spans_run ON spans (run_id, start_at);
`;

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

// input/output can be any JSON value; stringify so pg encodes strings/arrays cleanly into JSONB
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

export class PostgresStorage implements StorageAdapter {
  private pool: Pool;

  // Pass a pooled connection string (e.g. Neon DATABASE_URL) for application queries.
  constructor(connectionString: string) {
    if (!connectionString?.trim()) {
      throw new Error("Postgres connection string is required");
    }
    this.pool = new Pool({ connectionString });
  }

  // Pass a direct/unpooled connection string (e.g. Neon DATABASE_URL_UNPOOLED) for DDL migrations.
  async migrate(directConnectionString?: string): Promise<void> {
    if (directConnectionString !== undefined) {
      if (!directConnectionString.trim()) {
        throw new Error("Direct Postgres connection string cannot be empty");
      }
      const client = new Client({ connectionString: directConnectionString });
      await client.connect();
      try {
        await client.query(SCHEMA);
      } finally {
        await client.end();
      }
      return;
    }

    await this.pool.query(SCHEMA);
  }

  async saveRun(run: Run): Promise<void> {
    await this.pool.query(
      `INSERT INTO runs (id, project, user_id, start_at, end_at, status, total_cost_usd)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE SET
         project = EXCLUDED.project,
         user_id = EXCLUDED.user_id,
         start_at = EXCLUDED.start_at,
         end_at = EXCLUDED.end_at,
         status = EXCLUDED.status,
         total_cost_usd = EXCLUDED.total_cost_usd`,
      [
        run.id,
        run.project ?? null,
        run.userId ?? null,
        run.startAt,
        run.endAt ?? null,
        run.status,
        run.totalCostUSD,
      ],
    );
  }

  async saveSpan(span: Span): Promise<void> {
    await this.pool.query(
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
        span.runId,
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

  async getRun(id: string): Promise<Run | undefined> {
    const result = await this.pool.query<RunRow>(
      `SELECT id, project, user_id, start_at, end_at, status, total_cost_usd
       FROM runs
       WHERE id = $1`,
      [id],
    );
    const row = result.rows[0];
    return row ? parseRunRow(row) : undefined;
  }

  async getSpans(runId: string): Promise<Span[]> {
    const result = await this.pool.query<SpanRow>(
      `SELECT id, run_id, parent_id, kind, provider, model, input, output,
              start_at, end_at, input_token, output_token, cost_usd, status, error
       FROM spans
       WHERE run_id = $1
       ORDER BY start_at ASC`,
      [runId],
    );
    return result.rows.map(parseSpanRow);
  }

  async listRuns(options?: ListRunsOptions): Promise<Run[]> {
    const rawLimit = options?.limit;
    const limit =
      rawLimit === undefined || !Number.isFinite(rawLimit)
        ? undefined
        : Math.max(0, Math.floor(rawLimit));
    if (limit === 0) return [];

    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (options?.project !== undefined) {
      params.push(options.project);
      clauses.push(`project = $${params.length}`);
    }
    if (options?.userId !== undefined) {
      params.push(options.userId);
      clauses.push(`user_id = $${params.length}`);
    }

    const where = clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "";
    let limitSql = "";
    if (limit !== undefined) {
      params.push(limit);
      limitSql = ` LIMIT $${params.length}`;
    }

    const result = await this.pool.query<RunRow>(
      `SELECT id, project, user_id, start_at, end_at, status, total_cost_usd
       FROM runs${where}
       ORDER BY start_at DESC${limitSql}`,
      params,
    );

    return result.rows.map(parseRunRow);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
