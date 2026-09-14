import { MemberBffError } from './errors';
import type * as Business from './business-types';
import type {
  AccountCenterHandoffInput,
  AccountCenterHandoffResponse,
  MemberAuthLaunchInput,
  MemberAuthLaunchResponse,
  MemberActionLaunchInput,
  MemberActionLaunchResponse,
  MemberActionReadiness,
  MemberBalance,
  MemberConsent,
  MemberDataExport,
  MemberEnrollmentProjection,
  MemberProfileProjection,
  MemberSessionProjection,
  MemberTransactionPage,
  MemberVerificationProjection,
  MemberWallet,
  MemberWalletProvisioning,
  MemberWalletReadiness,
} from './types';

export interface MemberBffEndpoints {
  readonly authLaunch: string;
  readonly session: string;
  readonly csrf: string;
  readonly signOut: string;
  readonly enrollment: string;
  readonly profile: string;
  readonly avatar: string;
  readonly balances: string;
  readonly transactions: string;
  readonly consents: string;
  readonly dataExports: string;
  readonly verification: string;
  readonly wallets: string;
  readonly walletReadiness: string;
  readonly actionReadiness: string;
  readonly walletProvision: string;
  readonly accountCenterHandoff: string;
  readonly memberActionLaunch: string;
  readonly recipientContext: string;
  readonly contacts: string;
  readonly paymentQuote: string;
  readonly actionDrafts: string;
  readonly payments: string;
  readonly paymentRequestCreate: string;
  readonly paymentRequests: string;
  readonly paymentRequestInbox: string;
  readonly deposits: string;
  readonly withdrawalFinalize: string;
  readonly withdrawals: string;
  readonly savingsBalance: string;
  readonly checkingBalance: string;
  readonly bankTransfers: string;
  readonly bankTransferCreate: string;
  readonly digitalBalances: string;
  readonly paymentActivity: string;
  readonly consentState: string;
  readonly verificationContext: string;
  readonly receiveQr: string;
}

const DEFAULT_ENDPOINTS: MemberBffEndpoints = {
  authLaunch: '/auth/launch',
  session: '/auth/session',
  csrf: '/auth/csrf',
  signOut: '/auth/logout',
  enrollment: '/enrollment',
  profile: '/profile',
  avatar: '/profile/avatar',
  balances: '/balances',
  transactions: '/transactions',
  consents: '/consents',
  dataExports: '/data-exports',
  verification: '/verification',
  wallets: '/wallets',
  walletReadiness: '/wallets/readiness',
  actionReadiness: '/actions/readiness',
  walletProvision: '/wallets/provision',
  accountCenterHandoff: '/account-center/handoff',
  memberActionLaunch: '/actions/authorize',
  recipientContext: '/recipient-context',
  contacts: '/contacts',
  paymentQuote: '/payments/quote',
  actionDrafts: '/member-actions/drafts',
  payments: '/payments',
  paymentRequestCreate: '/payment-requests/create',
  paymentRequests: '/payment-requests',
  paymentRequestInbox: '/payment-requests/inbox',
  deposits: '/deposits',
  withdrawalFinalize: '/withdrawals/finalize',
  withdrawals: '/withdrawals',
  savingsBalance: '/bank/savings',
  checkingBalance: '/bank/checking',
  bankTransfers: '/bank/transfers',
  bankTransferCreate: '/bank/transfers',
  digitalBalances: '/digital-balances',
  paymentActivity: '/payment-activity',
  consentState: '/consent-state',
  verificationContext: '/verification-context',
  receiveQr: '/receive-qr',
};

export interface MemberRequestOptions {
  readonly signal?: AbortSignal;
}
export interface MemberPollOptions<T> extends MemberRequestOptions {
  /** Read-only status checks. No mutation is repeated by a poll. */
  readonly timeoutMs?: number;
  readonly intervalMs?: number;
  readonly onUpdate?: (value: T) => void;
}

