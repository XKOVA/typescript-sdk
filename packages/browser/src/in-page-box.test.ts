// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  mountXKOVAConfirmation,
  mountXKOVASignIn,
  XKOVA_IN_PAGE_TEXT,
  type XKOVABranding,
  type XKOVAInPageStartView,
} from './in-page-box';

const FRAME_ID = `xfr_${'C'.repeat(32)}`;
const NONCE = 'q'.repeat(43);
const SIGN_ORIGIN = 'https://sign.example.test';
const JKT = 'j'.repeat(43);
const ADDRESS = '0x4B2e0000000000000000000000000000000091aF';
const bytes = (...values: number[]) => new Uint8Array(values).buffer;

const northwind: XKOVABranding = {
  displayName: 'Northwind Pay',
  logoUrl: null,
  primaryColor: '#4338CA',
  surfaceColor: '#EEEDFB',
  securedByXKOVA: true,
};

const review = {
  kind: 'payment' as const,
  title: 'Confirm Payment',
  amount: { value: '15.00', asset: 'dUSDC' },
  total: { value: '15.10', asset: 'dUSDC', fee: '0.10' },
  rows: [
    { label: 'To', value: 'Sam Lee', detail: ADDRESS, kind: 'address' as const },
    { label: 'Network', value: 'Avalanche Fuji', kind: 'network' as const },
  ],
  complete: true,
};

const ready: XKOVAInPageStartView = {
  reviewDisplay: review,
  confirmation: { kind: 'passkey', passkeyStatus: 'ready' },
  signingFrame: {
    frameId: FRAME_ID,
    nonce: NONCE,
    frameUrl: `${SIGN_ORIGIN}/embedded/in-page/${FRAME_ID}`,
    frameOrigin: SIGN_ORIGIN,
  },
  expiresAt: new Date(Date.now() + 300_000).toISOString(),
};

const firstAction: XKOVAInPageStartView = {
  ...ready,
  confirmation: { kind: 'passkey', passkeyStatus: 'enrolment_required' },
};

/** A window whose passkeys and message events the test controls. The document is the real jsdom one. */
function testWindow(hostname = 'app.example.com', get?: () => Promise<unknown>) {
  const listeners: Array<(event: MessageEvent) => void> = [];
  const create = vi.fn(async () => ({
    id: 'BwgJ',
    rawId: bytes(7, 8, 9),
    type: 'public-key',
    response: { clientDataJSON: bytes(1), attestationObject: bytes(2) },
  }));
  const getFn = vi.fn(
    get ??
      (async () => ({
        id: 'BwgJ',
        rawId: bytes(7, 8, 9),
        type: 'public-key',
        response: { clientDataJSON: bytes(1), authenticatorData: bytes(2), signature: bytes(3), userHandle: null },
      })),
  );
  const open = vi.fn();
  const window = {
    location: { hostname, origin: `https://${hostname}` },
    navigator: { credentials: { create, get: getFn } },
    PublicKeyCredential: function PublicKeyCredential() {},
    document,
    open,
    addEventListener: (_type: string, listener: (event: MessageEvent) => void) => listeners.push(listener),
    removeEventListener: (_type: string, listener: (event: MessageEvent) => void) => {
      const index = listeners.indexOf(listener);
      if (index >= 0) listeners.splice(index, 1);
    },
    setTimeout: (handler: () => void, ms: number) => setTimeout(handler, ms),
    clearTimeout: (handle: unknown) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  };
  const frame = () => document.querySelector<HTMLIFrameElement>('iframe[data-xkova-signing-frame]');
  const dispatch = (event: { source: unknown; origin: string; data: unknown }) => {
    for (const listener of [...listeners]) listener(event as unknown as MessageEvent);
  };
  const fromFrame = (data: Record<string, unknown>) =>
    dispatch({ source: frame()!.contentWindow, origin: SIGN_ORIGIN, data: { nonce: NONCE, ...data } });
  // The XKOVA frame answers ready with its key thumbprint as soon as it is added
  // (before the review and the tap).
  const readied = new WeakSet<HTMLIFrameElement>();
  const observer = new MutationObserver(() => {
    const element = frame();
    if (!element || readied.has(element) || !element.contentWindow) return;
    readied.add(element);
    queueMicrotask(() => fromFrame({ type: 'xkova.inpage.ready', key_thumbprint: JKT }));
  });
  observer.observe(document.body, { childList: true, subtree: true });
  return { window: window as unknown as Window, create, get: getFn, open, frame, fromFrame, dispatch };
}

