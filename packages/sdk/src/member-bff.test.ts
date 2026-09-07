import { createHash, generateKeyPairSync, sign as signBytes } from 'node:crypto';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';

import {
  XKOVAMemberBffClient,
  assertXKOVAMemberRequestOrigin,
  createXKOVAMemberCsrfToken,
  generateXKOVAMemberOperationAttemptId,
  isDefinitiveXKOVASandboxDemoAdmissionFailure,
  projectXKOVAMemberSession,
  readXKOVAMemberCookie,
  readXKOVAMemberCallbackFlow,
  xkovaMemberFlowCookieName,
  serializeXKOVAMemberFlowCookie,
  serializeXKOVAMemberSessionCookie,
  verifyXKOVAMemberCsrfToken,
  type StoredXKOVAMemberSession,
  type XKOVAMemberAuthorizationTransaction,
  type XKOVAMemberAuthorizationTransactionStore,
  type XKOVAMemberProofExchangeTransaction,
  type XKOVAMemberProofExchangeTransactionStore,
  type XKOVAMemberSessionStore,
} from './member-bff';
import { XKOVAApiError } from './errors';

const SESSION_ID = '00000000-0000-4000-8000-000000000301';
const NEXT_SESSION_ID = '00000000-0000-4000-8000-000000000302';
const ACCOUNT_HOLDER_ID = 'ah_00000000000000000000000000000301';
const PUBLISHABLE_KEY = `xkova_pk_sandbox_${'a'.repeat(32)}`;
const OTHER_PUBLISHABLE_KEY = `xkova_pk_sandbox_${'c'.repeat(32)}`;
const LIVE_PUBLISHABLE_KEY = `xkova_pk_production_${'b'.repeat(32)}`;
const PROOF = `header.${'p'.repeat(32)}.signature`;
const HOSTED_RESULT_CODE = 'r'.repeat(43);

interface AppData {
  readonly email: string;
}

class MemorySessionStore implements XKOVAMemberSessionStore<AppData> {
  readonly records = new Map<string, StoredXKOVAMemberSession<AppData>>();
  private readonly tails = new Map<string, Promise<void>>();
  failNextPut = false;
  commitThenFailNextPut = false;

  async put(reference: string, session: StoredXKOVAMemberSession<AppData>): Promise<void> {
    if (this.failNextPut) {
      this.failNextPut = false;
      throw new Error('simulated application-session store failure');
    }
    this.records.set(reference, session);
    if (this.commitThenFailNextPut) {
      this.commitThenFailNextPut = false;
      throw new Error('simulated lost session-store commit acknowledgement');
    }
  }

  async get(reference: string): Promise<StoredXKOVAMemberSession<AppData> | null> {
    return this.records.get(reference) ?? null;
  }

  async replace(reference: string, session: StoredXKOVAMemberSession<AppData>): Promise<void> {
    if (!this.records.has(reference)) throw new Error('missing session');
    this.records.set(reference, session);
  }

  async delete(reference: string): Promise<void> {
    this.records.delete(reference);
  }

  async runExclusive<T>(reference: string, work: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(reference) ?? Promise.resolve();
    let release!: () => void;
    const tail = new Promise<void>((resolve) => {
      release = resolve;
    });
    const queued = previous.then(() => tail);
    this.tails.set(reference, queued);
    await previous;
    try {
      return await work();
    } finally {
      release();
      if (this.tails.get(reference) === queued) this.tails.delete(reference);
    }
  }
}

class MemoryTransactionStore implements XKOVAMemberAuthorizationTransactionStore<AppData> {
  readonly records = new Map<string, XKOVAMemberAuthorizationTransaction<AppData>>();
  private readonly tails = new Map<string, Promise<void>>();
  commitThenFailCompletedReplace = false;
  failNextReplace = false;

  async put(
    stateHash: string,
    transaction: XKOVAMemberAuthorizationTransaction<AppData>,
  ): Promise<void> {
    this.records.set(stateHash, transaction);
  }

  async get(stateHash: string): Promise<XKOVAMemberAuthorizationTransaction<AppData> | null> {
    return this.records.get(stateHash) ?? null;
  }

  async replace(
    stateHash: string,
    transaction: XKOVAMemberAuthorizationTransaction<AppData>,
  ): Promise<void> {
    if (!this.records.has(stateHash)) throw new Error('missing authorization transaction');
    if (this.failNextReplace) {
      this.failNextReplace = false;
      throw new Error('simulated authorization-store replace failure');
    }
    this.records.set(stateHash, transaction);
    if (transaction.status === 'completed' && this.commitThenFailCompletedReplace) {
      this.commitThenFailCompletedReplace = false;
      throw new Error('simulated lost authorization-store commit acknowledgement');
    }
  }

  async delete(stateHash: string): Promise<void> {
    this.records.delete(stateHash);
  }

  async runExclusive<T>(stateHash: string, work: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(stateHash) ?? Promise.resolve();
    let release!: () => void;
    const tail = new Promise<void>((resolve) => {
      release = resolve;
    });
    const queued = previous.then(() => tail);
    this.tails.set(stateHash, queued);
    await previous;
    try {
      return await work();
    } finally {
      release();
      if (this.tails.get(stateHash) === queued) this.tails.delete(stateHash);
    }
  }
}

class MemoryProofExchangeStore implements XKOVAMemberProofExchangeTransactionStore<AppData> {
  readonly records = new Map<string, XKOVAMemberProofExchangeTransaction<AppData>>();
  private readonly tails = new Map<string, Promise<void>>();

  async put(
    exchangeHash: string,
    transaction: XKOVAMemberProofExchangeTransaction<AppData>,
  ): Promise<void> {
    if (this.records.has(exchangeHash)) throw new Error('duplicate proof exchange');
    this.records.set(exchangeHash, transaction);
  }

  async get(exchangeHash: string): Promise<XKOVAMemberProofExchangeTransaction<AppData> | null> {
    return this.records.get(exchangeHash) ?? null;
  }

  async replace(
    exchangeHash: string,
    transaction: XKOVAMemberProofExchangeTransaction<AppData>,
  ): Promise<void> {
    if (!this.records.has(exchangeHash)) throw new Error('missing proof exchange');
    this.records.set(exchangeHash, transaction);
  }

  async delete(exchangeHash: string): Promise<void> {
    this.records.delete(exchangeHash);
  }

  async runExclusive<T>(exchangeHash: string, work: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(exchangeHash) ?? Promise.resolve();
    let release!: () => void;
    const tail = new Promise<void>((resolve) => {
      release = resolve;
    });
    const queued = previous.then(() => tail);
    this.tails.set(exchangeHash, queued);
    await previous;
    try {
      return await work();
    } finally {
      release();
      if (this.tails.get(exchangeHash) === queued) this.tails.delete(exchangeHash);
    }
  }
}

function sessionResponse(sessionId = SESSION_ID, expiresIn = 3600): Record<string, unknown> {
  return {
    session_id: sessionId,
    refresh_token: `refresh_${'r'.repeat(40)}`,
    expires_in: expiresIn,
    member: {
      account_holder_id: ACCOUNT_HOLDER_ID,
      provider_subject: 'provider-subject-301',
    },
  };
}

function json(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('public sandbox demo admission', () => {
  async function setup() {
    const transactions = new MemoryTransactionStore();
    const expiry = new Date(Date.now() + 240_000).toISOString();
    const capability = 'd'.repeat(43);
    const admission = vi.fn<(...args: [RequestInfo | URL, RequestInit?]) => Promise<Response>>();
    const fetchImpl = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(url)).pathname;
      if (path === '/v1/member-auth/hosted/authorizations')
        return json({
          authorization_url: `https://member-login.example/authorize?transaction=${capability}`,
          expires_at: expiry,
        });
      if (path === '/v1/member-auth/hosted/authorizations/sandbox-demo')
        return admission(url, init);
      if (path === '/v1/member-auth/hosted/authorizations/exchange') return json(sessionResponse());
      throw new Error('Unexpected operation');
    });
    const options = {
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl,
    };
    const client = new XKOVAMemberBffClient(options);
    const start = await client.beginHostedAuthorization({
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/callback',
      transactionStore: transactions,
    });
    const callbackUrl = `https://app.example/callback?state=${start.state}&code=${HOSTED_RESULT_CODE}`;
    admission.mockImplementation(async () =>
      json({ redirect_url: callbackUrl, expires_at: expiry }),
    );
    return { client, options, transactions, start, admission, callbackUrl, expiry, capability };
  }

  it('uses the stored capability and normal one-time Hosted exchange, with no identity selector', async () => {
    const h = await setup();
    const result = await h.client.completeSandboxDemoAuthorization({
      state: h.start.state,
      transactionStore: h.transactions,
    });
    expect(result.callbackUrl).toBe(h.callbackUrl);
    const [url, init] = h.admission.mock.calls[0]!;
    expect(String(url)).toBe(
      'https://sandbox-api.xkova.com/v1/member-auth/hosted/authorizations/sandbox-demo',
    );
    expect(JSON.parse(String(init?.body))).toEqual({ transaction: h.capability });
    const headers = new Headers(init?.headers);
    expect(headers.get('authorization')).toBe('Bearer xkv_test_server-secret');
    expect(headers.get('x-xkova-publishable-key')).toBe(PUBLISHABLE_KEY);
    expect(init?.redirect).toBe('error');
    const established = await h.client.completeHostedAuthorization({
      callbackUrl: result.callbackUrl,
      expectedState: h.start.state,
      transactionStore: h.transactions,
      sessionStore: new MemorySessionStore(),
      applicationData: { email: 'demo@example.test' },
    });
    expect(established.session.accountHolderId).toBe(ACCOUNT_HOLDER_ID);
  });

  it('retains one transaction and idempotency key after an ambiguous response without automatic retries', async () => {
    const h = await setup();
    h.admission.mockRejectedValueOnce(new TypeError('fetch failed'));
    const input = { state: h.start.state, transactionStore: h.transactions };
    await expect(h.client.completeSandboxDemoAuthorization(input)).rejects.toThrow('fetch failed');
    expect(h.admission).toHaveBeenCalledTimes(1);
    await expect(h.client.completeSandboxDemoAuthorization(input)).resolves.toMatchObject({
      callbackUrl: h.callbackUrl,
    });
    const calls = h.admission.mock.calls.map(([, init]) => ({
      body: init?.body,
      key: new Headers(init?.headers).get('idempotency-key'),
    }));
    expect(calls[0]).toEqual(calls[1]);
    expect(calls[0]?.key).toMatch(/^sandbox-demo-/);
    expect(h.transactions.records.size).toBe(1);
  });

  it.each(['principal', 'application', 'origin'] as const)(
    'rejects a different %s before admission',
    async (field) => {
      const h = await setup();
      const options = {
        ...h.options,
        ...(field === 'principal'
          ? { apiKey: 'xkv_test_other' }
          : field === 'application'
            ? { publishableKey: OTHER_PUBLISHABLE_KEY }
            : { baseUrl: 'https://other.example' }),
      };
      await expect(
        new XKOVAMemberBffClient(options).completeSandboxDemoAuthorization({
          state: h.start.state,
          transactionStore: h.transactions,
        }),
      ).rejects.toThrow();
      expect(h.admission).not.toHaveBeenCalled();
    },
  );

  it('rejects production credentials before any admission call', async () => {
    const h = await setup();
    const client = new XKOVAMemberBffClient({
      ...h.options,
      apiKey: 'xkv_live_server-secret',
      publishableKey: LIVE_PUBLISHABLE_KEY,
    });
    await expect(
      client.completeSandboxDemoAuthorization({
        state: h.start.state,
        transactionStore: h.transactions,
      }),
    ).rejects.toThrow('sandbox');
    expect(h.admission).not.toHaveBeenCalled();
  });

  it.each(['callback', 'state', 'code', 'expiry'] as const)(
    'rejects a mismatched %s in an admission result',
    async (field) => {
      const h = await setup();
      const url = new URL(h.callbackUrl);
      if (field === 'callback') url.hostname = 'wrong.example';
      if (field === 'state') url.searchParams.set('state', 's'.repeat(43));
      if (field === 'code') url.searchParams.append('code', HOSTED_RESULT_CODE);
      h.admission.mockResolvedValueOnce(
        json({
          redirect_url: url.toString(),
          expires_at: field === 'expiry' ? new Date(Date.now() - 1000).toISOString() : h.expiry,
        }),
      );
      await expect(
        h.client.completeSandboxDemoAuthorization({
          state: h.start.state,
          transactionStore: h.transactions,
        }),
      ).rejects.toThrow();
      expect(h.transactions.records.size).toBe(1);
    },
  );

  it('keeps typed throttle errors and distinguishes a definitive denial from an ambiguous failure', async () => {
    const h = await setup();
    h.admission.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ code: 'rate_limited', message: 'Wait', correlation_id: 'corr-demo' }),
        { status: 429, headers: { 'retry-after': '17' } },
      ),
    );
    const error = await h.client
      .completeSandboxDemoAuthorization({ state: h.start.state, transactionStore: h.transactions })
      .catch((error: unknown) => error);
    expect(error).toMatchObject({
      code: 'rate_limited',
      status: 429,
      correlationId: 'corr-demo',
      retryAfter: '17',
    });
    expect(isDefinitiveXKOVASandboxDemoAdmissionFailure(error)).toBe(true);
    expect(isDefinitiveXKOVASandboxDemoAdmissionFailure(new TypeError('fetch failed'))).toBe(false);
    expect(
      isDefinitiveXKOVASandboxDemoAdmissionFailure(
        new XKOVAApiError({
          code: 'internal_error',
          message: 'Uncertain',
          status: 500,
          correlationId: 'corr-unknown',
        }),
      ),
    ).toBe(false);
  });
});