export interface MemberClientOptions {
  /** Same-origin path only. Absolute or protocol-relative URLs are rejected. */
  readonly basePath?: string;
  readonly fetch?: typeof globalThis.fetch;
  readonly endpoints?: Partial<MemberBffEndpoints>;
}

/** Browser client for self-scoped customer BFF routes. */
export class MemberClient {
  private readonly basePath: string;
  private readonly fetcher: typeof globalThis.fetch;
  private readonly endpoints: MemberBffEndpoints;
  private csrf: { readonly token: string; readonly expiresAt: number } | null = null;
  private csrfRequest: Promise<string> | null = null;

  constructor(options: MemberClientOptions = {}) {
    this.basePath = normalizeBasePath(options.basePath ?? '/api/member');
    this.fetcher = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.endpoints = { ...DEFAULT_ENDPOINTS, ...options.endpoints };
    for (const endpoint of Object.values(this.endpoints)) assertRelativePath(endpoint);
  }

  launchAuth(input: MemberAuthLaunchInput): Promise<MemberAuthLaunchResponse> {
    assertRelativePath(input.return_path);
    return this.json('POST', this.endpoints.authLaunch, input);
  }

  async getSession(): Promise<MemberSessionProjection | null> {
    try {
      return await this.json('GET', this.endpoints.session);
    } catch (err) {
      if (err instanceof MemberBffError && err.status === 401) return null;
      throw err;
    }
  }

  async signOut(): Promise<void> {
    await this.json('POST', this.endpoints.signOut, { scope: 'session' });
    this.csrf = null;
  }

  getEnrollment(options?: MemberRequestOptions): Promise<MemberEnrollmentProjection> {
    return this.json('GET', this.endpoints.enrollment, undefined, options);
  }

  acceptEnrollment(
    input: { readonly terms_version: string },
    options?: MemberRequestOptions,
  ): Promise<MemberEnrollmentProjection> {
    return this.json('POST', this.endpoints.enrollment, input, options);
  }

  getProfile(): Promise<MemberProfileProjection> {
    return this.json('GET', this.endpoints.profile);
  }

  getAvatar(): Promise<{ readonly url: string | null }> {
    return this.json('GET', this.endpoints.avatar);
  }

  uploadAvatar(body: Blob): Promise<{ readonly url: string | null }> {
    return this.json('POST', this.endpoints.avatar, body);
  }

  async deleteAvatar(): Promise<void> {
    await this.json('DELETE', this.endpoints.avatar);
  }

  getBalances(): Promise<{ readonly data: readonly MemberBalance[] }> {
    return this.json('GET', this.endpoints.balances);
  }

  listTransactions(
    input: {
      readonly cursor?: string;
      readonly limit?: number;
    } = {},
  ): Promise<MemberTransactionPage> {
    const query = new URLSearchParams();
    if (input.cursor !== undefined) query.set('cursor', input.cursor);
    if (input.limit !== undefined) query.set('limit', String(input.limit));
    const suffix = query.size > 0 ? `?${query.toString()}` : '';
    return this.json('GET', `${this.endpoints.transactions}${suffix}`);
  }

  listConsents(): Promise<{ readonly data: readonly MemberConsent[] }> {
    return this.json('GET', this.endpoints.consents);
  }

  updateConsent(input: {
    readonly consent_id: string;
    readonly status: 'granted' | 'denied' | 'withdrawn';
  }): Promise<MemberConsent> {
    return this.json('POST', this.endpoints.consents, input);
  }

  requestDataExport(): Promise<MemberDataExport> {
    return this.json('POST', this.endpoints.dataExports, {});
  }

  listDataExports(): Promise<{ readonly data: readonly MemberDataExport[] }> {
    return this.json('GET', this.endpoints.dataExports);
  }

  getVerification(): Promise<MemberVerificationProjection> {
    return this.json('GET', this.endpoints.verification);
  }

