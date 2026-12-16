import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

import { XKOVAApiError } from './errors';
import type { components } from './generated/types';
import { isAllowedProtocol } from './url';
import { XKOVAClient } from './client';
import { XKOVAMemberResources } from './member-resources';
import {
  XKOVAMemberActionIntents,
  type XKOVAMemberActionIntentStore,
} from './member-action-intents';
export { XKOVAMemberIntentError } from './member-action-intents';
export type {
  XKOVAMemberActionIntents,
  XKOVAMemberActionIntentStore,
  StoredXKOVAMemberActionIntent,
  XKOVAMemberPreparedAction,
  XKOVAMemberIntentRequest,
} from './member-action-intents';
export type { XKOVAMemberResources } from './member-resources';
import {
  assertActionId,
  assertCeremonyToken,
  assertEnrolmentPurpose,
  assertFlowToken,
  assertFrameKeyThumbprint,
  assertInstitutionIdToken,
  assertPasskeyDisplayName,
  assertPkceValue,
  assertSignInCode,
  isXKOVAMemberExperienceError,
  normalizeInPageBrowserOrigin,
  normalizeSignInEmail,
  parseEnrolmentResult,
  parseEnrolmentStart,
  parseInPageStart,
  parseMemberExperience,
  parsePasskeyList,
  parsePasskeySignInStart,
  parseReadyConfirmation,
  parseSignInCodeSent,
  parseSignInResult,
  parseSignInSetupRequired,
  parseSigningTarget,
  parseStepUpNonce,
  sanitizeAuthenticationCredential,
  sanitizeRegistrationCredential,
  type XKOVAAuthenticationResponseJSON,
  type XKOVAInPagePasskeyConfirmation,
  type XKOVAInPageSignInCodeSent,
  type XKOVAInPageSignInSetupRequired,
  type XKOVAInPageSigningTarget,
  type XKOVAInPageStepUpNonce,
  type XKOVAMemberActionInPageStart,
  type XKOVAMemberExperience,
  type XKOVAMemberPasskey,
  type XKOVAPasskeyEnrolmentPurpose,
  type XKOVAPasskeyEnrolmentResult,
  type XKOVAPasskeyEnrolmentStart,
  type XKOVAPasskeySignInStart,
  type XKOVARegistrationResponseJSON,
} from './member-in-page';
export {
  XKOVA_MEMBER_EXPERIENCE_ERROR_CODES,
  isXKOVAMemberExperienceError,
  projectXKOVAInPageConfirmation,
  projectXKOVAInPageSignInCodeSent,
  projectXKOVAInPageSignInSetup,
  projectXKOVAInPageStart,
  projectXKOVAPasskeyEnrolmentStart,
  projectXKOVAPasskeySignInStart,
} from './member-in-page';
export type {
  XKOVAAuthenticationResponseJSON,
  XKOVAAuthenticatorTransport,
  XKOVAInPageConfirmation,
  XKOVAInPageInstitutionStepUp,
  XKOVAInPagePasskeyAvailable,
  XKOVAInPagePasskeyConfirmation,
  XKOVAInPagePasskeyEnrolmentRequired,
  XKOVAInPageSignInCodeSent,
  XKOVAInPageSignInCodeSentView,
  XKOVAInPageSignInSetupRequired,
  XKOVAInPageSignInSetupView,
  XKOVAInPageSigningFrame,
  XKOVAInPageSigningTarget,
  XKOVAInPageSigningTargetView,
  XKOVAInPageStartView,
  XKOVAInPageStepUpNonce,
  XKOVAMemberActionInPageStart,
  XKOVAMemberConfirmationProof,
  XKOVAMemberExperience,
  XKOVAMemberExperienceBranding,
  XKOVAMemberExperienceErrorCode,
  XKOVAMemberExperienceKind,
  XKOVAMemberPasskey,
  XKOVAMemberSignInKind,
  XKOVAPasskeyCreationView,
  XKOVAPasskeyEnrolmentPurpose,
  XKOVAPasskeyEnrolmentResult,
  XKOVAPasskeyEnrolmentStart,
  XKOVAPasskeyRequestView,
  XKOVAPasskeySignInStart,
  XKOVAPublicKeyCredentialCreationOptionsJSON,
  XKOVAPublicKeyCredentialDescriptorJSON,
  XKOVAPublicKeyCredentialRequestOptionsJSON,
  XKOVARegistrationResponseJSON,
  XKOVAReplacedPasskey,
  XKOVAReviewDisplay,
  XKOVAReviewDisplayKind,
  XKOVAReviewDisplayRow,
} from './member-in-page';
import { generateIdempotencyKey } from './idempotency';
import {
  signXKOVARequest,
  validateXKOVARequestSigner,
  xkovaContentDigest,
  type XKOVARequestSigner,
} from './request-signing';

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

type XKOVAMemberBffOperationId =
  | 'enrollExternalMember'
  | 'beginAccountCenterHandoff'
  | 'completeAccountCenterHandoff'
  | 'beginMemberAction'
  | 'completeExternalMemberAction'
  | 'beginMemberAuthHostedAuthorization'
  | 'completeMemberAuthHostedAuthorization'
  | 'memberAuthProofChallenge'
  | 'memberAuthProofExchange'
  | 'memberAuthRefresh'
  | 'memberAuthSession'
  | 'memberAuthSignOut'
  | 'getMemberExperienceApplication'
  | 'getMemberActionInPageConfirmationOptions'
  | 'confirmMemberActionInPage'
  | 'cancelMemberActionInPage'
  | 'beginMemberPasskeyEnrolment'
  | 'completeMemberPasskeyEnrolment'
  | 'listMemberExperiencePasskeys'
  | 'startMemberInPageSignIn'
  | 'verifyMemberInPageSignInCode'
  | 'completeMemberInPagePasskeySetup'
  | 'beginMemberPasskeySignIn'
  | 'completeMemberPasskeySignIn';

const COMPLETED_AUTHORIZATION_RECOVERY_MS = 5 * 60 * 1000;
const HOSTED_AUTHORIZATION_MAX_TTL_MS = 10 * 60 * 1000;
const PROVIDER_ASSERTION_AUTHORIZATION_TTL_MS = 5 * 60 * 1000;

export type XKOVAMemberProofKind = 'xkova_hosted' | 'oidc' | 'signed_launch';
export type XKOVAMemberProofBindingMode = 'authorization_nonce' | 'server_assertion_jti';
export type XKOVAAccountCenterIntent = 'security' | 'sessions' | 'wallet_readiness' | 'action';
/** Direct Account Center starts do not create resource-bound signing authority. */
export type XKOVAAccountCenterStartIntent = Exclude<XKOVAAccountCenterIntent, 'action'>;
export type XKOVAMemberActionResourceType = 'payment' | 'escrow' | 'approval_request';
export type XKOVAMemberActionName = 'sign' | 'create' | 'cancel' | 'attest';

export interface XKOVAMemberBffClientOptions {
  /** API origin or versioned base URL. */
  readonly baseUrl: string;
  /** Confidential tenant/workspace bearer credential. */
  readonly apiKey: string;
  /** Non-secret member-auth application selector. */
  readonly publishableKey: string;
  /** Required for production mutations, optional in sandbox. */
  readonly requestSigner?: XKOVARequestSigner;
  /** Default request deadline. */
  readonly timeoutMs?: number;
  /** Override global fetch for tests or custom transport. */
  readonly fetchImpl?: FetchLike;
}

export interface XKOVAMemberContext {
  readonly sessionId: string;
  readonly accountHolderId: string;
  readonly providerSubject: string;
  readonly expiresAt: number;
}

export interface XKOVAMemberSessionMaterial extends XKOVAMemberContext {
  /** Confidential refresh credential, BFF storage only. */
  readonly refreshToken: string;
}

export interface XKOVAExternalMemberEnrollment {
  readonly accountHolderId: string;
  readonly applicationId: string;
  readonly publishableKey: string;
  readonly applicationConfigVersion: number;
  readonly providerNamespace: string;
  readonly created: boolean;
}

export interface XKOVABrowserMemberProjection {
  readonly signedIn: true;
  readonly accountHolderId: string;
  readonly expiresAt: string;
}

export interface StoredXKOVAMemberSession<
  TApplicationData = unknown,
> extends XKOVAMemberSessionMaterial {
  /** Absolute expiry of the customer's first-party application session. */
  readonly applicationExpiresAt: number;
  /** Customer-owned data, never transmitted to XKOVA by this helper. */
  readonly applicationData: TApplicationData;
  /** Persisted until the exact refresh attempt is confirmed. */
  readonly pendingRefreshAttemptId?: string;
  /**
   * Set by the SDK when the last refresh did not move `expiresAt` later (a
   * customer-OIDC session cannot outlive its provider ID token). While the
   * session still holds this expiry, `resolveSession` does not refresh again;
   * the session ends through the normal terminal path once it expires. Store
   * it with the rest of the record; never set it yourself.
   */
  readonly refreshCeilingExpiresAt?: number;
}

/**
 * `runExclusive` must serialize refresh and logout for the same reference
 * across all BFF instances. Use a distributed or session-level database lock;
 * a process-local mutex cannot coordinate multiple instances. This lock is not
 * a surrounding rollback transaction: every awaited put/replace/delete must be
 * durable before resolving and must survive a later error from work(). In
 * particular, a pending refresh-attempt checkpoint cannot roll back after the
 * provider/API has acted. replace is exact-existing-only, never an upsert.
 */
export interface XKOVAMemberSessionStore<TApplicationData = unknown> {
  put(reference: string, session: StoredXKOVAMemberSession<TApplicationData>): Promise<void>;
  get(reference: string): Promise<StoredXKOVAMemberSession<TApplicationData> | null>;
  replace(reference: string, session: StoredXKOVAMemberSession<TApplicationData>): Promise<void>;
  delete(reference: string): Promise<void>;
  runExclusive<T>(reference: string, work: () => Promise<T>): Promise<T>;
}

export type XKOVAMemberAuthorizationTransaction<TApplicationData = unknown> =
  | {
      readonly status: 'pending';
      readonly completionMode: 'provider_proof';
      /** One-way binding to the exact API origin, bearer principal, and application. */
      readonly clientFingerprint: string;
      readonly proofKind: XKOVAMemberProofKind;
      readonly nonce: string;
      readonly codeVerifier: string;
      readonly redirectUri: string;
      readonly exchangeAttemptId: string;
      /** Stable local session reference used for every callback recovery attempt. */
      readonly sessionReference: string;
      readonly expiresAt: number;
      /**
       * Confidential provider proof staged after the one-time provider callback.
       * Production stores must encrypt this value and restrict it like refresh
       * credentials. It exists only so an ambiguous XKOVA exchange can be retried
       * without attempting to reuse the provider authorization code.
       */
      readonly stagedProviderExchange?: {
        readonly providerCodeHash: string;
        readonly proofToken: string;
        readonly applicationExpiresAt: number;
        /** Frozen on the first provider-code exchange and reused for every recovery. */
        readonly applicationData: TApplicationData;
      };
    }
  | {
      readonly status: 'pending';
      readonly completionMode: 'hosted_result_code';
      /** Absent only while the start request is provisional; persisted before start returns. */
      readonly authorizationUrl?: string;
      /** One-way binding to the exact API origin, bearer principal, and application. */
      readonly clientFingerprint: string;
      readonly codeVerifier: string;
      readonly redirectUri: string;
      readonly exchangeAttemptId: string;
      /** Stable local session reference used for every callback recovery attempt. */
      readonly sessionReference: string;
      readonly expiresAt: number;
      readonly stagedApplicationSession?: {
        readonly authorizationCodeHash: string;
        readonly applicationExpiresAt: number;
        /** Frozen on first result-code exchange and reused for every recovery. */
        readonly applicationData: TApplicationData;
      };
    }
  | {
      readonly status: 'pending';
      readonly completionMode: 'account_center_result_code';
      /** One-way binding to the exact API origin, bearer principal, and application. */
      readonly clientFingerprint: string;
      readonly codeVerifier: string;
      readonly redirectUri: string;
      readonly exchangeAttemptId: string;
      /** Exact existing customer application session that launched Account Center. */
      readonly sessionReference: string;
      readonly intent: XKOVAAccountCenterIntent;
      readonly actionAuthorization?:
        | { readonly method: 'hosted_passkey' | 'xkova_webauthn' }
        | {
            readonly method: 'external_oidc';
            readonly actionToken: string;
            readonly nonce: string;
            readonly stagedProviderExchange?: {
              readonly providerCodeHash: string;
              readonly proofToken: string;
            };
          };
      /** Customer application return target, stored only in the BFF transaction. */
      readonly applicationReturnUri?: string;
      /** Review location for cancellation or expiry, never a success destination. */
      readonly applicationReviewUri?: string;
      readonly actionResource?: {
        readonly type: XKOVAMemberActionResourceType;
        readonly id: string;
        readonly action: XKOVAMemberActionName;
      };
      readonly expiresAt: number;
    }
  | {
      readonly status: 'completed';
      readonly completionMode: 'provider_proof' | 'hosted_result_code';
      /** Preserved so completed recovery cannot cross client applications. */
      readonly clientFingerprint: string;
      readonly redirectUri: string;
      readonly providerCodeHash: string;
      readonly sessionReference: string;
      readonly expiresAt: number;
    }
  | {
      readonly status: 'completed';
      readonly completionMode: 'account_center_result_code';
      readonly clientFingerprint: string;
      readonly redirectUri: string;
      readonly providerCodeHash: string;
      readonly sessionReference: string;
      readonly intent: XKOVAAccountCenterIntent;
      readonly signingExchangeCode?: string;
      readonly signingUrl?: string;
      readonly applicationReturnUri?: string;
      readonly applicationReviewUri?: string;
      readonly actionResource?: {
        readonly type: XKOVAMemberActionResourceType;
        readonly id: string;
        readonly action: XKOVAMemberActionName;
      };
      readonly expiresAt: number;
    };

/**
 * `runExclusive` must serialize callback completion for the same state across
 * every BFF instance. `replace` and `delete` must target that exact state. A
 * production store must encrypt the transaction because it can briefly hold a
 * confidential provider proof while XKOVA session exchange is retried.
 * Every awaited write must commit independently of a later work() exception.
 * Never wrap the entire callback in a rollback transaction: that can erase the
 * staged proof after its one-time provider code has already been consumed.
 * On uncertain write acknowledgement, reconcile the same exact record; never
 * re-exchange the provider code or invent a replacement operation identity.
 */
export interface XKOVAMemberAuthorizationTransactionStore<TApplicationData = unknown> {
  put(
    stateHash: string,
    transaction: XKOVAMemberAuthorizationTransaction<TApplicationData>,
  ): Promise<void>;
  get(stateHash: string): Promise<XKOVAMemberAuthorizationTransaction<TApplicationData> | null>;
  replace(
    stateHash: string,
    transaction: XKOVAMemberAuthorizationTransaction<TApplicationData>,
  ): Promise<void>;
  delete(stateHash: string): Promise<void>;
  runExclusive<T>(stateHash: string, work: () => Promise<T>): Promise<T>;
}

export type XKOVAMemberProofExchangeTransaction<TApplicationData = unknown> =
  | {
      readonly status: 'pending';
      /** One-way binding to the exact API origin, bearer principal, and application. */
      readonly clientFingerprint: string;
      readonly attemptId: string;
      readonly proofToken: string;
      readonly sessionReference: string;
      readonly applicationExpiresAt: number;
      readonly applicationData: TApplicationData;
      readonly expiresAt: number;
    }
  | {
      readonly status: 'completed';
      /** Preserved so completed recovery cannot cross client applications. */
      readonly clientFingerprint: string;
      readonly sessionReference: string;
      readonly expiresAt: number;
    };

/**
 * Durable transaction store for a confidential proof exchange that does not
 * use the browser callback helper. Pending records contain a provider proof
 * and customer application data, so production adapters must encrypt them.
 * Serialize the exact reference across replicas without a surrounding rollback
 * transaction. Awaited put/replace/delete checkpoints must remain committed if
 * the later exchange fails. Reconcile an uncertain acknowledgement against the
 * same reference and attempt identity before retrying.
 */
export interface XKOVAMemberProofExchangeTransactionStore<TApplicationData = unknown> {
  put(
    exchangeHash: string,
    transaction: XKOVAMemberProofExchangeTransaction<TApplicationData>,
  ): Promise<void>;
  get(exchangeHash: string): Promise<XKOVAMemberProofExchangeTransaction<TApplicationData> | null>;
  replace(
    exchangeHash: string,
    transaction: XKOVAMemberProofExchangeTransaction<TApplicationData>,
  ): Promise<void>;
  delete(exchangeHash: string): Promise<void>;
  runExclusive<T>(exchangeHash: string, work: () => Promise<T>): Promise<T>;
}

export interface XKOVAMemberAuthorizationStart {
  readonly state: string;
  readonly nonce: string;
  readonly codeChallenge: string;
  readonly codeChallengeMethod: 'S256';
  readonly expiresAt: string;
}

/**
 * Safe server-side launch projection for XKOVA Hosted Auth. The BFF stores
 * the returned `state` in its short-lived flow cookie, then redirects the
 * browser to `authorizationUrl`. PKCE verifier material remains only in the
 * encrypted authorization transaction store.
 */
