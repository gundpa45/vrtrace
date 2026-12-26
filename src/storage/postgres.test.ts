import { describe, it, expect, vi, beforeEach } from "vitest";

const {
  poolQuery,
  poolEnd,
  clientConnect,
  clientQuery,
  clientEnd,
  PoolMock,
  ClientMock,
} = vi.hoisted(() => {
  const poolQuery = vi.fn();
  const poolEnd = vi.fn();
  const clientConnect = vi.fn();
  const clientQuery = vi.fn();
  const clientEnd = vi.fn();

  const PoolMock = vi.fn(function PoolMock(this: unknown, _config: unknown) {
    return { query: poolQuery, end: poolEnd };
  });

  const ClientMock = vi.fn(function ClientMock(this: unknown, _config: unknown) {
    return { connect: clientConnect, query: clientQuery, end: clientEnd };
  });

  return {
    poolQuery,
    poolEnd,
    clientConnect,
    clientQuery,
    clientEnd,
    PoolMock,
    ClientMock,
  };
});

vi.mock("pg", () => ({
  Pool: PoolMock,
  Client: ClientMock,
}));

import { PostgresStorage } from "./postgres.js";

const run = {
  id: "run_1",
  startAt: 1700000000000,
  status: "running" as const,
  totalCostUSD: 0,
};

