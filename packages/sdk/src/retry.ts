/**
 * Retries are explicit because a failed response can hide a successful write.
 * For mutations, keep the input and idempotency key unchanged across attempts.
 */

export interface RetryPolicy<E = unknown> {
  /** Hard cap on attempts including the first. */
  maxAttempts: number;
  /** Delays between attempts. The last repeats if needed; an empty list means no delay. */
  delaysMs: readonly number[];
  /** Multiplicative jitter factor; default 0.25. Set to 0 for deterministic tests. */
  jitter?: number;
  /** Decide whether an error is worth retrying. Default: every error retries. */
  isRetryable?: (err: E) => boolean;
  /** Runs after a retryable failure, before the next attempt. */
  onAttempt?: (attempt: number, err: E) => void;
  /** Hook for logging/metrics when retries are exhausted. */
  onExhausted?: (err: E) => void;
  /** Override the timer to avoid real delays in tests. */
  sleep?: (ms: number) => Promise<void>;
}

export async function withRetry<T, E = unknown>(
  fn: () => Promise<T>,
  policy: RetryPolicy<E>,
): Promise<T> {
  if (policy.maxAttempts < 1) {
    throw new Error('withRetry: maxAttempts must be >= 1');
  }
  const sleep = policy.sleep ?? defaultSleep;
  const isRetryable = policy.isRetryable ?? (() => true);
  const jitter = policy.jitter ?? 0.25;

  let lastErr: E | undefined;
  for (let attempt = 1; attempt <= policy.maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err as E;
      if (!isRetryable(lastErr)) throw err;
      if (attempt === policy.maxAttempts) break;
      policy.onAttempt?.(attempt, lastErr);
      const baseDelay = pickDelay(policy.delaysMs, attempt - 1);
      await sleep(applyJitter(baseDelay, jitter));
    }
  }
  policy.onExhausted?.(lastErr as E);
  throw lastErr;
}

function pickDelay(delays: readonly number[], idx: number): number {
  if (delays.length === 0) return 0;
  return delays[Math.min(idx, delays.length - 1)] ?? 0;
}

function applyJitter(baseMs: number, factor: number): number {
  if (factor <= 0) return baseMs;
  const delta = baseMs * factor;
  return Math.max(0, baseMs + (Math.random() * 2 - 1) * delta);
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
