import { Resource, type ReqBody, type Query } from './base';
import type { XKOVAClient, XKOVAMutationOptions, XKOVARequestControl } from '../client';
import { XKOVAUploadError } from '../errors';
import { isAllowedProtocol } from '../url';

/** Trusted BFF context for operations scoped to the current member. */
export interface XKOVAMemberSessionContext {
  /** Opaque XKOVA session UUID stored by the customer BFF. */
  memberSessionId: string;
  /** Non-secret application registration identifier stored with the session by the BFF. */
  memberAuthPublishableKey: string;
}

function memberSessionHeaders(context: XKOVAMemberSessionContext): Record<string, string> {
  return {
    'X-Member-Session-Id': context.memberSessionId,
    'X-XKOVA-Publishable-Key': context.memberAuthPublishableKey,
  };
}

export class AccountHoldersResource extends Resource {
  constructor(
    client: XKOVAClient,
    private readonly storageFetch: typeof fetch = fetch,
  ) {
    super(client);
  }
  list(query: Query<'listAccountHolders'> = {} as Query<'listAccountHolders'>) {
    return this.getJson<'listAccountHolders'>('/account-holders', query);
  }

  create(body: ReqBody<'createAccountHolder'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'createAccountHolder'>('/account-holders', body, opts);
  }

  retrieve(id: string, query: Query<'getAccountHolder'> = {} as Query<'getAccountHolder'>) {
    return this.getJson<'getAccountHolder'>(`/account-holders/${this.enc(id)}`, query);
  }

  update(id: string, body: ReqBody<'updateAccountHolder'>, opts?: XKOVAMutationOptions) {
    return this.patchJson<'updateAccountHolder'>(`/account-holders/${this.enc(id)}`, body, opts);
  }

  history(
    id: string,
    query: Query<'listAccountHolderHistory'> = {} as Query<'listAccountHolderHistory'>,
  ) {
    return this.getJson<'listAccountHolderHistory'>(
      `/account-holders/${this.enc(id)}/history`,
      query,
    );
  }

  selfProfile(context: XKOVAMemberSessionContext, control?: XKOVARequestControl) {
    return this.getJson<'getAccountHolderSelf'>(
      '/account-holders/self', undefined, control, memberSessionHeaders(context),
    );
  }

  selfVerification(context: XKOVAMemberSessionContext, control?: XKOVARequestControl) {
    return this.getJson<'getAccountHolderSelfVerification'>(
      '/account-holders/self/verification',
      undefined,
      control,
      memberSessionHeaders(context),
    );
  }

  selfProductEnrollment(
    context: XKOVAMemberSessionContext,
    product: string,
    control?: XKOVARequestControl,
  ) {
    return this.getJson<'getAccountHolderSelfProductEnrollment'>(
      `/account-holders/self/product-enrollments/${this.enc(product)}`,
      undefined,
      control,
      memberSessionHeaders(context),
    );
  }

  acceptSelfProductEnrollment(
    context: XKOVAMemberSessionContext,
    product: string,
    body: ReqBody<'acceptAccountHolderSelfProductEnrollment'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'acceptAccountHolderSelfProductEnrollment'>(
      `/account-holders/self/product-enrollments/${this.enc(product)}`,
      body,
      opts,
      undefined,
      memberSessionHeaders(context),
    );
  }

  selfBalance(context: XKOVAMemberSessionContext, control?: XKOVARequestControl) {
    return this.getJson<'getAccountHolderSelfBalance'>(
      '/account-holders/self/balance',
      undefined,
      control,
      memberSessionHeaders(context),
    );
  }

  listSelfWallets(context: XKOVAMemberSessionContext, control?: XKOVARequestControl) {
    return this.getJson<'listAccountHolderSelfWallets'>(
      '/account-holders/self/wallets',
      undefined,
      control,
      memberSessionHeaders(context),
    );
  }

  beginHostedTokenTransfer(context: XKOVAMemberSessionContext, id: string, origin: string, control?: XKOVARequestControl) {
    return this.postJson<'beginAccountHolderHostedTokenTransfer'>(
      `/account-holders/self/token-transfers/${this.enc(id)}/hosted`, { origin }, control, undefined, memberSessionHeaders(context),
    );
  }

  hostedTokenTransferStatus(context: XKOVAMemberSessionContext, id: string, origin: string, control?: XKOVARequestControl) {
    const query: Query<'getAccountHolderHostedTokenTransfer'> = { origin };
    return this.getJson<'getAccountHolderHostedTokenTransfer'>(
      `/account-holders/self/token-transfers/${this.enc(id)}/hosted`, query, control, memberSessionHeaders(context),
    );
  }

  selfWalletReadiness(context: XKOVAMemberSessionContext, control?: XKOVARequestControl) {
    return this.getJson<'getAccountHolderSelfWalletReadiness'>(
      '/account-holders/self/wallet-readiness',
      undefined,
      control,
      memberSessionHeaders(context),
    );
  }