export interface XKOVAHostedMemberAuthorizationStart {
  readonly authorizationUrl: string;
  readonly state: string;
  readonly expiresAt: string;
}

/** Safe BFF-only launch projection for the controlled Hosted Account Center. */
export interface XKOVAAccountCenterHandoffStart {
  readonly handoffUrl: string;
  readonly state: string;
  readonly expiresAt: string;
}

/** Safe completion projection. Account Center credentials never cross this boundary. */
export interface XKOVAAccountCenterHandoffCompletion {
  readonly status: 'completed';
  readonly intent: XKOVAAccountCenterIntent;
  readonly signingExchangeCode?: string;
  readonly signingUrl?: string;
  readonly applicationReturnUri?: string;
}

/** The member action step plan, returned only when `includeStepPlan` was requested. */
export type XKOVAStepPlan = components['schemas']['StepPlan'];

/** Why an embedded request was served as the redirect. Closed set. */
export type XKOVAMemberActionPresentationReason =
  components['schemas']['MemberActionPresentationReason'];

/**
 * The XKOVA member panel target. JSON-safe and
 * free of any credential: return it to your page unchanged and pass it to
 * `openXKOVAMemberAction({ target })` from `@xkova/browser/drawer`.
 */
export interface XKOVAMemberDrawerTarget {
  /** XKOVA panel entry address for this one action. Not bearer authority. */
  readonly url: string;
  /** Per-action value that pins the panel's messages to this action. */
  readonly nonce: string;
  /** Exact XKOVA origins the panel may show: approval page, then signing page. */
  readonly origins: readonly string[];
  readonly resource: {
    readonly type: XKOVAMemberActionResourceType;
    readonly id: string;
  };
  readonly expiresAt: string;
  /**
   * Where the member's passkey tap runs. Present only when XKOVA permits the
   * tap inside the panel for this action; absent means the small XKOVA window.
   */
  readonly approvalTap?: 'window' | 'frame';
}

/**
 * The embedded member panel start. Returned only when the request passed
 * `presentation: 'embedded'` and the API granted it. Narrow on `presentation`.
 */
export interface XKOVAMemberActionEmbeddedStart {
  readonly authorizationMethod: 'hosted_passkey' | 'xkova_webauthn';
  readonly presentation: 'embedded';
  readonly drawer: XKOVAMemberDrawerTarget;
  readonly expiresAt: string;
  readonly stepPlan?: XKOVAStepPlan;
}

/**
 * What `beginMemberAction` returns: a redirect start, the panel, or (only for
 * `presentation: 'in_page'`) the in-page start. Narrow on `presentation`.
 */
export type XKOVAMemberActionStart =
  | XKOVAMemberActionAuthorizationStart
  | XKOVAMemberActionEmbeddedStart
  | XKOVAMemberActionInPageStart;

export interface XKOVABeginMemberActionInput<TApplicationData> {
  readonly resourceType: XKOVAMemberActionResourceType;
  readonly resourceId: string;
  readonly action: XKOVAMemberActionName;
  readonly browserOrigin: string;
  readonly returnUri: string;
  /** Same-origin destination after the wallet signature completes. */
  readonly applicationReturnUri?: string;
  /** Same-origin originating review screen, not the success screen. */
  readonly applicationReviewUri?: string;
  readonly sessionReference: string;
  readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
  readonly transactionStore: XKOVAMemberAuthorizationTransactionStore<TApplicationData>;
  /**
   * Opt-in. `embedded` asks for the XKOVA member panel on your own page.
   * When granted, the result has `presentation: 'embedded'` and a `drawer`
   * target to return to the page; no callback will arrive for it. When not
   * granted, the result is the usual redirect start with
   * `presentation: 'redirect'` and a `presentationReason`. Omitted: the
   * request and result are exactly as before.
   *
   * `in_page` asks for the in-page confirmation of the developer or bank
   * experience. It is never downgraded: an application without that
   * experience is refused with `member_experience_not_enabled`, and a
   * `browserOrigin` other than the registered site address with
   * `member_experience_site_mismatch`. The result carries BFF-only ceremony
   * material; send the browser `projectXKOVAInPageStart(result)` only.
   */
  readonly presentation?: 'redirect' | 'embedded' | 'in_page';
  /** Opt-in: also return the action's `stepPlan`. */
  readonly includeStepPlan?: boolean;
}

/** The redirect start (unchanged for callers that pass no `presentation`). */
export type XKOVAMemberActionAuthorizationStart =
  | {
      readonly authorizationMethod: 'hosted_passkey' | 'xkova_webauthn';
      readonly authorizationUrl: string;
      readonly state: string;
      readonly expiresAt: string;
      /** Present only when the request passed `presentation`. */
      readonly presentation?: 'redirect';
      readonly presentationReason?: XKOVAMemberActionPresentationReason;
      readonly stepPlan?: XKOVAStepPlan;
    }
  | {
      readonly authorizationMethod: 'external_oidc';
      readonly actionToken: string;
      readonly state: string;
      readonly nonce: string;
      readonly codeChallenge: string;
      readonly codeChallengeMethod: 'S256';
      readonly issuer: string;
      readonly audience: string;
      readonly maxAuthAgeSeconds: number;
      readonly requiredAcrValues: readonly string[];
      readonly requiredAmrValues: readonly string[];
      readonly expiresAt: string;
      /** Present only when the request passed `presentation`. */
      readonly presentation?: 'redirect';
      readonly presentationReason?: XKOVAMemberActionPresentationReason;
      readonly stepPlan?: XKOVAStepPlan;
    };

export interface XKOVAMemberActionCompletion {
  readonly signingExchangeCode: string;
  readonly signingUrl: string;
  readonly applicationReturnUri?: string;
  readonly expiresAt?: string;
}

export interface XKOVAMemberProviderCodeExchangeInput {
  readonly code: string;
  readonly codeVerifier: string;
  readonly nonce: string;
  readonly redirectUri: string;
  readonly proofKind: XKOVAMemberProofKind;
}

export interface XKOVAMemberProviderCodeExchangeResult {
  /** Provider ID token or approved signed proof exchanged once with XKOVA. */
  readonly proofToken: string;
  /**
   * Optional signed OIDC ID token used only to bind the provider callback to
   * the transaction nonce. This supports providers whose XKOVA proof is a
   * distinct access token carrying a provider-guaranteed session/JTI. Before
   * returning a distinct nonce token, the BFF must complete full JOSE
   * validation, including signature, issuer, audience, algorithm, expiry, and
   * nonce. This helper only compares the already-validated nonce claim.
   */
  readonly nonceToken?: string;
}

export interface EstablishedXKOVAMemberSession<TApplicationData = unknown> {
  readonly reference: string;
  readonly session: StoredXKOVAMemberSession<TApplicationData>;
  readonly projection: XKOVABrowserMemberProjection;
}

/**
 * A member session established by the in-page XKOVA hosted sign-in (Path 2).
 * `walletReady` reports whether XKOVA had the member's wallet ready when the
 * session was issued.
 */
export interface XKOVAInPageSignInSession<TApplicationData = unknown>
  extends EstablishedXKOVAMemberSession<TApplicationData> {
  readonly walletReady: boolean;
}

export type XKOVAMemberAuthorizationTerminalReason =
  | 'transaction_unavailable'
  | 'authorization_cancelled'
  | 'provider_rejected'
  | 'callback_missing_code'
  | 'proof_nonce_mismatch';

/**
 * Marks an authorization failure that makes the exact browser transaction
 * unusable. BFFs may retire their short-lived flow cookie for this error.
 * Other failures must preserve the cookie so the durable transaction can be
 * retried with the same state and XKOVA operation attempt.
 */
export class XKOVAMemberAuthorizationTerminalError extends Error {
  readonly reason: XKOVAMemberAuthorizationTerminalReason;
  /** BFF-stored, validated review destination. Never copied from callback query parameters. */
  readonly applicationReviewUri?: string;

  constructor(
    reason: XKOVAMemberAuthorizationTerminalReason,
    message: string,
    applicationReviewUri?: string,
  ) {
    super(message);
    this.name = 'XKOVAMemberAuthorizationTerminalError';
    this.reason = reason;
    if (applicationReviewUri !== undefined) this.applicationReviewUri = applicationReviewUri;
  }
}

/**
 * The XKOVA member session has ended and cannot be continued by refresh. Raised
 * when XKOVA reports a session with no time left (for example a customer-OIDC
 * session at the end of its provider ID token, which refresh cannot extend).
 * Its `code` matches the API's terminal `member_auth_session_revoked`. Send the
 * member back to sign-in through the product identity owner; do not retry.
 */
export class XKOVAMemberSessionEndedError extends Error {
  readonly code = 'member_auth_session_revoked' as const;

  constructor(message: string) {
    super(message);
    this.name = 'XKOVAMemberSessionEndedError';
  }
}

const TERMINAL_MEMBER_SESSION_CODES: ReadonlySet<string> = new Set([
  'member_auth_session_revoked',
  'member_auth_refresh_replay_detected',
  'member_auth_account_holder_inactive',
  'member_auth_token_invalid',
  'member_auth_token_expired',
]);

/**
 * True when `error` means the member session is over and only a new sign-in
 * can continue: an `XKOVAMemberSessionEndedError`, or an `XKOVAApiError` whose
 * code is a terminal member-session code (`member_auth_session_revoked`,
 * `member_auth_refresh_replay_detected`, `member_auth_account_holder_inactive`,
 * `member_auth_token_invalid`, `member_auth_token_expired`). Use this instead
 * of matching error text. It is false for principal, network and server
 * failures, which must not end the session.
 */
export function isXKOVAMemberSessionTerminalError(error: unknown): boolean {
  return (
    error instanceof XKOVAMemberSessionEndedError ||
    (error instanceof XKOVAApiError && TERMINAL_MEMBER_SESSION_CODES.has(error.code))
  );
}

/**
 * Keep provider proofs and XKOVA sessions on the server. Your application
 * handles the provider's sign-in UI and passes the resulting proof here.
 */
export class XKOVAMemberBffClient {
  /** In-flight exact-session validations, shared by concurrent requests for one reference. */
  private readonly validations = new Map<string, Promise<XKOVAMemberContext>>();

  private readonly apiBaseUrl: string;
  private readonly clientFingerprint: string;
  private readonly fetchImpl: FetchLike;

