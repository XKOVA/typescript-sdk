/**
 * The customer page's call to its own same-origin in-page BFF routes.
 *
 * The in-page box and the bank's confirm call take functions that call your
 * server. This transport is the one way to write those functions with this
 * package: it sends JSON to a path on your own origin, with the session
 * cookie (`credentials: 'same-origin'`), the member request marker and the
 * session CSRF token, the same way `createMemberClient` does.
 *
 * Rules it enforces:
 * - Same origin only. The base path and every request path are paths on this
 *   origin; an absolute or protocol-relative URL is refused before any request.
 * - XKOVA server-only values never pass through the page. A request body or
 *   query that names one (at any depth, in either casing) is refused before
 *   it is sent, and a response that names one is refused before it is
 *   returned. They are the ceremony tokens and ids, flow tokens, PKCE
 *   verifiers, signing exchange codes and signing sessions, member session
 *   ids, and provider or session tokens (ID, access, refresh, proof and
 *   session tokens). Your server keeps those values and returns display data
 *   and passkey JSON only. The check reads field names, so it is a guard
 *   against a mistake on your server, not a filter for a value sent under an
 *   unrelated name.
 * - Errors have one closed shape: `MemberBffError` with `status` and `code`
 *   (the code your server returned, when it is a plain identifier). The in-page
 *   box reads exactly those two fields.
 */

import { MemberBffError } from './errors';

/** Where the CSRF token comes from. */
export type XKOVAInPageCsrfSource =
  /** Fetch it from this same-origin path (JSON `{ csrf_token, expires_at? }`). Default `/api/auth/csrf`. */
  | { readonly path: string }
  /** Your page already has it (for example from a meta tag your server rendered). */
  | { readonly token: () => string | Promise<string> };

export interface XKOVAInPageTransportOptions {
  /** Same-origin path the request paths are under. Default `/api/in-page`. */
  readonly basePath?: string;
  /** CSRF source for POST requests. Default `{ path: '/api/auth/csrf' }`. `null` sends no CSRF header. */
  readonly csrf?: XKOVAInPageCsrfSource | null;
  /** Header that carries the CSRF token. Default `x-xkova-member-csrf`. */
  readonly csrfHeader?: string;
  /** The fetch to use. Default: the global fetch. */
  readonly fetch?: typeof fetch;
}

export interface XKOVAInPageRequestOptions {
  /** Default `POST`. A GET sends no body and no CSRF header. */
  readonly method?: 'GET' | 'POST';
  /** JSON body for a POST. Default `{}`. */
  readonly body?: unknown;
  /** Query values, added to the path. */
  readonly query?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

export interface XKOVAInPageTransport {
  /**
   * Calls `<basePath>/<path>` on this origin and returns the JSON response.
   *
   * @throws TypeError for a path that is not a plain relative path, or a body or query carrying a one-use token.
   * @throws MemberBffError for a refused request, a network failure (status 0) or an invalid response.
   */
  request<T = Record<string, unknown>>(path: string, options?: XKOVAInPageRequestOptions): Promise<T>;
}

const PATH_SEGMENTS = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}(?:\/[A-Za-z0-9][A-Za-z0-9_-]{0,63}){0,7}$/;
const HEADER = /^x-[a-z0-9-]{1,40}$/;
const CODE = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;
/**
 * Every field the server SDK marks BFF only (one-use ceremony and flow tokens,
 * ceremony ids and the institution step-up PKCE verifier), the signing
 * exchange code and signing session, the member session id, and provider and
 * session credentials, in both casings. They must stay on the customer's
 * server.
 */