  ensureSelfWalletProvisioning(context: XKOVAMemberSessionContext, opts?: XKOVAMutationOptions) {
    return this.postJson<'ensureAccountHolderSelfWalletProvisioning'>(
      '/account-holders/self/wallet-provision',
      undefined,
      opts,
      undefined,
      memberSessionHeaders(context),
    );
  }

  selfBankBalance(context: XKOVAMemberSessionContext, control?: XKOVARequestControl) {
    return this.getJson<'getAccountHolderSelfBankBalance'>(
      '/account-holders/self/bank-balance',
      undefined,
      control,
      memberSessionHeaders(context),
    );
  }

  selfSandboxBankingContext(context: XKOVAMemberSessionContext, control?: XKOVARequestControl) {
    return this.getJson<'getAccountHolderSelfSandboxBankingContext'>(
      '/account-holders/self/sandbox-banking-context',
      undefined,
      control,
      memberSessionHeaders(context),
    );
  }

  /** Advisory, uncached setup facts from the existing exact-session read. */
  async selfActionReadiness(
    context: XKOVAMemberSessionContext & { accountHolderId: string },
    control?: XKOVARequestControl,
  ) {
    const status = await this.getJson<'memberAuthSession'>(
      '/member-auth/session',
      undefined,
      control,
      memberSessionHeaders(context),
    );
    if (
      status.session_id !== context.memberSessionId ||
      status.account_holder_id !== context.accountHolderId
    ) {
      throw new Error('Member readiness returned a different session or account holder');
    }
    const readiness = status.action_readiness;
    if (
      !readiness ||
      !['hosted_passkey', 'external_oidc', 'xkova_webauthn'].includes(
        readiness.authorization_method,
      ) ||
      ![
        'passkey_required',
        'recovery_acknowledgement_required',
        'recovery_required',
        'ready',
        'externally_managed',
      ].includes(readiness.setup_status) ||
      typeof readiness.action_authorization_enabled !== 'boolean' ||
      readiness.requires_fresh_proof !== true ||
      readiness.provider_status !== 'not_checked'
    ) {
      throw new Error('Member action readiness response is invalid');
    }
    return readiness;
  }

  listSelfBankTransactions(
    context: XKOVAMemberSessionContext,
    query: Query<'listAccountHolderSelfBankTransactions'> = {} as Query<'listAccountHolderSelfBankTransactions'>,
    control?: XKOVARequestControl,
  ) {
    return this.getJson<'listAccountHolderSelfBankTransactions'>(
      '/account-holders/self/bank-transactions',
      query,
      control,
      memberSessionHeaders(context),
    );
  }

  createSelfBankTransfer(
    context: XKOVAMemberSessionContext,
    body: ReqBody<'createAccountHolderSelfBankTransfer'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'createAccountHolderSelfBankTransfer'>(
      '/account-holders/self/bank-transfers',
      body,
      opts,
      undefined,
      memberSessionHeaders(context),
    );
  }

  selfCheckingBalance(context: XKOVAMemberSessionContext, control?: XKOVARequestControl) {
    return this.getJson<'getAccountHolderSelfCheckingBalance'>(
      '/account-holders/self/checking-balance',
      undefined,
      control,
      memberSessionHeaders(context),
    );
  }

  selfConsentState(context: XKOVAMemberSessionContext, control?: XKOVARequestControl) {
    return this.getJson<'getAccountHolderConsentState'>(
      '/account-holders/self/consents',
      undefined,
      control,
      memberSessionHeaders(context),
    );
  }

  acceptSelfConsents(
    context: XKOVAMemberSessionContext,
    body: ReqBody<'acceptAccountHolderConsents'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'acceptAccountHolderConsents'>(
      '/account-holders/self/consents',
      body,
      opts,
      undefined,
      memberSessionHeaders(context),
    );
  }

  requestSelfDataExport(context: XKOVAMemberSessionContext, opts?: XKOVAMutationOptions) {
    return this.postJson<'requestAccountHolderDataExport'>(
      '/account-holders/self/data-exports',
      undefined,
      opts,
      undefined,
      memberSessionHeaders(context),
    );
  }

  selfDataExport(context: XKOVAMemberSessionContext, id: string, control?: XKOVARequestControl) {
    return this.getJson<'getAccountHolderDataExport'>(
      `/account-holders/self/data-exports/${this.enc(id)}`,
      undefined,
      control,
      memberSessionHeaders(context),
    );
  }

  listSelfTransactions(
    context: XKOVAMemberSessionContext,
    query: Query<'listAccountHolderSelfTransactions'> = {} as Query<'listAccountHolderSelfTransactions'>,
    control?: XKOVARequestControl,
  ) {
    return this.getJson<'listAccountHolderSelfTransactions'>(
      '/account-holders/self/transactions',
      query,
      control,
      memberSessionHeaders(context),
    );
  }

