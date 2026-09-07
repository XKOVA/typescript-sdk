import {
  constants,
  createHash,
  generateKeyPairSync,
  randomUUID,
  sign as cryptoSign,
  verify as cryptoVerify,
  type KeyObject,
} from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';

import { XKOVAClient } from './client';
import type {
  XKOVARequestSignInput,
  XKOVARequestSigner,
  XKOVARequestSigningAlgorithm,
} from './request-signing';

interface FetchCall {
  url: string;
  init: RequestInit;
}

interface TestCredential {
  algorithm: XKOVARequestSigningAlgorithm;
  credentialId: string;
  privateKey: KeyObject;
  publicKey: KeyObject;
}

function credential(algorithm: XKOVARequestSigningAlgorithm): TestCredential {
  const pair =
    algorithm === 'ecdsa-p256-sha256'
      ? generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
      : algorithm === 'ed25519'
        ? generateKeyPairSync('ed25519')
        : generateKeyPairSync('rsa', { modulusLength: 2048 });
  return {
    algorithm,
    credentialId: randomUUID(),
    privateKey: pair.privateKey,
    publicKey: pair.publicKey,
  };
}

function sign(credentialValue: TestCredential, data: Uint8Array): Uint8Array {
  if (credentialValue.algorithm === 'ed25519') {
    return cryptoSign(null, data, credentialValue.privateKey);
  }
  if (credentialValue.algorithm === 'ecdsa-p256-sha256') {
    return cryptoSign('sha256', data, {
      key: credentialValue.privateKey,
      dsaEncoding: 'ieee-p1363',
    });
  }
  return cryptoSign('sha256', data, {
    key: credentialValue.privateKey,
    padding: constants.RSA_PKCS1_PSS_PADDING,
    saltLength: 32,
  });
}

function signer(
  credentialValue: TestCredential,
  inputs: XKOVARequestSignInput[] = [],
): XKOVARequestSigner {
  return {
    credentialId: credentialValue.credentialId,
    algorithm: credentialValue.algorithm,
    async sign(input) {
      inputs.push(input);
      await Promise.resolve();
      return sign(credentialValue, input.data);
    },
  };
}

function recordingFetch(body: unknown = {}): {
  calls: FetchCall[];
  fetchImpl: typeof fetch;
} {
  const calls: FetchCall[] = [];
  return {
    calls,
    fetchImpl: async (input, init = {}) => {
      calls.push({ url: String(input), init });
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    },
  };
}

function digest(body: Uint8Array): string {
  return `sha-256=:${createHash('sha256').update(body).digest('base64')}:`;
}

function bodyText(call: FetchCall): string {
  if (typeof call.init.body !== 'string') {
    throw new Error('test expected the SDK to send its once-serialized JSON string');
  }
  return call.init.body;
}

function verifyCapturedRequest(
  call: FetchCall,
  credentialValue: TestCredential,
  tamper: {
    url?: string;
    method?: string;
    body?: string;
    headers?: Readonly<Record<string, string | null>>;
  } = {},
): boolean {
  const headers = new Headers(call.init.headers);
  for (const [name, value] of Object.entries(tamper.headers ?? {})) {
    if (value === null) headers.delete(name);
    else headers.set(name, value);
  }
  const signatureInput = headers.get('signature-input');
  const signatureField = headers.get('signature');
  if (!signatureInput?.startsWith('xkova=') || !signatureField) return false;
  const serializedParams = signatureInput.slice('xkova='.length);
  const componentMatch = /^\(([^)]*)\)/.exec(serializedParams);
  if (!componentMatch) return false;
  const components = [...(componentMatch[1] ?? '').matchAll(/"([@a-z0-9-]+)"/g)].map(
    (match) => match[1] as string,
  );
  const url = new URL(tamper.url ?? call.url);
  const body = new TextEncoder().encode(tamper.body ?? bodyText(call));
  const contentDigest = headers.get('content-digest');
  if (contentDigest !== null && contentDigest !== digest(body)) return false;

  const lines: string[] = [];
  for (const component of components) {
    const value =
      component === '@method'
        ? (tamper.method ?? String(call.init.method)).toUpperCase()
        : component === '@authority'
          ? url.host
          : component === '@path'
            ? url.pathname
            : component === '@query'
              ? url.search || '?'
              : headers.get(component);
    if (value === null) return false;
    lines.push(`"${component}": ${value}`);
  }
  lines.push(`"@signature-params": ${serializedParams}`);
  const signatureMatch = /^xkova=:([A-Za-z0-9+/]+={0,2}):$/.exec(signatureField);
  if (!signatureMatch?.[1]) return false;
  const signature = Buffer.from(signatureMatch[1], 'base64');
  const data = new TextEncoder().encode(lines.join('\n'));

  if (credentialValue.algorithm === 'ed25519') {
    return cryptoVerify(null, data, credentialValue.publicKey, signature);
  }
  if (credentialValue.algorithm === 'ecdsa-p256-sha256') {
    return cryptoVerify(
      'sha256',
      data,
      { key: credentialValue.publicKey, dsaEncoding: 'ieee-p1363' },
      signature,
    );
  }
  return cryptoVerify(
    'sha256',
    data,
    {
      key: credentialValue.publicKey,
      padding: constants.RSA_PKCS1_PSS_PADDING,
      saltLength: 32,
    },
    signature,
  );
}