  constructor(private readonly options: XKOVAMemberBffClientOptions) {
    if (!options.apiKey.startsWith('xkv_')) {
      throw new TypeError('XKOVA member BFF apiKey must be an XKOVA bearer credential');
    }
    if (!/^xkova_pk_(sandbox|production)_[A-Za-z0-9_-]{22,64}$/.test(options.publishableKey)) {
      throw new TypeError('XKOVA member BFF publishableKey has an invalid shape');
    }
    if (
      options.timeoutMs !== undefined &&
      (!Number.isFinite(options.timeoutMs) || options.timeoutMs <= 0)
    ) {
      throw new TypeError('XKOVA member BFF timeoutMs must be a positive number');
    }
    if (options.requestSigner !== undefined) {
      validateXKOVARequestSigner(options.requestSigner);
    }
    this.apiBaseUrl = normalizeApiBaseUrl(options.baseUrl);
    this.clientFingerprint = memberBffClientFingerprint({
      apiBaseUrl: this.apiBaseUrl,
      apiKey: options.apiKey,
      publishableKey: options.publishableKey,
    });
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async issueProofChallenge(input: {
    origin: string;
    redirectUri: string;
  }): Promise<{ nonce: string; expiresAt: string }> {
    const value = await this.postJson<'memberAuthProofChallenge'>('/member-auth/proof/challenges', {
      origin: input.origin,
      redirect_uri: input.redirectUri,
    });
    const object = requireObject(value, 'proof challenge');
    const nonce = requireString(object, 'nonce', 'proof challenge');
    const expiresAt = requireIsoDate(object, 'expires_at', 'proof challenge');
    return { nonce, expiresAt };
  }

  async exchangeProof(
    proofToken: string,
    options: { readonly attemptId: string },
  ): Promise<XKOVAMemberSessionMaterial> {
    assertProofToken(proofToken);
    const attemptId = options.attemptId;
    assertOperationAttemptId(attemptId);
    return this.readSessionMaterial(
      await this.recoverablePostJson<'memberAuthProofExchange'>('/member-auth/proof/exchange', {
        attempt_id: attemptId,
        proof_token: proofToken,
      }),
      'proof exchange',
    );
  }

  /**
   * BFF-only membership provisioning after validating the provider identity or
   * resolving it from a trusted directory. This creates no login session or
   * wallet and does not substitute for genuine provider-proof verification.
   * Save one idempotencyKey before the first attempt and retain the same subject,
   * selector and observed configuration version during response-loss recovery.
   */
  async enrollExternalMember(input: {
    readonly externalSub: string;
    readonly applicationConfigVersion: number;
    readonly idempotencyKey: string;
    /**
     * Optional sign-in email your backend verified with the identity
     * provider. It never selects or links an identity and is not stored on
     * the account holder.
     */
    readonly email?: string;
  }): Promise<XKOVAExternalMemberEnrollment> {
    if (
      typeof input.externalSub !== 'string' ||
      input.externalSub.length === 0 ||
      input.externalSub.length > 512 ||
      /\u0000/u.test(input.externalSub) ||
      !/\S/u.test(input.externalSub)
    )
      throw new TypeError(
        'externalSub must be an exact nonempty provider subject of at most 512 characters',
      );
    assertPositiveInteger(input.applicationConfigVersion, 'applicationConfigVersion');
    if (!/^[A-Za-z0-9._:-]{1,255}$/u.test(input.idempotencyKey))
      throw new TypeError(
        'idempotencyKey must be a retained opaque operation key of at most 255 characters',
      );
    if (
      input.email !== undefined &&
      (typeof input.email !== 'string' ||
        input.email.length > 254 ||
        !/^[^\s@]+@[^\s@]+$/u.test(input.email))
    )
      throw new TypeError('email must be a single email address of at most 254 characters');
    const value = await this.recoverablePostJson<'enrollExternalMember'>(
      '/member-auth/enrollments',
      {
        publishable_key: this.options.publishableKey,
        application_config_version: input.applicationConfigVersion,
        external_sub: input.externalSub,
        ...(input.email !== undefined && { email: input.email }),
      },
      undefined,
      input.idempotencyKey,
    );
    const result = requireObject(value, 'external member enrollment');
    const applicationId = requireString(result, 'application_id', 'external member enrollment');
    assertUuid(applicationId, 'enrollment application id');
    const publishableKey = requireString(result, 'publishable_key', 'external member enrollment');
    const applicationConfigVersion = requirePositiveInteger(
      result,
      'application_config_version',
      'external member enrollment',
    );
    const providerNamespace = requireString(
      result,
      'provider_namespace',
      'external member enrollment',
    );
    if (
      publishableKey !== this.options.publishableKey ||
      applicationConfigVersion !== input.applicationConfigVersion ||
      !providerNamespace.startsWith('oidc:') ||
      typeof result.created !== 'boolean'
    )
      throw new Error(
        'XKOVA external member enrollment returned a different application or configuration',
      );
    return {
      accountHolderId: requireString(result, 'account_holder_id', 'external member enrollment'),
      applicationId,
      publishableKey,
      applicationConfigVersion,
      providerNamespace,
      created: result.created,
    };
  }

  async refresh(
    refreshToken: string,
    options: { readonly attemptId: string },
  ): Promise<XKOVAMemberSessionMaterial> {
    if (refreshToken.length < 20) {
      throw new TypeError('member refresh token is malformed');
    }
    const attemptId = options.attemptId;
    assertOperationAttemptId(attemptId);
    return this.readSessionMaterial(
      await this.recoverablePostJson<'memberAuthRefresh'>('/member-auth/refresh', {
        attempt_id: attemptId,
        refresh_token: refreshToken,
      }),
      'session refresh',
    );
  }

  async getSession(sessionId: string): Promise<XKOVAMemberContext> {
    assertUuid(sessionId, 'member session id');
    const value = await this.getJson<'memberAuthSession'>('/member-auth/session', sessionId);
    const object = requireObject(value, 'session status');
    const returnedSessionId = requireString(object, 'session_id', 'session status');
    if (returnedSessionId !== sessionId) {
      throw new Error('XKOVA member session status returned a different session id');
    }
    return {
      sessionId: returnedSessionId,
      accountHolderId: requireString(object, 'account_holder_id', 'session status'),
      providerSubject: requireString(object, 'provider_subject', 'session status'),
      expiresAt: Date.parse(requireIsoDate(object, 'expires_at', 'session status')),
    };
  }

  /** Revokes only the exact XKOVA session named by `sessionId`. */
  async signOutExactSession(sessionId: string): Promise<void> {
    assertUuid(sessionId, 'member session id');
    await this.postJson<'memberAuthSignOut'>(
      '/member-auth/sign-out',
      { scope: 'session' },
      sessionId,
    );
  }

  async beginAuthorization<TApplicationData = unknown>(input: {
    readonly proofKind: XKOVAMemberProofKind;
    /**
     * `authorization_nonce` asks XKOVA to issue and later consume the nonce.
     * `server_assertion_jti` keeps callback state, nonce, and PKCE in the BFF,
     * while XKOVA consumes the verified provider assertion identifier once.
     */
    readonly proofBindingMode?: XKOVAMemberProofBindingMode;
    /** Exact browser Origin observed by the customer BFF. */
    readonly browserOrigin: string;
    readonly redirectUri: string;
    readonly transactionStore: XKOVAMemberAuthorizationTransactionStore<TApplicationData>;
  }): Promise<XKOVAMemberAuthorizationStart> {
    const redirectUri = normalizeCallbackUri(input.redirectUri);
    const browserOrigin = normalizeBrowserOrigin(input.browserOrigin);
    const proofBindingMode = input.proofBindingMode ?? 'authorization_nonce';
    const challenge =
      proofBindingMode === 'authorization_nonce'
        ? await this.issueProofChallenge({
            origin: browserOrigin,
            redirectUri,
          })
        : {
            nonce: randomBytes(32).toString('base64url'),
            expiresAt: new Date(Date.now() + PROVIDER_ASSERTION_AUTHORIZATION_TTL_MS).toISOString(),
          };
    const state = randomBytes(32).toString('base64url');
    const codeVerifier = randomBytes(32).toString('base64url');
    const expiresAt = Date.parse(challenge.expiresAt);
    await input.transactionStore.put(hashOpaque(state), {
      status: 'pending',
      completionMode: 'provider_proof',
      clientFingerprint: this.clientFingerprint,
      proofKind: input.proofKind,
      nonce: challenge.nonce,
      codeVerifier,
      redirectUri,
      exchangeAttemptId: generateXKOVAMemberOperationAttemptId(),
      sessionReference: randomBytes(32).toString('base64url'),
      expiresAt,
    });
    return {
      state,
      nonce: challenge.nonce,
      codeChallenge: createHash('sha256').update(codeVerifier).digest('base64url'),
      codeChallengeMethod: 'S256',
      expiresAt: challenge.expiresAt,
    };
  }

  /**
   * Persist the transaction before redirecting to Hosted Auth so the callback
   * can validate state and PKCE and recover the same session after a retry.
   */
  async beginHostedAuthorization<TApplicationData = unknown>(input: {
    /** Exact browser Origin observed by the customer BFF. */
    readonly browserOrigin: string;
    readonly redirectUri: string;
    readonly transactionStore: XKOVAMemberAuthorizationTransactionStore<TApplicationData>;
  }): Promise<XKOVAHostedMemberAuthorizationStart> {
    const redirectUri = normalizeCallbackUri(input.redirectUri);
    const browserOrigin = normalizeBrowserOrigin(input.browserOrigin);
    const state = randomBytes(32).toString('base64url');
    const codeVerifier = randomBytes(32).toString('base64url');
    const stateHash = hashOpaque(state);
    const provisionalExpiresAt = Date.now() + HOSTED_AUTHORIZATION_MAX_TTL_MS;
    const transaction: XKOVAMemberAuthorizationTransaction<TApplicationData> = {
      status: 'pending',
      completionMode: 'hosted_result_code',
      clientFingerprint: this.clientFingerprint,
      codeVerifier,
      redirectUri,
      exchangeAttemptId: generateXKOVAMemberOperationAttemptId(),
      sessionReference: randomBytes(32).toString('base64url'),
      expiresAt: provisionalExpiresAt,
    };
    await input.transactionStore.put(stateHash, transaction);

    try {
      const value = await this.recoverablePostJson<'beginMemberAuthHostedAuthorization'>(
        '/member-auth/hosted/authorizations',
        {
          origin: browserOrigin,
          redirect_uri: redirectUri,
          state,
          code_challenge: createHash('sha256').update(codeVerifier).digest('base64url'),
          code_challenge_method: 'S256',
        },
      );
      const object = requireObject(value, 'Hosted authorization start');
      const authorizationUrl = normalizeHostedAuthorizationUrl(
        requireString(object, 'authorization_url', 'Hosted authorization start'),
      );
      const { expiresAt, expiresAtMillis } = boundedAuthorizationExpiry(
        object,
        provisionalExpiresAt,
        'Hosted authorization start',
      );
      await input.transactionStore.replace(stateHash, {
        ...transaction,
        authorizationUrl,
        expiresAt: expiresAtMillis,
      });
      return { authorizationUrl, state, expiresAt };
    } catch (error) {
      try {
        await input.transactionStore.delete(stateHash);
      } catch (cleanupError) {
        throw new AggregateError(
          [error, cleanupError],
          'XKOVA Hosted authorization initiation and local transaction cleanup failed',
        );
      }
      throw error;
    }
  }

  /**
   * Completes the one-time Hosted Auth result-code exchange and persists the
   * provider-neutral XKOVA member session. The returned projection is safe for
   * a browser, but `session` and `reference` remain BFF-only material.
   */
  async completeHostedAuthorization<TApplicationData>(input: {
    readonly callbackUrl: string;
    /** Exact state recovered from the initiating browser's flow cookie. */
    readonly expectedState: string;
    readonly transactionStore: XKOVAMemberAuthorizationTransactionStore<TApplicationData>;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly applicationData: TApplicationData;
    readonly applicationSessionSeconds?: number;
  }): Promise<EstablishedXKOVAMemberSession<TApplicationData>> {
    const callback = new URL(input.callbackUrl);
    const state = callback.searchParams.get('state');
    if (!state) throw new Error('member Hosted authorization callback is missing state');
    hashOpaque(input.expectedState);
    if (!constantTimeStringEqual(state, input.expectedState)) {
      throw new Error(
        'member Hosted authorization callback state does not match the initiating browser',
      );
    }
    const stateHash = hashOpaque(state);
    return input.transactionStore.runExclusive(stateHash, async () => {
      const transaction = await input.transactionStore.get(stateHash);
      if (!transaction || transaction.expiresAt <= Date.now()) {
        if (transaction) await input.transactionStore.delete(stateHash);
        throw new XKOVAMemberAuthorizationTerminalError(
          'transaction_unavailable',
          'member Hosted authorization transaction is missing, expired, or replayed',
        );
      }
      assertMemberBffClientFingerprint(transaction.clientFingerprint, this.clientFingerprint);
      if (transaction.completionMode !== 'hosted_result_code') {
        throw new Error('member authorization transaction is not an XKOVA Hosted Auth flow');
      }
      if (!sameCallback(callback, new URL(transaction.redirectUri))) {
        throw new Error('member Hosted authorization callback does not match its redirect URI');
      }
      const hostedError = callback.searchParams.get('error');
      if (hostedError) {
        await input.transactionStore.delete(stateHash);
        throw new XKOVAMemberAuthorizationTerminalError(
          'provider_rejected',
          'XKOVA Hosted Auth did not complete authorization',
        );
      }
      const code = callback.searchParams.get('code');
      if (!code) {
        throw new XKOVAMemberAuthorizationTerminalError(
          'callback_missing_code',
          'member Hosted authorization callback is missing code',
        );
      }
      assertHostedAuthorizationResultCode(code);
      const providerCodeHash = hashProviderCode(code);
      if (transaction.status === 'completed') {
        if (!constantTimeStringEqual(transaction.providerCodeHash, providerCodeHash)) {
          throw new Error('member Hosted authorization callback code changed during retry');
        }
        const session = await input.sessionStore.get(transaction.sessionReference);
        if (!session) {
          throw new Error(
            'completed member Hosted authorization references missing application-session material',
          );
        }
        return {
          reference: transaction.sessionReference,
          session,
          projection: projectXKOVAMemberSession(session),
        };
      }

      let applicationExpiresAt: number;
      let applicationData: TApplicationData;
      if (transaction.stagedApplicationSession) {
        if (
          !constantTimeStringEqual(
            transaction.stagedApplicationSession.authorizationCodeHash,
            providerCodeHash,
          )
        ) {
          throw new Error('member Hosted authorization callback code changed during retry');
        }
        applicationExpiresAt = transaction.stagedApplicationSession.applicationExpiresAt;
        applicationData = transaction.stagedApplicationSession.applicationData;
      } else {
        const applicationSessionSeconds = input.applicationSessionSeconds ?? 30 * 24 * 60 * 60;
        assertPositiveInteger(applicationSessionSeconds, 'applicationSessionSeconds');
        applicationExpiresAt = Date.now() + applicationSessionSeconds * 1000;
        applicationData = input.applicationData;
        await input.transactionStore.replace(stateHash, {
          ...transaction,
          stagedApplicationSession: {
            authorizationCodeHash: providerCodeHash,
            applicationExpiresAt,
            applicationData,
          },
        });
      }
      const material = this.readSessionMaterial(
        await this.recoverablePostJson<'completeMemberAuthHostedAuthorization'>(
          '/member-auth/hosted/authorizations/exchange',
          {
            attempt_id: transaction.exchangeAttemptId,
            code,
            code_verifier: transaction.codeVerifier,
            redirect_uri: transaction.redirectUri,
          },
        ),
        'Hosted authorization exchange',
      );
      const established = await this.persistSessionMaterial({
        material,
        reference: transaction.sessionReference,
        sessionStore: input.sessionStore,
        applicationData,
        applicationExpiresAt,
      });
      await input.transactionStore.replace(stateHash, {
        status: 'completed',
        completionMode: 'hosted_result_code',
        clientFingerprint: this.clientFingerprint,
        redirectUri: transaction.redirectUri,
        providerCodeHash,
        sessionReference: established.reference,
        expiresAt: Date.now() + COMPLETED_AUTHORIZATION_RECOVERY_MS,
      });
      return established;
    });
  }

  /**
   * Launches the narrow, Hosted-only XKOVA Account Center from an existing
   * customer application session. The browser receives only a one-time
   * handoff URL and state. The member session, PKCE verifier, and exchange
   * attempt remain in the customer BFF stores.
   */
  async beginAccountCenterHandoff<TApplicationData>(input: {
    readonly intent: XKOVAAccountCenterStartIntent;
    readonly browserOrigin: string;
    readonly returnUri: string;
    /** Exact-origin application screen to restore, persisted only by the BFF. */
    readonly applicationReturnUri?: string;
    readonly sessionReference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly transactionStore: XKOVAMemberAuthorizationTransactionStore<TApplicationData>;
  }): Promise<XKOVAAccountCenterHandoffStart> {
    const browserOrigin = normalizeBrowserOrigin(input.browserOrigin);
    const returnUri = normalizeCallbackUri(input.returnUri);
    assertAccountCenterStartIntent(input.intent);
    const applicationReturnUri =
      input.applicationReturnUri === undefined
        ? undefined
        : normalizeApplicationReturnUri(input.applicationReturnUri, browserOrigin);
    assertOpaqueReference(input.sessionReference);

    return input.sessionStore.runExclusive(input.sessionReference, async () => {
      const memberSession = await input.sessionStore.get(input.sessionReference);
      if (!memberSession || memberSession.applicationExpiresAt <= Date.now()) {
        throw new XKOVAMemberAuthorizationTerminalError(
          'transaction_unavailable',
          'member application session is unavailable for Account Center',
        );
      }
      const state = randomBytes(32).toString('base64url');
      const codeVerifier = randomBytes(32).toString('base64url');
      const stateHash = hashOpaque(state);
      const provisionalExpiresAt = Date.now() + HOSTED_AUTHORIZATION_MAX_TTL_MS;
      const transaction: XKOVAMemberAuthorizationTransaction<TApplicationData> = {
        status: 'pending',
        completionMode: 'account_center_result_code',
        clientFingerprint: this.clientFingerprint,
        codeVerifier,
        redirectUri: returnUri,
        exchangeAttemptId: randomUUID(),
        sessionReference: input.sessionReference,
        intent: input.intent,
        ...(applicationReturnUri !== undefined && {
          applicationReturnUri,
          applicationReviewUri: applicationReturnUri,
        }),
        expiresAt: provisionalExpiresAt,
      };
      await input.transactionStore.put(stateHash, transaction);
      try {
        const value = await this.recoverablePostJson<'beginAccountCenterHandoff'>(
          '/account-center/handoffs',
          {
            intent: input.intent,
            origin: browserOrigin,
            return_uri: returnUri,
            state,
            code_challenge: createHash('sha256').update(codeVerifier).digest('base64url'),
            code_challenge_method: 'S256',
          },
          memberSession.sessionId,
        );
        const object = requireObject(value, 'Account Center handoff start');
        const handoffUrl = normalizeHostedAuthorizationUrl(
          requireString(object, 'handoff_url', 'Account Center handoff start'),
        );
        const { expiresAt, expiresAtMillis } = boundedAuthorizationExpiry(
          object,
          provisionalExpiresAt,
          'Account Center handoff start',
        );
        await input.transactionStore.replace(stateHash, {
          ...transaction,
          expiresAt: expiresAtMillis,
        });
        return { handoffUrl, state, expiresAt };
      } catch (error) {
        try {
          await input.transactionStore.delete(stateHash);
        } catch (cleanupError) {
          throw new AggregateError(
            [error, cleanupError],
            'XKOVA Account Center handoff and local transaction cleanup failed',
          );
        }
        throw error;
      }
    });
  }

  /**
   * Completes a one-time Account Center return. The same existing application
   * session must still exist and XKOVA binds the result to its exact member
   * session, application, tenant, workspace, account holder, state, PKCE, and
   * durable exchange attempt.
   */
  async completeAccountCenterHandoff<TApplicationData>(input: {
    readonly callbackUrl: string;
    readonly expectedState: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly transactionStore: XKOVAMemberAuthorizationTransactionStore<TApplicationData>;
  }): Promise<XKOVAAccountCenterHandoffCompletion> {
    const callback = new URL(input.callbackUrl);
    const state = callback.searchParams.get('state');
    if (!state) throw new Error('Account Center callback is missing state');
    hashOpaque(input.expectedState);
    if (!constantTimeStringEqual(state, input.expectedState)) {
      throw new Error('Account Center callback state does not match the initiating browser');
    }
    const stateHash = hashOpaque(state);
    return input.transactionStore.runExclusive(stateHash, async () => {
      const transaction = await input.transactionStore.get(stateHash);
      if (!transaction) {
        throw new XKOVAMemberAuthorizationTerminalError(
          'transaction_unavailable',
          'Account Center transaction is missing, expired, or replayed',
        );
      }
      assertMemberBffClientFingerprint(transaction.clientFingerprint, this.clientFingerprint);
      if (transaction.completionMode !== 'account_center_result_code') {
        throw new Error('member authorization transaction is not an Account Center flow');
      }
      if (!sameCallback(callback, new URL(transaction.redirectUri))) {
        throw new Error('Account Center callback does not match its return URI');
      }
      if (transaction.expiresAt <= Date.now()) {
        await input.transactionStore.delete(stateHash);
        throw new XKOVAMemberAuthorizationTerminalError(
          'transaction_unavailable',
          'Account Center transaction expired',
          transaction.applicationReviewUri,
        );
      }
      const callbackError = callback.searchParams.get('error');
      if (callbackError) {
        await input.transactionStore.delete(stateHash);
        throw new XKOVAMemberAuthorizationTerminalError(
          callbackError === 'access_denied' ? 'authorization_cancelled' : 'provider_rejected',
          'XKOVA Account Center did not complete',
          transaction.applicationReviewUri,
        );
      }
      const code = callback.searchParams.get('code');
      if (!code) {
        await input.transactionStore.delete(stateHash);
        throw new XKOVAMemberAuthorizationTerminalError(
          'callback_missing_code',
          'Account Center callback is missing code',
          transaction.applicationReviewUri,
        );
      }
      assertHostedAuthorizationResultCode(code);
      const providerCodeHash = hashProviderCode(code);
      if (transaction.status === 'completed') {
        if (!constantTimeStringEqual(transaction.providerCodeHash, providerCodeHash)) {
          throw new Error('Account Center callback code changed during retry');
        }
        return {
          status: 'completed',
          intent: transaction.intent,
          ...(transaction.applicationReturnUri !== undefined && {
            applicationReturnUri: transaction.applicationReturnUri,
          }),
          ...(transaction.signingExchangeCode !== undefined && {
            signingExchangeCode: transaction.signingExchangeCode,
          }),
          ...(transaction.signingUrl !== undefined && { signingUrl: transaction.signingUrl }),
        };
      }
      const memberSession = await input.sessionStore.get(transaction.sessionReference);
      if (!memberSession || memberSession.applicationExpiresAt <= Date.now()) {
        throw new XKOVAMemberAuthorizationTerminalError(
          'transaction_unavailable',
          'member application session is unavailable for Account Center completion',
          transaction.applicationReviewUri,
        );
      }
      const value = await this.recoverablePostJson<'completeAccountCenterHandoff'>(
        '/account-center/handoffs/exchange',
        {
          attempt_id: transaction.exchangeAttemptId,
          code,
          code_verifier: transaction.codeVerifier,
          return_uri: transaction.redirectUri,
        },
        memberSession.sessionId,
      );
      const object = requireObject(value, 'Account Center handoff completion');
      if (object['status'] !== 'completed' || object['intent'] !== transaction.intent) {
        throw new Error('XKOVA Account Center returned a mismatched completion projection');
      }
      const signingExchangeCode =
        transaction.intent === 'action'
          ? requireString(object, 'signing_exchange_code', 'Account Center action completion')
          : undefined;
      const signingUrl =
        transaction.intent === 'action'
          ? normalizeHostedAuthorizationUrl(
              requireString(object, 'signing_url', 'Account Center action completion'),
            )
          : undefined;
      await input.transactionStore.replace(stateHash, {
        status: 'completed',
        completionMode: 'account_center_result_code',
        clientFingerprint: this.clientFingerprint,
        redirectUri: transaction.redirectUri,
        providerCodeHash,
        sessionReference: transaction.sessionReference,
        intent: transaction.intent,
        ...(signingExchangeCode !== undefined && { signingExchangeCode }),
        ...(signingUrl !== undefined && { signingUrl }),
        ...(transaction.applicationReturnUri !== undefined && {
          applicationReturnUri: transaction.applicationReturnUri,
        }),
        ...(transaction.applicationReviewUri !== undefined && {
          applicationReviewUri: transaction.applicationReviewUri,
        }),
        ...(transaction.actionResource !== undefined && {
          actionResource: transaction.actionResource,
        }),
        expiresAt: Date.now() + COMPLETED_AUTHORIZATION_RECOVERY_MS,
      });
      return {
        status: 'completed',
        intent: transaction.intent,
        ...(transaction.applicationReturnUri !== undefined && {
          applicationReturnUri: transaction.applicationReturnUri,
        }),
        ...(signingExchangeCode !== undefined && { signingExchangeCode }),
        ...(signingUrl !== undefined && { signingUrl }),
      };
    });
  }

  /**
   * Binds fresh authorization to one existing resource. Hosted applications
   * use Account Center passkeys. OIDC applications receive the assurance
   * requirements their BFF must request from the registered provider.
   *
   * With `presentation: 'embedded'` the result may instead be the XKOVA
   * member panel start (`presentation: 'embedded'`, a `drawer` target for
   * `@xkova/browser/drawer`). Without it the result type is unchanged.
   */
  beginMemberAction<TApplicationData>(
    input: XKOVABeginMemberActionInput<TApplicationData> & { readonly presentation: 'in_page' },
  ): Promise<XKOVAMemberActionInPageStart>;
  beginMemberAction<TApplicationData>(
    input: XKOVABeginMemberActionInput<TApplicationData> & { readonly presentation: 'embedded' },
  ): Promise<XKOVAMemberActionAuthorizationStart | XKOVAMemberActionEmbeddedStart>;
  beginMemberAction<TApplicationData>(
    input: XKOVABeginMemberActionInput<TApplicationData> & { readonly presentation?: 'redirect' },
  ): Promise<XKOVAMemberActionAuthorizationStart>;
  beginMemberAction<TApplicationData>(
    input: XKOVABeginMemberActionInput<TApplicationData> & {
      readonly presentation?: 'redirect' | 'embedded';
    },
  ): Promise<XKOVAMemberActionAuthorizationStart | XKOVAMemberActionEmbeddedStart>;
  beginMemberAction<TApplicationData>(
    input: XKOVABeginMemberActionInput<TApplicationData>,
  ): Promise<XKOVAMemberActionStart>;
  async beginMemberAction<TApplicationData>(
    input: XKOVABeginMemberActionInput<TApplicationData>,
  ): Promise<XKOVAMemberActionStart> {
    assertMemberAction(input.resourceType, input.action);
    if (
      input.presentation !== undefined &&
      input.presentation !== 'redirect' &&
      input.presentation !== 'embedded' &&
      input.presentation !== 'in_page'
    ) {
      throw new TypeError("member action presentation must be 'redirect', 'embedded' or 'in_page'");
    }
    if (input.resourceId.length === 0 || input.resourceId.length > 80) {
      throw new TypeError('member action resourceId must contain from 1 through 80 characters');
    }
    const browserOrigin =
      input.presentation === 'in_page'
        ? normalizeInPageBrowserOrigin(input.browserOrigin)
        : normalizeBrowserOrigin(input.browserOrigin);
    const returnUri = normalizeCallbackUri(input.returnUri);
    const applicationReturnUri =
      input.applicationReturnUri === undefined
        ? undefined
        : normalizeApplicationReturnUri(input.applicationReturnUri, browserOrigin);
    const applicationReviewUri =
      input.applicationReviewUri === undefined
        ? undefined
        : normalizeApplicationReturnUri(input.applicationReviewUri, browserOrigin);
    assertOpaqueReference(input.sessionReference);

    return input.sessionStore.runExclusive(input.sessionReference, async () => {
      const memberSession = await input.sessionStore.get(input.sessionReference);
      if (!memberSession || memberSession.applicationExpiresAt <= Date.now()) {
        throw new XKOVAMemberAuthorizationTerminalError(
          'transaction_unavailable',
          'member application session is unavailable for action authorization',
        );
      }
      const state = randomBytes(32).toString('base64url');
      const codeVerifier = randomBytes(32).toString('base64url');
      const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');
      const stateHash = hashOpaque(state);
      const provisionalExpiresAt = Date.now() + HOSTED_AUTHORIZATION_MAX_TTL_MS;
      const transaction: XKOVAMemberAuthorizationTransaction<TApplicationData> = {
        status: 'pending',
        completionMode: 'account_center_result_code',
        clientFingerprint: this.clientFingerprint,
        codeVerifier,
        redirectUri: returnUri,
        exchangeAttemptId: randomUUID(),
        sessionReference: input.sessionReference,
        intent: 'action',
        ...(applicationReturnUri !== undefined && { applicationReturnUri }),
        ...(applicationReviewUri !== undefined && { applicationReviewUri }),
        actionResource: { type: input.resourceType, id: input.resourceId, action: input.action },
        expiresAt: provisionalExpiresAt,
      };
      await input.transactionStore.put(stateHash, transaction);
      try {
        const value = await this.recoverablePostJson<'beginMemberAction'>(
          '/member-actions',
          {
            resource_type: input.resourceType,
            resource_id: input.resourceId,
            action: input.action,
            origin: browserOrigin,
            return_uri: returnUri,
            state,
            code_challenge: codeChallenge,
            code_challenge_method: 'S256',
            ...(input.presentation !== undefined && { presentation: input.presentation }),
            ...(input.includeStepPlan === true && { include: ['step_plan'] }),
          },
          memberSession.sessionId,
        );
        const object = requireObject(value, 'member action authorization start');
        if (input.presentation === 'in_page' || object['presentation'] === 'in_page') {
          if (input.presentation !== 'in_page') {
            throw new Error('XKOVA member action returned an in-page start that was not requested');
          }
          // No callback arrives for an in-page action: the BFF confirms it
          // through the in-page methods. The PKCE verifier is kept on the
          // result only for the institution step-up, which needs it.
          const inPage = parseInPageStart(object, {
            state,
            codeChallenge,
            codeVerifier,
            includeStepPlan: input.includeStepPlan === true,
          });
          await input.transactionStore.delete(stateHash);
          return inPage;
        }
        const method = requireString(
          object,
          'authorization_method',
          'member action authorization start',
        );
        const { expiresAt, expiresAtMillis } = boundedAuthorizationExpiry(
          object,
          provisionalExpiresAt,
          'member action authorization start',
        );
        const stepPlan =
          input.includeStepPlan === true ? optionalStepPlan(object['step_plan']) : undefined;
        const presentation = memberActionPresentation(object, input.presentation);
        if (
          presentation.kind === 'embedded' &&
          (method === 'hosted_passkey' || method === 'xkova_webauthn')
        ) {
          const drawer = embeddedDrawerTarget(object, input.resourceType, input.resourceId, expiresAt);
          // No callback arrives for an embedded action: the XKOVA panel
          // completes it. The stored callback transaction is removed now.
          await input.transactionStore.delete(stateHash);
          return {
            authorizationMethod: method,
            presentation: 'embedded',
            drawer,
            expiresAt,
            ...(stepPlan !== undefined && { stepPlan }),
          };
        }
        if (presentation.kind === 'embedded') {
          throw new Error('XKOVA member action returned an embedded start for an unsupported method');
        }
        const redirectFields = {
          ...(presentation.kind === 'redirect' && { presentation: 'redirect' as const }),
          ...(presentation.kind === 'redirect' &&
            presentation.reason !== undefined && { presentationReason: presentation.reason }),
          ...(stepPlan !== undefined && { stepPlan }),
        };
        if (method === 'hosted_passkey' || method === 'xkova_webauthn') {
          const authorizationUrl = normalizeHostedAuthorizationUrl(
            requireString(object, 'authorization_url', 'member action authorization start'),
          );
          await input.transactionStore.replace(stateHash, {
            ...transaction,
            actionAuthorization: { method },
            expiresAt: expiresAtMillis,
          });
          return {
            authorizationMethod: method,
            authorizationUrl,
            state,
            expiresAt,
            ...redirectFields,
          };
        }
        if (method !== 'external_oidc') {
          throw new Error('XKOVA member action returned an unsupported authorization method');
        }
        const actionToken = requireString(
          object,
          'action_token',
          'member action authorization start',
        );
        const nonce = requireString(object, 'nonce', 'member action authorization start');
        const issuer = requireString(object, 'issuer', 'member action authorization start');
        const audience = requireString(object, 'audience', 'member action authorization start');
        const maxAuthAgeSeconds = requirePositiveInteger(
          object,
          'max_auth_age_seconds',
          'member action authorization start',
        );
        const requiredAcrValues = requireStringArray(
          object,
          'required_acr_values',
          'member action authorization start',
        );
        const requiredAmrValues = requireStringArray(
          object,
          'required_amr_values',
          'member action authorization start',
        );
        await input.transactionStore.replace(stateHash, {
          ...transaction,
          actionAuthorization: { method: 'external_oidc', actionToken, nonce },
          expiresAt: expiresAtMillis,
        });
        return {
          authorizationMethod: 'external_oidc',
          actionToken,
          state,
          nonce,
          codeChallenge,
          codeChallengeMethod: 'S256',
          issuer,
          audience,
          maxAuthAgeSeconds,
          requiredAcrValues,
          requiredAmrValues,
          expiresAt,
          ...redirectFields,
        };
      } catch (error) {
        try {
          await input.transactionStore.delete(stateHash);
        } catch (cleanupError) {
          throw new AggregateError(
            [error, cleanupError],
            'XKOVA member action initiation and local transaction cleanup failed',
          );
        }
        throw error;
      }
    });
  }

  /** Completes the exact Hosted-passkey or FI-OIDC action ceremony. */
  async completeMemberAction<TApplicationData>(input: {
    readonly callbackUrl: string;
    readonly expectedState: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly transactionStore: XKOVAMemberAuthorizationTransactionStore<TApplicationData>;
    readonly exchangeProviderCode?: (
      input: XKOVAMemberProviderCodeExchangeInput,
    ) => XKOVAMemberProviderCodeExchangeResult | Promise<XKOVAMemberProviderCodeExchangeResult>;
  }): Promise<XKOVAMemberActionCompletion> {
    const callback = new URL(input.callbackUrl);
    const state = callback.searchParams.get('state');
    if (!state) throw new Error('member action callback is missing state');
    hashOpaque(input.expectedState);
    if (!constantTimeStringEqual(state, input.expectedState)) {
      throw new Error('member action callback state does not match the initiating browser');
    }
    const stateHash = hashOpaque(state);
    const initial = await input.transactionStore.get(stateHash);
    if (
      initial?.completionMode === 'account_center_result_code' &&
      initial.status === 'pending' &&
      initial.intent === 'action' &&
      ['hosted_passkey', 'xkova_webauthn'].includes(initial.actionAuthorization?.method ?? '')
    ) {
      const completion = await this.completeAccountCenterHandoff(input);
      if (!completion.signingExchangeCode || !completion.signingUrl) {
        throw new Error('XKOVA Hosted action completion omitted its signing projection');
      }
      return {
        signingExchangeCode: completion.signingExchangeCode,
        signingUrl: completion.signingUrl,
        ...(initial.applicationReturnUri !== undefined && {
          applicationReturnUri: initial.applicationReturnUri,
        }),
      };
    }

    return input.transactionStore.runExclusive(stateHash, async () => {
      const transaction = await input.transactionStore.get(stateHash);
      if (!transaction) {
        throw new XKOVAMemberAuthorizationTerminalError(
          'transaction_unavailable',
          'member action transaction is missing, expired, or replayed',
        );
      }
      assertMemberBffClientFingerprint(transaction.clientFingerprint, this.clientFingerprint);
      if (
        transaction.completionMode !== 'account_center_result_code' ||
        transaction.intent !== 'action'
      ) {
        throw new Error('member authorization transaction is not an action flow');
      }
      if (!sameCallback(callback, new URL(transaction.redirectUri))) {
        throw new Error('member action callback does not match its return URI');
      }
      if (transaction.expiresAt <= Date.now()) {
        await input.transactionStore.delete(stateHash);
        throw new XKOVAMemberAuthorizationTerminalError(
          'transaction_unavailable',
          'member action transaction expired',
          transaction.applicationReviewUri,
        );
      }
      const callbackError = callback.searchParams.get('error');
      if (callbackError) {
        await input.transactionStore.delete(stateHash);
        throw new XKOVAMemberAuthorizationTerminalError(
          callbackError === 'access_denied' ? 'authorization_cancelled' : 'provider_rejected',
          'member action provider did not complete authorization',
          transaction.applicationReviewUri,
        );
      }
      const code = callback.searchParams.get('code');
      if (!code) {
        await input.transactionStore.delete(stateHash);
        throw new XKOVAMemberAuthorizationTerminalError(
          'callback_missing_code',
          'member action callback is missing code',
          transaction.applicationReviewUri,
        );
      }
      const providerCodeHash = hashProviderCode(code);
      if (transaction.status === 'completed') {
        if (!constantTimeStringEqual(transaction.providerCodeHash, providerCodeHash)) {
          throw new Error('member action callback code changed during retry');
        }
        if (!transaction.signingExchangeCode || !transaction.signingUrl) {
          throw new Error('completed member action is missing its signing projection');
        }
        return {
          signingExchangeCode: transaction.signingExchangeCode,
          signingUrl: transaction.signingUrl,
          ...(transaction.applicationReturnUri !== undefined && {
            applicationReturnUri: transaction.applicationReturnUri,
          }),
        };
      }
      if (transaction.actionAuthorization?.method !== 'external_oidc') {
        throw new Error('member action transaction does not contain external OIDC authority');
      }
      const memberSession = await input.sessionStore.get(transaction.sessionReference);
      if (!memberSession || memberSession.applicationExpiresAt <= Date.now()) {
        throw new XKOVAMemberAuthorizationTerminalError(
          'transaction_unavailable',
          'member application session is unavailable for action completion',
          transaction.applicationReviewUri,
        );
      }
      let proofToken: string;
      const staged = transaction.actionAuthorization.stagedProviderExchange;
      if (staged) {
        if (!constantTimeStringEqual(staged.providerCodeHash, providerCodeHash)) {
          throw new Error('member action callback code changed during retry');
        }
        proofToken = staged.proofToken;
      } else {
        if (!input.exchangeProviderCode) {
          throw new TypeError('external member action completion requires exchangeProviderCode');
        }
        const provider = await input.exchangeProviderCode({
          code,
          codeVerifier: transaction.codeVerifier,
          nonce: transaction.actionAuthorization.nonce,
          redirectUri: transaction.redirectUri,
          proofKind: 'oidc',
        });
        proofToken = provider.proofToken;
        assertProofToken(proofToken);
        assertExactProofNonce(
          provider.nonceToken ?? proofToken,
          transaction.actionAuthorization.nonce,
        );
        await input.transactionStore.replace(stateHash, {
          ...transaction,
          actionAuthorization: {
            ...transaction.actionAuthorization,
            stagedProviderExchange: { providerCodeHash, proofToken },
          },
        });
      }
      const value = await this.recoverablePostJson<'completeExternalMemberAction'>(
        '/member-actions/external/complete',
        {
          action_token: transaction.actionAuthorization.actionToken,
          provider_proof: proofToken,
        },
        memberSession.sessionId,
      );
      const object = requireObject(value, 'member action completion');
      const signingExchangeCode = requireString(
        object,
        'signing_exchange_code',
        'member action completion',
      );
      const signingUrl = normalizeHostedAuthorizationUrl(
        requireString(object, 'signing_url', 'member action completion'),
      );
      const expiresAt = requireIsoDate(object, 'expires_at', 'member action completion');
      await input.transactionStore.replace(stateHash, {
        status: 'completed',
        completionMode: 'account_center_result_code',
        clientFingerprint: this.clientFingerprint,
        redirectUri: transaction.redirectUri,
        providerCodeHash,
        sessionReference: transaction.sessionReference,
        intent: 'action',
        signingExchangeCode,
        signingUrl,
        ...(transaction.applicationReturnUri !== undefined && {
          applicationReturnUri: transaction.applicationReturnUri,
        }),
        ...(transaction.applicationReviewUri !== undefined && {
          applicationReviewUri: transaction.applicationReviewUri,
        }),
        ...(transaction.actionResource !== undefined && {
          actionResource: transaction.actionResource,
        }),
        expiresAt: Date.now() + COMPLETED_AUTHORIZATION_RECOVERY_MS,
      });
      return {
        signingExchangeCode,
        signingUrl,
        ...(transaction.applicationReturnUri !== undefined && {
          applicationReturnUri: transaction.applicationReturnUri,
        }),
        expiresAt,
      };
    });
  }

  // -------------------------------------------------------------------------
  // In-page member experiences (developer and bank)
  // -------------------------------------------------------------------------

  /**
   * Reads the member application's experience, site address and tenant
   * branding with the BFF's API key. No member session is needed. Pass
   * `branding` to the XKOVA confirmation box unchanged.
   */
  async getExperience(): Promise<XKOVAMemberExperience> {
    return parseMemberExperience(
      await this.getJson<'getMemberExperienceApplication'>('/member-experience/application'),
    );
  }

  /**
   * The passkey request for an in-page action, bound to the hidden signing
   * frame's key. The page inserts the start's `signingFrame` with
   * `@xkova/browser/in-page`, which reports the frame key's thumbprint; pass
   * it here unchanged (it is not a secret). XKOVA records it once for the
   * action and refuses a different one later. Call it after enrolment when
   * the start said `passkeyStatus: 'enrolment_required'`. Keep
   * `ceremonyToken` server-side and send the browser
   * `projectXKOVAInPageConfirmation(result)` only.
   */
  async getInPageConfirmationOptions<TApplicationData>(input: {
    readonly sessionReference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly actionId: string;
    readonly frameKeyThumbprint: string;
  }): Promise<XKOVAInPagePasskeyConfirmation> {
    assertActionId(input.actionId);
    assertFrameKeyThumbprint(input.frameKeyThumbprint);
    const sessionId = await this.activeMemberSessionId(input, 'in-page confirmation options');
    const value = await this.recoverablePostJson<'getMemberActionInPageConfirmationOptions'>(
      `/member-actions/${encodeURIComponent(input.actionId)}/in-page/confirmation-options`,
      { frame_key_thumbprint: input.frameKeyThumbprint },
      sessionId,
    );
    return parseReadyConfirmation(value, 'in-page confirmation options');
  }

  /**
   * The ID token nonce for an in-page action confirmed with the
   * institution's own step, bound to the frozen review and to the hidden
   * signing frame's key (see `getInPageConfirmationOptions` for the
   * thumbprint). Request a fresh ID token with exactly this nonce, then call
   * `completeInPageStepUp`.
   */
  async getInPageStepUpNonce<TApplicationData>(input: {
    readonly sessionReference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly actionId: string;
    readonly frameKeyThumbprint: string;
  }): Promise<XKOVAInPageStepUpNonce> {
    assertActionId(input.actionId);
    assertFrameKeyThumbprint(input.frameKeyThumbprint);
    const sessionId = await this.activeMemberSessionId(input, 'in-page step-up nonce');
    const value = await this.recoverablePostJson<'getMemberActionInPageConfirmationOptions'>(
      `/member-actions/${encodeURIComponent(input.actionId)}/in-page/confirmation-options`,
      { frame_key_thumbprint: input.frameKeyThumbprint },
      sessionId,
    );
    return parseStepUpNonce(value);
  }

  /**
   * Submits the member's passkey assertion for an in-page action. XKOVA
   * verifies it against the frozen review and returns the hidden signing
   * frame target. No signing exchange code reaches the BFF or the page.
   * One attempt only: the ceremony is single-use, so a lost response is
   * recovered by beginning the action again, never by resubmitting.
   */
  async confirmInPageAction<TApplicationData>(input: {
    readonly sessionReference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly actionId: string;
    readonly ceremonyToken: string;
    readonly credential: XKOVAAuthenticationResponseJSON;
  }): Promise<XKOVAInPageSigningTarget> {
    assertActionId(input.actionId);
    assertCeremonyToken(input.ceremonyToken);
    const credential = sanitizeAuthenticationCredential(input.credential);
    const sessionId = await this.activeMemberSessionId(input, 'in-page confirmation');
    return parseSigningTarget(
      await this.postJson<'confirmMemberActionInPage'>(
        `/member-actions/${encodeURIComponent(input.actionId)}/in-page/confirm`,
        { ceremony_token: input.ceremonyToken, credential },
        sessionId,
      ),
    );
  }

  /**
   * Submits the institution's fresh ID token for an in-page action whose
   * method is `institution_step_up`. The token must carry the exact nonce
   * from `getInPageStepUpNonce`, which binds the review and the signing
   * frame's key. `codeVerifier` is required: pass the begin result's
   * `confirmation.codeVerifier` (XKOVA refuses a missing or mismatched one).
   */
  async completeInPageStepUp<TApplicationData>(input: {
    readonly sessionReference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly actionId: string;
    readonly idToken: string;
    readonly state: string;
    readonly codeVerifier: string;
  }): Promise<XKOVAInPageSigningTarget> {
    assertActionId(input.actionId);
    assertInstitutionIdToken(input.idToken);
    assertPkceValue(input.state, 'step-up state');
    assertPkceValue(input.codeVerifier, 'step-up codeVerifier');
    const sessionId = await this.activeMemberSessionId(input, 'in-page step-up');
    return parseSigningTarget(
      await this.postJson<'confirmMemberActionInPage'>(
        `/member-actions/${encodeURIComponent(input.actionId)}/in-page/confirm`,
        {
          id_token: input.idToken,
          state: input.state,
          code_verifier: input.codeVerifier,
        },
        sessionId,
      ),
    );
  }

  /** Ends an in-page action before it is confirmed. Nothing is sent. */
  async cancelInPageAction<TApplicationData>(input: {
    readonly sessionReference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly actionId: string;
  }): Promise<void> {
    assertActionId(input.actionId);
    const sessionId = await this.activeMemberSessionId(input, 'in-page cancel');
    await this.recoverablePostJson<'cancelMemberActionInPage'>(
      `/member-actions/${encodeURIComponent(input.actionId)}/in-page/cancel`,
      undefined,
      sessionId,
    );
  }

  /**
   * Passkey creation options on the registered site address, for the signed-in
   * member. `first_action` creates the member's passkey at their first action;
   * `recovery_session` replaces it after the member signed in again through
   * your own sign-in. XKOVA requires a recent sign-in for either and refuses
   * with `member_passkey_enrolment_reauth_required` otherwise. Keep
   * `ceremonyToken` server-side; send the browser
   * `projectXKOVAPasskeyEnrolmentStart(result)`.
   */
  async beginPasskeyEnrolment<TApplicationData>(input: {
    readonly sessionReference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly purpose: XKOVAPasskeyEnrolmentPurpose;
    readonly browserOrigin: string;
  }): Promise<XKOVAPasskeyEnrolmentStart> {
    assertEnrolmentPurpose(input.purpose);
    const browserOrigin = normalizeInPageBrowserOrigin(input.browserOrigin);
    const sessionId = await this.activeMemberSessionId(input, 'passkey enrolment options');
    return parseEnrolmentStart(
      await this.recoverablePostJson<'beginMemberPasskeyEnrolment'>(
        '/member-experience/passkeys/enrolment-options',
        { purpose: input.purpose, browser_origin: browserOrigin },
        sessionId,
      ),
    );
  }

  /**
   * Submits the new passkey. When the member already had one, XKOVA revokes
   * it in the same step (`replacedPrevious: true`) and emails the member a
   * notice. One attempt only: the ceremony is single-use.
   */
  async completePasskeyEnrolment<TApplicationData>(input: {
    readonly sessionReference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly ceremonyToken: string;
    readonly credential: XKOVARegistrationResponseJSON;
    readonly displayName?: string;
  }): Promise<XKOVAPasskeyEnrolmentResult> {
    assertCeremonyToken(input.ceremonyToken);
    if (input.displayName !== undefined) assertPasskeyDisplayName(input.displayName);
    const credential = sanitizeRegistrationCredential(input.credential);
    const sessionId = await this.activeMemberSessionId(input, 'passkey enrolment');
    return parseEnrolmentResult(
      await this.postJson<'completeMemberPasskeyEnrolment'>(
        '/member-experience/passkeys/enrolment-verify',
        {
          ceremony_token: input.ceremonyToken,
          credential,
          ...(input.displayName !== undefined && { display_name: input.displayName }),
        },
        sessionId,
      ),
    );
  }

  /** The signed-in member's passkey on this application (zero or one). */
  async listMemberPasskeys<TApplicationData>(input: {
    readonly sessionReference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
  }): Promise<readonly XKOVAMemberPasskey[]> {
    const sessionId = await this.activeMemberSessionId(input, 'passkey list');
    return parsePasskeyList(
      await this.getJson<'listMemberExperiencePasskeys'>('/member-experience/passkeys', sessionId),
    );
  }

  /**
   * Path 2: sends the member a sign-in code by email (XKOVA hosted sign-in
   * inside your page). Pass the previous `flowToken` to resend on the same
   * flow. Keep `flowToken` server-side, keyed to the browser's flow cookie,
   * and send the browser `projectXKOVAInPageSignInCodeSent(result)`. One
   * attempt only, so a transport failure never sends a second email.
   */
  async startInPageSignIn(input: {
    readonly email: string;
    readonly browserOrigin: string;
    readonly flowToken?: string;
  }): Promise<XKOVAInPageSignInCodeSent> {
    const email = normalizeSignInEmail(input.email);
    const browserOrigin = normalizeInPageBrowserOrigin(input.browserOrigin);
    if (input.flowToken !== undefined) assertFlowToken(input.flowToken);
    return parseSignInCodeSent(
      await this.postJson<'startMemberInPageSignIn'>('/member-experience/sign-in/email-code', {
        email,
        browser_origin: browserOrigin,
        ...(input.flowToken !== undefined && { flow_token: input.flowToken }),
      }),
    );
  }

  /**
   * Path 2: verifies the emailed code. Every verified code leads to passkey
   * setup; `isRecovery` says the new passkey replaces the member's existing
   * one. Keep `setup.ceremonyToken` server-side and send the browser
   * `projectXKOVAInPageSignInSetup(result)`.
   */
  async verifyInPageSignInCode(input: {
    readonly flowToken: string;
    readonly code: string;
  }): Promise<XKOVAInPageSignInSetupRequired> {
    assertFlowToken(input.flowToken);
    assertSignInCode(input.code);
    return parseSignInSetupRequired(
      await this.postJson<'verifyMemberInPageSignInCode'>(
        '/member-experience/sign-in/email-code/verify',
        { flow_token: input.flowToken, code: input.code },
      ),
    );
  }

  /**
   * Path 2: submits the new passkey and establishes the member session in
   * your session store under a new reference. Set your Strict session cookie
   * to `result.reference` and clear the flow cookie. The returned session and
   * reference stay server-side; `projection` is safe for the browser.
   */
  async completeInPagePasskeySetup<TApplicationData>(input: {
    readonly flowToken: string;
    readonly ceremonyToken: string;
    readonly credential: XKOVARegistrationResponseJSON;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly applicationData: TApplicationData;
    readonly applicationSessionSeconds?: number;
  }): Promise<XKOVAInPageSignInSession<TApplicationData>> {
    assertFlowToken(input.flowToken);
    assertCeremonyToken(input.ceremonyToken);
    const credential = sanitizeRegistrationCredential(input.credential);
    const applicationExpiresAt = applicationSessionExpiry(input.applicationSessionSeconds);
    const result = parseSignInResult(
      await this.postJson<'completeMemberInPagePasskeySetup'>(
        '/member-experience/sign-in/passkey-setup/verify',
        { flow_token: input.flowToken, ceremony_token: input.ceremonyToken, credential },
      ),
    );
    return this.persistInPageSignIn(result, input, applicationExpiresAt, 'in-page passkey setup');
  }

  /**
   * Path 2: passkey sign-in options for a returning member ("Use Passkey").
   * The options name no passkey, so the device offers the member's passkey
   * for the site. Keep `ceremonyToken` server-side and send the browser
   * `projectXKOVAPasskeySignInStart(result)`.
   */
  async beginPasskeySignIn(input: { readonly browserOrigin: string }): Promise<XKOVAPasskeySignInStart> {
    const browserOrigin = normalizeInPageBrowserOrigin(input.browserOrigin);
    return parsePasskeySignInStart(
      await this.recoverablePostJson<'beginMemberPasskeySignIn'>(
        '/member-experience/sign-in/passkey/options',
        { browser_origin: browserOrigin },
      ),
    );
  }

  /**
   * Path 2: submits the passkey assertion and establishes the member session
   * under a new reference, as `completeInPagePasskeySetup` does. A passkey
   * XKOVA does not recognize is refused with `member_passkey_not_recognized`;
   * offer "Email Me a Code".
   */
  async completePasskeySignIn<TApplicationData>(input: {
    readonly ceremonyToken: string;
    readonly credential: XKOVAAuthenticationResponseJSON;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly applicationData: TApplicationData;
    readonly applicationSessionSeconds?: number;
  }): Promise<XKOVAInPageSignInSession<TApplicationData>> {
    assertCeremonyToken(input.ceremonyToken);
    const credential = sanitizeAuthenticationCredential(input.credential);
    const applicationExpiresAt = applicationSessionExpiry(input.applicationSessionSeconds);
    const result = parseSignInResult(
      await this.postJson<'completeMemberPasskeySignIn'>(
        '/member-experience/sign-in/passkey/verify',
        { ceremony_token: input.ceremonyToken, credential },
      ),
    );
    return this.persistInPageSignIn(result, input, applicationExpiresAt, 'passkey sign-in');
  }

  private async persistInPageSignIn<TApplicationData>(
    result: { readonly session: Record<string, unknown>; readonly walletReady: boolean },
    input: {
      readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
      readonly applicationData: TApplicationData;
    },
    applicationExpiresAt: number,
    operation: string,
  ): Promise<XKOVAInPageSignInSession<TApplicationData>> {
    const material = this.readSessionMaterial(result.session, operation);
    const reference = randomBytes(32).toString('base64url');
    const established = await input.sessionStore.runExclusive(reference, () =>
      this.persistSessionMaterial({
        material,
        reference,
        sessionStore: input.sessionStore,
        applicationData: input.applicationData,
        applicationExpiresAt,
      }),
    );
    return { ...established, walletReady: result.walletReady };
  }

  /** Reads the exact stored member session for an in-page call. */
  private async activeMemberSessionId<TApplicationData>(
    input: {
      readonly sessionReference: string;
      readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    },
    operation: string,
  ): Promise<string> {
    assertOpaqueReference(input.sessionReference);
    // Call resolveSession (or resolveResources) for the request first; it
    // refreshes and validates the XKOVA session. This read only selects it.
    const session = await input.sessionStore.get(input.sessionReference);
    if (!session || session.applicationExpiresAt <= Date.now()) {
      throw new XKOVAMemberAuthorizationTerminalError(
        'transaction_unavailable',
        `member application session is unavailable for ${operation}`,
      );
    }
    return session.sessionId;
  }

  async completeAuthorizationCallback<TApplicationData>(input: {
    readonly callbackUrl: string;
    /** Exact state recovered from the initiating browser's flow cookie. */
    readonly expectedState: string;
    readonly transactionStore: XKOVAMemberAuthorizationTransactionStore<TApplicationData>;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    /**
     * Recover an already consumed provider code durably if this process stops or staging fails.
     * XKOVA stages the returned proof before its own exchange, but cannot atomically commit a provider result.
     */
    readonly exchangeProviderCode: (
      input: XKOVAMemberProviderCodeExchangeInput,
    ) => XKOVAMemberProviderCodeExchangeResult | Promise<XKOVAMemberProviderCodeExchangeResult>;
    /**
     * Optional OIDC enrollment, invoked only after the validated provider proof
     * is durably staged. Validate/extract its exact subject on your backend and
     * call enrollExternalMember with this stable idempotency key. Do not perform
     * enrollment RPC inside exchangeProviderCode: failure there can otherwise
     * require reusing an already-consumed provider authorization code.
     */
    readonly ensureMemberEnrollment?: (input: {
      readonly proofToken: string;
      readonly idempotencyKey: string;
    }) => Promise<XKOVAExternalMemberEnrollment>;
    readonly applicationData: TApplicationData;
    readonly applicationSessionSeconds?: number;
  }): Promise<EstablishedXKOVAMemberSession<TApplicationData>> {
    const callback = new URL(input.callbackUrl);
    const state = callback.searchParams.get('state');
    if (!state) throw new Error('member authorization callback is missing state');
    hashOpaque(input.expectedState);
    if (!constantTimeStringEqual(state, input.expectedState)) {
      throw new Error('member authorization callback state does not match the initiating browser');
    }
    const stateHash = hashOpaque(state);
    return input.transactionStore.runExclusive(stateHash, async () => {
      const transaction = await input.transactionStore.get(stateHash);
      if (!transaction || transaction.expiresAt <= Date.now()) {
        if (transaction) await input.transactionStore.delete(stateHash);
        throw new XKOVAMemberAuthorizationTerminalError(
          'transaction_unavailable',
          'member authorization transaction is missing, expired, or replayed',
        );
      }
      assertMemberBffClientFingerprint(transaction.clientFingerprint, this.clientFingerprint);
      if (transaction.completionMode !== 'provider_proof') {
        throw new Error('member authorization transaction is not a provider-proof flow');
      }
      if (
        input.ensureMemberEnrollment &&
        transaction.status === 'pending' &&
        transaction.proofKind !== 'oidc'
      )
        throw new Error('external member enrollment is available only for an OIDC proof flow');
      if (!sameCallback(callback, new URL(transaction.redirectUri))) {
        throw new Error('member authorization callback does not match its redirect URI');
      }
      const providerError = callback.searchParams.get('error');
      if (providerError) {
        await input.transactionStore.delete(stateHash);
        throw new XKOVAMemberAuthorizationTerminalError(
          'provider_rejected',
          'member identity provider rejected authorization',
        );
      }
      const code = callback.searchParams.get('code');
      if (!code) {
        throw new XKOVAMemberAuthorizationTerminalError(
          'callback_missing_code',
          'member authorization callback is missing code',
        );
      }
      const providerCodeHash = hashProviderCode(code);
      if (transaction.status === 'completed') {
        if (!constantTimeStringEqual(transaction.providerCodeHash, providerCodeHash)) {
          throw new Error('member authorization callback code changed during retry');
        }
        const session = await input.sessionStore.get(transaction.sessionReference);
        if (!session) {
          throw new Error(
            'completed member authorization references missing application-session material',
          );
        }
        return {
          reference: transaction.sessionReference,
          session,
          projection: projectXKOVAMemberSession(session),
        };
      }
      let proofToken: string;
      let applicationExpiresAt: number;
      let applicationData: TApplicationData;
      if (transaction.stagedProviderExchange) {
        if (
          !constantTimeStringEqual(
            transaction.stagedProviderExchange.providerCodeHash,
            providerCodeHash,
          )
        ) {
          throw new Error('member authorization callback code changed during retry');
        }
        proofToken = transaction.stagedProviderExchange.proofToken;
        applicationExpiresAt = transaction.stagedProviderExchange.applicationExpiresAt;
        applicationData = transaction.stagedProviderExchange.applicationData;
      } else {
        const result = await input.exchangeProviderCode({
          code,
          codeVerifier: transaction.codeVerifier,
          nonce: transaction.nonce,
          redirectUri: transaction.redirectUri,
          proofKind: transaction.proofKind,
        });
        assertExactProofNonce(result.nonceToken ?? result.proofToken, transaction.nonce);
        proofToken = result.proofToken;
        const applicationSessionSeconds = input.applicationSessionSeconds ?? 30 * 24 * 60 * 60;
        assertPositiveInteger(applicationSessionSeconds, 'applicationSessionSeconds');
        applicationExpiresAt = Date.now() + applicationSessionSeconds * 1000;
        applicationData = input.applicationData;
        await input.transactionStore.replace(stateHash, {
          ...transaction,
          stagedProviderExchange: {
            providerCodeHash,
            proofToken,
            applicationExpiresAt,
            applicationData,
          },
        });
      }
      const enrollment = input.ensureMemberEnrollment
        ? await input.ensureMemberEnrollment({
            proofToken,
            idempotencyKey: `enroll:${transaction.exchangeAttemptId}`,
          })
        : undefined;
      if (enrollment && enrollment.publishableKey !== this.options.publishableKey)
        throw new Error('member enrollment does not belong to this application');
      const established = await this.persistSessionWithAttempt({
        proofToken,
        attemptId: transaction.exchangeAttemptId,
        reference: transaction.sessionReference,
        sessionStore: input.sessionStore,
        applicationData,
        applicationExpiresAt,
        ...(enrollment !== undefined && { expectedAccountHolderId: enrollment.accountHolderId }),
      });
      await input.transactionStore.replace(stateHash, {
        status: 'completed',
        completionMode: 'provider_proof',
        clientFingerprint: this.clientFingerprint,
        redirectUri: transaction.redirectUri,
        providerCodeHash,
        sessionReference: established.reference,
        expiresAt: Date.now() + COMPLETED_AUTHORIZATION_RECOVERY_MS,
      });
      return established;
    });
  }

  async establishSession<TApplicationData>(input: {
    /** Stable ID generated and persisted before the first exchange attempt. */
    readonly exchangeId: string;
    /** Required on first use, optional when recovering a staged exchange. */
    readonly proofToken?: string;
    readonly exchangeStore: XKOVAMemberProofExchangeTransactionStore<TApplicationData>;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly applicationData: TApplicationData;
    readonly applicationSessionSeconds?: number;
  }): Promise<EstablishedXKOVAMemberSession<TApplicationData>> {
    const ttl = input.applicationSessionSeconds ?? 30 * 24 * 60 * 60;
    assertPositiveInteger(ttl, 'applicationSessionSeconds');
    const exchangeHash = hashProofExchangeId(input.exchangeId);
    return input.exchangeStore.runExclusive(exchangeHash, async () => {
      let transaction = await input.exchangeStore.get(exchangeHash);
      if (transaction && transaction.expiresAt <= Date.now()) {
        await input.exchangeStore.delete(exchangeHash);
        transaction = null;
      }
      if (transaction) {
        assertMemberBffClientFingerprint(transaction.clientFingerprint, this.clientFingerprint);
      }
      if (transaction?.status === 'completed') {
        const session = await input.sessionStore.get(transaction.sessionReference);
        if (!session) {
          throw new Error(
            'completed member proof exchange references missing application-session material',
          );
        }
        return {
          reference: transaction.sessionReference,
          session,
          projection: projectXKOVAMemberSession(session),
        };
      }
      if (transaction?.status === 'pending' && input.proofToken !== undefined) {
        if (
          !constantTimeStringEqual(hashProof(input.proofToken), hashProof(transaction.proofToken))
        ) {
          throw new Error('member proof changed during exchange recovery');
        }
      }
      if (!transaction) {
        if (input.proofToken === undefined) {
          throw new Error('member proof exchange is not staged');
        }
        assertProofToken(input.proofToken);
        const now = Date.now();
        transaction = {
          status: 'pending',
          clientFingerprint: this.clientFingerprint,
          attemptId: generateXKOVAMemberOperationAttemptId(),
          proofToken: input.proofToken,
          sessionReference: randomBytes(32).toString('base64url'),
          applicationExpiresAt: now + ttl * 1000,
          applicationData: input.applicationData,
          expiresAt: Math.min(now + 24 * 60 * 60 * 1000, now + ttl * 1000),
        };
        await input.exchangeStore.put(exchangeHash, transaction);
      }
      if (transaction.status !== 'pending') {
        throw new Error('member proof exchange transaction has an invalid state');
      }
      const established = await this.persistSessionWithAttempt({
        proofToken: transaction.proofToken,
        attemptId: transaction.attemptId,
        reference: transaction.sessionReference,
        sessionStore: input.sessionStore,
        applicationData: transaction.applicationData,
        applicationExpiresAt: transaction.applicationExpiresAt,
      });
      await input.exchangeStore.replace(exchangeHash, {
        status: 'completed',
        clientFingerprint: this.clientFingerprint,
        sessionReference: transaction.sessionReference,
        expiresAt: transaction.expiresAt,
      });
      return established;
    });
  }

  /**
   * Resolve the stored session for `reference`, refreshing it inside the
   * store's exclusive section when it is within `refreshSkewSeconds` of expiry.
   *
   * By default the read-only exact-session validation (GET
   * /member-auth/session) runs OUTSIDE the exclusive section, and concurrent
   * requests for the same reference and session share one in-flight
   * validation. The section is held only to refresh, delete or update the
   * stored record, and every such write re-reads the record first and applies
   * only when it still holds the same XKOVA session. Pass
   * `exclusiveValidation: true` to keep the earlier behaviour of validating
   * while holding the section.
   *
   * A customer-OIDC session cannot outlive its provider ID token; refresh
   * cannot extend it. After one refresh that does not move the expiry later,
   * no further refresh is attempted while that expiry stands, so the final
   * refresh window does not refresh on every request. When the session ends,
   * this returns null and deletes the record.
   */
  async resolveSession<TApplicationData>(input: {
    readonly reference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    /** Refresh when the XKOVA session expires within this many seconds. Defaults to 60. */
    readonly refreshSkewSeconds?: number;
    /** Defaults true, which checks revocation, idle expiry, and policy changes. */
    readonly validateWithXkova?: boolean;
    /**
     * Defaults false: validate outside the store's exclusive section with
     * single-flight. True validates while holding the section.
     */
    readonly exclusiveValidation?: boolean;
  }): Promise<StoredXKOVAMemberSession<TApplicationData> | null> {
    assertOpaqueReference(input.reference);
    const skew = input.refreshSkewSeconds ?? 60;
    assertPositiveInteger(skew, 'refreshSkewSeconds');
    if (input.exclusiveValidation === true) {
      const resolved = await input.sessionStore.runExclusive(input.reference, () =>
        this.resolveSessionExclusive(input, skew, input.validateWithXkova !== false),
      );
      return resolved.session;
    }
    const unlocked = await input.sessionStore.get(input.reference);
    if (!unlocked) return null;
    let active: StoredXKOVAMemberSession<TApplicationData> | null = unlocked;
    let refreshedFrom: number | undefined;
    if (unlocked.applicationExpiresAt <= Date.now() || memberSessionNeedsRefresh(unlocked, skew)) {
      const resolved = await input.sessionStore.runExclusive(input.reference, () =>
        this.resolveSessionExclusive(input, skew, false),
      );
      active = resolved.session;
      refreshedFrom = resolved.refreshedFrom;
    }
    if (!active || input.validateWithXkova === false) return active;
    return this.validateOutsideExclusive(input, active, refreshedFrom);
  }

  /**
   * Validation outside the exclusive section; writes re-check the stored
   * session first. `refreshedFrom` is the stored expiry before a refresh this
   * same call performed, so the refresh ceiling is decided against the
   * authoritative XKOVA expiry rather than the local-clock estimate.
   */
  private async validateOutsideExclusive<TApplicationData>(
    input: {
      readonly reference: string;
      readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    },
    active: StoredXKOVAMemberSession<TApplicationData>,
    refreshedFrom?: number,
  ): Promise<StoredXKOVAMemberSession<TApplicationData> | null> {
    const key = `${input.reference}\0${active.sessionId}`;
    let pending = this.validations.get(key);
    if (!pending) {
      pending = this.getSession(active.sessionId);
      this.validations.set(key, pending);
      const settled = () => {
        if (this.validations.get(key) === pending) this.validations.delete(key);
      };
      pending.then(settled, settled);
    }
    let context: XKOVAMemberContext;
    try {
      context = await pending;
    } catch (error) {
      if (!isTerminalSessionError(error)) throw error;
      await input.sessionStore.runExclusive(input.reference, async () => {
        const stored = await input.sessionStore.get(input.reference);
        if (stored?.sessionId === active.sessionId)
          await input.sessionStore.delete(input.reference);
      });
      return null;
    }
    if (
      context.accountHolderId !== active.accountHolderId ||
      context.providerSubject !== active.providerSubject
    ) {
      throw new Error('XKOVA member context changed for an active session');
    }
    const validated = withAuthoritativeExpiry(active, context.expiresAt, refreshedFrom);
    if (sameExpiryAndCeiling(active, validated)) return active;
    return input.sessionStore.runExclusive(input.reference, async () => {
      const stored = await input.sessionStore.get(input.reference);
      if (!stored || stored.sessionId !== active.sessionId) return stored;
      // A concurrent refresh already wrote a newer expiry; keep it.
      if (stored.refreshToken !== active.refreshToken) return stored;
      const updated = withAuthoritativeExpiry(stored, context.expiresAt, refreshedFrom);
      if (sameExpiryAndCeiling(stored, updated)) return stored;
      await input.sessionStore.replace(input.reference, updated);
      return updated;
    });
  }

  /** The original resolution, run while holding the store's exclusive section. */
  private async resolveSessionExclusive<TApplicationData>(
    input: {
      readonly reference: string;
      readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    },
    skew: number,
    validate: boolean,
  ): Promise<{
    readonly session: StoredXKOVAMemberSession<TApplicationData> | null;
    /** The stored expiry before a refresh performed here; undefined when none ran. */
    readonly refreshedFrom?: number;
  }> {
    const current = await input.sessionStore.get(input.reference);
    if (!current) return { session: null };
    if (current.applicationExpiresAt <= Date.now()) {
      await input.sessionStore.delete(input.reference);
      return { session: null };
    }
    let refreshedFrom: number | undefined;
    try {
      let active = current;
      // Re-checked under the section: a concurrent request may have refreshed already.
      if (memberSessionNeedsRefresh(current, skew)) {
        const attemptId =
          current.pendingRefreshAttemptId ?? generateXKOVAMemberOperationAttemptId();
        if (current.pendingRefreshAttemptId === undefined) {
          active = { ...current, pendingRefreshAttemptId: attemptId };
          await input.sessionStore.replace(input.reference, active);
        }
        const rotated = await this.refresh(current.refreshToken, { attemptId });
        if (
          rotated.sessionId !== current.sessionId ||
          rotated.accountHolderId !== current.accountHolderId ||
          rotated.providerSubject !== current.providerSubject
        ) {
          throw new Error('XKOVA member context changed during refresh');
        }
        const {
          pendingRefreshAttemptId: _completed,
          refreshCeilingExpiresAt: _previousCeiling,
          ...withoutPending
        } = active;
        active = {
          ...withoutPending,
          ...rotated,
          ...(!refreshExtendedExpiry(current.expiresAt, rotated.expiresAt) && {
            refreshCeilingExpiresAt: rotated.expiresAt,
          }),
        };
        await input.sessionStore.replace(input.reference, active);
        refreshedFrom = current.expiresAt;
      }
      if (validate) {
        const context = await this.getSession(active.sessionId);
        if (
          context.accountHolderId !== active.accountHolderId ||
          context.providerSubject !== active.providerSubject
        ) {
          throw new Error('XKOVA member context changed for an active session');
        }
        const updated = withAuthoritativeExpiry(active, context.expiresAt, refreshedFrom);
        if (!sameExpiryAndCeiling(active, updated)) {
          active = updated;
          await input.sessionStore.replace(input.reference, active);
        }
        return { session: active };
      }
      return { session: active, ...(refreshedFrom !== undefined && { refreshedFrom }) };
    } catch (error) {
      if (isTerminalSessionError(error)) {
        await input.sessionStore.delete(input.reference);
        return { session: null };
      }
      throw error;
    }
  }

  /**
   * Resolve, refresh and validate a confidential session, then bind typed
   * business operations to it. Call once per incoming BFF request, after the
   * application has checked its browser Origin and mutation CSRF proof.
   * Do not cache the returned request-scoped resources across requests.
   */
  async resolveResources<TApplicationData>(input: {
    readonly reference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    /**
     * Defaults true. Set false only when the bound resource request executes
     * immediately and therefore performs the same exact-session validation.
     */
    readonly validateWithXkova?: boolean;
    /**
     * Refresh when the XKOVA session expires within this many seconds (a
     * positive integer). Defaults to 60. A customer-OIDC session cannot be
     * extended past its provider ID token, so a larger window only refreshes
     * earlier; it never lengthens that session.
     */
    readonly refreshSkewSeconds?: number;
    /** See `resolveSession`. Defaults false (validation outside the exclusive section). */
    readonly exclusiveValidation?: boolean;
  }): Promise<{
    readonly session: StoredXKOVAMemberSession<TApplicationData>;
    readonly resources: XKOVAMemberResources;
  } | null> {
    const session = await this.resolveSession(input);
    if (!session) return null;
    const context = Object.freeze({
      memberSessionId: session.sessionId,
      memberAuthPublishableKey: this.options.publishableKey,
      accountHolderId: session.accountHolderId,
    });
    return {
      session,
      resources: new XKOVAMemberResources(
        XKOVAClient.forMemberSession(this.options, context),
        context,
        session.accountHolderId,
      ),
    };
  }

  /** Bind durable action reviews to the same exact session and public resources as normal reads. */
  async resolveActionIntents<TApplicationData>(input: {
    readonly reference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly intentStore: XKOVAMemberActionIntentStore;
  }): Promise<XKOVAMemberActionIntents | null> {
    const resolved = await this.resolveResources(input);
    if (!resolved) return null;
    return new XKOVAMemberActionIntents(
      {
        clientFingerprint: this.clientFingerprint,
        sessionReference: input.reference,
        accountHolderId: resolved.session.accountHolderId,
        applicationExpiresAt: resolved.session.applicationExpiresAt,
      },
      input.intentStore,
      resolved.resources,
    );
  }

  async logoutSession<TApplicationData>(input: {
    readonly reference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
  }): Promise<void> {
    assertOpaqueReference(input.reference);
    await input.sessionStore.runExclusive(input.reference, async () => {
      const session = await input.sessionStore.get(input.reference);
      if (!session) return;
      try {
        await this.signOutExactSession(session.sessionId);
      } catch (error) {
        if (!isAlreadyRevokedSessionError(error)) throw error;
      }
      await input.sessionStore.delete(input.reference);
    });
  }

  private async persistSessionWithAttempt<TApplicationData>(input: {
    readonly proofToken: string;
    readonly attemptId: string;
    readonly reference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly applicationData: TApplicationData;
    readonly applicationSessionSeconds?: number;
    readonly applicationExpiresAt?: number;
    readonly expectedAccountHolderId?: string;
  }): Promise<EstablishedXKOVAMemberSession<TApplicationData>> {
    assertOpaqueReference(input.reference);
    assertOperationAttemptId(input.attemptId);
    const applicationExpiresAt =
      input.applicationExpiresAt ??
      Date.now() + (input.applicationSessionSeconds ?? 30 * 24 * 60 * 60) * 1000;
    const material = await this.exchangeProof(input.proofToken, {
      attemptId: input.attemptId,
    });
    if (
      input.expectedAccountHolderId !== undefined &&
      material.accountHolderId !== input.expectedAccountHolderId
    )
      throw new Error(
        'XKOVA proof exchange returned a different member from the enrolled identity',
      );
    return this.persistSessionMaterial({
      material,
      reference: input.reference,
      sessionStore: input.sessionStore,
      applicationData: input.applicationData,
      applicationExpiresAt,
    });
  }

  private async persistSessionMaterial<TApplicationData>(input: {
    readonly material: XKOVAMemberSessionMaterial;
    readonly reference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly applicationData: TApplicationData;
    readonly applicationExpiresAt: number;
  }): Promise<EstablishedXKOVAMemberSession<TApplicationData>> {
    assertOpaqueReference(input.reference);
    if (
      !Number.isSafeInteger(input.applicationExpiresAt) ||
      input.applicationExpiresAt <= Date.now()
    ) {
      throw new TypeError('application session expiry must be in the future');
    }
    const session: StoredXKOVAMemberSession<TApplicationData> = {
      ...input.material,
      applicationExpiresAt: input.applicationExpiresAt,
      applicationData: input.applicationData,
    };
    const existing = await input.sessionStore.get(input.reference);
    if (existing) {
      if (
        existing.sessionId !== session.sessionId ||
        existing.refreshToken !== session.refreshToken ||
        existing.accountHolderId !== session.accountHolderId ||
        existing.providerSubject !== session.providerSubject ||
        existing.applicationExpiresAt !== session.applicationExpiresAt
      ) {
        throw new Error(
          'member proof recovery found different material at its stable session reference',
        );
      }
      return {
        reference: input.reference,
        session: existing,
        projection: projectXKOVAMemberSession(existing),
      };
    }
    await input.sessionStore.put(input.reference, session);
    return {
      reference: input.reference,
      session,
      projection: projectXKOVAMemberSession(session),
    };
  }

  private postJson<_TOperation extends XKOVAMemberBffOperationId>(
    path: `/${string}`,
    body: unknown,
    sessionId?: string,
    idempotencyKey?: string,
  ): Promise<unknown> {
    return this.requestJson<unknown>({
      method: 'POST',
      path,
      ...(body !== undefined && { body }),
      ...(sessionId !== undefined && { sessionId }),
      ...(idempotencyKey !== undefined && { idempotencyKey }),
    });
  }

  private async recoverablePostJson<TOperation extends XKOVAMemberBffOperationId>(
    path: `/${string}`,
    body: unknown,
    sessionId?: string,
    idempotencyKey: string = generateIdempotencyKey(),
  ): Promise<unknown> {
    try {
      return await this.postJson<TOperation>(path, body, sessionId, idempotencyKey);
    } catch (error) {
      if (!isAmbiguousTransportFailure(error)) throw error;
      return this.postJson<TOperation>(path, body, sessionId, idempotencyKey);
    }
  }

  private getJson<_TOperation extends XKOVAMemberBffOperationId>(
    path: `/${string}`,
    sessionId?: string,
  ): Promise<unknown> {
    return this.requestJson<unknown>({
      method: 'GET',
      path,
      ...(sessionId !== undefined && { sessionId }),
    });
  }

  private async requestJson<T>(input: {
    readonly method: 'GET' | 'POST';
    readonly path: `/${string}`;
    readonly body?: unknown;
    readonly sessionId?: string;
    readonly idempotencyKey?: string;
  }): Promise<T> {
    const url = new URL(`${this.apiBaseUrl}${input.path}`);
    const serializedBody = input.body === undefined ? undefined : JSON.stringify(input.body);
    if (input.body !== undefined && serializedBody === undefined) {
      throw new TypeError('XKOVA member BFF request body is not JSON serializable');
    }
    const body =
      serializedBody === undefined ? new Uint8Array() : new TextEncoder().encode(serializedBody);
    const headers = new Headers({
      accept: 'application/json',
      authorization: `Bearer ${this.options.apiKey}`,
      'x-xkova-publishable-key': this.options.publishableKey,
    });
    if (input.method === 'POST') {
      headers.set('idempotency-key', input.idempotencyKey ?? generateIdempotencyKey());
    }
    if (serializedBody !== undefined) {
      headers.set('content-type', 'application/json');
    }
    if (input.sessionId !== undefined) {
      headers.set('x-member-session-id', input.sessionId);
    }
    const signer = this.options.requestSigner;
    if (input.method === 'POST' && this.options.apiKey.startsWith('xkv_live_')) {
      if (!signer) {
        throw new Error('XKOVA production member-session mutations require a request signer');
      }
    }
    if (input.method === 'POST' && signer !== undefined) {
      if (serializedBody !== undefined) {
        headers.set('content-digest', xkovaContentDigest(body));
      }
      const signature = await signXKOVARequest({
        method: input.method,
        url,
        headers,
        body,
        signer,
      });
      headers.set('signature-input', signature.signatureInput);
      headers.set('signature', signature.signature);
    }
    const signal = this.requestSignal();
    const response = await this.fetchImpl(url, {
      method: input.method,
      headers,
      cache: 'no-store',
      redirect: 'error',
      ...(serializedBody !== undefined && { body: serializedBody }),
      ...(signal !== undefined && { signal }),
    });
    if (!response.ok) throw await XKOVAApiError.fromResponse(response);
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    if (text.length === 0) return undefined as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new Error(`XKOVA member BFF received non-JSON HTTP ${response.status}`);
    }
  }