describe('member-bound business resources', () => {
  async function fixture(
    options: { expired?: boolean; status?: number; failureCode?: string } = {},
  ) {
    const store = new MemorySessionStore();
    const reference = 'm'.repeat(43);
    const expiresAt = Date.now() + 3_600_000;
    await store.put(reference, {
      sessionId: SESSION_ID,
      accountHolderId: ACCOUNT_HOLDER_ID,
      providerSubject: 'provider-subject-301',
      expiresAt: options.expired ? 1 : expiresAt,
      refreshToken: 'r'.repeat(43),
      applicationExpiresAt: expiresAt + 3_600_000,
      applicationData: { email: 'member@example.test' },
    });
    let currentId = SESSION_ID;
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input)).pathname;
      if (path.endsWith('/refresh')) {
        currentId = NEXT_SESSION_ID;
        return json(sessionResponse(currentId));
      }
      if (path.endsWith('/session')) {
        if (options.failureCode)
          return json(
            { code: options.failureCode, message: 'Rejected', correlation_id: 'corr-session' },
            401,
          );
        return json({
          session_id: currentId,
          account_holder_id: ACCOUNT_HOLDER_ID,
          provider_subject: 'provider-subject-301',
          expires_at: new Date(expiresAt).toISOString(),
        });
      }
      if (options.status)
        return new Response(
          JSON.stringify({
            code: options.status === 422 ? 'validation_failed' : 'rate_limited',
            message: 'Rejected',
            details: { field: 'amount' },
            correlation_id: 'corr-business',
          }),
          { status: options.status, headers: { 'retry-after': '30' } },
        );
      return json({ data: [], status: 'ready' });
    });
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl,
    });
    return { store, reference, fetchImpl, client };
  }

  it('uses only the rotated server-held session and exact application on all business calls', async () => {
    const { client, store, reference, fetchImpl } = await fixture({ expired: true });
    const bound = await client.resolveResources({ reference, sessionStore: store });
    expect(bound).not.toBeNull();
    await bound!.resources.self.walletReadiness();
    await bound!.resources.self.verification();
    await bound!.resources.self.sandboxBankingContext();
    await bound!.resources.self.avatar();
    await bound!.resources.ramps.listFunding({
      account_holder_id: bound!.resources.accountHolderId,
    });
    for (const [input, init] of fetchImpl.mock.calls.filter(
      ([input]) => !String(input).includes('/member-auth/'),
    )) {
      const headers = new Headers(init?.headers);
      expect(headers.get('authorization')).toBe('Bearer xkv_test_server-secret');
      expect(headers.get('x-member-session-id')).toBe(NEXT_SESSION_ID);
      expect(headers.get('x-xkova-publishable-key')).toBe(PUBLISHABLE_KEY);
      expect(headers.get('x-account-holder-id')).toBe(ACCOUNT_HOLDER_ID);
      expect(init).toMatchObject({ cache: 'no-store', redirect: 'error' });
      if (String(input).endsWith('/avatar')) expect(String(input)).toContain(ACCOUNT_HOLDER_ID);
    }
    expectTypeOf(bound!.resources).not.toHaveProperty('requestJson');
    expectTypeOf(bound!.resources).not.toHaveProperty('requestText');
  });

  it('rejects replacement authority before dispatching a typed mutation', async () => {
    const { client, store, reference, fetchImpl } = await fixture();
    const bound = await client.resolveResources({ reference, sessionStore: store });
    const calls = fetchImpl.mock.calls.length;
    if (!bound) throw new Error('Expected active session');
    await expect(
      bound.resources.payments.create({} as Parameters<typeof bound.resources.payments.create>[0], {
        memberSessionId: NEXT_SESSION_ID,
        memberAuthPublishableKey: OTHER_PUBLISHABLE_KEY,
      }),
    ).rejects.toThrow('cannot replace its session authority');
    expect(fetchImpl.mock.calls.length).toBe(calls);
    await expect(
      bound.resources.paymentRequests.approve('request', {
        accountHolderId: 'another-holder',
        senderWalletId: 'wallet',
      }),
    ).rejects.toThrow('cannot replace its session authority');
    expect(fetchImpl.mock.calls.length).toBe(calls);
  });

  it('carries the decline reason with the bound member identity and stable intent key', async () => {
    const { client, store, reference, fetchImpl } = await fixture();
    const bound = await client.resolveResources({ reference, sessionStore: store });
    await bound!.resources.paymentRequests.decline(
      'request',
      { reason: 'Not expected' },
      {
        idempotencyKey: 'decline-intent',
      },
    );
    const [input, init] = fetchImpl.mock.calls.at(-1)!;
    expect(String(input)).toMatch(/\/payment-requests\/request\/decline$/);
    expect(JSON.parse(String(init?.body))).toEqual({ reason: 'Not expected' });
    expect(new Headers(init?.headers).get('x-account-holder-id')).toBe(ACCOUNT_HOLDER_ID);
    expect(new Headers(init?.headers).get('idempotency-key')).toBe('decline-intent');
  });

  it.each([422, 429])(
    'preserves the typed %i error, details, correlation and retry hint',
    async (status) => {
      const { client, store, reference } = await fixture({ status });
      const bound = await client.resolveResources({ reference, sessionStore: store });
      await expect(
        bound!.resources.self.ensureWalletProvisioning({ idempotencyKey: 'same-intent' }),
      ).rejects.toMatchObject({
        status,
        details: { field: 'amount' },
        correlationId: 'corr-business',
        retryAfter: '30',
      });
      expect(await store.get(reference)).not.toBeNull();
    },
  );

  it('does not produce business authority for a revoked or missing session', async () => {
    const { client, store, reference, fetchImpl } = await fixture({
      failureCode: 'member_auth_session_revoked',
    });
    expect(await client.resolveResources({ reference, sessionStore: store })).toBeNull();
    expect(await client.resolveResources({ reference, sessionStore: store })).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('keeps the session when the principal or application is rejected', async () => {
    const { client, store, reference } = await fixture({ failureCode: 'unauthorized' });
    await expect(client.resolveResources({ reference, sessionStore: store })).rejects.toMatchObject(
      { code: 'unauthorized' },
    );
    expect(await store.get(reference)).not.toBeNull();
  });
});

function proofWithNonce(nonce: string): string {
  return [
    Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url'),
    Buffer.from(JSON.stringify({ nonce })).toString('base64url'),
    's'.repeat(43),
  ].join('.');
}

