import { Resource, type ReqBody, type Query } from './base';
import type { XKOVAMutationOptions } from '../client';

type PaymentMemberHeaders =
  | { memberSessionId: string; memberAuthPublishableKey: string }
  | { memberSessionId?: never; memberAuthPublishableKey?: never };

export type PaymentCreateOptions = XKOVAMutationOptions & PaymentMemberHeaders;

export class PaymentsResource extends Resource {
  list(query: Query<'listPayments'> = {} as Query<'listPayments'>) {
    return this.getJson<'listPayments'>('/payments', query);
  }

  /** Validates the proposed payment and records the quoted fees. */
  quote(body: ReqBody<'quotePayment'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'quotePayment'>('/payments/quote', body, opts);
  }

  /** Simulate a payment without creating it. */
  simulate(body: ReqBody<'simulatePayment'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'simulatePayment'>('/payments/simulate', body, opts);
  }

  /** Pending member-signed payments need fresh authorization before signing. */
  create(body: ReqBody<'createPayment'>, opts: PaymentCreateOptions = {}) {
    const headers =
      opts.memberSessionId === undefined
        ? undefined
        : {
            'X-Member-Session-Id': opts.memberSessionId,
            'X-XKOVA-Publishable-Key': opts.memberAuthPublishableKey,
          };
    return this.postJson<'createPayment'>('/payments', body, opts, undefined, headers);
  }

  retrieve(id: string, query: Query<'getPayment'> = {} as Query<'getPayment'>) {
    return this.getJson<'getPayment'>(`/payments/${this.enc(id)}`, query);
  }

  listEvents(id: string) {
    return this.getJson<'listPaymentEvents'>(`/payments/${this.enc(id)}/events`);
  }

  cancel(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'cancelPayment'>(`/payments/${this.enc(id)}/cancel`, undefined, opts);
  }

  /** Requires a resolved member session. Only the sender can continue or cancel. */
  recovery(id: string) {
    return this.getJson<'getMemberPaymentRecovery'>(
      `/account-holders/self/payments/${this.enc(id)}/recovery`,
    );
  }

  cancelForMember(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'cancelMemberPayment'>(
      `/account-holders/self/payments/${this.enc(id)}/cancel`,
      undefined,
      opts,
    );
  }
}
