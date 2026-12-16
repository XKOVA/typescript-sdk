import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import { verifyWebhookSignature, type EscrowCancelReason, type WebhookEvent } from './webhook';

const SECRET = 'whsec_local-dev-secret';
const BODY = '{"id":"evt_1","kind":"payment.confirmed"}';
const NOW_SEC = 1_730_000_000;

function sign(body: string, ts: number, secret = SECRET): string {
  const sig = createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex');
  return `t=${ts},v1=${sig}`;
}

describe('verifyWebhookSignature', () => {
  it('returns valid:true on a correctly signed payload within window', () => {
    const header = sign(BODY, NOW_SEC);
    const result = verifyWebhookSignature({
      rawBody: BODY,
      header,
      secret: SECRET,
      now: () => NOW_SEC * 1000,
    });
    expect(result).toEqual({ valid: true });
  });

  it('rejects when the secret is wrong', () => {
    const header = sign(BODY, NOW_SEC, 'whsec_wrong');
    const result = verifyWebhookSignature({
      rawBody: BODY,
      header,
      secret: SECRET,
      now: () => NOW_SEC * 1000,
    });
    expect(result.valid).toBe(false);
    if (!result.valid) expect(result.reason).toBe('no_signature_match');
  });

  it('rejects when the body has been tampered', () => {
    const header = sign(BODY, NOW_SEC);
    const result = verifyWebhookSignature({
      rawBody: BODY + ' ', // any modification
      header,
      secret: SECRET,
      now: () => NOW_SEC * 1000,
    });
    expect(result.valid).toBe(false);
  });

  it('rejects when the timestamp is outside the replay window', () => {
    const oldTs = NOW_SEC - 600; // 10min ago
    const header = sign(BODY, oldTs);
    const result = verifyWebhookSignature({
      rawBody: BODY,
      header,
      secret: SECRET,
      now: () => NOW_SEC * 1000,
    });
    expect(result.valid).toBe(false);
    if (!result.valid)
      expect(result.reason).toBe('timestamp_outside_tolerance');
  });

  it('respects a custom toleranceSec', () => {
    const oldTs = NOW_SEC - 600;
    const header = sign(BODY, oldTs);
    const result = verifyWebhookSignature({
      rawBody: BODY,
      header,
      secret: SECRET,
      now: () => NOW_SEC * 1000,
      toleranceSec: 900, // 15min
    });
    expect(result.valid).toBe(true);
  });

  it('rejects malformed headers', () => {
    const cases = ['', 'garbage', 'v1=onlysig', 't=abc,v1=deadbeef', 't=1'];
    for (const h of cases) {
      const result = verifyWebhookSignature({
        rawBody: BODY,
        header: h,
        secret: SECRET,
        now: () => NOW_SEC * 1000,
      });
      expect(result.valid).toBe(false);
    }
  });

  it('accepts a multi-v1 header (rotation overlap window)', () => {
    const ts = NOW_SEC;
    const sig1 = createHmac('sha256', 'old-secret').update(`${ts}.${BODY}`).digest('hex');
    const sig2 = createHmac('sha256', SECRET).update(`${ts}.${BODY}`).digest('hex');
    const header = `t=${ts},v1=${sig1},v1=${sig2}`;
    const result = verifyWebhookSignature({
      rawBody: BODY,
      header,
      secret: SECRET,
      now: () => NOW_SEC * 1000,
    });
    expect(result.valid).toBe(true);
  });
  it('rejects an odd extra hex nibble instead of truncating it', () => {
    expect(
      verifyWebhookSignature({
        rawBody: BODY,
        header: sign(BODY, NOW_SEC) + 'a',
        secret: SECRET,
        now: () => NOW_SEC * 1000,
      }),
    ).toEqual({ valid: false, reason: 'malformed_header' });
  });

  it('requires every v1 candidate to contain exactly 32 bytes', () => {
    const valid = sign(BODY, NOW_SEC);
    for (const header of [valid.slice(0, -1), valid + ',v1=0', valid + '00']) {
      expect(
        verifyWebhookSignature({
          rawBody: BODY,
          header,
          secret: SECRET,
          now: () => NOW_SEC * 1000,
        }),
      ).toEqual({ valid: false, reason: 'malformed_header' });
    }
  });
});

describe('typed webhook events', () => {
  it('narrows data on the event type and keeps enum values open', () => {
    const body: WebhookEvent = JSON.parse(
      JSON.stringify({
        id: '00000000-0000-4000-8000-000000000001',
        type: 'escrow.cancelled',
        version: '2026-06-23',
        created_at: '2026-11-09T12:00:00Z',
        resource_type: 'escrow',
        resource_id: 'esc_1A2b3C4d5E6f7G8h9I0jK1',
        actor: { type: 'system' },
        data: {
          workspace_id: '00000000-0000-4000-8000-000000000001',
          escrow_id: 'esc_1A2b3C4d5E6f7G8h9I0jK1',
          on_chain_payment_id: null,
          reason: 'approval_not_granted',
        },
      }),
    );
    if (body.type !== 'escrow.cancelled') throw new Error('expected escrow.cancelled');
    const reason: EscrowCancelReason = body.data.reason;
    expect(reason).toBe('approval_not_granted');
    expect(body.data.on_chain_payment_id).toBeNull();
    const future: EscrowCancelReason = 'a_value_added_later';
    expect(future).toBe('a_value_added_later');
  });
});