describe('XKOVAMemberBffClient', () => {
  it('publishes a Hosted launch projection without PKCE verifier or credential fields', () => {
    type HostedStart = Awaited<ReturnType<XKOVAMemberBffClient['beginHostedAuthorization']>>;
    expectTypeOf<HostedStart>().toEqualTypeOf<{
      readonly authorizationUrl: string;
      readonly state: string;
      readonly expiresAt: string;
    }>();
    expectTypeOf<HostedStart>().not.toHaveProperty('codeVerifier');
    expectTypeOf<HostedStart>().not.toHaveProperty('refreshToken');
    expectTypeOf<HostedStart>().not.toHaveProperty('sessionId');
  });

  it('rejects a base URL that could disclose BFF credentials over an unsafe scheme', () => {
    for (const baseUrl of [
      'http://api.example.test',
      'ftp://api.example.test',
      'file:///tmp/xkova',
    ]) {
      expect(
        () =>
          new XKOVAMemberBffClient({
            baseUrl,
            apiKey: 'xkv_test_server-secret',
            publishableKey: PUBLISHABLE_KEY,
          }),
      ).toThrow('must use HTTPS or localhost HTTP');
    }
    expect(
      () =>
        new XKOVAMemberBffClient({
          baseUrl: 'http://localhost:4000',
          apiKey: 'xkv_test_server-secret',
          publishableKey: PUBLISHABLE_KEY,
        }),
    ).not.toThrow();
  });

  it('rejects credentials, query, fragment, and unreviewed proxy paths in the API base URL', () => {
    for (const baseUrl of [
      'https://user:password@api.xkova.com',
      'https://api.xkova.com?redirect=attacker',
      'https://api.xkova.com#fragment',
      'https://api.xkova.com/unreviewed-proxy',
    ]) {
      expect(
        () =>
          new XKOVAMemberBffClient({
            baseUrl,
            apiKey: 'xkv_test_server-secret',
            publishableKey: PUBLISHABLE_KEY,
          }),
      ).toThrow('must be an API origin or /v1 base URL');
    }
  });

  it('signs production proof exchange and never projects confidential credentials', async () => {
    const { privateKey } = generateKeyPairSync('ed25519');
    const signed: Uint8Array[] = [];
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      expect(headers.get('authorization')).toBe('Bearer xkv_live_server-secret');
      expect(headers.get('x-xkova-publishable-key')).toBe(LIVE_PUBLISHABLE_KEY);
      expect(headers.get('content-digest')).toMatch(/^sha-256=:/);
      expect(headers.get('signature-input')).toContain('"x-xkova-publishable-key"');
      expect(headers.get('signature')).toMatch(/^xkova=:/);
      return json(sessionResponse());
    });
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://api.xkova.com',
      apiKey: 'xkv_live_server-secret',
      publishableKey: LIVE_PUBLISHABLE_KEY,
      fetchImpl,
      requestSigner: {
        credentialId: '00000000-0000-4000-8000-000000000399',
        algorithm: 'ed25519',
        sign: ({ data }) => {
          signed.push(data);
          return signBytes(null, data, privateKey);
        },
      },
    });

    const session = await client.exchangeProof(PROOF, {
      attemptId: generateXKOVAMemberOperationAttemptId(),
    });
    const projection = projectXKOVAMemberSession(session);

    expect(signed).toHaveLength(1);
    expect(projection).toEqual({
      signedIn: true,
      accountHolderId: ACCOUNT_HOLDER_ID,
      expiresAt: expect.any(String),
    });
    expect(projection).not.toHaveProperty('sessionId');
    expect(projection).not.toHaveProperty('refreshToken');
  });

  it('owns state, nonce, PKCE, callback validation, and one-time completion', async () => {
    const sessions = new MemorySessionStore();
    const transactions = new MemoryTransactionStore();
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const path = new URL(String(input)).pathname;
      if (path.endsWith('/proof/challenges')) {
        return json({
          nonce: `nonce_${'n'.repeat(32)}`,
          expires_at: new Date(Date.now() + 300_000).toISOString(),
        });
      }
      if (path.endsWith('/proof/exchange')) return json(sessionResponse());
      throw new Error(`unexpected path ${path}`);
    });
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com/v1',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl,
    });

    const started = await client.beginAuthorization({
      proofKind: 'oidc',
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/auth/callback',
      transactionStore: transactions,
    });
    expect(started.codeChallenge).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const exchangeProviderCode = vi.fn(async (input) => {
      expect(input.code).toBe('provider-code');
      expect(input.nonce).toBe(started.nonce);
      expect(input.proofKind).toBe('oidc');
      expect(createHash('sha256').update(input.codeVerifier).digest('base64url')).toBe(
        started.codeChallenge,
      );
      return { proofToken: proofWithNonce(started.nonce) };
    });
    const callback = `https://app.example/auth/callback?code=provider-code&state=${started.state}`;
    const established = await client.completeAuthorizationCallback({
      callbackUrl: callback,
      expectedState: started.state,
      transactionStore: transactions,
      sessionStore: sessions,
      exchangeProviderCode,
      applicationData: { email: 'member@example.test' },
    });

    expect(established.reference).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(await sessions.get(established.reference)).toMatchObject({
      sessionId: SESSION_ID,
      applicationData: { email: 'member@example.test' },
    });
    const recoveredResponse = await client.completeAuthorizationCallback({
      callbackUrl: callback,
      expectedState: started.state,
      transactionStore: transactions,
      sessionStore: sessions,
      exchangeProviderCode,
      applicationData: { email: 'member@example.test' },
    });
    expect(recoveredResponse.reference).toBe(established.reference);
    expect(recoveredResponse.session).toEqual(established.session);
    expect(exchangeProviderCode).toHaveBeenCalledTimes(1);
  });

  it('rejects callback recovery through another configured client application', async () => {
    const transactions = new MemoryTransactionStore();
    const sessions = new MemorySessionStore();
    const clientA = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (input) => {
        const path = new URL(String(input)).pathname;
        if (path.endsWith('/proof/challenges')) {
          return json({
            nonce: `nonce_${'n'.repeat(32)}`,
            expires_at: new Date(Date.now() + 300_000).toISOString(),
          });
        }
        throw new Error(`unexpected path ${path}`);
      },
    });
    const started = await clientA.beginAuthorization({
      proofKind: 'oidc',
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/auth/callback',
      transactionStore: transactions,
    });
    const transaction = [...transactions.records.values()][0];
    expect(transaction?.clientFingerprint).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(JSON.stringify(transaction)).not.toContain('xkv_test_server-secret');
    expect(JSON.stringify(transaction)).not.toContain(PUBLISHABLE_KEY);

    const clientBFetch = vi.fn(async () => json(sessionResponse()));
    const clientB = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: OTHER_PUBLISHABLE_KEY,
      fetchImpl: clientBFetch,
    });
    const exchangeProviderCode = vi.fn(async () => ({
      proofToken: proofWithNonce(started.nonce),
    }));

    await expect(
      clientB.completeAuthorizationCallback({
        callbackUrl: `https://app.example/auth/callback?code=provider-code&state=${started.state}`,
        expectedState: started.state,
        transactionStore: transactions,
        sessionStore: sessions,
        exchangeProviderCode,
        applicationData: { email: 'member@example.test' },
      }),
    ).rejects.toThrow('different client application');
    expect(exchangeProviderCode).not.toHaveBeenCalled();
    expect(clientBFetch).not.toHaveBeenCalled();
  });

  it('supports a Hosted Auth callback whose nonce token is distinct from its one-time provider assertion', async () => {
    const sessions = new MemorySessionStore();
    const transactions = new MemoryTransactionStore();
    const requestBodies: Array<{ proof_token?: string }> = [];
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input)).pathname;
      if (path.endsWith('/proof/challenges')) {
        throw new Error('server-assertion authorization must not request an XKOVA nonce');
      }
      if (path.endsWith('/proof/exchange')) {
        requestBodies.push(JSON.parse(String(init?.body)) as { proof_token?: string });
        return json(sessionResponse());
      }
      throw new Error(`unexpected path ${path}`);
    });
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com/v1',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl,
    });

    const started = await client.beginAuthorization({
      proofKind: 'xkova_hosted',
      proofBindingMode: 'server_assertion_jti',
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/auth/callback/hosted',
      transactionStore: transactions,
    });
    const providerAssertion = `header.${'a'.repeat(32)}.signature`;
    const exchangeProviderCode = vi.fn(async (input) => {
      expect(input.proofKind).toBe('xkova_hosted');
      return {
        proofToken: providerAssertion,
        nonceToken: proofWithNonce(input.nonce),
      };
    });
    const established = await client.completeAuthorizationCallback({
      callbackUrl: `https://app.example/auth/callback/hosted?code=provider-code&state=${started.state}`,
      expectedState: started.state,
      transactionStore: transactions,
      sessionStore: sessions,
      exchangeProviderCode,
      applicationData: { email: 'member@example.test' },
    });

    expect(established.session.sessionId).toBe(SESSION_ID);
    expect(requestBodies).toEqual([
      { attempt_id: expect.any(String), proof_token: providerAssertion },
    ]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('starts and completes XKOVA Hosted Auth with BFF-owned state, PKCE, and safe projection', async () => {
    const sessions = new MemorySessionStore();
    const transactions = new MemoryTransactionStore();
    const calls: Array<{ path: string; headers: Headers; body: Record<string, unknown> }> = [];
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input)).pathname;
      calls.push({
        path,
        headers: new Headers(init?.headers),
        body: JSON.parse(String(init?.body)) as Record<string, unknown>,
      });
      if (path.endsWith('/hosted/authorizations')) {
        return json({
          authorization_url: 'https://member-login.xkova.com/authorize?transaction=opaque',
          expires_at: new Date(Date.now() + 240_000).toISOString(),
        });
      }
      if (path.endsWith('/hosted/authorizations/exchange')) {
        return json(sessionResponse());
      }
      throw new Error(`unexpected path ${path}`);
    });
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl,
    });

    const started = await client.beginHostedAuthorization({
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/auth/callback/hosted',
      transactionStore: transactions,
    });
    const pending = [...transactions.records.values()][0];
    expect(pending).toMatchObject({
      status: 'pending',
      completionMode: 'hosted_result_code',
      clientFingerprint: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
      codeVerifier: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
      exchangeAttemptId: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
      sessionReference: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
    });
    expect(started).toEqual({
      authorizationUrl: 'https://member-login.xkova.com/authorize?transaction=opaque',
      state: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
      expiresAt: expect.any(String),
    });
    expect(calls[0]!.body).toEqual({
      origin: 'https://app.example',
      redirect_uri: 'https://app.example/auth/callback/hosted',
      state: started.state,
      code_challenge: createHash('sha256')
        .update(
          (
            pending as Extract<
              XKOVAMemberAuthorizationTransaction,
              { status: 'pending'; completionMode: 'hosted_result_code' }
            >
          ).codeVerifier,
        )
        .digest('base64url'),
      code_challenge_method: 'S256',
    });

    const established = await client.completeHostedAuthorization({
      callbackUrl: `https://app.example/auth/callback/hosted?code=${HOSTED_RESULT_CODE}&state=${started.state}`,
      expectedState: started.state,
      transactionStore: transactions,
      sessionStore: sessions,
      applicationData: { email: 'member@example.test' },
    });

    expect(calls[1]!.body).toEqual({
      attempt_id: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
      code: HOSTED_RESULT_CODE,
      code_verifier: (
        pending as Extract<
          XKOVAMemberAuthorizationTransaction,
          { status: 'pending'; completionMode: 'hosted_result_code' }
        >
      ).codeVerifier,
      redirect_uri: 'https://app.example/auth/callback/hosted',
    });
    for (const call of calls) {
      expect(call.headers.get('authorization')).toBe('Bearer xkv_test_server-secret');
      expect(call.headers.get('x-xkova-publishable-key')).toBe(PUBLISHABLE_KEY);
      expect(call.headers.get('idempotency-key')).toMatch(/^[0-9a-f-]{36}$/);
    }
    expect(established.projection).toEqual({
      signedIn: true,
      accountHolderId: ACCOUNT_HOLDER_ID,
      expiresAt: expect.any(String),
    });
    expect(established.projection).not.toHaveProperty('sessionId');
    expect(established.projection).not.toHaveProperty('refreshToken');
    expect(JSON.stringify([...transactions.records.values()])).not.toContain(HOSTED_RESULT_CODE);

    const recovered = await client.completeHostedAuthorization({
      callbackUrl: `https://app.example/auth/callback/hosted?code=${HOSTED_RESULT_CODE}&state=${started.state}`,
      expectedState: started.state,
      transactionStore: transactions,
      sessionStore: sessions,
      applicationData: { email: 'ignored-on-recovery@example.test' },
    });
    expect(recovered.reference).toBe(established.reference);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  describe.each(['hosted', 'account_center', 'member_action'] as const)(
    '%s bounded authorization expiry',
    (flow) => {
      it.each([
        {
          name: 'full server TTL after network delay',
          serverTtl: 600_000,
          latency: 1_000,
          valid: true,
        },
        { name: 'shorter server TTL', serverTtl: 240_000, latency: 1_000, valid: true },
        { name: 'expired result', serverTtl: 0, latency: 1_000, valid: false },
        { name: 'oversized server TTL', serverTtl: 600_001, latency: 1_000, valid: false },
        { name: 'expired local transaction', serverTtl: 600_000, latency: 600_000, valid: false },
      ])('$name', async ({ serverTtl, latency, valid }) => {
        const startedAt = Date.parse('2026-09-04T12:00:00Z');
        let now = startedAt;
        const clock = vi.spyOn(Date, 'now').mockImplementation(() => now);
        try {
          const sessions = new MemorySessionStore();
          const transactions = new MemoryTransactionStore();
          const sessionReference = 'm'.repeat(43);
          await sessions.put(sessionReference, {
            sessionId: SESSION_ID,
            refreshToken: 'r'.repeat(43),
            accountHolderId: ACCOUNT_HOLDER_ID,
            providerSubject: 'provider-subject-301',
            expiresAt: now + 3_600_000,
            applicationExpiresAt: now + 86_400_000,
            applicationData: { email: 'member@example.test' },
          });
          const client = new XKOVAMemberBffClient({
            baseUrl: 'https://sandbox-api.xkova.com',
            apiKey: 'xkv_test_server-secret',
            publishableKey: PUBLISHABLE_KEY,
            fetchImpl: async () => {
              now += latency;
              return json({
                authorization_url: `https://member-login.xkova.com/authorize?transaction=${'h'.repeat(43)}`,
                handoff_url: `https://member-login.xkova.com/account?handoff=${'h'.repeat(43)}`,
                authorization_method: 'hosted_passkey',
                expires_at: new Date(now + serverTtl).toISOString(),
              });
            },
          });
          const shared = {
            browserOrigin: 'https://app.example',
            returnUri: 'https://app.example/callback',
            sessionReference,
            sessionStore: sessions,
            transactionStore: transactions,
          };
          const result =
            flow === 'hosted'
              ? client.beginHostedAuthorization({ ...shared, redirectUri: shared.returnUri })
              : flow === 'account_center'
                ? client.beginAccountCenterHandoff({ ...shared, intent: 'security' })
                : client.beginMemberAction({
                    ...shared,
                    resourceType: 'payment',
                    resourceId: 'pay_test',
                    action: 'sign',
                  });
          if (!valid) {
            await expect(result).rejects.toThrow(/expiry window/);
            expect(transactions.records.size).toBe(0);
          } else {
            // Await the response before reading the simulated response clock.
            const completed = await result;
            const boundedExpiry = Math.min(startedAt + 600_000, now + serverTtl);
            expect(Date.parse(completed.expiresAt)).toBe(boundedExpiry);
            expect([...transactions.records.values()][0]?.expiresAt).toBe(boundedExpiry);
          }
        } finally {
          clock.mockRestore();
        }
      });
    },
  );

  it('launches and completes Account Center through the exact existing member session', async () => {
    const sessions = new MemorySessionStore();
    const transactions = new MemoryTransactionStore();
    const sessionReference = 'm'.repeat(43);
    await sessions.put(sessionReference, {
      sessionId: SESSION_ID,
      refreshToken: `refresh_${'r'.repeat(40)}`,
      accountHolderId: ACCOUNT_HOLDER_ID,
      providerSubject: 'provider-subject-301',
      expiresAt: Date.now() + 3_600_000,
      applicationExpiresAt: Date.now() + 86_400_000,
      applicationData: { email: 'member@example.test' },
    });
    const calls: Array<{ path: string; headers: Headers; body: Record<string, unknown> }> = [];
    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(String(input)).pathname;
      calls.push({
        path,
        headers: new Headers(init?.headers),
        body: JSON.parse(String(init?.body)) as Record<string, unknown>,
      });
      if (path.endsWith('/account-center/handoffs')) {
        return json({
          handoff_url: `https://member-login.xkova.com/account?handoff=${'h'.repeat(43)}`,
          expires_at: new Date(Date.now() + 240_000).toISOString(),
        });
      }
      if (path.endsWith('/account-center/handoffs/exchange')) {
        return json({ status: 'completed', intent: 'security' });
      }
      throw new Error(`unexpected path ${path}`);
    });
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl,
    });

    const started = await client.beginAccountCenterHandoff({
      intent: 'security',
      browserOrigin: 'https://app.example',
      returnUri: 'https://app.example/account-center/callback',
      sessionReference,
      sessionStore: sessions,
      transactionStore: transactions,
    });
    const pending = [...transactions.records.values()][0] as Extract<
      XKOVAMemberAuthorizationTransaction<AppData>,
      { status: 'pending'; completionMode: 'account_center_result_code' }
    >;
    expect(started).toEqual({
      handoffUrl: `https://member-login.xkova.com/account?handoff=${'h'.repeat(43)}`,
      state: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
      expiresAt: expect.any(String),
    });
    expect(pending).toMatchObject({
      intent: 'security',
      sessionReference,
      exchangeAttemptId: expect.stringMatching(/^[0-9a-f-]{36}$/),
    });
    expect(calls[0]!.headers.get('x-member-session-id')).toBe(SESSION_ID);
    expect(calls[0]!.body).toEqual({
      intent: 'security',
      origin: 'https://app.example',
      return_uri: 'https://app.example/account-center/callback',
      state: started.state,
      code_challenge: createHash('sha256').update(pending.codeVerifier).digest('base64url'),
      code_challenge_method: 'S256',
    });

    const callbackUrl =
      `https://app.example/account-center/callback?code=${HOSTED_RESULT_CODE}` +
      `&state=${started.state}`;
    await expect(
      client.completeAccountCenterHandoff({
        callbackUrl,
        expectedState: started.state,
        sessionStore: sessions,
        transactionStore: transactions,
      }),
    ).resolves.toEqual({ status: 'completed', intent: 'security' });
    expect(calls[1]!.headers.get('x-member-session-id')).toBe(SESSION_ID);
    expect(calls[1]!.body).toEqual({
      attempt_id: pending.exchangeAttemptId,
      code: HOSTED_RESULT_CODE,
      code_verifier: pending.codeVerifier,
      return_uri: pending.redirectUri,
    });

    await expect(
      client.completeAccountCenterHandoff({
        callbackUrl,
        expectedState: started.state,
        sessionStore: sessions,
        transactionStore: transactions,
      }),
    ).resolves.toEqual({ status: 'completed', intent: 'security' });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(started)).not.toContain(SESSION_ID);
    expect(JSON.stringify(started)).not.toContain('refresh_');
  });

  it('fails Account Center closed when the application session is absent', async () => {
    const fetchImpl = vi.fn();
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl,
    });
    await expect(
      client.beginAccountCenterHandoff({
        intent: 'security',
        browserOrigin: 'https://app.example',
        returnUri: 'https://app.example/account-center/callback',
        sessionReference: 'm'.repeat(43),
        sessionStore: new MemorySessionStore(),
        transactionStore: new MemoryTransactionStore(),
      }),
    ).rejects.toMatchObject({ reason: 'transaction_unavailable' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('starts and completes a Hosted passkey action without exposing member credentials', async () => {
    const sessions = new MemorySessionStore();
    const transactions = new MemoryTransactionStore();
    const sessionReference = 'a'.repeat(43);
    await sessions.put(sessionReference, {
      sessionId: SESSION_ID,
      refreshToken: `refresh_${'r'.repeat(40)}`,
      accountHolderId: ACCOUNT_HOLDER_ID,
      providerSubject: 'provider-subject-301',
      expiresAt: Date.now() + 3_600_000,
      applicationExpiresAt: Date.now() + 86_400_000,
      applicationData: { email: 'member@example.test' },
    });
    const calls: Array<{ path: string; body: Record<string, unknown> }> = [];
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (input, init) => {
        const path = new URL(String(input)).pathname;
        calls.push({
          path,
          body: JSON.parse(String(init?.body)) as Record<string, unknown>,
        });
        if (path.endsWith('/member-actions')) {
          return json({
            authorization_method: 'hosted_passkey',
            authorization_url: `https://member-login.xkova.com/action?handoff=${'h'.repeat(43)}`,
            expires_at: new Date(Date.now() + 240_000).toISOString(),
          });
        }
        if (path.endsWith('/account-center/handoffs/exchange')) {
          return json({
            status: 'completed',
            intent: 'action',
            signing_exchange_code: 'e'.repeat(43),
            signing_url: 'https://sign.xkova.com/payments/pay_301',
          });
        }
        throw new Error(`unexpected path ${path}`);
      },
    });

    const started = await client.beginMemberAction({
      resourceType: 'payment',
      resourceId: 'pay_301',
      action: 'sign',
      browserOrigin: 'https://app.example',
      returnUri: 'https://app.example/member-actions/callback',
      sessionReference,
      sessionStore: sessions,
      transactionStore: transactions,
    });
    expect(started).toMatchObject({
      authorizationMethod: 'hosted_passkey',
      authorizationUrl: expect.stringContaining('member-login.xkova.com/action'),
      state: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
    });
    if (started.authorizationMethod !== 'hosted_passkey') throw new Error('wrong method');

    const completion = await client.completeMemberAction({
      callbackUrl:
        `https://app.example/member-actions/callback?code=${HOSTED_RESULT_CODE}` +
        `&state=${started.state}`,
      expectedState: started.state,
      sessionStore: sessions,
      transactionStore: transactions,
    });
    expect(completion).toEqual({
      signingExchangeCode: 'e'.repeat(43),
      signingUrl: 'https://sign.xkova.com/payments/pay_301',
    });
    expect(calls[0]!.body).toMatchObject({
      resource_type: 'payment',
      resource_id: 'pay_301',
      action: 'sign',
      origin: 'https://app.example',
    });
    expect(JSON.stringify(started)).not.toContain(SESSION_ID);
    expect(JSON.stringify(started)).not.toContain('refresh_');
  });

  it('retires a cancelled Hosted action without exchanging or exposing signing authority', async () => {
    const sessions = new MemorySessionStore();
    const transactions = new MemoryTransactionStore();
    const sessionReference = 'c'.repeat(43);
    await sessions.put(sessionReference, {
      sessionId: SESSION_ID,
      refreshToken: `refresh_${'r'.repeat(40)}`,
      accountHolderId: ACCOUNT_HOLDER_ID,
      providerSubject: 'provider-subject-301',
      expiresAt: Date.now() + 3_600_000,
      applicationExpiresAt: Date.now() + 86_400_000,
      applicationData: { email: 'member@example.test' },
    });
    const fetchImpl = vi.fn(async () =>
      json({
        authorization_method: 'hosted_passkey',
        authorization_url: `https://member-login.xkova.com/action?handoff=${'h'.repeat(43)}`,
        expires_at: new Date(Date.now() + 240_000).toISOString(),
      }),
    );
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl,
    });
    const started = await client.beginMemberAction({
      resourceType: 'payment',
      resourceId: 'pay_301',
      action: 'sign',
      browserOrigin: 'https://app.example',
      returnUri: 'https://app.example/member-actions/callback',
      sessionReference,
      sessionStore: sessions,
      transactionStore: transactions,
    });
    const completion = client.completeMemberAction({
      callbackUrl:
        `https://app.example/member-actions/callback?error=access_denied` +
        `&error_description=${encodeURIComponent('untrusted detail')}&state=${started.state}`,
      expectedState: started.state,
      sessionStore: sessions,
      transactionStore: transactions,
    });
    const error = await completion.catch((caught: unknown) => caught);
    expect(error).toMatchObject({ reason: 'authorization_cancelled' });
    expect((error as Error).message).toBe('XKOVA Account Center did not complete');
    expect((error as Error).message).not.toContain('untrusted detail');
    expect(transactions.records.size).toBe(0);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('completes a fresh FI OIDC action with exact nonce and staged proof recovery', async () => {
    const sessions = new MemorySessionStore();
    const transactions = new MemoryTransactionStore();
    const sessionReference = 'b'.repeat(43);
    await sessions.put(sessionReference, {
      sessionId: SESSION_ID,
      refreshToken: `refresh_${'r'.repeat(40)}`,
      accountHolderId: ACCOUNT_HOLDER_ID,
      providerSubject: 'provider-subject-301',
      expiresAt: Date.now() + 3_600_000,
      applicationExpiresAt: Date.now() + 86_400_000,
      applicationData: { email: 'member@example.test' },
    });
    let nonce = '';
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (input) => {
        const path = new URL(String(input)).pathname;
        if (path.endsWith('/member-actions')) {
          nonce = 'n'.repeat(43);
          return json({
            authorization_method: 'external_oidc',
            action_token: 't'.repeat(43),
            nonce,
            issuer: 'https://idp.example',
            audience: 'example-member-app',
            max_auth_age_seconds: 180,
            required_acr_values: ['urn:example:aal2'],
            required_amr_values: ['hwk'],
            expires_at: new Date(Date.now() + 240_000).toISOString(),
          });
        }
        if (path.endsWith('/member-actions/external/complete')) {
          return json({
            signing_exchange_code: 'x'.repeat(43),
            signing_url: 'https://sign.xkova.com/approvals/apr_301',
            expires_at: new Date(Date.now() + 120_000).toISOString(),
          });
        }
        throw new Error(`unexpected path ${path}`);
      },
    });
    const started = await client.beginMemberAction({
      resourceType: 'approval_request',
      resourceId: 'apr_301',
      action: 'attest',
      browserOrigin: 'https://app.example',
      returnUri: 'https://app.example/member-actions/callback',
      sessionReference,
      sessionStore: sessions,
      transactionStore: transactions,
    });
    expect(started).toMatchObject({
      authorizationMethod: 'external_oidc',
      issuer: 'https://idp.example',
      maxAuthAgeSeconds: 180,
      requiredAcrValues: ['urn:example:aal2'],
      requiredAmrValues: ['hwk'],
    });
    if (started.authorizationMethod !== 'external_oidc') throw new Error('wrong method');
    const exchangeProviderCode = vi.fn(async () => ({ proofToken: proofWithNonce(nonce) }));
    await expect(
      client.completeMemberAction({
        callbackUrl: `https://app.example/member-actions/callback?code=provider-code&state=${started.state}`,
        expectedState: started.state,
        sessionStore: sessions,
        transactionStore: transactions,
        exchangeProviderCode,
      }),
    ).resolves.toMatchObject({
      signingExchangeCode: 'x'.repeat(43),
      signingUrl: 'https://sign.xkova.com/approvals/apr_301',
    });
    expect(exchangeProviderCode).toHaveBeenCalledWith(
      expect.objectContaining({ nonce, proofKind: 'oidc' }),
    );
  });

  it('accepts the canonical Hosted Auth loopback URL and rejects non-loopback HTTP', async () => {
    const clientForUrl = (authorizationUrl: string) =>
      new XKOVAMemberBffClient({
        baseUrl: 'https://sandbox-api.xkova.com',
        apiKey: 'xkv_test_server-secret',
        publishableKey: PUBLISHABLE_KEY,
        fetchImpl: async () =>
          json({
            authorization_url: authorizationUrl,
            expires_at: new Date(Date.now() + 240_000).toISOString(),
          }),
      });

    await expect(
      clientForUrl(
        'http://127.0.0.1:3008/authorize?transaction=canonical-local-transaction',
      ).beginHostedAuthorization({
        browserOrigin: 'https://app.example',
        redirectUri: 'https://app.example/auth/callback/hosted',
        transactionStore: new MemoryTransactionStore(),
      }),
    ).resolves.toMatchObject({
      authorizationUrl: 'http://127.0.0.1:3008/authorize?transaction=canonical-local-transaction',
    });

    await expect(
      clientForUrl(
        'http://member-login.example.test/authorize?transaction=non-loopback-transaction',
      ).beginHostedAuthorization({
        browserOrigin: 'https://app.example',
        redirectUri: 'https://app.example/auth/callback/hosted',
        transactionStore: new MemoryTransactionStore(),
      }),
    ).rejects.toThrow('must use HTTPS or loopback HTTP');
  });

  it('removes pending Hosted state when the initiation request is rejected', async () => {
    const transactions = new MemoryTransactionStore();
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async () =>
        json(
          {
            code: 'member_auth_origin_not_allowed',
            message: 'origin is not registered',
            correlation_id: 'corr-hosted-origin',
          },
          422,
        ),
    });

    await expect(
      client.beginHostedAuthorization({
        browserOrigin: 'https://app.example',
        redirectUri: 'https://app.example/auth/callback/hosted',
        transactionStore: transactions,
      }),
    ).rejects.toMatchObject({ code: 'member_auth_origin_not_allowed' });
    expect(transactions.records.size).toBe(0);
  });

  it('fails closed and removes Hosted state when start persistence cannot be confirmed', async () => {
    const transactions = new MemoryTransactionStore();
    transactions.failNextReplace = true;
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async () =>
        json({
          authorization_url: 'https://member-login.xkova.com/authorize?transaction=opaque',
          expires_at: new Date(Date.now() + 240_000).toISOString(),
        }),
    });

    await expect(
      client.beginHostedAuthorization({
        browserOrigin: 'https://app.example',
        redirectUri: 'https://app.example/auth/callback/hosted',
        transactionStore: transactions,
      }),
    ).rejects.toThrow('simulated authorization-store replace failure');
    expect(transactions.records.size).toBe(0);
  });

  it('recovers Hosted result exchange with the same attempt and frozen application data', async () => {
    const sessions = new MemorySessionStore();
    sessions.failNextPut = true;
    const transactions = new MemoryTransactionStore();
    const exchanges: Array<Record<string, string>> = [];
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (input, init) => {
        const path = new URL(String(input)).pathname;
        if (path.endsWith('/hosted/authorizations')) {
          return json({
            authorization_url: 'https://member-login.xkova.com/authorize?transaction=opaque',
            expires_at: new Date(Date.now() + 240_000).toISOString(),
          });
        }
        if (path.endsWith('/hosted/authorizations/exchange')) {
          exchanges.push(JSON.parse(String(init?.body)) as Record<string, string>);
          return json(sessionResponse());
        }
        throw new Error(`unexpected path ${path}`);
      },
    });
    const started = await client.beginHostedAuthorization({
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/auth/callback/hosted',
      transactionStore: transactions,
    });
    const callbackUrl = `https://app.example/auth/callback/hosted?code=${'s'.repeat(43)}&state=${started.state}`;

    await expect(
      client.completeHostedAuthorization({
        callbackUrl,
        expectedState: started.state,
        transactionStore: transactions,
        sessionStore: sessions,
        applicationData: { email: 'first@example.test' },
      }),
    ).rejects.toThrow('simulated application-session store failure');
    const recovered = await client.completeHostedAuthorization({
      callbackUrl,
      expectedState: started.state,
      transactionStore: transactions,
      sessionStore: sessions,
      applicationData: { email: 'changed@example.test' },
    });

    expect(new Set(exchanges.map((body) => body['attempt_id']))).toHaveLength(1);
    expect(new Set(exchanges.map((body) => body['code_verifier']))).toHaveLength(1);
    expect(recovered.session.applicationData).toEqual({ email: 'first@example.test' });
  });

  it('retires a rejected Hosted flow without reflecting untrusted callback errors', async () => {
    const transactions = new MemoryTransactionStore();
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async () =>
        json({
          authorization_url: 'https://member-login.xkova.com/authorize?transaction=opaque',
          expires_at: new Date(Date.now() + 240_000).toISOString(),
        }),
    });
    const started = await client.beginHostedAuthorization({
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/auth/callback/hosted',
      transactionStore: transactions,
    });
    const injected = `server_error\nBearer xkv_live_${'s'.repeat(32)}`;
    const completion = client.completeHostedAuthorization({
      callbackUrl:
        `https://app.example/auth/callback/hosted?state=${started.state}` +
        `&error=${encodeURIComponent(injected)}`,
      expectedState: started.state,
      transactionStore: transactions,
      sessionStore: new MemorySessionStore(),
      applicationData: { email: 'member@example.test' },
    });

    const error = await completion.catch((caught: unknown) => caught);
    expect(error).toMatchObject({
      reason: 'provider_rejected',
      message: 'XKOVA Hosted Auth did not complete authorization',
    });
    expect((error as Error).message).not.toContain(injected);
    expect(transactions.records.size).toBe(0);
  });

  it('rejects Hosted callback state and redirect mismatches before result-code exchange', async () => {
    const transactions = new MemoryTransactionStore();
    const fetchImpl = vi.fn(async () =>
      json({
        authorization_url: 'https://member-login.xkova.com/authorize?transaction=opaque',
        expires_at: new Date(Date.now() + 240_000).toISOString(),
      }),
    );
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl,
    });
    const started = await client.beginHostedAuthorization({
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/auth/callback/hosted',
      transactionStore: transactions,
    });
    const get = vi.spyOn(transactions, 'get');

    await expect(
      client.completeHostedAuthorization({
        callbackUrl: `https://app.example/auth/callback/hosted?code=${HOSTED_RESULT_CODE}&state=${started.state}`,
        expectedState: `${'z'.repeat(42)}A`,
        transactionStore: transactions,
        sessionStore: new MemorySessionStore(),
        applicationData: { email: 'member@example.test' },
      }),
    ).rejects.toThrow('does not match the initiating browser');
    expect(get).not.toHaveBeenCalled();

    await expect(
      client.completeHostedAuthorization({
        callbackUrl: `https://evil.example/auth/callback/hosted?code=${HOSTED_RESULT_CODE}&state=${started.state}`,
        expectedState: started.state,
        transactionStore: transactions,
        sessionStore: new MemorySessionStore(),
        applicationData: { email: 'member@example.test' },
      }),
    ).rejects.toThrow('does not match its redirect URI');

    await expect(
      client.completeHostedAuthorization({
        callbackUrl: `https://app.example/auth/callback/hosted?code=short&state=${started.state}`,
        expectedState: started.state,
        transactionStore: transactions,
        sessionStore: new MemorySessionStore(),
        applicationData: { email: 'member@example.test' },
      }),
    ).rejects.toThrow('result code is malformed');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('rejects a Hosted Auth callback when its signed nonce token belongs to another transaction', async () => {
    const transactions = new MemoryTransactionStore();
    const exchange = vi.fn(async () => ({
      proofToken: `header.${'a'.repeat(32)}.signature`,
      nonceToken: proofWithNonce(`nonce_${'q'.repeat(32)}`),
    }));
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async () => json(sessionResponse()),
    });
    const started = await client.beginAuthorization({
      proofKind: 'xkova_hosted',
      proofBindingMode: 'server_assertion_jti',
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/auth/callback/hosted',
      transactionStore: transactions,
    });

    await expect(
      client.completeAuthorizationCallback({
        callbackUrl: `https://app.example/auth/callback/hosted?code=x&state=${started.state}`,
        expectedState: started.state,
        transactionStore: transactions,
        sessionStore: new MemorySessionStore(),
        exchangeProviderCode: exchange,
        applicationData: { email: 'member@example.test' },
      }),
    ).rejects.toThrow('exact authorization transaction');
  });

  it('rejects callback mismatch before the provider code is exchanged', async () => {
    const transactions = new MemoryTransactionStore();
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async () =>
        json({
          nonce: `nonce_${'n'.repeat(32)}`,
          expires_at: new Date(Date.now() + 300_000).toISOString(),
        }),
    });
    const started = await client.beginAuthorization({
      proofKind: 'oidc',
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/auth/callback',
      transactionStore: transactions,
    });
    const exchange = vi.fn(async () => ({ proofToken: PROOF }));

    await expect(
      client.completeAuthorizationCallback({
        callbackUrl: `https://evil.example/auth/callback?code=x&state=${started.state}`,
        expectedState: started.state,
        transactionStore: transactions,
        sessionStore: new MemorySessionStore(),
        exchangeProviderCode: exchange,
        applicationData: { email: 'member@example.test' },
      }),
    ).rejects.toThrow('does not match');
    expect(exchange).not.toHaveBeenCalled();
  });

  it('does not copy an untrusted provider error into the public exception message', async () => {
    const transactions = new MemoryTransactionStore();
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async () =>
        json({
          nonce: `nonce_${'n'.repeat(32)}`,
          expires_at: new Date(Date.now() + 300_000).toISOString(),
        }),
    });
    const started = await client.beginAuthorization({
      proofKind: 'oidc',
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/auth/callback',
      transactionStore: transactions,
    });
    const injected = `server_error\nBearer xkv_live_${'s'.repeat(32)}`;

    const completion = client.completeAuthorizationCallback({
      callbackUrl:
        `https://app.example/auth/callback?state=${started.state}` +
        `&error=${encodeURIComponent(injected)}`,
      expectedState: started.state,
      transactionStore: transactions,
      sessionStore: new MemorySessionStore(),
      exchangeProviderCode: vi.fn(),
      applicationData: { email: 'member@example.test' },
    });

    const error = await completion.catch((caught: unknown) => caught);
    expect(error).toMatchObject({
      reason: 'provider_rejected',
      message: 'member identity provider rejected authorization',
    });
    expect((error as Error).message).not.toContain(injected);
  });

  it('keeps a fresh bounded recovery window after the original challenge expires', async () => {
    vi.useFakeTimers();
    try {
      const startedAt = new Date('2026-08-27T12:00:00.000Z');
      vi.setSystemTime(startedAt);
      const transactions = new MemoryTransactionStore();
      const sessions = new MemorySessionStore();
      let proofExchanges = 0;
      const client = new XKOVAMemberBffClient({
        baseUrl: 'https://sandbox-api.xkova.com',
        apiKey: 'xkv_test_server-secret',
        publishableKey: PUBLISHABLE_KEY,
        fetchImpl: async (input) => {
          const path = new URL(String(input)).pathname;
          if (path.endsWith('/proof/challenges')) {
            return json({
              nonce: `nonce_${'n'.repeat(32)}`,
              expires_at: new Date(startedAt.getTime() + 1_000).toISOString(),
            });
          }
          if (path.endsWith('/proof/exchange')) {
            proofExchanges += 1;
            return json(sessionResponse());
          }
          throw new Error(`unexpected path ${path}`);
        },
      });
      const started = await client.beginAuthorization({
        proofKind: 'oidc',
        browserOrigin: 'https://app.example',
        redirectUri: 'https://app.example/auth/callback',
        transactionStore: transactions,
      });
      const exchangeProviderCode = vi.fn(async () => ({
        proofToken: proofWithNonce(started.nonce),
      }));
      const callback = `https://app.example/auth/callback?code=provider-code&state=${started.state}`;

      vi.setSystemTime(new Date(startedAt.getTime() + 999));
      const first = await client.completeAuthorizationCallback({
        callbackUrl: callback,
        expectedState: started.state,
        transactionStore: transactions,
        sessionStore: sessions,
        exchangeProviderCode,
        applicationData: { email: 'member@example.test' },
      });

      vi.setSystemTime(new Date(startedAt.getTime() + 1_001));
      const recovered = await client.completeAuthorizationCallback({
        callbackUrl: callback,
        expectedState: started.state,
        transactionStore: transactions,
        sessionStore: sessions,
        exchangeProviderCode,
        applicationData: { email: 'ignored@example.test' },
      });

      expect(recovered.reference).toBe(first.reference);
      expect(exchangeProviderCode).toHaveBeenCalledTimes(1);
      expect(proofExchanges).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('rejects a proof bound to a different exact authorization nonce', async () => {
    const transactions = new MemoryTransactionStore();
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async () =>
        json({
          nonce: `nonce_${'n'.repeat(32)}`,
          expires_at: new Date(Date.now() + 300_000).toISOString(),
        }),
    });
    const started = await client.beginAuthorization({
      proofKind: 'signed_launch',
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/auth/callback',
      transactionStore: transactions,
    });

    await expect(
      client.completeAuthorizationCallback({
        callbackUrl: `https://app.example/auth/callback?code=x&state=${started.state}`,
        expectedState: started.state,
        transactionStore: transactions,
        sessionStore: new MemorySessionStore(),
        exchangeProviderCode: async () => ({
          proofToken: proofWithNonce(`nonce_${'q'.repeat(32)}`),
        }),
        applicationData: { email: 'member@example.test' },
      }),
    ).rejects.toThrow('exact authorization transaction');
  });

  it('recovers callback completion without reusing the provider code after local persistence fails', async () => {
    const transactions = new MemoryTransactionStore();
    const sessions = new MemorySessionStore();
    sessions.failNextPut = true;
    let proofExchanges = 0;
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (input) => {
        const path = new URL(String(input)).pathname;
        if (path.endsWith('/proof/challenges')) {
          return json({
            nonce: `nonce_${'n'.repeat(32)}`,
            expires_at: new Date(Date.now() + 300_000).toISOString(),
          });
        }
        if (path.endsWith('/proof/exchange')) {
          proofExchanges += 1;
          return json(sessionResponse());
        }
        throw new Error(`unexpected path ${path}`);
      },
    });
    const started = await client.beginAuthorization({
      proofKind: 'oidc',
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/auth/callback',
      transactionStore: transactions,
    });
    const exchangeProviderCode = vi.fn(async () => ({
      proofToken: proofWithNonce(started.nonce),
    }));
    const callback = `https://app.example/auth/callback?code=provider-code&state=${started.state}`;

    await expect(
      client.completeAuthorizationCallback({
        callbackUrl: callback,
        expectedState: started.state,
        transactionStore: transactions,
        sessionStore: sessions,
        exchangeProviderCode,
        applicationData: { email: 'member@example.test' },
      }),
    ).rejects.toThrow('simulated application-session store failure');

    const recovered = await client.completeAuthorizationCallback({
      callbackUrl: callback,
      expectedState: started.state,
      transactionStore: transactions,
      sessionStore: sessions,
      exchangeProviderCode,
      applicationData: { email: 'changed-during-retry@example.test' },
    });

    expect(recovered.session.sessionId).toBe(SESSION_ID);
    expect(recovered.session.applicationData).toEqual({
      email: 'member@example.test',
    });
    expect(exchangeProviderCode).toHaveBeenCalledTimes(1);
    expect(proofExchanges).toBe(2);
  });

  it('recovers callback completion when the application-session insert commits before acknowledgement loss', async () => {
    const transactions = new MemoryTransactionStore();
    const sessions = new MemorySessionStore();
    sessions.commitThenFailNextPut = true;
    let proofExchanges = 0;
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (input) => {
        const path = new URL(String(input)).pathname;
        if (path.endsWith('/proof/challenges')) {
          return json({
            nonce: `nonce_${'n'.repeat(32)}`,
            expires_at: new Date(Date.now() + 300_000).toISOString(),
          });
        }
        if (path.endsWith('/proof/exchange')) {
          proofExchanges += 1;
          return json(sessionResponse());
        }
        throw new Error(`unexpected path ${path}`);
      },
    });
    const started = await client.beginAuthorization({
      proofKind: 'oidc',
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/auth/callback',
      transactionStore: transactions,
    });
    const exchangeProviderCode = vi.fn(async () => ({
      proofToken: proofWithNonce(started.nonce),
    }));
    const callback = `https://app.example/auth/callback?code=provider-code&state=${started.state}`;

    await expect(
      client.completeAuthorizationCallback({
        callbackUrl: callback,
        expectedState: started.state,
        transactionStore: transactions,
        sessionStore: sessions,
        exchangeProviderCode,
        applicationData: { email: 'member@example.test' },
      }),
    ).rejects.toThrow('lost session-store commit acknowledgement');

    const recovered = await client.completeAuthorizationCallback({
      callbackUrl: callback,
      expectedState: started.state,
      transactionStore: transactions,
      sessionStore: sessions,
      exchangeProviderCode,
      applicationData: { email: 'changed-during-retry@example.test' },
    });

    expect(recovered.session.sessionId).toBe(SESSION_ID);
    expect(recovered.session.applicationData).toEqual({
      email: 'member@example.test',
    });
    expect(sessions.records).toHaveLength(1);
    expect(exchangeProviderCode).toHaveBeenCalledTimes(1);
    expect(proofExchanges).toBe(2);
  });

  it('recovers callback completion when completed-transaction commit acknowledgement is lost', async () => {
    const transactions = new MemoryTransactionStore();
    transactions.commitThenFailCompletedReplace = true;
    const sessions = new MemorySessionStore();
    let proofExchanges = 0;
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (input) => {
        const path = new URL(String(input)).pathname;
        if (path.endsWith('/proof/challenges')) {
          return json({
            nonce: `nonce_${'n'.repeat(32)}`,
            expires_at: new Date(Date.now() + 300_000).toISOString(),
          });
        }
        if (path.endsWith('/proof/exchange')) {
          proofExchanges += 1;
          return json(sessionResponse());
        }
        throw new Error(`unexpected path ${path}`);
      },
    });
    const started = await client.beginAuthorization({
      proofKind: 'oidc',
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/auth/callback',
      transactionStore: transactions,
    });
    const exchangeProviderCode = vi.fn(async () => ({
      proofToken: proofWithNonce(started.nonce),
    }));
    const callback = `https://app.example/auth/callback?code=provider-code&state=${started.state}`;

    await expect(
      client.completeAuthorizationCallback({
        callbackUrl: callback,
        expectedState: started.state,
        transactionStore: transactions,
        sessionStore: sessions,
        exchangeProviderCode,
        applicationData: { email: 'member@example.test' },
      }),
    ).rejects.toThrow('lost authorization-store commit acknowledgement');

    const recovered = await client.completeAuthorizationCallback({
      callbackUrl: callback,
      expectedState: started.state,
      transactionStore: transactions,
      sessionStore: sessions,
      exchangeProviderCode,
      applicationData: { email: 'ignored@example.test' },
    });

    expect(recovered.session.sessionId).toBe(SESSION_ID);
    expect(exchangeProviderCode).toHaveBeenCalledTimes(1);
    expect(proofExchanges).toBe(1);
  });

  it('requires the callback state to match the initiating browser before store lookup', async () => {
    const transactions = new MemoryTransactionStore();
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async () =>
        json({
          nonce: `nonce_${'n'.repeat(32)}`,
          expires_at: new Date(Date.now() + 300_000).toISOString(),
        }),
    });
    const started = await client.beginAuthorization({
      proofKind: 'oidc',
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/auth/callback',
      transactionStore: transactions,
    });
    const get = vi.spyOn(transactions, 'get');
    const exchange = vi.fn(async () => ({ proofToken: PROOF }));

    await expect(
      client.completeAuthorizationCallback({
        callbackUrl: `https://app.example/auth/callback?code=x&state=${started.state}`,
        expectedState: `${'z'.repeat(42)}A`,
        transactionStore: transactions,
        sessionStore: new MemorySessionStore(),
        exchangeProviderCode: exchange,
        applicationData: { email: 'member@example.test' },
      }),
    ).rejects.toThrow('does not match the initiating browser');

    expect(get).not.toHaveBeenCalled();
    expect(exchange).not.toHaveBeenCalled();
  });

  it('recovers a direct proof exchange after commit and process-level transport loss', async () => {
    const sessions = new MemorySessionStore();
    const exchanges = new MemoryProofExchangeStore();
    const exchangeId = generateXKOVAMemberOperationAttemptId();
    const requestBodies: Array<{ attempt_id: string; proof_token: string }> = [];
    let calls = 0;
    const fetchImpl = async (_input: RequestInfo | URL, init?: RequestInit) => {
      calls += 1;
      requestBodies.push(JSON.parse(String(init?.body)) as (typeof requestBodies)[number]);
      if (calls <= 2) {
        throw new TypeError('simulated response loss after server commit');
      }
      return json(sessionResponse());
    };
    const firstProcess = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl,
    });

    await expect(
      firstProcess.establishSession({
        exchangeId,
        proofToken: PROOF,
        exchangeStore: exchanges,
        sessionStore: sessions,
        applicationData: { email: 'member@example.test' },
      }),
    ).rejects.toThrow('simulated response loss after server commit');
    expect([...exchanges.records.values()][0]).toMatchObject({ status: 'pending' });

    const recoveredProcess = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl,
    });
    const recovered = await recoveredProcess.establishSession({
      exchangeId,
      exchangeStore: exchanges,
      sessionStore: sessions,
      applicationData: { email: 'ignored-on-recovery@example.test' },
    });

    expect(requestBodies).toHaveLength(3);
    expect(new Set(requestBodies.map((body) => body.attempt_id))).toHaveLength(1);
    expect(new Set(requestBodies.map((body) => body.proof_token))).toEqual(new Set([PROOF]));
    expect(recovered.session.applicationData).toEqual({
      email: 'member@example.test',
    });
    expect([...exchanges.records.values()][0]).toMatchObject({
      status: 'completed',
      sessionReference: recovered.reference,
    });

    const replayedResponse = await recoveredProcess.establishSession({
      exchangeId,
      exchangeStore: exchanges,
      sessionStore: sessions,
      applicationData: { email: 'ignored@example.test' },
    });
    expect(replayedResponse.reference).toBe(recovered.reference);
    expect(calls).toBe(3);
  });

  it('rejects completed direct-proof recovery through another configured client application', async () => {
    const sessions = new MemorySessionStore();
    const exchanges = new MemoryProofExchangeStore();
    const exchangeId = generateXKOVAMemberOperationAttemptId();
    const clientA = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async () => json(sessionResponse()),
    });
    await clientA.establishSession({
      exchangeId,
      proofToken: PROOF,
      exchangeStore: exchanges,
      sessionStore: sessions,
      applicationData: { email: 'member@example.test' },
    });
    expect([...exchanges.records.values()][0]).toMatchObject({
      status: 'completed',
      clientFingerprint: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
    });

    const clientBFetch = vi.fn(async () => json(sessionResponse()));
    const clientB = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: OTHER_PUBLISHABLE_KEY,
      fetchImpl: clientBFetch,
    });
    await expect(
      clientB.establishSession({
        exchangeId,
        exchangeStore: exchanges,
        sessionStore: sessions,
        applicationData: { email: 'other@example.test' },
      }),
    ).rejects.toThrow('different client application');
    expect(clientBFetch).not.toHaveBeenCalled();
  });

  it('recovers when the application-session insert commits but its acknowledgement is lost', async () => {
    const sessions = new MemorySessionStore();
    sessions.commitThenFailNextPut = true;
    const exchanges = new MemoryProofExchangeStore();
    const exchangeId = generateXKOVAMemberOperationAttemptId();
    let calls = 0;
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async () => {
        calls += 1;
        return json(sessionResponse());
      },
    });

    await expect(
      client.establishSession({
        exchangeId,
        proofToken: PROOF,
        exchangeStore: exchanges,
        sessionStore: sessions,
        applicationData: { email: 'member@example.test' },
      }),
    ).rejects.toThrow('lost session-store commit acknowledgement');
    expect(sessions.records).toHaveLength(1);
    expect([...exchanges.records.values()][0]).toMatchObject({ status: 'pending' });

    const recovered = await client.establishSession({
      exchangeId,
      exchangeStore: exchanges,
      sessionStore: sessions,
      applicationData: { email: 'ignored@example.test' },
    });

    expect(recovered.session.sessionId).toBe(SESSION_ID);
    expect(sessions.records).toHaveLength(1);
    expect(calls).toBe(2);
    expect([...exchanges.records.values()][0]).toMatchObject({
      status: 'completed',
      sessionReference: recovered.reference,
    });
  });

  it('serializes refresh rotation and deletes only after exact-session logout', async () => {
    const store = new MemorySessionStore();
    let refreshes = 0;
    let loggedOutSession: string | null = null;
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (input, init) => {
        const path = new URL(String(input)).pathname;
        if (path.endsWith('/proof/exchange')) return json(sessionResponse(SESSION_ID, 1));
        if (path.endsWith('/refresh')) {
          refreshes += 1;
          return json(sessionResponse(NEXT_SESSION_ID, 3600));
        }
        if (path.endsWith('/sign-out')) {
          loggedOutSession = new Headers(init?.headers).get('x-member-session-id');
          return new Response(null, { status: 204 });
        }
        throw new Error(`unexpected path ${path}`);
      },
    });
    const established = await client.establishSession({
      exchangeId: generateXKOVAMemberOperationAttemptId(),
      proofToken: PROOF,
      exchangeStore: new MemoryProofExchangeStore(),
      sessionStore: store,
      applicationData: { email: 'member@example.test' },
    });

    const [first, second] = await Promise.all([
      client.resolveSession({
        reference: established.reference,
        sessionStore: store,
        validateWithXkova: false,
      }),
      client.resolveSession({
        reference: established.reference,
        sessionStore: store,
        validateWithXkova: false,
      }),
    ]);
    expect(refreshes).toBe(1);
    expect(first?.sessionId).toBe(NEXT_SESSION_ID);
    expect(second?.sessionId).toBe(NEXT_SESSION_ID);

    await client.logoutSession({
      reference: established.reference,
      sessionStore: store,
    });
    expect(loggedOutSession).toBe(NEXT_SESSION_ID);
    expect(await store.get(established.reference)).toBeNull();
  });

  it('preserves the server-held session reference when exact logout cannot be confirmed', async () => {
    const store = new MemorySessionStore();
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (input) => {
        const path = new URL(String(input)).pathname;
        if (path.endsWith('/proof/exchange')) return json(sessionResponse());
        if (path.endsWith('/sign-out')) throw new Error('temporary network failure');
        throw new Error(`unexpected path ${path}`);
      },
    });
    const established = await client.establishSession({
      exchangeId: generateXKOVAMemberOperationAttemptId(),
      proofToken: PROOF,
      exchangeStore: new MemoryProofExchangeStore(),
      sessionStore: store,
      applicationData: { email: 'member@example.test' },
    });

    await expect(
      client.logoutSession({ reference: established.reference, sessionStore: store }),
    ).rejects.toThrow('temporary network failure');
    expect(await store.get(established.reference)).not.toBeNull();
  });

  it('preserves local session material when the customer API principal is rejected', async () => {
    const store = new MemorySessionStore();
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (input) => {
        const path = new URL(String(input)).pathname;
        if (path.endsWith('/proof/exchange')) return json(sessionResponse());
        if (path.endsWith('/session')) {
          return json(
            {
              code: 'unauthorized',
              message: 'customer API credential rejected',
              correlation_id: 'corr-principal',
            },
            401,
          );
        }
        throw new Error(`unexpected path ${path}`);
      },
    });
    const established = await client.establishSession({
      exchangeId: generateXKOVAMemberOperationAttemptId(),
      proofToken: PROOF,
      exchangeStore: new MemoryProofExchangeStore(),
      sessionStore: store,
      applicationData: { email: 'member@example.test' },
    });

    await expect(
      client.resolveSession({ reference: established.reference, sessionStore: store }),
    ).rejects.toMatchObject({ code: 'unauthorized' });
    expect(await store.get(established.reference)).not.toBeNull();
  });

  it('deletes local session material when exact session status is terminal', async () => {
    const store = new MemorySessionStore();
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (input) => {
        const path = new URL(String(input)).pathname;
        if (path.endsWith('/proof/exchange')) return json(sessionResponse());
        if (path.endsWith('/session')) {
          return json(
            {
              code: 'member_auth_session_revoked',
              message: 'exact session revoked',
              correlation_id: 'corr-revoked-status',
            },
            401,
          );
        }
        throw new Error(`unexpected path ${path}`);
      },
    });
    const established = await client.establishSession({
      exchangeId: generateXKOVAMemberOperationAttemptId(),
      proofToken: PROOF,
      exchangeStore: new MemoryProofExchangeStore(),
      sessionStore: store,
      applicationData: { email: 'member@example.test' },
    });

    await expect(
      client.resolveSession({ reference: established.reference, sessionStore: store }),
    ).resolves.toBeNull();
    expect(await store.get(established.reference)).toBeNull();
  });

  it('deletes local session material after XKOVA confirms it was already revoked', async () => {
    const store = new MemorySessionStore();
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (input) => {
        const path = new URL(String(input)).pathname;
        if (path.endsWith('/proof/exchange')) return json(sessionResponse());
        if (path.endsWith('/sign-out')) {
          return json(
            {
              code: 'member_auth_session_revoked',
              message: 'session revoked',
              correlation_id: 'corr-revoked',
            },
            401,
          );
        }
        throw new Error(`unexpected path ${path}`);
      },
    });
    const established = await client.establishSession({
      exchangeId: generateXKOVAMemberOperationAttemptId(),
      proofToken: PROOF,
      exchangeStore: new MemoryProofExchangeStore(),
      sessionStore: store,
      applicationData: { email: 'member@example.test' },
    });

    await expect(
      client.logoutSession({ reference: established.reference, sessionStore: store }),
    ).resolves.toBeUndefined();
    expect(await store.get(established.reference)).toBeNull();
  });
});

