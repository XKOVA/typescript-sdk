/** Tenant treasury wallets and transfers. Signer authority is verified by the API. */
import { Resource, type ReqBody, type Query } from './base';
import type { XKOVAMutationOptions } from '../client';

export class TreasuryResource extends Resource {
  // ── Wallets (Safes) ──────────────────────────────────────────────
  listWallets(query: Query<'listTreasuryWallets'> = {} as Query<'listTreasuryWallets'>) {
    return this.getJson<'listTreasuryWallets'>('/treasury/wallets', query);
  }

  createWallet(body: ReqBody<'createTreasuryWallet'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'createTreasuryWallet'>('/treasury/wallets', body, opts);
  }

  getWallet(id: string) {
    return this.getJson<'getTreasuryWallet'>(`/treasury/wallets/${this.enc(id)}`);
  }

  walletBalance(id: string) {
    return this.getJson<'getTreasuryWalletBalance'>(
      `/treasury/wallets/${this.enc(id)}/balance`,
    );
  }

  listSigners(id: string) {
    return this.getJson<'listTreasurySigners'>(
      `/treasury/wallets/${this.enc(id)}/signers`,
    );
  }

  addSigner(id: string, body: ReqBody<'addTreasurySigner'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'addTreasurySigner'>(
      `/treasury/wallets/${this.enc(id)}/signers`,
      body,
      opts,
    );
  }

  changeThreshold(
    id: string,
    body: ReqBody<'changeTreasuryThreshold'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'changeTreasuryThreshold'>(
      `/treasury/wallets/${this.enc(id)}/threshold`,
      body,
      opts,
    );
  }

  // ── Transfers (draft → sign → execute) ───────────────────────────
  listTransfers(walletId: string, query: Query<'listTreasuryTransfers'> = {}) {
    return this.getJson<'listTreasuryTransfers'>(
      `/treasury/wallets/${this.enc(walletId)}/transfers`,
      query,
    );
  }

  draftTransfer(
    walletId: string,
    body: ReqBody<'draftTreasuryTransfer'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'draftTreasuryTransfer'>(
      `/treasury/wallets/${this.enc(walletId)}/transfers`,
      body,
      opts,
    );
  }

  getTransfer(id: string, query: Query<'getTreasuryTransfer'> = {} as Query<'getTreasuryTransfer'>) {
    return this.getJson<'getTreasuryTransfer'>(`/treasury/transfers/${this.enc(id)}`, query);
  }

  submitTransferSignature(
    id: string,
    body: ReqBody<'submitTreasuryTransferSignature'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'submitTreasuryTransferSignature'>(
      `/treasury/transfers/${this.enc(id)}/signatures`,
      body,
      opts,
    );
  }

  executeTransfer(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'executeTreasuryTransfer'>(
      `/treasury/transfers/${this.enc(id)}/execute`,
      undefined,
      opts,
    );
  }

  cancelTransfer(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'cancelTreasuryTransfer'>(
      `/treasury/transfers/${this.enc(id)}/cancel`,
      undefined,
      opts,
    );
  }

  // ── Wallet lifecycle + NFT holdings ──────────────────────────────
  decommissionWallet(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'decommissionTreasuryWallet'>(
      `/treasury/wallets/${this.enc(id)}/decommission`,
      undefined,
      opts,
    );
  }

  designateRevenueWallet(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'designateRevenueTreasuryWallet'>(
      `/treasury/wallets/${this.enc(id)}/designate-revenue`,
      undefined,
      opts,
    );
  }

  deleteSigner(
    id: string,
    staffId: string,
    opts?: XKOVAMutationOptions,
    query: Query<'removeTreasurySigner'> = {},
  ) {
    return this.deleteJson<'removeTreasurySigner'>(
      `/treasury/wallets/${this.enc(id)}/signers/${this.enc(staffId)}`,
      opts,
      query,
    );
  }

  walletTransactions(id: string, query: Query<'getTreasuryWalletTransactions'> = {}) {
    return this.getJson<'getTreasuryWalletTransactions'>(
      `/treasury/wallets/${this.enc(id)}/transactions`,
      query,
    );
  }

