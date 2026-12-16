import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  checkedXKOVASigningOrigin,
  inPageFrameMessage,
  inPageSigningTarget,
  prepareXKOVAHiddenSigning,
  XKOVAHiddenSigningUnavailableError,
  XKOVA_FRAME_READY_LIMIT_MS,
  XKOVA_HIDDEN_FRAME_STYLE,
  XKOVA_SUBMIT_LIMIT_MS,
  XKOVA_WALLET_STEP_LIMIT_MS,
  type XKOVAInPageSigningTargetView,
  type XKOVASigningHost,
} from './hidden-signing';

const FRAME_ID = `xfr_${'A'.repeat(32)}`;
const NONCE = 'n'.repeat(43);
const ORIGIN = 'https://sign.example.test';
const JKT = 'k'.repeat(43);
const READY = { type: 'xkova.inpage.ready', nonce: NONCE, key_thumbprint: JKT };

function target(overrides: Partial<XKOVAInPageSigningTargetView> = {}): XKOVAInPageSigningTargetView {
  return {
    frameId: FRAME_ID,
    nonce: NONCE,
    frameUrl: `${ORIGIN}/embedded/in-page/${FRAME_ID}`,
    frameOrigin: ORIGIN,
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    ...overrides,
  };
}

class FakeFrameWindow {
  readonly posted: Array<{ message: unknown; origin: string }> = [];
  postMessage(message: unknown, origin: string) {
    this.posted.push({ message, origin });
  }
}

class FakeFrame {
  readonly attributes = new Map<string, string>();
  readonly style = { cssText: '' };
  readonly contentWindow = new FakeFrameWindow();
  src = '';
  removed = false;
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }
  remove() {
    this.removed = true;
  }
}

