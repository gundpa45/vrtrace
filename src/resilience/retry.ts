import { ProviderError } from "../provider/errors.js";

export function isRetryable(err: unknown): boolean {
  if (err instanceof ProviderError) {
    return err.status === 408 || err.status === 429 || err.status >= 500;
  }
  return true; // network failures, timeouts, anything that isn't an HTTP error
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  jitter?: boolean;
  shouldRetry?: (err: unknown) => boolean;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const {
    maxAttempts = 3,
    baseDelayMs = 500,
    maxDelayMs = 30_000,
    jitter = false,
    shouldRetry = isRetryable,
  } = options;

  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= maxAttempts || !shouldRetry(err)) throw err;
      const rawDelay = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
      const delay = jitter ? rawDelay * (0.5 + Math.random() * 0.5) : rawDelay;
      await sleep(delay);
    }
  }
}