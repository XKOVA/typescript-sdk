import { Resource, type ReqBody, type Query } from './base';
import type { XKOVAMutationOptions } from '../client';

export class BrandingResource extends Resource {
  get() {
    return this.getJson<'getBranding'>('/branding');
  }
  upsert(body: ReqBody<'upsertBranding'>, opts?: XKOVAMutationOptions) {
    return this.putJson<'upsertBranding'>('/branding', body, opts);
  }
  /** Public (unauthenticated, Origin-gated) branding for member surfaces. */
  public(query: Query<'getPublicBranding'> = {} as Query<'getPublicBranding'>) {
    return this.getJson<'getPublicBranding'>('/public/branding', query);
  }
  listEmailDomains() {
    return this.getJson<'listEmailDomains'>('/branding/email-domains');
  }
  addEmailDomain(body: ReqBody<'addEmailDomain'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'addEmailDomain'>('/branding/email-domains', body, opts);
  }
  deleteEmailDomain(id: string, opts?: XKOVAMutationOptions) {
    return this.deleteJson<'removeEmailDomain'>(`/branding/email-domains/${this.enc(id)}`, opts);
  }
  verifyEmailDomain(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'verifyEmailDomain'>(
      `/branding/email-domains/${this.enc(id)}/verify`,
      undefined,
      opts,
    );
  }
  /** Upload bytes to the returned URL, then confirm its opaque key as the same tenant. */
  logoUploadUrl(body: ReqBody<'brandingLogoUploadUrl'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'brandingLogoUploadUrl'>('/branding/logo/upload-url', body, opts);
  }
  /** Publish a newly issued upload. Saved logo URLs or keys are not upload keys. */
  confirmLogo(body: ReqBody<'confirmBrandingLogo'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'confirmBrandingLogo'>('/branding/logo', body, opts);
  }
  deleteLogo(opts?: XKOVAMutationOptions) {
    return this.deleteJson<'deleteBrandingLogo'>('/branding/logo', opts);
  }
}
