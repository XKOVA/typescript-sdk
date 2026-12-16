/**
 * In-page member experiences for the confidential customer BFF.
 *
 * Two experiences let a member confirm an action on the customer's own page
 * with one passkey tap and no XKOVA window:
 *
 * - developer: the page shows the XKOVA confirmation box from
 *   `@xkova/browser/in-page` in the tenant's branding;
 * - bank: the institution's page draws the review itself and confirms
 *   headlessly, with the institution's own brand only.
 *
 * This module holds the public types, the strict response parsers and the
 * browser-safe projections. Every HTTP call is made by `XKOVAMemberBffClient`
 * in `member-bff.ts`. Ceremony tokens, flow tokens and PKCE verifiers are BFF
 * material: keep them in your server-side store, keyed to the browser's
 * session or flow cookie, and send the browser only a `project*` result.
 *
 * WebAuthn values cross this boundary as the WebAuthn Level 3 JSON forms
 * (base64url strings). No WebAuthn library type is used or exported.
 */
import { XKOVAApiError } from './errors';
import type { components } from './generated/types';
import { isAllowedProtocol } from './url';

// ---------------------------------------------------------------------------
// WebAuthn JSON forms (WebAuthn Level 3, base64url strings)
// ---------------------------------------------------------------------------

export type XKOVAAuthenticatorTransport =
  | 'ble'
  | 'cable'
  | 'hybrid'
  | 'internal'
  | 'nfc'
  | 'smart-card'
  | 'usb';

export interface XKOVAPublicKeyCredentialDescriptorJSON {
  readonly id: string;
  readonly type: 'public-key';
  readonly transports?: readonly XKOVAAuthenticatorTransport[];
}

/** `PublicKeyCredentialCreationOptionsJSON`: pass to the browser unchanged. */
export interface XKOVAPublicKeyCredentialCreationOptionsJSON {
  readonly rp: { readonly id: string; readonly name: string };
  readonly user: { readonly id: string; readonly name: string; readonly displayName: string };
  readonly challenge: string;
  readonly pubKeyCredParams: readonly { readonly type: 'public-key'; readonly alg: number }[];
  readonly timeout?: number;
  readonly excludeCredentials?: readonly XKOVAPublicKeyCredentialDescriptorJSON[];
  readonly authenticatorSelection?: {
    readonly authenticatorAttachment?: 'platform' | 'cross-platform';
    readonly residentKey?: 'discouraged' | 'preferred' | 'required';
    readonly requireResidentKey?: boolean;
    readonly userVerification?: 'discouraged' | 'preferred' | 'required';
  };
  readonly hints?: readonly string[];
  readonly attestation?: 'none' | 'indirect' | 'direct' | 'enterprise';
  readonly extensions?: Readonly<Record<string, unknown>>;
}

/** `PublicKeyCredentialRequestOptionsJSON`: pass to the browser unchanged. */
export interface XKOVAPublicKeyCredentialRequestOptionsJSON {
  readonly challenge: string;
  readonly timeout?: number;
  readonly rpId?: string;
  readonly allowCredentials?: readonly XKOVAPublicKeyCredentialDescriptorJSON[];
  readonly userVerification?: 'discouraged' | 'preferred' | 'required';
  readonly hints?: readonly string[];
  readonly extensions?: Readonly<Record<string, unknown>>;
}

/** `RegistrationResponseJSON` returned by the browser after creating a passkey. */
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
  readonly authenticatorAttachment?: 'platform' | 'cross-platform';
  readonly clientExtensionResults: Readonly<Record<string, unknown>>;
}

/** `AuthenticationResponseJSON` returned by the browser after a passkey tap. */
export interface XKOVAAuthenticationResponseJSON {
  readonly id: string;
  readonly rawId: string;
  readonly type: 'public-key';
  readonly response: {
    readonly clientDataJSON: string;
    readonly authenticatorData: string;
    readonly signature: string;
    readonly userHandle?: string;
  };
  readonly authenticatorAttachment?: 'platform' | 'cross-platform';
  readonly clientExtensionResults: Readonly<Record<string, unknown>>;
}

// ---------------------------------------------------------------------------
// Application experience
// ---------------------------------------------------------------------------

export type XKOVAMemberExperienceKind = 'independent' | 'developer' | 'bank';
export type XKOVAMemberSignInKind = 'xkova_hosted' | 'oidc' | 'signed_launch';
export type XKOVAMemberConfirmationProof = 'customer_passkey' | 'institution_step_up';

/**
 * Tenant branding for the XKOVA confirmation box. The same shape as
 * `XKOVABranding` in `@xkova/browser/in-page`, so it can be passed unchanged.
 * `logoUrl` is an XKOVA-served HTTPS address: allow it in your page's
 * Content-Security-Policy `img-src`.
 */
export interface XKOVAMemberExperienceBranding {
  readonly displayName: string;
  readonly logoUrl: string | null;
  readonly primaryColor: string;
  readonly surfaceColor: string | null;
  /** False for the bank experience, where XKOVA is never shown. */
  readonly securedByXKOVA: boolean;
}

/** The member application's experience, read with the BFF's API key. */
export interface XKOVAMemberExperience {
  readonly applicationId: string;
  readonly experience: XKOVAMemberExperienceKind;
  readonly signIn: XKOVAMemberSignInKind;
  readonly confirmationProof: XKOVAMemberConfirmationProof;
  /** Registered site address; null for the independent experience. */
  readonly siteOrigin: string | null;
  /** Exact host of `siteOrigin`, the passkey relying party; null when independent. */
  readonly passkeyRpId: string | null;
  readonly branding: XKOVAMemberExperienceBranding;
  readonly configVersion: number;
}

// ---------------------------------------------------------------------------
// In-page member actions
// ---------------------------------------------------------------------------

export type XKOVAReviewDisplayKind = 'payment' | 'escrow_create' | 'escrow_cancel' | 'approval_attest';

export interface XKOVAReviewDisplayRow {
  readonly label: string;
  readonly value: string;
  /** Full value, for example the 42-character address behind a shortened `value`. */
  readonly detail?: string;
  readonly kind: 'address' | 'text' | 'network' | 'origin';
}

/**
 * The review as XKOVA froze it, computed by XKOVA for display. Rows are never
 * truncated. A bank page draws this itself; the developer box draws it from
 * `@xkova/browser/in-page`.
 */
export interface XKOVAReviewDisplay {
  readonly kind: XKOVAReviewDisplayKind;
  readonly title: string;
  readonly amount: { readonly value: string; readonly asset: string } | null;
  readonly total: { readonly value: string; readonly asset: string; readonly fee: string } | null;
  readonly rows: readonly XKOVAReviewDisplayRow[];
  readonly complete: boolean;
}

