import { describe, expect, expectTypeOf, it } from 'vitest';

import { XKOVAApiError } from './errors';
import {
  XKOVAMemberBffClient,
  assertXKOVAMemberMutation,
  classifyXKOVAMemberExperienceError,
  createXKOVAMemberCsrfToken,
  isXKOVAMemberExperienceError,
  projectXKOVAInPageConfirmation,
  projectXKOVAInPageSignInCodeSent,
  projectXKOVAInPageSignInSetup,
  projectXKOVAInPageStart,
  projectXKOVAPasskeyEnrolmentStart,
  projectXKOVAPasskeySignInStart,
  XKOVA_MEMBER_EXPERIENCE_ERROR_CODES,
  type StoredXKOVAMemberSession,
  type XKOVAAuthenticationResponseJSON,
  type XKOVABeginMemberActionInput,
  type XKOVAMemberActionAuthorizationStart,
  type XKOVAMemberActionEmbeddedStart,
  type XKOVAMemberActionInPageStart,
  type XKOVAMemberAuthorizationTransaction,
  type XKOVAMemberAuthorizationTransactionStore,
  type XKOVAMemberSessionStore,
  type XKOVARegistrationResponseJSON,
} from './member-bff';

const API = 'https://sandbox-api.xkova.com';
const SITE = 'https://app.example.com';
const SIGNING = 'https://sign.xkova.com';
const PUBLISHABLE_KEY = `xkova_pk_sandbox_${'a'.repeat(32)}`;
const SESSION_ID = '00000000-0000-4000-8000-000000000501';
const ACTION_ID = '00000000-0000-4000-8000-000000000502';
const APPLICATION_ID = '00000000-0000-4000-8000-000000000503';
const PASSKEY_ID = '00000000-0000-4000-8000-000000000504';
const CEREMONY_ID = '00000000-0000-4000-8000-000000000505';
const ACCOUNT_HOLDER_ID = 'ah_00000000000000000000000000000501';
const CEREMONY_TOKEN = 'c'.repeat(43);
const FLOW_TOKEN = 'f'.repeat(43);
const FRAME_ID = `xfr_${'q'.repeat(32)}`;
const FRAME_NONCE = 'n'.repeat(43);
const DIGEST = 'd'.repeat(64);
const REFERENCE = 'r'.repeat(43);

interface AppData {
  readonly email: string;
}