const span = {
  id: "span_1",
  runId: "run_1",
  parentId: "parent_1",
  kind: "model" as const,
  provider: "groq",
  model: "openai/gpt-oss-120b",
  input: { messages: [{ role: "user", text: "hi" }] },
  output: ["a", "b"],
  startAt: 1700000000100,
  endAt: 1700000000250,
  inputToken: 5,
  outputToken: 8,
  costUSD: 0.0001,
  status: "error" as const,
  error: "boom",
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PostgresStorage", () => {
  it("throws when constructed with an empty connection string", () => {
    expect(() => new PostgresStorage("   ")).toThrow("Postgres connection string is required");
  });

  it("uses a direct Client when migrating with an unpooled connection string", async () => {
    clientConnect.mockResolvedValue(undefined);
    clientQuery.mockResolvedValue({ rows: [] });
    clientEnd.mockResolvedValue(undefined);

    const store = new PostgresStorage("postgres://pooled");
    await store.migrate("postgres://direct");

    expect(PoolMock).toHaveBeenCalledWith({ connectionString: "postgres://pooled" });
    expect(ClientMock).toHaveBeenCalledWith({ connectionString: "postgres://direct" });
    expect(clientConnect).toHaveBeenCalledTimes(1);
    expect(clientQuery).toHaveBeenCalledTimes(1);
    expect(clientEnd).toHaveBeenCalledTimes(1);
    expect(poolQuery).not.toHaveBeenCalled();
  });

  it("closes the direct Client even if migrate fails", async () => {
    clientConnect.mockResolvedValue(undefined);
    clientQuery.mockRejectedValue(new Error("ddl failed"));
    clientEnd.mockResolvedValue(undefined);

    const store = new PostgresStorage("postgres://pooled");
    await expect(store.migrate("postgres://direct")).rejects.toThrow("ddl failed");
    expect(clientEnd).toHaveBeenCalledTimes(1);
  });

  it("migrates on the pool when no direct connection string is passed", async () => {
    poolQuery.mockResolvedValue({ rows: [] });

    const store = new PostgresStorage("postgres://pooled");
    await store.migrate();

    expect(ClientMock).not.toHaveBeenCalled();
    expect(poolQuery).toHaveBeenCalledTimes(1);
  });

  it("upserts runs and parses BIGINT string timestamps back to numbers", async () => {
    poolQuery
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: "run_1",
            start_at: "1700000000000",
            end_at: null,
            status: "running",
            total_cost_usd: 0,
          },
        ],
      });

    const store = new PostgresStorage("postgres://pooled");
    await store.saveRun(run);
    expect(poolQuery.mock.calls[0]?.[0]).toContain("ON CONFLICT (id) DO UPDATE");
    expect(poolQuery.mock.calls[0]?.[1]).toEqual([
      "run_1",
      null,
      null,
      1700000000000,
      null,
      "running",
      0,
    ]);

    expect(await store.getRun("run_1")).toEqual(run);
  });

  it("returns undefined for an unknown run", async () => {
    poolQuery.mockResolvedValue({ rows: [] });

    const store = new PostgresStorage("postgres://pooled");
    expect(await store.getRun("missing")).toBeUndefined();
  });

  it("upserts spans with JSON-serialized input/output and parses rows", async () => {
    poolQuery
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: "span_1",
            run_id: "run_1",
            parent_id: "parent_1",
            kind: "model",
            provider: "groq",
            model: "openai/gpt-oss-120b",
            input: { messages: [{ role: "user", text: "hi" }] },
            output: ["a", "b"],
            start_at: "1700000000100",
            end_at: "1700000000250",
            input_token: "5",
            output_token: "8",
            cost_usd: 0.0001,
            status: "error",
            error: "boom",
          },
        ],
      });

    const store = new PostgresStorage("postgres://pooled");
    await store.saveSpan(span);
    expect(poolQuery.mock.calls[0]?.[1]?.[6]).toBe(JSON.stringify(span.input));
    expect(poolQuery.mock.calls[0]?.[1]?.[7]).toBe(JSON.stringify(span.output));

    expect(await store.getSpans("run_1")).toEqual([span]);
  });

  it("lists runs newest first, applies limit, and skips query when limit is 0", async () => {
    poolQuery
      .mockResolvedValueOnce({
        rows: [
          { id: "r2", start_at: "2000", end_at: "2500", status: "success", total_cost_usd: 0.1 },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          { id: "r2", start_at: "2000", end_at: null, status: "running", total_cost_usd: 0 },
        ],
      });

    const store = new PostgresStorage("postgres://pooled");

    expect(await store.listRuns({ limit: 0 })).toEqual([]);
    expect(poolQuery).not.toHaveBeenCalled();

    const limited = await store.listRuns({ limit: 1 });
    expect(poolQuery.mock.calls[0]?.[0]).toContain("LIMIT $1");
    expect(poolQuery.mock.calls[0]?.[1]).toEqual([1]);
    expect(limited).toEqual([
      { id: "r2", startAt: 2000, endAt: 2500, status: "success", totalCostUSD: 0.1 },
    ]);

    const all = await store.listRuns();
    expect(poolQuery.mock.calls[1]?.[0]).not.toContain("LIMIT");
    expect(all.map((r) => r.id)).toEqual(["r2"]);
  });

  it("filters listRuns by project and userId when specified", async () => {
    poolQuery.mockResolvedValueOnce({
      rows: [
        {
          id: "r_proj",
          project: "clipforge",
          user_id: "usr_alice",
          start_at: "2000",
          end_at: "2500",
          status: "success",
          total_cost_usd: 0.25,
        },
      ],
    });

    const store = new PostgresStorage("postgres://pooled");
    const runs = await store.listRuns({ project: "clipforge", userId: "usr_alice", limit: 5 });
    expect(poolQuery.mock.calls[0]?.[0]).toContain("WHERE project = $1 AND user_id = $2");
    expect(poolQuery.mock.calls[0]?.[0]).toContain("LIMIT $3");
    expect(poolQuery.mock.calls[0]?.[1]).toEqual(["clipforge", "usr_alice", 5]);
    expect(runs[0]?.project).toBe("clipforge");
    expect(runs[0]?.userId).toBe("usr_alice");
  });

  it("closes the underlying pool", async () => {
    poolEnd.mockResolvedValue(undefined);

    const store = new PostgresStorage("postgres://pooled");
    await store.close();
    expect(poolEnd).toHaveBeenCalledTimes(1);
  });
});
