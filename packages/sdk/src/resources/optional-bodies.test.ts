import { expect, it } from 'vitest';
import { XKOVAClient } from '../client';

it('forwards optional policy bodies without moving existing mutation options', async () => {
  const calls: { url: URL; init: RequestInit }[] = [];
  const signal = new AbortController().signal;
  const client = XKOVAClient.forTenant({
    baseUrl: 'https://sandbox-api.xkova.com',
    apiKey: 'xkv_test_bodies',
    fetchImpl: async (input, init = {}) => {
      calls.push({ url: new URL(String(input)), init });
      return Response.json({
        status: 'pending_approval',
        pending_approval_request_id: 'apr_controlled',
      });
    },
  });
  for (const method of ['disableAccessRegistry', 'pause', 'unpause'] as const) {
    await client.tokenization[method]('token/one', { idempotencyKey: `${method}-default`, signal });
    const idempotencyKey = `${method}-body`;
    await client.tokenization[method]('token/one', { idempotencyKey, signal }, { idempotencyKey });
  }
  await client.webhooks.rotateSecret('hook/one', { idempotencyKey: 'rotate-default', signal });
  await client.webhooks.rotateSecret(
    'hook/one',
    { idempotencyKey: 'rotate-body', signal },
    { overlap_sec: 120 },
  );
  expect(calls).toHaveLength(8);
  const methods = ['disableAccessRegistry', 'pause', 'unpause'];
  for (const [index, { url, init }] of calls.entries()) {
    expect(init.method).toBe('POST');
    expect(init.signal).toBe(signal);
    const bodyRequested = index % 2 === 1;
    const method = index < 6 ? methods[Math.floor(index / 2)] : 'rotate';
    expect(new Headers(init.headers).get('idempotency-key')).toBe(
      `${method}-${bodyRequested ? 'body' : 'default'}`,
    );
    expect(url.pathname).toContain(
      index < 6 ? '/tokenization/tokens/token%2Fone/' : '/webhook-endpoints/hook%2Fone/rotate',
    );
    if (!bodyRequested) expect(init.body).toBeUndefined();
    else
      expect(JSON.parse(String(init.body))).toEqual(
        index < 6 ? { idempotencyKey: `${method}-body` } : { overlap_sec: 120 },
      );
  }
});
