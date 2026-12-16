import { WorkforceRequestsResource } from './resources/workforce-requests';
import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { XKOVAClient } from './client';
import {
  XKOVAWorkforceBffClient,
  XKOVAWorkforceBffError,
  projectXKOVAWorkforceSession,
  serializeXKOVAWorkforceSessionCookie,
  type XKOVAWorkforceStore,
  type XKOVAWorkforceAuthorizationTransaction,
  type StoredXKOVAWorkforceSession,
} from './workforce-bff';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const selector = `xkova_wf_${'w'.repeat(43)}`;
const token = `xwfs_${'s'.repeat(43)}`;
const material = () => ({
  session_token: token,
  refresh_token: `xwfr_${'r'.repeat(43)}`,
  refresh_attempt_token: `xwfa_${'a'.repeat(43)}`,
  session: {
    session_id: uuid(1),
    application_id: uuid(2),
    staff_id: `stf_${'0'.repeat(21)}3`,
    person_id: uuid(4),
    tenant_id: uuid(5),
    workspace_id: uuid(6),
    provider_namespace: 'workforce:oidc:https://identity.example.test/',
    provider_subject: 'owned-test-subject',
    roles: ['treasury_viewer'],
    scopes: ['treasury'],
    resource_grants: {
      treasury_wallet_ids: [`vlt_${'0'.repeat(21)}7`],
      customer_token_ids: [],
    },
    creation_operations: [],
    action_authorization_enabled: false,
    expires_at: new Date(Date.now() + 600_000).toISOString(),
    absolute_expires_at: new Date(Date.now() + 900_000).toISOString(),
  },
});

class Store<T> implements XKOVAWorkforceStore<T> {
  readonly data = new Map<string, T>();
  private tails = new Map<string, Promise<void>>();
  failNextPutAfterWrite = false;
  async put(key: string, value: T) {
    if (this.data.has(key)) throw new Error('Duplicate');
    this.data.set(key, structuredClone(value));
    if (this.failNextPutAfterWrite) {
      this.failNextPutAfterWrite = false;
      throw new Error('write acknowledgement lost');
    }
  }
  async get(key: string) {
    return this.data.has(key) ? structuredClone(this.data.get(key)!) : null;
  }
  async replace(key: string, value: T) {
    if (!this.data.has(key)) throw new Error('Missing');
    this.data.set(key, structuredClone(value));
  }
  async delete(key: string) {
    this.data.delete(key);
  }
  async runExclusive<R>(key: string, work: () => Promise<R>): Promise<R> {
    const previous = this.tails.get(key) ?? Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.tails.set(key, next);
    await previous;
    try {
      return await work();
    } finally {
      release();
      if (this.tails.get(key) === next) this.tails.delete(key);
    }
  }
}

