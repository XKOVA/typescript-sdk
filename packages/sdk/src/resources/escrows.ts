import { Resource, type ReqBody, type Query } from './base';
import type { XKOVAMutationOptions } from '../client';

export class EscrowsResource extends Resource {
  list(query: Query<'listEscrows'> = {} as Query<'listEscrows'>) {
    return this.getJson<'listEscrows'>('/escrows', query);
  }

  create(body: ReqBody<'createEscrow'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'createEscrow'>('/escrows', body, opts);
  }

  retrieve(id: string, query: Query<'getEscrow'> = {} as Query<'getEscrow'>) {
    return this.getJson<'getEscrow'>(`/escrows/${this.enc(id)}`, query);
  }

  listEvents(id: string) {
    return this.getJson<'listEscrowEvents'>(`/escrows/${this.enc(id)}/events`);
  }

  cancel(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'initEscrowCancel'>(
      `/escrows/${this.enc(id)}/cancel`,
      undefined,
      opts,
    );
  }

}