/** The member has an active passkey; `ceremonyToken` is BFF material. */
export interface XKOVAInPagePasskeyConfirmation {
  readonly kind: 'passkey';
  readonly passkeyStatus: 'ready';
  /** BFF only. Keep server-side; send the browser `publicKey` alone. */
  readonly ceremonyToken: string;
  readonly publicKey: XKOVAPublicKeyCredentialRequestOptionsJSON;
}

/** The member must create the passkey first (Path 1 first payment). */
export interface XKOVAInPagePasskeyEnrolmentRequired {
  readonly kind: 'passkey';
  readonly passkeyStatus: 'enrolment_required';
}

/**
 * The member has a passkey. Ask for the passkey request with
 * `getInPageConfirmationOptions` and the signing frame's key thumbprint.
 */
export interface XKOVAInPagePasskeyAvailable {
  readonly kind: 'passkey';
  readonly passkeyStatus: 'ready';
}

/**
 * The institution's own confirmation step. Get the ID token nonce with
 * `getInPageStepUpNonce` and the signing frame's key thumbprint, send the
 * member through the registered institution provider with that nonce and
 * these exact values, and then call `completeInPageStepUp` with the
 * resulting ID token.
 */
export interface XKOVAInPageInstitutionStepUp {
  readonly kind: 'institution_step_up';
  readonly issuer: string;
  readonly audience: string;
  readonly state: string;
  readonly codeChallenge: string;
  readonly codeChallengeMethod: 'S256';
  /** BFF only. The PKCE verifier for `codeChallenge`; never send it to the browser. */
  readonly codeVerifier: string;
  readonly maxAuthAgeSeconds: number;
  readonly requiredAcrValues: readonly string[];
  readonly requiredAmrValues: readonly string[];
}

/** The ID token nonce for the institution step; it binds the review and the frame key. */
export interface XKOVAInPageStepUpNonce {
  readonly kind: 'institution_step_up';
  /** Request it unchanged from the institution provider. */
  readonly nonce: string;
}

/** What the start says comes next. The proof request itself is bound to the frame key. */
export type XKOVAInPageConfirmation =
  | XKOVAInPagePasskeyAvailable
  | XKOVAInPagePasskeyEnrolmentRequired
  | XKOVAInPageInstitutionStepUp;

/**
 * The hidden XKOVA signing frame for one in-page action. It carries no
 * credential. The page inserts it before the member confirms
 * (`@xkova/browser/in-page`), the frame creates its own key and reports only
 * the key's thumbprint, and the confirmation request commits to that key.
 */
export interface XKOVAInPageSigningFrame {
  readonly frameId: string;
  readonly nonce: string;
  readonly frameUrl: string;
  readonly frameOrigin: string;
}

/** What `beginMemberAction({ presentation: 'in_page' })` returns. BFF material. */
export interface XKOVAMemberActionInPageStart {
  readonly presentation: 'in_page';
  /** The action authorization id; pass it to the confirmation methods. */
  readonly actionId: string;
  readonly authorizationMethod: XKOVAMemberConfirmationProof;
  /** The frozen review object, unchanged from the API. */
  readonly review: Readonly<Record<string, unknown>>;
  /** SHA-256 of the frozen review (64 lowercase hex). */
  readonly reviewDigest: string;
  readonly reviewDisplay: XKOVAReviewDisplay;
  readonly confirmation: XKOVAInPageConfirmation;
  /** Send to the browser unchanged (it is in `projectXKOVAInPageStart`). */
  readonly signingFrame: XKOVAInPageSigningFrame;
  readonly expiresAt: string;
  /** Present only when `includeStepPlan` was requested. */
  readonly stepPlan?: components['schemas']['StepPlan'];
}

/**
 * The confirmation answer: the same hidden XKOVA signing frame the page
 * inserted from the start, and the deadline for its claim. It carries no
 * credential: the frame claims its own session from XKOVA with the key the
 * proof committed to. Return it to the page unchanged and pass it to the
 * prepared frame from `@xkova/browser/in-page`. Allow `frameOrigin` in your
 * page's `frame-src`.
 */
export interface XKOVAInPageSigningTarget {
  readonly frameId: string;
  readonly nonce: string;
  readonly frameUrl: string;
  readonly frameOrigin: string;
  readonly expiresAt: string;
}

/** The browser receives the signing target unchanged. */
export type XKOVAInPageSigningTargetView = XKOVAInPageSigningTarget;

// ---------------------------------------------------------------------------
// Customer-domain member passkeys
// ---------------------------------------------------------------------------

export type XKOVAPasskeyEnrolmentPurpose = 'first_action' | 'recovery_session';

export interface XKOVAReplacedPasskey {
  readonly displayName: string;
  readonly createdAt: string;
}

/** Passkey creation options. `ceremonyId` and `ceremonyToken` are BFF material. */
export interface XKOVAPasskeyEnrolmentStart {
  readonly ceremonyId: string;
  /** BFF only. Keep server-side; send the browser `publicKey` alone. */
  readonly ceremonyToken: string;
  readonly publicKey: XKOVAPublicKeyCredentialCreationOptionsJSON;
  /** The member's current passkey, which the new one replaces; null when none. */
  readonly replaces: XKOVAReplacedPasskey | null;
  readonly expiresAt: string;
}

export interface XKOVAMemberPasskey {
  readonly id: string;
  readonly displayName: string;
  readonly backupEligible: boolean;
  readonly backupState: boolean;
  readonly createdAt: string;
  readonly lastUsedAt: string | null;
}

export interface XKOVAPasskeyEnrolmentResult {
  readonly passkey: XKOVAMemberPasskey;
  /** True when an older passkey was revoked by this enrolment. */
  readonly replacedPrevious: boolean;
}

// ---------------------------------------------------------------------------
// Path 2: XKOVA hosted sign-in inside the developer's page
// ---------------------------------------------------------------------------

/** A sign-in code was sent. `flowToken` is BFF material. */
export interface XKOVAInPageSignInCodeSent {
  /** BFF only. Keep server-side, keyed to the browser's flow cookie. */
  readonly flowToken: string;
  readonly codeLength: number;
  readonly resendAfter: string;
  readonly expiresAt: string;
}

/** Every verified code leads to passkey setup (new member or recovery). */
export interface XKOVAInPageSignInSetupRequired {
  readonly status: 'passkey_setup_required';
  /** True when the new passkey replaces the member's existing one. */
  readonly isRecovery: boolean;
  readonly setup: {
    /** BFF only. Keep server-side; send the browser `publicKey` alone. */
    readonly ceremonyToken: string;
    readonly publicKey: XKOVAPublicKeyCredentialCreationOptionsJSON;
    readonly replaces: XKOVAReplacedPasskey | null;
    readonly expiresAt: string;
  };
}

