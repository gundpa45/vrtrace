import { DatabaseSync } from "node:sqlite";
import type { StorageAdapter, ListRunsOptions } from "./adapter.js";
import { runSchema, type Run } from "../tracer/run.js";
import { spanSchema, type Span } from "../tracer/schema.js";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS runs (
  id TEXT PRIMARY KEY,
  project TEXT,
  user_id TEXT,
  start_at REAL NOT NULL,
  end_at REAL,
  status TEXT NOT NULL,
  total_cost_usd REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_runs_start_at ON runs (start_at DESC);
CREATE TABLE IF NOT EXISTS spans (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL,
  parent_id TEXT,
  kind TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  input TEXT,
  output TEXT,
  start_at REAL NOT NULL,
  end_at REAL NOT NULL,
  input_token REAL NOT NULL,
  output_token REAL NOT NULL,
  cost_usd REAL NOT NULL,
  status TEXT NOT NULL,
  error TEXT
);
CREATE INDEX IF NOT EXISTS idx_spans_run ON spans (run_id, start_at);
`;

type RunRow = {
  id: string;
  project: string | null;
  user_id: string | null;
  start_at: number;
  end_at: number | null;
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
  input: string | null;
  output: string | null;
  start_at: number;
  end_at: number;
  input_token: number;
  output_token: number;
  cost_usd: number;
  status: string;
  error: string | null;
};

// input/output can be any JSON-able value, so they are stored as JSON text
const toJson = (value: unknown): string | null =>
  value === undefined ? null : JSON.stringify(value);
const fromJson = (text: string | null): unknown =>
  text === null ? undefined : JSON.parse(text);

export class SqliteStorage implements StorageAdapter {
  private db: DatabaseSync;

  // pass a file path to keep data; the default ":memory:" forgets on exit
  constructor(path: string = ":memory:") {
    this.db = new DatabaseSync(path);
    this.db.exec(SCHEMA);
    // Safe additive migrations for SQLite files created before project/user_id existed.
    const cols = this.db.prepare("PRAGMA table_info(runs)").all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === "project")) {
      this.db.exec("ALTER TABLE runs ADD COLUMN project TEXT");
    }
    if (!cols.some((c) => c.name === "user_id")) {
      this.db.exec("ALTER TABLE runs ADD COLUMN user_id TEXT");
    }
    this.db.exec("CREATE INDEX IF NOT EXISTS idx_runs_project ON runs (project, start_at DESC)");
    this.db.exec("CREATE INDEX IF NOT EXISTS idx_runs_user_id ON runs (user_id, start_at DESC)");
  }

  async saveRun(run: Run): Promise<void> {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO runs (id, project, user_id, start_at, end_at, status, total_cost_usd)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        run.id,
        run.project ?? null,
        run.userId ?? null,
        run.startAt,
        run.endAt ?? null,
        run.status,
        run.totalCostUSD,
      );
  }

  async saveSpan(span: Span): Promise<void> {
    this.db
      .prepare(
        `INSERT OR REPLACE INTO spans
         (id, run_id, parent_id, kind, provider, model, input, output,
          start_at, end_at, input_token, output_token, cost_usd, status, error)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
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
      );
  }

  async getRun(id: string): Promise<Run | undefined> {
    const row = this.db
      .prepare(
        "SELECT id, project, user_id, start_at, end_at, status, total_cost_usd FROM runs WHERE id = ?",
      )
      .get(id) as unknown as RunRow | undefined;
    if (!row) return undefined;

    return runSchema.parse({
      id: row.id,
      project: row.project ?? undefined,
      userId: row.user_id ?? undefined,
      startAt: row.start_at,
      endAt: row.end_at ?? undefined,
      status: row.status,
      totalCostUSD: row.total_cost_usd,
    });
  }

  async getSpans(runId: string): Promise<Span[]> {
    const rows = this.db
      .prepare(
        "SELECT id, run_id, parent_id, kind, provider, model, input, output, start_at, end_at, input_token, output_token, cost_usd, status, error FROM spans WHERE run_id = ? ORDER BY start_at ASC",
      )
      .all(runId) as unknown as SpanRow[];

    return rows.map((row) =>
      spanSchema.parse({
        id: row.id,
        runId: row.run_id,
        parentId: row.parent_id ?? undefined,
        kind: row.kind,
        provider: row.provider,
        model: row.model,
        input: fromJson(row.input),
        output: fromJson(row.output),
        startAt: row.start_at,
        endAt: row.end_at,
        inputToken: row.input_token,
        outputToken: row.output_token,
        costUSD: row.cost_usd,
        status: row.status,
        error: row.error ?? undefined,
      }),
    );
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
      clauses.push("project = ?");
      params.push(options.project);
    }
    if (options?.userId !== undefined) {
      clauses.push("user_id = ?");
      params.push(options.userId);
    }
    const where = clauses.length > 0 ? ` WHERE ${clauses.join(" AND ")}` : "";
    const limitSql = limit !== undefined ? " LIMIT ?" : "";
    if (limit !== undefined) params.push(limit);

    const rows = this.db
      .prepare(
        `SELECT id, project, user_id, start_at, end_at, status, total_cost_usd FROM runs${where} ORDER BY start_at DESC${limitSql}`,
      )
      .all(...params) as unknown as RunRow[];

    return rows.map((row) =>
      runSchema.parse({
        id: row.id,
        project: row.project ?? undefined,
        userId: row.user_id ?? undefined,
        startAt: row.start_at,
        endAt: row.end_at ?? undefined,
        status: row.status,
        totalCostUSD: row.total_cost_usd,
      }),
    );
  }

  close(): void {
    this.db.close();
  }
}