// prettier-ignore
const ONE_USE_TOKEN_KEYS: ReadonlySet<string> = new Set([
  'ceremony_token', 'ceremonyToken', 'ceremony_id', 'ceremonyId',
  'flow_token', 'flowToken',
  'code_verifier', 'codeVerifier', 'pkce_verifier', 'pkceVerifier',
  'exchange_code', 'exchangeCode', 'signing_exchange_code', 'signingExchangeCode',
  'signing_session', 'signingSession', 'signing_session_token', 'signingSessionToken',
  'member_session_id', 'memberSessionId',
  'id_token', 'idToken', 'access_token', 'accessToken', 'refresh_token', 'refreshToken',
  'proof_token', 'proofToken', 'session_token', 'sessionToken',
]);
/**
 * A one-use token name used as a parameter or field inside a query value
 * (`id_token=...`, `"id_token": ...`), not part of a longer name.
 */
const ONE_USE_TOKEN_IN_TEXT = new RegExp(
  `(?:^|[^A-Za-z0-9_])(?:${[...ONE_USE_TOKEN_KEYS].join('|')})["']?\\s*[=:]`,
  'i',
);

/** A same-origin absolute path: starts with one slash, no scheme, no host, no query or fragment. */
function sameOriginPath(value: string, label: string): string {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('://') ||
    value.includes('..') ||
    /[\\?#\u0000- ]/u.test(value)
  )
    throw new TypeError(`@xkova/browser ${label} must be a same-origin path`);
  return value.length > 1 && value.endsWith('/') ? value.slice(0, -1) : value;
}

/** True when the value carries a one-use token key at any depth (bounded). */
export function carriesOneUseToken(value: unknown, depth = 0): boolean {
  if (depth > 8 || value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) return value.some((item) => carriesOneUseToken(item, depth + 1));
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (ONE_USE_TOKEN_KEYS.has(key)) return true;
    if (carriesOneUseToken(item, depth + 1)) return true;
  }
  return false;
}

/**
 * True when a query key is a one-use token name, or a query value carries one
 * as a parameter or field (`id_token=...`, `"id_token":...`), raw or
 * percent-encoded once. Bounded by the value itself; never throws.
 */
export function queryCarriesOneUseToken(key: string, value: string): boolean {
  if (ONE_USE_TOKEN_KEYS.has(key)) return true;
  if (ONE_USE_TOKEN_IN_TEXT.test(value)) return true;
  try {
    return ONE_USE_TOKEN_IN_TEXT.test(decodeURIComponent(value));
  } catch {
    return false;
  }
}

function refused(status: number, code: string | null, message: string): MemberBffError {
  return new MemberBffError({ message, status, code, correlationId: null });
}

/**
 * Creates the page's transport to its own in-page BFF routes.
 *
 * @example
 * const bff = createXKOVAInPageTransport();
 * mountXKOVAConfirmation(container, {
 *   begin: () => bff.request('actions/begin', { body: { payment_id } }),
 *   confirm: (credential) => bff.request('actions/confirm', { body: { credential } }),
 *   // ...
 * });
 */
