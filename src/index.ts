export {
  createTracer,
  type FallbackTarget,
  type TracerOptions,
  type StartRunOptions,
} from "./tracer/tracer.js";
export { spanSchema, type Span } from "./tracer/schema.js";
export { runSchema, type Run } from "./tracer/run.js";

export type { StorageAdapter, ListRunsOptions } from "./storage/adapter.js";
export { MemoryStorage } from "./storage/memory.js";

export type { Provider, ModelRequest, ModelResponse } from "./provider/type.js";
export { ProviderError } from "./provider/errors.js";
export { createGroqProvider } from "./provider/groq.js";
export { createGeminiProvider } from "./provider/gemini.js";
export {
  createAnthropicProvider,
  type AnthropicOptions,
} from "./provider/anthropic.js";

export { withRetry, isRetryable, type RetryOptions } from "./resilience/retry.js";
export { withTimeout } from "./resilience/timeout.js";
export { withResilience, type ResilienceOptions } from "./resilience/resilience.js";

export {
  calculateCost,
  priceKey,
  type ModelPrice,
  type PricingTable,
} from "./cost/pricing.js";

export {
  BudgetExceededError,
  type BudgetAlert,
  type BudgetMode,
  type BudgetPolicy,
  type BudgetScope,
} from "./cost/budget.js";

export {
  computeCostRollup,
  type CostRollup,
  type DailyCostBucket,
  type ProjectCostBucket,
  type UserCostBucket,
  type ProviderCostBucket,
  type ModelCostBucket,
} from "./cost/rollup.js";

export {
  runEval,
  compareEvals,
  type EvalCaseResult,
  type EvalSuiteResult,
  type RunEvalOptions,
  type CaseRegression,
  type RegressionDiff,
} from "./eval/eval.js";

export {
  exactMatch,
  includesAll,
  regexMatch,
  jsonValid,
  maxCost,
  maxLatency,
  type EvalCase,
  type EvalScore,
  type EvalScorer,
  type EvalScorerContext,
} from "./eval/scorers.js";
