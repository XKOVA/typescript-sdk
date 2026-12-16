import { XKOVAApiError } from './errors';
import { isAllowedProtocol } from './url';
import { generateIdempotencyKey } from './idempotency';
import {
  signXKOVARequest,
  validateXKOVARequestSigner,
  xkovaContentDigest,
  type XKOVARequestSigner,
} from './request-signing';
import {
  AccountHoldersResource,
  type XKOVAMemberSessionContext,
} from './resources/account-holders';
import { BrandingResource } from './resources/branding';
import { ChainsResource } from './resources/chains';
import { ContactsResource } from './resources/contacts';
import { EscrowsResource } from './resources/escrows';
import { FeeSchedulesResource } from './resources/fee-schedules';
import { IntegrationGatewaysResource } from './resources/integration-gateways';
import { OnboardingResource } from './resources/onboarding';
import { PaymentRequestsResource } from './resources/payment-requests';
import { PaymentsResource } from './resources/payments';
import { RampsResource } from './resources/ramps';
import { RwaResource } from './resources/rwa';
import { TenantResource } from './resources/tenant';
import { TokenizationResource } from './resources/tokenization';
import { TreasuryResource } from './resources/treasury';
import { TransactionsResource } from './resources/transactions';
import { WalletsResource } from './resources/wallets';
import { WebhooksResource } from './resources/webhooks';
import { WorkflowClient } from './resources/workflows';
import { WorkspaceTokensResource } from './resources/workspace-tokens';
import { WorkspacesResource } from './resources/workspaces';

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
type QueryValue = string | number | boolean | null | undefined | readonly string[];

/** @internal Confidential, API-issued workforce authority, never browser input. */
export interface XKOVAWorkforceSessionContext {
  readonly workforceKey: string;
  readonly sessionToken: string;
  /** Exact registered application origin, supplied by the confidential BFF. */
  readonly browserOrigin: string;
  /** One-use, exact-request grant returned after fresh provider proof. */
  readonly humanAuthorization?: string;
  /** Exact server-issued creation attempt, retained by the confidential BFF. */
  readonly requestId?: string;
}

export type XKOVAHttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface XKOVAClientOptions {
  /** API origin or versioned base URL, such as https://sandbox-api.xkova.com. */
  baseUrl: string;
  /** Tenant API key. Keep this credential in a trusted server process. */
  apiKey: string;
  /** Default request deadline in milliseconds. Omit for no SDK deadline. */
  timeoutMs?: number;
  /** Defaults to global fetch. Override for tests or custom transport. */
  fetchImpl?: FetchLike;
  /**
   * Customer-owned asymmetric signer for mutation requests. Required for
   * production workspace keys and optional for sandbox workspace keys.
   */
  requestSigner?: XKOVARequestSigner;
  /**
   * Tenant-only mode. When true, this client refuses, before any request is
   * sent, every call that would carry a member, account-holder, workforce,
   * human-authorization or end-user identity header, so a server principal
   * used only with the tenant API key (for example a relay) can never act
   * for a person. Without it, a tenant client adds identity headers only when
   * you call a method that takes an explicit member or workforce context.
   */
  tenantOnly?: boolean;
}

/**
 * Identity headers a `tenantOnly` client never sends. Member and workforce
 * authority belongs to the member and workforce BFF helpers.
 */
export const XKOVA_IDENTITY_HEADERS = Object.freeze([
  'X-Member-Session-Id',
  'X-Account-Holder-Id',
  'X-XKOVA-Publishable-Key',
  'X-Workforce-Session',
  'X-XKOVA-Workforce-Key',
  'X-XKOVA-Workforce-Request',
  'X-XKOVA-Human-Authorization',
  'X-OIDC-ID-Token',
  'X-End-User-Id',
] as const);

export interface XKOVARequestControl {
  /** Cancels this request or workflow poll. */
  signal?: AbortSignal;
}

export interface XKOVAMutationOptions extends XKOVARequestControl {
  /** Reuse this key when retrying the same logical write. */
  idempotencyKey?: string;
}

/** @internal */
export interface XKOVARequestOptions<TBody = unknown> extends XKOVARequestControl {
  method: XKOVAHttpMethod;
  path: `/${string}`;
  query?: Record<string, QueryValue>;
  body?: TBody;
  headers?: Record<string, string>;
  idempotencyKey?: string;
  accept?: string;
}

export class XKOVAClient {
  private readonly apiBaseUrl: string;
  private readonly fetchImpl: FetchLike;

