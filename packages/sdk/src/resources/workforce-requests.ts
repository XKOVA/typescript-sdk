import { Resource, type ReqBody } from './base';
import type { XKOVAMutationOptions } from '../client';

/** Server reservations are retry identity, never permission to use a resource. */
export class WorkforceRequestsResource extends Resource {
  reserve(body:ReqBody<'workforceRequestReserve'>,options:XKOVAMutationOptions){
    if(!options.idempotencyKey)throw new TypeError('A stable request idempotency key is required');
    return this.postJson<'workforceRequestReserve'>('/workforce-auth/requests',body,options);
  }
  receipt(reservationId:string){
    return this.getJson<'workforceRequestReceipt'>(`/workforce-auth/requests/${this.enc(reservationId)}`);
  }
}
