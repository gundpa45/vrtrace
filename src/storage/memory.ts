import type { StorageAdapter, ListRunsOptions } from "./adapter.js";
import type { Run } from "../tracer/run.js";
import type { Span } from "../tracer/schema.js";

export class MemoryStorage implements StorageAdapter {
  private runs = new Map<string, Run>();
  private spans = new Map<string, Span>();

  async saveRun(run: Run) {
    this.runs.set(run.id, run);
  }

  async saveSpan(span: Span) {
    this.spans.set(span.id, span);
  }

  async getRun(id: string) {
    return this.runs.get(id);
  }

  async getSpans(runId: string) {
    return [...this.spans.values()]
      .filter((span) => span.runId === runId)
      .sort((a, b) => a.startAt - b.startAt);
  }

  async listRuns(options?: ListRunsOptions) {
    let filtered = [...this.runs.values()];
    if (options?.project !== undefined) {
      filtered = filtered.filter((r) => r.project === options.project);
    }
    if (options?.userId !== undefined) {
      filtered = filtered.filter((r) => r.userId === options.userId);
    }
    const sorted = filtered.sort((a, b) => b.startAt - a.startAt);
    if (options?.limit === undefined || !Number.isFinite(options.limit)) {
      return sorted;
    }
    return sorted.slice(0, Math.max(0, Math.floor(options.limit)));
  }
}