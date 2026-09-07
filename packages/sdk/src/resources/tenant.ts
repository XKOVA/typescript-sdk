import { Resource, type Query, type ReqBody } from './base';
import type { XKOVAMutationOptions, XKOVARequestControl } from '../client';

export class TenantResource extends Resource {
  retrieve() {
    return this.getJson<'getTenant'>('/tenant');
  }

  policies() {
    return this.getJson<'getTenantPolicies'>('/tenant/policies');
  }

  listMemberAuthApplications(
    query: Query<'listMemberAuthApplications'> = {} as Query<'listMemberAuthApplications'>,
    control?: XKOVARequestControl,
  ) {
    return this.getJson<'listMemberAuthApplications'>(
      '/tenant/member-auth/applications',
      query,
      control,
    );
  }

  createHostedApplication(
    body: ReqBody<'createMemberAuthHostedApplication'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'createMemberAuthHostedApplication'>(
      '/tenant/member-auth/applications/hosted',
      body,
      opts,
    );
  }

  updateHostedApplication(
    id: string,
    body: ReqBody<'updateMemberAuthApplication'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.patchJson<'updateMemberAuthApplication'>(
      `/tenant/member-auth/applications/${this.enc(id)}`,
      body,
      opts,
    );
  }

  disableHostedApplication(id: string, opts?: XKOVAMutationOptions) {
    return this.deleteJson<'deleteMemberAuthApplication'>(
      `/tenant/member-auth/applications/${this.enc(id)}`,
      opts,
    );
  }

  configureOidcApplication(
    body: ReqBody<'configureMemberAuthOidcApplication'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.putJson<'configureMemberAuthOidcApplication'>(
      '/tenant/member-auth/application',
      body,
      opts,
    );
  }

  listAllowedOrigins(
    query: Query<'listMemberAuthAllowedOrigins'>,
    control?: XKOVARequestControl,
  ) {
    return this.getJson<'listMemberAuthAllowedOrigins'>(
      '/tenant/member-auth/allowed-origins',
      query,
      control,
    );
  }

  createAllowedOrigin(
    body: ReqBody<'createMemberAuthAllowedOrigin'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'createMemberAuthAllowedOrigin'>(
      '/tenant/member-auth/allowed-origins',
      body,
      opts,
    );
  }

  deleteAllowedOrigin(
    id: string,
    query: Query<'deleteMemberAuthAllowedOrigin'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.deleteJson<'deleteMemberAuthAllowedOrigin'>(
      `/tenant/member-auth/allowed-origins/${this.enc(id)}`,
      opts,
      query as Record<string, string>,
    );
  }

  listRedirectUrls(
    query: Query<'listMemberAuthRedirectUrls'>,
    control?: XKOVARequestControl,
  ) {
    return this.getJson<'listMemberAuthRedirectUrls'>(
      '/tenant/member-auth/redirect-urls',
      query,
      control,
    );
  }

  createRedirectUrl(
    body: ReqBody<'createMemberAuthRedirectUrl'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'createMemberAuthRedirectUrl'>(
      '/tenant/member-auth/redirect-urls',
      body,
      opts,
    );
  }

  deleteRedirectUrl(
    id: string,
    query: Query<'deleteMemberAuthRedirectUrl'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.deleteJson<'deleteMemberAuthRedirectUrl'>(
      `/tenant/member-auth/redirect-urls/${this.enc(id)}`,
      opts,
      query as Record<string, string>,
    );
  }
}