function functions(start: XKOVAInPageStartView | Promise<XKOVAInPageStartView> = ready) {
  return {
    signingOrigin: SIGN_ORIGIN,
    begin: vi.fn(async () => start),
    enrolOptions: vi.fn(async () => ({
      rp: { id: 'app.example.com', name: 'Northwind Pay' },
      user: { id: 'AQID', name: 'a***', displayName: 'a***' },
      challenge: 'BAUG',
      pubKeyCredParams: [{ type: 'public-key' as const, alg: -7 }],
    })),
    enrolVerify: vi.fn(async () => undefined),
    confirmationOptions: vi.fn(async () => ({ challenge: 'CgsM', rpId: 'app.example.com' })),
    confirm: vi.fn(async () => ({
      frameId: FRAME_ID,
      nonce: NONCE,
      frameUrl: `${SIGN_ORIGIN}/embedded/in-page/${FRAME_ID}`,
      frameOrigin: SIGN_ORIGIN,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    })),
    cancel: vi.fn(async () => undefined),
    onOutcome: vi.fn(),
    onSignInAgain: vi.fn(),
  };
}

function mountBox(container: HTMLElement) {
  return () => {
    const shadow = container.querySelector('[data-xkova-box]')?.shadowRoot ?? null;
    const root = shadow?.querySelector<HTMLElement>('section.box') ?? null;
    return {
      shadow,
      root,
      screen: root?.getAttribute('data-xkova-screen') ?? null,
      text: root?.textContent ?? '',
      mains: Array.from(root?.querySelectorAll<HTMLButtonElement>('[data-xkova-main]') ?? []),
      button: (action: string) =>
        root?.querySelector<HTMLButtonElement>(`[data-xkova-action="${action}"]`) ?? null,
      focused: shadow?.activeElement ?? null,
    };
  };
}

function setup() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  return { container, box: mountBox(container) };
}

