import type { Run } from "../tracer/run.js";
import type { Span } from "../tracer/schema.js";

export interface StorageAdapter {
  saveRun(run: Run): Promise<void>;
  saveSpan(span: Span): Promise<void>;
  getRun(id: string): Promise<Run | undefined>;
  getSpans(runId: string): Promise<Span[]>;
}