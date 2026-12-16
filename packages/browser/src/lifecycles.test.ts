import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createMemberClient,
  isHalted,
  isKnownStatus,
  isProvisionalSuccess,
  isSuccess,
  isTerminal,
  LIFECYCLES,
  statusOutcome,
} from './index';

function sequence(rows: Array<Record<string, unknown>>) {
  let reads = 0;
  const fetcher = vi.fn(async () => Response.json(rows[Math.min(reads++, rows.length - 1)]));
  return { client: createMemberClient({ fetch: fetcher }), reads: () => reads };
}

afterEach(() => vi.useRealTimers());

describe('generated lifecycle helpers', () => {
  it('never treats an unknown value as success or terminal', () => {
    for (const name of Object.keys(LIFECYCLES) as Array<keyof typeof LIFECYCLES>) {
      expect(isKnownStatus(name, 'future_value')).toBe(false);
      expect(isTerminal(name, 'future_value')).toBe(false);
      expect(isSuccess(name, 'future_value')).toBe(false);
      expect(statusOutcome(name, 'future_value')).toBe('unknown');
      expect(isTerminal(name, undefined)).toBe(false);
    }
  });
  it('marks a payment success as provisional, because a reorganization can leave it', () => {
    expect(isSuccess('StatusCanonical', 'success')).toBe(true);
    expect(isProvisionalSuccess('StatusCanonical', 'success')).toBe(true);
    expect(isTerminal('PaymentStatus', 'confirmed')).toBe(false);
    expect(isTerminal('PaymentStatus', 'reorg_detected')).toBe(true);
    expect(isProvisionalSuccess('FundingRequestState', 'settled')).toBe(false);
    expect(isHalted('CustomerTokenStatus', 'failed_resumable')).toBe(true);
  });
  it('rejects a lifecycle name it does not publish', () => {
    expect(() => isTerminal('Unknown.status' as never, 'x')).toThrow(TypeError);
  });
});

describe('lifecycle-aware member waiters', () => {
  it('returns a provisional payment success as not final', async () => {
    const { client } = sequence([{ id: 'pay_1', status_canonical: 'success' }]);
    await expect(client.waitForPaymentOutcome('pay_1')).resolves.toEqual({
      kind: 'succeeded',
      final: false,
      value: { id: 'pay_1', status_canonical: 'success' },
    });
  });
  it('surfaces a confirmed payment that a reorganization later fails', async () => {
    vi.useFakeTimers();
    const { client } = sequence([
      { id: 'pay_1', status_canonical: 'success', status: 'confirmed' },
      { id: 'pay_1', status_canonical: 'failed', status: 'reorg_detected' },
    ]);
    const pending = client.waitForPaymentOutcome('pay_1', {
      finalityWindowMs: 10_000,
      intervalMs: 1_000,
    });
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(pending).resolves.toMatchObject({
      kind: 'reversed',
      value: { status: 'reorg_detected' },
      succeeded: { status: 'confirmed' },
    });
  });
  it('reports success that held through the finality window as still not final', async () => {
    vi.useFakeTimers();
    const { client, reads } = sequence([{ id: 'pay_1', status_canonical: 'success' }]);
    const pending = client.waitForPaymentOutcome('pay_1', {
      finalityWindowMs: 3_000,
      intervalMs: 1_000,
    });
    await vi.advanceTimersByTimeAsync(3_000);
    await expect(pending).resolves.toMatchObject({ kind: 'succeeded', final: false });
    expect(reads()).toBeGreaterThan(1);
  });
  it('keeps polling through a status this release does not know', async () => {
    vi.useFakeTimers();
    const { client } = sequence([
      { id: 'fnd_1', state: 'future_review_step' },
      { id: 'fnd_1', state: 'settled' },
    ]);
    const pending = client.waitForDepositOutcome('fnd_1');
    await vi.advanceTimersByTimeAsync(2_000);
    await expect(pending).resolves.toMatchObject({ kind: 'succeeded', final: true });
  });
  it('rejects invalid finality bounds before reading', async () => {
    const { client, reads } = sequence([{ id: 'pay_1', status_canonical: 'success' }]);
    await expect(client.waitForPaymentOutcome('pay_1', { finalityWindowMs: -1 })).rejects.toThrow(
      TypeError,
    );
    expect(reads()).toBe(0);
  });
});
