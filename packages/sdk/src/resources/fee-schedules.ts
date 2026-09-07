import { Resource, type ReqBody, type Query } from './base';
import type { XKOVAMutationOptions } from '../client';

export class FeeSchedulesResource extends Resource {
  list(query: Query<'listFeeSchedules'> = {} as Query<'listFeeSchedules'>) {
    return this.getJson<'listFeeSchedules'>('/fee-schedules', query);
  }
  propose(body: ReqBody<'proposeFeeSchedule'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'proposeFeeSchedule'>('/fee-schedules', body, opts);
  }
  retrieve(id: string) {
    return this.getJson<'getFeeSchedule'>(`/fee-schedules/${this.enc(id)}`);
  }
  platformFee() {
    return this.getJson<'getPlatformFee'>('/fee-schedules/platform-fee');
  }
}
