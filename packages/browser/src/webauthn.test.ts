import { describe, expect, it, vi } from 'vitest';
import {
  base64urlToBytes,
  bytesToBase64url,
  createXKOVAPasskey,
  getXKOVAPasskey,
  isIpAddressHost,
  XKOVAPasskeyCeremonyError,
  XKOVAPasskeyHostError,
  type XKOVACreationOptionsJSON,
  type XKOVAPasskeyHost,
  type XKOVARequestOptionsJSON,
} from './webauthn';

const bytes = (...values: number[]) => new Uint8Array(values).buffer;

const creation: XKOVACreationOptionsJSON = {
  rp: { id: 'app.example.com', name: 'Northwind Pay' },
  user: { id: 'AQID', name: 'a***@example.com', displayName: 'a***@example.com' },
  challenge: 'BAUG',
  pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
  excludeCredentials: [{ type: 'public-key', id: 'BwgJ', transports: ['internal'] }],
  authenticatorSelection: { residentKey: 'preferred', userVerification: 'required' },
  attestation: 'none',
};

const request: XKOVARequestOptionsJSON = {
  challenge: 'CgsM',
  rpId: 'app.example.com',
  allowCredentials: [{ type: 'public-key', id: 'BwgJ' }],
  userVerification: 'required',
};

function host(
  hostname: string,
  credentials?: XKOVAPasskeyHost['navigator']['credentials'],
): XKOVAPasskeyHost {
  return {
    location: { hostname },
    navigator: credentials ? { credentials } : {},
    PublicKeyCredential: function PublicKeyCredential() {},
  };
}

function registration() {
  return {
    id: 'BwgJ',
    rawId: bytes(7, 8, 9),
    type: 'public-key',
    authenticatorAttachment: 'platform',
    response: {
      clientDataJSON: bytes(1),
      attestationObject: bytes(2),
      getTransports: () => ['internal', 'hybrid'],
      getAuthenticatorData: () => bytes(3),
      getPublicKey: () => bytes(4),
      getPublicKeyAlgorithm: () => -7,
    },
    getClientExtensionResults: () => ({ credProps: { rk: true } }),
  };
}

function assertion() {
  return {
    id: 'BwgJ',
    rawId: bytes(7, 8, 9),
    type: 'public-key',
    authenticatorAttachment: 'platform',
    response: {
      clientDataJSON: bytes(1),
      authenticatorData: bytes(2),
      signature: bytes(3),
      userHandle: bytes(4),
    },
    getClientExtensionResults: () => ({}),
  };
}

describe('base64url', () => {
  it('round-trips bytes without padding', () => {
    const value = new Uint8Array([0, 251, 255, 1]);
    const encoded = bytesToBase64url(value);
    expect(encoded).not.toMatch(/[=+/]/);
    expect(Array.from(base64urlToBytes(encoded))).toEqual([0, 251, 255, 1]);
  });

  it('refuses characters outside base64url', () => {
    expect(() => base64urlToBytes('ab+/')).toThrow();
    expect(() => base64urlToBytes('a')).toThrow();
  });
});

describe('IP address hosts', () => {
  it.each(['127.0.0.1', '10.0.0.5', '[::1]', '::1', '192.168.1.20'])('%s is an IP address', (h) =>
    expect(isIpAddressHost(h)).toBe(true),
  );
  it.each(['localhost', 'app.example.com', 'app.localhost'])('%s is a host name', (h) =>
    expect(isIpAddressHost(h)).toBe(false),
  );

  it('refuses an IP host before any browser call', async () => {
    const create = vi.fn();
    const get = vi.fn();
    const window = host('127.0.0.1', { create, get });
    await expect(createXKOVAPasskey(creation, { window })).rejects.toBeInstanceOf(XKOVAPasskeyHostError);
    await expect(getXKOVAPasskey(request, { window })).rejects.toBeInstanceOf(XKOVAPasskeyHostError);
    expect(create).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
  });

  it('says to use localhost instead', async () => {
    const window = host('127.0.0.1', { create: vi.fn(), get: vi.fn() });
    await expect(createXKOVAPasskey(creation, { window })).rejects.toThrow(/localhost/);
  });
});

