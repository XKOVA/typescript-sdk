import { Resource, type ReqBody, type Query } from './base';
import type { XKOVAMutationOptions } from '../client';

export interface PaymentRequestApprovalContext {
  senderWalletId: string;
  accountHolderId: string;
}

export class PaymentRequestsResource extends Resource {
  list(query: Query<'listPaymentRequests'> = {} as Query<'listPaymentRequests'>) {
    return this.getJson<'listPaymentRequests'>('/payment-requests', query);
  }
  create(body: ReqBody<'createPaymentRequest'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'createPaymentRequest'>('/payment-requests', body, opts);
  }
  retrieve(id: string) {
    return this.getJson<'getPaymentRequest'>(`/payment-requests/${this.enc(id)}`);
  }
  approve(id: string, context: PaymentRequestApprovalContext, opts?: XKOVAMutationOptions) {
    return this.postJson<'approvePaymentRequest'>(
      `/payment-requests/${this.enc(id)}/approve`,
      undefined,
      opts,
      undefined,
      {
        'X-Sender-Wallet-Id': context.senderWalletId,
        'X-Account-Holder-Id': context.accountHolderId,
      },
    );
  }
  cancel(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'cancelPaymentRequestByPost'>(
      `/payment-requests/${this.enc(id)}/cancel`,
      undefined,
      opts,
    );
  }
  decline(id: string, body: ReqBody<'declinePaymentRequest'> = {}, opts?: XKOVAMutationOptions) {
    return this.postJson<'declinePaymentRequest'>(
      `/payment-requests/${this.enc(id)}/decline`,
      body,
      opts,
    );
  }
  remind(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'remindPaymentRequest'>(
      `/payment-requests/${this.enc(id)}/remind`,
      undefined,
      opts,
    );
  }
}