  private constructor(
    private readonly config: XKOVAClientOptions,
    private readonly memberContext?: Readonly<
      XKOVAMemberSessionContext & { accountHolderId: string }
    >,
    private readonly workforceContext?: Readonly<XKOVAWorkforceSessionContext>,
  ) {
    if (
      config.timeoutMs !== undefined &&
      (!Number.isFinite(config.timeoutMs) || config.timeoutMs <= 0)
    ) {
      throw new Error('XKOVAClient timeoutMs must be a positive finite number');
    }
    if (config.requestSigner !== undefined) {
      validateXKOVARequestSigner(config.requestSigner);
    }
    this.apiBaseUrl = normalizeApiBaseUrl(config.baseUrl);
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  private readonly namespaces: Partial<{
    accountHolders: AccountHoldersResource;
    branding: BrandingResource;
    chains: ChainsResource;
    contacts: ContactsResource;
    escrows: EscrowsResource;
    feeSchedules: FeeSchedulesResource;
    integrationGateways: IntegrationGatewaysResource;
    onboarding: OnboardingResource;
    paymentRequests: PaymentRequestsResource;
    payments: PaymentsResource;
    ramps: RampsResource;
    rwa: RwaResource;
    tenant: TenantResource;
    tokenization: TokenizationResource;
    treasury: TreasuryResource;
    transactions: TransactionsResource;
    wallets: WalletsResource;
    webhooks: WebhooksResource;
    workflows: WorkflowClient;
    workspaceTokens: WorkspaceTokensResource;
    workspaces: WorkspacesResource;
  }> = {};

  get accountHolders(): AccountHoldersResource {
    return (this.namespaces.accountHolders ??= new AccountHoldersResource(this, this.fetchImpl));
  }
  get branding(): BrandingResource {
    return (this.namespaces.branding ??= new BrandingResource(this));
  }
  get chains(): ChainsResource {
    return (this.namespaces.chains ??= new ChainsResource(this));
  }
  get contacts(): ContactsResource {
    return (this.namespaces.contacts ??= new ContactsResource(this));
  }
  get escrows(): EscrowsResource {
    return (this.namespaces.escrows ??= new EscrowsResource(this));
  }
  get feeSchedules(): FeeSchedulesResource {
    return (this.namespaces.feeSchedules ??= new FeeSchedulesResource(this));
  }
  get integrationGateways(): IntegrationGatewaysResource {
    return (this.namespaces.integrationGateways ??= new IntegrationGatewaysResource(this));
  }
  get onboarding(): OnboardingResource {
    return (this.namespaces.onboarding ??= new OnboardingResource(this));
  }
  get paymentRequests(): PaymentRequestsResource {
    return (this.namespaces.paymentRequests ??= new PaymentRequestsResource(this));
  }
  get payments(): PaymentsResource {
    return (this.namespaces.payments ??= new PaymentsResource(this));
  }
  get ramps(): RampsResource {
    return (this.namespaces.ramps ??= new RampsResource(this));
  }
  get rwa(): RwaResource {
    return (this.namespaces.rwa ??= new RwaResource(this));
  }
  get tenant(): TenantResource {
    return (this.namespaces.tenant ??= new TenantResource(this));
  }
  get tokenization(): TokenizationResource {
    return (this.namespaces.tokenization ??= new TokenizationResource(this));
  }
  /** Tenant treasury operations retain server-side roles, governance and signer checks. */
  get treasury(): TreasuryResource {
    return (this.namespaces.treasury ??= new TreasuryResource(this));
  }
  get transactions(): TransactionsResource {
    return (this.namespaces.transactions ??= new TransactionsResource(this));
  }
  get wallets(): WalletsResource {
    return (this.namespaces.wallets ??= new WalletsResource(this));
  }
  get webhooks(): WebhooksResource {
    return (this.namespaces.webhooks ??= new WebhooksResource(this));
  }
  get workflows(): WorkflowClient {
    return (this.namespaces.workflows ??= new WorkflowClient(this));
  }
  get workspaceTokens(): WorkspaceTokensResource {
    return (this.namespaces.workspaceTokens ??= new WorkspaceTokensResource(this));
  }
  get workspaces(): WorkspacesResource {
    return (this.namespaces.workspaces ??= new WorkspacesResource(this));
  }

  static forTenant(options: XKOVAClientOptions): XKOVAClient {
    return new XKOVAClient(options);
  }

  /** @internal Created by the BFF helper after resolving its confidential session store. */
  static forMemberSession(
    options: XKOVAClientOptions,
    context: XKOVAMemberSessionContext & { accountHolderId: string },
  ): XKOVAClient {
    return new XKOVAClient(options, Object.freeze({ ...context }));
  }

  /** @internal Created only after the workforce BFF resolves its confidential store. */
  static forWorkforceSession(
    options: XKOVAClientOptions,
    context: XKOVAWorkforceSessionContext,
  ): XKOVAClient {
    if (
      !/^xkova_wf_[A-Za-z0-9_-]{43}$/.test(context.workforceKey) ||
      !/^xwfs_[A-Za-z0-9_-]{43}$/.test(context.sessionToken) ||
      (context.humanAuthorization !== undefined &&
        !/^[A-Za-z0-9_-]{43}$/.test(context.humanAuthorization)) ||
      (context.requestId !== undefined &&
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(context.requestId))
    ) {
      throw new TypeError('Invalid workforce session material');
    }
    const origin = new URL(context.browserOrigin);
    if (origin.origin !== context.browserOrigin || !isAllowedProtocol(origin)) {
      throw new TypeError('Invalid workforce application origin');
    }
    return new XKOVAClient(options, undefined, Object.freeze({ ...context }));
  }

  /** @internal Resource transport. Use typed namespaces instead. */
  async requestJson<TResponse, TBody = unknown>(
    options: XKOVARequestOptions<TBody>,
  ): Promise<TResponse> {
    const prepared = await this.prepareRequest(options);
    const signal = this.requestSignal(options.signal);
    const response = await this.fetchImpl(prepared.url, {
      method: options.method,
      headers: prepared.headers,
      cache: 'no-store',
      redirect: 'error',
      ...(signal !== undefined && { signal }),
      ...(prepared.body !== undefined && { body: prepared.body }),
    });
    if (!response.ok) throw await XKOVAApiError.fromResponse(response);
    if (response.status === 204) return undefined as TResponse;
    const text = await response.text();
    if (text.length === 0) return undefined as TResponse;
    return JSON.parse(text) as TResponse;
  }

  /** @internal Resource transport. Use typed namespaces instead. */
  async requestText(options: XKOVARequestOptions): Promise<string> {
    const prepared = await this.prepareRequest({
      ...options,
      accept: options.accept ?? 'text/plain, */*',
    });
    const signal = this.requestSignal(options.signal);
    const response = await this.fetchImpl(prepared.url, {
      method: options.method,
      headers: prepared.headers,
      cache: 'no-store',
      redirect: 'error',
      ...(signal !== undefined && { signal }),
      ...(prepared.body !== undefined && { body: prepared.body }),
    });
    if (!response.ok) throw await XKOVAApiError.fromResponse(response);
    return response.text();
  }

  private async prepareRequest(
    options: XKOVARequestOptions,
  ): Promise<{ url: string; headers: Headers; body?: string }> {
    const mutation = isMutationMethod(options.method);
    const signer = this.config.requestSigner;
    if (mutation && this.config.apiKey.startsWith('xkv_live_') && signer === undefined) {
      throw new Error('XKOVA production mutations require a configured asymmetric request signer');
    }

    const url = this.buildUrl(options);
    const serializedBody = options.body === undefined ? undefined : JSON.stringify(options.body);
    if (options.body !== undefined && serializedBody === undefined) {
      throw new Error('XKOVA request body is not JSON serializable');
    }
    const bodyBytes =
      serializedBody === undefined ? undefined : new TextEncoder().encode(serializedBody);
    const headers = this.buildHeaders(options);

    if (mutation && signer !== undefined) {
      const signatureBody = bodyBytes ?? new Uint8Array();
      if (bodyBytes !== undefined || headers.has('content-digest')) {
        headers.set('Content-Digest', xkovaContentDigest(signatureBody));
      }
      const fields = await signXKOVARequest({
        method: options.method,
        url,
        headers,
        body: signatureBody,
        signer,
      });
      headers.set('Signature-Input', fields.signatureInput);
      headers.set('Signature', fields.signature);
    }

    return {
      url: url.toString(),
      headers,
      ...(serializedBody !== undefined && { body: serializedBody }),
    };
  }

  private buildUrl(options: XKOVARequestOptions): URL {
    const url = new URL(`${this.apiBaseUrl}${options.path}`);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        if (value.length > 0) url.searchParams.set(key, value.join(','));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private buildHeaders(options: XKOVARequestOptions): Headers {
    const headers = new Headers({
      Accept: options.accept ?? 'application/json',
      Authorization: `Bearer ${this.config.apiKey}`,
    });
    if (options.body !== undefined) headers.set('Content-Type', 'application/json');
    if (options.method !== 'GET') {
      headers.set('Idempotency-Key', options.idempotencyKey ?? generateIdempotencyKey());
    }
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers.set(name, value);
    }
    if (this.config.tenantOnly === true) {
      const present = XKOVA_IDENTITY_HEADERS.filter((name) => headers.has(name));
      if (present.length > 0 || this.memberContext || this.workforceContext) {
        throw new TypeError(
          `A tenant-only XKOVA client cannot send identity headers (${present.join(', ') || 'session context'})`,
        );
      }
    }
    if (this.memberContext) {
      if (headers.has('X-Workforce-Session') || headers.has('X-XKOVA-Workforce-Key')) {
        throw new TypeError('Member and workforce authority cannot be combined');
      }
      const authority = {
        Authorization: `Bearer ${this.config.apiKey}`,
        'X-Member-Session-Id': this.memberContext.memberSessionId,
        'X-XKOVA-Publishable-Key': this.memberContext.memberAuthPublishableKey,
        'X-Account-Holder-Id': this.memberContext.accountHolderId,
      };
      for (const [name, value] of Object.entries(authority)) {
        if (headers.has(name) && headers.get(name) !== value) {
          throw new TypeError('A member-bound SDK operation cannot replace its session authority');
        }
        headers.set(name, value);
      }
    }
    if (this.workforceContext) {
      if (headers.has('X-XKOVA-Workforce-Request') && !this.workforceContext.requestId)
        throw new TypeError('A creation reservation must come from the confidential context');
      if (headers.has('X-XKOVA-Human-Authorization') && !this.workforceContext.humanAuthorization) {
        throw new TypeError('A workforce action grant must come from the confidential context');
      }
      for (const name of [
        'Cookie',
        'X-Member-Session-Id',
        'X-XKOVA-Publishable-Key',
        'X-Account-Holder-Id',
        'X-End-User-Id',
        'X-OIDC-ID-Token',
        'X-Active-Scope',
        'X-Workspace-Id',
        'X-Workspace-Type',
      ]) {
        if (headers.has(name))
          throw new TypeError('A workforce operation cannot mix identity or workspace contexts');
      }
      const authority = {
        Authorization: `Bearer ${this.config.apiKey}`,
        'X-XKOVA-Workforce-Key': this.workforceContext.workforceKey,
        'X-Workforce-Session': this.workforceContext.sessionToken,
        Origin: this.workforceContext.browserOrigin,
        ...(this.workforceContext.requestId !== undefined && {
          'X-XKOVA-Workforce-Request': this.workforceContext.requestId,
        }),
        ...(this.workforceContext.humanAuthorization !== undefined && {
          'X-XKOVA-Human-Authorization': this.workforceContext.humanAuthorization,
        }),
      };
      for (const [name, value] of Object.entries(authority)) {
        if (headers.has(name) && headers.get(name) !== value) {
          throw new TypeError('A workforce-bound operation cannot replace its session authority');
        }
        headers.set(name, value);
      }
    }
    return headers;
  }

  private requestSignal(signal: AbortSignal | undefined): AbortSignal | undefined {
    const timeout =
      this.config.timeoutMs === undefined ? undefined : AbortSignal.timeout(this.config.timeoutMs);
    if (signal && timeout) return AbortSignal.any([signal, timeout]);
    return signal ?? timeout;
  }
}

function isMutationMethod(method: XKOVAHttpMethod): boolean {
  return method !== 'GET';
}

function normalizeApiBaseUrl(baseUrl: string): string {
  const url = new URL(baseUrl);
  if (url.username || url.password || url.search || url.hash) {
    throw new TypeError('XKOVA SDK baseUrl must be an API origin or /v1 base URL');
  }
  if (!isAllowedProtocol(url)) {
    throw new TypeError('XKOVA SDK baseUrl must use HTTPS or loopback HTTP');
  }
  const pathname = url.pathname.replace(/\/+$/, '');
  if (pathname !== '' && pathname !== '/v1') {
    throw new TypeError('XKOVA SDK baseUrl must be an API origin or /v1 base URL');
  }
  return `${url.origin}/v1`;
}
