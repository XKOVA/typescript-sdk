import { describe, expect, it } from 'vitest';

import { generateIdempotencyKey, withIdempotency } from './idempotency';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

describe('generateIdempotencyKey', () => {
  it('returns a UUID v4', () => {
    const key = generateIdempotencyKey();
    expect(key).toMatch(UUID_V4);
  });

  it('returns a unique value on each call', () => {
    const a = generateIdempotencyKey();
    const b = generateIdempotencyKey();
    expect(a).not.toBe(b);
  });
});

describe('withIdempotency', () => {
  it('returns matching key + headers object for fetch init spread', () => {
    const { key, headers } = withIdempotency();
    expect(key).toMatch(UUID_V4);
    expect(headers).toEqual({ 'Idempotency-Key': key });
  });

  it('returns a fresh key on each call (no caller leakage)', () => {
    const a = withIdempotency();
    const b = withIdempotency();
    expect(a.key).not.toBe(b.key);
  });

  it('doubles as XKOVAMutationOptions: idempotencyKey mirrors key (the client-opts shape)', () => {
    // Passing the helper result as mutation options must reuse the same key.
    const opts = withIdempotency();
    expect(opts.idempotencyKey).toBe(opts.key);
    expect(opts.headers['Idempotency-Key']).toBe(opts.idempotencyKey);
  });
});
