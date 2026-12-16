import { createHash, generateKeyPairSync, sign as signBytes } from 'node:crypto';
import { describe, expect, expectTypeOf, it, vi } from 'vitest';

import {
  XKOVAMemberBffClient,
  XKOVAMemberSessionEndedError,
  isXKOVAMemberSessionTerminalError,
  assertXKOVAMemberRequestOrigin,
  createXKOVAMemberCsrfToken,
  generateXKOVAMemberOperationAttemptId,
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
        currentId = SESSION_ID;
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

  it('uses the refreshed server-held session and exact application on all business calls', async () => {
    const { client, store, reference, fetchImpl } = await fixture({ expired: true });
    const bound = await client.resolveResources({ reference, sessionStore: store });
    expect(bound).not.toBeNull();
    await bound!.resources.self.walletReadiness();
    await bound!.resources.self.verification();
    await bound!.resources.self.sandboxBankingContext();
    await bound!.resources.self.productEnrollment('stablecoin-account');
    await bound!.resources.self.acceptProductEnrollment(
      'stablecoin-account',
      {
        terms_version: '2026-09',
        sandbox_credit: {
          token_deployment_id: '00000000-0000-4000-8000-000000000001',
          amount: '5.00',
        },
      },
      { idempotencyKey: 'enrollment-attempt' },
    );
    await bound!.resources.self.avatar();
    await bound!.resources.self.profile();
    expect(
      fetchImpl.mock.calls.some(
        ([input]) => new URL(String(input)).pathname === '/v1/account-holders/self',
      ),
    ).toBe(true);
    await bound!.resources.payments.recovery('pay_1111111111111111111111');
    await bound!.resources.payments.cancelForMember('pay_1111111111111111111111');
    await bound!.resources.ramps.listFunding({
      account_holder_id: bound!.resources.accountHolderId,
    });
    for (const [input, init] of fetchImpl.mock.calls.filter(
      ([input]) => !String(input).includes('/member-auth/'),
    )) {
      const headers = new Headers(init?.headers);
      expect(headers.get('authorization')).toBe('Bearer xkv_test_server-secret');
      expect(headers.get('x-member-session-id')).toBe(SESSION_ID);
      expect(headers.get('x-xkova-publishable-key')).toBe(PUBLISHABLE_KEY);
      expect(headers.get('x-account-holder-id')).toBe(ACCOUNT_HOLDER_ID);
      expect(init).toMatchObject({ cache: 'no-store', redirect: 'error' });
      if (String(input).endsWith('/avatar'))
        expect(new URL(String(input)).pathname).toBe('/v1/account-holders/self/avatar');
    }
    expectTypeOf(bound!.resources).not.toHaveProperty('requestJson');
    expectTypeOf(bound!.resources).not.toHaveProperty('requestText');
  });

  it('binds product enrollment to the session and encodes the product path', async () => {
    const { client, store, reference, fetchImpl } = await fixture();
    const bound = await client.resolveResources({ reference, sessionStore: store });
    await bound!.resources.self.productEnrollment('another/product');
    const body = { terms_version: 'terms-v1' };
    await bound!.resources.self.acceptProductEnrollment('stablecoin-account', body, {
      idempotencyKey: 'same-award',
    });
    const reads = fetchImpl.mock.calls.find(([input]) =>
      String(input).endsWith('/product-enrollments/another%2Fproduct'),
    );
    expect(reads?.[1]?.method).toBe('GET');
    const write = fetchImpl.mock.calls.find(([input]) =>
      String(input).endsWith('/product-enrollments/stablecoin-account'),
    );
    expect(write?.[1]?.method).toBe('POST');
    expect(JSON.parse(String(write?.[1]?.body))).toEqual(body);
    expect(new Headers(write?.[1]?.headers).get('idempotency-key')).toBe('same-award');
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

  it('can bind resources without a duplicate status read before an immediate API request', async () => {
    const { client, store, reference, fetchImpl } = await fixture();
    const bound = await client.resolveResources({
      reference,
      sessionStore: store,
      validateWithXkova: false,
    });
    expect(bound).not.toBeNull();
    expect(fetchImpl).not.toHaveBeenCalled();

    await bound!.resources.self.walletReadiness();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(String(fetchImpl.mock.calls[0]![0])).not.toContain('/member-auth/session');
    expect(new Headers(fetchImpl.mock.calls[0]![1]?.headers).get('x-member-session-id')).toBe(
      SESSION_ID,
    );
  });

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
  it('enrolls the exact opaque external subject with a stable selector-bound request after response loss', async () => {
    const calls: Array<{ body: unknown; key: string | null; selector: string | null }> = [];
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (url, init) => {
        expect(new URL(String(url)).pathname).toBe('/v1/member-auth/enrollments');
        const headers = new Headers(init?.headers);
        calls.push({
          body: JSON.parse(String(init?.body)),
          key: headers.get('idempotency-key'),
          selector: headers.get('x-xkova-publishable-key'),
        });
        if (calls.length === 1) throw new TypeError('simulated lost response');
        return json({
          account_holder_id: ACCOUNT_HOLDER_ID,
          application_id: SESSION_ID,
          publishable_key: PUBLISHABLE_KEY,
          application_config_version: 4,
          provider_namespace: 'oidc:https://issuer.example/',
          created: true,
        });
      },
    });
    const result = await client.enrollExternalMember({
      externalSub: ' Opaque-Subject ',
      applicationConfigVersion: 4,
      idempotencyKey: 'retained-enrollment-key',
    });
    expect(calls).toHaveLength(2);
    expect(calls[0]).toEqual(calls[1]);
    expect(calls[0]).toMatchObject({
      key: 'retained-enrollment-key',
      selector: PUBLISHABLE_KEY,
      body: {
        external_sub: ' Opaque-Subject ',
        application_config_version: 4,
        publishable_key: PUBLISHABLE_KEY,
      },
    });
    expect(result).toMatchObject({
      accountHolderId: ACCOUNT_HOLDER_ID,
      applicationConfigVersion: 4,
      publishableKey: PUBLISHABLE_KEY,
      created: true,
    });
  });

  it('sends an optional verified sign-in email with enrollment and refuses a malformed one', async () => {
    const bodies: unknown[] = [];
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (_url, init) => {
        bodies.push(JSON.parse(String(init?.body)));
        return json({
          account_holder_id: ACCOUNT_HOLDER_ID,
          application_id: SESSION_ID,
          publishable_key: PUBLISHABLE_KEY,
          application_config_version: 4,
          provider_namespace: 'oidc:https://issuer.example/',
          created: true,
        });
      },
    });
    await client.enrollExternalMember({
      externalSub: 'subject',
      applicationConfigVersion: 4,
      idempotencyKey: 'retained-enrollment-key',
      email: 'member@bank.example',
    });
    expect(bodies[0]).toMatchObject({ external_sub: 'subject', email: 'member@bank.example' });
    await expect(
      client.enrollExternalMember({
        externalSub: 'subject',
        applicationConfigVersion: 4,
        idempotencyKey: 'retained-enrollment-key',
        email: 'two words@bank.example',
      }),
    ).rejects.toThrow('email must be');
    expect(bodies).toHaveLength(1);
  });

  it('does not retry enrollment after a known application-version conflict', async () => {
    const fetchImpl = vi.fn(async () =>
      json(
        { code: 'conflict_state', message: 'Changed configuration', correlation_id: 'test' },
        409,
      ),
    );
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl,
    });
    await expect(
      client.enrollExternalMember({
        externalSub: 'subject',
        applicationConfigVersion: 1,
        idempotencyKey: 'retained',
      }),
    ).rejects.toBeInstanceOf(XKOVAApiError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    await expect(
      client.enrollExternalMember({
        externalSub: '\u0000',
        applicationConfigVersion: 1,
        idempotencyKey: 'retained',
      }),
    ).rejects.toThrow('provider subject');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('stages a one-time provider proof before enrollment and reuses it and the enrollment identity after failure', async () => {
    const transactions = new MemoryTransactionStore();
    const sessions = new MemorySessionStore();
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (url) =>
        new URL(String(url)).pathname.endsWith('/proof/challenges')
          ? json({
              nonce: 'n'.repeat(43),
              expires_at: new Date(Date.now() + 300_000).toISOString(),
            })
          : json(sessionResponse()),
    });
    const started = await client.beginAuthorization({
      proofKind: 'oidc',
      browserOrigin: 'https://app.example',
      redirectUri: 'https://app.example/callback',
      transactionStore: transactions,
    });
    const exchangeProviderCode = vi.fn(async () => ({ proofToken: proofWithNonce(started.nonce) }));
    const keys: string[] = [];
    const ensureMemberEnrollment = vi.fn(
      async ({ idempotencyKey }: { proofToken: string; idempotencyKey: string }) => {
        expect(
          [...transactions.records.values()].some(
            (record) =>
              record.status === 'pending' &&
              record.completionMode === 'provider_proof' &&
              !!record.stagedProviderExchange,
          ),
        ).toBe(true);
        keys.push(idempotencyKey);
        if (keys.length === 1)
          throw new Error('simulated enrollment interruption after provider exchange');
        return {
          accountHolderId: ACCOUNT_HOLDER_ID,
          applicationId: SESSION_ID,
          publishableKey: PUBLISHABLE_KEY,
          applicationConfigVersion: 4,
          providerNamespace: 'oidc:https://issuer.example',
          created: true,
        };
      },
    );
    const input = {
      callbackUrl: `https://app.example/callback?state=${started.state}&code=one-time`,
      expectedState: started.state,
      transactionStore: transactions,
      sessionStore: sessions,
      exchangeProviderCode,
      ensureMemberEnrollment,
      applicationData: { email: 'member@example.test' },
    };
    await expect(client.completeAuthorizationCallback(input)).rejects.toThrow(
      'enrollment interruption',
    );
    const recovered = await client.completeAuthorizationCallback(input);
    expect(exchangeProviderCode).toHaveBeenCalledTimes(1);
    expect(ensureMemberEnrollment).toHaveBeenCalledTimes(2);
    expect(new Set(keys).size).toBe(1);
    expect(recovered.session.accountHolderId).toBe(ACCOUNT_HOLDER_ID);
  });

  it.each(['localhost', '127.0.0.1'])(
    'supports local Hosted and Account Center callbacks on %s',
    async (host) => {
      const origin = `http://${host}:3004`;
      const sessions = new MemorySessionStore();
      const transactions = new MemoryTransactionStore();
      const reference = 'm'.repeat(43);
      await sessions.put(reference, {
        sessionId: SESSION_ID,
        refreshToken: 'r'.repeat(43),
        accountHolderId: ACCOUNT_HOLDER_ID,
        providerSubject: 'local-member',
        expiresAt: Date.now() + 3_600_000,
        applicationExpiresAt: Date.now() + 86_400_000,
        applicationData: { email: 'member@example.test' },
      });
      const fetchImpl = vi.fn(async () =>
        json({
          authorization_url: 'http://localhost:3008/authorize?transaction=local-test',
          handoff_url: 'http://localhost:3008/account?handoff=local-test',
          expires_at: new Date(Date.now() + 240_000).toISOString(),
        }),
      );
      const client = new XKOVAMemberBffClient({
        baseUrl: `http://${host}:4000`,
        apiKey: 'xkv_test_server-secret',
        publishableKey: PUBLISHABLE_KEY,
        fetchImpl,
      });
      await client.beginHostedAuthorization({
        browserOrigin: origin,
        redirectUri: `${origin}/auth/callback`,
        transactionStore: transactions,
      });
      await client.beginAccountCenterHandoff({
        intent: 'security',
        browserOrigin: origin,
        returnUri: `${origin}/account/callback`,
        applicationReturnUri: `${origin}/send`,
        sessionReference: reference,
        sessionStore: sessions,
        transactionStore: transactions,
      });
      expect(fetchImpl).toHaveBeenCalledTimes(2);
    },
  );

  it.each([
    'http://127.0.0.1.example.test',
    'http://127x0x0x1',
    'http://localhost.example.test',
    'http://192.168.1.1',
    'http://127.0.0.1@evil.example',
  ])(
    'rejects HTTP origin and callback lookalikes before sending credentials: %s',
    async (origin) => {
      const fetchImpl = vi.fn();
      const client = new XKOVAMemberBffClient({
        baseUrl: 'http://localhost:4000',
        apiKey: 'xkv_test_server-secret',
        publishableKey: PUBLISHABLE_KEY,
        fetchImpl,
      });
      for (const input of [
        { browserOrigin: origin, redirectUri: 'http://localhost:3004/callback' },
        { browserOrigin: 'http://localhost:3004', redirectUri: `${origin}/callback` },
      ]) {
        await expect(
          client.beginHostedAuthorization({
            ...input,
            transactionStore: new MemoryTransactionStore(),
          }),
        ).rejects.toThrow();
      }
      expect(fetchImpl).not.toHaveBeenCalled();
    },
  );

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
      ).toThrow('must use HTTPS or loopback HTTP');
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

  it('rejects direct action Account Center starts before state or network mutation', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('No HTTP expected');
    });
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl,
    });
    const transactions = new MemoryTransactionStore();
    type StartInput = Parameters<XKOVAMemberBffClient['beginAccountCenterHandoff']>[0];
    expectTypeOf<StartInput['intent']>().toEqualTypeOf<
      'security' | 'sessions' | 'wallet_readiness'
    >();
    await expect(
      client.beginAccountCenterHandoff({
        intent: 'action' as StartInput['intent'],
        browserOrigin: 'https://app.example',
        returnUri: 'https://app.example/callback',
        sessionReference: 's'.repeat(43),
        sessionStore: new MemorySessionStore(),
        transactionStore: transactions,
      }),
    ).rejects.toThrow('Account Center intent is unsupported');
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(transactions.records.size).toBe(0);
  });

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
          expect(calls.at(-1)!.body.attempt_id).toMatch(
            /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
          );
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

  describe('embedded presentation', () => {
    const HOSTED = 'https://member-login.xkova.com';
    const SIGNING = 'https://sign.xkova.com';
    const FRAME = `xfr_${'f'.repeat(32)}`;

    async function embeddedFixture(response: Record<string, unknown>) {
      const sessions = new MemorySessionStore();
      const transactions = new MemoryTransactionStore();
      const sessionReference = 'e'.repeat(43);
      await sessions.put(sessionReference, {
        sessionId: SESSION_ID,
        refreshToken: `refresh_${'r'.repeat(40)}`,
        accountHolderId: ACCOUNT_HOLDER_ID,
        providerSubject: 'provider-subject-301',
        expiresAt: Date.now() + 3_600_000,
        applicationExpiresAt: Date.now() + 86_400_000,
        applicationData: { email: 'member@example.test' },
      });
      const bodies: Record<string, unknown>[] = [];
      const client = new XKOVAMemberBffClient({
        baseUrl: 'https://sandbox-api.xkova.com',
        apiKey: 'xkv_test_server-secret',
        publishableKey: PUBLISHABLE_KEY,
        fetchImpl: async (_input, init) => {
          bodies.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
          return json({ expires_at: new Date(Date.now() + 240_000).toISOString(), ...response });
        },
      });
      const begin = (extra: { presentation?: 'redirect' | 'embedded'; includeStepPlan?: boolean }) =>
        client.beginMemberAction({
          resourceType: 'payment',
          resourceId: 'pay_301',
          action: 'sign',
          browserOrigin: 'https://app.example',
          returnUri: 'https://app.example/member-actions/callback',
          sessionReference,
          sessionStore: sessions,
          transactionStore: transactions,
          ...extra,
        });
      return { begin, bodies, transactions };
    }

    const EMBEDDED = {
      authorization_method: 'hosted_passkey',
      presentation: 'embedded',
      authorization_url: `${HOSTED}/embedded/action/${FRAME}`,
      frame_origins: [HOSTED, SIGNING],
      frame_nonce: 'n'.repeat(43),
      resource: { type: 'payment', id: 'pay_301' },
    };

    it('sends nothing new and returns nothing new when presentation is not passed', async () => {
      const f = await embeddedFixture({
        authorization_method: 'hosted_passkey',
        authorization_url: `${HOSTED}/action?handoff=${'h'.repeat(43)}`,
      });
      const started = await f.begin({});
      expect(f.bodies[0]).not.toHaveProperty('presentation');
      expect(f.bodies[0]).not.toHaveProperty('include');
      expect(Object.keys(started).sort()).toEqual([
        'authorizationMethod',
        'authorizationUrl',
        'expiresAt',
        'state',
      ]);
    });

    it('returns the panel target and removes the callback transaction when embedding is granted', async () => {
      const f = await embeddedFixture({
        ...EMBEDDED,
        step_plan: { version: 1, steps: [], total_steps: 2 },
      });
      const started = await f.begin({ presentation: 'embedded', includeStepPlan: true });
      expect(f.bodies[0]).toMatchObject({ presentation: 'embedded', include: ['step_plan'] });
      if (!('presentation' in started) || started.presentation !== 'embedded') throw new Error('not embedded');
      expect(started.drawer).toEqual({
        url: `${HOSTED}/embedded/action/${FRAME}`,
        nonce: 'n'.repeat(43),
        origins: [HOSTED, SIGNING],
        resource: { type: 'payment', id: 'pay_301' },
        expiresAt: started.expiresAt,
      });
      expect(started.stepPlan).toMatchObject({ version: 1, total_steps: 2 });
      expect(f.transactions.records.size).toBe(0);
      const text = JSON.stringify(started);
      for (const secret of [SESSION_ID, 'refresh_', 'state', 'code_challenge']) expect(text).not.toContain(secret);
    });

    it('reads the in-panel tap permission only when the API states it', async () => {
      const f = await embeddedFixture({ ...EMBEDDED, approval_tap: 'frame' });
      const started = await f.begin({ presentation: 'embedded' });
      if (!('drawer' in started)) throw new Error('not embedded');
      expect(started.drawer.approvalTap).toBe('frame');
      const g = await embeddedFixture({ ...EMBEDDED, approval_tap: 'anything' });
      const plain = await g.begin({ presentation: 'embedded' });
      if (!('drawer' in plain)) throw new Error('not embedded');
      expect(plain.drawer).not.toHaveProperty('approvalTap');
    });

    it('types the redirect downgrade with its reason and keeps the callback transaction', async () => {
      const f = await embeddedFixture({
        authorization_method: 'hosted_passkey',
        authorization_url: `${HOSTED}/action?handoff=${'h'.repeat(43)}`,
        presentation: 'redirect',
        presentation_reason: 'origin_not_embeddable',
      });
      const started = await f.begin({ presentation: 'embedded' });
      expect(started).toMatchObject({
        authorizationMethod: 'hosted_passkey',
        presentation: 'redirect',
        presentationReason: 'origin_not_embeddable',
      });
      expect(f.transactions.records.size).toBe(1);
    });

    it('refuses an embedded start that was not requested or does not match its frame origins', async () => {
      await expect((await embeddedFixture(EMBEDDED)).begin({})).rejects.toThrow(/not requested/);
      for (const broken of [
        { ...EMBEDDED, frame_origins: [SIGNING, HOSTED] },
        { ...EMBEDDED, frame_origins: [HOSTED] },
        { ...EMBEDDED, frame_origins: [HOSTED, `${SIGNING}/x`] },
        { ...EMBEDDED, frame_nonce: 'short' },
        { ...EMBEDDED, resource: { type: 'escrow', id: 'esc_1' } },
        { ...EMBEDDED, resource: { type: 'payment', id: 'pay_other' } },
        { ...EMBEDDED, authorization_url: `${HOSTED}/embedded/action/${FRAME}#x` },
      ]) {
        const f = await embeddedFixture(broken);
        await expect(f.begin({ presentation: 'embedded' })).rejects.toThrow();
        expect(f.transactions.records.size).toBe(0);
      }
    });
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

  it.each(
    ['sessionId', 'accountHolderId', 'providerSubject'].flatMap((field) =>
      [true, false].map((validateWithXkova) => ({ field, validateWithXkova })),
    ),
  )(
    'rejects refresh replacement of $field before persistence (validation=$validateWithXkova)',
    async ({ field, validateWithXkova }) => {
      const store = new MemorySessionStore();
      const attempts: string[] = [];
      let sessionReads = 0;
      const client = new XKOVAMemberBffClient({
        baseUrl: 'https://sandbox-api.xkova.com',
        apiKey: 'xkv_test_server-secret',
        publishableKey: PUBLISHABLE_KEY,
        fetchImpl: async (input, init) => {
          const path = new URL(String(input)).pathname;
          if (path.endsWith('/proof/exchange')) return json(sessionResponse(SESSION_ID, 1));
          if (path.endsWith('/refresh')) {
            const body = JSON.parse(String(init?.body));
            attempts.push(body.attempt_id as string);
            expect(body.refresh_token).toBe(`refresh_${'r'.repeat(40)}`);
            return json({
              ...sessionResponse(field === 'sessionId' ? NEXT_SESSION_ID : SESSION_ID),
              refresh_token: `refresh_${'n'.repeat(40)}`,
              member: {
                account_holder_id:
                  field === 'accountHolderId' ? 'ah_other_member' : ACCOUNT_HOLDER_ID,
                provider_subject:
                  field === 'providerSubject' ? 'other-provider-subject' : 'provider-subject-301',
              },
            });
          }
          if (path.endsWith('/session')) sessionReads += 1;
          throw new Error(`unexpected path ${path}`);
        },
      });
      const established = await client.establishSession({
        exchangeId: generateXKOVAMemberOperationAttemptId(),
        proofToken: PROOF,
        exchangeStore: new MemoryProofExchangeStore(),
        sessionStore: store,
        applicationData: { email: 'original@example.test' },
      });
      const original = await store.get(established.reference);
      for (let retry = 0; retry < 2; retry += 1) {
        await expect(
          client.resolveSession({
            reference: established.reference,
            sessionStore: store,
            validateWithXkova,
          }),
        ).rejects.toThrow('XKOVA member context changed during refresh');
        expect(await store.get(established.reference)).toEqual({
          ...original,
          pendingRefreshAttemptId: attempts[0],
        });
      }
      expect(attempts).toHaveLength(2);
      expect(new Set(attempts).size).toBe(1);
      expect(sessionReads).toBe(0);
    },
  );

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
          return json(sessionResponse(SESSION_ID, 3600));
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
    expect(first?.sessionId).toBe(SESSION_ID);
    expect(second?.sessionId).toBe(SESSION_ID);

    await client.logoutSession({
      reference: established.reference,
      sessionStore: store,
    });
    expect(loggedOutSession).toBe(SESSION_ID);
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
  async function fixture(method = 'hosted_passkey') {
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
          authorization_method: method,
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

  it('retains explicit FI confirmation in the same protected result-code transport', async () => {
    const f = await fixture('xkova_webauthn');
    const started = await f.client.beginMemberAction({
      ...f.common,
      resourceType: 'payment',
      resourceId: 'pay_test',
      action: 'sign',
    });
    expect(started.authorizationMethod).toBe('xkova_webauthn');
    expect([...f.transactions.records.values()][0]).toMatchObject({
      completionMode: 'account_center_result_code',
      actionAuthorization: { method: 'xkova_webauthn' },
    });
  });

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

describe('member session end and session-store contention', () => {
  /** Counts exclusive sections and records whether one is held at a given moment. */
  class CountingStore extends MemorySessionStore {
    held = 0;
    override async runExclusive<T>(reference: string, work: () => Promise<T>): Promise<T> {
      return super.runExclusive(reference, async () => {
        this.held += 1;
        try {
          return await work();
        } finally {
          this.held -= 1;
        }
      });
    }
  }

  async function establishedWith(
    store: MemorySessionStore,
    onPath: (path: string) => Response | Promise<Response>,
    exchangeExpiresIn = 3600,
  ) {
    const client = new XKOVAMemberBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_server-secret',
      publishableKey: PUBLISHABLE_KEY,
      fetchImpl: async (input) => {
        const path = new URL(String(input)).pathname;
        if (path.endsWith('/proof/exchange'))
          return json(sessionResponse(SESSION_ID, exchangeExpiresIn));
        return onPath(path);
      },
    });
    const established = await client.establishSession({
      exchangeId: generateXKOVAMemberOperationAttemptId(),
      proofToken: PROOF,
      exchangeStore: new MemoryProofExchangeStore(),
      sessionStore: store,
      applicationData: { email: 'member@example.test' },
    });
    return { client, reference: established.reference };
  }

  it('raises the typed ended-session error, not a generic Error, for expires_in 0', async () => {
    const store = new MemorySessionStore();
    const { client } = await establishedWith(store, (path) => {
      if (path.endsWith('/refresh')) return json(sessionResponse(SESSION_ID, 0));
      throw new Error(`unexpected path ${path}`);
    });
    const failure = await client
      .refresh(`refresh_${'r'.repeat(40)}`, { attemptId: generateXKOVAMemberOperationAttemptId() })
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(XKOVAMemberSessionEndedError);
    expect(failure).toMatchObject({ code: 'member_auth_session_revoked' });
    expect(isXKOVAMemberSessionTerminalError(failure)).toBe(true);
  });

  it('ends the stored session instead of failing the request when refresh reports no time left', async () => {
    const store = new MemorySessionStore();
    const { client, reference } = await establishedWith(
      store,
      (path) => {
        if (path.endsWith('/refresh')) return json(sessionResponse(SESSION_ID, 0));
        throw new Error(`unexpected path ${path}`);
      },
      1,
    );
    await expect(client.resolveResources({ reference, sessionStore: store })).resolves.toBeNull();
    expect(await store.get(reference)).toBeNull();
  });

  it('identifies terminal session errors without matching error text', () => {
    const api = (code: string, status = 401) =>
      new XKOVAApiError({ status, code, message: 'session expired', correlationId: 'corr' });
    expect(isXKOVAMemberSessionTerminalError(api('member_auth_session_revoked'))).toBe(true);
    expect(isXKOVAMemberSessionTerminalError(api('member_auth_refresh_replay_detected'))).toBe(
      true,
    );
    expect(isXKOVAMemberSessionTerminalError(new XKOVAMemberSessionEndedError('ended'))).toBe(true);
    expect(isXKOVAMemberSessionTerminalError(api('unauthorized'))).toBe(false);
    expect(isXKOVAMemberSessionTerminalError(api('internal_error', 500))).toBe(false);
    expect(isXKOVAMemberSessionTerminalError(new Error('session expired'))).toBe(false);
  });

  it('validates concurrent requests once, without holding the store section', async () => {
    const store = new CountingStore();
    let validations = 0;
    let heldDuringValidation = false;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { client, reference } = await establishedWith(store, async (path) => {
      if (!path.endsWith('/session')) throw new Error(`unexpected path ${path}`);
      validations += 1;
      if (store.held > 0) heldDuringValidation = true;
      await gate;
      return json({
        session_id: SESSION_ID,
        account_holder_id: ACCOUNT_HOLDER_ID,
        provider_subject: 'provider-subject-301',
        expires_at: new Date(Date.now() + 3_600_000).toISOString(),
      });
    });
    const pending = Array.from({ length: 8 }, () =>
      client.resolveResources({ reference, sessionStore: store }),
    );
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(store.held).toBe(0);
    release();
    const resolved = await Promise.all(pending);
    expect(resolved.every((entry) => entry?.session.sessionId === SESSION_ID)).toBe(true);
    expect(validations).toBe(1);
    expect(heldDuringValidation).toBe(false);
  });

  it('keeps the earlier serialized validation when exclusiveValidation is true', async () => {
    const store = new CountingStore();
    let validations = 0;
    let heldDuringValidation = true;
    const { client, reference } = await establishedWith(store, (path) => {
      if (!path.endsWith('/session')) throw new Error(`unexpected path ${path}`);
      validations += 1;
      if (store.held === 0) heldDuringValidation = false;
      return json({
        session_id: SESSION_ID,
        account_holder_id: ACCOUNT_HOLDER_ID,
        provider_subject: 'provider-subject-301',
        expires_at: new Date(Date.now() + 3_600_000).toISOString(),
      });
    });
    await Promise.all(
      Array.from({ length: 3 }, () =>
        client.resolveSession({ reference, sessionStore: store, exclusiveValidation: true }),
      ),
    );
    expect(validations).toBe(3);
    expect(heldDuringValidation).toBe(true);
  });

  it('does not delete a newer session when a stale validation reports the old one ended', async () => {
    const store = new MemorySessionStore();
    const { client, reference } = await establishedWith(store, async (path) => {
      if (!path.endsWith('/session')) throw new Error(`unexpected path ${path}`);
      // A concurrent sign-in replaced the stored session while this read was in flight.
      const stored = (await store.get(reference))!;
      await store.replace(reference, { ...stored, sessionId: NEXT_SESSION_ID });
      return json(
        { code: 'member_auth_session_revoked', message: 'ended', correlation_id: 'corr-ended' },
        401,
      );
    });
    await expect(client.resolveSession({ reference, sessionStore: store })).resolves.toBeNull();
    expect((await store.get(reference))?.sessionId).toBe(NEXT_SESSION_ID);
  });

  it('refreshes once, not on every request, when refresh cannot pass the provider ID token', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const startedAt = new Date('2026-11-22T15:00:00.000Z').getTime();
      vi.setSystemTime(startedAt);
      // The provider ID token ends 45 seconds from now: inside the 60-second window.
      const sessionEnd = startedAt + 45_000;
      const remaining = () => Math.max(0, Math.floor((sessionEnd - Date.now()) / 1000));
      const ended = () =>
        json(
          { code: 'member_auth_session_revoked', message: 'ended', correlation_id: 'corr-end' },
          401,
        );
      let refreshes = 0;
      let validations = 0;
      const store = new MemorySessionStore();
      const { client, reference } = await establishedWith(
        store,
        (path) => {
          if (path.endsWith('/refresh')) {
            refreshes += 1;
            return remaining() > 0 ? json(sessionResponse(SESSION_ID, remaining())) : ended();
          }
          if (path.endsWith('/session')) {
            validations += 1;
            if (Date.now() >= sessionEnd) return ended();
            return json({
              session_id: SESSION_ID,
              account_holder_id: ACCOUNT_HOLDER_ID,
              provider_subject: 'provider-subject-301',
              expires_at: new Date(sessionEnd).toISOString(),
            });
          }
          throw new Error(`unexpected path ${path}`);
        },
        45,
      );

      for (let request = 0; request < 10; request += 1) {
        vi.setSystemTime(startedAt + 500 + request * 3_700);
        const resolved = await client.resolveResources({ reference, sessionStore: store });
        expect(resolved?.session.sessionId).toBe(SESSION_ID);
      }
      expect(refreshes).toBe(1);
      expect(validations).toBe(10);
      expect((await store.get(reference))?.refreshCeilingExpiresAt).toBeDefined();

      // Without per-request validation the stored expiry is the refreshed one; still no storm.
      for (let request = 0; request < 3; request += 1) {
        vi.setSystemTime(startedAt + 38_000 + request * 1_500);
        await client.resolveSession({ reference, sessionStore: store, validateWithXkova: false });
      }
      expect(refreshes).toBe(1);

      // At the end of the ID token the session ends through the terminal path.
      vi.setSystemTime(sessionEnd + 1);
      await expect(client.resolveResources({ reference, sessionStore: store })).resolves.toBeNull();
      expect(refreshes).toBe(2);
      expect(await store.get(reference)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  /**
   * A customer-OIDC session whose XKOVA expiry is an absolute server time.
   * `serverOffsetMs` is how far the XKOVA clock is behind the BFF clock, so a
   * refresh reports the floored seconds the server sees as remaining.
   */
  async function cappedOidcSession(sessionEnd: number, serverOffsetMs: number) {
    let refreshes = 0;
    const store = new MemorySessionStore();
    const serverRemaining = () =>
      Math.max(0, Math.floor((sessionEnd - (Date.now() - serverOffsetMs)) / 1000));
    const { client, reference } = await establishedWith(
      store,
      (path) => {
        if (path.endsWith('/refresh')) {
          refreshes += 1;
          return json(sessionResponse(SESSION_ID, serverRemaining()));
        }
        if (path.endsWith('/session')) {
          return json({
            session_id: SESSION_ID,
            account_holder_id: ACCOUNT_HOLDER_ID,
            provider_subject: 'provider-subject-301',
            expires_at: new Date(sessionEnd).toISOString(),
          });
        }
        throw new Error(`unexpected path ${path}`);
      },
      serverRemaining(),
    );
    return { client, reference, store, refreshes: () => refreshes };
  }

  it('records the refresh ceiling at the validated expiry when refresh reports floored seconds', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const startedAt = new Date('2026-12-02T17:00:00.000Z').getTime();
      vi.setSystemTime(startedAt);
      // The ID token ends on a fractional second, as a real provider exp plus clock does.
      const sessionEnd = startedAt + 3_595_400;
      const { client, reference, store, refreshes } = await cappedOidcSession(sessionEnd, 0);

      // Keep-active reads: validation pins the stored expiry to the XKOVA timestamp.
      await client.resolveResources({ reference, sessionStore: store });
      vi.setSystemTime(startedAt + 240_000);
      const kept = await client.resolveResources({ reference, sessionStore: store });
      expect(kept?.session.expiresAt).toBe(sessionEnd);
      expect(kept?.session.refreshCeilingExpiresAt).toBeUndefined();

      // The lane reads 30 s before the end; the refresh reaches XKOVA a little later,
      // so the floored seconds it reports land short of the XKOVA expiry.
      vi.setSystemTime(sessionEnd - 29_700);
      const near = await client.resolveResources({ reference, sessionStore: store });
      expect(refreshes()).toBe(1);
      expect(near?.session.expiresAt).toBe(sessionEnd);
      expect(near?.session.refreshCeilingExpiresAt).toBe(sessionEnd);
      expect((await store.get(reference))?.refreshCeilingExpiresAt).toBe(sessionEnd);

      // No refresh storm in the final window.
      vi.setSystemTime(sessionEnd - 10_000);
      await client.resolveResources({ reference, sessionStore: store });
      expect(refreshes()).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('records the refresh ceiling when a clock offset makes a capped refresh look like an extension', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const startedAt = new Date('2026-12-02T17:00:00.000Z').getTime();
      vi.setSystemTime(startedAt);
      const sessionEnd = startedAt + 3_595_000;
      // The BFF clock runs three seconds ahead of XKOVA.
      const { client, reference, store, refreshes } = await cappedOidcSession(sessionEnd, 3_000);
      await client.resolveResources({ reference, sessionStore: store });

      vi.setSystemTime(sessionEnd - 30_000);
      const near = await client.resolveResources({ reference, sessionStore: store });
      expect(refreshes()).toBe(1);
      expect(near?.session.expiresAt).toBe(sessionEnd);
      expect(near?.session.refreshCeilingExpiresAt).toBe(sessionEnd);

      for (let request = 0; request < 3; request += 1) {
        vi.setSystemTime(sessionEnd - 25_000 + request * 5_000);
        await client.resolveResources({ reference, sessionStore: store });
      }
      expect(refreshes()).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('moves a ceiling recorded without validation to the validated expiry', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const startedAt = new Date('2026-12-02T17:00:00.000Z').getTime();
      vi.setSystemTime(startedAt);
      const sessionEnd = startedAt + 45_600;
      const { client, reference, store, refreshes } = await cappedOidcSession(sessionEnd, 0);
      vi.setSystemTime(startedAt + 500);
      await client.resolveSession({ reference, sessionStore: store, validateWithXkova: false });
      expect(refreshes()).toBe(1);
      expect((await store.get(reference))?.refreshCeilingExpiresAt).not.toBe(sessionEnd);

      const validated = await client.resolveResources({ reference, sessionStore: store });
      expect(refreshes()).toBe(1);
      expect(validated?.session.expiresAt).toBe(sessionEnd);
      expect(validated?.session.refreshCeilingExpiresAt).toBe(sessionEnd);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps refreshing normally when a refresh extends the session', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const startedAt = new Date('2026-11-22T15:00:00.000Z').getTime();
      vi.setSystemTime(startedAt);
      let refreshes = 0;
      const store = new MemorySessionStore();
      const { client, reference } = await establishedWith(
        store,
        (path) => {
          if (path.endsWith('/refresh')) {
            refreshes += 1;
            return json(sessionResponse(SESSION_ID, 90));
          }
          throw new Error(`unexpected path ${path}`);
        },
        30,
      );
      await client.resolveSession({ reference, sessionStore: store, validateWithXkova: false });
      expect(refreshes).toBe(1);
      expect((await store.get(reference))?.refreshCeilingExpiresAt).toBeUndefined();
      vi.setSystemTime(startedAt + 40_000);
      await client.resolveSession({ reference, sessionStore: store, validateWithXkova: false });
      expect(refreshes).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('accepts a typed refresh window on resolveResources', async () => {
    const store = new MemorySessionStore();
    let refreshes = 0;
    const { client, reference } = await establishedWith(
      store,
      (path) => {
        if (path.endsWith('/refresh')) {
          refreshes += 1;
          return json(sessionResponse(SESSION_ID, 3600));
        }
        throw new Error(`unexpected path ${path}`);
      },
      120,
    );
    await client.resolveResources({ reference, sessionStore: store, validateWithXkova: false });
    expect(refreshes).toBe(0);
    await client.resolveResources({
      reference,
      sessionStore: store,
      validateWithXkova: false,
      refreshSkewSeconds: 300,
    });
    expect(refreshes).toBe(1);
  });
});
