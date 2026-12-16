import { describe, expect, it, vi } from 'vitest';
import {
  confirmXKOVAAction,
  inPageErrorEnd,
  XKOVAInPageUsageError,
  XKOVAPasskeyCeremonyError,
  XKOVAPasskeyHostError,
  type XKOVAInPageStartView,
} from './in-page';

const FRAME_ID = `xfr_${'B'.repeat(32)}`;
const NONCE = 'k'.repeat(43);
const ORIGIN = 'https://sign.example.test';
const JKT = 'j'.repeat(43);
const bytes = (...values: number[]) => new Uint8Array(values).buffer;

const review = {
  kind: 'payment' as const,
  title: 'Confirm Payment',
  amount: { value: '15.00', asset: 'dUSDC' },
  total: { value: '15.10', asset: 'dUSDC', fee: '0.10' },
  rows: [{ label: 'To', value: 'Sam Lee', detail: '0x4B2e00000000000000000000000000000000091aF', kind: 'address' as const }],
  complete: true,
};

const signingFrame = {
  frameId: FRAME_ID,
  nonce: NONCE,
  frameUrl: `${ORIGIN}/embedded/in-page/${FRAME_ID}`,
  frameOrigin: ORIGIN,
};

const ready: XKOVAInPageStartView = {
  reviewDisplay: review,
  confirmation: { kind: 'passkey', passkeyStatus: 'ready' },
  signingFrame,
  expiresAt: new Date(Date.now() + 300_000).toISOString(),
};

const signingTarget = () => ({
  frameId: FRAME_ID,
  nonce: NONCE,
  frameUrl: `${ORIGIN}/embedded/in-page/${FRAME_ID}`,
  frameOrigin: ORIGIN,
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
});

