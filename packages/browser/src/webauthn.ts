/**
 * Passkey ceremonies on the customer's own page, using the browser's standard
 * Web Authentication API and nothing else.
 *
 * The options come from XKOVA through the application's own server, as JSON
 * (WebAuthn Level 3 shapes, base64url strings). The result goes back the same
 * way, as JSON. This module only converts between JSON and the browser API; it
 * never sees a token, a session or any XKOVA credential, and it never decides
 * whether a passkey is valid. XKOVA verifies every result on its server.
 *
 * Two rules apply before any browser call:
 * - The page must run on a host name, never an IP address. A passkey belongs
 *   to a host name, so `127.0.0.1` cannot be used; use `localhost` instead.
 * - The browser must support passkeys.
 */

/** A credential descriptor in JSON form. `id` is base64url. */
export interface XKOVACredentialDescriptorJSON {
  readonly type: 'public-key';
  readonly id: string;
  readonly transports?: readonly string[];
}

/** Options to create a passkey, in JSON form (WebAuthn Level 3). */
export interface XKOVACreationOptionsJSON {
  readonly rp: { readonly id?: string; readonly name: string };
  readonly user: { readonly id: string; readonly name: string; readonly displayName: string };
  readonly challenge: string;
  readonly pubKeyCredParams: readonly { readonly type: 'public-key'; readonly alg: number }[];
  readonly timeout?: number;
  readonly excludeCredentials?: readonly XKOVACredentialDescriptorJSON[];
  readonly authenticatorSelection?: {
    readonly authenticatorAttachment?: string;
    readonly residentKey?: string;
    readonly requireResidentKey?: boolean;
    readonly userVerification?: string;
  };
  readonly hints?: readonly string[];
  readonly attestation?: string;
  readonly extensions?: Readonly<Record<string, unknown>>;
}

/** Options to use a passkey, in JSON form (WebAuthn Level 3). */
export interface XKOVARequestOptionsJSON {
  readonly challenge: string;
  readonly timeout?: number;
  readonly rpId?: string;
  readonly allowCredentials?: readonly XKOVACredentialDescriptorJSON[];
  readonly userVerification?: string;
  readonly hints?: readonly string[];
  readonly extensions?: Readonly<Record<string, unknown>>;
}

/** The new passkey, in JSON form, for the application to send to its server. */
export interface XKOVARegistrationResponseJSON {
  readonly id: string;
  readonly rawId: string;
  readonly type: 'public-key';
  readonly response: {
    readonly clientDataJSON: string;
    readonly attestationObject: string;
    readonly authenticatorData?: string;
    readonly transports?: readonly string[];
    readonly publicKeyAlgorithm?: number;
    readonly publicKey?: string;
  };
  readonly authenticatorAttachment?: string | null;
  readonly clientExtensionResults: Readonly<Record<string, unknown>>;
}

/** The passkey's answer, in JSON form, for the application to send to its server. */
export interface XKOVAAuthenticationResponseJSON {
  readonly id: string;
  readonly rawId: string;
  readonly type: 'public-key';
  readonly response: {
    readonly clientDataJSON: string;
    readonly authenticatorData: string;
    readonly signature: string;
    readonly userHandle?: string | null;
  };
  readonly authenticatorAttachment?: string | null;
  readonly clientExtensionResults: Readonly<Record<string, unknown>>;
}

/** The end of a passkey step that did not produce a result. */
export type XKOVAPasskeyEnd =
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'failed'; readonly reason: 'passkey_not_found' | 'error' };

/**
 * Thrown before any browser call when the page runs on an IP address. A
 * passkey needs a host name: use `localhost` instead of `127.0.0.1`.
 */
export class XKOVAPasskeyHostError extends Error {
  readonly hostname: string;
  constructor(hostname: string) {
    super('Passkeys need a host name, not an IP address. Use localhost instead of 127.0.0.1.');
    this.name = 'XKOVAPasskeyHostError';
    this.hostname = hostname;
  }
}

/**
 * Thrown when a passkey step ends without a result. `outcome` says how:
 * `{ kind: 'cancelled' }` when the person stopped (or the browser refused,
 * which browsers report the same way), `passkey_not_found` when no passkey
 * answered, `error` for anything else.
 */