/** Passkey sign-in options. `ceremonyToken` is BFF material. */
export interface XKOVAPasskeySignInStart {
  /** BFF only. Keep server-side; send the browser `publicKey` alone. */
  readonly ceremonyToken: string;
  readonly publicKey: XKOVAPublicKeyCredentialRequestOptionsJSON;
  readonly expiresAt: string;
}

// ---------------------------------------------------------------------------
// Browser-safe projections
// ---------------------------------------------------------------------------

/** Browser view of an in-page start: the review and the confirmation, no tokens. */
export interface XKOVAInPageStartView {
  readonly presentation: 'in_page';
  readonly actionId: string;
  readonly reviewDisplay: XKOVAReviewDisplay;
  readonly confirmation:
    | { readonly kind: 'passkey'; readonly passkeyStatus: 'ready' | 'enrolment_required' }
    | { readonly kind: 'institution_step_up' };
  /** The hidden signing frame to insert before the member confirms. No credential. */
  readonly signingFrame: XKOVAInPageSigningFrame;
  readonly expiresAt: string;
}

export interface XKOVAPasskeyCreationView {
  readonly publicKey: XKOVAPublicKeyCredentialCreationOptionsJSON;
  readonly replaces: XKOVAReplacedPasskey | null;
  readonly expiresAt: string;
}

export interface XKOVAPasskeyRequestView {
  readonly publicKey: XKOVAPublicKeyCredentialRequestOptionsJSON;
  readonly expiresAt: string;
}

export interface XKOVAInPageSignInCodeSentView {
  readonly codeLength: number;
  readonly resendAfter: string;
  readonly expiresAt: string;
}

export interface XKOVAInPageSignInSetupView extends XKOVAPasskeyCreationView {
  readonly isRecovery: boolean;
}

/** Strips every BFF-only value from an in-page start. */
export function projectXKOVAInPageStart(start: XKOVAMemberActionInPageStart): XKOVAInPageStartView {
  const confirmation = start.confirmation;
  const view: XKOVAInPageStartView['confirmation'] =
    confirmation.kind === 'institution_step_up'
      ? { kind: 'institution_step_up' }
      : { kind: 'passkey', passkeyStatus: confirmation.passkeyStatus };
  const frame = start.signingFrame;
  return {
    presentation: 'in_page',
    actionId: start.actionId,
    reviewDisplay: start.reviewDisplay,
    confirmation: view,
    signingFrame: {
      frameId: frame.frameId,
      nonce: frame.nonce,
      frameUrl: frame.frameUrl,
      frameOrigin: frame.frameOrigin,
    },
    expiresAt: start.expiresAt,
  };
}

/** Browser view of the passkey confirmation request. */
export function projectXKOVAInPageConfirmation(confirmation: XKOVAInPagePasskeyConfirmation): {
  readonly publicKey: XKOVAPublicKeyCredentialRequestOptionsJSON;
} {
  return { publicKey: confirmation.publicKey };
}

/** Browser view of passkey creation options for enrolment. */
export function projectXKOVAPasskeyEnrolmentStart(
  start: XKOVAPasskeyEnrolmentStart,
): XKOVAPasskeyCreationView {
  return { publicKey: start.publicKey, replaces: start.replaces, expiresAt: start.expiresAt };
}

/** Browser view of a sent sign-in code; the flow token stays on the server. */
export function projectXKOVAInPageSignInCodeSent(
  sent: XKOVAInPageSignInCodeSent,
): XKOVAInPageSignInCodeSentView {
  return { codeLength: sent.codeLength, resendAfter: sent.resendAfter, expiresAt: sent.expiresAt };
}

/** Browser view of the mandatory passkey setup after a verified code. */
export function projectXKOVAInPageSignInSetup(
  required: XKOVAInPageSignInSetupRequired,
): XKOVAInPageSignInSetupView {
  return {
    isRecovery: required.isRecovery,
    publicKey: required.setup.publicKey,
    replaces: required.setup.replaces,
    expiresAt: required.setup.expiresAt,
  };
}

/** Browser view of passkey sign-in options. */
export function projectXKOVAPasskeySignInStart(start: XKOVAPasskeySignInStart): XKOVAPasskeyRequestView {
  return { publicKey: start.publicKey, expiresAt: start.expiresAt };
}

// ---------------------------------------------------------------------------
// Error codes
// ---------------------------------------------------------------------------

/** API error codes of the in-page experiences. Branch on `XKOVAApiError.code`. */
export const XKOVA_MEMBER_EXPERIENCE_ERROR_CODES = [
  'member_experience_not_enabled',
  'member_experience_site_mismatch',
  'member_experience_site_invalid',
  'member_experience_provider_mismatch',
  'member_passkey_required',
  'member_passkey_enrolment_reauth_required',
  'member_passkey_not_recognized',
  'member_passkey_ceremony_expired',
  'member_passkey_verification_failed',
  'member_sign_in_code_invalid',
  'member_sign_in_code_expired',
  'member_sign_in_flow_unavailable',
  'member_sign_in_rate_limited',
  'member_step_up_binding_invalid',
] as const;

export type XKOVAMemberExperienceErrorCode = (typeof XKOVA_MEMBER_EXPERIENCE_ERROR_CODES)[number];

const MEMBER_EXPERIENCE_ERROR_CODE_SET: ReadonlySet<string> = new Set(
  XKOVA_MEMBER_EXPERIENCE_ERROR_CODES,
);

/**
 * True when `error` is an `XKOVAApiError` with one of the in-page experience
 * codes (or exactly `code`, when given). Use it instead of matching text.
 */
export function isXKOVAMemberExperienceError(
  error: unknown,
  code?: XKOVAMemberExperienceErrorCode,
): error is XKOVAApiError & { readonly code: XKOVAMemberExperienceErrorCode } {
  if (!(error instanceof XKOVAApiError)) return false;
  if (code !== undefined) return error.code === code;
  return MEMBER_EXPERIENCE_ERROR_CODE_SET.has(error.code);
}

// ---------------------------------------------------------------------------
// Internal parsers and input checks (used by member-bff.ts; not exported from
// the package entry point)
// ---------------------------------------------------------------------------

const BASE64URL = /^[A-Za-z0-9_-]+$/;
const OPAQUE_TOKEN = /^[A-Za-z0-9_-]{32,512}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const FRAME_ID = /^xfr_[A-Za-z0-9_-]{32}$/;
const DIGEST = /^[0-9a-f]{64}$/;
const COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const MAX_CREDENTIAL_FIELD = 16_384;
const MAX_CREDENTIAL_JSON = 65_536;
const MAX_REVIEW_ROWS = 64;