  listNftHoldings(walletId: string, query: Query<'listTreasuryNftHoldings'> = {}) {
    return this.getJson<'listTreasuryNftHoldings'>(
      `/treasury/wallets/${this.enc(walletId)}/nft-holdings`,
      query,
    );
  }

  draftNftTransfer(
    walletId: string,
    body: ReqBody<'draftTreasuryNftTransfer'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'draftTreasuryNftTransfer'>(
      `/treasury/wallets/${this.enc(walletId)}/nft-transfers`,
      body,
      opts,
    );
  }

  // ── Available assets ─────────────────────────────────────────────
  listAssets(query: Query<'listTreasuryAssets'>) {
    return this.getJson<'listTreasuryAssets'>('/treasury/assets', query);
  }

  // ── Counterparties ───────────────────────────────────────────────
  listCounterparties(query: Query<'listTreasuryCounterparties'> = {} as Query<'listTreasuryCounterparties'>) {
    return this.getJson<'listTreasuryCounterparties'>('/treasury/counterparties', query);
  }

  createCounterparty(
    body: ReqBody<'createTreasuryCounterparty'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'createTreasuryCounterparty'>(
      '/treasury/counterparties',
      body,
      opts,
    );
  }

  updateCounterparty(
    id: string,
    body: ReqBody<'updateTreasuryCounterparty'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.patchJson<'updateTreasuryCounterparty'>(
      `/treasury/counterparties/${this.enc(id)}`,
      body,
      opts,
    );
  }

  addCounterpartyAddress(
    id: string,
    body: ReqBody<'addTreasuryCounterpartyAddress'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'addTreasuryCounterpartyAddress'>(
      `/treasury/counterparties/${this.enc(id)}/addresses`,
      body,
      opts,
    );
  }

  deleteCounterpartyAddress(id: string, addressId: string, opts?: XKOVAMutationOptions) {
    return this.deleteJson<'removeTreasuryCounterpartyAddress'>(
      `/treasury/counterparties/${this.enc(id)}/addresses/${this.enc(addressId)}`,
      opts,
    );
  }

  // ── Revenue-treasury change ceremonies ───────────────────────────
  listRevenueChanges() {
    return this.getJson<'listRevenueTreasuryChanges'>('/treasury/revenue-changes');
  }

  createRevenueChange(
    body: ReqBody<'createRevenueTreasuryChange'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'createRevenueTreasuryChange'>(
      '/treasury/revenue-changes',
      body,
      opts,
    );
  }

  /** Pass `{ include: ['step_plan'] }` to receive `step_plans`; omitted, nothing is sent. */
  getRevenueChange(
    id: string,
    query: Query<'getRevenueTreasuryChange'> = {} as Query<'getRevenueTreasuryChange'>,
  ) {
    return this.getJson<'getRevenueTreasuryChange'>(
      `/treasury/revenue-changes/${this.enc(id)}`,
      query,
    );
  }

  applyRevenueChange(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'applyRevenueTreasuryChange'>(
      `/treasury/revenue-changes/${this.enc(id)}/apply`,
      undefined,
      opts,
    );
  }

  cancelRevenueChange(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'cancelRevenueTreasuryChange'>(
      `/treasury/revenue-changes/${this.enc(id)}/cancel`,
      undefined,
      opts,
    );
  }

  signRevenueChange(
    id: string,
    body: ReqBody<'signRevenueTreasuryChange'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'signRevenueTreasuryChange'>(
      `/treasury/revenue-changes/${this.enc(id)}/signatures`,
      body,
      opts,
    );
  }

  // ── Tax exports ──────────────────────────────────────────────────
  tax1099Summary(query: Query<'getTax1099Summary'>) {
    return this.getJson<'getTax1099Summary'>('/treasury/tax/1099-summary', query);
  }
  /** 1099-MISC as raw CSV. */
  tax1099Csv(query: Query<'getTax1099Csv'>): Promise<string> {
    return this.getText<'getTax1099Csv'>('/treasury/tax/1099-misc.csv', query);
  }
  /** Treasury transactions as raw CSV. */
  taxTransactionsCsv(
    query: Query<'getTaxTransactionsCsv'>,
  ): Promise<string> {
    return this.getText<'getTaxTransactionsCsv'>('/treasury/tax/transactions.csv', query);
  }
}