class FakeHost implements XKOVASigningHost {
  readonly frames: FakeFrame[] = [];
  readonly listeners: Array<(event: MessageEvent) => void> = [];
  readonly location = { origin: 'https://app.example.com' };
  readonly document = {
    createElement: (tag: string) => {
      expect(tag).toBe('iframe');
      const frame = new FakeFrame();
      this.frames.push(frame);
      return frame;
    },
    body: { appendChild: (_node: unknown) => undefined },
  } as unknown as Document;
  addEventListener(_type: 'message', listener: (event: MessageEvent) => void) {
    this.listeners.push(listener);
  }
  removeEventListener(_type: 'message', listener: (event: MessageEvent) => void) {
    const index = this.listeners.indexOf(listener);
    if (index >= 0) this.listeners.splice(index, 1);
  }
  setTimeout(handler: () => void, timeout: number) {
    return setTimeout(handler, timeout);
  }
  clearTimeout(handle: unknown) {
    clearTimeout(handle as ReturnType<typeof setTimeout>);
  }
  frame() {
    return this.frames[0]!;
  }
  send(data: unknown, from: { source?: unknown; origin?: string } = {}) {
    const event = {
      source: from.source === undefined ? this.frame().contentWindow : from.source,
      origin: from.origin ?? ORIGIN,
      data,
    } as unknown as MessageEvent;
    for (const listener of [...this.listeners]) listener(event);
  }
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('inPageSigningTarget', () => {
  it('puts the nonce in the fragment only', () => {
    const checked = inPageSigningTarget(target(), { signingOrigin: ORIGIN });
    expect(checked.entryUrl).toBe(`${ORIGIN}/embedded/in-page/${FRAME_ID}#n=${NONCE}`);
    expect(new URL(checked.entryUrl).search).toBe('');
  });

  it.each([
    ['plain http', { frameUrl: `http://sign.example.test/embedded/in-page/${FRAME_ID}`, frameOrigin: 'http://sign.example.test' }],
    ['origin mismatch', { frameOrigin: 'https://other.example.test' }],
    ['wrong path', { frameUrl: `${ORIGIN}/embedded/sign/${FRAME_ID}` }],
    ['query', { frameUrl: `${ORIGIN}/embedded/in-page/${FRAME_ID}?x=1` }],
    ['fragment', { frameUrl: `${ORIGIN}/embedded/in-page/${FRAME_ID}#x` }],
    ['a path that only ends with the frame path', { frameUrl: `${ORIGIN}/attacker/embedded/in-page/${FRAME_ID}` }],
    ['a trailing slash', { frameUrl: `${ORIGIN}/embedded/in-page/${FRAME_ID}/` }],
    ['user info', { frameUrl: `https://user:pass@sign.example.test/embedded/in-page/${FRAME_ID}` }],
    [
      'a consistent target on another origin',
      { frameUrl: `https://evil.example.test/embedded/in-page/${FRAME_ID}`, frameOrigin: 'https://evil.example.test' },
    ],
    ['bad frame id', { frameId: 'xfr_short' }],
    ['bad nonce', { nonce: 'short' }],
  ])('refuses %s', (_name, overrides) => {
    expect(() => inPageSigningTarget(target(overrides), { signingOrigin: ORIGIN })).toThrow();
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['plain http on a public host', 'http://sign.example.test'],
    ['a path', `${ORIGIN}/embedded`],
    ['a trailing slash', `${ORIGIN}/`],
    ['not a URL', 'sign.example.test'],
  ])('refuses an expected signing origin that is %s', (_name, signingOrigin) => {
    expect(() => inPageSigningTarget(target(), { signingOrigin: signingOrigin as string })).toThrow();
    expect(() => checkedXKOVASigningOrigin(signingOrigin as string)).toThrow(TypeError);
  });

  it('accepts an exact https origin, and loopback http for local development', () => {
    expect(checkedXKOVASigningOrigin(ORIGIN)).toBe(ORIGIN);
    expect(checkedXKOVASigningOrigin('http://localhost:3002')).toBe('http://localhost:3002');
  });

  it('allows plain http on loopback only while the page is on loopback', () => {
    const local = target({
      frameUrl: `http://localhost:3002/embedded/in-page/${FRAME_ID}`,
      frameOrigin: 'http://localhost:3002',
    });
    const expected = { signingOrigin: 'http://localhost:3002' };
    expect(() => inPageSigningTarget(local, { ...expected, hostOrigin: 'http://localhost:3000' })).not.toThrow();
    expect(() => inPageSigningTarget(local, { ...expected, hostOrigin: 'https://app.example.com' })).toThrow();
    expect(() => inPageSigningTarget(local, expected)).toThrow();
  });
});

describe('inPageFrameMessage', () => {
  const source = {};
  const expected = { source, origin: ORIGIN, nonce: NONCE };
  const event = (data: unknown, over: Partial<{ source: unknown; origin: string }> = {}) =>
    ({ source, origin: ORIGIN, data, ...over }) as unknown as MessageEvent;

  it('accepts only the exact frame, origin and nonce', () => {
    const data = READY;
    expect(inPageFrameMessage(event(data), expected)).toEqual({ type: 'ready', keyThumbprint: JKT });
    expect(inPageFrameMessage(event(data, { origin: 'https://evil.example' }), expected)).toBeNull();
    expect(inPageFrameMessage(event(data, { source: {} }), expected)).toBeNull();
    expect(inPageFrameMessage(event({ ...data, nonce: 'x'.repeat(43) }), expected)).toBeNull();
  });

  it('ignores a ready message without a valid key thumbprint', () => {
    expect(inPageFrameMessage(event({ type: 'xkova.inpage.ready', nonce: NONCE }), expected)).toBeNull();
    expect(inPageFrameMessage(event({ ...READY, key_thumbprint: 'short' }), expected)).toBeNull();
    expect(inPageFrameMessage(event({ ...READY, key_thumbprint: `${'k'.repeat(42)}=` }), expected)).toBeNull();
  });

  it('ignores diagnostics and unknown types', () => {
    expect(inPageFrameMessage(event({ type: 'xkova.embed.sign_diagnostics', nonce: NONCE }), expected)).toBeNull();
    expect(inPageFrameMessage(event({ type: 'xkova.inpage.other', nonce: NONCE }), expected)).toBeNull();
  });

  it('rebuilds a complete message from validated fields only', () => {
    const message = inPageFrameMessage(
      event({ type: 'xkova.inpage.complete', nonce: NONCE, resource: { type: 'payment', id: 'pay_1', extra: 1 }, token: 'x' }),
      expected,
    );
    expect(message).toEqual({ type: 'complete', resource: { type: 'payment', id: 'pay_1' } });
    expect(
      inPageFrameMessage(event({ type: 'xkova.inpage.complete', nonce: NONCE, resource: { type: 'wallet', id: 'x' } }), expected),
    ).toBeNull();
  });
});

function frame() {
  const { expiresAt: _expiresAt, ...rest } = target();
  return rest;
}

/** Prepares the frame on a fake host and answers ready with the key thumbprint. */
async function prepared(host: FakeHost, options: { signal?: AbortSignal } = {}) {
  const pending = prepareXKOVAHiddenSigning(frame(), { signingOrigin: ORIGIN, window: host, ...options });
  host.send(READY);
  return pending;
}

describe('prepareXKOVAHiddenSigning', () => {
  it('inserts a hidden 1x1 transparent frame before the tap and resolves with the frame key thumbprint', async () => {
    const host = new FakeHost();
    const pending = prepareXKOVAHiddenSigning(frame(), { signingOrigin: ORIGIN, window: host });
    const element = host.frame();
    expect(element.style.cssText).toBe(XKOVA_HIDDEN_FRAME_STYLE);
    expect(element.style.cssText).toContain('width:1px;height:1px;opacity:0');
    expect(element.style.cssText).not.toMatch(/display|visibility/);
    // Pinned inside the viewport: an offscreen cross-origin frame is throttled
    // by Chromium and never becomes ready.
    expect(element.style.cssText).toContain('position:fixed;top:0;left:0;');
    expect(element.attributes.has('allow')).toBe(false);
    expect(element.attributes.get('referrerpolicy')).toBe('origin');
    expect(element.src).toBe(`${ORIGIN}/embedded/in-page/${FRAME_ID}#n=${NONCE}`);
    // Nothing is sent to the frame before the confirmation.
    host.send(READY);
    const handle = await pending;
    expect(handle.frameKeyThumbprint).toBe(JKT);
    expect(handle.frameId).toBe(FRAME_ID);
    expect(element.contentWindow.posted).toEqual([]);
  });

  it('ignores ready from another origin, another window, another nonce or with no thumbprint', async () => {
    const host = new FakeHost();
    const pending = prepareXKOVAHiddenSigning(frame(), { signingOrigin: ORIGIN, window: host });
    host.send(READY, { origin: 'https://evil.example' });
    host.send(READY, { source: {} });
    host.send({ ...READY, nonce: 'z'.repeat(43) });
    host.send({ type: 'xkova.inpage.ready', nonce: NONCE });
    vi.advanceTimersByTime(XKOVA_FRAME_READY_LIMIT_MS);
    await expect(pending).rejects.toBeInstanceOf(XKOVAHiddenSigningUnavailableError);
  });

  it('adds no frame on another origin than the expected signing origin, or with none expected', async () => {
    const host = new FakeHost();
    const { expiresAt: _e, ...other } = target({
      frameUrl: `https://evil.example.test/embedded/in-page/${FRAME_ID}`,
      frameOrigin: 'https://evil.example.test',
    });
    await expect(prepareXKOVAHiddenSigning(other, { signingOrigin: ORIGIN, window: host })).rejects.toBeInstanceOf(
      XKOVAHiddenSigningUnavailableError,
    );
    await expect(
      prepareXKOVAHiddenSigning(frame(), { window: host } as unknown as Parameters<typeof prepareXKOVAHiddenSigning>[1]),
    ).rejects.toBeInstanceOf(XKOVAHiddenSigningUnavailableError);
    expect(host.frames).toHaveLength(0);
  });

  it('sends start once, after the confirmation, and resolves with the outcome', async () => {
    const host = new FakeHost();
    const handle = await prepared(host);
    const outcome = handle.run(target());
    host.send(READY);
    expect(host.frame().contentWindow.posted).toEqual([
      { message: { type: 'xkova.inpage.start', nonce: NONCE }, origin: ORIGIN },
    ]);
    host.send({ type: 'xkova.inpage.complete', nonce: NONCE, resource: { type: 'payment', id: 'pay_1' } });
    await expect(outcome).resolves.toEqual({ kind: 'complete', resource: { type: 'payment', id: 'pay_1' } });
    expect(host.frame().removed).toBe(true);
    // Runs once: a second run never starts the frame again.
    await expect(handle.run(target())).resolves.toEqual({ kind: 'failed', reason: 'error' });
  });

  it('refuses a confirmation answer for another frame and tells the frame to stop', async () => {
    const host = new FakeHost();
    const handle = await prepared(host);
    const otherId = `xfr_${'B'.repeat(32)}`;
    await expect(
      handle.run(target({ frameId: otherId, frameUrl: `${ORIGIN}/embedded/in-page/${otherId}` })),
    ).resolves.toEqual({ kind: 'failed', reason: 'error' });
    expect(host.frame().contentWindow.posted.at(-1)?.message).toEqual({ type: 'xkova.inpage.cancel', nonce: NONCE });
  });

  it('reports steps and maps failures', async () => {
    const host = new FakeHost();
    const steps: string[] = [];
    const handle = await prepared(host);
    const outcome = handle.run(target(), { onStep: (step) => steps.push(step) });
    host.send({ type: 'xkova.inpage.step', nonce: NONCE, step: 'signing' });
    host.send({ type: 'xkova.inpage.step', nonce: NONCE, step: 'submitting' });
    host.send({ type: 'xkova.inpage.failed', nonce: NONCE, reason: 'cancelled' });
    await expect(outcome).resolves.toEqual({ kind: 'cancelled' });
    expect(steps).toEqual(['signing', 'submitting']);
  });

  it('ends as wallet_stalled after the wallet and submit bound, and tells the frame to stop', async () => {
    const host = new FakeHost();
    const handle = await prepared(host);
    const outcome = handle.run(target());
    vi.advanceTimersByTime(XKOVA_WALLET_STEP_LIMIT_MS + XKOVA_SUBMIT_LIMIT_MS - 1);
    host.send({ type: 'xkova.inpage.step', nonce: NONCE, step: 'signing' });
    vi.advanceTimersByTime(1);
    await expect(outcome).resolves.toEqual({ kind: 'failed', reason: 'wallet_stalled' });
    expect(host.frame().contentWindow.posted.at(-1)).toEqual({
      message: { type: 'xkova.inpage.cancel', nonce: NONCE },
      origin: ORIGIN,
    });
  });

  it('cancels through the abort signal and keeps the frame briefly so it can end its step', async () => {
    const host = new FakeHost();
    const controller = new AbortController();
    const handle = await prepared(host);
    const outcome = handle.run(target(), { signal: controller.signal });
    controller.abort();
    await expect(outcome).resolves.toEqual({ kind: 'cancelled' });
    expect(host.frame().contentWindow.posted.at(-1)?.message).toEqual({ type: 'xkova.inpage.cancel', nonce: NONCE });
    expect(host.frame().removed).toBe(false);
    vi.advanceTimersByTime(1_500);
    expect(host.frame().removed).toBe(true);
  });

  it('ends at once as expired for a past confirmation answer', async () => {
    const host = new FakeHost();
    const handle = await prepared(host);
    await expect(handle.run(target({ expiresAt: new Date(Date.now() - 1).toISOString() }))).resolves.toEqual({
      kind: 'expired',
    });
  });

  it('destroy before the confirmation tells the frame to stop and removes it', async () => {
    const host = new FakeHost();
    const handle = await prepared(host);
    handle.destroy();
    expect(host.frame().contentWindow.posted.at(-1)?.message).toEqual({ type: 'xkova.inpage.cancel', nonce: NONCE });
    vi.advanceTimersByTime(1_500);
    expect(host.frame().removed).toBe(true);
    await expect(handle.run(target())).resolves.toEqual({ kind: 'cancelled' });
  });

  it('never opens a window', async () => {
    const open = vi.fn();
    const host = Object.assign(new FakeHost(), { open });
    const pending = prepareXKOVAHiddenSigning(frame(), { signingOrigin: ORIGIN, window: host });
    vi.advanceTimersByTime(XKOVA_FRAME_READY_LIMIT_MS);
    await pending.catch(() => undefined);
    expect(open).not.toHaveBeenCalled();
  });
});