/** Refuses IP-address hosts: passkeys need a domain name. */
export function normalizeInPageBrowserOrigin(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new TypeError('in-page browserOrigin must be an exact HTTPS or localhost origin');
  }
  if (url.origin !== value || !isAllowedProtocol(url)) {
    throw new TypeError('in-page browserOrigin must be an exact HTTPS or localhost origin');
  }
  if (isIpHost(url.hostname)) {
    throw new TypeError(
      'in-page browserOrigin must use a domain name: passkeys do not work on an IP address',
    );
  }
  return value;
}

function isIpHost(hostname: string): boolean {
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname) || hostname.startsWith('[');
}

export function assertActionId(value: string): void {
  if (typeof value !== 'string' || !UUID.test(value)) {
    throw new TypeError('in-page actionId must be the action id returned by beginMemberAction');
  }
}

export function assertCeremonyToken(value: string): void {
  if (typeof value !== 'string' || !OPAQUE_TOKEN.test(value)) {
    throw new TypeError('ceremonyToken is malformed');
  }
}

export function assertFlowToken(value: string): void {
  if (typeof value !== 'string' || !OPAQUE_TOKEN.test(value)) {
    throw new TypeError('flowToken is malformed');
  }
}

export function normalizeSignInEmail(value: string): string {
  if (typeof value !== 'string') throw new TypeError('email must be a string');
  const email = value.trim();
  if (
    email.length < 3 ||
    email.length > 254 ||
    /[\s\u0000-\u001f\u007f]/u.test(email) ||
    email.indexOf('@') <= 0 ||
    email.indexOf('@') !== email.lastIndexOf('@') ||
    email.endsWith('@')
  ) {
    throw new TypeError('email must be one address of at most 254 characters');
  }
  return email;
}

export function assertSignInCode(value: string): void {
  if (typeof value !== 'string' || !/^\d{4,10}$/.test(value)) {
    throw new TypeError('sign-in code must contain only digits');
  }
}

export function assertPasskeyDisplayName(value: string): void {
  if (
    typeof value !== 'string' ||
    value.trim().length === 0 ||
    value.length > 80 ||
    /[\u0000-\u001f\u007f]/u.test(value)
  ) {
    throw new TypeError('passkey displayName must contain from 1 through 80 printable characters');
  }
}

export function assertEnrolmentPurpose(value: string): asserts value is XKOVAPasskeyEnrolmentPurpose {
  if (value !== 'first_action' && value !== 'recovery_session') {
    throw new TypeError("passkey enrolment purpose must be 'first_action' or 'recovery_session'");
  }
}

export function assertInstitutionIdToken(value: string): void {
  if (
    typeof value !== 'string' ||
    value.length < 20 ||
    value.length > 8192 ||
    !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(value)
  ) {
    throw new TypeError('institution idToken must be a compact JWT of at most 8192 characters');
  }
}

export function assertPkceValue(value: string, label: string): void {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{43,128}$/.test(value)) {
    throw new TypeError(`${label} is malformed`);
  }
}

/**
 * Rebuilds a browser registration response from its known fields only, so an
 * unexpected property never reaches XKOVA. Throws on a malformed value.
 */
export function sanitizeRegistrationCredential(value: unknown): XKOVARegistrationResponseJSON {
  const credential = credentialObject(value, 'registration');
  const response = plainObject(credential['response'], 'registration response');
  const transports = response['transports'];
  if (
    transports !== undefined &&
    (!Array.isArray(transports) ||
      transports.length > 8 ||
      transports.some((entry) => typeof entry !== 'string' || !/^[a-z-]{2,16}$/.test(entry)))
  ) {
    throw new TypeError('passkey registration transports are malformed');
  }
  const publicKeyAlgorithm = response['publicKeyAlgorithm'];
  if (publicKeyAlgorithm !== undefined && !Number.isSafeInteger(publicKeyAlgorithm)) {
    throw new TypeError('passkey registration publicKeyAlgorithm is malformed');
  }
  const sanitized: XKOVARegistrationResponseJSON = {
    id: credentialId(credential['id'], 'id'),
    rawId: credentialId(credential['rawId'], 'rawId'),
    type: 'public-key',
    response: {
      clientDataJSON: base64urlField(response['clientDataJSON'], 'clientDataJSON'),
      attestationObject: base64urlField(response['attestationObject'], 'attestationObject'),
      ...(response['authenticatorData'] !== undefined && {
        authenticatorData: base64urlField(response['authenticatorData'], 'authenticatorData'),
      }),
      ...(transports !== undefined && { transports: [...(transports as string[])] }),
      ...(publicKeyAlgorithm !== undefined && { publicKeyAlgorithm: publicKeyAlgorithm as number }),
      ...(response['publicKey'] !== undefined && {
        publicKey: base64urlField(response['publicKey'], 'publicKey'),
      }),
    },
    ...authenticatorAttachment(credential['authenticatorAttachment']),
    clientExtensionResults: extensionResults(credential['clientExtensionResults']),
  };
  if (sanitized.id !== sanitized.rawId) {
    throw new TypeError('passkey registration id and rawId differ');
  }
  return sanitized;
}

/** Rebuilds a browser authentication response from its known fields only. */
export function sanitizeAuthenticationCredential(value: unknown): XKOVAAuthenticationResponseJSON {
  const credential = credentialObject(value, 'authentication');
  const response = plainObject(credential['response'], 'authentication response');
  const userHandle = response['userHandle'];
  const sanitized: XKOVAAuthenticationResponseJSON = {
    id: credentialId(credential['id'], 'id'),
    rawId: credentialId(credential['rawId'], 'rawId'),
    type: 'public-key',
    response: {
      clientDataJSON: base64urlField(response['clientDataJSON'], 'clientDataJSON'),
      authenticatorData: base64urlField(response['authenticatorData'], 'authenticatorData'),
      signature: base64urlField(response['signature'], 'signature'),
      ...(userHandle !== undefined &&
        userHandle !== null && { userHandle: base64urlField(userHandle, 'userHandle') }),
    },
    ...authenticatorAttachment(credential['authenticatorAttachment']),
    clientExtensionResults: extensionResults(credential['clientExtensionResults']),
  };
  if (sanitized.id !== sanitized.rawId) {
    throw new TypeError('passkey authentication id and rawId differ');
  }
  return sanitized;
}

function credentialObject(value: unknown, label: string): Record<string, unknown> {
  const credential = plainObject(value, `passkey ${label}`);
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(credential);
  } catch {
    serialized = undefined;
  }
  if (serialized === undefined || serialized.length > MAX_CREDENTIAL_JSON) {
    throw new TypeError(`passkey ${label} is not a bounded JSON value`);
  }
  if (credential['type'] !== 'public-key') {
    throw new TypeError(`passkey ${label} type must be public-key`);
  }
  return credential;
}

