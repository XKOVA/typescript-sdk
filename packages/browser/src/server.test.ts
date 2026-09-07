import { describe, expect, it } from 'vitest';

import {
  readMemberSessionReference,
  serializeClearedMemberSessionCookie,
  serializeMemberSessionCookie,
} from './server';

describe('member BFF server helpers', () => {
  it('writes only a strict, secure, host-only opaque session cookie', () => {
    const reference = 'r'.repeat(43);
    const value = serializeMemberSessionCookie({
      cookieName: '__Host-pcu_session',
      reference,
      maxAgeSeconds: 300,
    });
    expect(value).toBe(
      `__Host-pcu_session=${reference}; Path=/; Max-Age=300; HttpOnly; Secure; SameSite=Strict`,
    );
    expect(value).not.toContain('Domain=');
    expect(readMemberSessionReference(value, '__Host-pcu_session')).toBe(reference);
    expect(serializeClearedMemberSessionCookie('__Host-pcu_session')).toContain('Max-Age=0');
  });

  it('requires the __Host cookie prefix', () => {
    expect(() =>
      serializeMemberSessionCookie({
        cookieName: 'pcu_session',
        reference: 'r'.repeat(43),
        maxAgeSeconds: 300,
      }),
    ).toThrow(/__Host/);
  });

  it('treats a malformed hostile cookie as absent', () => {
    expect(
      readMemberSessionReference('__Host-pcu_session=%E0%A4%A', '__Host-pcu_session'),
    ).toBeNull();
  });

  it('rejects a non-opaque reference', () => {
    expect(() =>
      serializeMemberSessionCookie({
        cookieName: '__Host-pcu_session',
        reference: 'short',
        maxAgeSeconds: 300,
      }),
    ).toThrow(/reference/);
  });
});