async function screenIs(box: ReturnType<typeof mountBox>, name: string) {
  await vi.waitFor(() => expect(box().screen).toBe(name), { timeout: 5_000 });
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('mountXKOVAConfirmation: a payment', () => {
  it('shows progress as a status while it begins', () => {
    const { container, box } = setup();
    const { window } = testWindow();
    mountXKOVAConfirmation(container, {
      ...functions(new Promise<XKOVAInPageStartView>(() => undefined)),
      branding: northwind,
      window,
    });
    expect(box().screen).toBe('loading');
    expect(box().root!.querySelector('[role="status"]')).not.toBeNull();
    expect(box().mains).toHaveLength(0);
  });

  it('shows the review once, says the browser asks once, and has one main button', async () => {
    const { container, box } = setup();
    const { window, get } = testWindow();
    mountXKOVAConfirmation(container, { ...functions(), branding: northwind, window });
    await screenIs(box, 'review');
    const view = box();
    expect(view.text).toContain('Confirm Payment');
    expect(view.text).toContain('15.00');
    expect(view.text).toContain('Total 15.10 dUSDC, including a 0.10 fee');
    expect(view.text).toContain(ADDRESS); // never shortened
    expect(view.text).toContain('Avalanche Fuji');
    expect(view.text).toContain(XKOVA_IN_PAGE_TEXT.toldOnce);
    expect(view.text).toContain('Secured by XKOVA');
    expect(view.root!.querySelector('[data-xkova-step]')).toBeNull();
    expect(view.mains.map((b) => b.textContent)).toEqual(['Approve']);
    expect(view.focused).toBe(view.mains[0]);
    expect(get).not.toHaveBeenCalled(); // told in advance: nothing until the click
  });

  it('approves with one tap, signs in a hidden frame with no window, then shows Payment Sent', async () => {
    const { container, box } = setup();
    const t = testWindow();
    const f = functions();
    mountXKOVAConfirmation(container, { ...f, branding: northwind, window: t.window });
    await screenIs(box, 'review');
    box().button('approve')!.click();
    await screenIs(box, 'sending');
    expect(box().root!.querySelector('[role="status"]')).not.toBeNull();
    await vi.waitFor(() => expect(t.frame()).not.toBeNull());
    const frame = t.frame()!;
    expect(frame.style.width).toBe('1px');
    expect(frame.style.height).toBe('1px');
    expect(frame.style.opacity).toBe('0');
    expect(frame.style.display).not.toBe('none');
    expect(frame.style.visibility).not.toBe('hidden');
    expect(frame.getAttribute('allow')).toBeNull();
    expect(frame.getAttribute('src')).toBe(`${SIGN_ORIGIN}/embedded/in-page/${FRAME_ID}#n=${NONCE}`);
    t.fromFrame({ type: 'xkova.inpage.ready' });
    t.fromFrame({ type: 'xkova.inpage.complete', resource: { type: 'payment', id: 'pay_1' } });
    await screenIs(box, 'done');
    expect(box().text).toContain('Payment Sent');
    expect(box().text).toContain('15.00 dUSDC to Sam Lee. This box closes by itself.');
    await vi.waitFor(() =>
      expect(f.onOutcome).toHaveBeenCalledWith({ kind: 'complete', resource: { type: 'payment', id: 'pay_1' } }),
      { timeout: 5_000 },
    );
    expect(f.onOutcome).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-xkova-box]')).toBeNull();
    expect(t.get).toHaveBeenCalledTimes(1);
    expect(t.create).not.toHaveBeenCalled();
    expect(t.open).not.toHaveBeenCalled();
  });

  it('ignores frame messages from another origin', async () => {
    const { container, box } = setup();
    const t = testWindow();
    const f = functions();
    mountXKOVAConfirmation(container, { ...f, branding: northwind, window: t.window });
    await screenIs(box, 'review');
    box().button('approve')!.click();
    await vi.waitFor(() => expect(t.frame()).not.toBeNull());
    const complete = { type: 'xkova.inpage.complete', nonce: NONCE, resource: { type: 'payment', id: 'x' } };
    // Same window and nonce, wrong origin.
    t.dispatch({ source: t.frame()!.contentWindow, origin: 'https://evil.example', data: complete });
    // Right origin and nonce, another window.
    t.dispatch({ source: {}, origin: SIGN_ORIGIN, data: complete });
    // Right window and origin, another nonce.
    t.dispatch({ source: t.frame()!.contentWindow, origin: SIGN_ORIGIN, data: { ...complete, nonce: 'z'.repeat(43) } });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(box().screen).toBe('sending');
    expect(f.onOutcome).not.toHaveBeenCalled();
  });
});

describe('mountXKOVAConfirmation: first action (Path 1)', () => {
  it('creates the passkey first (Step 1 of 2), told in advance it is used twice, then reviews (Step 2 of 2)', async () => {
    const { container, box } = setup();
    const t = testWindow();
    const f = functions(firstAction);
    mountXKOVAConfirmation(container, { ...f, branding: northwind, window: t.window });
    await screenIs(box, 'enrol');
    let view = box();
    expect(view.root!.querySelector('[data-xkova-step]')!.textContent).toBe('Confirm Payment: Step 1 of 2');
    expect(view.text).toContain('Create a Passkey to Approve Payments');
    expect(view.text).toContain('What Happens Next');
    expect(view.text).toContain(
      'You will use your passkey twice: once to create it, once to approve this payment.',
    );
    expect(view.mains.map((b) => b.textContent)).toEqual(['Create Passkey']);
    expect(t.create).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(f.enrolOptions).toHaveBeenCalledTimes(1));
    view.button('create')!.click();
    await screenIs(box, 'review');
    view = box();
    expect(t.create).toHaveBeenCalledTimes(1);
    expect(f.enrolVerify).toHaveBeenCalledTimes(1);
    expect(f.confirmationOptions).toHaveBeenCalledTimes(1);
    expect(view.root!.querySelector('[data-xkova-step]')!.textContent).toBe('Confirm Payment: Step 2 of 2');
    expect(view.mains.map((b) => b.textContent)).toEqual(['Approve']);
  });

  it('starts with a new passkey on this device after the member signed in again', async () => {
    const { container, box } = setup();
    const t = testWindow();
    mountXKOVAConfirmation(container, { ...functions(), recoverPasskey: true, branding: northwind, window: t.window });
    await screenIs(box, 'enrol-recover');
    expect(box().text).toContain('Create a Passkey on This Device');
    expect(box().text).toContain('Your wallet and money stay the same.');
  });
});