  private readSessionMaterial(value: unknown, operation: string): XKOVAMemberSessionMaterial {
    const object = requireObject(value, operation);
    const member = requireObject(object['member'], `${operation} member`);
    const expiresIn = object['expires_in'];
    if (typeof expiresIn !== 'number' || !Number.isInteger(expiresIn) || expiresIn < 0) {
      throw new Error(`XKOVA member ${operation} returned an invalid expiry`);
    }
    // Zero seconds left: the session is already over (older API releases could
    // return this for a customer-OIDC session at the end of its ID token).
    if (expiresIn === 0) {
      throw new XKOVAMemberSessionEndedError(`XKOVA member ${operation} returned an ended session`);
    }
    return {
      sessionId: requireString(object, 'session_id', operation),
      refreshToken: requireString(object, 'refresh_token', operation),
      accountHolderId: requireString(member, 'account_holder_id', `${operation} member`),
      providerSubject: requireString(member, 'provider_subject', `${operation} member`),
      expiresAt: Date.now() + expiresIn * 1000,
    };
  }

  private requestSignal(): AbortSignal | undefined {
    return this.options.timeoutMs === undefined
      ? undefined
      : AbortSignal.timeout(this.options.timeoutMs);
  }
}

/**
 * The API reports a refreshed lifetime as whole seconds, floored, so a refresh
 * that cannot extend the session can still land up to one second after the
 * stored expiry. Only a move of at least this much counts as an extension.
 */
