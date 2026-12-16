/**
 * Verify the raw body before parsing it; reserializing JSON changes the bytes
 * covered by the signature. The header is `t=<unix_ts>,v1=<hex_hmac_sha256>`.
 * HMAC-SHA256 covers `<t>.<rawBody>`. The default timestamp tolerance is five
 * minutes in either direction.
 */

import { createHmac, timingSafeEqual } from 'node:crypto';

/** Typed webhook bodies: parse the raw body only after verifyWebhookSignature returns valid. */
export type * from './generated/webhook-events';

const REPLAY_WINDOW_SEC = 300;

export type VerifyWebhookSignatureResult = { valid: true } | { valid: false; reason: string };

export function verifyWebhookSignature(opts: {
  /** The raw request body as XKOVA sent it. Byte-for-byte sensitive. */
  rawBody: string;
  /** Value of the `XKOVA-Webhook-Signature` request header. */
  header: string;
  /** Endpoint secret; rotate via /v1/webhook-endpoints/{id}/rotate. */
  secret: string;
  /** Override clock for tests; defaults to Date.now(). */
  now?: () => number;
  /** Override tolerance window; default 300s. */
  toleranceSec?: number;
}): VerifyWebhookSignatureResult {
  const parsed = parseHeader(opts.header);
  if (!parsed) return { valid: false, reason: 'malformed_header' };

  const tolerance = opts.toleranceSec ?? REPLAY_WINDOW_SEC;
  const nowSec = Math.floor((opts.now?.() ?? Date.now()) / 1000);
  if (Math.abs(nowSec - parsed.timestampSec) > tolerance) {
    return { valid: false, reason: 'timestamp_outside_tolerance' };
  }

  const expectedHex = createHmac('sha256', opts.secret)
    .update(`${parsed.timestampSec}.${opts.rawBody}`)
    .digest('hex');
  const expected = Buffer.from(expectedHex, 'hex');

  for (const v1 of parsed.v1Hexes) {
    const candidate = Buffer.from(v1, 'hex');
    if (candidate.length !== expected.length) continue;
    if (timingSafeEqual(candidate, expected)) return { valid: true };
  }
  return { valid: false, reason: 'no_signature_match' };
}

function parseHeader(header: string): {
  timestampSec: number;
  v1Hexes: string[];
} | null {
  const parts = header.split(',').map((s) => s.trim());
  let t: number | null = null;
  const v1s: string[] = [];
  for (const p of parts) {
    const eq = p.indexOf('=');
    if (eq < 0) return null;
    const key = p.slice(0, eq);
    const val = p.slice(eq + 1);
    if (key === 't') {
      const n = Number.parseInt(val, 10);
      if (!Number.isFinite(n) || n <= 0) return null;
      t = n;
    } else if (key === 'v1') {
      if (!/^[0-9a-f]{64}$/.test(val)) return null;
      v1s.push(val);
    }
  }
  if (t === null || v1s.length === 0) return null;
  return { timestampSec: t, v1Hexes: v1s };
}
