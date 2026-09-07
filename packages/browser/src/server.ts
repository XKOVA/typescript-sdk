export function readMemberSessionReference(
  cookieHeader: string | null,
  cookieName: string,
): string | null {
  assertHostCookieName(cookieName);
  if (!cookieHeader) return null;
  for (const segment of cookieHeader.split(';')) {
    const separator = segment.indexOf('=');
    if (separator === -1) continue;
    const name = segment.slice(0, separator).trim();
    if (name !== cookieName) continue;
    const value = segment.slice(separator + 1).trim();
    if (value.length === 0) return null;
    try {
      const decoded = decodeURIComponent(value);
      return isOpaqueReference(decoded) ? decoded : null;
    } catch {
      return null;
    }
  }
  return null;
}

export function serializeMemberSessionCookie(input: {
  readonly cookieName: string;
  readonly reference: string;
  readonly maxAgeSeconds: number;
}): string {
  assertHostCookieName(input.cookieName);
  assertOpaqueReference(input.reference);
  if (!Number.isSafeInteger(input.maxAgeSeconds) || input.maxAgeSeconds <= 0) {
    throw new TypeError('member session cookie max age must be a positive integer');
  }
  return `${input.cookieName}=${encodeURIComponent(input.reference)}; Path=/; Max-Age=${input.maxAgeSeconds}; HttpOnly; Secure; SameSite=Strict`;
}

export function serializeClearedMemberSessionCookie(cookieName: string): string {
  assertHostCookieName(cookieName);
  return `${cookieName}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}

function assertHostCookieName(cookieName: string): void {
  if (!/^__Host-[A-Za-z0-9_-]+$/.test(cookieName)) {
    throw new TypeError('member session cookie name must use the __Host- prefix');
  }
}

function assertOpaqueReference(reference: string): void {
  if (!isOpaqueReference(reference)) {
    throw new TypeError('member session reference is malformed');
  }
}

function isOpaqueReference(reference: string): boolean {
  return /^[A-Za-z0-9_-]{43,128}$/.test(reference);
}
