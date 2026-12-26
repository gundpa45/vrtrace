import type { Provider } from "../provider/type.js";
import { withRetry, type RetryOptions } from "./retry.js";
import { withTimeout } from "./timeout.js";

export interface ResilienceOptions {
  timeoutMs?: number; // per attempt
  retry?: RetryOptions;
}

export function withResilience(
  provider: Provider,
  options: ResilienceOptions = {},
): Provider {
  const { timeoutMs = 30_000, retry } = options;

  return {
    name: provider.name,
    call: (request) =>
      withRetry(
        () =>
          withTimeout(
            (timeoutSignal) => {
              const signal = request.signal
                ? AbortSignal.any([request.signal, timeoutSignal])
                : timeoutSignal;
              return provider.call({ ...request, signal });
            },
            timeoutMs,
          ),
        retry,
      ),
  };
}