const REFRESH_EXPIRY_RESOLUTION_MS = 1000;

function refreshExtendedExpiry(previousExpiresAt: number, rotatedExpiresAt: number): boolean {
  return rotatedExpiresAt >= previousExpiresAt + REFRESH_EXPIRY_RESOLUTION_MS;
}

/**
 * Apply the authoritative expiry from exact-session validation (an absolute
 * XKOVA timestamp) to a stored record, keeping the refresh ceiling in the same
 * clock domain as the stored expiry.
 *
 * A refresh reports whole seconds left, floored, which the SDK turns into an
 * absolute time with the local clock; validation reports the XKOVA timestamp.
 * The two differ by the floor and any clock offset, so a ceiling recorded from
 * the refresh estimate never equals the validated expiry and an offset of over
 * a second can even make a capped refresh look like an extension. When this
 * call refreshed (`refreshedFrom` is the pre-refresh stored expiry), the
 * ceiling is decided again from the validated expiry. Otherwise a ceiling that
 * marked the stored expiry as the cap follows that expiry when validation
 * moves it without extending it.
 */
function withAuthoritativeExpiry<T extends StoredXKOVAMemberSession<unknown>>(
  record: T,
  validatedExpiresAt: number,
  refreshedFrom: number | undefined,
): T {
  const { refreshCeilingExpiresAt: previousCeiling, ...withoutCeiling } = record;
  let ceiling: number | undefined;
  if (refreshedFrom !== undefined) {
    ceiling = refreshExtendedExpiry(refreshedFrom, validatedExpiresAt)
      ? undefined
      : validatedExpiresAt;
  } else if (previousCeiling !== undefined) {
    ceiling =
      previousCeiling === record.expiresAt &&
      !refreshExtendedExpiry(record.expiresAt, validatedExpiresAt)
        ? validatedExpiresAt
        : previousCeiling;
  }
  return {
    ...withoutCeiling,
    expiresAt: validatedExpiresAt,
    ...(ceiling !== undefined && { refreshCeilingExpiresAt: ceiling }),
  } as T;
}