function plainObject(value: unknown, label: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
}

function credentialId(value: unknown, label: string): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 1366 || !BASE64URL.test(value)) {
    throw new TypeError(`passkey credential ${label} must be base64url`);
  }
  return value;
}

function base64urlField(value: unknown, label: string): string {
  if (
    typeof value !== 'string' ||
    value.length === 0 ||
    value.length > MAX_CREDENTIAL_FIELD ||
    !BASE64URL.test(value)
  ) {
    throw new TypeError(`passkey ${label} must be base64url`);
  }
  return value;
}

function authenticatorAttachment(
  value: unknown,
): { authenticatorAttachment?: 'platform' | 'cross-platform' } {
  if (value === undefined || value === null) return {};
  if (value !== 'platform' && value !== 'cross-platform') {
    throw new TypeError('passkey authenticatorAttachment is malformed');
  }
  return { authenticatorAttachment: value };
}

function extensionResults(value: unknown): Readonly<Record<string, unknown>> {
  if (value === undefined) return {};
  return plainObject(value, 'passkey clientExtensionResults');
}

// ----- response parsers ----------------------------------------------------

function object(value: unknown, operation: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`XKOVA member ${operation} returned a malformed object`);
  }
  return value as Record<string, unknown>;
}

function text(value: Record<string, unknown>, key: string, operation: string, max = 2048): string {
  const field = value[key];
  if (typeof field !== 'string' || field.length === 0 || field.length > max) {
    throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
  }
  return field;
}

function nullableText(
  value: Record<string, unknown>,
  key: string,
  operation: string,
): string | null {
  return value[key] === null ? null : text(value, key, operation);
}

function bool(value: Record<string, unknown>, key: string, operation: string): boolean {
  const field = value[key];
  if (typeof field !== 'boolean') {
    throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
  }
  return field;
}

function iso(value: Record<string, unknown>, key: string, operation: string): string {
  const field = text(value, key, operation, 64);
  if (!Number.isFinite(Date.parse(field))) {
    throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
  }
  return field;
}

function futureIso(value: Record<string, unknown>, key: string, operation: string): string {
  const field = iso(value, key, operation);
  if (Date.parse(field) <= Date.now()) {
    throw new Error(`XKOVA member ${operation} returned an expired ${key}`);
  }
  return field;
}

function positiveInteger(value: Record<string, unknown>, key: string, operation: string): number {
  const field = value[key];
  if (!Number.isSafeInteger(field) || (field as number) <= 0) {
    throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
  }
  return field as number;
}

function uuid(value: Record<string, unknown>, key: string, operation: string): string {
  const field = text(value, key, operation, 64);
  if (!UUID.test(field)) throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
  return field;
}

function token(value: Record<string, unknown>, key: string, operation: string): string {
  const field = text(value, key, operation, 512);
  if (!OPAQUE_TOKEN.test(field)) {
    throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
  }
  return field;
}

function oneOf<T extends string>(
  value: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
  operation: string,
): T {
  const field = value[key];
  if (typeof field !== 'string' || !(allowed as readonly string[]).includes(field)) {
    throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
  }
  return field as T;
}

function stringArray(value: Record<string, unknown>, key: string, operation: string): readonly string[] {
  const field = value[key];
  if (!Array.isArray(field) || field.some((entry) => typeof entry !== 'string' || entry.length === 0)) {
    throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
  }
  return [...(field as string[])];
}

function exactOrigin(value: string, operation: string, key: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
  }
  if (url.origin !== value || !isAllowedProtocol(url)) {
    throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
  }
  return value;
}

function descriptorList(
  value: unknown,
  operation: string,
  key: string,
): readonly XKOVAPublicKeyCredentialDescriptorJSON[] {
  if (!Array.isArray(value) || value.length > 16) {
    throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
  }
  return value.map((entry) => {
    const descriptor = object(entry, operation);
    const id = descriptor['id'];
    if (descriptor['type'] !== 'public-key' || typeof id !== 'string' || !BASE64URL.test(id)) {
      throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
    }
    const transports = descriptor['transports'];
    if (
      transports !== undefined &&
      (!Array.isArray(transports) || transports.some((item) => typeof item !== 'string'))
    ) {
      throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
    }
    return {
      id,
      type: 'public-key' as const,
      ...(transports !== undefined && {
        transports: [...(transports as XKOVAAuthenticatorTransport[])],
      }),
    };
  });
}

/** Validates request options; the clone is what the browser receives. */
export function parseRequestOptions(
  value: unknown,
  operation: string,
  rule: { readonly allowCredentials: 'required' | 'forbidden' },
): XKOVAPublicKeyCredentialRequestOptionsJSON {
  const options = object(value, `${operation} public_key`);
  const challenge = text(options, 'challenge', operation, 1024);
  if (!BASE64URL.test(challenge)) {
    throw new Error(`XKOVA member ${operation} returned an invalid challenge`);
  }
  const rpId = text(options, 'rpId', operation, 253);
  if (options['userVerification'] !== 'required') {
    throw new Error(`XKOVA member ${operation} must require user verification`);
  }
  const allow = options['allowCredentials'];
  let allowCredentials: readonly XKOVAPublicKeyCredentialDescriptorJSON[] | undefined;
  if (rule.allowCredentials === 'required') {
    allowCredentials = descriptorList(allow, operation, 'allowCredentials');
    if (allowCredentials.length !== 1) {
      throw new Error(`XKOVA member ${operation} must name exactly the member's passkey`);
    }
  } else if (allow !== undefined && !(Array.isArray(allow) && allow.length === 0)) {
    throw new Error(`XKOVA member ${operation} must not name passkeys for sign-in`);
  }
  const timeout = options['timeout'];
  if (timeout !== undefined && (!Number.isSafeInteger(timeout) || (timeout as number) <= 0)) {
    throw new Error(`XKOVA member ${operation} returned an invalid timeout`);
  }
  const hints = options['hints'];
  const extensions = options['extensions'];
  return {
    challenge,
    rpId,
    userVerification: 'required',
    ...(allowCredentials !== undefined && { allowCredentials }),
    ...(timeout !== undefined && { timeout: timeout as number }),
    ...(Array.isArray(hints) &&
      hints.every((hint) => typeof hint === 'string') && { hints: [...(hints as string[])] }),
    ...(typeof extensions === 'object' &&
      extensions !== null &&
      !Array.isArray(extensions) && { extensions: { ...(extensions as Record<string, unknown>) } }),
  };
}