describe('createXKOVAPasskey', () => {
  it('converts the options and returns registration JSON', async () => {
    const create = vi.fn(async () => registration() as unknown as Credential);
    const window = host('app.example.com', { create, get: vi.fn() });
    const result = await createXKOVAPasskey(creation, { window });
    const call = create.mock.calls[0]![0] as CredentialCreationOptions;
    const publicKey = call.publicKey!;
    expect(publicKey.rp).toEqual({ id: 'app.example.com', name: 'Northwind Pay' });
    expect(Array.from(new Uint8Array(publicKey.challenge as ArrayBuffer))).toEqual([4, 5, 6]);
    expect(Array.from(new Uint8Array(publicKey.user.id as ArrayBuffer))).toEqual([1, 2, 3]);
    expect(publicKey.excludeCredentials?.[0]?.transports).toEqual(['internal']);
    expect(publicKey.authenticatorSelection?.userVerification).toBe('required');
    expect(result).toEqual({
      id: 'BwgJ',
      rawId: 'BwgJ',
      type: 'public-key',
      response: {
        clientDataJSON: 'AQ',
        attestationObject: 'Ag',
        authenticatorData: 'Aw',
        transports: ['internal', 'hybrid'],
        publicKeyAlgorithm: -7,
        publicKey: 'BA',
      },
      authenticatorAttachment: 'platform',
      clientExtensionResults: { credProps: { rk: true } },
    });
  });

  it('maps NotAllowedError to cancelled', async () => {
    const error = Object.assign(new Error('no'), { name: 'NotAllowedError' });
    const window = host('app.example.com', { create: vi.fn(async () => Promise.reject(error)), get: vi.fn() });
    const thrown = await createXKOVAPasskey(creation, { window }).catch((e: unknown) => e);
    expect(thrown).toBeInstanceOf(XKOVAPasskeyCeremonyError);
    expect((thrown as XKOVAPasskeyCeremonyError).outcome).toEqual({ kind: 'cancelled' });
    expect((thrown as XKOVAPasskeyCeremonyError).browserErrorName).toBe('NotAllowedError');
  });

  it('fails plainly when the browser has no passkey support', async () => {
    const window: XKOVAPasskeyHost = { location: { hostname: 'app.example.com' }, navigator: {} };
    const thrown = await createXKOVAPasskey(creation, { window }).catch((e: unknown) => e);
    expect((thrown as XKOVAPasskeyCeremonyError).outcome).toEqual({ kind: 'failed', reason: 'error' });
  });

  it('refuses malformed options before any browser call', async () => {
    const create = vi.fn();
    const window = host('app.example.com', { create, get: vi.fn() });
    await expect(
      createXKOVAPasskey({ ...creation, challenge: 'not base64url!' }, { window }),
    ).rejects.toThrow();
    expect(create).not.toHaveBeenCalled();
  });
});

describe('getXKOVAPasskey', () => {
  it('converts the options and returns assertion JSON', async () => {
    const get = vi.fn(async () => assertion() as unknown as Credential);
    const window = host('app.example.com', { create: vi.fn(), get });
    const result = await getXKOVAPasskey(request, { window });
    const publicKey = (get.mock.calls[0]![0] as CredentialRequestOptions).publicKey!;
    expect(publicKey.rpId).toBe('app.example.com');
    expect(publicKey.userVerification).toBe('required');
    expect(Array.from(new Uint8Array(publicKey.allowCredentials![0]!.id as ArrayBuffer))).toEqual([7, 8, 9]);
    expect(result.response).toEqual({
      clientDataJSON: 'AQ',
      authenticatorData: 'Ag',
      signature: 'Aw',
      userHandle: 'BA',
    });
  });

  it('maps a missing credential to passkey_not_found', async () => {
    const window = host('app.example.com', { create: vi.fn(), get: vi.fn(async () => null) });
    const thrown = await getXKOVAPasskey(request, { window }).catch((e: unknown) => e);
    expect((thrown as XKOVAPasskeyCeremonyError).outcome).toEqual({
      kind: 'failed',
      reason: 'passkey_not_found',
    });
  });

  it('maps NotAllowedError to cancelled', async () => {
    const error = Object.assign(new Error('no'), { name: 'NotAllowedError' });
    const window = host('app.example.com', { create: vi.fn(), get: vi.fn(async () => Promise.reject(error)) });
    const thrown = await getXKOVAPasskey(request, { window }).catch((e: unknown) => e);
    expect((thrown as XKOVAPasskeyCeremonyError).outcome).toEqual({ kind: 'cancelled' });
  });
});
