import { describe, expect, it } from 'vitest';

import { XKOVAClient } from '../client';

function clientWithResponses(responses: readonly unknown[]) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  let index = 0;
  const fetchImpl: typeof fetch = async (input, init = {}) => {
    calls.push({ url: String(input), init });
    return new Response(JSON.stringify(responses[index++] ?? {}), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  return {
    calls,
    client: XKOVAClient.forTenant({ baseUrl: 'https://api.xkova.com', apiKey: 'key', fetchImpl }),
  };
}

describe('customer resource and workflow behavior', () => {
  it('forwards account-holder history pagination and keeps the first-page default', async () => {
    const firstPage = { data: [], next_cursor: null, has_more: false };
    const { calls, client } = clientWithResponses([firstPage, firstPage]);
    expect(await client.accountHolders.history('holder/1')).toEqual(firstPage);
    await client.accountHolders.history('holder/1', { cursor: 'next+/=', limit: 25 });
    expect(calls.map((call) => call.init.method)).toEqual(['GET', 'GET']);
    expect(new URL(calls[0]!.url).pathname).toBe('/v1/account-holders/holder%2F1/history');
    expect(new URL(calls[0]!.url).search).toBe('');
    expect(new URL(calls[1]!.url).searchParams.get('cursor')).toBe('next+/=');
    expect(new URL(calls[1]!.url).searchParams.get('limit')).toBe('25');
  });

  it('reads exact-member action readiness without starting a ceremony', async () => {
    const context = {
      memberSessionId: '00000000-0000-4000-8000-000000000001',
      memberAuthPublishableKey: 'xkova_pk_sandbox_test',
      accountHolderId: 'ah_exact',
    };
    const readiness = {
      authorization_method: 'hosted_passkey',
      setup_status: 'recovery_acknowledgement_required',
      action_authorization_enabled: true,
      requires_fresh_proof: true,
      provider_status: 'not_checked',
    };
    const projection = {
      session_id: context.memberSessionId,
      account_holder_id: context.accountHolderId,
      action_readiness: readiness,
    };
    const { calls, client } = clientWithResponses([
      projection,
      { ...projection, account_holder_id: 'ah_other' },
      { ...projection, action_readiness: { ...readiness, requires_fresh_proof: false } },
    ]);
    expect(await client.accountHolders.selfActionReadiness(context)).toEqual(readiness);
    await expect(client.accountHolders.selfActionReadiness(context)).rejects.toThrow(
      'different session or account holder',
    );
    await expect(client.accountHolders.selfActionReadiness(context)).rejects.toThrow('invalid');
    expect(calls.every((call) => call.init.method === 'GET')).toBe(true);
    expect(
      calls.every(
        (call) =>
          new Headers(call.init.headers).get('x-member-session-id') === context.memberSessionId,
      ),
    ).toBe(true);
  });
  it('scopes self-wallet operations to the opaque member session only', async () => {
    const { calls, client } = clientWithResponses([{}, {}, { status: 'pending' }]);
    const context = {
      memberSessionId: '00000000-0000-4000-8000-000000000001',
      memberAuthPublishableKey: `xkova_pk_sandbox_${'p'.repeat(24)}`,
    };

    await client.accountHolders.listSelfWallets(context);
    await client.accountHolders.selfWalletReadiness(context);
    await client.accountHolders.ensureSelfWalletProvisioning(context, {
      idempotencyKey: 'wallet-provisioning-0001',
    });

    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      '/v1/account-holders/self/wallets',
      '/v1/account-holders/self/wallet-readiness',
      '/v1/account-holders/self/wallet-provision',
    ]);
    for (const call of calls) {
      expect(new Headers(call.init.headers).get('x-member-session-id')).toBe(
        context.memberSessionId,
      );
      expect(new Headers(call.init.headers).get('x-xkova-publishable-key')).toBe(
        context.memberAuthPublishableKey,
      );
    }
    expect(calls[2]!.init.body).toBeUndefined();
    expect(new Headers(calls[2]!.init.headers).get('idempotency-key')).toBe(
      'wallet-provisioning-0001',
    );
  });

  it('selects the exact member-auth application for origin and redirect configuration', async () => {
    const { calls, client } = clientWithResponses([{}, {}, {}, {}, {}, {}]);
    const applicationId = '00000000-0000-4000-8000-000000000100';
    const originId = '00000000-0000-4000-8000-000000000101';
    const redirectId = '00000000-0000-4000-8000-000000000102';

    await client.tenant.listAllowedOrigins({ application_id: applicationId });
    await client.tenant.createAllowedOrigin({
      application_id: applicationId,
      origin: 'https://app.example.test',
    });
    await client.tenant.deleteAllowedOrigin(originId, { application_id: applicationId });
    await client.tenant.listRedirectUrls({ application_id: applicationId });
    await client.tenant.createRedirectUrl({
      application_id: applicationId,
      purpose: 'authorization_result',
      url: 'https://app.example.test/auth/callback',
    });
    await client.tenant.deleteRedirectUrl(redirectId, { application_id: applicationId });

    for (const call of calls) {
      expect(new Headers(call.init.headers).get('x-xkova-publishable-key')).toBeNull();
    }
    expect(calls.map((call) => new URL(call.url).searchParams.get('application_id'))).toEqual([
      applicationId,
      null,
      applicationId,
      applicationId,
      null,
      applicationId,
    ]);
    expect(JSON.parse(String(calls[1]!.init.body))).toEqual({
      application_id: applicationId,
      origin: 'https://app.example.test',
    });
    expect(JSON.parse(String(calls[4]!.init.body))).toEqual({
      application_id: applicationId,
      purpose: 'authorization_result',
      url: 'https://app.example.test/auth/callback',
    });
  });

  it('manages Hosted Auth applications through the tenant resource', async () => {
    const application = {
      id: '00000000-0000-4000-8000-000000000200',
      workspace_id: '00000000-0000-4000-8000-000000000201',
      api_key_id: `key_${'A'.repeat(22)}`,
      api_key_name: 'Example BFF',
      api_key_prefix: 'xkova_sk_sandbox_',
      publishable_key: `xkova_pk_sandbox_${'p'.repeat(24)}`,
      name: 'Example Hosted Auth',
      provider_kind: 'xkova_hosted',
      enrollment_mode: 'open',
      is_default: true,
      status: 'active',
      config_version: 1,
      session_policy_version: 1,
      max_auth_age_seconds: 3600,
      required_acr_values: [],
      origins: [],
      redirects: [],
      created_at: '2026-08-28T12:00:00.000Z',
      updated_at: '2026-08-28T12:00:00.000Z',
    } as const;
    const { calls, client } = clientWithResponses([
      { data: [application], next_cursor: null, has_more: false },
      application,
      { ...application, enrollment_mode: 'invite_only' },
      {},
    ]);

    const listed = await client.tenant.listMemberAuthApplications({ limit: 25 });
    const created = await client.tenant.createHostedApplication(
      {
        api_key_id: application.api_key_id,
        name: application.name,
        enrollment_mode: 'open',
        is_default: true,
      },
      { idempotencyKey: 'hosted-create-0001' },
    );
    const updated = await client.tenant.updateHostedApplication(
      application.id,
      { enrollment_mode: 'invite_only' },
      { idempotencyKey: 'hosted-update-0001' },
    );
    await client.tenant.disableHostedApplication(application.id, {
      idempotencyKey: 'hosted-delete-0001',
    });

    expect(listed.data).toEqual([application]);
    expect(listed.next_cursor).toBeNull();
    expect(listed.has_more).toBe(false);
    expect(created.provider_kind).toBe('xkova_hosted');
    expect(updated.enrollment_mode).toBe('invite_only');
    expect(calls.map((call) => `${call.init.method} ${new URL(call.url).pathname}`)).toEqual([
      'GET /v1/tenant/member-auth/applications',
      'POST /v1/tenant/member-auth/applications/hosted',
      `PATCH /v1/tenant/member-auth/applications/${application.id}`,
      `DELETE /v1/tenant/member-auth/applications/${application.id}`,
    ]);
    expect(new URL(calls[0]!.url).searchParams.get('limit')).toBe('25');
    expect(
      calls.slice(1).map((call) => new Headers(call.init.headers).get('idempotency-key')),
    ).toEqual(['hosted-create-0001', 'hosted-update-0001', 'hosted-delete-0001']);
    expect(JSON.parse(String(calls[1]!.init.body))).toEqual({
      api_key_id: application.api_key_id,
      name: application.name,
      enrollment_mode: 'open',
      is_default: true,
    });
    expect(JSON.parse(String(calls[2]!.init.body))).toEqual({
      enrollment_mode: 'invite_only',
    });
  });

  it('requires and forwards the off-ramp chain reference', async () => {
    const { calls, client } = clientWithResponses([{ address: '0x1' }]);
    await client.ramps.offRampBurnAddress({ chain_ref: 'eip155:43114' });
    expect(new URL(calls[0]!.url).searchParams.get('chain_ref')).toBe('eip155:43114');
  });

  it('initiates off-ramp with the resolved burn address and request', async () => {
    const { calls, client } = clientWithResponses([
      { address: '0x1' },
      { id: 'off-1', status: 'pending' },
    ]);
    const result = await client.workflows.offRampInitiate('eip155:43114', {} as never, {
      idempotencyKey: 'off-ramp-1',
    });
    expect(result.burnAddress).toEqual({ address: '0x1' });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      '/v1/off-ramp-requests/burn-address',
      '/v1/off-ramp-requests',
    ]);
  });

  it('cancels a polling workflow while waiting between attempts', async () => {
    const controller = new AbortController();
    const { client } = clientWithResponses([
      { customer_token_id: 'token-1' },
      { id: 'token-1', status: 'pending' },
    ]);
    const running = client.workflows.tokenDeploy('erc20', {} as never, {
      signal: controller.signal,
      poll: { attempts: 3, intervalMs: 10_000 },
    });
    await Promise.resolve();
    await Promise.resolve();
    controller.abort(new Error('cancelled'));
    await expect(running).rejects.toThrow('cancelled');
  });
});