/** Validates creation options; the clone is what the browser receives. */
export function parseCreationOptions(
  value: unknown,
  operation: string,
): XKOVAPublicKeyCredentialCreationOptionsJSON {
  const options = object(value, `${operation} public_key`);
  const rp = object(options['rp'], `${operation} rp`);
  const user = object(options['user'], `${operation} user`);
  const challenge = text(options, 'challenge', operation, 1024);
  const userId = text(user, 'id', operation, 128);
  if (!BASE64URL.test(challenge) || !BASE64URL.test(userId)) {
    throw new Error(`XKOVA member ${operation} returned malformed creation options`);
  }
  const params = options['pubKeyCredParams'];
  if (
    !Array.isArray(params) ||
    params.length === 0 ||
    params.some(
      (entry) =>
        typeof entry !== 'object' ||
        entry === null ||
        (entry as Record<string, unknown>)['type'] !== 'public-key' ||
        !Number.isSafeInteger((entry as Record<string, unknown>)['alg']),
    )
  ) {
    throw new Error(`XKOVA member ${operation} returned invalid pubKeyCredParams`);
  }
  const selectionObject = object(
    options['authenticatorSelection'],
    `${operation} authenticatorSelection`,
  );
  if (selectionObject['userVerification'] !== 'required') {
    throw new Error(`XKOVA member ${operation} must require user verification`);
  }
  const exclude = options['excludeCredentials'];
  const excludeCredentials =
    exclude === undefined ? undefined : descriptorList(exclude, operation, 'excludeCredentials');
  const timeout = options['timeout'];
  if (timeout !== undefined && (!Number.isSafeInteger(timeout) || (timeout as number) <= 0)) {
    throw new Error(`XKOVA member ${operation} returned an invalid timeout`);
  }
  const attestation = options['attestation'];
  if (attestation !== undefined && attestation !== 'none') {
    throw new Error(`XKOVA member ${operation} must not request attestation`);
  }
  const residentKey = selectionObject['residentKey'];
  const attachment = selectionObject['authenticatorAttachment'];
  return {
    rp: { id: text(rp, 'id', operation, 253), name: text(rp, 'name', operation, 256) },
    user: {
      id: userId,
      name: text(user, 'name', operation, 256),
      displayName: text(user, 'displayName', operation, 256),
    },
    challenge,
    pubKeyCredParams: (params as { type: 'public-key'; alg: number }[]).map((entry) => ({
      type: 'public-key' as const,
      alg: entry.alg,
    })),
    authenticatorSelection: {
      userVerification: 'required',
      ...((residentKey === 'discouraged' || residentKey === 'preferred' || residentKey === 'required') && {
        residentKey,
        requireResidentKey: residentKey === 'required',
      }),
      ...((attachment === 'platform' || attachment === 'cross-platform') && {
        authenticatorAttachment: attachment,
      }),
    },
    ...(excludeCredentials !== undefined && { excludeCredentials }),
    ...(timeout !== undefined && { timeout: timeout as number }),
    attestation: 'none',
  };
}

function replacedPasskey(value: unknown, operation: string): XKOVAReplacedPasskey | null {
  if (value === null || value === undefined) return null;
  const replaces = object(value, `${operation} replaces`);
  return {
    displayName: text(replaces, 'display_name', operation, 80),
    createdAt: iso(replaces, 'created_at', operation),
  };
}

export function parseMemberExperience(value: unknown): XKOVAMemberExperience {
  const operation = 'experience read';
  const body = object(value, operation);
  const experience = oneOf(body, 'experience', ['independent', 'developer', 'bank'] as const, operation);
  const signIn = oneOf(body, 'sign_in', ['xkova_hosted', 'oidc', 'signed_launch'] as const, operation);
  const confirmationProof = oneOf(
    body,
    'confirmation_proof',
    ['customer_passkey', 'institution_step_up'] as const,
    operation,
  );
  const siteOriginRaw = nullableText(body, 'site_origin', operation);
  const passkeyRpId = nullableText(body, 'passkey_rp_id', operation);
  const siteOrigin = siteOriginRaw === null ? null : exactOrigin(siteOriginRaw, operation, 'site_origin');
  if (experience === 'independent') {
    if (siteOrigin !== null || passkeyRpId !== null || confirmationProof !== 'customer_passkey') {
      throw new Error(`XKOVA member ${operation} returned an inconsistent independent experience`);
    }
  } else if (siteOrigin === null || passkeyRpId === null || new URL(siteOrigin).hostname !== passkeyRpId) {
    throw new Error(`XKOVA member ${operation} returned a site address that does not match its passkey host`);
  }
  if (experience === 'bank' && signIn === 'xkova_hosted') {
    throw new Error(`XKOVA member ${operation} returned a bank experience with XKOVA sign-in`);
  }
  if (confirmationProof === 'institution_step_up' && (experience !== 'bank' || signIn !== 'oidc')) {
    throw new Error(`XKOVA member ${operation} returned an institution step-up outside the bank experience`);
  }
  const branding = object(body['branding'], `${operation} branding`);
  const logoUrl = nullableText(branding, 'logo_url', operation);
  if (logoUrl !== null) {
    const url = new URL(logoUrl);
    if (!isAllowedProtocol(url) || url.username || url.password) {
      throw new Error(`XKOVA member ${operation} returned an invalid logo_url`);
    }
  }
  const primaryColor = text(branding, 'primary_color', operation, 16);
  const surfaceColor = nullableText(branding, 'surface_color', operation);
  if (!COLOR.test(primaryColor) || (surfaceColor !== null && !COLOR.test(surfaceColor))) {
    throw new Error(`XKOVA member ${operation} returned an invalid branding color`);
  }
  const securedByXKOVA = bool(branding, 'secured_by_xkova', operation);
  if (experience === 'bank' && securedByXKOVA) {
    throw new Error(`XKOVA member ${operation} must not show XKOVA in the bank experience`);
  }
  return {
    applicationId: uuid(body, 'application_id', operation),
    experience,
    signIn,
    confirmationProof,
    siteOrigin,
    passkeyRpId,
    branding: {
      displayName: text(branding, 'display_name', operation, 120),
      logoUrl,
      primaryColor,
      surfaceColor,
      securedByXKOVA,
    },
    configVersion: positiveInteger(body, 'config_version', operation),
  };
}

function amount(value: unknown, operation: string): { value: string; asset: string } | null {
  if (value === null || value === undefined) return null;
  const field = object(value, `${operation} amount`);
  const amountValue = text(field, 'value', operation, 80);
  if (!/^\d+(?:\.\d+)?$/.test(amountValue)) {
    throw new Error(`XKOVA member ${operation} returned an invalid amount`);
  }
  return { value: amountValue, asset: text(field, 'asset', operation, 32) };
}

