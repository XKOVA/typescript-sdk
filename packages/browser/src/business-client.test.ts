import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createMemberClient,
  createMemberActionReference,
  MemberBffError,
  type MemberClient,
} from './index';

function harness(reply: (path: string, init: RequestInit) => Response | Promise<Response>) {
  const calls: Array<{ path: string; init: RequestInit }> = [];
  const fetcher = vi.fn(async (url: string | URL | Request, init: RequestInit = {}) => {
    const path = String(url);
    if (path.endsWith('/auth/csrf')) {
      const expiry = Math.floor(Date.now() / 1000) + 600;
      return Response.json({
        csrf_token: `xkv1.${expiry}.${'n'.repeat(24)}.${'m'.repeat(43)}`,
        expires_at: new Date(expiry * 1000).toISOString(),
      });
    }
    calls.push({ path, init });
    return reply(path, init);
  });
  return { client: createMemberClient({ fetch: fetcher }), calls, fetcher };
}

afterEach(() => vi.useRealTimers());

describe('reviewed member business BFF operations', () => {
  it('creates unique opaque references with a bounded creation time and rejects malformed paths before HTTP', () => {
    const now = Date.now();
    vi.spyOn(Date, 'now').mockReturnValue(now);
    const first = createMemberActionReference();
    const second = createMemberActionReference();
    expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(first).not.toBe(second);
    expect(Buffer.from(first, 'base64url').readUIntBE(0, 6)).toBe(now);
    const subject = harness(() => {
      throw new Error('HTTP must not run');
    });
    expect(() => subject.client.getActionDraft('../other')).toThrow('43 opaque');
    expect(subject.fetcher).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
  const operations: Array<[string, string, unknown, (client: MemberClient) => Promise<unknown>]> = [
    ['GET', '/enrollment', undefined, (c) => c.getEnrollment()],
    [
      'POST',
      '/enrollment',
      { terms_version: 'account-terms-v1' },
      (c) => c.acceptEnrollment({ terms_version: 'account-terms-v1' }),
    ],
    ['GET', '/actions/readiness', undefined, (c) => c.getActionReadiness()],
    ['GET', '/recipient-context', undefined, (c) => c.getRecipientContext()],
    ['GET', '/contacts', undefined, (c) => c.listContacts()],
    [
      'POST',
      '/contacts',
      { display_name: 'Recipient', email: 'member@example.test' },
      (c) => c.createContact({ display_name: 'Recipient', email: 'member@example.test' }),
    ],
    [
      'PATCH',
      '/contacts/ct_1',
      { email: 'member@example.test' },
      (c) => c.updateContact('ct_1', { email: 'member@example.test' }),
    ],
    ['DELETE', '/contacts/ct_1', undefined, (c) => c.deleteContact('ct_1')],
    [
      'POST',
      '/payments/quote',
      { recipient_address: '0x123', amount: '1.00' },
      (c) => c.quotePayment({ recipient_address: '0x123', amount: '1.00' }),
    ],
    [
      'POST',
      '/member-actions/drafts',
      { kind: 'send', recipient_address: '0x123', amount: '1.00', reference: 'r'.repeat(43) },
      (c) =>
        c.saveActionDraft('r'.repeat(43), {
          kind: 'send',
          recipient_address: '0x123',
          amount: '1.00',
        }),
    ],
    ['GET', '/payments/pay_1', undefined, (c) => c.getPayment('pay_1')],
    ['GET', '/payments/pay_1/recovery', undefined, (c) => c.getPaymentRecovery('pay_1')],
    ['POST', '/payments/pay_1/continue', undefined, (c) => c.continuePayment('pay_1')],
    [
      'POST',
      '/payments/pay_1/continue',
      { presentation: 'embedded' },
      (c) => c.continuePayment('pay_1', { presentation: 'embedded' }),
    ],
    [
      'POST',
      `/member-actions/drafts/${'r'.repeat(43)}/authorize`,
      { presentation: 'redirect' },
      (c) => c.authorizeActionDraft('r'.repeat(43), { presentation: 'redirect' }),
    ],
    ['POST', '/payments/pay_1/cancel', undefined, (c) => c.cancelPayment('pay_1')],
    [
      'POST',
      '/member-actions/drafts',
      {
        kind: 'escrow',
        recipient_ref: 'recipient@example.test',
        amount: '1.00',
        reference: 'r'.repeat(43),
      },
      (c) =>
        c.saveActionDraft('r'.repeat(43), {
          kind: 'escrow',
          recipient_ref: 'recipient@example.test',
          amount: '1.00',
        }),
    ],
    [
      'POST',
      '/payment-requests/create',
      { payer_email: 'payer@example.test', amount: '1.00', memo: 'Lunch' },
      (c) =>
        c.createPaymentRequest({
          payer_email: 'payer@example.test',
          amount: '1.00',
          memo: 'Lunch',
        }),
    ],
    ['GET', '/payment-requests/inbox', undefined, (c) => c.getPaymentRequestInbox()],
    [
      'POST',
      `/member-actions/drafts/${'r'.repeat(43)}/authorize`,
      undefined,
      (c) => c.authorizeActionDraft('r'.repeat(43)),
    ],
    [
      'GET',
      `/member-actions/drafts/${'r'.repeat(43)}`,
      undefined,
      (c) => c.getActionDraft('r'.repeat(43)),
    ],
    [
      'POST',
      '/payment-requests/pyr_1/decline',
      { reason: 'Duplicate' },
      (c) => c.declinePaymentRequest('pyr_1', { reason: 'Duplicate' }),
    ],
    [
      'POST',
      '/deposits',
      { amount: '1.00', scenario: 'success' },
      (c) => c.createDeposit({ amount: '1.00', scenario: 'success' }),
    ],
    ['GET', '/deposits/fnd_1', undefined, (c) => c.getDeposit('fnd_1')],
    [
      'POST',
      '/member-actions/drafts',
      { kind: 'withdraw', amount: '1.00', destination: 'savings', reference: 'r'.repeat(43) },
      (c) =>
        c.saveActionDraft('r'.repeat(43), {
          kind: 'withdraw',
          amount: '1.00',
          destination: 'savings',
        }),
    ],
    [
      'POST',
      '/withdrawals/finalize',
      { payment_id: 'pay_1' },
      (c) => c.finalizeWithdrawal({ payment_id: 'pay_1' }),
    ],
    ['GET', '/withdrawals/ofr_1', undefined, (c) => c.getWithdrawal('ofr_1')],
    ['GET', '/bank/savings', undefined, (c) => c.getSavingsBalance()],
    ['GET', '/bank/checking', undefined, (c) => c.getCheckingBalance()],
    ['GET', '/bank/transfers', undefined, (c) => c.listBankTransfers()],
    [
      'POST',
      '/bank/transfers',
      { direction: 'savings_to_checking', amount: '1.00' },
      (c) => c.createBankTransfer({ direction: 'savings_to_checking', amount: '1.00' }),
    ],
    ['GET', '/digital-balances', undefined, (c) => c.getDigitalBalances()],
    ['GET', '/payment-activity?limit=25', undefined, (c) => c.listPaymentActivity({ limit: 25 })],
    ['GET', '/consent-state', undefined, (c) => c.getConsentState()],
    [
      'POST',
      '/consent-state',
      { accepted: [{ policy_type: 'tos', version: '1', source: 'end_user_web' }] },
      (c) =>
        c.acceptConsents({
          accepted: [{ policy_type: 'tos', version: '1', source: 'end_user_web' }],
        }),
    ],
    ['GET', '/verification-context', undefined, (c) => c.getVerificationContext()],
    ['POST', '/receive-qr', { amount: '1.00' }, (c) => c.generateReceiveQr({ amount: '1.00' })],
  ];
  it.each(operations)(
    '%s %s uses one reviewed route and the same CSRF boundary',
    async (method, endpoint, input, invoke) => {
      const { client, calls } = harness(() => Response.json({ ok: true }));
      await invoke(client);
      expect(calls).toHaveLength(1);
      const { path, init } = calls[0]!;
      expect(path).toBe(`/api/member${endpoint}`);
      expect(init.method).toBe(method);
      expect(init.credentials).toBe('same-origin');
      expect(init.redirect).toBe('error');
      expect(init.cache).toBe('no-store');
      expect(input === undefined ? init.body : JSON.parse(String(init.body))).toEqual(input);
      const headers = new Headers(init.headers);
      expect(headers.has('x-xkova-member-csrf')).toBe(method !== 'GET');
      for (const name of [
        'authorization',
        'x-member-session-id',
        'x-account-holder-id',
        'x-oidc-id-token',
      ])
        expect(headers.has(name)).toBe(false);
    },
  );

  it('rejects path escapes and external destinations before transport', async () => {
    for (const bad of [
      '//external.example',
      '/\\external.example',
      '/path\nheader',
      '/path#fragment',
      'https://external.example',
    ]) {
      expect(() => createMemberClient({ endpoints: { actionDrafts: bad } })).toThrow();
    }
    const { client, calls } = harness(() => Response.json({}));
    expect(() => client.getPayment('../other')).toThrow();
    expect(() => client.getDeposit('fnd_1?other=1')).toThrow();
    expect(() =>
      client.createAccountCenterHandoff({ intent: 'security', return_path: '//other.example' }),
    ).toThrow();
    expect(calls).toHaveLength(0);
  });
  it('surfaces throttling and correlation without retrying a mutation', async () => {
    const { client, calls } = harness(() =>
      Response.json(
        { code: 'rate_limited', correlation_id: 'corr-1' },
        { status: 429, headers: { 'retry-after': '90' } },
      ),
    );
    await expect(client.authorizeActionDraft('r'.repeat(43))).rejects.toMatchObject({
      status: 429,
      code: 'rate_limited',
      correlationId: 'corr-1',
      retryAfter: '90',
      retryAfterSeconds: 90,
      message: 'Too many requests. Try again in 2 minutes.',
    });
    expect(calls).toHaveLength(1);
  });
  it('contains malformed error bodies and network details', async () => {
    const malformed = harness(() => Response.json(null, { status: 502 }));
    await expect(malformed.client.getPayment('pay_1')).rejects.toBeInstanceOf(MemberBffError);
    const network = harness(() => {
      throw new Error('private bearer value');
    });
    await expect(network.client.getPayment('pay_1')).rejects.toMatchObject({
      status: 0,
      code: 'network_error',
    });
    expect(network.calls).toHaveLength(1);
  });
});

describe('completion is read-only, bounded, and exact', () => {
  it('waits for funding by its ID without repeating a funding mutation', async () => {
    vi.useFakeTimers();
    const { client, calls } = harness(() =>
      Response.json({
        id: 'fnd_1',
        state: calls.length === 1 ? 'pending_issuance' : 'settled',
        amount: '100.00',
      }),
    );
    const pending = client.waitForDeposit('fnd_1');
    await vi.advanceTimersByTimeAsync(2000);
    await expect(pending).resolves.toMatchObject({ id: 'fnd_1', state: 'settled' });
    expect(calls.every((call) => call.init.method === 'GET')).toBe(true);
    expect(calls).toHaveLength(2);
  });
  it('stops waiting for wallet readiness on a halted monitoring status', async () => {
    vi.useFakeTimers();
    const wallet = (monitoring_status: string) => ({
      id: 'wal_1',
      address: '0x0000000000000000000000000000000000000001',
      chain: { kind: 'evm', ref: '43113' },
      monitoring_status,
    });
    const { client, calls } = harness(() =>
      Response.json({
        status: 'provisioning',
        wallets: [wallet(calls.length === 1 ? 'pending_live' : 'halted')],
      }),
    );
    const pending = client.waitForWalletReadiness().catch((error) => error);
    await vi.advanceTimersByTimeAsync(2000);
    expect(await pending).toMatchObject({ code: 'operation_halted' });
    expect(calls).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls).toHaveLength(2);
  });
  it('keeps waiting for wallet readiness through progress and unknown statuses', async () => {
    vi.useFakeTimers();
    const statuses = ['pending_live', 'reindexing_v2', 'ready'];
    const { client, calls } = harness(() => {
      const monitoring_status = statuses[calls.length - 1] ?? 'ready';
      return Response.json({
        status: monitoring_status === 'ready' ? 'ready' : 'provisioning',
        wallets: [
          {
            id: 'wal_1',
            address: '0x0000000000000000000000000000000000000001',
            chain: { kind: 'evm', ref: '43113' },
            monitoring_status,
          },
        ],
      });
    });
    const pending = client.waitForWalletReadiness();
    await vi.advanceTimersByTimeAsync(4000);
    await expect(pending).resolves.toMatchObject({ status: 'ready' });
    expect(calls).toHaveLength(3);
  });
  describe('chain-scoped wallet readiness', () => {
    const wallet = (ref: string, monitoring_status: string, state = 'active') => ({
      id: `wal_${ref}`,
      address: '0x0000000000000000000000000000000000000001',
      chain: { kind: 'evm', ref },
      monitoring_status,
      state,
    });
    const entry = (ref: string, monitoring_status: string, ready: boolean) => ({
      wallet_id: `wal_${ref}`,
      chain: { kind: 'evm', ref },
      ready,
      monitoring_status,
    });

    it('resolves at once for a ready chain while another chain is halted', async () => {
      const { client, calls } = harness(() =>
        Response.json({
          status: 'provisioning',
          wallets: [wallet('43113', 'ready'), wallet('84532', 'halted')],
          chains: [entry('43113', 'ready', true), entry('84532', 'halted', false)],
        }),
      );
      await expect(client.waitForChainWalletReadiness('43113')).resolves.toMatchObject({
        status: 'provisioning',
      });
      expect(calls).toHaveLength(1);
      // The aggregate waiter keeps its documented behaviour for the same read.
      await expect(client.waitForWalletReadiness()).rejects.toMatchObject({
        code: 'operation_halted',
      });
    });

    it('derives chain readiness from wallets when the application does not forward chains', async () => {
      const { client } = harness(() =>
        Response.json({
          status: 'provisioning',
          wallets: [wallet('43113', 'ready'), wallet('84532', 'halted')],
        }),
      );
      await expect(client.waitForChainWalletReadiness('43113')).resolves.toMatchObject({
        status: 'provisioning',
      });
    });

    it('keeps reading through a self-clearing halt on the requested chain', async () => {
      vi.useFakeTimers();
      const sequence = ['halted', 'catching_up', 'ready'];
      const { client, calls } = harness(() => {
        const status = sequence[calls.length - 1] ?? 'ready';
        return Response.json({
          status: 'provisioning',
          wallets: [wallet('43113', status), wallet('84532', 'halted')],
          chains: [entry('43113', status, status === 'ready'), entry('84532', 'halted', false)],
        });
      });
      const pending = client.waitForChainWalletReadiness('43113');
      await vi.advanceTimersByTimeAsync(4000);
      await expect(pending).resolves.toMatchObject({ status: 'provisioning' });
      expect(calls).toHaveLength(3);
    });

    it('does not treat a decommissioned wallet or a missing chain as ready', async () => {
      vi.useFakeTimers();
      const { client } = harness(() =>
        Response.json({
          status: 'ready',
          wallets: [wallet('43113', 'ready', 'decommissioned'), wallet('84532', 'ready')],
        }),
      );
      const decommissioned = client
        .waitForChainWalletReadiness('43113', { timeoutMs: 4000, intervalMs: 2000 })
        .catch((error) => error);
      const missing = client
        .waitForChainWalletReadiness('8453', { timeoutMs: 4000, intervalMs: 2000 })
        .catch((error) => error);
      await vi.advanceTimersByTimeAsync(5000);
      expect(await decommissioned).toMatchObject({ code: 'operation_pending' });
      expect(await missing).toMatchObject({ code: 'operation_pending' });
    });

    it('reports a still-halted requested chain as halted when the bound expires', async () => {
      vi.useFakeTimers();
      const { client } = harness(() =>
        Response.json({
          status: 'provisioning',
          wallets: [wallet('43113', 'halted')],
          chains: [entry('43113', 'halted', false)],
        }),
      );
      const pending = client
        .waitForChainWalletReadiness('43113', { timeoutMs: 4000, intervalMs: 2000 })
        .catch((error) => error);
      await vi.advanceTimersByTimeAsync(5000);
      expect(await pending).toMatchObject({ code: 'operation_halted' });
    });

    it('rejects a malformed chain reference before HTTP', async () => {
      const { client, fetcher } = harness(() => Response.json({}));
      await expect(client.waitForChainWalletReadiness('../43113')).rejects.toBeInstanceOf(
        TypeError,
      );
      expect(fetcher).not.toHaveBeenCalled();
    });
  });
  it('stops on a mismatched operation, without treating it as settled', async () => {
    const { client } = harness(() => Response.json({ id: 'fnd_other', state: 'settled' }));
    await expect(client.waitForDeposit('fnd_1')).rejects.toMatchObject({
      code: 'invalid_response',
    });
  });
  it('reports pending instead of finalizing an unconfirmed payment', async () => {
    vi.useFakeTimers();
    const { client, calls } = harness(() =>
      Response.json({ id: 'pay_1', status_canonical: 'pending' }),
    );
    const pending = client.completeWithdrawal('pay_1').catch((error) => error);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(await pending).toMatchObject({ code: 'operation_pending' });
    expect(calls.every((call) => call.init.method === 'GET')).toBe(true);
    const count = calls.length;
    await vi.advanceTimersByTimeAsync(120_000);
    expect(calls).toHaveLength(count);
  });
  it('does not settle a failed transfer', async () => {
    const { client, calls } = harness(() =>
      Response.json({
        id: 'pay_1',
        status_canonical: 'failed',
        failure_reason_code: 'chain_revert',
      }),
    );
    await expect(client.completeWithdrawal('pay_1')).rejects.toMatchObject({
      code: 'chain_revert',
    });
    expect(calls).toHaveLength(1);
  });
  it('does not treat accepted settlement as completion and returns actual credited amount', async () => {
    vi.useFakeTimers();
    const { client, calls } = harness((path) =>
      Response.json(
        path.endsWith('/payments/pay_1')
          ? { id: 'pay_1', status_canonical: 'success' }
          : {
              id: 'ofr_1',
              state: calls.length < 4 ? 'awaiting_institution_credit' : 'settled',
              amount: '9.50',
              currency: 'USD',
            },
        { status: path.endsWith('/finalize') ? 202 : 200 },
      ),
    );
    const phases: string[] = [];
    const pending = client.completeWithdrawal('pay_1', { onPhase: (phase) => phases.push(phase) });
    await vi.advanceTimersByTimeAsync(2000);
    await expect(pending).resolves.toMatchObject({ id: 'ofr_1', state: 'settled', amount: '9.50' });
    expect(calls.map((call) => call.init.method)).toEqual(['GET', 'POST', 'GET', 'GET']);
    expect(phases).toEqual(['confirming', 'crediting']);
  });
  it('cancels the poll on unmount and does not retry a 429', async () => {
    vi.useFakeTimers();
    const { client, calls } = harness(() =>
      Response.json({ id: 'pay_1', status_canonical: 'pending' }),
    );
    const abort = new AbortController();
    const pending = client.waitForPayment('pay_1', { signal: abort.signal }).catch((e) => e);
    await vi.advanceTimersByTimeAsync(1);
    abort.abort();
    expect((await pending).name).toBe('AbortError');
    await vi.advanceTimersByTimeAsync(5000);
    expect(calls).toHaveLength(1);
    const throttled = harness(() =>
      Response.json({ code: 'rate_limited' }, { status: 429, headers: { 'retry-after': '20' } }),
    );
    await expect(throttled.client.waitForPayment('pay_1')).rejects.toMatchObject({ status: 429 });
    expect(throttled.calls).toHaveLength(1);
  });
});

describe('authorization presentation option (additive)', () => {
  it('sends no body without options and refuses an unknown presentation before HTTP', async () => {
    const plain = harness(() => Response.json({ authorization_url: 'https://x.example/a' }));
    await plain.client.authorizeActionDraft('r'.repeat(43));
    expect(plain.calls[0]!.init.body).toBeUndefined();
    const subject = harness(() => {
      throw new Error('HTTP must not run');
    });
    expect(() =>
      subject.client.continuePayment('pay_1', { presentation: 'popup' as never }),
    ).toThrow('presentation');
    expect(subject.calls).toHaveLength(0);
  });

  it('returns the embedded branch typed, without a cast', async () => {
    const drawer = {
      url: 'https://member-login.example.test/embedded/action/xfr_x',
      nonce: 'n'.repeat(43),
      origins: ['https://member-login.example.test', 'https://sign.example.test'],
      resource: { type: 'payment' as const, id: 'pay_1' },
      expiresAt: new Date().toISOString(),
    };
    const { client } = harness(() =>
      Response.json({
        presentation: 'embedded',
        drawer,
        return_path: '/pay?done=1',
        resource: { type: 'payment', id: 'pay_1' },
      }),
    );
    const started = await client.continuePayment('pay_1', { presentation: 'embedded' });
    if ('drawer' in started) expect(started.drawer.url).toBe(drawer.url);
    else expect.fail('expected the embedded branch');
  });
});
