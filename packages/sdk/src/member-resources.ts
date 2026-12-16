import type { XKOVAClient, XKOVAMutationOptions, XKOVARequestControl } from './client';
import type { XKOVAMemberSessionContext } from './resources/account-holders';
import type { Query, ReqBody } from './resources/base';

/**
 * Resolve these resources for each BFF request. Calls share the principal,
 * application, and member session; API permission checks still apply.
 * A resolved session does not grant fresh approval to sign an action.
 */
export class XKOVAMemberResources {
  constructor(
    private readonly client: XKOVAClient,
    private readonly context: Readonly<XKOVAMemberSessionContext>,
    readonly accountHolderId: string,
  ) {}

  get payments() {
    return this.client.payments;
  }
  get escrows() {
    return this.client.escrows;
  }
  get ramps() {
    return this.client.ramps;
  }
  get contacts() {
    return this.client.contacts;
  }
  get paymentRequests() {
    return this.client.paymentRequests;
  }
  get wallets() {
    return this.client.wallets;
  }

  readonly self = {
    profile: () => this.client.accountHolders.selfProfile(this.context),
    productEnrollment: (product: string, control?: XKOVARequestControl) =>
      this.client.accountHolders.selfProductEnrollment(this.context, product, control),
    acceptProductEnrollment: (
      product: string,
      body: ReqBody<'acceptAccountHolderSelfProductEnrollment'>,
      opts?: XKOVAMutationOptions,
    ) => this.client.accountHolders.acceptSelfProductEnrollment(this.context, product, body, opts),
    actionReadiness: (control?: XKOVARequestControl) =>
      this.client.accountHolders.selfActionReadiness(
        { ...this.context, accountHolderId: this.accountHolderId },
        control,
      ),
    sandboxBankingContext: (control?: XKOVARequestControl) =>
      this.client.accountHolders.selfSandboxBankingContext(this.context, control),
    verification: (control?: XKOVARequestControl) =>
      this.client.accountHolders.selfVerification(this.context, control),
    balance: (control?: XKOVARequestControl) =>
      this.client.accountHolders.selfBalance(this.context, control),
    wallets: (control?: XKOVARequestControl) =>
      this.client.accountHolders.listSelfWallets(this.context, control),
    beginHostedTokenTransfer: (id: string, origin: string, control?: XKOVARequestControl) =>
      this.client.accountHolders.beginHostedTokenTransfer(this.context, id, origin, control),
    hostedTokenTransferStatus: (id: string, origin: string, control?: XKOVARequestControl) =>
      this.client.accountHolders.hostedTokenTransferStatus(this.context, id, origin, control),
    walletReadiness: (control?: XKOVARequestControl) =>
      this.client.accountHolders.selfWalletReadiness(this.context, control),
    ensureWalletProvisioning: (opts?: XKOVAMutationOptions) =>
      this.client.accountHolders.ensureSelfWalletProvisioning(this.context, opts),
    bankBalance: (control?: XKOVARequestControl) =>
      this.client.accountHolders.selfBankBalance(this.context, control),
    checkingBalance: (control?: XKOVARequestControl) =>
      this.client.accountHolders.selfCheckingBalance(this.context, control),
    bankTransactions: (
      query?: Query<'listAccountHolderSelfBankTransactions'>,
      control?: XKOVARequestControl,
    ) => this.client.accountHolders.listSelfBankTransactions(this.context, query, control),
    createBankTransfer: (
      body: ReqBody<'createAccountHolderSelfBankTransfer'>,
      opts?: XKOVAMutationOptions,
    ) => this.client.accountHolders.createSelfBankTransfer(this.context, body, opts),
    consents: (control?: XKOVARequestControl) =>
      this.client.accountHolders.selfConsentState(this.context, control),
    acceptConsents: (body: ReqBody<'acceptAccountHolderConsents'>, opts?: XKOVAMutationOptions) =>
      this.client.accountHolders.acceptSelfConsents(this.context, body, opts),
    requestDataExport: (opts?: XKOVAMutationOptions) =>
      this.client.accountHolders.requestSelfDataExport(this.context, opts),
    dataExport: (id: string, control?: XKOVARequestControl) =>
      this.client.accountHolders.selfDataExport(this.context, id, control),
    transactions: (
      query?: Query<'listAccountHolderSelfTransactions'>,
      control?: XKOVARequestControl,
    ) => this.client.accountHolders.listSelfTransactions(this.context, query, control),
    avatar: () => this.client.accountHolders.selfAvatarUrl(this.context),
    uploadAvatar: (image: Blob, control?: XKOVARequestControl) =>
      this.client.accountHolders.uploadSelfAvatar(this.context, image, control),
    deleteAvatar: (opts?: XKOVAMutationOptions) =>
      this.client.accountHolders.deleteSelfAvatar(this.context, opts),
    confirmAvatar: (body: ReqBody<'confirmAccountHolderAvatar'>, opts?: XKOVAMutationOptions) =>
      this.client.accountHolders.confirmSelfAvatar(this.context, body, opts),
    presignAvatarUpload: (
      body: ReqBody<'presignAccountHolderAvatarUpload'>,
      opts?: XKOVAMutationOptions,
    ) => this.client.accountHolders.presignSelfAvatarUpload(this.context, body, opts),
  };
}