describe('mountXKOVAConfirmation: errors say nothing was sent', () => {
  it('Escape cancels; Try Again returns to the step; Escape again closes and ends the action', async () => {
    const { container, box } = setup();
    const t = testWindow();
    const f = functions();
    mountXKOVAConfirmation(container, { ...f, branding: northwind, window: t.window });
    await screenIs(box, 'review');
    box().root!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await screenIs(box, 'error-cancelled');
    expect(box().text).toContain('Cancelled');
    expect(box().text).toContain('Nothing was sent.');
    expect(box().mains.map((b) => b.textContent)).toEqual(['Try Again']);
    box().button('retry')!.click();
    await screenIs(box, 'review');
    box().button('cancel')!.click();
    await screenIs(box, 'error-cancelled');
    box().root!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(f.cancel).toHaveBeenCalledTimes(1);
    expect(f.onOutcome).toHaveBeenCalledWith({ kind: 'cancelled' });
    expect(container.querySelector('[data-xkova-box]')).toBeNull();
  });

  it('Passkey Not Found (own sign-in): Sign In Again', async () => {
    const { container, box } = setup();
    const t = testWindow('app.example.com', async () => null);
    const f = functions();
    mountXKOVAConfirmation(container, { ...f, branding: northwind, window: t.window });
    await screenIs(box, 'review');
    box().button('approve')!.click();
    await screenIs(box, 'error-passkey-not-found');
    expect(box().text).toContain(XKOVA_IN_PAGE_TEXT.notFoundOwnSignIn);
    expect(box().mains.map((b) => b.textContent)).toEqual(['Sign In Again']);
    box().button('sign-in')!.click();
    expect(f.onSignInAgain).toHaveBeenCalledTimes(1);
    expect(f.onOutcome).toHaveBeenCalledWith({ kind: 'failed', reason: 'passkey_not_found' });
  });

  it('Passkey Not Found (XKOVA hosted sign-in): Email Me a Code', async () => {
    const { container, box } = setup();
    const t = testWindow('app.example.com', async () => null);
    mountXKOVAConfirmation(container, { ...functions(), signIn: 'xkova_hosted', branding: northwind, window: t.window });
    await screenIs(box, 'review');
    box().button('approve')!.click();
    await screenIs(box, 'error-passkey-not-found');
    expect(box().text).toContain(XKOVA_IN_PAGE_TEXT.notFoundHosted);
    expect(box().mains.map((b) => b.textContent)).toEqual(['Email Me a Code']);
  });

  it('Request Expired: Start Again', async () => {
    const { container, box } = setup();
    const t = testWindow();
    const f = functions();
    f.confirm.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'member_passkey_ceremony_expired', status: 410 }));
    mountXKOVAConfirmation(container, { ...f, branding: northwind, window: t.window });
    await screenIs(box, 'review');
    box().button('approve')!.click();
    await screenIs(box, 'error-expired');
    expect(box().text).toContain('This payment waited too long and expired. Nothing was sent.');
    box().button('again')!.click();
    expect(f.onOutcome).toHaveBeenCalledWith({ kind: 'expired' });
  });

  it('Signed Out: Sign In', async () => {
    const { container, box } = setup();
    const t = testWindow();
    const f = functions();
    f.begin.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'member_auth_session_revoked', status: 401 }));
    mountXKOVAConfirmation(container, { ...f, branding: northwind, window: t.window });
    await screenIs(box, 'error-signed-out');
    expect(box().text).toContain('Your session ended. Nothing was sent.');
    expect(box().mains.map((b) => b.textContent)).toEqual(['Sign In']);
  });

  it.each([
    ['member_auth_session_revoked', 401, 'error-signed-out'],
    ['member_passkey_ceremony_expired', 410, 'error-expired'],
    ['member_passkey_not_recognized', 404, 'error-passkey-not-found'],
  ] as const)(
    'removes the hidden signing frame as soon as a refused confirm (%s) shows its error',
    async (code, status, screen) => {
      // Lane member-developer-in-page case 9: the frame added before the tap
      // stayed on the page behind the Signed Out screen until Close.
      const { container, box } = setup();
      const t = testWindow();
      const f = functions();
      f.confirm.mockRejectedValueOnce(Object.assign(new Error('x'), { code, status }));
      mountXKOVAConfirmation(container, { ...f, branding: northwind, window: t.window });
      await screenIs(box, 'review');
      expect(t.frame()).not.toBeNull();
      const posted = vi.spyOn(t.frame()!.contentWindow!, 'postMessage');
      box().button('approve')!.click();
      await screenIs(box, screen);
      expect(posted).toHaveBeenCalledWith({ type: 'xkova.inpage.cancel', nonce: NONCE }, SIGN_ORIGIN);
      await vi.waitFor(() => expect(t.frame()).toBeNull(), { timeout: 5_000 });
      expect(f.onOutcome).not.toHaveBeenCalled(); // the screen still waits for the member
    },
  );

  it('keeps the frame behind Cancelled, whose Try Again reuses the passkey request bound to it', async () => {
    const { container, box } = setup();
    const t = testWindow(
      'app.example.com',
      async () => {
        throw Object.assign(new Error('x'), { name: 'NotAllowedError' });
      },
    );
    mountXKOVAConfirmation(container, { ...functions(), branding: northwind, window: t.window });
    await screenIs(box, 'review');
    box().button('approve')!.click();
    await screenIs(box, 'error-cancelled');
    await new Promise((resolve) => setTimeout(resolve, 1_700));
    expect(t.frame()).not.toBeNull();
  });

  it('refuses an IP address page before any passkey call', async () => {
    const { container, box } = setup();
    const t = testWindow('127.0.0.1');
    mountXKOVAConfirmation(container, { ...functions(), branding: northwind, window: t.window });
    await screenIs(box, 'review');
    box().button('approve')!.click();
    await screenIs(box, 'error-host');
    expect(box().text).toContain('Use localhost instead of 127.0.0.1');
    expect(t.get).not.toHaveBeenCalled();
  });

  it('does not say nothing was sent once the frame reached the submit step', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const { container, box } = setup();
      const t = testWindow();
      mountXKOVAConfirmation(container, { ...functions(), branding: northwind, window: t.window });
      await screenIs(box, 'review');
      await vi.waitFor(() => expect(t.frame()).not.toBeNull());
      const posted = vi.spyOn(t.frame()!.contentWindow!, 'postMessage');
      box().button('approve')!.click();
      // The frame reports a step only after the page started the signing
      // (the passkey tap and the confirmation come first).
      await vi.waitFor(() =>
        expect(posted).toHaveBeenCalledWith({ type: 'xkova.inpage.start', nonce: NONCE }, SIGN_ORIGIN),
      );
      t.fromFrame({ type: 'xkova.inpage.step', step: 'submitting' });
      await vi.advanceTimersByTimeAsync(76_000);
      await screenIs(box, 'error-unknown');
      expect(box().text).not.toContain('Nothing was sent');
      expect(box().text).toContain('Check your activity before you try again.');
    } finally {
      vi.useRealTimers();
    }
  });

  it('says nothing was sent when the wallet stalls before the submit step', async () => {
    const { container, box } = setup();
    const t = testWindow();
    mountXKOVAConfirmation(container, { ...functions(), branding: northwind, window: t.window });
    await screenIs(box, 'review');
    box().button('approve')!.click();
    await vi.waitFor(() => expect(t.frame()).not.toBeNull());
    t.fromFrame({ type: 'xkova.inpage.ready' });
    t.fromFrame({ type: 'xkova.inpage.failed', reason: 'wallet_stalled' });
    await screenIs(box, 'error');
    expect(box().text).toContain('We Could Not Finish');
    expect(box().text).toContain('Nothing was sent.');
  });
});