export class XKOVAPasskeyCeremonyError extends Error {
  readonly outcome: XKOVAPasskeyEnd;
  /** The browser's own error name, when there was one (for example `NotAllowedError`). */
  readonly browserErrorName: string | null;
  constructor(outcome: XKOVAPasskeyEnd, browserErrorName: string | null = null) {
    super(
      outcome.kind === 'cancelled'
        ? 'The passkey step was cancelled.'
        : outcome.reason === 'passkey_not_found'
          ? 'No passkey was found on this device.'
          : 'The passkey step did not finish.',
    );
    this.name = 'XKOVAPasskeyCeremonyError';
    this.outcome = outcome;
    this.browserErrorName = browserErrorName;
  }
}

/** The parts of a window this module uses. Tests pass their own. */
export interface XKOVAPasskeyHost {
  readonly location: { readonly hostname: string };
  readonly navigator: {
    readonly credentials?: {
      create(options: CredentialCreationOptions): Promise<Credential | null>;
      get(options: CredentialRequestOptions): Promise<Credential | null>;
    };
  };
  readonly PublicKeyCredential?: unknown;
}

export interface XKOVAPasskeyOptions {
  /** Stops the browser's passkey prompt. */
  readonly signal?: AbortSignal;
  /** The window to use. Default: the global window. */
  readonly window?: XKOVAPasskeyHost;
}

const IPV4 = /^(?:\d{1,3}\.){3}\d{1,3}$/;

/** True for an IPv4 or IPv6 address host (including bracketed IPv6). */
export function isIpAddressHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  if (host.length === 0) return false;
  if (IPV4.test(host)) return true;
  if (host.startsWith('[') || host.includes(':')) return true;
  return false;
}

const BASE64URL = /^[A-Za-z0-9_-]*$/;

/**
 * Decodes a base64url string (no padding) to a fresh ArrayBuffer. Throws on
 * anything else. An ArrayBuffer (not a typed array) is a WebAuthn
 * BufferSource under every TypeScript DOM library, including the versions
 * before typed arrays became generic over their buffer.
 */
export function base64urlToBuffer(value: string): ArrayBuffer {
  if (typeof value !== 'string' || !BASE64URL.test(value) || value.length % 4 === 1)
    throw new Error('The passkey options are invalid.');
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return buffer;
}

/** Decodes a base64url string (no padding) to bytes. Throws on anything else. */
export function base64urlToBytes(value: string): Uint8Array {
  return new Uint8Array(base64urlToBuffer(value));
}

