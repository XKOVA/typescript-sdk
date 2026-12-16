import { describe, expect, it } from 'vitest';
import { XKOVAClient } from './client';
import { XKOVAApiError, XKOVAUploadError } from './errors';

const HOLDER = 'ah_1111111111111111111111';
const IMAGE = new Blob(['image-bytes'], { type: 'image/png' });
const OBJECT_KEY = 'members/test/avatar/object';

function setup(
  options: {
    url?: string;
    expiresAt?: string;
    storageFailure?: number | Error;
    apiFailure?: number;
  } = {},
) {
  const calls: Array<{ url: URL; init: RequestInit }> = [];
  const client = XKOVAClient.forMemberSession(
    {
      baseUrl: 'https://api.example.test',
      apiKey: 'server-secret',
      fetchImpl: async (input, init = {}) => {
        const url = new URL(String(input));
        calls.push({ url, init });
        if (url.pathname.endsWith('/upload-url')) {
          if (options.apiFailure)
            return Response.json(
              {
                code: 'role_denied',
                message: 'Denied',
                correlation_id: 'corr-avatar',
              },
              { status: options.apiFailure },
            );
          return Response.json({
            upload_url: options.url ?? 'https://storage.example.test/image?signature=secret',
            object_key: OBJECT_KEY,
            expires_at: options.expiresAt ?? new Date(Date.now() + 60_000).toISOString(),
          });
        }
        if (init.method === 'PUT') {
          if (options.storageFailure instanceof Error) throw options.storageFailure;
          return new Response(null, { status: options.storageFailure ?? 200 });
        }
        if (url.pathname.endsWith('/confirm')) return Response.json({ id: HOLDER });
        return Response.json({ url: 'https://storage.example.test/view' });
      },
    },
    {
      memberSessionId: 'session-secret',
      memberAuthPublishableKey: 'app-key',
      accountHolderId: HOLDER,
    },
  );
  return { client, calls };
}

describe('SDK avatar storage boundary', () => {
  it.each(['localhost', '127.0.0.1'])(
    'uploads to local storage on %s without API credentials',
    async (host) => {
      const url = `http://${host}:9000/image?signature=local-capability`;
      const { client, calls } = setup({ url });
      await client.accountHolders.uploadAvatar(HOLDER, IMAGE);
      expect(calls[1]?.url.toString()).toBe(url);
      expect(new Headers(calls[1]?.init.headers).get('authorization')).toBeNull();
      expect(calls[1]?.init.credentials).toBe('omit');
    },
  );

  it('uses exact self avatar routes for member upload, retrieval and deletion without forwarding credentials to storage', async () => {
    const { client, calls } = setup();
    const context = { memberSessionId: 'session-secret', memberAuthPublishableKey: 'app-key' };
    await client.accountHolders.uploadSelfAvatar(context, IMAGE);
    await client.accountHolders.deleteSelfAvatar(context);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      '/v1/account-holders/self/avatar/upload-url', '/image', '/v1/account-holders/self/avatar/confirm', '/v1/account-holders/self/avatar', '/v1/account-holders/self/avatar',
    ]);
    for (const call of calls.filter((call) => call.init.method !== 'PUT')) {
      expect(new Headers(call.init.headers).get('x-member-session-id')).toBe(context.memberSessionId);
      expect(new Headers(call.init.headers).get('x-xkova-publishable-key')).toBe(context.memberAuthPublishableKey);
    }
    expect(new Headers(calls[1]!.init.headers).get('authorization')).toBeNull();
    expect(calls[1]!.init.credentials).toBe('omit');
    expect(calls[1]!.init.body).toBe(IMAGE);
  });

  it('uploads exact bytes without forwarding credentials and confirms only after storage success', async () => {
    const { client, calls } = setup();
    await expect(client.accountHolders.uploadAvatar(HOLDER, IMAGE)).resolves.toEqual({
      url: 'https://storage.example.test/view',
    });
    expect(calls.map((c) => c.init.method)).toEqual(['POST', 'PUT', 'POST', 'GET']);
    const put = calls[1]!.init;
    expect(Object.fromEntries(new Headers(put.headers))).toEqual({
      'content-type': 'image/png',
      'content-length': String(IMAGE.size),
    });
    expect(put.body).toBe(IMAGE);
    expect(put).toMatchObject({
      credentials: 'omit',
      redirect: 'error',
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
    expect(JSON.parse(String(calls[2]!.init.body))).toEqual({ object_key: OBJECT_KEY });
    expect(new Headers(calls[2]!.init.headers).get('x-member-session-id')).toBe('session-secret');
  });

  it.each([
    'http://untrusted.example/image',
    'http://localhost.example.test/image',
    'http://127.0.0.1.example.test/image',
    'file:///tmp/image',
    'https://user:password@storage.example/image',
    'https://storage.example/image#fragment',
  ])('rejects invalid storage capability %s before sending image bytes', async (url) => {
    const { client, calls } = setup({ url });
    await expect(client.accountHolders.uploadAvatar(HOLDER, IMAGE)).rejects.toBeInstanceOf(
      XKOVAUploadError,
    );
    expect(calls).toHaveLength(1);
  });

  it('rejects expired capability without refreshing or retrying it', async () => {
    const { client, calls } = setup({ expiresAt: '2000-01-01T00:00:00Z' });
    await expect(client.accountHolders.uploadAvatar(HOLDER, IMAGE)).rejects.toBeInstanceOf(
      XKOVAUploadError,
    );
    expect(calls).toHaveLength(1);
  });

  it.each([403, 503, new Error('https://storage.example/?signature=secret')])(
    'does not confirm a failed or ambiguous upload (%s)',
    async (storageFailure) => {
      const { client, calls } = setup({ storageFailure });
      await expect(client.accountHolders.uploadAvatar(HOLDER, IMAGE)).rejects.toSatisfy(
        (error: unknown) =>
          error instanceof XKOVAUploadError && !JSON.stringify(error).includes('signature=secret'),
      );
      expect(calls).toHaveLength(2);
    },
  );

  it('preserves API authorization errors before storage is touched', async () => {
    const { client, calls } = setup({ apiFailure: 403 });
    await expect(client.accountHolders.uploadAvatar(HOLDER, IMAGE)).rejects.toMatchObject({
      code: 'role_denied',
      status: 403,
      correlationId: 'corr-avatar',
    } satisfies Partial<XKOVAApiError>);
    expect(calls).toHaveLength(1);
  });

  it.each([
    new Blob([], { type: 'image/png' }),
    new Blob(['x'], { type: 'text/html' }),
    new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: 'image/png' }),
  ])('validates image type and size before calling the API', async (image) => {
    const { client, calls } = setup();
    await expect(client.accountHolders.uploadAvatar(HOLDER, image)).rejects.toBeInstanceOf(
      TypeError,
    );
    expect(calls).toHaveLength(0);
  });
});