  startVerification(): Promise<MemberVerificationProjection> {
    return this.json('POST', this.endpoints.verification, {});
  }

  listWallets(): Promise<{ readonly data: readonly MemberWallet[] }> {
    return this.json('GET', this.endpoints.wallets);
  }

  getWalletReadiness(options?: MemberRequestOptions): Promise<MemberWalletReadiness> {
    return this.json('GET', this.endpoints.walletReadiness, undefined, options);
  }

  getActionReadiness(options?: MemberRequestOptions): Promise<MemberActionReadiness> {
    return this.json('GET', this.endpoints.actionReadiness, undefined, options);
  }

  ensureWalletProvisioning(options?: MemberRequestOptions): Promise<MemberWalletProvisioning> {
    return this.json('POST', this.endpoints.walletProvision, undefined, options);
  }

  createAccountCenterHandoff(
    input: AccountCenterHandoffInput,
  ): Promise<AccountCenterHandoffResponse> {
    if (!new Set(['security', 'sessions', 'wallet_readiness']).has(input.intent)) {
      throw new TypeError('Account Center intent is unsupported');
    }
    assertRelativePath(input.return_path);
    return this.json('POST', this.endpoints.accountCenterHandoff, input);
  }

  beginMemberAction(input: MemberActionLaunchInput): Promise<MemberActionLaunchResponse> {
    if (!isSupportedMemberAction(input.resource_type, input.action)) {
      throw new TypeError('Member action resource and action are unsupported');
    }
    assertRelativePath(input.return_path);
    return this.json('POST', this.endpoints.memberActionLaunch, input);
  }