/** A window with passkeys and a frame that answers like the XKOVA signing frame. */
function fakeWindow(options: {
  hostname?: string;
  get?: () => Promise<unknown>;
  frameAnswer?: (nonce: string) => unknown;
}) {
  const listeners: Array<(event: MessageEvent) => void> = [];
  const create = vi.fn(async () => ({
    id: 'BwgJ',
    rawId: bytes(7, 8, 9),
    type: 'public-key',
    response: { clientDataJSON: bytes(1), attestationObject: bytes(2) },
  }));
  const get = vi.fn(
    options.get ??
      (async () => ({
        id: 'BwgJ',
        rawId: bytes(7, 8, 9),
        type: 'public-key',
        response: { clientDataJSON: bytes(1), authenticatorData: bytes(2), signature: bytes(3), userHandle: null },
      })),
  );
  const open = vi.fn();
  const posted: Array<{ type: string; nonce: string }> = [];
  const frameWindow = {
    postMessage(message: { type: string; nonce: string }) {
      posted.push(message);
      if (message.type !== 'xkova.inpage.start') return;
      queueMicrotask(() => {
        const answer = options.frameAnswer?.(message.nonce) ?? {
          type: 'xkova.inpage.complete',
          nonce: message.nonce,
          resource: { type: 'payment', id: 'pay_1' },
        };
        dispatch({ source: frameWindow, origin: ORIGIN, data: answer });
      });
    },
  };
  const dispatch = (event: unknown) => {
    for (const listener of [...listeners]) listener(event as MessageEvent);
  };
  const window = {
    location: { hostname: options.hostname ?? 'bank.example.com', origin: `https://${options.hostname ?? 'bank.example.com'}` },
    navigator: { credentials: { create, get } },
    PublicKeyCredential: function PublicKeyCredential() {},
    open,
    document: {
      createElement: () => {
        const frame = {
          style: { cssText: '' },
          contentWindow: frameWindow,
          setAttribute: () => undefined,
          remove: () => undefined,
          set src(_value: string) {
            queueMicrotask(() =>
              dispatch({
                source: frameWindow,
                origin: ORIGIN,
                data: { type: 'xkova.inpage.ready', nonce: NONCE, key_thumbprint: JKT },
              }),
            );
          },
        };
        return frame;
      },
      body: { appendChild: () => undefined },
    },
    addEventListener: (_type: string, listener: (event: MessageEvent) => void) => listeners.push(listener),
    removeEventListener: (_type: string, listener: (event: MessageEvent) => void) => {
      const index = listeners.indexOf(listener);
      if (index >= 0) listeners.splice(index, 1);
    },
    setTimeout: (handler: () => void, ms: number) => setTimeout(handler, ms),
    clearTimeout: (handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  };
  return { window: window as unknown as Window, create, get, open, posted };
}

function functions(start: XKOVAInPageStartView = ready) {
  return {
    signingOrigin: ORIGIN,
    begin: vi.fn(async () => start),
    enrolOptions: vi.fn(async () => ({
      rp: { id: 'bank.example.com', name: 'Bank' },
      user: { id: 'AQID', name: 'm', displayName: 'm' },
      challenge: 'BAUG',
      pubKeyCredParams: [{ type: 'public-key' as const, alg: -7 }],
    })),
    enrolVerify: vi.fn(async () => undefined),
    confirmationOptions: vi.fn(async () => ({ challenge: 'CgsM', rpId: 'bank.example.com' })),
    confirm: vi.fn(async () => signingTarget()),
    cancel: vi.fn(async () => undefined),
    onOutcome: vi.fn(),
    onSignInAgain: vi.fn(),
  };
}

describe('confirmXKOVAAction (bank, no XKOVA screen)', () => {
  it('runs one passkey tap, then the hidden signing, and reports complete', async () => {
    const { window, create, get, open } = fakeWindow({});
    const f = functions();
    const outcome = await confirmXKOVAAction({ ...f, window });
    expect(outcome).toEqual({ kind: 'complete', resource: { type: 'payment', id: 'pay_1' } });
    expect(create).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledTimes(1);
    // The passkey request is bound to the frame key, asked for before the tap.
    expect(f.confirmationOptions).toHaveBeenCalledWith(JKT);
    expect(f.confirmationOptions.mock.invocationCallOrder[0]!).toBeLessThan(get.mock.invocationCallOrder[0]!);
    expect(f.confirm).toHaveBeenCalledTimes(1);
    expect(f.onOutcome).toHaveBeenCalledWith(outcome);
    expect(open).not.toHaveBeenCalled();
    expect(f.cancel).not.toHaveBeenCalled();
  });

  it('creates the passkey first on the member first action, then asks for it once', async () => {
    const { window, create, get } = fakeWindow({});
    const f = functions({ ...ready, confirmation: { kind: 'passkey', passkeyStatus: 'enrolment_required' } });
    const outcome = await confirmXKOVAAction({ ...f, window });
    expect(outcome.kind).toBe('complete');
    expect(create).toHaveBeenCalledTimes(1);
    expect(f.enrolVerify).toHaveBeenCalledTimes(1);
    expect(f.confirmationOptions).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledTimes(1);
    // Created before it was used.
    expect(create.mock.invocationCallOrder[0]!).toBeLessThan(get.mock.invocationCallOrder[0]!);
  });

  it('reports cancelled and ends the action on the server when the member stops the passkey prompt', async () => {
    const error = Object.assign(new Error('no'), { name: 'NotAllowedError' });
    const { window } = fakeWindow({ get: async () => Promise.reject(error) });
    const f = functions();
    await expect(confirmXKOVAAction({ ...f, window })).resolves.toEqual({ kind: 'cancelled' });
    expect(f.confirm).not.toHaveBeenCalled();
    expect(f.cancel).toHaveBeenCalledTimes(1);
  });

  it('maps a frame failure', async () => {
    const { window } = fakeWindow({
      frameAnswer: (nonce) => ({ type: 'xkova.inpage.failed', nonce, reason: 'wallet_stalled' }),
    });
    await expect(confirmXKOVAAction({ ...functions(), window })).resolves.toEqual({
      kind: 'failed',
      reason: 'wallet_stalled',
    });
  });

  it('asks the member to sign in again when the session ended', async () => {
    const { window } = fakeWindow({});
    const f = functions();
    f.confirm.mockRejectedValueOnce(Object.assign(new Error('ended'), { code: 'member_auth_session_revoked', status: 401 }));
    await expect(confirmXKOVAAction({ ...f, window })).resolves.toEqual({ kind: 'failed', reason: 'signed_out' });
    expect(f.onSignInAgain).toHaveBeenCalledTimes(1);
  });

  it('refuses an incomplete review without asking for the passkey', async () => {
    const { window, get } = fakeWindow({});
    const f = functions({ ...ready, reviewDisplay: { ...review, complete: false } });
    await expect(confirmXKOVAAction({ ...f, window })).resolves.toEqual({ kind: 'failed', reason: 'error' });
    expect(get).not.toHaveBeenCalled();
  });

  it('throws a usage error for the bank own confirmation step', async () => {
    const { window } = fakeWindow({});
    const f = functions({ ...ready, confirmation: { kind: 'institution_step_up' } });
    await expect(confirmXKOVAAction({ ...f, window })).rejects.toBeInstanceOf(XKOVAInPageUsageError);
  });

  it('refuses a missing or non-origin signing origin before any request', async () => {
    const { window, get } = fakeWindow({});
    const f = functions();
    await expect(confirmXKOVAAction({ ...f, signingOrigin: 'http://sign.example.test', window })).rejects.toBeInstanceOf(TypeError);
    await expect(confirmXKOVAAction({ ...f, signingOrigin: `${ORIGIN}/x`, window })).rejects.toBeInstanceOf(TypeError);
    expect(f.begin).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
  });

  it('never starts the frame when the server returns a target on another origin', async () => {
    const { window, posted } = fakeWindow({});
    const f = functions();
    f.confirm.mockResolvedValueOnce({
      ...signingTarget(),
      frameUrl: `https://evil.example.test/embedded/in-page/${FRAME_ID}`,
      frameOrigin: 'https://evil.example.test',
    });
    await expect(confirmXKOVAAction({ ...f, window })).resolves.toEqual({ kind: 'failed', reason: 'error' });
    expect(posted.some((message) => message.type === 'xkova.inpage.start')).toBe(false);
  });

  it('adds no frame and asks for no passkey when the start names a frame on another origin', async () => {
    const { window, get } = fakeWindow({});
    const f = functions({
      ...ready,
      signingFrame: {
        ...signingFrame,
        frameUrl: `https://evil.example.test/embedded/in-page/${FRAME_ID}`,
        frameOrigin: 'https://evil.example.test',
      },
    });
    const appended = vi.spyOn((window as unknown as { document: { body: { appendChild: () => void } } }).document.body, 'appendChild');
    await expect(confirmXKOVAAction({ ...f, window })).resolves.toEqual({ kind: 'failed', reason: 'error' });
    expect(appended).not.toHaveBeenCalled();
    expect(f.confirmationOptions).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
  });

  it('never calls the passkey API on an IP address page', async () => {
    const { window, get } = fakeWindow({ hostname: '127.0.0.1' });
    await expect(confirmXKOVAAction({ ...functions(), window })).resolves.toEqual({ kind: 'failed', reason: 'error' });
    expect(get).not.toHaveBeenCalled();
  });
});

describe('inPageErrorEnd', () => {
  it.each([
    [new XKOVAPasskeyCeremonyError({ kind: 'cancelled' }), 'cancelled'],
    [new XKOVAPasskeyCeremonyError({ kind: 'failed', reason: 'passkey_not_found' }), 'passkey_not_found'],
    [new XKOVAPasskeyHostError('127.0.0.1'), 'host'],
    [{ code: 'member_passkey_not_recognized', status: 403 }, 'passkey_not_found'],
    [{ code: 'member_passkey_ceremony_expired', status: 410 }, 'expired'],
    [{ code: 'member_auth_token_expired', status: 401 }, 'signed_out'],
    [{ code: null, status: 401 }, 'signed_out'],
    [{ code: 'internal_error', status: 500 }, 'error'],
    [new Error('network'), 'error'],
  ])('classifies %o as %s', (error, end) => {
    expect(inPageErrorEnd(error)).toBe(end);
  });
});
