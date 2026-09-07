import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

import { XKOVAApiError } from './errors';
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
import { generateIdempotencyKey } from './idempotency';
import {
  signXKOVARequest,
  validateXKOVARequestSigner,
  xkovaContentDigest,
  type XKOVARequestSigner,
} from './request-signing';

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

type XKOVAMemberBffOperationId =
  | 'admitMemberAuthSandboxDemo'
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
  | 'memberAuthSignOut';

const COMPLETED_AUTHORIZATION_RECOVERY_MS = 5 * 60 * 1000;
const HOSTED_AUTHORIZATION_MAX_TTL_MS = 10 * 60 * 1000;
const PROVIDER_ASSERTION_AUTHORIZATION_TTL_MS = 5 * 60 * 1000;

export type XKOVAMemberProofKind = 'xkova_hosted' | 'oidc' | 'signed_launch';
export type XKOVAMemberProofBindingMode = 'authorization_nonce' | 'server_assertion_jti';
export type XKOVAAccountCenterIntent = 'security' | 'sessions' | 'wallet_readiness' | 'action';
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
}

/**
 * `runExclusive` must serialize refresh and logout for the same reference
 * across all BFF instances. Use a database transaction or distributed lock;
 * a process-local mutex cannot coordinate multiple instances.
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
        | { readonly method: 'hosted_passkey' }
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

export type XKOVAMemberActionAuthorizationStart =
  | {
      readonly authorizationMethod: 'hosted_passkey';
      readonly authorizationUrl: string;
      readonly state: string;
      readonly expiresAt: string;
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
 * Keep provider proofs and XKOVA sessions on the server. Your application
 * handles the provider's sign-in UI and passes the resulting proof here.
 */