  getRecipientContext(options?: MemberRequestOptions): Promise<Business.MemberRecipientContext> {
    return this.json('GET', this.endpoints.recipientContext, undefined, options);
  }
  listContacts(options?: MemberRequestOptions): Promise<{ data: Business.MemberContact[] }> {
    return this.json('GET', this.endpoints.contacts, undefined, options);
  }
  createContact(input: Business.MemberContactInput): Promise<Business.MemberContact> {
    return this.json('POST', this.endpoints.contacts, input);
  }
  async deleteContact(id: string): Promise<void> {
    await this.json('DELETE', `${this.endpoints.contacts}/${resourceId(id)}`);
  }
  quotePayment(input: Business.MemberPaymentInput): Promise<Business.MemberPaymentQuote> {
    return this.json('POST', this.endpoints.paymentQuote, input);
  }
  saveActionDraft(
    reference: string,
    input: Business.MemberActionDraftInput,
  ): Promise<Business.MemberActionDraft> {
    return this.json('POST', this.endpoints.actionDrafts, {
      ...input,
      reference: actionReference(reference),
    });
  }
  getActionDraft(
    reference: string,
    options?: MemberRequestOptions,
  ): Promise<Business.MemberActionDraft> {
    return this.json(
      'GET',
      `${this.endpoints.actionDrafts}/${actionReference(reference)}`,
      undefined,
      options,
    );
  }
  authorizeActionDraft(reference: string): Promise<Business.MemberDraftAuthorization> {
    return this.json(
      'POST',
      `${this.endpoints.actionDrafts}/${actionReference(reference)}/authorize`,
    );
  }
  getPayment(id: string, options?: MemberRequestOptions): Promise<Business.MemberPaymentStatus> {
    return this.json('GET', `${this.endpoints.payments}/${resourceId(id)}`, undefined, options);
  }
  getPaymentRecovery(
    id: string,
    options?: MemberRequestOptions,
  ): Promise<Business.MemberPaymentRecovery> {
    return this.json(
      'GET',
      `${this.endpoints.payments}/${resourceId(id)}/recovery`,
      undefined,
      options,
    );
  }
  continuePayment(id: string): Promise<Business.MemberDraftAuthorization> {
    return this.json('POST', `${this.endpoints.payments}/${resourceId(id)}/continue`);
  }
  cancelPayment(id: string): Promise<Business.MemberPaymentRecovery> {
    return this.json('POST', `${this.endpoints.payments}/${resourceId(id)}/cancel`);
  }
  createPaymentRequest(
    input: Business.MemberPaymentRequestInput,
  ): Promise<Business.MemberPaymentRequest> {
    return this.json('POST', this.endpoints.paymentRequestCreate, input);
  }
  getPaymentRequestInbox(): Promise<{
    incoming: Business.MemberPaymentRequest[];
    sent: Business.MemberPaymentRequest[];
  }> {
    return this.json('GET', this.endpoints.paymentRequestInbox);
  }
  async declinePaymentRequest(id: string, input: { reason?: string } = {}): Promise<void> {
    await this.json('POST', `${this.endpoints.paymentRequests}/${resourceId(id)}/decline`, input);
  }
  createDeposit(input: {
    amount: string;
    /** Bank account the fiat leaves; the application decides its default. */
    source?: Business.MemberBankAccountType;
    scenario?: Business.MemberSandboxDepositScenario;
  }): Promise<Business.MemberFundingRequest> {
    return this.json('POST', this.endpoints.deposits, input);
  }
  getDeposit(id: string, options?: MemberRequestOptions): Promise<Business.MemberFundingRequest> {
    return this.json('GET', `${this.endpoints.deposits}/${resourceId(id)}`, undefined, options);
  }
  finalizeWithdrawal(
    input: { payment_id: string; destination?: Business.MemberBankAccountType },
    options?: MemberRequestOptions,
  ): Promise<Business.MemberWithdrawalSettlement> {
    return this.json('POST', this.endpoints.withdrawalFinalize, input, options);
  }
  getWithdrawal(
    id: string,
    options?: MemberRequestOptions,
  ): Promise<Business.MemberWithdrawalSettlement> {
    return this.json('GET', `${this.endpoints.withdrawals}/${resourceId(id)}`, undefined, options);
  }
  waitForWalletReadiness(
    options: MemberPollOptions<MemberWalletReadiness> = {},
  ): Promise<MemberWalletReadiness> {
    return pollStatus(
      (control) => this.getWalletReadiness(control),
      (row) => row.status === 'ready',
      options,
    );
  }
  waitForPayment(
    id: string,
    options: MemberPollOptions<Business.MemberPaymentStatus> = {},
  ): Promise<Business.MemberPaymentStatus> {
    return pollStatus(
      async (control) => exactOperation(id, await this.getPayment(id, control)),
      (row) => row.status_canonical === 'success' || row.status_canonical === 'failed',
      options,
    );
  }
  waitForDeposit(
    id: string,
    options: MemberPollOptions<Business.MemberFundingRequest> = {},
  ): Promise<Business.MemberFundingRequest> {
    return pollStatus(
      async (control) => exactOperation(id, await this.getDeposit(id, control)),
      (row) => row.state === 'settled' || row.state === 'failed',
      options,
    );
  }
  waitForWithdrawal(
    id: string,
    options: MemberPollOptions<Business.MemberWithdrawalSettlement> = {},
  ): Promise<Business.MemberWithdrawalSettlement> {
    return pollStatus(
      async (control) => exactOperation(id, await this.getWithdrawal(id, control)),
      (row) => row.state === 'settled' || row.state === 'failed',
      options,
    );
  }
  /** Confirm the signed transfer before requesting settlement once, then read the exact off-ramp. */
  async completeWithdrawal(
    paymentId: string,
    options: MemberRequestOptions & {
      /** Bank account the fiat lands in; the application decides its default. */
      destination?: Business.MemberBankAccountType;
      onPhase?: (phase: 'confirming' | 'crediting') => void;
    } = {},
  ): Promise<Business.MemberWithdrawalSettlement> {
    options.onPhase?.('confirming');
    const payment = await this.waitForPayment(paymentId, options);
    if (payment.status_canonical !== 'success')
      throw new MemberBffError({
        message: 'The withdrawal transfer failed.',
        status: 422,
        code: payment.failure_reason_code ?? 'transfer_failed',
      });
    options.signal?.throwIfAborted();
    options.onPhase?.('crediting');
    const operation = await this.finalizeWithdrawal(
      {
        payment_id: paymentId,
        ...(options.destination !== undefined && { destination: options.destination }),
      },
      options,
    );
    const result =
      operation.state === 'settled' || operation.state === 'failed'
        ? operation
        : await this.waitForWithdrawal(operation.id, options);
    if (result.state !== 'settled')
      throw new MemberBffError({
        message:
          'The withdrawal has not settled. Check the operation status before taking further action.',
        status: 422,
        code: result.failure_reason_code ?? 'settlement_failed',
      });
    return result;
  }
  getSavingsBalance(options?: MemberRequestOptions): Promise<Business.MemberBankBalance> {
    return this.json('GET', this.endpoints.savingsBalance, undefined, options);
  }
  getCheckingBalance(options?: MemberRequestOptions): Promise<Business.MemberBankBalance> {
    return this.json('GET', this.endpoints.checkingBalance, undefined, options);
  }
  listBankTransfers(
    options?: MemberRequestOptions,
  ): Promise<{ data: Business.MemberBankTransfer[] }> {
    return this.json('GET', this.endpoints.bankTransfers, undefined, options);
  }
  createBankTransfer(input: {
    direction: 'savings_to_checking' | 'checking_to_savings';
    amount: string;
  }): Promise<{ transfer_ref: string; status: string }> {
    return this.json('POST', this.endpoints.bankTransferCreate, input);
  }
  getDigitalBalances(
    options?: MemberRequestOptions,
  ): Promise<{ balances: Business.MemberDigitalBalance[] }> {
    return this.json('GET', this.endpoints.digitalBalances, undefined, options);
  }
  listPaymentActivity(
    input: { limit?: number } = {},
    options?: MemberRequestOptions,
  ): Promise<{ data: Business.MemberPaymentActivity[] }> {
    const suffix = input.limit === undefined ? '' : `?limit=${encodeURIComponent(input.limit)}`;
    return this.json('GET', `${this.endpoints.paymentActivity}${suffix}`, undefined, options);
  }
  getConsentState(): Promise<Business.MemberConsentState> {
    return this.json('GET', this.endpoints.consentState);
  }
  acceptConsents(input: Business.MemberConsentAcceptance): Promise<Business.MemberConsentState> {
    return this.json('POST', this.endpoints.consentState, input);
  }
  getVerificationContext(
    options?: MemberRequestOptions,
  ): Promise<Business.MemberVerificationContext> {
    return this.json('GET', this.endpoints.verificationContext, undefined, options);
  }
  generateReceiveQr(
    input: { amount?: string; memo?: string } = {},
  ): Promise<{ uri: string; png_data_url: string }> {
    return this.json('POST', this.endpoints.receiveQr, input);
  }