describe('member BFF browser-boundary helpers', () => {
  it('uses Strict for durable sessions and Lax only for the short callback flow', () => {
    const reference = 'r'.repeat(43);
    const durable = serializeXKOVAMemberSessionCookie({
      cookieName: '__Host-member',
      reference,
      maxAgeSeconds: 3600,
    });
    const flow = serializeXKOVAMemberFlowCookie({
      cookieName: '__Host-member-flow',
      reference,
    });

    expect(durable).toContain('HttpOnly; Secure; SameSite=Strict');
    expect(durable).not.toContain('Domain=');
    expect(flow).toContain('HttpOnly; Secure; SameSite=Lax');
    expect(readXKOVAMemberCookie(`other=x; __Host-member=${reference}`, '__Host-member')).toBe(
      reference,
    );
    expect(readXKOVAMemberCookie('__Host-member=%not-valid', '__Host-member')).toBeNull();
  });

  it('binds CSRF to the exact opaque session reference and exact Origin', () => {
    const secret = 's'.repeat(32);
    const reference = 'r'.repeat(43);
    const token = createXKOVAMemberCsrfToken({
      sessionReference: reference,
      secret,
      now: 1_800_000_000_000,
    });

    expect(
      verifyXKOVAMemberCsrfToken({
        token,
        sessionReference: reference,
        secret,
        now: 1_800_000_100_000,
      }),
    ).toBe(true);
    expect(
      verifyXKOVAMemberCsrfToken({
        token,
        sessionReference: 'q'.repeat(43),
        secret,
        now: 1_800_000_100_000,
      }),
    ).toBe(false);
    expect(
      verifyXKOVAMemberCsrfToken({
        token,
        sessionReference: reference,
        secret,
        now: 1_800_001_000_000,
      }),
    ).toBe(false);
    expect(
      verifyXKOVAMemberCsrfToken({
        token: (() => {
          const parts = token.split('.');
          parts[3] = `${parts[3]!.startsWith('A') ? 'B' : 'A'}${parts[3]!.slice(1)}`;
          return parts.join('.');
        })(),
        sessionReference: reference,
        secret,
        now: 1_800_000_100_000,
      }),
    ).toBe(false);
    expect(() =>
      createXKOVAMemberCsrfToken({
        sessionReference: reference,
        secret,
        ttlSeconds: 24 * 60 * 60 + 1,
      }),
    ).toThrow('must not exceed 24 hours');
    expect(() =>
      assertXKOVAMemberRequestOrigin('https://app.example', ['https://app.example']),
    ).not.toThrow();
    expect(() =>
      assertXKOVAMemberRequestOrigin('https://evil.example', ['https://app.example']),
    ).toThrow('not allowlisted');
    expect(() => assertXKOVAMemberRequestOrigin(null, ['https://app.example'])).toThrow(
      'requires an Origin',
    );
  });
});