/** Encodes bytes as base64url without padding. */
export function bytesToBase64url(value: ArrayBuffer | ArrayBufferView): string {
  const bytes =
    value instanceof ArrayBuffer
      ? new Uint8Array(value)
      : new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  let binary = '';
  for (let index = 0; index < bytes.length; index += 1) binary += String.fromCharCode(bytes[index]!);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function descriptors(
  list: readonly XKOVACredentialDescriptorJSON[] | undefined,
): PublicKeyCredentialDescriptor[] | undefined {
  if (list === undefined) return undefined;
  if (!Array.isArray(list)) throw new Error('The passkey options are invalid.');
  return list.map((item): PublicKeyCredentialDescriptor => {
    if (!item || item.type !== 'public-key') throw new Error('The passkey options are invalid.');
    const transports = Array.isArray(item.transports)
      ? (item.transports.filter((t: unknown) => typeof t === 'string') as AuthenticatorTransport[])
      : undefined;
    return {
      type: 'public-key' as const,
      id: base64urlToBuffer(item.id),
      ...(transports !== undefined && { transports }),
    };
  });
}

/** Converts creation options JSON to the browser's options. Throws on a malformed shape. */
export function creationOptionsFromJSON(
  options: XKOVACreationOptionsJSON,
): PublicKeyCredentialCreationOptions {
  if (
    !options ||
    typeof options.challenge !== 'string' ||
    !options.rp ||
    typeof options.rp.name !== 'string' ||
    !options.user ||
    typeof options.user.id !== 'string' ||
    typeof options.user.name !== 'string' ||
    typeof options.user.displayName !== 'string' ||
    !Array.isArray(options.pubKeyCredParams)
  )
    throw new Error('The passkey options are invalid.');
  const exclude = descriptors(options.excludeCredentials);
  return {
    rp: { name: options.rp.name, ...(options.rp.id !== undefined && { id: options.rp.id }) },
    user: {
      id: base64urlToBuffer(options.user.id),
      name: options.user.name,
      displayName: options.user.displayName,
    },
    challenge: base64urlToBuffer(options.challenge),
    pubKeyCredParams: options.pubKeyCredParams.map(
      (param): PublicKeyCredentialParameters => ({ type: 'public-key' as const, alg: param.alg }),
    ),
    ...(options.timeout !== undefined && { timeout: options.timeout }),
    ...(exclude !== undefined && { excludeCredentials: exclude }),
    ...(options.authenticatorSelection !== undefined && {
      authenticatorSelection: options.authenticatorSelection as AuthenticatorSelectionCriteria,
    }),
    ...(options.attestation !== undefined && {
      attestation: options.attestation as AttestationConveyancePreference,
    }),
    ...(options.extensions !== undefined && {
      extensions: options.extensions as AuthenticationExtensionsClientInputs,
    }),
  };
}

/** Converts request options JSON to the browser's options. Throws on a malformed shape. */
export function requestOptionsFromJSON(
  options: XKOVARequestOptionsJSON,
): PublicKeyCredentialRequestOptions {
  if (!options || typeof options.challenge !== 'string')
    throw new Error('The passkey options are invalid.');
  const allow = descriptors(options.allowCredentials);
  return {
    challenge: base64urlToBuffer(options.challenge),
    ...(options.timeout !== undefined && { timeout: options.timeout }),
    ...(options.rpId !== undefined && { rpId: options.rpId }),
    ...(allow !== undefined && { allowCredentials: allow }),
    ...(options.userVerification !== undefined && {
      userVerification: options.userVerification as UserVerificationRequirement,
    }),
    ...(options.extensions !== undefined && {
      extensions: options.extensions as AuthenticationExtensionsClientInputs,
    }),
  };
}

interface CredentialLike {
  readonly id: string;
  readonly rawId: ArrayBuffer;
  readonly type: string;
  readonly authenticatorAttachment?: string | null;
  readonly response: Record<string, unknown>;
  getClientExtensionResults?(): Record<string, unknown>;
}

function optional<T>(read: () => T): T | undefined {
  try {
    return read();
  } catch {
    return undefined;
  }
}

function extensionResults(credential: CredentialLike): Record<string, unknown> {
  const results = optional(() => credential.getClientExtensionResults?.()) ?? {};
  // Only plain JSON values cross to the server; binary extension output is dropped.
  return JSON.parse(JSON.stringify(results)) as Record<string, unknown>;
}

/** Serializes a newly created passkey to JSON. */
export function registrationToJSON(credential: CredentialLike): XKOVARegistrationResponseJSON {
  const response = credential.response as {
    clientDataJSON: ArrayBuffer;
    attestationObject: ArrayBuffer;
    getTransports?(): string[];
    getAuthenticatorData?(): ArrayBuffer;
    getPublicKey?(): ArrayBuffer | null;
    getPublicKeyAlgorithm?(): number;
  };
  if (!(response.clientDataJSON instanceof ArrayBuffer) || !(response.attestationObject instanceof ArrayBuffer))
    throw new XKOVAPasskeyCeremonyError({ kind: 'failed', reason: 'error' });
  const transports = optional(() => response.getTransports?.());
  const authenticatorData = optional(() => response.getAuthenticatorData?.());
  const publicKey = optional(() => response.getPublicKey?.());
  const publicKeyAlgorithm = optional(() => response.getPublicKeyAlgorithm?.());
  return {
    id: credential.id,
    rawId: bytesToBase64url(credential.rawId),
    type: 'public-key',
    response: {
      clientDataJSON: bytesToBase64url(response.clientDataJSON),
      attestationObject: bytesToBase64url(response.attestationObject),
      ...(authenticatorData instanceof ArrayBuffer && {
        authenticatorData: bytesToBase64url(authenticatorData),
      }),
      ...(Array.isArray(transports) && { transports: transports.filter((t) => typeof t === 'string') }),
      ...(typeof publicKeyAlgorithm === 'number' && { publicKeyAlgorithm }),
      ...(publicKey instanceof ArrayBuffer && { publicKey: bytesToBase64url(publicKey) }),
    },
    authenticatorAttachment: credential.authenticatorAttachment ?? null,
    clientExtensionResults: extensionResults(credential),
  };
}

/** Serializes a passkey's answer to JSON. */
export function authenticationToJSON(credential: CredentialLike): XKOVAAuthenticationResponseJSON {
  const response = credential.response as {
    clientDataJSON: ArrayBuffer;
    authenticatorData: ArrayBuffer;
    signature: ArrayBuffer;
    userHandle?: ArrayBuffer | null;
  };
  if (
    !(response.clientDataJSON instanceof ArrayBuffer) ||
    !(response.authenticatorData instanceof ArrayBuffer) ||
    !(response.signature instanceof ArrayBuffer)
  )
    throw new XKOVAPasskeyCeremonyError({ kind: 'failed', reason: 'error' });
  return {
    id: credential.id,
    rawId: bytesToBase64url(credential.rawId),
    type: 'public-key',
    response: {
      clientDataJSON: bytesToBase64url(response.clientDataJSON),
      authenticatorData: bytesToBase64url(response.authenticatorData),
      signature: bytesToBase64url(response.signature),
      userHandle: response.userHandle instanceof ArrayBuffer ? bytesToBase64url(response.userHandle) : null,
    },
    authenticatorAttachment: credential.authenticatorAttachment ?? null,
    clientExtensionResults: extensionResults(credential),
  };
}

function hostFor(options: XKOVAPasskeyOptions | undefined): XKOVAPasskeyHost {
  const host = options?.window ?? (globalThis as unknown as { window?: XKOVAPasskeyHost }).window;
  if (!host) throw new XKOVAPasskeyCeremonyError({ kind: 'failed', reason: 'error' });
  return host;
}

/** Runs the two checks that come before any browser call. */
function preflight(host: XKOVAPasskeyHost) {
  const hostname = host.location?.hostname ?? '';
  if (isIpAddressHost(hostname)) throw new XKOVAPasskeyHostError(hostname);
  const credentials = host.navigator?.credentials;
  if (!credentials || host.PublicKeyCredential === undefined)
    throw new XKOVAPasskeyCeremonyError({ kind: 'failed', reason: 'error' });
  return credentials;
}

/** Maps a browser error to how the passkey step ended. */
export function passkeyEndFromBrowserError(error: unknown): XKOVAPasskeyCeremonyError {
  if (error instanceof XKOVAPasskeyCeremonyError) return error;
  const name =
    error && typeof error === 'object' && typeof (error as { name?: unknown }).name === 'string'
      ? (error as { name: string }).name
      : null;
  // Browsers report "stopped by the person", "timed out" and "refused" all as
  // NotAllowedError, on purpose, so a page cannot tell them apart.
  if (name === 'NotAllowedError' || name === 'AbortError')
    return new XKOVAPasskeyCeremonyError({ kind: 'cancelled' }, name);
  return new XKOVAPasskeyCeremonyError({ kind: 'failed', reason: 'error' }, name);
}

/**
 * Creates a passkey with the browser. Call it straight from the person's click.
 *
 * @throws XKOVAPasskeyHostError before any browser call when the page runs on an IP address.
 * @throws XKOVAPasskeyCeremonyError when the step ends without a passkey (see `outcome`).
 */
export async function createXKOVAPasskey(
  options: XKOVACreationOptionsJSON,
  settings?: XKOVAPasskeyOptions,
): Promise<XKOVARegistrationResponseJSON> {
  const host = hostFor(settings);
  const credentials = preflight(host);
  const publicKey = creationOptionsFromJSON(options);
  let credential: Credential | null;
  try {
    credential = await credentials.create({
      publicKey,
      ...(settings?.signal !== undefined && { signal: settings.signal }),
    });
  } catch (error) {
    throw passkeyEndFromBrowserError(error);
  }
  if (!credential) throw new XKOVAPasskeyCeremonyError({ kind: 'failed', reason: 'error' });
  return registrationToJSON(credential as unknown as CredentialLike);
}

/**
 * Asks the browser for the person's passkey. Call it straight from the
 * person's click.
 *
 * @throws XKOVAPasskeyHostError before any browser call when the page runs on an IP address.
 * @throws XKOVAPasskeyCeremonyError when the step ends without an answer (see `outcome`).
 */
export async function getXKOVAPasskey(
  options: XKOVARequestOptionsJSON,
  settings?: XKOVAPasskeyOptions,
): Promise<XKOVAAuthenticationResponseJSON> {
  const host = hostFor(settings);
  const credentials = preflight(host);
  const publicKey = requestOptionsFromJSON(options);
  let credential: Credential | null;
  try {
    credential = await credentials.get({
      publicKey,
      ...(settings?.signal !== undefined && { signal: settings.signal }),
    });
  } catch (error) {
    throw passkeyEndFromBrowserError(error);
  }
  if (!credential)
    throw new XKOVAPasskeyCeremonyError({ kind: 'failed', reason: 'passkey_not_found' });
  return authenticationToJSON(credential as unknown as CredentialLike);
}