  /**
   * Server-side avatar upload using the platform's presign/upload/confirm
   * contract. Only image bytes go to object storage. API bearer, signatures,
   * member context and cookies never follow the presigned URL or a redirect.
   */
  async uploadAvatar(id: string, image: Blob, control: XKOVARequestControl = {}) {
    return this.uploadAvatarImage(image, control, {
      presign: (body) => this.presignAvatarUpload(id, body, control),
      confirm: (object_key) => this.confirmAvatar(id, { object_key }, control),
      read: () => this.avatarUrl(id),
    });
  }

  async uploadSelfAvatar(context: XKOVAMemberSessionContext, image: Blob, control: XKOVARequestControl = {}) {
    return this.uploadAvatarImage(image, control, {
      presign: (body) => this.presignSelfAvatarUpload(context, body, control),
      confirm: (object_key) => this.confirmSelfAvatar(context, { object_key }, control),
      read: () => this.selfAvatarUrl(context),
    });
  }

  private async uploadAvatarImage(image: Blob, control: XKOVARequestControl, operations: {
    presign: (body: { content_type: string; content_length: number }) => Promise<{ upload_url: string; object_key: string; expires_at: string }>;
    confirm: (objectKey: string) => Promise<unknown>;
    read: () => Promise<{ url: string | null }>;
  }) {
    if (
      !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(image.type) ||
      image.size === 0 ||
      image.size > 5 * 1024 * 1024
    ) {
      throw new TypeError('Avatar must be a PNG, JPEG, WebP, or GIF image of at most 5 MiB');
    }
    const upload = await operations.presign({ content_type: image.type, content_length: image.size });
    const target = new URL(upload.upload_url);
    if (
      target.username ||
      target.password ||
      target.hash ||
      !isAllowedProtocol(target) ||
      !Number.isFinite(Date.parse(upload.expires_at)) ||
      Date.parse(upload.expires_at) <= Date.now()
    ) {
      throw new XKOVAUploadError('The avatar upload capability is invalid or expired');
    }
    let response: Response;
    try {
      response = await this.storageFetch(target, {
        method: 'PUT',
        body: image,
        headers: {
          'content-type': image.type,
          'content-length': String(image.size),
        },
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        signal: control.signal
          ? AbortSignal.any([control.signal, AbortSignal.timeout(30_000)])
          : AbortSignal.timeout(30_000),
      });
    } catch {
      // Never attach provider errors containing the signed URL to a public error.
      throw new XKOVAUploadError('Object storage did not accept the avatar upload');
    }
    if (!response.ok)
      throw new XKOVAUploadError('Object storage rejected the avatar upload', response.status);
    await operations.confirm(upload.object_key);
    return operations.read();
  }

  selfAvatarUrl(context: XKOVAMemberSessionContext) {
    return this.getJson<'getAccountHolderSelfAvatarUrl'>('/account-holders/self/avatar', undefined, {}, memberSessionHeaders(context));
  }

  deleteSelfAvatar(context: XKOVAMemberSessionContext, opts?: XKOVAMutationOptions) {
    return this.deleteJson<'deleteAccountHolderSelfAvatar'>('/account-holders/self/avatar', opts, undefined, memberSessionHeaders(context));
  }

  confirmSelfAvatar(context: XKOVAMemberSessionContext, body: ReqBody<'confirmAccountHolderSelfAvatar'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'confirmAccountHolderSelfAvatar'>('/account-holders/self/avatar/confirm', body, opts, undefined, memberSessionHeaders(context));
  }

  presignSelfAvatarUpload(context: XKOVAMemberSessionContext, body: ReqBody<'presignAccountHolderSelfAvatarUpload'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'presignAccountHolderSelfAvatarUpload'>('/account-holders/self/avatar/upload-url', body, opts, undefined, memberSessionHeaders(context));
  }

  avatarUrl(id: string) {
    return this.getJson<'getAccountHolderAvatarUrl'>(`/account-holders/${this.enc(id)}/avatar`);
  }

  deleteAvatar(id: string, opts?: XKOVAMutationOptions) {
    return this.deleteJson<'deleteAccountHolderAvatar'>(
      `/account-holders/${this.enc(id)}/avatar`,
      opts,
    );
  }

  confirmAvatar(
    id: string,
    body: ReqBody<'confirmAccountHolderAvatar'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'confirmAccountHolderAvatar'>(
      `/account-holders/${this.enc(id)}/avatar/confirm`,
      body,
      opts,
    );
  }

  presignAvatarUpload(
    id: string,
    body: ReqBody<'presignAccountHolderAvatarUpload'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'presignAccountHolderAvatarUpload'>(
      `/account-holders/${this.enc(id)}/avatar/upload-url`,
      body,
      opts,
    );
  }

  listWallets(id: string) {
    return this.getJson<'listAccountHolderWallets'>(`/account-holders/${this.enc(id)}/wallets`);
  }
}
