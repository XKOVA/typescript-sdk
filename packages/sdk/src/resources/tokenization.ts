import { Resource, type ReqBody, type Query } from './base';
import type { XKOVAMutationOptions } from '../client';

export class TokenizationResource extends Resource {
  deployErc20(body: ReqBody<'deployCustomerErc20'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'deployCustomerErc20'>('/tokenization/erc20', body, opts);
  }

  deployErc721(body: ReqBody<'deployCustomerErc721'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'deployCustomerErc721'>('/tokenization/erc721', body, opts);
  }

  deployErc1155(body: ReqBody<'deployCustomerErc1155'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'deployCustomerErc1155'>('/tokenization/erc1155', body, opts);
  }

  list(query: Query<'listCustomerTokens'> = {} as Query<'listCustomerTokens'>) {
    return this.getJson<'listCustomerTokens'>('/tokenization/tokens', query);
  }

  retrieve(id: string) {
    return this.getJson<'getCustomerToken'>(`/tokenization/tokens/${this.enc(id)}`);
  }

  mint(id: string, body: ReqBody<'mintCustomerToken'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'mintCustomerToken'>(
      `/tokenization/tokens/${this.enc(id)}/mint`,
      body,
      opts,
    );
  }

  burn(id: string, body: ReqBody<'burnCustomerToken'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'burnCustomerToken'>(
      `/tokenization/tokens/${this.enc(id)}/burn`,
      body,
      opts,
    );
  }

  listAuthorities(
    query: Query<'listTokenAuthorities'> = {} as Query<'listTokenAuthorities'>,
  ) {
    return this.getJson<'listTokenAuthorities'>('/tokenization/authorities', query);
  }

  registerAuthority(
    body: ReqBody<'registerTokenAuthority'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'registerTokenAuthority'>(
      '/tokenization/authorities',
      body,
      opts,
    );
  }

  getAuthority(id: string) {
    return this.getJson<'getTokenAuthority'>(
      `/tokenization/authorities/${this.enc(id)}`,
    );
  }

  submitAuthorityProof(
    id: string,
    body: ReqBody<'submitTokenAuthorityProof'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'submitTokenAuthorityProof'>(
      `/tokenization/authorities/${this.enc(id)}/proof`,
      body,
      opts,
    );
  }

  issueAuthorityProofChallenge(
    id: string,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'issueTokenAuthorityProofChallenge'>(
      `/tokenization/authorities/${this.enc(id)}/proof-challenge`,
      undefined,
      opts,
    );
  }

  createControlSafe(
    body: ReqBody<'createTokenControlSafe'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'createTokenControlSafe'>(
      '/tokenization/authorities/control-safes',
      body,
      opts,
    );
  }

  accessListAdd(
    id: string,
    body: ReqBody<'accessListAddCustomerToken'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'accessListAddCustomerToken'>(
      `/tokenization/tokens/${this.enc(id)}/access-list/add`,
      body,
      opts,
    );
  }

  accessListRemove(
    id: string,
    body: ReqBody<'accessListRemoveCustomerToken'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'accessListRemoveCustomerToken'>(
      `/tokenization/tokens/${this.enc(id)}/access-list/remove`,
      body,
      opts,
    );
  }

  enableAccessRegistry(
    id: string,
    body: ReqBody<'enableAccessRegistryCustomerToken'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'enableAccessRegistryCustomerToken'>(
      `/tokenization/tokens/${this.enc(id)}/access-registry`,
      body,
      opts,
    );
  }

  disableAccessRegistry(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'disableAccessRegistryCustomerToken'>(
      `/tokenization/tokens/${this.enc(id)}/access-registry/disable`,
      undefined,
      opts,
    );
  }

  listContracts(id: string) {
    return this.getJson<'listTokenizationContracts'>(
      `/tokenization/tokens/${this.enc(id)}/contracts`,
    );
  }

  read(
    id: string,
    query: Query<'readTokenizationContract'>,
  ) {
    return this.getJson<'readTokenizationContract'>(
      `/tokenization/tokens/${this.enc(id)}/read`,
      query,
    );
  }

  resumeDeploy(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'resumeCustomerTokenDeploy'>(
      `/tokenization/tokens/${this.enc(id)}/deploy/resume`,
      undefined,
      opts,
    );
  }

  deprecate(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'deprecateCustomerToken'>(
      `/tokenization/tokens/${this.enc(id)}/deprecate`,
      undefined,
      opts,
    );
  }

  relayGaslessTransfer(
    id: string,
    body: ReqBody<'relayCustomerTokenGaslessTransfer'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'relayCustomerTokenGaslessTransfer'>(
      `/tokenization/tokens/${this.enc(id)}/gasless/relay`,
      body,
      opts,
    );
  }