function sameExpiryAndCeiling(
  a: Pick<StoredXKOVAMemberSession, 'expiresAt' | 'refreshCeilingExpiresAt'>,
  b: Pick<StoredXKOVAMemberSession, 'expiresAt' | 'refreshCeilingExpiresAt'>,
): boolean {
  return a.expiresAt === b.expiresAt && a.refreshCeilingExpiresAt === b.refreshCeilingExpiresAt;
}

/**
 * True when the session is inside the refresh window and a refresh could still
 * help. After a refresh that did not extend the expiry, repeat refreshes are
 * skipped while the session holds that expiry and has time left; once it
 * expires, the next refresh reports the terminal end and the record is removed.
 */
function memberSessionNeedsRefresh(
  session: Pick<StoredXKOVAMemberSession, 'expiresAt' | 'refreshCeilingExpiresAt'>,
  skewSeconds: number,
): boolean {
  const now = Date.now();
  if (session.expiresAt > now + skewSeconds * 1000) return false;
  const ceiling = session.refreshCeilingExpiresAt;
  if (
    ceiling !== undefined &&
    session.expiresAt > now &&
    !refreshExtendedExpiry(ceiling, session.expiresAt)
  ) {
    return false;
  }
  return true;
}

function applicationSessionExpiry(applicationSessionSeconds: number | undefined): number {
  const seconds = applicationSessionSeconds ?? 30 * 24 * 60 * 60;
  assertPositiveInteger(seconds, 'applicationSessionSeconds');
  return Date.now() + seconds * 1000;
}

