import { Resource, type ReqBody } from './base';
import type { XKOVAMutationOptions } from '../client';

/** Current workforce human's canonical wallet, never selected by browser identity. */
export class WorkforceWalletsResource extends Resource {
  list() {
    return this.getJson<'workforceWalletList'>('/workforce-auth/me/wallets');
  }

  /** Fresh exact human proof is required before a hosted wallet action can start. */
  provision(options?: XKOVAMutationOptions) {
    return this.postJson<'workforceWalletProvision'>(
      '/workforce-auth/me/wallets/provision',
      undefined,
      options,
    );
  }

  /** Activate after proof of possession on the XKOVA-hosted page. */
  register(body: ReqBody<'workforceWalletRegister'>, options?: XKOVAMutationOptions) {
    return this.postJson<'workforceWalletRegister'>(
      '/workforce-auth/me/wallets/register',
      body,
      options,
    );
  }

  /** Binds one ceremony to the current resource's frozen Safe digest and nonce. */
  signingBootstrap(
    body: ReqBody<'workforceWalletSigningBootstrap'>,
    options?: XKOVAMutationOptions,
  ) {
    return this.postJson<'workforceWalletSigningBootstrap'>(
      '/workforce-auth/me/wallets/signing-bootstrap',
      body,
      options,
    );
  }

  hostedStatus(id: string) {
    return this.getJson<'workforceWalletHostedStatus'>(
      `/workforce-auth/me/wallets/hosted/${encodeURIComponent(id)}`,
    );
  }

  completeHostedSignature(
    body: ReqBody<'workforceWalletHostedSignature'>,
    options?: XKOVAMutationOptions,
  ) {
    return this.postJson<'workforceWalletHostedSignature'>(
      '/workforce-auth/me/wallets/hosted/signatures',
      body,
      options,
    );
  }
}