describe('XKOVAClient asymmetric request signing', () => {
  it('fails a production mutation before fetch when no signer is configured', async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://api.xkova.com',
      apiKey: 'xkv_live_example',
      fetchImpl,
    });

    await expect(
      client.payments.create({ amount: '10.00' } as never, {
        idempotencyKey: 'idem-required-signer',
      }),
    ).rejects.toThrow('production mutations require a configured asymmetric request signer');
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('keeps production reads bearer-only even when a signer is configured', async () => {
    const signingCredential = credential('ed25519');
    const requestSigner = signer(signingCredential);
    const signSpy = vi.spyOn(requestSigner, 'sign');
    const { calls, fetchImpl } = recordingFetch({ data: [] });
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://api.xkova.com',
      apiKey: 'xkv_live_example',
      requestSigner,
      fetchImpl,
    });

    await client.chains.listAvailable();

    const headers = new Headers(calls[0]!.init.headers);
    expect(headers.get('authorization')).toBe('Bearer xkv_live_example');
    expect(headers.has('signature-input')).toBe(false);
    expect(headers.has('signature')).toBe(false);
    expect(signSpy).not.toHaveBeenCalled();
  });

  it('leaves sandbox mutations unsigned unless a signer is configured', async () => {
    const { calls, fetchImpl } = recordingFetch();
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_example',
      fetchImpl,
    });

    await client.payments.create({ amount: '10.00' } as never, {
      idempotencyKey: 'idem-sandbox-unsigned',
    });

    const headers = new Headers(calls[0]!.init.headers);
    expect(headers.has('signature-input')).toBe(false);
    expect(headers.has('signature')).toBe(false);
    expect(headers.has('content-digest')).toBe(false);
  });

  it.each<XKOVARequestSigningAlgorithm>(['ecdsa-p256-sha256', 'ed25519', 'rsa-pss-sha256'])(
    'passes the credential-pinned %s algorithm to the signer and verifies it',
    async (algorithm) => {
      const signingCredential = credential(algorithm);
      const inputs: XKOVARequestSignInput[] = [];
      const { calls, fetchImpl } = recordingFetch();
      const client = XKOVAClient.forTenant({
        baseUrl: 'https://sandbox-api.xkova.com',
        apiKey: 'xkv_test_example',
        requestSigner: signer(signingCredential, inputs),
        fetchImpl,
      });

      await client.payments.create({ amount: '10.00' } as never, {
        idempotencyKey: `idem-${algorithm}`,
      });

      expect(inputs).toHaveLength(1);
      expect(inputs[0]).toMatchObject({
        algorithm,
        credentialId: signingCredential.credentialId,
      });
      const signatureInput = new Headers(calls[0]!.init.headers).get('signature-input');
      expect(signatureInput).not.toContain(';alg=');
      expect(signatureInput).toContain(
        `;keyid="${signingCredential.credentialId}";tag="xkova-production-mutation-v1"`,
      );
      const freshness = /;created=(\d+);expires=(\d+);nonce="([A-Za-z0-9_-]+)"/.exec(
        signatureInput ?? '',
      );
      expect(Number(freshness?.[2]) - Number(freshness?.[1])).toBe(45);
      expect(freshness?.[3]).toMatch(/^[A-Za-z0-9_-]{22,}$/);
      expect(verifyCapturedRequest(calls[0]!, signingCredential)).toBe(true);
    },
  );

  it('signs the exact final URL, body, authorization, and present routed headers', async () => {
    const signingCredential = credential('ecdsa-p256-sha256');
    const inputs: XKOVARequestSignInput[] = [];
    const { calls, fetchImpl } = recordingFetch();
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://api.xkova.com:8443/v1',
      apiKey: 'xkv_live_exact',
      requestSigner: signer(signingCredential, inputs),
      fetchImpl,
    });
    const body = { amount: '10.00', memo: 'café' };

    await client.requestJson({
      method: 'POST',
      path: '/payments/id%2Fpart',
      query: { expand: 'fees', ids: ['pay-a', 'pay-b'] },
      body,
      idempotencyKey: 'idem-exact',
      headers: {
        'X-Member-Session-Id': '00000000-0000-4000-8000-000000000001',
        'X-XKOVA-Publishable-Key': 'xkova_pk_sandbox_example',
        'X-Account-Holder-Id': 'ah_1',
        'X-Sender-Wallet-Id': 'wal_1',
        'X-Sandbox-Scenario': 'success',
      },
    });

    const call = calls[0]!;
    const sentBody = bodyText(call);
    const contentDigest = digest(new TextEncoder().encode(sentBody));
    expect(sentBody).toBe(JSON.stringify(body));
    expect(new Headers(call.init.headers).get('content-digest')).toBe(contentDigest);
    expect(new TextDecoder().decode(inputs[0]!.data).split('\n')).toEqual([
      '"@method": POST',
      '"@authority": api.xkova.com:8443',
      '"@path": /v1/payments/id%2Fpart',
      '"@query": ?expand=fees&ids=pay-a%2Cpay-b',
      '"authorization": Bearer xkv_live_exact',
      `"content-digest": ${contentDigest}`,
      '"content-type": application/json',
      '"idempotency-key": idem-exact',
      '"x-member-session-id": 00000000-0000-4000-8000-000000000001',
      '"x-xkova-publishable-key": xkova_pk_sandbox_example',
      '"x-account-holder-id": ah_1',
      '"x-sender-wallet-id": wal_1',
      '"x-sandbox-scenario": success',
      expect.stringMatching(
        /^"@signature-params": \("@method" "@authority" "@path" "@query" "authorization" "content-digest" "content-type" "idempotency-key" "x-member-session-id" "x-xkova-publishable-key" "x-account-holder-id" "x-sender-wallet-id" "x-sandbox-scenario"\);created=\d+;expires=\d+;nonce="[A-Za-z0-9_-]{22,}";keyid="[0-9a-f-]{36}";tag="xkova-production-mutation-v1"$/,
      ),
    ]);
    expect(verifyCapturedRequest(call, signingCredential)).toBe(true);
  });

  it('rejects body, URL, authorization, idempotency, and routed-header tampering', async () => {
    const signingCredential = credential('ed25519');
    const { calls, fetchImpl } = recordingFetch();
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://api.xkova.com',
      apiKey: 'xkv_live_tamper',
      requestSigner: signer(signingCredential),
      fetchImpl,
    });

    await client.requestJson({
      method: 'POST',
      path: '/payments/pay%2F1',
      query: { expand: 'fees' },
      body: { amount: '10.00' },
      idempotencyKey: 'idem-tamper',
      headers: {
        'X-Member-Session-Id': '00000000-0000-4000-8000-000000000001',
        'X-XKOVA-Publishable-Key': 'xkova_pk_sandbox_example',
        'X-Account-Holder-Id': 'ah_1',
        'X-Sender-Wallet-Id': 'wal_1',
        'X-Sandbox-Scenario': 'success',
      },
    });

    const original = calls[0]!;
    expect(verifyCapturedRequest(original, signingCredential)).toBe(true);
    expect(
      verifyCapturedRequest(original, signingCredential, {
        body: '{"amount":"999.00"}',
      }),
    ).toBe(false);
    expect(
      verifyCapturedRequest(original, signingCredential, {
        url: 'https://attacker.test/v1/payments/pay%2F1?expand=fees',
      }),
    ).toBe(false);
    expect(
      verifyCapturedRequest(original, signingCredential, {
        url: 'https://api.xkova.com/v1/payments/other?expand=fees',
      }),
    ).toBe(false);
    expect(
      verifyCapturedRequest(original, signingCredential, {
        url: 'https://api.xkova.com/v1/payments/pay%2F1?expand=none',
      }),
    ).toBe(false);
    expect(
      verifyCapturedRequest(original, signingCredential, {
        method: 'DELETE',
      }),
    ).toBe(false);
    for (const header of [
      'authorization',
      'content-digest',
      'content-type',
      'idempotency-key',
      'x-member-session-id',
      'x-xkova-publishable-key',
      'x-account-holder-id',
      'x-sender-wallet-id',
      'x-sandbox-scenario',
    ]) {
      expect(
        verifyCapturedRequest(original, signingCredential, {
          headers: { [header]: 'tampered' },
        }),
        header,
      ).toBe(false);
    }
  });

  it('keeps idempotency stable while generating a fresh signature for an explicit retry', async () => {
    const signingCredential = credential('ed25519');
    const { calls, fetchImpl } = recordingFetch();
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://api.xkova.com',
      apiKey: 'xkv_live_retry',
      requestSigner: signer(signingCredential),
      fetchImpl,
    });
    const options = { idempotencyKey: 'idem-stable-retry' };

    await client.payments.create({ amount: '10.00' } as never, options);
    await client.payments.create({ amount: '10.00' } as never, options);

    const firstHeaders = new Headers(calls[0]!.init.headers);
    const secondHeaders = new Headers(calls[1]!.init.headers);
    expect(firstHeaders.get('idempotency-key')).toBe('idem-stable-retry');
    expect(secondHeaders.get('idempotency-key')).toBe('idem-stable-retry');
    expect(secondHeaders.get('signature-input')).not.toBe(firstHeaders.get('signature-input'));
    expect(secondHeaders.get('signature')).not.toBe(firstHeaders.get('signature'));
    expect(verifyCapturedRequest(calls[0]!, signingCredential)).toBe(true);
    expect(verifyCapturedRequest(calls[1]!, signingCredential)).toBe(true);
  });

  it('rejects non-P1363 P-256 signatures before fetch', async () => {
    const signingCredential = credential('ecdsa-p256-sha256');
    const { calls, fetchImpl } = recordingFetch();
    const requestSigner: XKOVARequestSigner = {
      credentialId: signingCredential.credentialId,
      algorithm: signingCredential.algorithm,
      sign: ({ data }) => cryptoSign('sha256', data, signingCredential.privateKey),
    };
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://api.xkova.com',
      apiKey: 'xkv_live_der',
      requestSigner,
      fetchImpl,
    });

    await expect(
      client.payments.create({ amount: '10.00' } as never, {
        idempotencyKey: 'idem-der',
      }),
    ).rejects.toThrow('64-byte IEEE P1363');
    expect(calls).toHaveLength(0);
  });

  it('validates the credential, algorithm, and 30 through 60 second lifetime', () => {
    const valid = credential('ed25519');
    expect(() =>
      XKOVAClient.forTenant({
        baseUrl: 'https://api.xkova.com',
        apiKey: 'xkv_live_invalid',
        requestSigner: { ...signer(valid), lifetimeSeconds: 29 },
      }),
    ).toThrow('integer from 30 through 60');
    expect(() =>
      XKOVAClient.forTenant({
        baseUrl: 'https://api.xkova.com',
        apiKey: 'xkv_live_invalid',
        requestSigner: { ...signer(valid), lifetimeSeconds: 61 },
      }),
    ).toThrow('integer from 30 through 60');
    expect(() =>
      XKOVAClient.forTenant({
        baseUrl: 'https://api.xkova.com',
        apiKey: 'xkv_live_invalid',
        requestSigner: { ...signer(valid), credentialId: 'not-a-uuid' },
      }),
    ).toThrow('credentialId must be a UUID');
    expect(() =>
      XKOVAClient.forTenant({
        baseUrl: 'https://api.xkova.com',
        apiKey: 'xkv_live_invalid',
        requestSigner: { ...signer(valid), credentialId: '-'.repeat(36) },
      }),
    ).toThrow('credentialId must be a UUID');
    expect(() =>
      XKOVAClient.forTenant({
        baseUrl: 'https://api.xkova.com',
        apiKey: 'xkv_live_invalid',
        requestSigner: {
          ...signer(valid),
          algorithm: 'unsupported' as XKOVARequestSigningAlgorithm,
        },
      }),
    ).toThrow('Unsupported XKOVA request-signing algorithm');
  });
});
