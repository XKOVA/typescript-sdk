import { describe, expect, it, vi } from 'vitest';

import { createMemberClient } from './client';

describe('MemberClient', () => {
  it('uses only a same-origin BFF session and request marker', async () => {
    const fetcher = vi.fn(async () =>
      Response.json({
        signed_in: true,
        account_holder_id: 'ah_self',
        email: null,
        expires_at: '2026-08-27T12:00:00.000Z',
      }),
    );
    const client = createMemberClient({ basePath: '/api/member', fetch: fetcher });

    await client.getSession();

    expect(fetcher).toHaveBeenCalledWith(
      '/api/member/auth/session',
      expect.objectContaining({
        credentials: 'same-origin',
        redirect: 'error',
        headers: { 'x-xkova-member-request': '1' },
      }),
    );
    const headers = fetcher.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(headers['authorization']).toBeUndefined();
    expect(headers['x-member-session-id']).toBeUndefined();
    expect(headers['x-oidc-id-token']).toBeUndefined();
  });

  it('obtains a session-bound CSRF token and sends it on mutations', async () => {
    const expiresAt = Math.floor((Date.now() + 10 * 60 * 1_000) / 1_000) * 1_000;
    const csrfToken = `xkv1.${expiresAt / 1_000}.${'n'.repeat(24)}.${'m'.repeat(43)}`;
    const fetcher = vi.fn(async (url: string | URL | Request) => {
      if (String(url) === '/api/member/auth/csrf') {
        return Response.json({
          csrf_token: csrfToken,
          expires_at: new Date(expiresAt).toISOString(),
        });
      }
      return Response.json({ ok: true });
    });
    const client = createMemberClient({ basePath: '/api/member', fetch: fetcher });

    await client.signOut();

    expect(fetcher).toHaveBeenNthCalledWith(
      1,
      '/api/member/auth/csrf',
      expect.objectContaining({
        method: 'GET',
        credentials: 'same-origin',
        headers: { 'x-xkova-member-request': '1' },
      }),
    );
    expect(fetcher).toHaveBeenNthCalledWith(
      2,
      '/api/member/auth/logout',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'x-xkova-member-csrf': csrfToken,
          'x-xkova-member-request': '1',
        }),
      }),
    );
  });

  it('rejects malformed BFF CSRF projections', async () => {
    const fetcher = vi.fn(async () =>
      Response.json({
        csrf_token: 'not-a-token',
        expires_at: '2020-01-01T00:00:00.000Z',
      }),
    );
    const client = createMemberClient({ fetch: fetcher });

    await expect(client.signOut()).rejects.toThrow('invalid CSRF projection');
  });

  it('rejects expired BFF CSRF projections', async () => {
    const expiresAt = Math.floor((Date.now() - 60_000) / 1_000) * 1_000;
    const fetcher = vi.fn(async () =>
      Response.json({
        csrf_token: `xkv1.${expiresAt / 1_000}.${'n'.repeat(24)}.${'m'.repeat(43)}`,
        expires_at: new Date(expiresAt).toISOString(),
      }),
    );
    const client = createMemberClient({ fetch: fetcher });

    await expect(client.signOut()).rejects.toThrow('expired CSRF projection');
  });

  it('rejects direct or protocol-relative API destinations', () => {
    expect(() => createMemberClient({ basePath: 'https://api.xkova.com' })).toThrow(/same-origin/);
    expect(() => createMemberClient({ basePath: '//api.xkova.com' })).toThrow(/same-origin/);
  });

  it('requests bodyless self-wallet provisioning without authority selectors', async () => {
    const { fetcher } = csrfAwareFetcher({ status: 'pending' });
    const client = createMemberClient({ fetch: fetcher });

    await expect(client.ensureWalletProvisioning()).resolves.toEqual({ status: 'pending' });

    const init = fetcher.mock.calls[1]?.[1];
    expect(init?.method).toBe('POST');
    expect(init?.body).toBeUndefined();
    expect(init?.headers).not.toHaveProperty('content-type');
  });

  it('leaves provider selection to the registered BFF application', async () => {
    const fetcher = vi.fn(async () => Response.json({ authorization_url: '/provider/authorize' }));
    const client = createMemberClient({ fetch: fetcher });

    await client.launchAuth({ return_path: '/dashboard' });

    const init = fetcher.mock.calls[0]?.[1];
    expect(JSON.parse(String(init?.body))).toEqual({ return_path: '/dashboard' });
  });

  it('can revoke only the current BFF-held member session', async () => {
    const { fetcher } = csrfAwareFetcher({ ok: true });
    const client = createMemberClient({ fetch: fetcher });

    await client.signOut();

    const init = fetcher.mock.calls[1]?.[1];
    expect(JSON.parse(String(init?.body))).toEqual({ scope: 'session' });
  });

  it('allows only narrow Account Center intents through the same-origin BFF', async () => {
    const { fetcher } = csrfAwareFetcher({
      handoff_url: 'https://member-login.example/account?handoff=opaque',
      expires_at: '2026-09-03T20:00:00.000Z',
    });
    const client = createMemberClient({ fetch: fetcher });

    await client.createAccountCenterHandoff({
      intent: 'security',
      return_path: '/security',
    });
    expect(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body))).toEqual({
      intent: 'security',
      return_path: '/security',
    });
    expect(() =>
      client.createAccountCenterHandoff({
        intent: 'profile' as never,
        return_path: '/profile',
      }),
    ).toThrow('intent is unsupported');
  });

  it('launches only supported exact member actions through the same-origin BFF', async () => {
    const { fetcher } = csrfAwareFetcher({
      authorization_url: 'https://member-login.example/account?action=opaque',
      expires_at: '2026-09-03T20:00:00.000Z',
    });
    const client = createMemberClient({ fetch: fetcher });

    await client.beginMemberAction({
      resource_type: 'payment',
      resource_id: 'pay_example',
      action: 'sign',
      return_path: '/payments/pay_example',
    });
    expect(fetcher.mock.calls[1]?.[0]).toBe('/api/member/actions/authorize');
    expect(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body))).toEqual({
      resource_type: 'payment',
      resource_id: 'pay_example',
      action: 'sign',
      return_path: '/payments/pay_example',
    });
    expect(() =>
      client.beginMemberAction({
        resource_type: 'payment',
        resource_id: 'pay_example',
        action: 'cancel',
        return_path: '/payments/pay_example',
      }),
    ).toThrow('unsupported');
    expect(() =>
      client.beginMemberAction({
        resource_type: 'payment',
        resource_id: 'pay_example',
        action: 'sign',
        return_path: 'https://attacker.example/return',
      }),
    ).toThrow('same-origin');
  });

  it('does not expose raw wallet authority, generic money movement, or arbitrary requests', () => {
    const client = createMemberClient({ fetch: vi.fn() as never }) as unknown as Record<
      string,
      unknown
    >;
    for (const forbidden of [
      'contacts',
      'createTransfer',
      'createRamp',
      'issueWalletDerivationChallenge',
      'getWalletDerivationCredential',
      'registerWallet',
      'request',
    ]) {
      expect(client[forbidden]).toBeUndefined();
    }
  });
});

function csrfAwareFetcher(result: unknown): { readonly fetcher: ReturnType<typeof vi.fn> } {
  const expiresAt = Math.floor((Date.now() + 10 * 60 * 1_000) / 1_000) * 1_000;
  const token = `xkv1.${expiresAt / 1_000}.${'n'.repeat(24)}.${'m'.repeat(43)}`;
  return {
    fetcher: vi.fn(async (url: string | URL | Request) =>
      String(url).endsWith('/auth/csrf')
        ? Response.json({ csrf_token: token, expires_at: new Date(expiresAt).toISOString() })
        : Response.json(result),
    ),
  };
}