export class XKOVAMemberBffClient {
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
   * Available only to sandbox applications enabled for demo sign-in. The stored
   * Hosted transaction determines the demo account and callback. An uncertain
   * response preserves the key so a retry recovers the same reservation.
   * Complete the returned callback using
   * completeHostedAuthorization and the original browser flow cookie.
   */
  async completeSandboxDemoAuthorization<TApplicationData>(input: {
    readonly state: string;
    readonly transactionStore: XKOVAMemberAuthorizationTransactionStore<TApplicationData>;
  }): Promise<{ readonly callbackUrl: string; readonly expiresAt: string }> {
    if (
      !this.options.apiKey.startsWith('xkv_test_') ||
      !this.options.publishableKey.startsWith('xkova_pk_sandbox_')
    ) {
      throw new XKOVAMemberAuthorizationTerminalError(
        'provider_rejected',
        'Demo admission requires a sandbox application',
      );
    }
    const stateHash = hashOpaque(input.state);
    return input.transactionStore.runExclusive(stateHash, async () => {
      const transaction = await input.transactionStore.get(stateHash);
      if (!transaction || transaction.expiresAt <= Date.now()) {
        throw new XKOVAMemberAuthorizationTerminalError(
          'transaction_unavailable',
          'Demo admission requires an active Hosted transaction',
        );
      }
      assertMemberBffClientFingerprint(transaction.clientFingerprint, this.clientFingerprint);
      if (
        transaction.status !== 'pending' ||
        transaction.completionMode !== 'hosted_result_code' ||
        !transaction.authorizationUrl
      ) {
        throw new XKOVAMemberAuthorizationTerminalError(
          'transaction_unavailable',
          'Demo admission requires a completed Hosted start',
        );
      }
      const authorization = new URL(normalizeHostedAuthorizationUrl(transaction.authorizationUrl));
      const capability = authorization.searchParams.get('transaction');
      if (
        !/^\/authorize\/?$/.test(authorization.pathname) ||
        !capability ||
        !/^[A-Za-z0-9_-]{43}$/.test(capability)
      ) {
        throw new XKOVAMemberAuthorizationTerminalError(
          'transaction_unavailable',
          'Demo admission capability is invalid',
        );
      }
      const value = await this.postJson<'admitMemberAuthSandboxDemo'>(
        '/member-auth/hosted/authorizations/sandbox-demo',
        { transaction: capability },
        undefined,
        `sandbox-demo-${stateHash}`,
      );
      const body = requireObject(value, 'Sandbox demo admission');
      const { expiresAt } = boundedAuthorizationExpiry(
        body,
        transaction.expiresAt,
        'Sandbox demo admission',
      );
      const callback = new URL(requireString(body, 'redirect_url', 'Sandbox demo admission'));
      const code = callback.searchParams.get('code');
      if (
        !sameCallback(callback, new URL(transaction.redirectUri)) ||
        callback.searchParams.getAll('state').length !== 1 ||
        callback.searchParams.get('state') !== input.state ||
        callback.searchParams.getAll('code').length !== 1 ||
        !code ||
        callback.searchParams.has('error')
      ) {
        throw new Error('Sandbox demo admission returned the wrong callback binding');
      }
      assertHostedAuthorizationResultCode(code);
      return { callbackUrl: callback.toString(), expiresAt };
    });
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
    readonly intent: XKOVAAccountCenterIntent;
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
    assertAccountCenterIntent(input.intent);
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
   */
  async beginMemberAction<TApplicationData>(input: {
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
  }): Promise<XKOVAMemberActionAuthorizationStart> {
    assertMemberAction(input.resourceType, input.action);
    if (input.resourceId.length === 0 || input.resourceId.length > 80) {
      throw new TypeError('member action resourceId must contain from 1 through 80 characters');
    }
    const browserOrigin = normalizeBrowserOrigin(input.browserOrigin);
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
        exchangeAttemptId: generateXKOVAMemberOperationAttemptId(),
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
          },
          memberSession.sessionId,
        );
        const object = requireObject(value, 'member action authorization start');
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
        if (method === 'hosted_passkey') {
          const authorizationUrl = normalizeHostedAuthorizationUrl(
            requireString(object, 'authorization_url', 'member action authorization start'),
          );
          await input.transactionStore.replace(stateHash, {
            ...transaction,
            actionAuthorization: { method: 'hosted_passkey' },
            expiresAt: expiresAtMillis,
          });
          return {
            authorizationMethod: 'hosted_passkey',
            authorizationUrl,
            state,
            expiresAt,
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
      initial.actionAuthorization?.method === 'hosted_passkey'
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

  async completeAuthorizationCallback<TApplicationData>(input: {
    readonly callbackUrl: string;
    /** Exact state recovered from the initiating browser's flow cookie. */
    readonly expectedState: string;
    readonly transactionStore: XKOVAMemberAuthorizationTransactionStore<TApplicationData>;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly exchangeProviderCode: (
      input: XKOVAMemberProviderCodeExchangeInput,
    ) => XKOVAMemberProviderCodeExchangeResult | Promise<XKOVAMemberProviderCodeExchangeResult>;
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
      const established = await this.persistSessionWithAttempt({
        proofToken,
        attemptId: transaction.exchangeAttemptId,
        reference: transaction.sessionReference,
        sessionStore: input.sessionStore,
        applicationData,
        applicationExpiresAt,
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

  async resolveSession<TApplicationData>(input: {
    readonly reference: string;
    readonly sessionStore: XKOVAMemberSessionStore<TApplicationData>;
    readonly refreshSkewSeconds?: number;
    /** Defaults true, which checks revocation, idle expiry, and policy changes. */
    readonly validateWithXkova?: boolean;
  }): Promise<StoredXKOVAMemberSession<TApplicationData> | null> {
    assertOpaqueReference(input.reference);
    const skew = input.refreshSkewSeconds ?? 60;
    assertPositiveInteger(skew, 'refreshSkewSeconds');
    return input.sessionStore.runExclusive(input.reference, async () => {
      const current = await input.sessionStore.get(input.reference);
      if (!current) return null;
      if (current.applicationExpiresAt <= Date.now()) {
        await input.sessionStore.delete(input.reference);
        return null;
      }
      try {
        let active = current;
        if (current.expiresAt <= Date.now() + skew * 1000) {
          const attemptId =
            current.pendingRefreshAttemptId ?? generateXKOVAMemberOperationAttemptId();
          if (current.pendingRefreshAttemptId === undefined) {
            active = { ...current, pendingRefreshAttemptId: attemptId };
            await input.sessionStore.replace(input.reference, active);
          }
          const rotated = await this.refresh(current.refreshToken, { attemptId });
          const { pendingRefreshAttemptId: _completed, ...withoutPending } = active;
          active = {
            ...withoutPending,
            ...rotated,
          };
          await input.sessionStore.replace(input.reference, active);
        }
        if (input.validateWithXkova !== false) {
          const context = await this.getSession(active.sessionId);
          if (
            context.accountHolderId !== active.accountHolderId ||
            context.providerSubject !== active.providerSubject
          ) {
            throw new Error('XKOVA member context changed for an active session');
          }
          if (context.expiresAt !== active.expiresAt) {
            active = { ...active, expiresAt: context.expiresAt };
            await input.sessionStore.replace(input.reference, active);
          }
        }
        return active;
      } catch (error) {
        if (isTerminalSessionError(error)) {
          await input.sessionStore.delete(input.reference);
          return null;
        }
        throw error;
      }
    });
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
  }): Promise<EstablishedXKOVAMemberSession<TApplicationData>> {
    assertOpaqueReference(input.reference);
    assertOperationAttemptId(input.attemptId);
    const applicationExpiresAt =
      input.applicationExpiresAt ??
      Date.now() + (input.applicationSessionSeconds ?? 30 * 24 * 60 * 60) * 1000;
    const material = await this.exchangeProof(input.proofToken, {
      attemptId: input.attemptId,
    });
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
  ): Promise<unknown> {
    const idempotencyKey = generateIdempotencyKey();
    try {
      return await this.postJson<TOperation>(path, body, sessionId, idempotencyKey);
    } catch (error) {
      if (!isAmbiguousTransportFailure(error)) throw error;
      return this.postJson<TOperation>(path, body, sessionId, idempotencyKey);
    }
  }

  private getJson<_TOperation extends XKOVAMemberBffOperationId>(
    path: `/${string}`,
    sessionId: string,
  ): Promise<unknown> {
    return this.requestJson<unknown>({ method: 'GET', path, sessionId });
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
    if (typeof expiresIn !== 'number' || !Number.isInteger(expiresIn) || expiresIn <= 0) {
      throw new Error(`XKOVA member ${operation} returned an invalid expiry`);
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

/** Only confirmed admission rejections may release a customer's pending demo reservation. */
export function isDefinitiveXKOVASandboxDemoAdmissionFailure(error: unknown): boolean {
  return (
    error instanceof XKOVAMemberAuthorizationTerminalError ||
    (error instanceof XKOVAApiError &&
      (error.status < 500 ||
        error.code === 'demo_persona_unavailable' ||
        error.code === 'demo_login_disabled'))
  );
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
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost')) {
    throw new TypeError('XKOVA member BFF baseUrl must use HTTPS or localhost HTTP');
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
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost')) {
    throw new TypeError('member authorization redirectUri must use HTTPS or localhost HTTP');
  }
  return url.toString();
}

function normalizeBrowserOrigin(value: string): string {
  const url = new URL(value);
  if (
    url.origin !== value ||
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost'))
  ) {
    throw new TypeError(
      'member authorization browserOrigin must be an exact HTTPS or localhost origin',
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
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost'))
  ) {
    throw new TypeError('member action applicationReturnUri must use the exact browser origin');
  }
  return url.toString();
}

function normalizeHostedAuthorizationUrl(value: string): string {
  const url = new URL(value);
  if (
    url.username ||
    url.password ||
    url.hash ||
    (url.protocol !== 'https:' &&
      !(url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1')))
  ) {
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

function assertAccountCenterIntent(value: string): asserts value is XKOVAAccountCenterIntent {
  if (!new Set(['security', 'sessions', 'wallet_readiness', 'action']).has(value)) {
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
  return (
    error instanceof XKOVAApiError &&
    new Set([
      'member_auth_session_revoked',
      'member_auth_refresh_replay_detected',
      'member_auth_account_holder_inactive',
      'member_auth_token_invalid',
      'member_auth_token_expired',
    ]).has(error.code)
  );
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
