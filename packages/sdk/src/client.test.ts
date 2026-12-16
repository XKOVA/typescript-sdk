import { describe, expect, it, vi } from 'vitest';

import { XKOVA_IDENTITY_HEADERS, XKOVAClient } from './client';
import { XKOVAApiError } from './errors';

interface FetchCall { url: string; init: RequestInit }

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function recordingFetch(body: unknown = {}): { calls: FetchCall[]; fetchImpl: typeof fetch } {
  const calls: FetchCall[] = [];
  return {
    calls,
    fetchImpl: async (input, init = {}) => {
      calls.push({ url: String(input), init });
      return jsonResponse(body);
    },
  };
}

const headers = (call: FetchCall) => new Headers(call.init.headers);

describe('XKOVAClient customer publication surface', () => {
  it('rejects base URLs that could disclose bearer or signing credentials', () => {
    for (const baseUrl of [
      'http://api.xkova.com',
      'http://localhost.example.test',
      'http://127.0.0.1.example.test',
      'ftp://api.xkova.com',
      'https://user:password@api.xkova.com',
      'https://api.xkova.com?redirect=attacker',
      'https://api.xkova.com#fragment',
      'https://api.xkova.com/unreviewed-proxy',
    ]) {
      expect(() => XKOVAClient.forTenant({ baseUrl, apiKey: 'xkv_test_secret' })).toThrow();
    }
    expect(() =>
      XKOVAClient.forTenant({ baseUrl: 'http://localhost:4000/v1/', apiKey: 'xkv_test_local' }),
    ).not.toThrow();
  });

  it.each(['localhost', '127.0.0.1'])('calls a local API on %s', async (host) => {
    const { calls, fetchImpl } = recordingFetch({ data: [] });
    const client = XKOVAClient.forTenant({
      baseUrl: `http://${host}:4000`, apiKey: 'xkv_test_local', fetchImpl,
    });
    await client.chains.listAvailable();
    expect(calls[0]?.url).toBe(`http://${host}:4000/v1/chains/available`);
  });

  it('uses tenant bearer auth and normalizes the versioned base URL', async () => {
    const { calls, fetchImpl } = recordingFetch({ data: [] });
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://sandbox-api.xkova.com/v1/', apiKey: 'xkv_test_example', fetchImpl,
    });
    await client.chains.listAvailable();
    expect(calls[0]?.url).toBe('https://sandbox-api.xkova.com/v1/chains/available');
    expect(headers(calls[0]!).get('Authorization')).toBe('Bearer xkv_test_example');
  });

  it('serializes array query values and omits nullish values', async () => {
    const { calls, fetchImpl } = recordingFetch({ data: [], pagination: {} });
    const client = XKOVAClient.forTenant({ baseUrl: 'https://api.xkova.com', apiKey: 'key', fetchImpl });
    await client.payments.list({ ids: ['pay-a', 'pay-b'], fields: ['id', 'amount'], cursor: null } as never);
    const url = new URL(calls[0]!.url);
    expect(url.searchParams.get('ids')).toBe('pay-a,pay-b');
    expect(url.searchParams.get('fields')).toBe('id,amount');
    expect(url.searchParams.has('cursor')).toBe(false);
  });

  it('forwards the opt-in step plan include only when the caller passes it', async () => {
    const { calls, fetchImpl } = recordingFetch({});
    const client = XKOVAClient.forTenant({ baseUrl: 'https://api.xkova.com', apiKey: 'key', fetchImpl });
    await client.treasury.getRevenueChange('rtc_a');
    await client.treasury.getRevenueChange('rtc_a', { include: ['step_plan'] });
    await client.tokenization.getOperation('ctk_a', 'tkop_b');
    await client.tokenization.getOperation('ctk_a', 'tkop_b', undefined, { include: ['step_plan'] });
    await client.treasury.getTransfer('trf_a', { include: ['step_plan'] });
    const urls = calls.map((call) => new URL(call.url));
    expect(urls.map((url) => url.pathname)).toEqual([
      '/v1/treasury/revenue-changes/rtc_a',
      '/v1/treasury/revenue-changes/rtc_a',
      '/v1/tokenization/tokens/ctk_a/operations/tkop_b',
      '/v1/tokenization/tokens/ctk_a/operations/tkop_b',
      '/v1/treasury/transfers/trf_a',
    ]);
    // A caller that passes nothing sends nothing.
    expect(urls[0]!.search).toBe('');
    expect(urls[2]!.search).toBe('');
    expect(urls[1]!.searchParams.get('include')).toBe('step_plan');
    expect(urls[3]!.searchParams.get('include')).toBe('step_plan');
    expect(urls[4]!.searchParams.get('include')).toBe('step_plan');
  });

  it('maps required payment-request approval context to headers and encodes path IDs', async () => {
    const { calls, fetchImpl } = recordingFetch({});
    const client = XKOVAClient.forTenant({ baseUrl: 'https://api.xkova.com', apiKey: 'key', fetchImpl });
    await client.paymentRequests.approve(
      'request/with space',
      { senderWalletId: 'wallet-1', accountHolderId: 'holder-1' },
      { idempotencyKey: 'idem-approval' },
    );
    expect(calls[0]?.url).toContain('/payment-requests/request%2Fwith%20space/approve');
    expect(headers(calls[0]!).get('X-Sender-Wallet-Id')).toBe('wallet-1');
    expect(headers(calls[0]!).get('X-Account-Holder-Id')).toBe('holder-1');
    expect(headers(calls[0]!).get('Idempotency-Key')).toBe('idem-approval');
  });

  it('sends only the opaque member-session header when explicitly supplied', async () => {
    const { calls, fetchImpl } = recordingFetch({});
    const client = XKOVAClient.forTenant({ baseUrl: 'https://api.xkova.com', apiKey: 'key', fetchImpl });
    await client.payments.create({} as never, { idempotencyKey: 'without-context' });
    await client.payments.create({} as never, {
      idempotencyKey: 'with-context', memberSessionId: '00000000-0000-4000-8000-000000000001',
      memberAuthPublishableKey: `xkova_pk_sandbox_${'p'.repeat(24)}`,
    });
    expect(headers(calls[0]!).has('X-OIDC-ID-Token')).toBe(false);
    expect(headers(calls[0]!).has('X-End-User-Id')).toBe(false);
    expect(headers(calls[1]!).get('X-Member-Session-Id')).toBe('00000000-0000-4000-8000-000000000001');
    expect(headers(calls[1]!).get('X-XKOVA-Publishable-Key')).toBe(
      `xkova_pk_sandbox_${'p'.repeat(24)}`,
    );
    expect(headers(calls[1]!).has('X-OIDC-ID-Token')).toBe(false);
    expect(headers(calls[1]!).has('X-End-User-Id')).toBe(false);
  });

  it('does not leak optional ramp headers into ordinary requests', async () => {
    const { calls, fetchImpl } = recordingFetch({});
    const client = XKOVAClient.forTenant({ baseUrl: 'https://api.xkova.com', apiKey: 'key', fetchImpl });
    await client.ramps.createFunding({} as never, { idempotencyKey: 'ramp-1' });
    expect(headers(calls[0]!).has('x-ramp-profile')).toBe(false);
    expect(headers(calls[0]!).has('X-Sandbox-Scenario')).toBe(false);
  });

  it('funds a sandbox wallet through the normal dUSDC funding operation', async () => {
    const { calls, fetchImpl } = recordingFetch({ id: 'funding-1' });
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://api.xkova.com',
      apiKey: 'key',
      fetchImpl,
    });
    await client.ramps.fundSandboxWallet(
      {
        account_holder_id: 'holder-1',
        fiat_amount: '25.00',
        fiat: 'USD',
        chain: { kind: 'evm', chain_id: 84532 },
        destination_address: `0x${'ab'.repeat(20)}`,
        source_bank_account_id: 'source-bank-1',
        pool_bank_account_id: 'pool-bank-1',
      } as never,
      { idempotencyKey: 'sandbox-funding-1' },
    );

    expect(calls[0]?.url).toBe('https://api.xkova.com/v1/funding-requests');
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual(
      expect.objectContaining({
        stablecoin: 'dUSDC',
        fiat_amount: '25.00',
        chain: { kind: 'evm', chain_id: 84532 },
      }),
    );
    expect(headers(calls[0]!).get('Idempotency-Key')).toBe('sandbox-funding-1');
    expect(headers(calls[0]!).has('x-ramp-profile')).toBe(false);
  });

  it('binds self operations to opaque member-session context without an account-holder selector', async () => {
    const { calls, fetchImpl } = recordingFetch({ data: [] });
    const client = XKOVAClient.forTenant({ baseUrl: 'https://api.xkova.com', apiKey: 'key', fetchImpl });
    await client.accountHolders.selfBalance({
      memberSessionId: '00000000-0000-4000-8000-000000000001',
      memberAuthPublishableKey: `xkova_pk_sandbox_${'p'.repeat(24)}`,
    });
    expect(calls[0]?.url).toBe('https://api.xkova.com/v1/account-holders/self/balance');
    expect(headers(calls[0]!).get('X-Member-Session-Id')).toBe('00000000-0000-4000-8000-000000000001');
    expect(headers(calls[0]!).get('X-XKOVA-Publishable-Key')).toBe(
      `xkova_pk_sandbox_${'p'.repeat(24)}`,
    );
    expect(headers(calls[0]!).has('X-OIDC-ID-Token')).toBe(false);
  });

  it('applies the configured timeout to transport calls', async () => {
    vi.useFakeTimers();
    try {
      const fetchImpl: typeof fetch = async (_input, init = {}) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => reject(init.signal?.reason), { once: true });
        });
      const client = XKOVAClient.forTenant({
        baseUrl: 'https://api.xkova.com', apiKey: 'key', timeoutMs: 25, fetchImpl,
      });
      const request = client.chains.listAvailable();
      await vi.advanceTimersByTimeAsync(25);
      await expect(request).rejects.toMatchObject({ name: 'TimeoutError' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('throws the typed XKOVA error envelope', async () => {
    const fetchImpl: typeof fetch = async () =>
      jsonResponse({ code: 'forbidden', message: 'denied', correlation_id: 'corr-1' }, 403);
    const client = XKOVAClient.forTenant({ baseUrl: 'https://api.xkova.com', apiKey: 'key', fetchImpl });
    await expect(client.chains.listAvailable()).rejects.toMatchObject({
      code: 'forbidden', status: 403, correlationId: 'corr-1',
    } satisfies Partial<XKOVAApiError>);
  });

  it('does not publish partner, operator, or direct member-auth constructors and namespaces', () => {
    const constructors = XKOVAClient as unknown as Record<string, unknown>;
    const client = XKOVAClient.forTenant({ baseUrl: 'https://api.xkova.com', apiKey: 'key' }) as unknown as Record<string, unknown>;
    expect(constructors['forPartner']).toBeUndefined();
    expect(constructors['forOperator']).toBeUndefined();
    expect(client['operator']).toBeUndefined();
    expect(client['memberAuth']).toBeUndefined();
  });
});