  buildGaslessTransferRequest(
    id: string,
    body: ReqBody<'buildCustomerTokenGaslessTransferRequest'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'buildCustomerTokenGaslessTransferRequest'>(
      `/tokenization/tokens/${this.enc(id)}/gasless/transfer-request`,
      body,
      opts,
    );
  }

  relayNftTransfer(
    id: string,
    body: ReqBody<'relayCustomerTokenNftTransfer'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'relayCustomerTokenNftTransfer'>(
      `/tokenization/tokens/${this.enc(id)}/nft-transfers`,
      body,
      opts,
    );
  }

  buildNftTransferRequest(
    id: string,
    body: ReqBody<'buildCustomerTokenNftTransferRequest'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'buildCustomerTokenNftTransferRequest'>(
      `/tokenization/tokens/${this.enc(id)}/nft-transfers/build`,
      body,
      opts,
    );
  }

  listOperations(
    id: string,
    query: Query<'listTokenizationOperations'> = {} as Query<'listTokenizationOperations'>,
  ) {
    return this.getJson<'listTokenizationOperations'>(
      `/tokenization/tokens/${this.enc(id)}/operations`,
      query,
    );
  }

  getOperation(id: string, opId: string) {
    return this.getJson<'getTokenizationOperation'>(
      `/tokenization/tokens/${this.enc(id)}/operations/${this.enc(opId)}`,
    );
  }

  submitModuleSignature(
    id: string,
    opId: string,
    body: ReqBody<'submitCustomerTokenModuleSignature'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'submitCustomerTokenModuleSignature'>(
      `/tokenization/tokens/${this.enc(id)}/operations/${this.enc(opId)}/module-signature`,
      body,
      opts,
    );
  }

  submitOperationSignature(
    id: string,
    opId: string,
    body: ReqBody<'submitTokenizationOperationSignature'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'submitTokenizationOperationSignature'>(
      `/tokenization/tokens/${this.enc(id)}/operations/${this.enc(opId)}/signatures`,
      body,
      opts,
    );
  }

  pause(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'pauseCustomerToken'>(
      `/tokenization/tokens/${this.enc(id)}/pause`,
      undefined,
      opts,
    );
  }

  unpause(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'unpauseCustomerToken'>(
      `/tokenization/tokens/${this.enc(id)}/unpause`,
      undefined,
      opts,
    );
  }

  setMintPolicy(
    id: string,
    body: ReqBody<'setCustomerTokenMintPolicy'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'setCustomerTokenMintPolicy'>(
      `/tokenization/tokens/${this.enc(id)}/policies`,
      body,
      opts,
    );
  }

  revokeMintPolicy(
    id: string,
    body: ReqBody<'revokeCustomerTokenMintPolicy'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'revokeCustomerTokenMintPolicy'>(
      `/tokenization/tokens/${this.enc(id)}/policies/revoke`,
      body,
      opts,
    );
  }

  buildPolicyMint(
    id: string,
    body: ReqBody<'buildCustomerTokenPolicyMint'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'buildCustomerTokenPolicyMint'>(
      `/tokenization/tokens/${this.enc(id)}/policy-mint`,
      body,
      opts,
    );
  }

  rawSafeTx(
    id: string,
    body: ReqBody<'rawSafeTxCustomerToken'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'rawSafeTxCustomerToken'>(
      `/tokenization/tokens/${this.enc(id)}/raw-safe-tx`,
      body,
      opts,
    );
  }

  recover(
    id: string,
    body: ReqBody<'recoverCustomerToken'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'recoverCustomerToken'>(
      `/tokenization/tokens/${this.enc(id)}/recover`,
      body,
      opts,
    );
  }

  grantRole(
    id: string,
    body: ReqBody<'grantCustomerTokenRole'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'grantCustomerTokenRole'>(
      `/tokenization/tokens/${this.enc(id)}/roles/grant`,
      body,
      opts,
    );
  }

  revokeRole(
    id: string,
    body: ReqBody<'revokeCustomerTokenRole'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'revokeCustomerTokenRole'>(
      `/tokenization/tokens/${this.enc(id)}/roles/revoke`,
      body,
      opts,
    );
  }

  disableForTreasury(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'disableCustomerTokenForTreasury'>(
      `/tokenization/tokens/${this.enc(id)}/treasury-disable`,
      undefined,
      opts,
    );
  }

  enableForTreasury(
    id: string,
    body: ReqBody<'enableCustomerTokenForTreasury'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'enableCustomerTokenForTreasury'>(
      `/tokenization/tokens/${this.enc(id)}/treasury-enable`,
      body,
      opts,
    );
  }

  treasuryStatus(id: string) {
    return this.getJson<'getCustomerTokenTreasuryStatus'>(
      `/tokenization/tokens/${this.enc(id)}/treasury-status`,
    );
  }
}