function total(value: unknown, operation: string): { value: string; asset: string; fee: string } | null {
  if (value === null || value === undefined) return null;
  const field = object(value, `${operation} total`);
  const totalValue = text(field, 'value', operation, 80);
  const fee = text(field, 'fee', operation, 80);
  if (!/^\d+(?:\.\d+)?$/.test(totalValue) || !/^\d+(?:\.\d+)?$/.test(fee)) {
    throw new Error(`XKOVA member ${operation} returned an invalid total`);
  }
  return { value: totalValue, asset: text(field, 'asset', operation, 32), fee };
}

export function parseReviewDisplay(value: unknown, operation: string): XKOVAReviewDisplay {
  const display = object(value, `${operation} review_display`);
  const rows = display['rows'];
  if (!Array.isArray(rows) || rows.length > MAX_REVIEW_ROWS) {
    throw new Error(`XKOVA member ${operation} returned invalid review rows`);
  }
  return {
    kind: oneOf(
      display,
      'kind',
      ['payment', 'escrow_create', 'escrow_cancel', 'approval_attest'] as const,
      operation,
    ),
    title: text(display, 'title', operation, 120),
    amount: amount(display['amount'], operation),
    total: total(display['total'], operation),
    rows: rows.map((entry) => {
      const row = object(entry, `${operation} review row`);
      const detail = row['detail'];
      if (detail !== undefined && detail !== null && (typeof detail !== 'string' || detail.length > 512)) {
        throw new Error(`XKOVA member ${operation} returned an invalid review row detail`);
      }
      return {
        label: text(row, 'label', operation, 120),
        value: text(row, 'value', operation, 512),
        ...(typeof detail === 'string' && detail.length > 0 && { detail }),
        kind: oneOf(row, 'kind', ['address', 'text', 'network', 'origin'] as const, operation),
      };
    }),
    complete: bool(display, 'complete', operation),
  };
}

/** Parses the `confirmation` object with `passkey_status: 'ready'`. */
export function parseReadyConfirmation(value: unknown, operation: string): XKOVAInPagePasskeyConfirmation {
  const confirmation = object(value, `${operation} confirmation`);
  if (confirmation['kind'] !== 'passkey' || confirmation['passkey_status'] !== 'ready') {
    throw new Error(`XKOVA member ${operation} did not return a ready passkey confirmation`);
  }
  return {
    kind: 'passkey',
    passkeyStatus: 'ready',
    ceremonyToken: token(confirmation, 'ceremony_token', operation),
    publicKey: parseRequestOptions(confirmation['public_key'], operation, {
      allowCredentials: 'required',
    }),
  };
}

export interface InPageStartBinding {
  /** The PKCE values the SDK sent with the begin request. */
  readonly state: string;
  readonly codeChallenge: string;
  readonly codeVerifier: string;
  readonly includeStepPlan: boolean;
}

export function parseInPageStart(
  body: Record<string, unknown>,
  binding: InPageStartBinding,
): XKOVAMemberActionInPageStart {
  const operation = 'in-page action start';
  if (body['presentation'] !== 'in_page') {
    throw new Error(`XKOVA member ${operation} did not return an in-page start`);
  }
  const authorizationMethod = oneOf(
    body,
    'authorization_method',
    ['customer_passkey', 'institution_step_up'] as const,
    operation,
  );
  const reviewDigest = text(body, 'review_digest', operation, 64);
  if (!DIGEST.test(reviewDigest)) {
    throw new Error(`XKOVA member ${operation} returned an invalid review_digest`);
  }
  const review = object(body['review'], `${operation} review`);
  const raw = object(body['confirmation'], `${operation} confirmation`);
  let confirmation: XKOVAInPageConfirmation;
  if (authorizationMethod === 'customer_passkey') {
    if (raw['kind'] !== 'passkey') {
      throw new Error(`XKOVA member ${operation} returned a confirmation for another method`);
    }
    if (raw['passkey_status'] === 'enrolment_required') {
      confirmation = { kind: 'passkey', passkeyStatus: 'enrolment_required' };
    } else if (raw['passkey_status'] === 'ready') {
      confirmation = { kind: 'passkey', passkeyStatus: 'ready' };
    } else {
      throw new Error(`XKOVA member ${operation} returned an unknown passkey status`);
    }
  } else {
    if (raw['kind'] !== 'institution_step_up') {
      throw new Error(`XKOVA member ${operation} returned a confirmation for another method`);
    }
    if (
      raw['state'] !== binding.state ||
      raw['code_challenge'] !== binding.codeChallenge ||
      raw['code_challenge_method'] !== 'S256'
    ) {
      throw new Error(`XKOVA member ${operation} returned a step-up for a different request`);
    }
    confirmation = {
      kind: 'institution_step_up',
      issuer: text(raw, 'issuer', operation),
      audience: text(raw, 'audience', operation),
      state: binding.state,
      codeChallenge: binding.codeChallenge,
      codeChallengeMethod: 'S256',
      codeVerifier: binding.codeVerifier,
      maxAuthAgeSeconds: positiveInteger(raw, 'max_auth_age_seconds', operation),
      requiredAcrValues: stringArray(raw, 'required_acr_values', operation),
      requiredAmrValues: stringArray(raw, 'required_amr_values', operation),
    };
  }
  const stepPlan = binding.includeStepPlan ? stepPlanValue(body['step_plan']) : undefined;
  return {
    presentation: 'in_page',
    actionId: uuid(body, 'action_id', operation),
    authorizationMethod,
    review,
    reviewDigest,
    reviewDisplay: parseReviewDisplay(body['review_display'], operation),
    confirmation,
    signingFrame: parseSigningFrame(body['signing_frame'], operation),
    expiresAt: futureIso(body, 'expires_at', operation),
    ...(stepPlan !== undefined && { stepPlan }),
  };
}

/** The frame address checks shared by the start's frame and the confirmation target. */
function checkedFrame(
  signing: Record<string, unknown>,
  operation: string,
): { frameId: string; nonce: string; frameUrl: string; frameOrigin: string } {
  const frameId = text(signing, 'frame_id', operation, 64);
  if (!FRAME_ID.test(frameId)) throw new Error(`XKOVA member ${operation} returned an invalid frame_id`);
  const nonce = text(signing, 'nonce', operation, 64);
  if (!/^[A-Za-z0-9_-]{43}$/.test(nonce)) {
    throw new Error(`XKOVA member ${operation} returned an invalid nonce`);
  }
  const frameOrigin = exactOrigin(text(signing, 'frame_origin', operation), operation, 'frame_origin');
  const frameUrl = new URL(text(signing, 'frame_url', operation));
  if (
    frameUrl.origin !== frameOrigin ||
    frameUrl.search ||
    frameUrl.hash ||
    frameUrl.username ||
    frameUrl.password ||
    frameUrl.pathname !== `/embedded/in-page/${frameId}`
  ) {
    throw new Error(`XKOVA member ${operation} returned a frame outside its origin`);
  }
  return { frameId, nonce, frameUrl: frameUrl.toString(), frameOrigin };
}