describe('tenant-only client', () => {
  function recorder() {
    const sent: Headers[] = [];
    const fetchImpl: typeof fetch = async (_input, init = {}) => {
      sent.push(new Headers(init.headers));
      return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
    };
    return { sent, fetchImpl };
  }

  it('sends only tenant credentials on an ordinary call', async () => {
    const { sent, fetchImpl } = recorder();
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://api.xkova.com',
      apiKey: 'key',
      fetchImpl,
      tenantOnly: true,
    });
    await client.requestJson({ method: 'GET', path: '/payments' });
    for (const name of XKOVA_IDENTITY_HEADERS) expect(sent[0]!.has(name)).toBe(false);
    expect(sent[0]!.get('Authorization')).toBe('Bearer key');
  });

  it.each([...XKOVA_IDENTITY_HEADERS])('refuses %s before sending', async (name) => {
    const { sent, fetchImpl } = recorder();
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://api.xkova.com',
      apiKey: 'key',
      fetchImpl,
      tenantOnly: true,
    });
    await expect(
      client.requestJson({ method: 'GET', path: '/payments', headers: { [name]: 'x' } }),
    ).rejects.toThrow(TypeError);
    expect(sent).toHaveLength(0);
  });

  it('still lets an ordinary tenant client pass an explicit member context', async () => {
    const { sent, fetchImpl } = recorder();
    const client = XKOVAClient.forTenant({ baseUrl: 'https://api.xkova.com', apiKey: 'key', fetchImpl });
    await client.requestJson({
      method: 'GET',
      path: '/payments',
      headers: { 'X-Account-Holder-Id': 'ah_1' },
    });
    expect(sent[0]!.get('X-Account-Holder-Id')).toBe('ah_1');
  });
});