/**
 * What the page should show for a failed in-page call. A closed set, so the
 * BFF can return it to the browser without forwarding API error text:
 *
 * - `passkey_not_found`: the passkey is not this member's active passkey.
 * - `enrolment_required`: the member has no passkey yet; begin enrolment.
 * - `sign_in_again`: a recent sign-in is needed to add a passkey.
 * - `signed_out`: the member session ended; sign in again.
 * - `expired`: the ceremony, code or action expired; start again.
 * - `code_invalid`: wrong sign-in code; `attemptsLeft` when XKOVA states it.
 * - `rate_limited`: too many attempts; `clearsAt` is when it clears.
 * - `not_available`: the application or site address does not allow this flow.
 * - `error`: anything else. Nothing was sent.
 */
export type XKOVAMemberExperienceFailure =
  | {
      readonly reason:
        | 'passkey_not_found'
        | 'enrolment_required'
        | 'sign_in_again'
        | 'signed_out'
        | 'expired'
        | 'not_available'
        | 'error';
    }
  | { readonly reason: 'code_invalid'; readonly attemptsLeft?: number }
  | { readonly reason: 'rate_limited'; readonly clearsAt?: string };

/** Maps an in-page failure to a browser-safe reason. Never includes API text. */
export function classifyXKOVAMemberExperienceError(error: unknown): XKOVAMemberExperienceFailure {
  if (isXKOVAMemberSessionTerminalError(error)) return { reason: 'signed_out' };
  if (error instanceof XKOVAMemberAuthorizationTerminalError) return { reason: 'signed_out' };
  if (!isXKOVAMemberExperienceError(error)) return { reason: 'error' };
  switch (error.code) {
    case 'member_passkey_not_recognized':
      return { reason: 'passkey_not_found' };
    case 'member_passkey_required':
      return { reason: 'enrolment_required' };
    case 'member_passkey_enrolment_reauth_required':
      return { reason: 'sign_in_again' };
    case 'member_passkey_ceremony_expired':
    case 'member_sign_in_code_expired':
    case 'member_sign_in_flow_unavailable':
      return { reason: 'expired' };
    case 'member_sign_in_code_invalid': {
      const attemptsLeft = error.details?.['attempts_left'];
      return Number.isSafeInteger(attemptsLeft) && (attemptsLeft as number) >= 0
        ? { reason: 'code_invalid', attemptsLeft: attemptsLeft as number }
        : { reason: 'code_invalid' };
    }
    case 'member_sign_in_rate_limited': {
      const clearsAt = error.details?.['clears_at'];
      return typeof clearsAt === 'string' && Number.isFinite(Date.parse(clearsAt))
        ? { reason: 'rate_limited', clearsAt }
        : { reason: 'rate_limited' };
    }
    case 'member_experience_not_enabled':
    case 'member_experience_site_mismatch':
    case 'member_experience_site_invalid':
    case 'member_experience_provider_mismatch':
      return { reason: 'not_available' };
    default:
      return { reason: 'error' };
  }
}

/**
 * Checks one mutating customer BFF request: the exact browser Origin and a
 * CSRF token bound to `bindingReference` (the member session reference, or
 * the flow reference before sign-in). Call it first in every in-page route
 * that changes state. Throws on any failure; never call XKOVA after a throw.
 */
export function assertXKOVAMemberMutation(input: {
  readonly origin: string | null;
  readonly allowedOrigins: readonly string[];
  readonly csrfToken: string | null;
  readonly bindingReference: string;
  readonly csrfSecret: string | Uint8Array;
  readonly now?: number;
}): void {
  assertXKOVAMemberRequestOrigin(input.origin, input.allowedOrigins);
  if (
    !input.csrfToken ||
    !verifyXKOVAMemberCsrfToken({
      token: input.csrfToken,
      sessionReference: input.bindingReference,
      secret: input.csrfSecret,
      ...(input.now !== undefined && { now: input.now }),
    })
  ) {
    throw new Error('member BFF request CSRF token is missing or invalid');
  }
}

export function projectXKOVAMemberSession(
  session: XKOVAMemberContext,
): XKOVABrowserMemberProjection {
  return {
    signedIn: true,
    accountHolderId: session.accountHolderId,
    expiresAt: new Date(session.expiresAt).toISOString(),
  };
}

export function serializeXKOVAMemberSessionCookie(input: {
  readonly cookieName: string;
  readonly reference: string;
  readonly maxAgeSeconds: number;
}): string {
  assertHostCookieName(input.cookieName);
  assertOpaqueReference(input.reference);
  assertPositiveInteger(input.maxAgeSeconds, 'member cookie maxAgeSeconds');
  return `${input.cookieName}=${encodeURIComponent(input.reference)}; Path=/; Max-Age=${input.maxAgeSeconds}; HttpOnly; Secure; SameSite=Strict`;
}

/** Short-lived Lax cookie for cross-site OAuth/OIDC callback state only. */
export function serializeXKOVAMemberFlowCookie(input: {
  readonly cookieName: string;
  readonly reference: string;
  readonly maxAgeSeconds?: number;
}): string {
  assertHostCookieName(input.cookieName);
  assertOpaqueReference(input.reference);
  const maxAge = input.maxAgeSeconds ?? 300;
  assertPositiveInteger(maxAge, 'member flow cookie maxAgeSeconds');
  if (maxAge > 600) {
    throw new TypeError('member flow cookie maxAgeSeconds must not exceed 600');
  }
  return `${input.cookieName}=${encodeURIComponent(input.reference)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

export function serializeClearedXKOVAMemberCookie(cookieName: string): string {
  assertHostCookieName(cookieName);
  return `${cookieName}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}

/** One short-lived cookie per ceremony, so another tab cannot replace its browser binding. */
export function xkovaMemberFlowCookieName(cookiePrefix: string, state: string): string {
  assertHostCookieName(cookiePrefix);
  assertOpaqueReference(state);
  return `${cookiePrefix}_${hashOpaque(state)}`;
}

/** State must match a real HttpOnly cookie. A callback query alone is never authority. */
export function readXKOVAMemberCallbackFlow(input: {
  cookieHeader: string | null;
  cookiePrefix: string;
  callbackUrl: string;
}): { state: string; cookieName: string } | null {
  const states = new URL(input.callbackUrl).searchParams.getAll('state');
  if (states.length !== 1 || !/^[A-Za-z0-9_-]{43,128}$/.test(states[0]!)) return null;
  const state = states[0]!;
  const cookieName = xkovaMemberFlowCookieName(input.cookiePrefix, state);
  const cookieState = readXKOVAMemberCookie(input.cookieHeader, cookieName);
  return cookieState && constantTimeStringEqual(state, cookieState) ? { state, cookieName } : null;
}

