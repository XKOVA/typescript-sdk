import { Resource, type ReqBody, type Query } from './base';
import type { XKOVAMutationOptions } from '../client';

export class IntegrationGatewaysResource extends Resource {
  list(
    query: Query<'listIntegrationGateways'> = {} as Query<'listIntegrationGateways'>,
  ) {
    return this.getJson<'listIntegrationGateways'>('/integration-gateways', query);
  }

  register(body: ReqBody<'registerIntegrationGateway'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'registerIntegrationGateway'>('/integration-gateways', body, opts);
  }

  retrieve(id: string) {
    return this.getJson<'getIntegrationGateway'>(`/integration-gateways/${this.enc(id)}`);
  }

  update(
    id: string,
    body: ReqBody<'updateIntegrationGateway'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.patchJson<'updateIntegrationGateway'>(
      `/integration-gateways/${this.enc(id)}`,
      body,
      opts,
    );
  }

  recordConformance(
    id: string,
    body: ReqBody<'recordIntegrationGatewayConformance'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'recordIntegrationGatewayConformance'>(
      `/integration-gateways/${this.enc(id)}/conformance`,
      body,
      opts,
    );
  }

  listEvents(
    id: string,
    query: Query<'listIntegrationGatewayEvents'> = {} as Query<'listIntegrationGatewayEvents'>,
  ) {
    return this.getJson<'listIntegrationGatewayEvents'>(
      `/integration-gateways/${this.enc(id)}/events`,
      query,
    );
  }

  pinCert(
    id: string,
    body: ReqBody<'pinIntegrationGatewayCert'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'pinIntegrationGatewayCert'>(
      `/integration-gateways/${this.enc(id)}/pin-cert`,
      body,
      opts,
    );
  }

  setStatus(
    id: string,
    body: ReqBody<'setIntegrationGatewayStatus'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'setIntegrationGatewayStatus'>(
      `/integration-gateways/${this.enc(id)}/status`,
      body,
      opts,
    );
  }
}