  private async json<T>(
    method: 'GET' | 'POST' | 'DELETE',
    endpoint: string,
    body?: unknown,
    options?: MemberRequestOptions,
  ): Promise<T> {
    assertRelativePath(endpoint);
    options?.signal?.throwIfAborted();
    const isBlob = typeof Blob !== 'undefined' && body instanceof Blob;
    const csrfToken =
      method !== 'GET' && endpoint !== this.endpoints.authLaunch ? await this.getCsrfToken() : null;
    options?.signal?.throwIfAborted();
    const response = await this.fetchResponse(`${this.basePath}${endpoint}`, {
      method,
      ...(options?.signal && { signal: options.signal }),
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      headers: {
        'x-xkova-member-request': '1',
        ...(csrfToken !== null && { 'x-xkova-member-csrf': csrfToken }),
        ...(body !== undefined && !isBlob && { 'content-type': 'application/json' }),
        ...(isBlob && body.type.length > 0 && { 'content-type': body.type }),
      },
      ...(body !== undefined && {
        body: isBlob ? body : JSON.stringify(body),
      }),
    });
    if (!response.ok) throw await toMemberBffError(response);
    if (response.status === 204) return undefined as T;
    try {
      return (await response.json()) as T;
    } catch {
      throw new MemberBffError({
        message: 'The application returned an invalid response.',
        status: 502,
        code: 'invalid_response',
      });
    }
  }