/** Controlled HTTP/provider seams, not real IdP, staff-authority or settlement acceptance. */
async function fixture() {
  const calls: Array<{ path: string; body: Record<string, unknown>; init: RequestInit }> = [];
  let failExchange = false,
    failLogout = false;
  let exchanges = 0;
  const credentials = material();
  const fetchImpl: typeof fetch = async (input, init = {}) => {
    const path = new URL(String(input)).pathname;
    const body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    calls.push({ path, body, init });
    if (path.endsWith('/transactions'))
      return Response.json({
        transaction_id: uuid(9),
        nonce: 'n'.repeat(43),
        expires_at: new Date(Date.now() + 290_000).toISOString(),
        issuer: 'https://identity.example.test/',
        audience: 'registered-client',
        authorization_endpoint: 'https://login.example.test/authorize',
        config_version: 1,
        session_policy_version: 1,
        max_auth_age_seconds: 3600,
        required_acr_values: [],
      });
    if (path.endsWith('/exchange')) {
      exchanges += 1;
      if (failExchange) {
        failExchange = false;
        throw new Error('response lost');
      }
      return Response.json(credentials);
    }
    if (path.endsWith('/sign-out')) {
      if (failLogout) throw new Error('logout response lost');
      return new Response(null, { status: 204 });
    }
    return Response.json(credentials.session);
  };
  const client = new XKOVAWorkforceBffClient({
    baseUrl: 'https://sandbox-api.xkova.com',
    apiKey: 'xkv_test_fixture',
    workforceKey: selector,
    fetchImpl,
  });
  const transactionStore = new Store<XKOVAWorkforceAuthorizationTransaction<{ view: string }>>();
  const sessionStore = new Store<StoredXKOVAWorkforceSession<{ view: string }>>();
  const started = await client.beginAuthorization({
    browserOrigin: 'https://app.example.test',
    redirectUri: 'https://app.example.test/callback',
    transactionStore,
  });
  let providerCalls = 0;
  const input = {
    callbackUrl: `https://app.example.test/callback?state=${started.state}&code=owned-code`,
    expectedState: started.state,
    transactionStore,
    sessionStore,
    applicationData: { view: 'original' },
    exchangeProviderCode: async () => {
      providerCalls += 1;
      return { proofToken: 'controlled-provider-seam' };
    },
  };
  return {
    client,
    started,
    input,
    calls,
    sessionStore,
    transactionStore,
    fetchImpl,
    failExchange: () => {
      failExchange = true;
    },
    failLogout: () => {
      failLogout = true;
    },
    allowLogout: () => {
      failLogout = false;
    },
    counts: () => ({ exchanges, providerCalls }),
  };
}

