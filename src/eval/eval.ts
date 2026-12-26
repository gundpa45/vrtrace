import type { Provider } from "../provider/type.js";
import type { StorageAdapter } from "../storage/adapter.js";
import type { PricingTable } from "../cost/pricing.js";
import { createTracer } from "../tracer/tracer.js";
import type { EvalCase, EvalScore, EvalScorer } from "./scorers.js";

export interface EvalCaseResult {
  id: string;
  runId: string;
  passed: boolean;
  avgScore: number;
  scores: EvalScore[];
  output: string;
  latencyMs: number;
  costUSD: number;
  error?: string;
}

export interface EvalSuiteResult {
  label: string;
  provider: string;
  model: string;
  totalCases: number;
  passedCount: number;
  failedCount: number;
  passRate: number;
  avgScore: number;
  totalCostUSD: number;
  avgLatencyMs: number;
  cases: EvalCaseResult[];
}

export interface RunEvalOptions {
  label?: string;
  project?: string;
  storage: StorageAdapter;
  provider: Provider;
  model: string;
  cases: EvalCase[];
  scorers: EvalScorer[];
  pricing?: PricingTable;
}

export interface CaseRegression {
  id: string;
  baselineScore: number;
  candidateScore: number;
  baselinePassed: boolean;
  candidatePassed: boolean;
}

export interface RegressionDiff {
  baselineLabel: string;
  candidateLabel: string;
  scoreDelta: number;
  passRateDelta: number;
  costDeltaUSD: number;
  latencyDeltaMs: number;
  regressions: CaseRegression[];
  improvements: CaseRegression[];
  hasRegression: boolean;
}

export async function runEval(options: RunEvalOptions): Promise<EvalSuiteResult> {
  if (options.cases.length === 0) {
    throw new Error("runEval requires at least one test case");
  }
  if (options.scorers.length === 0) {
    throw new Error("runEval requires at least one scorer");
  }

  const tracer = createTracer(options.storage, {
    ...(options.pricing ? { pricing: options.pricing } : {}),
  });

  const caseResults: EvalCaseResult[] = [];

  for (const testCase of options.cases) {
    const run = await tracer.startRun(
      options.project ? { project: options.project } : undefined,
    );
    const start = Date.now();
    let output = "";
    let error: string | undefined;

    try {
      const response = await tracer.traceModel(
        options.provider,
        { model: options.model, prompt: testCase.prompt },
        { runId: run.id },
      );
      output = response.text;
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }

    const latencyMs = Math.max(0, Date.now() - start);
    await tracer.endRun(run.id);
    const endedRun = await options.storage.getRun(run.id);
    const costUSD = endedRun?.totalCostUSD ?? 0;

    let scores: EvalScore[];
    if (error !== undefined) {
      scores = [{ name: "execution", score: 0, passed: false, reason: error }];
    } else {
      scores = [];
      for (const scorer of options.scorers) {
        scores.push(await scorer({ testCase, output, costUSD, latencyMs }));
      }
    }

    const avgScore =
      scores.reduce((sum, s) => sum + s.score, 0) / scores.length;
    const passed = scores.every((s) => s.passed);

    caseResults.push({
      id: testCase.id,
      runId: run.id,
      passed,
      avgScore,
      scores,
      output,
      latencyMs,
      costUSD,
      ...(error !== undefined ? { error } : {}),
    });
  }

  const totalCases = caseResults.length;
  const passedCount = caseResults.filter((c) => c.passed).length;
  const failedCount = totalCases - passedCount;
  const totalCostUSD = caseResults.reduce((sum, c) => sum + c.costUSD, 0);
  const avgScore = caseResults.reduce((sum, c) => sum + c.avgScore, 0) / totalCases;
  const avgLatencyMs = Math.round(
    caseResults.reduce((sum, c) => sum + c.latencyMs, 0) / totalCases,
  );

  return {
    label: options.label ?? `${options.provider.name}/${options.model}`,
    provider: options.provider.name,
    model: options.model,
    totalCases,
    passedCount,
    failedCount,
    passRate: passedCount / totalCases,
    avgScore,
    totalCostUSD,
    avgLatencyMs,
    cases: caseResults,
  };
}

export function compareEvals(
  baseline: EvalSuiteResult,
  candidate: EvalSuiteResult,
  options: { scoreDropThreshold?: number } = {},
): RegressionDiff {
  const dropThreshold = options.scoreDropThreshold ?? 0.05;
  const baseById = new Map(baseline.cases.map((c) => [c.id, c]));
  const regressions: CaseRegression[] = [];
  const improvements: CaseRegression[] = [];

  for (const cand of candidate.cases) {
    const base = baseById.get(cand.id);
    if (!base) continue;

    const entry: CaseRegression = {
      id: cand.id,
      baselineScore: base.avgScore,
      candidateScore: cand.avgScore,
      baselinePassed: base.passed,
      candidatePassed: cand.passed,
    };

    if (
      (base.passed && !cand.passed) ||
      base.avgScore - cand.avgScore > dropThreshold
    ) {
      regressions.push(entry);
    } else if (
      (!base.passed && cand.passed) ||
      cand.avgScore - base.avgScore > dropThreshold
    ) {
      improvements.push(entry);
    }
  }

  return {
    baselineLabel: baseline.label,
    candidateLabel: candidate.label,
    scoreDelta: candidate.avgScore - baseline.avgScore,
    passRateDelta: candidate.passRate - baseline.passRate,
    costDeltaUSD: candidate.totalCostUSD - baseline.totalCostUSD,
    latencyDeltaMs: candidate.avgLatencyMs - baseline.avgLatencyMs,
    regressions,
    improvements,
    hasRegression: regressions.length > 0,
  };
}
