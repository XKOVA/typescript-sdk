import { describe, expect, it } from 'vitest';
import { XKOVAClient } from '../client';

describe('contact search pagination transport', () => {
  it('retains the body, options and encoded cursor across pages', async () => {
    const calls: { url: URL; init: RequestInit }[] = [];
    const controller = new AbortController();
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_contacts',
      fetchImpl: async (input, init = {}) => {
        calls.push({ url: new URL(String(input)), init });
        return Response.json({ data: [], has_more: false, next_cursor: null });
      },
    });
    const body = { account_holder_id: 'ah_controlled', email: 'contact@example.test' };
    const pageKeys = ['first-contact-search', 'next-contact-search'] as const;
    await client.contacts.search(body, { idempotencyKey: pageKeys[0], signal: controller.signal });
    await client.contacts.search(
      body,
      { idempotencyKey: pageKeys[1], signal: controller.signal },
      { cursor: 'next+/=&?', limit: 7 },
    );
    expect(calls).toHaveLength(2);
    expect(calls[0]!.url.search).toBe('');
    expect(calls[1]!.url.pathname).toBe('/v1/contacts/search');
    expect(calls[1]!.url.searchParams.get('cursor')).toBe('next+/=&?');
    expect(calls[1]!.url.searchParams.get('limit')).toBe('7');
    for (const [index, { init }] of calls.entries()) {
      expect(init.method).toBe('POST');
      expect(JSON.parse(String(init.body))).toEqual(body);
      expect(new Headers(init.headers).get('idempotency-key')).toBe(pageKeys[index]);
      expect(init.signal).toBe(controller.signal);
    }
  });
});