describe('mountXKOVAConfirmation: the signing origin', () => {
  it('refuses to mount without an exact https signing origin', () => {
    const { container } = setup();
    const { window } = testWindow();
    for (const signingOrigin of ['', 'http://sign.example.test', `${SIGN_ORIGIN}/embedded`])
      expect(() =>
        mountXKOVAConfirmation(container, { ...functions(), signingOrigin, branding: northwind, window }),
      ).toThrow(TypeError);
  });
});

describe('branding', () => {
  it('draws the same box under another brand', async () => {
    const { container, box } = setup();
    const t = testWindow();
    mountXKOVAConfirmation(container, {
      ...functions(),
      branding: { displayName: 'Harbor Wallet', logoUrl: 'http://insecure.example/logo.png', primaryColor: '#0F766E', surfaceColor: null, securedByXKOVA: true },
      window: t.window,
    });
    await screenIs(box, 'review');
    const host = container.querySelector<HTMLElement>('[data-xkova-box]')!;
    expect(host.style.getPropertyValue('--xk-primary')).toBe('#0F766E');
    expect(box().text).toContain('Harbor Wallet');
    // An insecure logo address is never loaded.
    expect(box().root!.querySelector('img')).toBeNull();
  });

  it('hides the Secured by XKOVA line when branding says so', async () => {
    const { container, box } = setup();
    const t = testWindow();
    mountXKOVAConfirmation(container, { ...functions(), branding: { ...northwind, securedByXKOVA: false }, window: t.window });
    await screenIs(box, 'review');
    expect(box().text).not.toContain('Secured by XKOVA');
  });
});

