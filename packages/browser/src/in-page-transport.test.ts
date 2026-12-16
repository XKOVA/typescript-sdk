import { describe, expect, it, vi } from 'vitest';
import { MemberBffError } from './errors';
import { carriesOneUseToken, createXKOVAInPageTransport, queryCarriesOneUseToken } from './in-page-transport';

const CSRF = `xkv1.${Math.floor(Date.now() / 1000) + 600}.${'a'.repeat(22)}.${'b'.repeat(43)}`;

function json(status: number, body: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function fakeFetch(answer: (url: string, init: RequestInit) => Response) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => answer(String(input), init ?? {}));
}

const csrfAnswer = () => json(200, { csrf_token: CSRF, expires_at: new Date(Date.now() + 600_000).toISOString() });

describe('createXKOVAInPageTransport', () => {
  it('posts JSON same-origin with the marker and the session CSRF token', async () => {
    const fetch = fakeFetch((url) => (url === '/api/auth/csrf' ? csrfAnswer() : json(200, { ok: true })));
    const bff = createXKOVAInPageTransport({ fetch });
    await expect(bff.request('actions/begin', { body: { payment_id: 'pay_1' } })).resolves.toEqual({ ok: true });
    const [csrfUrl, csrfInit] = fetch.mock.calls[0]!;
    expect(csrfUrl).toBe('/api/auth/csrf');
    expect(csrfInit!.credentials).toBe('same-origin');
    const [url, init] = fetch.mock.calls[1]!;
    expect(url).toBe('/api/in-page/actions/begin');
    expect(init!.method).toBe('POST');
    expect(init!.credentials).toBe('same-origin');
    expect(init!.redirect).toBe('error');
    expect(init!.body).toBe(JSON.stringify({ payment_id: 'pay_1' }));
    const headers = init!.headers as Record<string, string>;
    expect(headers['x-xkova-member-request']).toBe('1');
    expect(headers['x-xkova-member-csrf']).toBe(CSRF);
    expect(headers['content-type']).toBe('application/json');
  });

  it('reuses an unexpired CSRF token', async () => {
    const fetch = fakeFetch((url) => (url === '/api/auth/csrf' ? csrfAnswer() : json(200, {})));
    const bff = createXKOVAInPageTransport({ fetch });
    await bff.request('a');
    await bff.request('b');
    expect(fetch.mock.calls.filter(([url]) => url === '/api/auth/csrf')).toHaveLength(1);
  });

  it('sends a GET with query and no body or CSRF', async () => {
    const fetch = fakeFetch(() => json(200, { passkeys: [] }));
    const bff = createXKOVAInPageTransport({ fetch });
    await bff.request('passkeys', { method: 'GET', query: { view: 'count' } });
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('/api/in-page/passkeys?view=count');
    expect(init!.body).toBeUndefined();
    expect((init!.headers as Record<string, string>)['x-xkova-member-csrf']).toBeUndefined();
  });

  it('takes a page-held token and another header name (the test site shape)', async () => {
    const fetch = fakeFetch(() => json(200, {}));
    const bff = createXKOVAInPageTransport({
      fetch,
      basePath: '/api/in-page/developer',
      csrf: { token: () => 'page-token-0123456789' },
      csrfHeader: 'x-embed-csrf',
    });
    await bff.request('passkey/options');
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('/api/in-page/developer/passkey/options');
    expect((init!.headers as Record<string, string>)['x-embed-csrf']).toBe('page-token-0123456789');
  });

  it.each(['https://evil.example/api', '//evil.example/api', 'api/in-page', '/api/../x', '/api?x=1'])(
    'refuses the base path %s',
    (basePath) => {
      expect(() => createXKOVAInPageTransport({ basePath, fetch: vi.fn() })).toThrow(TypeError);
    },
  );

  it.each(['https://evil.example/x', '//evil.example/x', '/abs', '../up', 'a/../b', 'a?b=1', 'a#b', ''])(
    'refuses the request path %s before any request',
    async (path) => {
      const fetch = vi.fn();
      const bff = createXKOVAInPageTransport({ fetch });
      await expect(bff.request(path)).rejects.toBeInstanceOf(TypeError);
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it('refuses a cross-origin CSRF path', () => {
    expect(() => createXKOVAInPageTransport({ csrf: { path: 'https://evil.example/csrf' }, fetch: vi.fn() })).toThrow(
      TypeError,
    );
  });

  it('never sends a one-use token from the page', async () => {
    const fetch = vi.fn();
    const bff = createXKOVAInPageTransport({ fetch });
    await expect(bff.request('actions/confirm', { body: { credential: {}, ceremony_token: 'x' } })).rejects.toBeInstanceOf(
      TypeError,
    );
    await expect(bff.request('sign-in/verify', { body: { nested: [{ flowToken: 'x' }] } })).rejects.toBeInstanceOf(TypeError);
    expect(fetch).not.toHaveBeenCalled();
  });

  // Review Part 3 finding 7: a query string is checked like a body.
  it.each([
    [{ exchange_code: 'x' }],
    [{ id_token: 'x' }],
    [{ next: '/done?id_token=abc' }],
    [{ next: '%2Fdone%3Fsigning_session%3Dabc' }],
    [{ data: '{"refresh_token": "abc"}' }],
  ])('never sends a one-use token in a query: %o', async (query) => {
    const fetch = vi.fn();
    const bff = createXKOVAInPageTransport({ fetch });
    await expect(bff.request('passkeys', { method: 'GET', query })).rejects.toBeInstanceOf(TypeError);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('never returns a member session id or signing exchange code to the page', async () => {
    for (const body of [{ member_session_id: 'ms_1' }, { target: { exchangeCode: 'x' } }, { signing_session: 'x' }]) {
      const fetch = fakeFetch((url) => (url === '/api/auth/csrf' ? csrfAnswer() : json(200, body)));
      const thrown = await createXKOVAInPageTransport({ fetch }).request('actions/confirm').catch((e: unknown) => e);
      expect(thrown).toBeInstanceOf(MemberBffError);
      expect((thrown as MemberBffError).code).toBe('invalid_response');
    }
  });

  it('never returns a one-use token to the page', async () => {
    const fetch = fakeFetch((url) =>
      url === '/api/auth/csrf' ? csrfAnswer() : json(200, { confirmation: { ceremony_token: 'x', public_key: {} } }),
    );
    const bff = createXKOVAInPageTransport({ fetch });
    const thrown = await bff.request('actions/begin').catch((e: unknown) => e);
    expect(thrown).toBeInstanceOf(MemberBffError);
    expect((thrown as MemberBffError).code).toBe('invalid_response');
  });

  it('never returns an institution step-up PKCE verifier to the page', async () => {
    const fetch = fakeFetch((url) =>
      url === '/api/auth/csrf'
        ? csrfAnswer()
        : json(200, { confirmation: { kind: 'institution_step_up', state: 's', codeVerifier: 'SECRET' } }),
    );
    const bff = createXKOVAInPageTransport({ fetch });
    const thrown = await bff.request('actions/begin').catch((e: unknown) => e);
    expect(thrown).toBeInstanceOf(MemberBffError);
    expect((thrown as MemberBffError).code).toBe('invalid_response');
    await expect(bff.request('actions/confirm', { body: { code_verifier: 'x' } })).rejects.toBeInstanceOf(TypeError);
  });

  it('throws one closed error shape with the server code and status', async () => {
    const fetch = fakeFetch((url) =>
      url === '/api/auth/csrf'
        ? csrfAnswer()
        : json(410, { code: 'member_passkey_ceremony_expired', error: '<b>raw upstream text</b>' }),
    );
    const bff = createXKOVAInPageTransport({ fetch });
    const thrown = (await bff.request('actions/confirm').catch((e: unknown) => e)) as MemberBffError;
    expect(thrown).toBeInstanceOf(MemberBffError);
    expect(thrown.status).toBe(410);
    expect(thrown.code).toBe('member_passkey_ceremony_expired');
    expect(thrown.message).toBe('The request did not complete.');
  });

  it('drops a code that is not a plain identifier', async () => {
    const fetch = fakeFetch((url) => (url === '/api/auth/csrf' ? csrfAnswer() : json(500, { code: 'x y <z>' })));
    const thrown = (await createXKOVAInPageTransport({ fetch })
      .request('a')
      .catch((e: unknown) => e)) as MemberBffError;
    expect(thrown.code).toBeNull();
    expect(thrown.status).toBe(500);
  });

  it('reports a signed-out CSRF read as member_session_unavailable', async () => {
    const fetch = fakeFetch(() => json(401, {}));
    const thrown = (await createXKOVAInPageTransport({ fetch })
      .request('a')
      .catch((e: unknown) => e)) as MemberBffError;
    expect(thrown.status).toBe(401);
    expect(thrown.code).toBe('member_session_unavailable');
  });

  it('reports a network failure as status 0', async () => {
    const fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    const thrown = (await createXKOVAInPageTransport({ fetch, csrf: null })
      .request('a')
      .catch((e: unknown) => e)) as MemberBffError;
    expect(thrown).toBeInstanceOf(MemberBffError);
    expect(thrown.status).toBe(0);
    expect(thrown.code).toBe('network_error');
  });

  it('returns an empty object for 204', async () => {
    const fetch = fakeFetch(() => new Response(null, { status: 204 }));
    await expect(createXKOVAInPageTransport({ fetch, csrf: null }).request('actions/cancel')).resolves.toEqual({});
  });
});

describe('carriesOneUseToken', () => {
  it('finds token keys at any depth and ignores ordinary data', () => {
    expect(carriesOneUseToken({ a: { b: [{ ceremonyToken: 1 }] } })).toBe(true);
    expect(carriesOneUseToken({ flow_token: 'x' })).toBe(true);
    expect(carriesOneUseToken({ public_key: { challenge: 'x' }, review_display: { rows: [] } })).toBe(false);
    expect(carriesOneUseToken('ceremony_token')).toBe(false);
  });

  // prettier-ignore
  it.each([
    'ceremony_token', 'ceremonyToken', 'ceremony_id', 'ceremonyId', 'flow_token', 'flowToken',
    'code_verifier', 'codeVerifier', 'pkce_verifier', 'pkceVerifier',
    'exchange_code', 'exchangeCode', 'signing_exchange_code', 'signingExchangeCode',
    'signing_session', 'signingSession', 'signing_session_token', 'signingSessionToken',
    'member_session_id', 'memberSessionId',
    'id_token', 'idToken', 'access_token', 'accessToken', 'refresh_token', 'refreshToken',
    'proof_token', 'proofToken', 'session_token', 'sessionToken',
  ])(
    'treats every BFF-only SDK field as a server-only value: %s',
    (key) => {
      expect(carriesOneUseToken({ confirmation: { [key]: 'x' } })).toBe(true);
    },
  );
});

describe('queryCarriesOneUseToken', () => {
  it('finds a token name as a query key or as a parameter or field inside a value', () => {
    expect(queryCarriesOneUseToken('memberSessionId', 'x')).toBe(true);
    expect(queryCarriesOneUseToken('next', 'https://app.example/cb?ID_TOKEN=abc')).toBe(true);
    expect(queryCarriesOneUseToken('next', "{'proof_token': 1}")).toBe(true);
    expect(queryCarriesOneUseToken('next', 'a%3Daccess_token%3Dabc')).toBe(true);
  });

  it('leaves ordinary query values alone, including longer names and bare words', () => {
    expect(queryCarriesOneUseToken('view', 'count')).toBe(false);
    expect(queryCarriesOneUseToken('state', 'abc123')).toBe(false);
    expect(queryCarriesOneUseToken('hint', 'id_token_hint_free_text')).toBe(false);
    expect(queryCarriesOneUseToken('q', 'my_id_token=1')).toBe(false);
    expect(queryCarriesOneUseToken('q', '%E0%A4%A')).toBe(false);
  });
});
