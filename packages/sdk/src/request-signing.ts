import { createHash, randomBytes } from 'node:crypto';

export type XKOVARequestSigningAlgorithm = 'ecdsa-p256-sha256' | 'ed25519' | 'rsa-pss-sha256';

export interface XKOVARequestSignInput {
  /** Exact RFC 9421 signature base bytes. */
  readonly data: Uint8Array;
  /** Algorithm registered for this credential. */
  readonly algorithm: XKOVARequestSigningAlgorithm;
  /** XKOVA signing-credential UUID serialized as the RFC 9421 keyid. */
  readonly credentialId: string;
}

/**
 * Asymmetric signer owned by the customer server.
 *
 * The callback may delegate to a KMS, HSM, or local key provider. It must
 * return the signature format registered with XKOVA: 64-byte IEEE P1363 for
 * P-256, 64-byte Ed25519, or RSA-PSS-SHA256 with a 32-byte salt.
 */
export interface XKOVARequestSigner {
  credentialId: string;
  algorithm: XKOVARequestSigningAlgorithm;
  sign(input: XKOVARequestSignInput): Uint8Array | Promise<Uint8Array>;
  /** Signature lifetime from 30 through 60 seconds. Defaults to 45. */
  lifetimeSeconds?: number;
}

const SIGNATURE_LABEL = 'xkova';
const SIGNATURE_TAG = 'xkova-production-mutation-v1';
const DEFAULT_LIFETIME_SECONDS = 45;
const MIN_LIFETIME_SECONDS = 30;
const MAX_LIFETIME_SECONDS = 60;

const BASE_COMPONENTS = ['@method', '@authority', '@path', '@query', 'authorization'] as const;

const CONDITIONAL_HEADERS = [
  'content-digest',
  'content-type',
  'idempotency-key',
  'x-member-session-id',
  'x-xkova-publishable-key',
  'x-xkova-workforce-key',
  'x-workforce-session',
  'x-xkova-human-authorization',
  'x-xkova-workforce-request',
  'origin',
  'x-account-holder-id',
  'x-sender-wallet-id',
  'x-sandbox-scenario',
] as const;

/** @internal */
export interface XKOVARequestSignatureInput {
  method: string;
  url: URL;
  headers: Headers;
  body: Uint8Array;
  signer: XKOVARequestSigner;
}

/** @internal */
export interface XKOVARequestSignatureFields {
  signatureInput: string;
  signature: string;
}

/** @internal */
export function xkovaContentDigest(body: Uint8Array): string {
  return `sha-256=:${createHash('sha256').update(body).digest('base64')}:`;
}

/** @internal */
export function validateXKOVARequestSigner(signer: XKOVARequestSigner): void {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(signer.credentialId)
  ) {
    throw new Error('XKOVA request signer credentialId must be a UUID');
  }
  if (
    signer.algorithm !== 'ecdsa-p256-sha256' &&
    signer.algorithm !== 'ed25519' &&
    signer.algorithm !== 'rsa-pss-sha256'
  ) {
    throw new Error(`Unsupported XKOVA request-signing algorithm: ${String(signer.algorithm)}`);
  }
  if (typeof signer.sign !== 'function') {
    throw new Error('XKOVA request signer requires a sign callback');
  }
  const lifetime = signer.lifetimeSeconds ?? DEFAULT_LIFETIME_SECONDS;
  if (
    !Number.isInteger(lifetime) ||
    lifetime < MIN_LIFETIME_SECONDS ||
    lifetime > MAX_LIFETIME_SECONDS
  ) {
    throw new Error('XKOVA request signer lifetimeSeconds must be an integer from 30 through 60');
  }
}

/** @internal */
export async function signXKOVARequest(
  input: XKOVARequestSignatureInput,
): Promise<XKOVARequestSignatureFields> {
  validateXKOVARequestSigner(input.signer);
  const components = requiredComponents(input.headers, input.body.byteLength > 0);
  const created = Math.floor(Date.now() / 1000);
  const expires = created + (input.signer.lifetimeSeconds ?? DEFAULT_LIFETIME_SECONDS);
  const nonce = randomBytes(18).toString('base64url');
  const serializedParams =
    `(${components.map((component) => `"${component}"`).join(' ')})` +
    `;created=${created};expires=${expires};nonce="${nonce}"` +
    `;keyid="${input.signer.credentialId}"` +
    `;tag="${SIGNATURE_TAG}"`;
  const signatureInput = `${SIGNATURE_LABEL}=${serializedParams}`;
  const lines = components.map((component) => {
    const value = componentValue(component, input);
    if (value === undefined) {
      throw new Error(`XKOVA request-signing component is missing: ${component}`);
    }
    return `"${component}": ${value}`;
  });
  lines.push(`"@signature-params": ${serializedParams}`);
  const data = new TextEncoder().encode(lines.join('\n'));
  const returned = await input.signer.sign({
    data,
    algorithm: input.signer.algorithm,
    credentialId: input.signer.credentialId,
  });
  if (!(returned instanceof Uint8Array)) {
    throw new Error('XKOVA request signer must return Uint8Array signature bytes');
  }
  const signature = Uint8Array.from(returned);
  assertSignatureEncoding(input.signer.algorithm, signature);
  return {
    signatureInput,
    signature: `${SIGNATURE_LABEL}=:${Buffer.from(signature).toString('base64')}:`,
  };
}

function requiredComponents(headers: Headers, bodyPresent: boolean): readonly string[] {
  const components: string[] = [...BASE_COMPONENTS];
  for (const header of CONDITIONAL_HEADERS) {
    if (header === 'origin' && !headers.has('x-xkova-workforce-key')) continue;
    if (
      headers.has(header) ||
      (bodyPresent && (header === 'content-digest' || header === 'content-type'))
    ) {
      components.push(header);
    }
  }
  return components;
}

function componentValue(component: string, input: XKOVARequestSignatureInput): string | undefined {
  switch (component) {
    case '@method':
      return input.method.toUpperCase();
    case '@authority':
      return input.url.host;
    case '@path':
      return input.url.pathname;
    case '@query':
      return input.url.search || '?';
    default:
      return input.headers.get(component) ?? undefined;
  }
}

function assertSignatureEncoding(
  algorithm: XKOVARequestSigningAlgorithm,
  signature: Uint8Array,
): void {
  if (signature.byteLength === 0) {
    throw new Error('XKOVA request signer returned an empty signature');
  }
  if (algorithm === 'ecdsa-p256-sha256' && signature.byteLength !== 64) {
    throw new Error('P-256 request signatures must use 64-byte IEEE P1363 encoding');
  }
  if (algorithm === 'ed25519' && signature.byteLength !== 64) {
    throw new Error('Ed25519 request signatures must be 64 bytes');
  }
}
