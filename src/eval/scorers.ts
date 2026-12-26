export interface EvalCase {
  id: string;
  prompt: string;
  expected?: string;
}

export interface EvalScore {
  name: string;
  score: number; // 0 to 1
  passed: boolean;
  reason?: string;
}

export interface EvalScorerContext {
  testCase: EvalCase;
  output: string;
  costUSD: number;
  latencyMs: number;
}

export type EvalScorer = (
  ctx: EvalScorerContext,
) => EvalScore | Promise<EvalScore>;

export function exactMatch(
  options: { trim?: boolean; ignoreCase?: boolean } = {},
): EvalScorer {
  const { trim = true, ignoreCase = false } = options;
  return ({ testCase, output }) => {
    const expected = testCase.expected ?? "";
    const norm = (v: string) => {
      const t = trim ? v.trim() : v;
      return ignoreCase ? t.toLowerCase() : t;
    };
    const passed = norm(output) === norm(expected);
    return {
      name: "exactMatch",
      score: passed ? 1 : 0,
      passed,
      ...(passed ? {} : { reason: `Expected ${JSON.stringify(expected)}` }),
    };
  };
}

export function includesAll(
  substrings: string[],
  options: { ignoreCase?: boolean } = {},
): EvalScorer {
  const { ignoreCase = true } = options;
  return ({ output }) => {
    const haystack = ignoreCase ? output.toLowerCase() : output;
    const missing = substrings.filter((s) =>
      !haystack.includes(ignoreCase ? s.toLowerCase() : s),
    );
    const score =
      substrings.length === 0 ? 1 : (substrings.length - missing.length) / substrings.length;
    const passed = missing.length === 0;
    return {
      name: "includesAll",
      score,
      passed,
      ...(passed ? {} : { reason: `Missing: ${missing.join(", ")}` }),
    };
  };
}

export function regexMatch(pattern: RegExp | string, flags?: string): EvalScorer {
  const regex = typeof pattern === "string" ? new RegExp(pattern, flags) : pattern;
  return ({ output }) => {
    // Copy regex without stateful lastIndex drift for global/sticky expressions.
    const safeRegex = new RegExp(regex.source, regex.flags.replace(/[gy]/g, ""));
    const passed = safeRegex.test(output);
    return {
      name: "regexMatch",
      score: passed ? 1 : 0,
      passed,
      ...(passed ? {} : { reason: `Did not match /${regex.source}/${regex.flags}` }),
    };
  };
}

export function jsonValid(): EvalScorer {
  return ({ output }) => {
    try {
      JSON.parse(output);
      return { name: "jsonValid", score: 1, passed: true };
    } catch {
      return { name: "jsonValid", score: 0, passed: false, reason: "Output is not valid JSON" };
    }
  };
}

export function maxCost(limitUSD: number): EvalScorer {
  return ({ costUSD }) => {
    const passed = costUSD <= limitUSD;
    return {
      name: "maxCost",
      score: passed ? 1 : 0,
      passed,
      ...(passed ? {} : { reason: `Cost $${costUSD.toFixed(6)} > $${limitUSD.toFixed(6)}` }),
    };
  };
}

export function maxLatency(limitMs: number): EvalScorer {
  return ({ latencyMs }) => {
    const passed = latencyMs <= limitMs;
    return {
      name: "maxLatency",
      score: passed ? 1 : 0,
      passed,
      ...(passed ? {} : { reason: `Latency ${latencyMs}ms > ${limitMs}ms` }),
    };
  };
}
