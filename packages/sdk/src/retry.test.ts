import { describe, expect, it, vi } from 'vitest';

import { withRetry } from './retry';

describe('withRetry', () => {
  it('returns the result on first-try success without sleeping', async () => {
    const sleep = vi.fn();
    const fn = vi.fn(async () => 'ok');
    const out = await withRetry(fn, {
      maxAttempts: 3,
      delaysMs: [10, 20],
      sleep,
    });
    expect(out).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it('retries on retryable errors + returns when one succeeds', async () => {
    const sleep = vi.fn(async () => {});
    let calls = 0;
    const fn = vi.fn(async () => {
      calls += 1;
      if (calls < 3) throw new Error('transient');
      return 'eventually-ok';
    });
    const out = await withRetry(fn, {
      maxAttempts: 3,
      delaysMs: [10, 20],
      jitter: 0,
      sleep,
    });
    expect(out).toBe('eventually-ok');
    expect(fn).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenNthCalledWith(1, 10);
    expect(sleep).toHaveBeenNthCalledWith(2, 20);
  });

  it('rethrows immediately when isRetryable returns false', async () => {
    const sleep = vi.fn();
    class Permanent extends Error {}
    const fn = vi.fn(async () => {
      throw new Permanent('nope');
    });
    await expect(
      withRetry(fn, {
        maxAttempts: 5,
        delaysMs: [1],
        sleep,
        isRetryable: (e) => !(e instanceof Permanent),
      }),
    ).rejects.toBeInstanceOf(Permanent);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
  });

  it('throws the last error when retries are exhausted', async () => {
    const sleep = vi.fn(async () => {});
    const onAttempt = vi.fn();
    const onExhausted = vi.fn();
    let calls = 0;
    const fn = vi.fn(async () => {
      calls += 1;
      throw new Error(`fail-${calls}`);
    });
    await expect(
      withRetry(fn, {
        maxAttempts: 3,
        delaysMs: [1, 1],
        jitter: 0,
        sleep,
        onAttempt,
        onExhausted,
      }),
    ).rejects.toThrow('fail-3');
    expect(fn).toHaveBeenCalledTimes(3);
    expect(onAttempt).toHaveBeenCalledTimes(2);
    expect(onExhausted).toHaveBeenCalledOnce();
  });

  it('repeats the last delay when delaysMs is shorter than retries needed', async () => {
    const sleep = vi.fn(async () => {});
    let calls = 0;
    const fn = vi.fn(async () => {
      calls += 1;
      if (calls < 4) throw new Error('again');
      return 'done';
    });
    await withRetry(fn, {
      maxAttempts: 4,
      delaysMs: [10],
      jitter: 0,
      sleep,
    });
    // 3 retries → 3 sleeps, all using the single 10ms delay.
    expect(sleep).toHaveBeenCalledTimes(3);
    for (const call of sleep.mock.calls) {
      expect((call as readonly unknown[])[0]).toBe(10);
    }
  });

  it('fires onAttempt for each failed attempt before the next retry', async () => {
    const onAttempt = vi.fn();
    let calls = 0;
    await withRetry(
      async () => {
        calls += 1;
        if (calls < 3) throw new Error('partial');
        return 'ok';
      },
      {
        maxAttempts: 3,
        delaysMs: [1, 1],
        jitter: 0,
        sleep: async () => {},
        onAttempt,
      },
    );
    expect(onAttempt).toHaveBeenCalledTimes(2);
    expect(onAttempt.mock.calls[0]?.[0]).toBe(1);
    expect(onAttempt.mock.calls[1]?.[0]).toBe(2);
  });
});
