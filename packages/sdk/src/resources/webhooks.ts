/**
 * Verify incoming deliveries with `verifyWebhookSignature` from
 * `@xkova/sdk/webhook` before processing them. It checks HMAC-SHA256 signatures.
 */
import { Resource, type ReqBody, type Query } from './base';
import type { XKOVAMutationOptions } from '../client';

export class WebhooksResource extends Resource {
  list(query: Query<'listWebhookEndpoints'> = {} as Query<'listWebhookEndpoints'>) {
    return this.getJson<'listWebhookEndpoints'>('/webhook-endpoints', query);
  }

  create(body: ReqBody<'createWebhookEndpoint'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'createWebhookEndpoint'>('/webhook-endpoints', body, opts);
  }

  retrieve(id: string) {
    return this.getJson<'getWebhookEndpoint'>(`/webhook-endpoints/${this.enc(id)}`);
  }

  update(id: string, body: ReqBody<'updateWebhookEndpoint'>, opts?: XKOVAMutationOptions) {
    return this.patchJson<'updateWebhookEndpoint'>(
      `/webhook-endpoints/${this.enc(id)}`,
      body,
      opts,
    );
  }

  delete(id: string, opts?: XKOVAMutationOptions) {
    return this.deleteJson<'deleteWebhookEndpoint'>(
      `/webhook-endpoints/${this.enc(id)}`,
      opts,
    );
  }

  rotateSecret(
    id: string,
    opts?: XKOVAMutationOptions,
    body?: ReqBody<'rotateWebhookEndpointSecret'>,
  ) {
    return this.postJson<'rotateWebhookEndpointSecret'>(
      `/webhook-endpoints/${this.enc(id)}/rotate`,
      body,
      opts,
    );
  }

  test(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'testWebhookEndpoint'>(
      `/webhook-endpoints/${this.enc(id)}/test`,
      undefined,
      opts,
    );
  }

  listEventTypes() {
    return this.getJson<'listWebhookEventTypes'>('/webhook-event-types');
  }

  listDeliveries(query: Query<'listWebhookDeliveries'> = {} as Query<'listWebhookDeliveries'>) {
    return this.getJson<'listWebhookDeliveries'>('/webhook-deliveries', query);
  }

  retrieveDelivery(id: string) {
    return this.getJson<'getWebhookDelivery'>(`/webhook-deliveries/${this.enc(id)}`);
  }

  replayDelivery(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'replayWebhookDelivery'>(
      `/webhook-deliveries/${this.enc(id)}/replay`,
      undefined,
      opts,
    );
  }

  bulkReplayDeliveries(
    body: ReqBody<'bulkReplayWebhookDeliveries'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'bulkReplayWebhookDeliveries'>(
      '/webhook-deliveries/bulk-replay',
      body,
      opts,
    );
  }
}