export function readXKOVAMemberCookie(
  cookieHeader: string | null,
  cookieName: string,
): string | null {
  assertHostCookieName(cookieName);
  if (!cookieHeader) return null;
  for (const segment of cookieHeader.split(';')) {
    const [name, ...valueParts] = segment.trim().split('=');
    if (name !== cookieName) continue;
    let value: string;
    try {
      value = decodeURIComponent(valueParts.join('='));
    } catch {
      return null;
    }
    return /^[A-Za-z0-9_-]{43,128}$/.test(value) ? value : null;
  }
  return null;
}

export function createXKOVAMemberCsrfToken(input: {
  readonly sessionReference: string;
  readonly secret: string | Uint8Array;
  readonly ttlSeconds?: number;
  readonly now?: number;
}): string {
  assertOpaqueReference(input.sessionReference);
  const secret = csrfSecret(input.secret);
  const ttl = input.ttlSeconds ?? 15 * 60;
  assertPositiveInteger(ttl, 'CSRF ttlSeconds');
  if (ttl > 24 * 60 * 60) {
    throw new TypeError('CSRF ttlSeconds must not exceed 24 hours');
  }
  const expiresAt = Math.floor((input.now ?? Date.now()) / 1000) + ttl;
  const nonce = randomBytes(18).toString('base64url');
  const payload = `xkv1.${expiresAt}.${nonce}`;
  const mac = createHmac('sha256', secret)
    .update(`${payload}.${input.sessionReference}`)
    .digest('base64url');
  return `${payload}.${mac}`;
}

export function verifyXKOVAMemberCsrfToken(input: {
  readonly token: string;
  readonly sessionReference: string;
  readonly secret: string | Uint8Array;
  readonly now?: number;
}): boolean {
  try {
    assertOpaqueReference(input.sessionReference);
    const secret = csrfSecret(input.secret);
    const parts = input.token.split('.');
    if (
      parts.length !== 4 ||
      parts[0] !== 'xkv1' ||
      !/^\d+$/.test(parts[1] ?? '') ||
      !/^[A-Za-z0-9_-]{22,}$/.test(parts[2] ?? '') ||
      !/^[A-Za-z0-9_-]{43}$/.test(parts[3] ?? '')
    ) {
      return false;
    }
    const expiresAt = Number(parts[1]);
    if (!Number.isSafeInteger(expiresAt)) return false;
    const now = Math.floor((input.now ?? Date.now()) / 1000);
    if (expiresAt <= now || expiresAt > now + 24 * 60 * 60) return false;
    const payload = parts.slice(0, 3).join('.');
    const expected = createHmac('sha256', secret)
      .update(`${payload}.${input.sessionReference}`)
      .digest();
    const presented = Buffer.from(parts[3]!, 'base64url');
    return presented.byteLength === expected.byteLength && timingSafeEqual(presented, expected);
  } catch {
    return false;
  }
}

export function assertXKOVAMemberRequestOrigin(
  origin: string | null,
  allowedOrigins: readonly string[],
): void {
  if (!origin) throw new Error('member BFF request requires an Origin header');
  const normalized = new URL(origin).origin;
  if (normalized !== origin || !allowedOrigins.includes(normalized)) {
    throw new Error('member BFF request Origin is not allowlisted');
  }
}

function normalizeApiBaseUrl(baseUrl: string): string {
  const url = new URL(baseUrl);
  if (url.username || url.password || url.search || url.hash) {
    throw new TypeError('XKOVA member BFF baseUrl must be an API origin or /v1 base URL');
  }
  if (!isAllowedProtocol(url)) {
    throw new TypeError('XKOVA member BFF baseUrl must use HTTPS or loopback HTTP');
  }
  const pathname = url.pathname.replace(/\/+$/, '');
  if (pathname !== '' && pathname !== '/v1') {
    throw new TypeError('XKOVA member BFF baseUrl must be an API origin or /v1 base URL');
  }
  return `${url.origin}/v1`;
}

function normalizeCallbackUri(value: string): string {
  const url = new URL(value);
  if (url.username || url.password || url.search || url.hash) {
    throw new TypeError(
      'member authorization redirectUri must not contain credentials, query, or fragment',
    );
  }
  if (!isAllowedProtocol(url)) {
    throw new TypeError('member authorization redirectUri must use HTTPS or loopback HTTP');
  }
  return url.toString();
}

function normalizeBrowserOrigin(value: string): string {
  const url = new URL(value);
  if (url.origin !== value || !isAllowedProtocol(url)) {
    throw new TypeError(
      'member authorization browserOrigin must be an exact HTTPS or loopback origin',
    );
  }
  return value;
}

function normalizeApplicationReturnUri(value: string, browserOrigin: string): string {
  const url = new URL(value);
  if (
    url.origin !== browserOrigin ||
    url.username ||
    url.password ||
    url.hash ||
    !isAllowedProtocol(url)
  ) {
    throw new TypeError('member action applicationReturnUri must use the exact browser origin');
  }
  return url.toString();
}

const MEMBER_ACTION_PRESENTATION_REASONS: readonly XKOVAMemberActionPresentationReason[] = [
  'embedding_disabled',
  'origin_not_embeddable',
  'institution_login',
  'sign_in_required',
];

/**
 * How the API served a begin request. `none` when the caller did not ask
 * (the API then sends no presentation fields, and none are reported).
 */
function memberActionPresentation(
  object: Record<string, unknown>,
  requested: 'redirect' | 'embedded' | 'in_page' | undefined,
):
  | { readonly kind: 'none' }
  | { readonly kind: 'embedded' }
  | { readonly kind: 'redirect'; readonly reason?: XKOVAMemberActionPresentationReason } {
  if (object['presentation'] === 'embedded') {
    if (requested !== 'embedded') {
      throw new Error('XKOVA member action returned an embedded start that was not requested');
    }
    return { kind: 'embedded' };
  }
  if (requested === undefined) return { kind: 'none' };
  const reason = object['presentation_reason'];
  return MEMBER_ACTION_PRESENTATION_REASONS.includes(reason as XKOVAMemberActionPresentationReason)
    ? { kind: 'redirect', reason: reason as XKOVAMemberActionPresentationReason }
    : { kind: 'redirect' };
}

function exactFrameOrigin(value: unknown): string {
  if (typeof value !== 'string') {
    throw new Error('XKOVA member action returned a malformed frame origin');
  }
  const url = new URL(value);
  if (url.origin !== value || !isAllowedProtocol(url)) {
    throw new Error('XKOVA member action returned a malformed frame origin');
  }
  return url.origin;
}

/** Validates the embedded start strictly; the result carries no credential. */
function embeddedDrawerTarget(
  object: Record<string, unknown>,
  resourceType: XKOVAMemberActionResourceType,
  resourceId: string,
  expiresAt: string,
): XKOVAMemberDrawerTarget {
  const operation = 'member action embedded start';
  const url = normalizeHostedAuthorizationUrl(requireString(object, 'authorization_url', operation));
  const origins = object['frame_origins'];
  if (!Array.isArray(origins) || origins.length !== 2) {
    throw new Error(`XKOVA ${operation} returned malformed frame origins`);
  }
  const frameOrigins = origins.map(exactFrameOrigin);
  if (new URL(url).origin !== frameOrigins[0] || new URL(url).search) {
    throw new Error(`XKOVA ${operation} returned an entry outside its frame origins`);
  }
  const nonce = requireString(object, 'frame_nonce', operation);
  if (!/^[A-Za-z0-9_-]{43}$/.test(nonce)) {
    throw new Error(`XKOVA ${operation} returned a malformed frame nonce`);
  }
  const resource = object['resource'];
  if (
    typeof resource !== 'object' ||
    resource === null ||
    (resource as Record<string, unknown>)['type'] !== resourceType ||
    typeof (resource as Record<string, unknown>)['id'] !== 'string' ||
    !/^[A-Za-z0-9_-]{1,80}$/.test((resource as Record<string, unknown>)['id'] as string)
  ) {
    throw new Error(`XKOVA ${operation} returned a different resource`);
  }
  const id = (resource as Record<string, unknown>)['id'] as string;
  if (id !== resourceId) {
    throw new Error(`XKOVA ${operation} returned a different resource`);
  }
  return {
    url,
    nonce,
    origins: frameOrigins,
    resource: { type: resourceType, id },
    expiresAt,
    // XKOVA sends `approval_tap: 'frame'` only for an action it froze with the
    // member's XKOVA-held approval passkey; anything else means the window.
    ...(object['approval_tap'] === 'frame' && { approvalTap: 'frame' as const }),
  };
}

function optionalStepPlan(value: unknown): XKOVAStepPlan | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const plan = value as Record<string, unknown>;
  if (plan['version'] !== 1 || !Array.isArray(plan['steps']) || typeof plan['total_steps'] !== 'number') {
    return undefined;
  }
  return value as XKOVAStepPlan;
}

function normalizeHostedAuthorizationUrl(value: string): string {
  const url = new URL(value);
  if (url.username || url.password || url.hash || !isAllowedProtocol(url)) {
    throw new Error(
      'XKOVA member Hosted authorization URL must use HTTPS or loopback HTTP without credentials or a fragment',
    );
  }
  return url.toString();
}

function sameCallback(actual: URL, expected: URL): boolean {
  return (
    actual.username === '' &&
    actual.password === '' &&
    actual.protocol === expected.protocol &&
    actual.host === expected.host &&
    actual.pathname === expected.pathname &&
    actual.hash === ''
  );
}

function requireObject(value: unknown, operation: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`XKOVA member ${operation} returned a malformed object`);
  }
  return value as Record<string, unknown>;
}

function requireString(value: Record<string, unknown>, key: string, operation: string): string {
  const field = value[key];
  if (typeof field !== 'string' || field.length === 0) {
    throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
  }
  return field;
}

function requireIsoDate(value: Record<string, unknown>, key: string, operation: string): string {
  const field = requireString(value, key, operation);
  if (!Number.isFinite(Date.parse(field))) {
    throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
  }
  return field;
}

/**
 * Server TTL starts after request transit, not at the BFF's request start.
 * Validate against receipt time, then intersect it with the original local
 * deadline. Network latency never extends the state/PKCE transaction lifetime.
 */
function boundedAuthorizationExpiry(
  value: Record<string, unknown>,
  localDeadline: number,
  operation: string,
): { expiresAt: string; expiresAtMillis: number } {
  const serverExpiry = Date.parse(requireIsoDate(value, 'expires_at', operation));
  const receivedAt = Date.now();
  if (
    serverExpiry <= receivedAt ||
    serverExpiry > receivedAt + HOSTED_AUTHORIZATION_MAX_TTL_MS ||
    localDeadline <= receivedAt
  ) {
    throw new Error(`XKOVA member ${operation} returned an invalid expiry window`);
  }
  const expiresAtMillis = Math.min(serverExpiry, localDeadline);
  return { expiresAtMillis, expiresAt: new Date(expiresAtMillis).toISOString() };
}

function requirePositiveInteger(
  value: Record<string, unknown>,
  key: string,
  operation: string,
): number {
  const field = value[key];
  if (!Number.isSafeInteger(field) || (field as number) <= 0) {
    throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
  }
  return field as number;
}

function requireStringArray(
  value: Record<string, unknown>,
  key: string,
  operation: string,
): readonly string[] {
  const field = value[key];
  if (
    !Array.isArray(field) ||
    field.some((entry) => typeof entry !== 'string' || entry.length === 0)
  ) {
    throw new Error(`XKOVA member ${operation} returned an invalid ${key}`);
  }
  return field;
}

function assertUuid(value: string, label: string): void {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new TypeError(`${label} must be a UUID`);
  }
}

function assertHostCookieName(cookieName: string): void {
  if (!/^__Host-[A-Za-z0-9_-]+$/.test(cookieName)) {
    throw new TypeError('member cookie name must use the __Host- prefix');
  }
}

function assertOpaqueReference(reference: string): void {
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(reference)) {
    throw new TypeError('member application-session reference is malformed');
  }
}

export function generateXKOVAMemberOperationAttemptId(): string {
  return randomBytes(32).toString('base64url');
}

function assertOperationAttemptId(value: string): void {
  if (!/^[A-Za-z0-9_-]{43}$/.test(value)) {
    throw new TypeError('member session operation attemptId is malformed');
  }
}

function assertProofToken(proofToken: string): void {
  if (proofToken.length < 20 || proofToken.length > 8192) {
    throw new TypeError('provider proof must contain from 20 through 8192 characters');
  }
}

function hashProof(proofToken: string): string {
  assertProofToken(proofToken);
  return createHash('sha256')
    .update('xkova:member-provider-proof:v1\0')
    .update(proofToken)
    .digest('hex');
}

function hashProofExchangeId(exchangeId: string): string {
  assertOpaqueReference(exchangeId);
  return createHash('sha256')
    .update('xkova:member-proof-exchange:v1\0')
    .update(exchangeId)
    .digest('hex');
}

function assertExactProofNonce(proofToken: string, expectedNonce: string): void {
  try {
    const parts = proofToken.split('.');
    if (parts.length !== 3 || !parts[1]) throw new Error('invalid JWT');
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      nonce?: unknown;
    };
    if (typeof payload.nonce !== 'string') throw new Error('missing nonce');
    const expected = Buffer.from(expectedNonce, 'utf8');
    const actual = Buffer.from(payload.nonce, 'utf8');
    if (actual.byteLength !== expected.byteLength || !timingSafeEqual(actual, expected)) {
      throw new Error('nonce mismatch');
    }
  } catch {
    throw new XKOVAMemberAuthorizationTerminalError(
      'proof_nonce_mismatch',
      'provider proof nonce does not match the exact authorization transaction',
    );
  }
}

function hashProviderCode(value: string): string {
  if (value.length === 0 || value.length > 4096) {
    throw new TypeError('member authorization code has an invalid length');
  }
  return createHash('sha256').update('xkova:member-provider-code:v1\0').update(value).digest('hex');
}

function assertHostedAuthorizationResultCode(value: string): void {
  if (!/^[A-Za-z0-9_-]{43}$/.test(value)) {
    throw new TypeError('member Hosted authorization result code is malformed');
  }
}

function assertAccountCenterStartIntent(
  value: string,
): asserts value is XKOVAAccountCenterStartIntent {
  if (!new Set(['security', 'sessions', 'wallet_readiness']).has(value)) {
    throw new TypeError('Account Center intent is unsupported');
  }
}

function assertMemberAction(
  resourceType: string,
  action: string,
): asserts resourceType is XKOVAMemberActionResourceType {
  const allowed: Record<XKOVAMemberActionResourceType, readonly XKOVAMemberActionName[]> = {
    payment: ['sign'],
    escrow: ['create', 'cancel'],
    approval_request: ['attest'],
  };
  if (
    !Object.prototype.hasOwnProperty.call(allowed, resourceType) ||
    !allowed[resourceType as XKOVAMemberActionResourceType].includes(
      action as XKOVAMemberActionName,
    )
  ) {
    throw new TypeError('member action resource and action are unsupported');
  }
}

function constantTimeStringEqual(left: string, right: string): boolean {
  const leftBytes = Buffer.from(left, 'utf8');
  const rightBytes = Buffer.from(right, 'utf8');
  return leftBytes.byteLength === rightBytes.byteLength && timingSafeEqual(leftBytes, rightBytes);
}

function memberBffClientFingerprint(input: {
  readonly apiBaseUrl: string;
  readonly apiKey: string;
  readonly publishableKey: string;
}): string {
  return createHash('sha256')
    .update('xkova:member-bff-client:v1\0')
    .update(input.apiBaseUrl)
    .update('\0')
    .update(input.apiKey)
    .update('\0')
    .update(input.publishableKey)
    .digest('base64url');
}

function assertMemberBffClientFingerprint(stored: string, expected: string): void {
  if (!/^[A-Za-z0-9_-]{43}$/.test(stored) || !constantTimeStringEqual(stored, expected)) {
    throw new Error('member BFF transaction belongs to a different client application');
  }
}

function assertPositiveInteger(value: number, label: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new TypeError(`${label} must be a positive integer`);
  }
}

function hashOpaque(value: string): string {
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(value)) {
    throw new TypeError('member authorization state is malformed');
  }
  return createHash('sha256')
    .update('xkova:member-authorization-state:v1\0')
    .update(value)
    .digest('hex');
}

function csrfSecret(value: string | Uint8Array): Uint8Array {
  const bytes = typeof value === 'string' ? Buffer.from(value, 'utf8') : value;
  if (bytes.byteLength < 32) throw new TypeError('member CSRF secret must be at least 32 bytes');
  return bytes;
}

function isTerminalSessionError(error: unknown): boolean {
  return isXKOVAMemberSessionTerminalError(error);
}

function isAlreadyRevokedSessionError(error: unknown): boolean {
  return (
    error instanceof XKOVAApiError &&
    error.status === 401 &&
    error.code === 'member_auth_session_revoked'
  );
}

function isAmbiguousTransportFailure(error: unknown): boolean {
  return !(error instanceof XKOVAApiError) || error.status >= 500;
}
