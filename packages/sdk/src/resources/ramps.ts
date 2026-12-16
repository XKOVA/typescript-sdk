import { Resource, type ReqBody, type Query } from './base';
import type { XKOVAMutationOptions, XKOVARequestControl } from '../client';

export interface RampRequestOptions extends XKOVAMutationOptions {
  sandboxScenario?: string;
}

function rampHeaders(opts: RampRequestOptions): Record<string, string> | undefined {
  if (opts.sandboxScenario === undefined) return undefined;
  return {
    ...(opts.sandboxScenario !== undefined && { 'X-Sandbox-Scenario': opts.sandboxScenario }),
  };
}

export type SandboxFundingBody = Omit<ReqBody<'createFundingRequest'>, 'stablecoin'>;

export class RampsResource extends Resource {
  listFunding(
    query: Query<'listFundingRequests'> = {} as Query<'listFundingRequests'>,
    control?: XKOVARequestControl,
  ) {
    return this.getJson<'listFundingRequests'>('/funding-requests', query, control);
  }

  createFunding(body: ReqBody<'createFundingRequest'>, opts: RampRequestOptions = {}) {
    return this.postJson<'createFundingRequest'>(
      '/funding-requests',
      body,
      opts,
      undefined,
      rampHeaders(opts),
    );
  }

  /**
   * One-call sandbox funding convenience. This invokes the normal funding
   * request operation and therefore returns the same production-shaped ramp
   * resource, state transitions, webhooks, and idempotency behavior.
   *
   * Once `state` is `settled`, `transaction_hash` is the verified transaction
   * that delivered the dUSDC on `chain`. It is null until then; read the
   * request again with `getFunding(id)` while it is not settled.
   */
  fundSandboxWallet(body: SandboxFundingBody, opts: RampRequestOptions = {}) {
    const funding: ReqBody<'createFundingRequest'> = {
      ...body,
      stablecoin: 'dUSDC',
    };
    return this.createFunding(funding, opts);
  }

  /**
   * Read a funding request. `state` is its progress; `transaction_hash` is set
   * only on a settled request whose delivery transaction XKOVA verified.
   */
  getFunding(id: string) {
    return this.getJson<'getFundingRequest'>(`/funding-requests/${this.enc(id)}`);
  }

  listOffRamp(query: Query<'listOffRampRequests'> = {} as Query<'listOffRampRequests'>) {
    return this.getJson<'listOffRampRequests'>('/off-ramp-requests', query);
  }

  createOffRamp(body: ReqBody<'createOffRampRequest'>, opts: RampRequestOptions = {}) {
    return this.postJson<'createOffRampRequest'>(
      '/off-ramp-requests',
      body,
      opts,
      undefined,
      rampHeaders(opts),
    );
  }

  getOffRamp(id: string) {
    return this.getJson<'getOffRampRequest'>(`/off-ramp-requests/${this.enc(id)}`);
  }

  /** Resolve the partner redeem (burn) address for an off-ramp. */
  offRampBurnAddress(query: Query<'getOffRampBurnAddress'>, control?: XKOVARequestControl) {
    return this.getJson<'getOffRampBurnAddress'>(
      '/off-ramp-requests/burn-address',
      query as Record<string, string>,
      control,
    );
  }
}