describe('workforce BFF durable protocol with controlled seams', () => {
  it('stages the proof once and recovers an ambiguous exchange without another provider redemption', async () => {
    const f = await fixture();
    f.failExchange();
    await expect(f.client.completeAuthorizationCallback(f.input)).rejects.toThrow('response lost');
    const result = await f.client.completeAuthorizationCallback({
      ...f.input,
      applicationData: { view: 'changed' },
    });
    expect(f.counts()).toEqual({ providerCalls: 1, exchanges: 2 });
    expect(result.session.applicationData).toEqual({ view: 'original' });
    const exchanges = f.calls.filter((call) => call.path.endsWith('/exchange'));
    expect(exchanges[0]!.body).toEqual(exchanges[1]!.body);
    const projection = JSON.stringify(projectXKOVAWorkforceSession(result.session));
    for (const secret of [
      'session_token',
      'refresh_token',
      'provider_subject',
      'person_id',
      'controlled-provider-seam',
    ])
      expect(projection).not.toContain(secret);
    expect(
      serializeXKOVAWorkforceSessionCookie({
        cookieName: '__Host-workforce',
        reference: result.reference,
        maxAgeSeconds: 300,
      }),
    ).toContain('HttpOnly; Secure; SameSite=Strict');
  });

  it('recovers acknowledged session storage and cannot resurrect logout after a lost response', async () => {
    const f = await fixture();
    f.sessionStore.failNextPutAfterWrite = true;
    await expect(f.client.completeAuthorizationCallback(f.input)).rejects.toThrow(
      'write acknowledgement lost',
    );
    const result = await f.client.completeAuthorizationCallback(f.input);
    expect(f.counts()).toEqual({ providerCalls: 1, exchanges: 1 });
    f.failLogout();
    await expect(
      f.client.logoutSession({ reference: result.reference, sessionStore: f.sessionStore }),
    ).rejects.toThrow();
    expect(
      await f.client.resolveSession({ reference: result.reference, sessionStore: f.sessionStore }),
    ).toBeNull();
    await expect(f.client.completeAuthorizationCallback(f.input)).rejects.toBeInstanceOf(
      XKOVAWorkforceBffError,
    );
    f.allowLogout();
    await f.client.logoutSession({ reference: result.reference, sessionStore: f.sessionStore });
    expect(await f.sessionStore.get(result.reference)).toBeNull();
    await expect(f.client.completeAuthorizationCallback(f.input)).rejects.toBeInstanceOf(
      XKOVAWorkforceBffError,
    );
  });

  it('does not redeem a provider code again after its unrecorded outcome becomes unknown', async () => {
    const f = await fixture();
    let calls = 0;
    const input = {
      ...f.input,
      exchangeProviderCode: async () => {
        calls += 1;
        throw new Error('provider result unknown');
      },
    };
    await expect(f.client.completeAuthorizationCallback(input)).rejects.toThrow(
      'provider result unknown',
    );
    await expect(f.client.completeAuthorizationCallback(input)).rejects.toMatchObject({
      code: 'provider_exchange_outcome_unknown',
    });
    expect(calls).toBe(1);
    expect(f.counts().exchanges).toBe(0);
  });

  it('rejects another client, callback origin or browser state before code exchange', async () => {
    const f = await fixture();
    const other = new XKOVAWorkforceBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'another-principal',
      workforceKey: selector,
      fetchImpl: f.fetchImpl,
    });
    await expect(other.completeAuthorizationCallback(f.input)).rejects.toBeInstanceOf(
      XKOVAWorkforceBffError,
    );
    await expect(
      f.client.completeAuthorizationCallback({
        ...f.input,
        callbackUrl: f.input.callbackUrl.replace('app.example.test', 'other.example.test'),
      }),
    ).rejects.toBeInstanceOf(XKOVAWorkforceBffError);
    await expect(
      f.client.completeAuthorizationCallback({ ...f.input, expectedState: 'z'.repeat(43) }),
    ).rejects.toBeInstanceOf(XKOVAWorkforceBffError);
    expect(f.counts()).toEqual({ providerCalls: 0, exchanges: 0 });
  });

  it('pins workforce resource headers and includes them in production request signatures', async () => {
    const calls: RequestInit[] = [];
    let signed = '';
    const client = XKOVAClient.forWorkforceSession(
      {
        baseUrl: 'https://api.xkova.com',
        apiKey: 'xkv_live_fixture',
        requestSigner: {
          credentialId: uuid(11),
          algorithm: 'ed25519',
          sign: (value) => {
            signed = new TextDecoder().decode(value.data);
            return new Uint8Array(64);
          },
        },
        fetchImpl: async (_url, init = {}) => {
          calls.push(init);
          return Response.json({});
        },
      },
      {
        workforceKey: selector,
        sessionToken: token,
        browserOrigin: 'https://app.example.test',
        humanAuthorization: 'g'.repeat(43),
      },
    );
    await client.treasury.cancelTransfer('trf_fixture', { idempotencyKey: 'frozen-cancel' });
    expect(signed).toContain(`"x-workforce-session": ${token}`);
    expect(signed).toContain(`"x-xkova-workforce-key": ${selector}`);
    expect(signed).toContain(`"x-xkova-human-authorization": ${'g'.repeat(43)}`);
    const headers = new Headers(calls[0]!.headers);
    expect(headers.has('cookie')).toBe(false);
    expect(headers.get('origin')).toBe('https://app.example.test');
    await expect(
      client.requestJson({
        method: 'GET',
        path: '/treasury/wallets',
        headers: { 'X-Workforce-Session': 'replacement' },
      }),
    ).rejects.toThrow('replace');
    await expect(
      client.requestJson({
        method: 'GET',
        path: '/treasury/wallets',
        headers: { 'X-Member-Session-Id': uuid(1) },
      }),
    ).rejects.toThrow('mix');
    await expect(
      client.requestJson({
        method: 'GET',
        path: '/treasury/wallets',
        headers: { Origin: 'https://other.example.test' },
      }),
    ).rejects.toThrow('replace');
    expect(calls).toHaveLength(1);
    expect(createHash('sha256').update(signed).digest('hex')).toHaveLength(64);
  });

  it('uses the exact action locator and fresh provider proof without executing or retrying a mutation', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const locator = 'l'.repeat(43);
    let denyProof = false;
    const review = {
      operation: 'treasury.transfer.cancel',
      request: { transfer_id: 'trf_fixture' },
    };
    const client = new XKOVAWorkforceBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_fixture',
      workforceKey: selector,
      fetchImpl: async (input, init = {}) => {
        calls.push({ url: String(input), init });
        if (String(input).endsWith('/complete')) {
          if (denyProof) throw new Error('controlled lost action response');
          return Response.json({
            grant_token: 'g'.repeat(43),
            expires_at: new Date(Date.now() + 60_000).toISOString(),
          });
        }
        return Response.json({
          operation: 'treasury.transfer.cancel',
          proof_method: 'external_oidc',
          nonce: locator,
          issuer: 'https://identity.example.test/',
          audience: 'registered-client',
          authorization_endpoint: 'https://identity.example.test/authorize',
          max_auth_age_seconds: 60,
          required_acr_values: ['qualified-acr'],
          required_amr_values: ['mfa'],
          review,
          review_digest: 'a'.repeat(64),
          expires_at: new Date(Date.now() + 60_000).toISOString(),
        });
      },
    });
    const input = {
      authorizationToken: locator,
      sessionToken: token,
      browserOrigin: 'https://app.example.test',
    };
    expect((await client.inspectAction(input)).review).toEqual(review);
    expect((await client.beginActionProof(input)).nonce).toBe(locator);
    expect(
      (
        await client.completeActionProof({
          ...input,
          nonce: locator,
          proofToken: 'genuine-provider-token-contract-seam',
        })
      ).grant_token,
    ).toHaveLength(43);
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      `/v1/workforce-auth/actions/${locator}`,
      `/v1/workforce-auth/actions/${locator}/begin`,
      `/v1/workforce-auth/actions/${locator}/complete`,
    ]);
    const before = calls.length;
    await expect(
      client.completeActionProof({ ...input, nonce: 'wrong', proofToken: 'proof' }),
    ).rejects.toBeInstanceOf(XKOVAWorkforceBffError);
    expect(calls).toHaveLength(before);
    denyProof = true;
    await expect(
      client.completeActionProof({
        ...input,
        nonce: locator,
        proofToken: 'genuine-provider-token-contract-seam',
      }),
    ).rejects.toThrow('controlled lost');
    expect(calls).toHaveLength(before + 1);
    for (const call of calls) {
      const headers = new Headers(call.init.headers);
      expect(headers.get('origin')).toBe(input.browserOrigin);
      expect(headers.get('x-workforce-session')).toBe(token);
      expect(headers.get('x-xkova-workforce-key')).toBe(selector);
    }
  });
});

