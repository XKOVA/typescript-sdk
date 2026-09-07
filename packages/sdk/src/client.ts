import { XKOVAApiError } from './errors';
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
import { TransactionsResource } from './resources/transactions';
import { WalletsResource } from './resources/wallets';
import { WebhooksResource } from './resources/webhooks';
import { WorkflowClient } from './resources/workflows';
import { WorkspaceTokensResource } from './resources/workspace-tokens';
import { WorkspacesResource } from './resources/workspaces';

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
type QueryValue = string | number | boolean | null | undefined | readonly string[];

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
}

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
    if (this.memberContext) {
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
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost')) {
    throw new TypeError('XKOVA SDK baseUrl must use HTTPS or localhost HTTP');
  }
  const pathname = url.pathname.replace(/\/+$/, '');
  if (pathname !== '' && pathname !== '/v1') {
    throw new TypeError('XKOVA SDK baseUrl must be an API origin or /v1 base URL');
  }
  return `${url.origin}/v1`;
}
