/** Reuse one key for every attempt of the same logical write. */

/**
 * Save the returned options before the first attempt. With the same key and
 * body, a retry returns the original result instead of creating another resource.
 *
 * ```ts
 * const opts = withIdempotency();
 * const created = await client.accountHolders.create(body, opts);
 * ```
 *
 * Without these options, the client generates a new key for each call.
 */
export function withIdempotency(): {
  key: string;
  /** Alias for `key` accepted by client mutation methods. */
  idempotencyKey: string;
  headers: { 'Idempotency-Key': string };
} {
  const key = generateIdempotencyKey();
  return { key, idempotencyKey: key, headers: { 'Idempotency-Key': key } };
}

/**
 * Supported Node runtimes use `crypto.randomUUID()`. Without it, this helper
 * uses a non-cryptographic generator. Do not use that path for production keys.
 */
export function generateIdempotencyKey(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return v4Fallback();
}

function v4Fallback(): string {
  const hex = '0123456789abcdef';
  const out: string[] = [];
  for (let i = 0; i < 36; i += 1) {
    if (i === 8 || i === 13 || i === 18 || i === 23) {
      out.push('-');
      continue;
    }
    if (i === 14) {
      out.push('4');
      continue;
    }
    if (i === 19) {
      out.push(hex[8 + Math.floor(Math.random() * 4)]!);
      continue;
    }
    out.push(hex[Math.floor(Math.random() * 16)]!);
  }
  return out.join('');
}