describe('mountXKOVASignIn (XKOVA hosted sign-in in the page)', () => {
  function signInFunctions() {
    return {
      sendCode: vi.fn(async () => ({ codeLength: 6 })),
      verifyCode: vi.fn(async () => ({
        isRecovery: false,
        publicKey: {
          rp: { id: 'app.example.com', name: 'Northwind Pay' },
          user: { id: 'AQID', name: 'a***', displayName: 'a***' },
          challenge: 'BAUG',
          pubKeyCredParams: [{ type: 'public-key' as const, alg: -7 }],
        },
      })),
      setupVerify: vi.fn(async () => undefined),
      passkeyOptions: vi.fn(async () => ({ challenge: 'CgsM', rpId: 'app.example.com' })),
      passkeyVerify: vi.fn(async () => undefined),
      onSignedIn: vi.fn(),
    };
  }

  it('new user: email, code, one passkey, signed in', async () => {
    const { container, box } = setup();
    const t = testWindow();
    const f = signInFunctions();
    mountXKOVASignIn(container, { ...f, branding: northwind, window: t.window });
    await screenIs(box, 'email');
    expect(box().text).toContain('Enter your email. We will send you a 6-digit code.');
    const email = box().root!.querySelector<HTMLInputElement>('input[type="email"]')!;
    expect(box().focused).toBe(email);
    email.value = 'alex@example.com';
    box().button('continue')!.click();
    await screenIs(box, 'code');
    expect(f.sendCode).toHaveBeenCalledWith('alex@example.com', { resend: false });
    expect(box().text).toContain('We sent a 6-digit code to alex@example.com.');
    box().root!.querySelector<HTMLInputElement>('input.code')!.value = '482190';
    box().button('verify')!.click();
    await screenIs(box, 'passkey');
    expect(box().text).toContain('One passkey signs you in next time and approves your payments.');
    expect(box().text).toContain('You will use your passkey once.');
    expect(box().mains.map((b) => b.textContent)).toEqual(['Create Passkey']);
    expect(t.create).not.toHaveBeenCalled();
    box().button('create')!.click();
    await vi.waitFor(() => expect(f.onSignedIn).toHaveBeenCalledTimes(1));
    expect(t.create).toHaveBeenCalledTimes(1);
    expect(f.setupVerify).toHaveBeenCalledTimes(1);
  });

  it('wrong code: says how many tries are left', async () => {
    const { container, box } = setup();
    const t = testWindow();
    const f = signInFunctions();
    f.verifyCode.mockRejectedValueOnce(
      Object.assign(new Error('x'), { code: 'member_sign_in_code_invalid', status: 403, details: { attempts_left: 2 } }),
    );
    mountXKOVASignIn(container, { ...f, branding: northwind, window: t.window });
    await screenIs(box, 'email');
    box().root!.querySelector<HTMLInputElement>('input[type="email"]')!.value = 'alex@example.com';
    box().button('continue')!.click();
    await screenIs(box, 'code');
    box().root!.querySelector<HTMLInputElement>('input.code')!.value = '000000';
    box().button('verify')!.click();
    await vi.waitFor(() => expect(box().text).toContain('That code is not right. You have 2 tries left.'));
  });

  it('Welcome Back: two choices, Use Passkey signs in with one tap', async () => {
    const { container, box } = setup();
    const t = testWindow();
    const f = signInFunctions();
    mountXKOVASignIn(container, { ...f, rememberedEmail: 'alex@example.com', branding: northwind, window: t.window });
    await screenIs(box, 'welcome');
    expect(box().text).toContain('Use your passkey if this device has it. If not, we will email you a code.');
    const passkey = box().button('passkey')!;
    const email = box().button('email')!;
    expect(passkey.textContent).toBe('Use Passkey');
    expect(email.textContent).toBe('Email Me a Code');
    expect(passkey.className).toContain('main');
    expect(email.className).toContain('main');
    await vi.waitFor(() => expect(f.passkeyOptions).toHaveBeenCalledTimes(1));
    passkey.click();
    await vi.waitFor(() => expect(f.onSignedIn).toHaveBeenCalledTimes(1));
    expect(t.get).toHaveBeenCalledTimes(1);
    expect(f.sendCode).not.toHaveBeenCalled();
  });

  it('lost passkey: Email Me a Code, then a new passkey on this device', async () => {
    const { container, box } = setup();
    const t = testWindow();
    const f = signInFunctions();
    f.verifyCode.mockResolvedValueOnce({ ...(await f.verifyCode()), isRecovery: true });
    f.verifyCode.mockClear();
    mountXKOVASignIn(container, { ...f, rememberedEmail: 'alex@example.com', branding: northwind, window: t.window });
    await screenIs(box, 'welcome');
    box().button('email')!.click();
    await screenIs(box, 'code-recover');
    expect(f.sendCode).toHaveBeenCalledWith('alex@example.com', { resend: false });
    expect(box().text).toContain('Create a new passkey on this device.');
    box().root!.querySelector<HTMLInputElement>('input.code')!.value = '482190';
    box().button('verify')!.click();
    await screenIs(box, 'passkey-recover');
    expect(box().text).toContain('Create a New Passkey');
    expect(box().text).toContain('Your old passkey is not on this device.');
  });

  it('Use Passkey on a device without it: Passkey Not Found, then Email Me a Code', async () => {
    const { container, box } = setup();
    const t = testWindow('app.example.com', async () => null);
    const f = signInFunctions();
    mountXKOVASignIn(container, { ...f, rememberedEmail: 'alex@example.com', branding: northwind, window: t.window });
    await screenIs(box, 'welcome');
    await vi.waitFor(() => expect(f.passkeyOptions).toHaveBeenCalled());
    box().button('passkey')!.click();
    await screenIs(box, 'error-passkey-not-found');
    expect(box().text).toContain('Nothing was sent.');
    box().button('email')!.click();
    await screenIs(box, 'code-recover');
  });
});