  private async fetchResponse(url: string, init: RequestInit): Promise<Response> {
    const timeout = AbortSignal.timeout(30_000);
    const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
    try {
      return await this.fetcher(url, { ...init, signal });
    } catch (error) {
      if (init.signal?.aborted) throw error;
      throw new MemberBffError({
        message:
          'The application could not be reached. The operation outcome is unknown; check its status before submitting again.',
        status: 0,
        code: timeout.aborted ? 'request_timeout' : 'network_error',
      });
    }
  }

  private async getCsrfToken(): Promise<string> {
    const now = Date.now();
    if (this.csrf && this.csrf.expiresAt > now + 5_000) return this.csrf.token;
    if (this.csrfRequest) return this.csrfRequest;
    this.csrfRequest = this.fetchCsrfToken();
    try {
      return await this.csrfRequest;
    } finally {
      this.csrfRequest = null;
    }
  }

  private async fetchCsrfToken(): Promise<string> {
    const response = await this.fetchResponse(`${this.basePath}${this.endpoints.csrf}`, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      headers: { 'x-xkova-member-request': '1' },
    });
    if (!response.ok) throw await toMemberBffError(response);
    const body = (await response.json()) as {
      csrf_token?: unknown;
      expires_at?: unknown;
    };
    const tokenMatch =
      typeof body.csrf_token === 'string'
        ? /^xkv1\.(\d+)\.[A-Za-z0-9_-]{22,}\.[A-Za-z0-9_-]{43}$/.exec(body.csrf_token)
        : null;
    if (typeof body.csrf_token !== 'string' || !tokenMatch || typeof body.expires_at !== 'string') {
      throw new MemberBffError({
        message: 'member BFF returned an invalid CSRF projection',
        status: 502,
        code: null,
        correlationId: null,
      });
    }
    const expiresAt = Date.parse(body.expires_at);
    const now = Date.now();
    const tokenExpiresAt = Number(tokenMatch[1]) * 1_000;
    if (
      !Number.isFinite(expiresAt) ||
      expiresAt <= now ||
      expiresAt > now + 24 * 60 * 60 * 1_000 ||
      tokenExpiresAt !== Math.floor(expiresAt / 1_000) * 1_000
    ) {
      throw new MemberBffError({
        message: 'member BFF returned an expired CSRF projection',
        status: 502,
        code: null,
        correlationId: null,
      });
    }
    this.csrf = { token: body.csrf_token, expiresAt };
    return body.csrf_token;
  }
}

type ForbiddenRawWalletAuthorityMethods =
  | 'issueWalletDerivationChallenge'
  | 'getWalletDerivationCredential'
  | 'registerWallet';
type Assert<T extends true> = T;
type MemberClientHasNoRawWalletAuthority = Assert<
  Extract<keyof MemberClient, ForbiddenRawWalletAuthorityMethods> extends never ? true : false
>;

export function createMemberClient(options: MemberClientOptions = {}): MemberClient {
  return new MemberClient(options);
}

function normalizeBasePath(input: string): string {
  assertRelativePath(input);
  if (input.includes('?')) throw new TypeError('Member BFF base path cannot contain a query');
  if (input === '/') return '';
  return input.endsWith('/') ? input.slice(0, -1) : input;
}

