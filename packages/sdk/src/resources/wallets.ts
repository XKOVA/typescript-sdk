import { Resource, type Query, type ReqBody } from './base';
import type { XKOVAMutationOptions } from '../client';

export class WalletsResource extends Resource {
  retrieve(id: string) {
    return this.getJson<'getWallet'>(`/wallets/${this.enc(id)}`);
  }

  balance(id: string, query: Query<'getWalletBalance'>) {
    return this.getJson<'getWalletBalance'>(`/wallets/${this.enc(id)}/balance`, query);
  }

  listHistory(id: string, query: Query<'listWalletHistory'> = {} as Query<'listWalletHistory'>) {
    return this.getJson<'listWalletHistory'>(`/wallets/${this.enc(id)}/history`, query);
  }

  listLedger(id: string, query: Query<'listWalletLedger'> = {} as Query<'listWalletLedger'>) {
    return this.getJson<'listWalletLedger'>(`/wallets/${this.enc(id)}/ledger`, query);
  }

  decommission(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'decommissionWallet'>(
      `/wallets/${this.enc(id)}/decommission`,
      undefined,
      opts,
    );
  }

  generateReceiveQr(
    id: string,
    body: ReqBody<'generateReceiveQr'> = {},
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'generateReceiveQr'>(`/wallets/${this.enc(id)}/qr`, body, opts);
  }
}
