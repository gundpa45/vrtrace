import type { StorageAdapter } from "./adapter.js";
import type { Run } from "../tracer/run.js";
import type { Span } from "../tracer/schema.js";

export class MemoryStorage implements StorageAdapter {
  private runs = new Map<string, Run>();
  private spans: Span[] = [];

  async saveRun(run: Run) {
    this.runs.set(run.id, run);
  }

  async saveSpan(span: Span) {
    this.spans.push(span);
  }

  async getRun(id: string) {
    return this.runs.get(id);
  }

  async getSpans(runId: string) {
    return this.spans
      .filter((span) => span.runId === runId)
      .sort((a, b) => a.startAt - b.startAt);
  }
}