export function createXKOVAInPageTransport(
  options: XKOVAInPageTransportOptions = {},
): XKOVAInPageTransport {
  const basePath = sameOriginPath(options.basePath ?? '/api/in-page', 'in-page base path');
  const csrfHeader = (options.csrfHeader ?? 'x-xkova-member-csrf').toLowerCase();
  if (!HEADER.test(csrfHeader)) throw new TypeError('@xkova/browser CSRF header name is invalid');
  const csrfSource: XKOVAInPageCsrfSource | null =
    options.csrf === undefined ? { path: '/api/auth/csrf' } : options.csrf;
  const csrfPath =
    csrfSource && 'path' in csrfSource ? sameOriginPath(csrfSource.path, 'CSRF path') : null;
  const doFetch = (input: string, init: RequestInit) =>
    (options.fetch ?? globalThis.fetch)(input, init);
  let cached: { token: string; expiresAt: number } | null = null;

  async function csrfToken(signal?: AbortSignal): Promise<string> {
    if (!csrfSource) throw new Error('unreachable');
    if ('token' in csrfSource) {
      const token = await csrfSource.token();
      if (typeof token !== 'string' || token.length < 16 || token.length > 512)
        throw refused(0, null, 'The page has no valid security token.');
      return token;
    }
    const now = Date.now();
    if (cached && cached.expiresAt > now + 5_000) return cached.token;
    let response: Response;
    try {
      response = await doFetch(csrfPath!, {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
        headers: { accept: 'application/json', 'x-xkova-member-request': '1' },
        ...(signal !== undefined && { signal }),
      });
    } catch {
      throw refused(0, 'network_error', 'Your session could not be checked.');
    }
    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok)
      throw refused(
        response.status,
        typeof body['code'] === 'string' && CODE.test(body['code'])
          ? body['code']
          : response.status === 401
            ? 'member_session_unavailable'
            : null,
        'Your session could not be checked.',
      );
    const token = body['csrf_token'];
    if (typeof token !== 'string' || token.length < 16 || token.length > 512)
      throw refused(502, 'invalid_response', 'Your session could not be checked.');
    const expiresAt =
      typeof body['expires_at'] === 'string' ? Date.parse(body['expires_at']) : Number.NaN;
    cached = Number.isFinite(expiresAt) && expiresAt > now ? { token, expiresAt } : null;
    return token;
  }

  return {
    async request<T = Record<string, unknown>>(
      path: string,
      requestOptions: XKOVAInPageRequestOptions = {},
    ): Promise<T> {
      if (typeof path !== 'string' || !PATH_SEGMENTS.test(path))
        throw new TypeError('@xkova/browser in-page request path must be a relative path such as "actions/begin"');
      const method = requestOptions.method ?? 'POST';
      if (method !== 'GET' && method !== 'POST') throw new TypeError('Unsupported method');
      const body = method === 'POST' ? (requestOptions.body ?? {}) : undefined;
      if (method === 'GET' && requestOptions.body !== undefined)
        throw new TypeError('A GET request has no body');
      if (body !== undefined && carriesOneUseToken(body))
        throw new TypeError('One-use XKOVA tokens stay on your server; never send them from the page');
      let url = `${basePath}/${path}`;
      if (requestOptions.query) {
        const query = new URLSearchParams();
        for (const [key, value] of Object.entries(requestOptions.query)) {
          if (typeof value !== 'string') throw new TypeError('Query values must be strings');
          if (queryCarriesOneUseToken(key, value))
            throw new TypeError('One-use XKOVA tokens stay on your server; never send them from the page');
          query.append(key, value);
        }
        const text = query.toString();
        if (text) url += `?${text}`;
      }
      const signal = requestOptions.signal;
      const csrf = method === 'POST' && csrfSource ? await csrfToken(signal) : null;
      let response: Response;
      try {
        response = await doFetch(url, {
          method,
          credentials: 'same-origin',
          cache: 'no-store',
          redirect: 'error',
          headers: {
            accept: 'application/json',
            'x-xkova-member-request': '1',
            ...(method === 'POST' && { 'content-type': 'application/json' }),
            ...(csrf !== null && { [csrfHeader]: csrf }),
          },
          ...(body !== undefined && { body: JSON.stringify(body) }),
          ...(signal !== undefined && { signal }),
        });
      } catch (error) {
        if (signal?.aborted) throw error;
        throw refused(0, 'network_error', 'The connection ended before the result arrived.');
      }
      const value: unknown = await response.json().catch(() => undefined);
      const record =
        value && typeof value === 'object' && !Array.isArray(value)
          ? (value as Record<string, unknown>)
          : {};
      if (!response.ok) {
        // A refused CSRF token is not reused.
        if (response.status === 403) cached = null;
        const code = typeof record['code'] === 'string' && CODE.test(record['code']) ? record['code'] : null;
        throw refused(response.status, code, 'The request did not complete.');
      }
      if (response.status === 204) return {} as T;
      if (value === undefined)
        throw refused(502, 'invalid_response', 'The server returned an unreadable answer.');
      if (carriesOneUseToken(value))
        throw refused(502, 'invalid_response', 'The server returned a one-use token to the page.');
      return value as T;
    },
  };
}