describe('workforce creation transport, controlled API response only', () => {
  it('reserves a typed exact body and pins the server reservation on the unchanged execution', async () => {
    const calls: { url: string; headers: Headers; body: unknown }[] = [];
    const reservation = '11111111-1111-4111-8111-111111111111';
    const client = XKOVAClient.forWorkforceSession(
      {
        baseUrl: 'https://sandbox-api.example.invalid',
        apiKey: 'xkv_test_' + '1'.repeat(32),
        fetchImpl: async (url, init) => {
          calls.push({
            url: String(url),
            headers: new Headers(init?.headers),
            body: init?.body ? JSON.parse(String(init.body)) : null,
          });
          return new Response(
            JSON.stringify({
              request_id: reservation,
              request_kind: 'creation',
              operation: 'treasury.wallet.create',
              chain_id: '22222222-2222-4222-8222-222222222222',
              target_resource_id: null,
              reserved_resource_id: 'vlt_0000000000000000000000',
              operation_id: null,
              assignment_required: true,
              state: 'reserved',
              outcome: 'unresolved',
              approval: null,
              result_reference: null,
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        },
      },
      {
        workforceKey: 'xkova_wf_' + 'k'.repeat(43),
        sessionToken: 'xwfs_' + 's'.repeat(43),
        browserOrigin: 'https://app.example.invalid',
        requestId: reservation,
      },
    );
    const creations = new WorkforceRequestsResource(client);
    const request = {
      operation: 'treasury.wallet.create' as const,
      request_body: {
        chain_id: '22222222-2222-4222-8222-222222222222',
        name: 'Reviewed',
        signer_staff_ids: ['stf_0000000000000000000000'],
        threshold: 1,
        acknowledged_unsafe: true,
      },
    };
    await creations.reserve(request, { idempotencyKey: 'stable-attempt' });
    await client.treasury.createWallet(request.request_body, { idempotencyKey: 'stable-attempt' });
    await creations.receipt(reservation);
    expect(calls).toHaveLength(3);
    expect(calls[0]!.body).toEqual(request);
    expect(calls[1]!.body).toEqual(request.request_body);
    expect(calls[1]!.headers.get('x-xkova-workforce-request')).toBe(reservation);
    expect(calls[1]!.headers.get('idempotency-key')).toBe('stable-attempt');
    expect(calls[2]!.url).toContain(`/workforce-auth/requests/${reservation}`);
  });
});

describe('workforce session resolution and session-store contention', () => {
  class CountingStore<T> extends Store<T> {
    held = 0;
    override async runExclusive<R>(key: string, work: () => Promise<R>): Promise<R> {
      return super.runExclusive(key, async () => {
        this.held += 1;
        try {
          return await work();
        } finally {
          this.held -= 1;
        }
      });
    }
  }

  async function established(
    inspect: (
      store: CountingStore<StoredXKOVAWorkforceSession<{ view: string }>>,
    ) => Promise<Response>,
  ) {
    const f = await fixture();
    const result = await f.client.completeAuthorizationCallback(f.input);
    const store = new CountingStore<StoredXKOVAWorkforceSession<{ view: string }>>();
    await store.put(result.reference, (await f.sessionStore.get(result.reference))!);
    const client = new XKOVAWorkforceBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_fixture',
      workforceKey: selector,
      fetchImpl: async (input) => {
        const path = new URL(String(input)).pathname;
        if (!path.endsWith('/workforce-auth/session')) throw new Error(`unexpected path ${path}`);
        return inspect(store);
      },
    });
    return { client, store, reference: result.reference };
  }

  it('inspects concurrent requests once, without holding the store section', async () => {
    let inspections = 0;
    let heldDuringInspection = false;
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { client, store, reference } = await established(async (counting) => {
      inspections += 1;
      if (counting.held > 0) heldDuringInspection = true;
      await gate;
      return Response.json(material().session);
    });
    const pending = Array.from({ length: 6 }, () =>
      client.resolveSession({ reference, sessionStore: store }),
    );
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(store.held).toBe(0);
    release();
    const resolved = await Promise.all(pending);
    expect(resolved.every((entry) => entry?.material.session_token === token)).toBe(true);
    expect(inspections).toBe(1);
    expect(heldDuringInspection).toBe(false);
  });

  it('keeps the earlier serialized inspection when exclusiveValidation is true', async () => {
    let inspections = 0;
    let alwaysHeld = true;
    const { client, store, reference } = await established(async (counting) => {
      inspections += 1;
      if (counting.held === 0) alwaysHeld = false;
      return Response.json(material().session);
    });
    await Promise.all(
      Array.from({ length: 3 }, () =>
        client.resolveSession({ reference, sessionStore: store, exclusiveValidation: true }),
      ),
    );
    expect(inspections).toBe(3);
    expect(alwaysHeld).toBe(true);
  });

  it('refreshes once, not on every request, when the absolute limit caps the expiry', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const startedAt = new Date('2026-11-22T15:00:00.000Z').getTime();
      vi.setSystemTime(startedAt);
      const f = await fixture();
      const result = await f.client.completeAuthorizationCallback(f.input);
      const original = (await f.sessionStore.get(result.reference))!;
      // The absolute limit is 20 seconds away: inside the 30-second refresh window.
      const sessionEnd = startedAt + 20_000;
      const capped = <S extends { expires_at: string }>(session: S): S => ({
        ...session,
        expires_at: new Date(sessionEnd).toISOString(),
        absolute_expires_at: new Date(sessionEnd).toISOString(),
      });
      const store = new Store<StoredXKOVAWorkforceSession<{ view: string }>>();
      await store.put(result.reference, {
        ...original,
        material: { ...original.material, session: capped(original.material.session) },
      });
      const ended = () =>
        Response.json(
          { code: 'workforce_session_revoked', message: 'ended', correlation_id: 'corr' },
          { status: 401 },
        );
      let refreshes = 0;
      const client = new XKOVAWorkforceBffClient({
        baseUrl: 'https://sandbox-api.xkova.com',
        apiKey: 'xkv_test_fixture',
        workforceKey: selector,
        fetchImpl: async (input) => {
          const path = new URL(String(input)).pathname;
          if (Date.now() >= sessionEnd && path.endsWith('/workforce-auth/refresh')) {
            refreshes += 1;
            return ended();
          }
          if (path.endsWith('/workforce-auth/refresh')) {
            refreshes += 1;
            const rotated = material();
            return Response.json({ ...rotated, session: capped(rotated.session) });
          }
          if (path.endsWith('/workforce-auth/session')) {
            if (Date.now() >= sessionEnd) return ended();
            return Response.json(capped(material().session));
          }
          throw new Error(`unexpected path ${path}`);
        },
      });

      for (let request = 0; request < 8; request += 1) {
        vi.setSystemTime(startedAt + 1_000 + request * 2_000);
        const resolved = await client.resolveSession({
          reference: result.reference,
          sessionStore: store,
        });
        expect(resolved?.material.session.session_id).toBe(uuid(1));
      }
      expect(refreshes).toBe(1);
      expect((await store.get(result.reference))?.refreshCeilingExpiresAt).toBe(sessionEnd);

      vi.setSystemTime(sessionEnd + 1);
      await expect(
        client.resolveSession({ reference: result.reference, sessionStore: store }),
      ).resolves.toBeNull();
      expect(refreshes).toBe(2);
      expect((await store.get(result.reference))?.logoutPending).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('marks the session logout-pending when the inspection rejects it', async () => {
    const { client, store, reference } = await established(async () =>
      Response.json(
        { code: 'workforce_session_revoked', message: 'ended', correlation_id: 'corr' },
        { status: 401 },
      ),
    );
    await expect(client.resolveSession({ reference, sessionStore: store })).resolves.toBeNull();
    expect((await store.get(reference))?.logoutPending).toBe(true);
    await expect(client.resolveSession({ reference, sessionStore: store })).resolves.toBeNull();
  });
});

describe('workforce application startup check', () => {
  it('reads status with the bearer and selector only, never a session or a sign-in', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const client = new XKOVAWorkforceBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_fixture',
      workforceKey: selector,
      fetchImpl: async (input, init = {}) => {
        calls.push({ url: String(input), init });
        return Response.json({
          application_id: uuid(2),
          name: 'Staff portal',
          workspace_id: uuid(6),
          workspace_mode: 'sandbox',
          ready: true,
        });
      },
    });
    await expect(client.getApplicationStatus()).resolves.toEqual({
      application_id: uuid(2),
      name: 'Staff portal',
      workspace_id: uuid(6),
      workspace_mode: 'sandbox',
      ready: true,
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe('https://sandbox-api.xkova.com/v1/workforce-auth/status');
    const headers = new Headers(calls[0]!.init.headers);
    expect(calls[0]!.init.method).toBe('GET');
    expect(headers.get('X-XKOVA-Workforce-Key')).toBe(selector);
    expect(headers.get('Authorization')).toBe('Bearer xkv_test_fixture');
    expect(headers.has('X-Workforce-Session')).toBe(false);
  });

  it('rejects a malformed status response', async () => {
    const client = new XKOVAWorkforceBffClient({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_fixture',
      workforceKey: selector,
      fetchImpl: async () =>
        Response.json({
          application_id: uuid(2),
          name: 'Staff portal',
          workspace_id: uuid(6),
          workspace_mode: 'sandbox',
          ready: false,
        }),
    });
    await expect(client.getApplicationStatus()).rejects.toThrow(
      'Invalid workforce application status',
    );
  });
});