describe('member ceremony continuation', () => {
  async function fixture() {
    const sessions = new MemorySessionStore();
    const transactions = new MemoryTransactionStore();
    const sessionReference = 'j'.repeat(43);
    await sessions.put(sessionReference, {
      sessionId: SESSION_ID,
      refreshToken: 'r'.repeat(43),
      accountHolderId: ACCOUNT_HOLDER_ID,
      providerSubject: 'subject',
      expiresAt: Date.now() + 3600_000,
      applicationExpiresAt: Date.now() + 3600_000,
      applicationData: { email: 'test@example.test' },
    });
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const path = new URL(String(input)).pathname;
      if (path.endsWith('/account-center/handoffs'))
        return json({
          handoff_url: 'https://member-login.xkova.com/account?handoff=' + 'a'.repeat(43),
          expires_at: new Date(Date.now() + 240_000).toISOString(),
        });
      if (path.endsWith('/member-actions'))
        return json({
          authorization_method: 'hosted_passkey',
          authorization_url: 'https://member-login.xkova.com/account?handoff=' + 'a'.repeat(43),
          expires_at: new Date(Date.now() + 240_000).toISOString(),
        });
      if (path.endsWith('/handoffs/exchange'))
        return json({ status: 'completed', intent: 'security' });
      throw new Error('unexpected path');
    });
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl,
    });
    const common = {
      sessionReference,
      sessionStore: sessions,
      transactionStore: transactions,
      browserOrigin: 'https://app.example',
      returnUri: 'https://app.example/callback',
    };
    return { client, common, sessions, transactions, fetchImpl };
  }

  it('restores the stored Account Center screen on both initial and recovered completion', async () => {
    const f = await fixture();
    const started = await f.client.beginAccountCenterHandoff({
      ...f.common,
      intent: 'security',
      applicationReturnUri: 'https://app.example/withdraw',
    });
    for (let attempt = 0; attempt < 2; attempt++) {
      const completed = await f.client.completeAccountCenterHandoff({
        ...f.common,
        expectedState: started.state,
        callbackUrl: `${f.common.returnUri}?state=${started.state}&code=${HOSTED_RESULT_CODE}&return_to=https://evil.example`,
      });
      expect(completed).toEqual({
        status: 'completed',
        intent: 'security',
        applicationReturnUri: 'https://app.example/withdraw',
      });
    }
    expect(f.fetchImpl).toHaveBeenCalledTimes(2);
    expect(f.sessions.records.size).toBe(1);
  });

  it.each(['cancelled', 'expired', 'missing_code', 'provider_error'] as const)(
    'preserves exact action review context for %s without granting signing authority',
    async (outcome) => {
      const f = await fixture();
      const started = await f.client.beginMemberAction({
        ...f.common,
        resourceType: 'payment',
        resourceId: 'pay_test',
        action: 'sign',
        applicationReturnUri: 'https://app.example/withdraw/success',
        applicationReviewUri: 'https://app.example/withdraw',
      });
      const [hash, transaction] = [...f.transactions.records.entries()][0]!;
      expect(transaction).toMatchObject({
        actionResource: { type: 'payment', id: 'pay_test', action: 'sign' },
        applicationReviewUri: 'https://app.example/withdraw',
      });
      if (outcome === 'expired')
        await f.transactions.replace(hash, { ...transaction, expiresAt: Date.now() - 1 });
      const query =
        outcome === 'cancelled'
          ? '&error=access_denied'
          : outcome === 'provider_error'
            ? '&error=server_error'
            : '';
      const error = await f.client
        .completeMemberAction({
          ...f.common,
          callbackUrl: `${f.common.returnUri}?state=${started.state}${query}&return_to=https://evil.example`,
          expectedState: started.state,
        })
        .catch((e: unknown) => e);
      expect(error).toMatchObject({
        reason:
          outcome === 'cancelled'
            ? 'authorization_cancelled'
            : outcome === 'expired'
              ? 'transaction_unavailable'
              : outcome === 'provider_error'
                ? 'provider_rejected'
                : 'callback_missing_code',
        applicationReviewUri: 'https://app.example/withdraw',
      });
      expect(error).not.toHaveProperty('signingExchangeCode');
      expect(f.fetchImpl).toHaveBeenCalledTimes(1);
      expect(f.transactions.records.size).toBe(0);
      expect(f.sessions.records.size).toBe(1);
    },
  );

  it('does not reveal or retire an expired transaction to a different client or callback', async () => {
    const f = await fixture();
    const started = await f.client.beginAccountCenterHandoff({
      ...f.common,
      intent: 'security',
      applicationReturnUri: 'https://app.example/withdraw',
    });
    const [hash, transaction] = [...f.transactions.records.entries()][0]!;
    await f.transactions.replace(hash, { ...transaction, expiresAt: 1 });
    const other = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_different',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: f.fetchImpl,
    });
    for (const [client, callback] of [
      [other, f.common.returnUri],
      [f.client, 'https://evil.example/callback'],
    ] as const) {
      const error = await client
        .completeAccountCenterHandoff({
          ...f.common,
          expectedState: started.state,
          callbackUrl: `${callback}?state=${started.state}&error=access_denied`,
        })
        .catch((e: unknown) => e);
      expect(error).not.toHaveProperty('applicationReviewUri');
      expect(f.transactions.records.size).toBe(1);
    }
  });

  it.each([
    'https://evil.example/send',
    'https://user:pw@app.example/send',
    'https://app.example/send#fragment',
  ])('rejects untrusted return locations before any upstream call: %s', async (uri) => {
    const f = await fixture();
    await expect(
      f.client.beginAccountCenterHandoff({
        ...f.common,
        intent: 'security',
        applicationReturnUri: uri,
      }),
    ).rejects.toThrow('exact browser origin');
    await expect(
      f.client.beginMemberAction({
        ...f.common,
        resourceType: 'payment',
        resourceId: 'pay_test',
        action: 'sign',
        applicationReviewUri: uri,
      }),
    ).rejects.toThrow('exact browser origin');
    expect(f.fetchImpl).not.toHaveBeenCalled();
    expect(f.transactions.records.size).toBe(0);
  });

  it('binds each tab to its own HttpOnly cookie and rejects missing, swapped, or duplicate state', () => {
    const prefix = '__Host-example_action';
    const a = 'a'.repeat(43);
    const b = 'b'.repeat(43);
    const nameA = xkovaMemberFlowCookieName(prefix, a);
    const nameB = xkovaMemberFlowCookieName(prefix, b);
    expect(nameA).not.toBe(nameB);
    const cookies = `${nameA}=${a}; ${nameB}=${b}`;
    const read = (state: string, cookieHeader = cookies) =>
      readXKOVAMemberCallbackFlow({
        cookiePrefix: prefix,
        cookieHeader,
        callbackUrl: `https://app.example/callback?state=${state}`,
      });
    expect(read(a)).toEqual({ state: a, cookieName: nameA });
    expect(read(b)).toEqual({ state: b, cookieName: nameB });
    expect(read(a, `${nameA}=${b}`)).toBeNull();
    expect(read(a, '')).toBeNull();
    expect(read(`${a}&state=${b}`)).toBeNull();
    expect(read('%0d%0a')).toBeNull();
    const serialized = serializeXKOVAMemberFlowCookie({ cookieName: nameA, reference: a });
    expect(serialized).toContain('HttpOnly; Secure; SameSite=Lax');
  });
});