function assertRelativePath(value: string): void {
  if (
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('://') ||
    /[\\\u0000-\u0020#]/u.test(value)
  ) {
    throw new TypeError('@xkova/browser BFF URLs must be same-origin paths');
  }
}

function resourceId(value: string): string {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(value)) throw new TypeError('Invalid member resource ID');
  return encodeURIComponent(value);
}

function isSupportedMemberAction(resourceType: string, action: string): boolean {
  return (
    (resourceType === 'payment' && action === 'sign') ||
    (resourceType === 'escrow' && (action === 'create' || action === 'cancel')) ||
    (resourceType === 'approval_request' && action === 'attest')
  );
}

async function toMemberBffError(response: Response): Promise<MemberBffError> {
  let body: { message?: unknown; error?: unknown; code?: unknown; correlation_id?: unknown } = {};
  try {
    const value: unknown = await response.json();
    if (value && typeof value === 'object' && !Array.isArray(value)) body = value as typeof body;
  } catch {
    // A BFF may deliberately return an empty 401/403 response.
  }
  const message =
    typeof body.message === 'string'
      ? body.message
      : typeof body.error === 'string'
        ? body.error
        : `member BFF request failed with HTTP ${response.status}`;
  return new MemberBffError({
    message,
    status: response.status,
    code: typeof body.code === 'string' ? body.code : null,
    correlationId:
      typeof body.correlation_id === 'string'
        ? body.correlation_id
        : response.headers.get('x-correlation-id'),
    retryAfter: response.headers.get('retry-after'),
  });
}

/** Bounded reads only. Pending is not failed, and an HTTP error is not retried. */
async function pollStatus<T>(
  read: (options: MemberRequestOptions) => Promise<T>,
  terminal: (value: T) => boolean,
  options: MemberPollOptions<T>,
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 120_000;
  const intervalMs = options.intervalMs ?? 2_000;
  if (
    !Number.isInteger(timeoutMs) ||
    timeoutMs < 1 ||
    timeoutMs > 300_000 ||
    !Number.isInteger(intervalMs) ||
    intervalMs < 1 ||
    intervalMs > timeoutMs
  ) {
    throw new TypeError('Invalid member polling bounds');
  }
  const deadline = Date.now() + timeoutMs;
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  while (Date.now() < deadline) {
    options.signal?.throwIfAborted();
    let value: T;
    try {
      value = await read({ signal });
    } catch (error) {
      if (timeout.aborted && !options.signal?.aborted) break;
      throw error;
    }
    options.signal?.throwIfAborted();
    options.onUpdate?.(value);
    if (terminal(value)) return value;
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    await new Promise<void>((resolve, reject) => {
      function abort(): void {
        clearTimeout(timer);
        reject(options.signal?.reason);
      }
      const timer = setTimeout(
        () => {
          options.signal?.removeEventListener('abort', abort);
          resolve();
        },
        Math.min(intervalMs, remaining),
      );
      options.signal?.addEventListener('abort', abort, { once: true });
      if (options.signal?.aborted) abort();
    });
  }
  throw new MemberBffError({
    message: 'This operation is still pending. Check its status again; do not submit a duplicate.',
    status: 0,
    code: 'operation_pending',
  });
}

function exactOperation<T extends { id: string }>(id: string, value: T): T {
  if (!value || value.id !== id)
    throw new MemberBffError({
      message: 'The application returned a different operation.',
      status: 502,
      code: 'invalid_response',
    });
  return value;
}

/** Generate once per user review and retain the opaque reference, not its server-side authority. */
export function createMemberActionReference(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let createdAt = Date.now();
  for (let index = 5; index >= 0; index -= 1) {
    bytes[index] = createdAt % 256;
    createdAt = Math.floor(createdAt / 256);
  }
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}
function actionReference(reference: string): string {
  if (!/^[A-Za-z0-9_-]{43}$/.test(reference))
    throw new TypeError('Action reference must contain 43 opaque characters');
  return reference;
}