/** Parses the start's `signing_frame`. */
export function parseSigningFrame(value: unknown, operation: string): XKOVAInPageSigningFrame {
  return checkedFrame(object(value, `${operation} signing_frame`), operation);
}

/** Parses the confirmation-options answer for the institution step. */
export function parseStepUpNonce(value: unknown): XKOVAInPageStepUpNonce {
  const operation = 'in-page step-up nonce';
  const body = object(value, operation);
  if (body['kind'] !== 'institution_step_up') {
    throw new Error(`XKOVA member ${operation} returned a confirmation for another method`);
  }
  const nonce = text(body, 'nonce', operation, 64);
  if (!/^[A-Za-z0-9_-]{43}$/.test(nonce)) {
    throw new Error(`XKOVA member ${operation} returned an invalid step-up nonce`);
  }
  return { kind: 'institution_step_up', nonce };
}

const FRAME_KEY_THUMBPRINT = /^[A-Za-z0-9_-]{43}$/;

/** The signing frame's key thumbprint: RFC 7638 SHA-256, base64url, 43 characters. Not a secret. */
export function assertFrameKeyThumbprint(value: string): void {
  if (typeof value !== 'string' || !FRAME_KEY_THUMBPRINT.test(value)) {
    throw new TypeError('frameKeyThumbprint must be the thumbprint the XKOVA signing frame reported');
  }
}

function stepPlanValue(value: unknown): components['schemas']['StepPlan'] | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const plan = value as Record<string, unknown>;
  if (plan['version'] !== 1 || !Array.isArray(plan['steps']) || typeof plan['total_steps'] !== 'number') {
    return undefined;
  }
  return value as components['schemas']['StepPlan'];
}

export function parseSigningTarget(value: unknown): XKOVAInPageSigningTarget {
  const operation = 'in-page confirmation';
  const body = object(value, operation);
  const signing = object(body['signing'], `${operation} signing`);
  return {
    ...checkedFrame(signing, operation),
    expiresAt: futureIso(signing, 'expires_at', operation),
  };
}

export function parseEnrolmentStart(value: unknown): XKOVAPasskeyEnrolmentStart {
  const operation = 'passkey enrolment options';
  const body = object(value, operation);
  return {
    ceremonyId: uuid(body, 'ceremony_id', operation),
    ceremonyToken: token(body, 'ceremony_token', operation),
    publicKey: parseCreationOptions(body['public_key'], operation),
    replaces: replacedPasskey(body['replaces'], operation),
    expiresAt: futureIso(body, 'expires_at', operation),
  };
}

export function parseMemberPasskey(value: unknown, operation: string): XKOVAMemberPasskey {
  const passkey = object(value, `${operation} passkey`);
  const lastUsedAt = passkey['last_used_at'];
  return {
    id: uuid(passkey, 'id', operation),
    displayName: text(passkey, 'display_name', operation, 80),
    backupEligible: bool(passkey, 'backup_eligible', operation),
    backupState: bool(passkey, 'backup_state', operation),
    createdAt: iso(passkey, 'created_at', operation),
    lastUsedAt: lastUsedAt === null ? null : iso(passkey, 'last_used_at', operation),
  };
}

export function parseEnrolmentResult(value: unknown): XKOVAPasskeyEnrolmentResult {
  const operation = 'passkey enrolment';
  const body = object(value, operation);
  return {
    passkey: parseMemberPasskey(body['passkey'], operation),
    replacedPrevious: bool(body, 'replaced_previous', operation),
  };
}

export function parsePasskeyList(value: unknown): readonly XKOVAMemberPasskey[] {
  const operation = 'passkey list';
  const body = object(value, operation);
  const passkeys = body['passkeys'];
  if (!Array.isArray(passkeys) || passkeys.length > 16) {
    throw new Error(`XKOVA member ${operation} returned an invalid passkeys list`);
  }
  return passkeys.map((entry) => parseMemberPasskey(entry, operation));
}

export function parseSignInCodeSent(value: unknown): XKOVAInPageSignInCodeSent {
  const operation = 'sign-in code';
  const body = object(value, operation);
  const codeLength = positiveInteger(body, 'code_length', operation);
  if (codeLength < 4 || codeLength > 10) {
    throw new Error(`XKOVA member ${operation} returned an invalid code_length`);
  }
  return {
    flowToken: token(body, 'flow_token', operation),
    codeLength,
    resendAfter: iso(body, 'resend_after', operation),
    expiresAt: futureIso(body, 'expires_at', operation),
  };
}

export function parseSignInSetupRequired(value: unknown): XKOVAInPageSignInSetupRequired {
  const operation = 'sign-in code verification';
  const body = object(value, operation);
  if (body['status'] !== 'passkey_setup_required') {
    throw new Error(`XKOVA member ${operation} returned an unexpected status`);
  }
  const setup = object(body['setup'], `${operation} setup`);
  return {
    status: 'passkey_setup_required',
    isRecovery: bool(body, 'is_recovery', operation),
    setup: {
      ceremonyToken: token(setup, 'ceremony_token', operation),
      publicKey: parseCreationOptions(setup['public_key'], operation),
      replaces: replacedPasskey(setup['replaces'], operation),
      expiresAt: futureIso(setup, 'expires_at', operation),
    },
  };
}

export function parsePasskeySignInStart(value: unknown): XKOVAPasskeySignInStart {
  const operation = 'passkey sign-in options';
  const body = object(value, operation);
  return {
    ceremonyToken: token(body, 'ceremony_token', operation),
    publicKey: parseRequestOptions(body['public_key'], operation, { allowCredentials: 'forbidden' }),
    expiresAt: futureIso(body, 'expires_at', operation),
  };
}

/** Reads `{ status: 'signed_in', session, wallet_ready }`; returns the raw session object. */
export function parseSignInResult(value: unknown): {
  readonly session: Record<string, unknown>;
  readonly walletReady: boolean;
} {
  const operation = 'in-page sign-in';
  const body = object(value, operation);
  if (body['status'] !== 'signed_in') {
    throw new Error(`XKOVA member ${operation} returned an unexpected status`);
  }
  return {
    session: object(body['session'], `${operation} session`),
    walletReady: bool(body, 'wallet_ready', operation),
  };
}
