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
  shouldRetry?: (err: unknown) => boolean;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const { maxAttempts = 3, baseDelayMs = 500, shouldRetry = isRetryable } = options;

  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= maxAttempts || !shouldRetry(err)) throw err;
      await sleep(baseDelayMs * 2 ** (attempt - 1)); // 500, 1000, 2000...
    }
  }
}