class MemorySessionStore implements XKOVAMemberSessionStore<AppData> {
  readonly records = new Map<string, StoredXKOVAMemberSession<AppData>>();
  readonly puts: string[] = [];
  async put(reference: string, session: StoredXKOVAMemberSession<AppData>): Promise<void> {
    this.puts.push(reference);
    this.records.set(reference, session);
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
  async runExclusive<T>(_reference: string, work: () => Promise<T>): Promise<T> {
    return work();
  }
}

class MemoryTransactionStore implements XKOVAMemberAuthorizationTransactionStore<AppData> {
  readonly records = new Map<string, XKOVAMemberAuthorizationTransaction<AppData>>();
  async put(hash: string, transaction: XKOVAMemberAuthorizationTransaction<AppData>): Promise<void> {
    this.records.set(hash, transaction);
  }
  async get(hash: string): Promise<XKOVAMemberAuthorizationTransaction<AppData> | null> {
    return this.records.get(hash) ?? null;
  }
  async replace(hash: string, transaction: XKOVAMemberAuthorizationTransaction<AppData>): Promise<void> {
    this.records.set(hash, transaction);
  }
  async delete(hash: string): Promise<void> {
    this.records.delete(hash);
  }
  async runExclusive<T>(_hash: string, work: () => Promise<T>): Promise<T> {
    return work();
  }
}

interface RecordedCall {
  readonly method: string;
  readonly path: string;
  readonly headers: Headers;
  readonly body: Record<string, unknown> | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function apiError(code: string, status: number, details?: Record<string, unknown>): Response {
  return json({ code, message: 'refused', correlation_id: 'corr_1', ...(details && { details }) }, status);
}

function fixture(responder: Responder) {
  const calls: RecordedCall[] = [];
  const client = new XKOVAMemberBffClient({
    baseUrl: API,
    apiKey: 'xkv_test_server-secret',
    publishableKey: PUBLISHABLE_KEY,
    fetchImpl: async (input, init) => {
      const url = new URL(String(input));
      const call: RecordedCall = {
        method: init?.method ?? 'GET',
        path: url.pathname,
        headers: new Headers(init?.headers),
        body: init?.body === undefined ? undefined : (JSON.parse(String(init.body)) as Record<string, unknown>),
      };
      calls.push(call);
      return responder(call);
    },
  });
  const sessions = new MemorySessionStore();
  const transactions = new MemoryTransactionStore();
  return { client, calls, sessions, transactions };
}

async function withSession(sessions: MemorySessionStore): Promise<void> {
  await sessions.put(REFERENCE, {
    sessionId: SESSION_ID,
    refreshToken: `refresh_${'r'.repeat(40)}`,
    accountHolderId: ACCOUNT_HOLDER_ID,
    providerSubject: 'subject-501',
    expiresAt: Date.now() + 3_600_000,
    applicationExpiresAt: Date.now() + 86_400_000,
    applicationData: { email: 'member@example.test' },
  });
}

function future(ms = 240_000): string {
  return new Date(Date.now() + ms).toISOString();
}

const CREATION_OPTIONS = {
  rp: { id: 'app.example.com', name: 'Northwind Pay' },
  user: { id: 'dXNlcmhhbmRsZQ', name: 'm***@example.com', displayName: 'm***@example.com' },
  challenge: 'Y2hhbGxlbmdlLWNyZWF0ZQ',
  pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
  authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
  excludeCredentials: [],
  attestation: 'none',
};

const REQUEST_OPTIONS = {
  challenge: 'Y2hhbGxlbmdlLWdldA',
  rpId: 'app.example.com',
  allowCredentials: [{ id: 'Y3JlZGVudGlhbA', type: 'public-key' }],
  userVerification: 'required',
};

const REVIEW_DISPLAY = {
  kind: 'payment',
  title: 'Confirm Payment',
  amount: { value: '15.00', asset: 'dUSDC' },
  total: { value: '15.10', asset: 'dUSDC', fee: '0.10' },
  rows: [{ label: 'To', value: 'Sam Lee', detail: `0x${'4'.repeat(40)}`, kind: 'address' }],
  complete: true,
};

const EXPERIENCE = {
  application_id: APPLICATION_ID,
  experience: 'developer',
  sign_in: 'xkova_hosted',
  confirmation_proof: 'customer_passkey',
  site_origin: SITE,
  passkey_rp_id: 'app.example.com',
  branding: {
    display_name: 'Northwind Pay',
    logo_url: 'https://assets.xkova.com/logo.png',
    primary_color: '#4338CA',
    surface_color: '#EEEDFB',
    secured_by_xkova: true,
  },
  config_version: 7,
};

const ASSERTION: XKOVAAuthenticationResponseJSON = {
  id: 'Y3JlZGVudGlhbA',
  rawId: 'Y3JlZGVudGlhbA',
  type: 'public-key',
  response: {
    clientDataJSON: 'eyJ0eXBlIjoid2ViYXV0aG4uZ2V0In0',
    authenticatorData: 'YXV0aGRhdGE',
    signature: 'c2lnbmF0dXJl',
    userHandle: 'dXNlcmhhbmRsZQ',
  },
  clientExtensionResults: {},
};

const REGISTRATION: XKOVARegistrationResponseJSON = {
  id: 'bmV3Y3JlZA',
  rawId: 'bmV3Y3JlZA',
  type: 'public-key',
  response: {
    clientDataJSON: 'eyJ0eXBlIjoid2ViYXV0aG4uY3JlYXRlIn0',
    attestationObject: 'o2NmbXRkbm9uZQ',
    transports: ['internal', 'hybrid'],
  },
  authenticatorAttachment: 'platform',
  clientExtensionResults: {},
};

const SIGNING_FRAME = {
  frame_id: FRAME_ID,
  nonce: FRAME_NONCE,
  frame_url: `${SIGNING}/embedded/in-page/${FRAME_ID}`,
  frame_origin: SIGNING,
};
const FRAME_KEY = 'K'.repeat(43);

const SIGNING_TARGET = {
  signing: {
    frame_id: FRAME_ID,
    nonce: FRAME_NONCE,
    frame_url: `${SIGNING}/embedded/in-page/${FRAME_ID}`,
    frame_origin: SIGNING,
    expires_at: future(60_000),
  },
};

function sessionMaterial(sessionId = SESSION_ID): Record<string, unknown> {
  return {
    session_id: sessionId,
    refresh_token: `refresh_${'s'.repeat(40)}`,
    expires_in: 3600,
    member: { account_holder_id: ACCOUNT_HOLDER_ID, provider_subject: 'subject-501' },
  };
}

describe('experience read', () => {
  it('reads the application experience with the API key and no member session', async () => {
    const f = fixture(() => json(EXPERIENCE));
    const experience = await f.client.getExperience();
    expect(f.calls).toHaveLength(1);
    expect(f.calls[0]).toMatchObject({ method: 'GET', path: '/v1/member-experience/application' });
    expect(f.calls[0]!.headers.get('x-member-session-id')).toBeNull();
    expect(f.calls[0]!.headers.get('authorization')).toBe('Bearer xkv_test_server-secret');
    expect(f.calls[0]!.headers.get('x-xkova-publishable-key')).toBe(PUBLISHABLE_KEY);
    expect(experience).toEqual({
      applicationId: APPLICATION_ID,
      experience: 'developer',
      signIn: 'xkova_hosted',
      confirmationProof: 'customer_passkey',
      siteOrigin: SITE,
      passkeyRpId: 'app.example.com',
      branding: {
        displayName: 'Northwind Pay',
        logoUrl: 'https://assets.xkova.com/logo.png',
        primaryColor: '#4338CA',
        surfaceColor: '#EEEDFB',
        securedByXKOVA: true,
      },
      configVersion: 7,
    });
  });

  it('refuses an experience whose shape breaks the contract', async () => {
    for (const broken of [
      { ...EXPERIENCE, passkey_rp_id: 'example.com' },
      { ...EXPERIENCE, experience: 'independent' },
      { ...EXPERIENCE, experience: 'bank', sign_in: 'oidc' },
      { ...EXPERIENCE, experience: 'bank', sign_in: 'xkova_hosted', branding: { ...EXPERIENCE.branding, secured_by_xkova: false } },
      { ...EXPERIENCE, confirmation_proof: 'institution_step_up' },
      { ...EXPERIENCE, branding: { ...EXPERIENCE.branding, primary_color: 'red' } },
      { ...EXPERIENCE, site_origin: `${SITE}/path` },
      { ...EXPERIENCE, config_version: 0 },
    ]) {
      await expect(fixture(() => json(broken)).client.getExperience()).rejects.toThrow();
    }
    const independent = {
      ...EXPERIENCE,
      experience: 'independent',
      site_origin: null,
      passkey_rp_id: null,
    };
    await expect(fixture(() => json(independent)).client.getExperience()).resolves.toMatchObject({
      experience: 'independent',
      siteOrigin: null,
    });
    const bank = {
      ...EXPERIENCE,
      experience: 'bank',
      sign_in: 'oidc',
      confirmation_proof: 'institution_step_up',
      branding: { ...EXPERIENCE.branding, secured_by_xkova: false },
    };
    await expect(fixture(() => json(bank)).client.getExperience()).resolves.toMatchObject({
      experience: 'bank',
      branding: { securedByXKOVA: false },
    });
  });
});

describe('in-page member action begin', () => {
  type ConfirmationFixture =
    | Record<string, unknown>
    | ((requestBody: Record<string, unknown>) => Record<string, unknown>);

  async function begin(
    confirmation: ConfirmationFixture,
    method = 'customer_passkey',
    extra: Record<string, unknown> = {},
  ) {
    const f = fixture((call) =>
      json({
        presentation: 'in_page',
        action_id: ACTION_ID,
        authorization_method: method,
        review: { amount: '15.00', asset: 'dUSDC' },
        review_digest: DIGEST,
        review_display: REVIEW_DISPLAY,
        confirmation: typeof confirmation === 'function' ? confirmation(call.body!) : confirmation,
        signing_frame: SIGNING_FRAME,
        expires_at: future(),
        ...extra,
      }),
    );
    await withSession(f.sessions);
    const started = await f.client.beginMemberAction({
      resourceType: 'payment',
      resourceId: 'pay_501',
      action: 'sign',
      browserOrigin: SITE,
      returnUri: `${SITE}/payments/review`,
      sessionReference: REFERENCE,
      sessionStore: f.sessions,
      transactionStore: f.transactions,
      presentation: 'in_page',
    });
    return { ...f, started };
  }

  it('sends presentation in_page and returns the passkey status and the signing frame', async () => {
    const { calls, started, transactions } = await begin({ kind: 'passkey', passkey_status: 'ready' });
    expectTypeOf(started).toEqualTypeOf<XKOVAMemberActionInPageStart>();
    expect(calls[0]).toMatchObject({ method: 'POST', path: '/v1/member-actions' });
    expect(calls[0]!.body).toMatchObject({
      presentation: 'in_page',
      resource_type: 'payment',
      resource_id: 'pay_501',
      action: 'sign',
      origin: SITE,
    });
    expect(calls[0]!.headers.get('x-member-session-id')).toBe(SESSION_ID);
    expect(started).toMatchObject({
      presentation: 'in_page',
      actionId: ACTION_ID,
      authorizationMethod: 'customer_passkey',
      reviewDigest: DIGEST,
      confirmation: { kind: 'passkey', passkeyStatus: 'ready' },
      signingFrame: {
        frameId: FRAME_ID,
        nonce: FRAME_NONCE,
        frameUrl: `${SIGNING}/embedded/in-page/${FRAME_ID}`,
        frameOrigin: SIGNING,
      },
    });
    expect(started.reviewDisplay.rows[0]).toEqual({
      label: 'To',
      value: 'Sam Lee',
      detail: `0x${'4'.repeat(40)}`,
      kind: 'address',
    });
    expect(transactions.records.size).toBe(0);
  });

  it('projects a browser view with no ceremony token, verifier, digest or session', async () => {
    const { started } = await begin({ kind: 'passkey', passkey_status: 'ready' });
    const view = projectXKOVAInPageStart(started);
    const text = JSON.stringify(view);
    for (const secret of [CEREMONY_TOKEN, SESSION_ID, 'refresh_', 'codeVerifier', 'ceremony']) {
      expect(text).not.toContain(secret);
    }
    expect(view).toEqual({
      presentation: 'in_page',
      actionId: ACTION_ID,
      reviewDisplay: started.reviewDisplay,
      confirmation: { kind: 'passkey', passkeyStatus: 'ready' },
      signingFrame: started.signingFrame,
      expiresAt: started.expiresAt,
    });
  });

  it('reports enrolment_required for a member without a passkey', async () => {
    const { started } = await begin({ kind: 'passkey', passkey_status: 'enrolment_required' });
    expect(started.confirmation).toEqual({ kind: 'passkey', passkeyStatus: 'enrolment_required' });
    expect(projectXKOVAInPageStart(started).confirmation).toEqual({
      kind: 'passkey',
      passkeyStatus: 'enrolment_required',
    });
  });

  it('binds the institution step-up to the PKCE values the SDK sent', async () => {
    const echo = (body: Record<string, unknown>) => ({
      kind: 'institution_step_up',
      issuer: 'https://login.bank.example',
      audience: 'bank-client',
      state: body['state'],
      code_challenge: body['code_challenge'],
      code_challenge_method: 'S256',
      max_auth_age_seconds: 300,
      required_acr_values: ['urn:bank:mfa'],
      required_amr_values: ['hwk'],
    });
    const { started, calls } = await begin(echo, 'institution_step_up');
    if (started.confirmation.kind !== 'institution_step_up') throw new Error('not a step-up');
    expect(started.confirmation.state).toBe(calls[0]!.body!['state']);
    expect(started.confirmation.codeChallenge).toBe(calls[0]!.body!['code_challenge']);
    expect(started.confirmation.codeVerifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const view = JSON.stringify(projectXKOVAInPageStart(started));
    expect(view).not.toContain(started.confirmation.codeVerifier);
    await expect(
      begin((body) => ({ ...echo(body), state: 's'.repeat(43) }), 'institution_step_up'),
    ).rejects.toThrow(/different request/);
  });

  it('refuses a malformed in-page start and removes the callback transaction', async () => {
    for (const [confirmation, method, extra] of [
      [{ kind: 'passkey', passkey_status: 'unknown' }, 'customer_passkey', {}],
      [{ kind: 'passkey', passkey_status: 'ready' }, 'customer_passkey', { signing_frame: undefined }],
      [{ kind: 'passkey', passkey_status: 'ready' }, 'customer_passkey', { signing_frame: { ...SIGNING_FRAME, frame_url: `https://evil.example/embedded/in-page/${FRAME_ID}` } }],
      [{ kind: 'passkey', passkey_status: 'ready' }, 'customer_passkey', { signing_frame: { ...SIGNING_FRAME, frame_url: `${SIGNING}/other/${FRAME_ID}` } }],
      [{ kind: 'institution_step_up' }, 'customer_passkey', {}],
      [{ kind: 'passkey', passkey_status: 'enrolment_required' }, 'customer_passkey', { review_digest: 'xyz' }],
      [{ kind: 'passkey', passkey_status: 'enrolment_required' }, 'customer_passkey', { action_id: 'pay_501' }],
      [{ kind: 'passkey', passkey_status: 'enrolment_required' }, 'customer_passkey', { expires_at: new Date(Date.now() - 1000).toISOString() }],
    ] as const) {
      const attempt = begin(confirmation as Record<string, unknown>, method, extra as Record<string, unknown>);
      await expect(attempt).rejects.toThrow();
    }
  });

  it('refuses an in-page start that was not requested', async () => {
    const f = fixture(() =>
      json({
        presentation: 'in_page',
        action_id: ACTION_ID,
        authorization_method: 'customer_passkey',
        expires_at: future(),
      }),
    );
    await withSession(f.sessions);
    await expect(
      f.client.beginMemberAction({
        resourceType: 'payment',
        resourceId: 'pay_501',
        action: 'sign',
        browserOrigin: SITE,
        returnUri: `${SITE}/payments/review`,
        sessionReference: REFERENCE,
        sessionStore: f.sessions,
        transactionStore: f.transactions,
        presentation: 'embedded',
      }),
    ).rejects.toThrow(/not requested/);
    expect(f.transactions.records.size).toBe(0);
  });

  it('refuses an IP-address browser origin before calling XKOVA', async () => {
    const f = fixture(() => json({}));
    await withSession(f.sessions);
    await expect(
      f.client.beginMemberAction({
        resourceType: 'payment',
        resourceId: 'pay_501',
        action: 'sign',
        browserOrigin: 'http://127.0.0.1:3000',
        returnUri: 'http://127.0.0.1:3000/review',
        sessionReference: REFERENCE,
        sessionStore: f.sessions,
        transactionStore: f.transactions,
        presentation: 'in_page',
      }),
    ).rejects.toThrow(/IP address/);
    expect(f.calls).toHaveLength(0);
  });

  it('keeps the earlier overload results free of the in-page start type', () => {
    // Type-level only: never executed, checked by the TypeScript compiler.
    const check = async (
      client: XKOVAMemberBffClient,
      input: Omit<XKOVABeginMemberActionInput<AppData>, 'presentation'>,
    ) => {
      const embedded = await client.beginMemberAction({ ...input, presentation: 'embedded' });
      expectTypeOf(embedded).toEqualTypeOf<
        XKOVAMemberActionAuthorizationStart | XKOVAMemberActionEmbeddedStart
      >();
      const redirect = await client.beginMemberAction({ ...input, presentation: 'redirect' });
      expectTypeOf(redirect).toEqualTypeOf<XKOVAMemberActionAuthorizationStart>();
      const inPage = await client.beginMemberAction({ ...input, presentation: 'in_page' });
      expectTypeOf(inPage).toEqualTypeOf<XKOVAMemberActionInPageStart>();
    };
    expect(typeof check).toBe('function');
  });
});

describe('in-page confirmation, step-up and cancel', () => {
  it('fetches the passkey request bound to the frame key with the member session', async () => {
    const f = fixture(() =>
      json({ kind: 'passkey', passkey_status: 'ready', ceremony_token: CEREMONY_TOKEN, public_key: REQUEST_OPTIONS }),
    );
    await withSession(f.sessions);
    const confirmation = await f.client.getInPageConfirmationOptions({
      sessionReference: REFERENCE,
      sessionStore: f.sessions,
      actionId: ACTION_ID,
      frameKeyThumbprint: FRAME_KEY,
    });
    expect(f.calls[0]).toMatchObject({
      method: 'POST',
      path: `/v1/member-actions/${ACTION_ID}/in-page/confirmation-options`,
      body: { frame_key_thumbprint: FRAME_KEY },
    });
    expect(f.calls[0]!.headers.get('x-member-session-id')).toBe(SESSION_ID);
    expect(projectXKOVAInPageConfirmation(confirmation)).toEqual({ publicKey: REQUEST_OPTIONS });
  });

  it('refuses a malformed passkey request or frame key thumbprint', async () => {
    for (const body of [
      { kind: 'passkey', passkey_status: 'ready', ceremony_token: 'short', public_key: REQUEST_OPTIONS },
      { kind: 'passkey', passkey_status: 'ready', ceremony_token: CEREMONY_TOKEN, public_key: { ...REQUEST_OPTIONS, userVerification: 'preferred' } },
      { kind: 'passkey', passkey_status: 'ready', ceremony_token: CEREMONY_TOKEN, public_key: { ...REQUEST_OPTIONS, allowCredentials: [] } },
      { kind: 'institution_step_up', nonce: 'n'.repeat(43) },
    ]) {
      const f = fixture(() => json(body));
      await withSession(f.sessions);
      await expect(
        f.client.getInPageConfirmationOptions({
          sessionReference: REFERENCE,
          sessionStore: f.sessions,
          actionId: ACTION_ID,
          frameKeyThumbprint: FRAME_KEY,
        }),
      ).rejects.toThrow();
    }
    const f = fixture(() => json({}));
    await withSession(f.sessions);
    await expect(
      f.client.getInPageConfirmationOptions({
        sessionReference: REFERENCE,
        sessionStore: f.sessions,
        actionId: ACTION_ID,
        frameKeyThumbprint: 'not-a-thumbprint',
      }),
    ).rejects.toThrow(/frameKeyThumbprint/);
    expect(f.calls).toHaveLength(0);
  });

  it('fetches the step-up nonce bound to the frame key', async () => {
    const f = fixture(() => json({ kind: 'institution_step_up', nonce: 'n'.repeat(43) }));
    await withSession(f.sessions);
    const nonce = await f.client.getInPageStepUpNonce({
      sessionReference: REFERENCE,
      sessionStore: f.sessions,
      actionId: ACTION_ID,
      frameKeyThumbprint: FRAME_KEY,
    });
    expect(nonce).toEqual({ kind: 'institution_step_up', nonce: 'n'.repeat(43) });
    expect(f.calls[0]!.body).toEqual({ frame_key_thumbprint: FRAME_KEY });
  });

  it('confirms once with a sanitized assertion and returns the signing frame target', async () => {
    const f = fixture(() => json(SIGNING_TARGET));
    await withSession(f.sessions);
    const target = await f.client.confirmInPageAction({
      sessionReference: REFERENCE,
      sessionStore: f.sessions,
      actionId: ACTION_ID,
      ceremonyToken: CEREMONY_TOKEN,
      credential: { ...ASSERTION, smuggled: 'x', response: { ...ASSERTION.response, extra: 'y' } } as never,
    });
    expect(f.calls[0]).toMatchObject({
      method: 'POST',
      path: `/v1/member-actions/${ACTION_ID}/in-page/confirm`,
    });
    expect(f.calls[0]!.body).toEqual({ ceremony_token: CEREMONY_TOKEN, credential: ASSERTION });
    expect(target).toEqual({
      frameId: FRAME_ID,
      nonce: FRAME_NONCE,
      frameUrl: `${SIGNING}/embedded/in-page/${FRAME_ID}`,
      frameOrigin: SIGNING,
      expiresAt: SIGNING_TARGET.signing.expires_at,
    });
  });

  it('never retries a single-use confirmation after a server failure', async () => {
    const f = fixture(() => apiError('internal_error', 503));
    await withSession(f.sessions);
    await expect(
      f.client.confirmInPageAction({
        sessionReference: REFERENCE,
        sessionStore: f.sessions,
        actionId: ACTION_ID,
        ceremonyToken: CEREMONY_TOKEN,
        credential: ASSERTION,
      }),
    ).rejects.toBeInstanceOf(XKOVAApiError);
    expect(f.calls).toHaveLength(1);
  });

  it('refuses a signing target outside its frame origin', async () => {
    for (const signing of [
      { ...SIGNING_TARGET.signing, frame_url: `https://evil.example/embedded/in-page/${FRAME_ID}` },
      { ...SIGNING_TARGET.signing, frame_url: `${SIGNING}/embedded/in-page/${FRAME_ID}?code=1` },
      { ...SIGNING_TARGET.signing, frame_url: `${SIGNING}/embedded/in-page/xfr_other` },
      { ...SIGNING_TARGET.signing, frame_id: 'xfr_short' },
      { ...SIGNING_TARGET.signing, nonce: 'short' },
    ]) {
      const f = fixture(() => json({ signing }));
      await withSession(f.sessions);
      await expect(
        f.client.confirmInPageAction({
          sessionReference: REFERENCE,
          sessionStore: f.sessions,
          actionId: ACTION_ID,
          ceremonyToken: CEREMONY_TOKEN,
          credential: ASSERTION,
        }),
      ).rejects.toThrow(/frame|nonce/);
    }
  });

  it('submits the institution ID token, state and verifier for the step-up', async () => {
    const f = fixture(() => json(SIGNING_TARGET));
    await withSession(f.sessions);
    const idToken = `eyJhbGciOiJSUzI1NiJ9.${'e'.repeat(40)}.${'s'.repeat(40)}`;
    await f.client.completeInPageStepUp({
      sessionReference: REFERENCE,
      sessionStore: f.sessions,
      actionId: ACTION_ID,
      idToken,
      state: 't'.repeat(43),
      codeVerifier: 'v'.repeat(43),
    });
    expect(f.calls[0]!.body).toEqual({ id_token: idToken, state: 't'.repeat(43), code_verifier: 'v'.repeat(43) });
    await expect(
      f.client.completeInPageStepUp({
        sessionReference: REFERENCE,
        sessionStore: f.sessions,
        actionId: ACTION_ID,
        idToken: 'not-a-jwt',
        state: 't'.repeat(43),
        codeVerifier: 'v'.repeat(43),
      }),
    ).rejects.toThrow(/compact JWT/);
  });

  it('cancels before confirmation without a body', async () => {
    const f = fixture(() => new Response(null, { status: 204 }));
    await withSession(f.sessions);
    await f.client.cancelInPageAction({ sessionReference: REFERENCE, sessionStore: f.sessions, actionId: ACTION_ID });
    expect(f.calls[0]).toMatchObject({
      method: 'POST',
      path: `/v1/member-actions/${ACTION_ID}/in-page/cancel`,
      body: undefined,
    });
  });

  it('refuses calls without a stored application session or with a malformed action id', async () => {
    const f = fixture(() => json(SIGNING_TARGET));
    await expect(
      f.client.cancelInPageAction({ sessionReference: REFERENCE, sessionStore: f.sessions, actionId: ACTION_ID }),
    ).rejects.toThrow(/unavailable/);
    await withSession(f.sessions);
    await expect(
      f.client.cancelInPageAction({ sessionReference: REFERENCE, sessionStore: f.sessions, actionId: 'pay_1' }),
    ).rejects.toThrow(/actionId/);
    expect(f.calls).toHaveLength(0);
  });
});

describe('customer-domain passkey enrolment', () => {
  const ENROLMENT_OPTIONS = {
    ceremony_id: CEREMONY_ID,
    ceremony_token: CEREMONY_TOKEN,
    public_key: CREATION_OPTIONS,
    replaces: { display_name: 'Old Phone', created_at: '2026-11-01T12:00:00.000Z' },
    expires_at: future(),
  };

  it('requests creation options for the site address and strips the token for the browser', async () => {
    const f = fixture(() => json(ENROLMENT_OPTIONS));
    await withSession(f.sessions);
    const start = await f.client.beginPasskeyEnrolment({
      sessionReference: REFERENCE,
      sessionStore: f.sessions,
      purpose: 'first_action',
      browserOrigin: SITE,
    });
    expect(f.calls[0]).toMatchObject({
      method: 'POST',
      path: '/v1/member-experience/passkeys/enrolment-options',
      body: { purpose: 'first_action', browser_origin: SITE },
    });
    expect(start.replaces).toEqual({ displayName: 'Old Phone', createdAt: '2026-11-01T12:00:00.000Z' });
    const view = projectXKOVAPasskeyEnrolmentStart(start);
    expect(JSON.stringify(view)).not.toContain(CEREMONY_TOKEN);
    expect(JSON.stringify(view)).not.toContain(CEREMONY_ID);
    expect(view.publicKey.authenticatorSelection?.userVerification).toBe('required');
  });

  it('refuses creation options that ask for attestation or weaker verification', async () => {
    for (const public_key of [
      { ...CREATION_OPTIONS, attestation: 'direct' },
      { ...CREATION_OPTIONS, authenticatorSelection: { residentKey: 'preferred', userVerification: 'preferred' } },
      { ...CREATION_OPTIONS, pubKeyCredParams: [] },
    ]) {
      const f = fixture(() => json({ ...ENROLMENT_OPTIONS, public_key }));
      await withSession(f.sessions);
      await expect(
        f.client.beginPasskeyEnrolment({
          sessionReference: REFERENCE,
          sessionStore: f.sessions,
          purpose: 'recovery_session',
          browserOrigin: SITE,
        }),
      ).rejects.toThrow();
    }
  });

  it('completes enrolment with a sanitized registration and lists the passkey', async () => {
    const passkey = {
      id: PASSKEY_ID,
      display_name: 'This Phone',
      backup_eligible: true,
      backup_state: true,
      created_at: '2026-11-27T12:00:00.000Z',
      last_used_at: null,
    };
    const f = fixture((call) =>
      call.method === 'GET'
        ? json({ passkeys: [passkey] })
        : json({ passkey, replaced_previous: true }),
    );
    await withSession(f.sessions);
    const result = await f.client.completePasskeyEnrolment({
      sessionReference: REFERENCE,
      sessionStore: f.sessions,
      ceremonyToken: CEREMONY_TOKEN,
      credential: { ...REGISTRATION, extra: true } as never,
      displayName: 'This Phone',
    });
    expect(f.calls[0]!.body).toEqual({
      ceremony_token: CEREMONY_TOKEN,
      credential: REGISTRATION,
      display_name: 'This Phone',
    });
    expect(result).toEqual({
      passkey: {
        id: PASSKEY_ID,
        displayName: 'This Phone',
        backupEligible: true,
        backupState: true,
        createdAt: '2026-11-27T12:00:00.000Z',
        lastUsedAt: null,
      },
      replacedPrevious: true,
    });
    const listed = await f.client.listMemberPasskeys({ sessionReference: REFERENCE, sessionStore: f.sessions });
    expect(f.calls[1]).toMatchObject({ method: 'GET', path: '/v1/member-experience/passkeys' });
    expect(f.calls[1]!.headers.get('x-member-session-id')).toBe(SESSION_ID);
    expect(listed).toHaveLength(1);
  });

  it('refuses malformed credentials before calling XKOVA', async () => {
    const f = fixture(() => json({}));
    await withSession(f.sessions);
    for (const credential of [
      { ...REGISTRATION, type: 'password' },
      { ...REGISTRATION, rawId: 'b3RoZXI' },
      { ...REGISTRATION, response: { ...REGISTRATION.response, clientDataJSON: 'not base64url!' } },
      { ...REGISTRATION, response: { clientDataJSON: REGISTRATION.response.clientDataJSON } },
    ]) {
      await expect(
        f.client.completePasskeyEnrolment({
          sessionReference: REFERENCE,
          sessionStore: f.sessions,
          ceremonyToken: CEREMONY_TOKEN,
          credential: credential as never,
        }),
      ).rejects.toThrow(TypeError);
    }
    expect(f.calls).toHaveLength(0);
  });
});

describe('Path 2 in-page XKOVA hosted sign-in', () => {
  it('sends the code once, keeps the flow token server-side and never retries the email', async () => {
    const f = fixture(() =>
      json({ flow_token: FLOW_TOKEN, code_length: 6, resend_after: future(30_000), expires_at: future(900_000) }),
    );
    const sent = await f.client.startInPageSignIn({ email: ' member@example.test ', browserOrigin: SITE });
    expect(f.calls[0]).toMatchObject({
      method: 'POST',
      path: '/v1/member-experience/sign-in/email-code',
      body: { email: 'member@example.test', browser_origin: SITE },
    });
    expect(f.calls[0]!.headers.get('x-member-session-id')).toBeNull();
    expect(sent.flowToken).toBe(FLOW_TOKEN);
    expect(JSON.stringify(projectXKOVAInPageSignInCodeSent(sent))).not.toContain(FLOW_TOKEN);

    const failing = fixture(() => apiError('internal_error', 503));
    await expect(
      failing.client.startInPageSignIn({ email: 'member@example.test', browserOrigin: SITE, flowToken: FLOW_TOKEN }),
    ).rejects.toBeInstanceOf(XKOVAApiError);
    expect(failing.calls).toHaveLength(1);
    expect(failing.calls[0]!.body).toMatchObject({ flow_token: FLOW_TOKEN });
  });

  it('verifies the code into the mandatory passkey setup', async () => {
    const f = fixture(() =>
      json({
        status: 'passkey_setup_required',
        is_recovery: true,
        setup: { ceremony_token: CEREMONY_TOKEN, public_key: CREATION_OPTIONS, replaces: null, expires_at: future() },
      }),
    );
    const required = await f.client.verifyInPageSignInCode({ flowToken: FLOW_TOKEN, code: '482190' });
    expect(f.calls[0]!.body).toEqual({ flow_token: FLOW_TOKEN, code: '482190' });
    expect(required.isRecovery).toBe(true);
    const view = projectXKOVAInPageSignInSetup(required);
    expect(JSON.stringify(view)).not.toContain(CEREMONY_TOKEN);
    expect(view).toMatchObject({ isRecovery: true, replaces: null });
    await expect(f.client.verifyInPageSignInCode({ flowToken: FLOW_TOKEN, code: '48a190' })).rejects.toThrow(
      /digits/,
    );
  });

  it('completes passkey setup and writes the session under a new reference', async () => {
    const f = fixture(() => json({ status: 'signed_in', session: sessionMaterial(), wallet_ready: false }));
    const established = await f.client.completeInPagePasskeySetup({
      flowToken: FLOW_TOKEN,
      ceremonyToken: CEREMONY_TOKEN,
      credential: REGISTRATION,
      sessionStore: f.sessions,
      applicationData: { email: 'member@example.test' },
    });
    expect(f.calls[0]).toMatchObject({
      method: 'POST',
      path: '/v1/member-experience/sign-in/passkey-setup/verify',
      body: { flow_token: FLOW_TOKEN, ceremony_token: CEREMONY_TOKEN, credential: REGISTRATION },
    });
    expect(established.reference).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(f.sessions.puts).toEqual([established.reference]);
    expect(f.sessions.records.get(established.reference)).toMatchObject({
      sessionId: SESSION_ID,
      accountHolderId: ACCOUNT_HOLDER_ID,
      applicationData: { email: 'member@example.test' },
    });
    expect(established.walletReady).toBe(false);
    expect(JSON.stringify(established.projection)).not.toContain('refresh_');
  });

  it('signs a returning member in with a discoverable passkey', async () => {
    const f = fixture((call) =>
      call.path.endsWith('/options')
        ? json({
            ceremony_token: CEREMONY_TOKEN,
            public_key: { challenge: 'Y2hhbA', rpId: 'app.example.com', userVerification: 'required' },
            expires_at: future(),
          })
        : json({ status: 'signed_in', session: sessionMaterial(), wallet_ready: true }),
    );
    const start = await f.client.beginPasskeySignIn({ browserOrigin: SITE });
    expect(f.calls[0]).toMatchObject({
      path: '/v1/member-experience/sign-in/passkey/options',
      body: { browser_origin: SITE },
    });
    expect(JSON.stringify(projectXKOVAPasskeySignInStart(start))).not.toContain(CEREMONY_TOKEN);
    const established = await f.client.completePasskeySignIn({
      ceremonyToken: start.ceremonyToken,
      credential: ASSERTION,
      sessionStore: f.sessions,
      applicationData: { email: 'member@example.test' },
    });
    expect(f.calls[1]!.body).toEqual({ ceremony_token: CEREMONY_TOKEN, credential: ASSERTION });
    expect(established.walletReady).toBe(true);
    expect(f.sessions.records.size).toBe(1);
  });

  it('refuses sign-in options that name a passkey', async () => {
    const f = fixture(() =>
      json({ ceremony_token: CEREMONY_TOKEN, public_key: REQUEST_OPTIONS, expires_at: future() }),
    );
    await expect(f.client.beginPasskeySignIn({ browserOrigin: SITE })).rejects.toThrow(/must not name/);
  });

  it('writes no session when sign-in is refused', async () => {
    const f = fixture(() => apiError('member_passkey_not_recognized', 403));
    const failure = await f.client
      .completePasskeySignIn({
        ceremonyToken: CEREMONY_TOKEN,
        credential: ASSERTION,
        sessionStore: f.sessions,
        applicationData: { email: 'member@example.test' },
      })
      .catch((error: unknown) => error);
    expect(isXKOVAMemberExperienceError(failure, 'member_passkey_not_recognized')).toBe(true);
    expect(classifyXKOVAMemberExperienceError(failure)).toEqual({ reason: 'passkey_not_found' });
    expect(f.sessions.records.size).toBe(0);
  });
});

describe('error classification', () => {
  const err = (code: string, status: number, details?: Record<string, unknown>) =>
    new XKOVAApiError({ code, message: 'm', status, correlationId: 'c', ...(details && { details }) });

  it('maps every in-page code to a closed browser reason', () => {
    expect(XKOVA_MEMBER_EXPERIENCE_ERROR_CODES).toHaveLength(14);
    const expected: Record<string, string> = {
      member_experience_not_enabled: 'not_available',
      member_experience_site_mismatch: 'not_available',
      member_experience_site_invalid: 'not_available',
      member_experience_provider_mismatch: 'not_available',
      member_passkey_required: 'enrolment_required',
      member_passkey_enrolment_reauth_required: 'sign_in_again',
      member_passkey_not_recognized: 'passkey_not_found',
      member_passkey_ceremony_expired: 'expired',
      member_passkey_verification_failed: 'error',
      member_sign_in_code_invalid: 'code_invalid',
      member_sign_in_code_expired: 'expired',
      member_sign_in_flow_unavailable: 'expired',
      member_sign_in_rate_limited: 'rate_limited',
      member_step_up_binding_invalid: 'error',
    };
    for (const code of XKOVA_MEMBER_EXPERIENCE_ERROR_CODES) {
      expect(classifyXKOVAMemberExperienceError(err(code, 403)).reason).toBe(expected[code]);
    }
  });

  it('carries only the safe details', () => {
    expect(classifyXKOVAMemberExperienceError(err('member_sign_in_code_invalid', 403, { attempts_left: 2 }))).toEqual({
      reason: 'code_invalid',
      attemptsLeft: 2,
    });
    expect(
      classifyXKOVAMemberExperienceError(
        err('member_sign_in_rate_limited', 429, { action: 'send_code', clears_at: '2026-11-27T20:15:00.000Z' }),
      ),
    ).toEqual({ reason: 'rate_limited', clearsAt: '2026-11-27T20:15:00.000Z' });
    expect(classifyXKOVAMemberExperienceError(err('member_auth_session_revoked', 401))).toEqual({
      reason: 'signed_out',
    });
    expect(classifyXKOVAMemberExperienceError(new Error('network'))).toEqual({ reason: 'error' });
  });
});

describe('mutating route guard', () => {
  const secret = 'x'.repeat(32);

  it('requires the exact origin and a CSRF token bound to the reference', () => {
    const token = createXKOVAMemberCsrfToken({ sessionReference: REFERENCE, secret });
    expect(() =>
      assertXKOVAMemberMutation({
        origin: SITE,
        allowedOrigins: [SITE],
        csrfToken: token,
        bindingReference: REFERENCE,
        csrfSecret: secret,
      }),
    ).not.toThrow();
    expect(() =>
      assertXKOVAMemberMutation({
        origin: SITE,
        allowedOrigins: [SITE],
        csrfToken: null,
        bindingReference: REFERENCE,
        csrfSecret: secret,
      }),
    ).toThrow(/CSRF/);
    expect(() =>
      assertXKOVAMemberMutation({
        origin: SITE,
        allowedOrigins: [SITE],
        csrfToken: token,
        bindingReference: 'o'.repeat(43),
        csrfSecret: secret,
      }),
    ).toThrow(/CSRF/);
    expect(() =>
      assertXKOVAMemberMutation({
        origin: 'https://evil.example',
        allowedOrigins: [SITE],
        csrfToken: token,
        bindingReference: REFERENCE,
        csrfSecret: secret,
      }),
    ).toThrow(/Origin/);
    expect(() =>
      assertXKOVAMemberMutation({
        origin: null,
        allowedOrigins: [SITE],
        csrfToken: token,
        bindingReference: REFERENCE,
        csrfSecret: secret,
      }),
    ).toThrow(/Origin/);
  });
});
