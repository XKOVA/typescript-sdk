import { describe, expect, it } from 'vitest';
import {
  drawerCloseMessage,
  drawerMessage,
  drawerStartMessage,
  drawerTarget,
  isEmbeddedWebView,
  memberDrawerTarget,
  memberOutcome,
  openXKOVADrawer,
  openXKOVAMemberAction,
  selectXKOVAPresentation,
  watchMemberWindow,
  type XKOVADrawerOptions,
  type XKOVAMemberDrawerTarget,
} from './drawer';

type Listener = (event: never) => void;

class FakeEvents {
  readonly listeners = new Map<string, Listener[]>();
  addEventListener(type: string, listener: Listener): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  removeEventListener(type: string, listener: Listener): void {
    this.listeners.set(
      type,
      (this.listeners.get(type) ?? []).filter((value) => value !== listener),
    );
  }
  dispatch(type: string, event: unknown): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) listener(event as never);
  }
  count(type: string): number {
    return this.listeners.get(type)?.length ?? 0;
  }
}

class FakeFrameWindow {
  readonly posted: Array<{ message: unknown; origin: string }> = [];
  postMessage(message: unknown, origin: string): void {
    this.posted.push({ message, origin });
  }
}

class FakeElement extends FakeEvents {
  readonly attributes = new Map<string, string>();
  readonly children: FakeElement[] = [];
  parent: FakeElement | null = null;
  readonly style: Record<string, string> = { cssText: '', overflow: '' };
  textContent = '';
  id = '';
  src = '';
  readonly contentWindow: FakeFrameWindow | null;
  constructor(
    readonly tagName: string,
    private readonly owner: FakeDocument,
  ) {
    super();
    this.contentWindow = tagName === 'iframe' ? new FakeFrameWindow() : null;
  }
  get parentNode(): FakeElement | null {
    return this.parent;
  }
  get isConnected(): boolean {
    if (this === this.owner.body) return true;
    for (let node = this.parent; node; node = node.parent)
      if (node === this.owner.body) return true;
    return false;
  }
  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
  hasAttribute(name: string): boolean {
    return this.attributes.has(name);
  }
  removeAttribute(name: string): void {
    this.attributes.delete(name);
  }
  appendChild(child: FakeElement): FakeElement {
    child.parent = this;
    this.children.push(child);
    return child;
  }
  remove(): void {
    if (!this.parent) return;
    this.parent.children.splice(this.parent.children.indexOf(this), 1);
    this.parent = null;
  }
  focus(): void {
    this.owner.activeElement = this;
    this.dispatch('focus', {});
  }
  click(): void {
    this.dispatch('click', {});
  }
  find(predicate: (element: FakeElement) => boolean): FakeElement | null {
    for (const child of this.children) {
      if (predicate(child)) return child;
      const nested = child.find(predicate);
      if (nested) return nested;
    }
    return null;
  }
  byAttribute(name: string): FakeElement | null {
    return this.find((element) => element.hasAttribute(name));
  }
}

class FakeDocument extends FakeEvents {
  activeElement: FakeElement | null = null;
  readonly body: FakeElement;
  constructor() {
    super();
    this.body = new FakeElement('body', this);
  }
  createElement(tag: string): FakeElement {
    return new FakeElement(tag, this);
  }
}

class FakeHost extends FakeEvents {
  readonly document = new FakeDocument();
  readonly navigator = { userAgent: 'Mozilla/5.0 (Macintosh) AppleWebKit Chrome Safari/537.36' };
  readonly timers = new Map<number, () => void>();
  nextTimer = 1;
  popup: object | null = { name: 'popup' };
  opened = 0;
  setTimeout(callback: () => void): number {
    const id = this.nextTimer++;
    this.timers.set(id, callback);
    return id;
  }
  clearTimeout(id: number): void {
    this.timers.delete(id);
  }
  runTimers(): void {
    for (const [id, callback] of [...this.timers]) {
      this.timers.delete(id);
      callback();
    }
  }
  open(): object | null {
    this.opened += 1;
    return this.popup;
  }
}

const ORIGIN = 'https://confirm.login.example.invalid';
const NONCE = 'n'.repeat(43);
const TARGET = { url: `${ORIGIN}/confirm#sealed`, nonce: NONCE };

function setup(options: Partial<XKOVADrawerOptions> = {}) {
  const host = new FakeHost();
  const sibling = host.document.body.appendChild(host.document.createElement('main'));
  const trigger = sibling.appendChild(host.document.createElement('button'));
  trigger.focus();
  const drawer = openXKOVADrawer({
    title: 'Step 1 of 2: Approve Transfer',
    allowPasskeys: true,
    window: host as unknown as Window,
    ...options,
  });
  const root = () => host.document.body.byAttribute('data-xkova-drawer');
  return { host, sibling, trigger, drawer, root };
}

function frameEvent(
  source: unknown,
  data: Record<string, unknown>,
  origin = ORIGIN,
): Pick<MessageEvent, 'source' | 'origin' | 'data'> {
  return { source: source as Window, origin, data };
}

describe('drawer message protocol', () => {
  const source = new FakeFrameWindow() as unknown as Window;
  const expected = { source, origin: ORIGIN, nonce: NONCE };

  it('accepts only the exact frame window, origin and nonce', () => {
    expect(
      drawerMessage(frameEvent(source, { type: 'xkova.drawer.ready', nonce: NONCE }), expected),
    ).toEqual({
      type: 'ready',
    });
    const other = new FakeFrameWindow() as unknown as Window;
    for (const event of [
      frameEvent(other, { type: 'xkova.drawer.ready', nonce: NONCE }),
      frameEvent(
        source,
        { type: 'xkova.drawer.ready', nonce: NONCE },
        'https://evil.example.invalid',
      ),
      frameEvent(source, { type: 'xkova.drawer.ready', nonce: 'm'.repeat(43) }),
      frameEvent(source, { type: 'xkova.drawer.ready' }),
      frameEvent(source, { type: 'xkova.confirmation.result', nonce: NONCE, credential: {} }),
      frameEvent(source, { type: 'xkova.drawer.unknown', nonce: NONCE }),
    ])
      expect(drawerMessage(event, expected)).toBeNull();
    expect(drawerMessage(frameEvent(source, ['xkova.drawer.ready'] as never), expected)).toBeNull();
    expect(
      drawerMessage(frameEvent(source, { type: 'xkova.drawer.ready', nonce: NONCE }), {
        ...expected,
        source: null,
      }),
    ).toBeNull();
  });

  it('never carries a credential, code or token, and sanitizes reasons', () => {
    const event = drawerMessage(
      frameEvent(source, {
        type: 'xkova.drawer.complete',
        nonce: NONCE,
        credential: { id: 'secret' },
        grant_token: 'secret',
      }),
      expected,
    );
    expect(event).toEqual({ type: 'complete' });
    expect(
      drawerMessage(
        frameEvent(source, {
          type: 'xkova.drawer.needs_popup',
          nonce: NONCE,
          reason: 'no_passkey_api',
        }),
        expected,
      ),
    ).toEqual({ type: 'needs_popup', reason: 'no_passkey_api' });
    expect(
      drawerMessage(
        frameEvent(source, { type: 'xkova.drawer.failed', nonce: NONCE, reason: '<script>' }),
        expected,
      ),
    ).toEqual({ type: 'failed', reason: 'unspecified' });
  });

  it('validates step positions', () => {
    const step = (position: unknown, total: unknown) =>
      drawerMessage(
        frameEvent(source, { type: 'xkova.drawer.step', nonce: NONCE, position, total }),
        expected,
      );
    expect(step(1, 3)).toEqual({ type: 'step', position: 1, total: 3 });
    for (const [position, total] of [
      [0, 3],
      [4, 3],
      [1.5, 3],
      ['1', 3],
      [1, 51],
    ])
      expect(step(position, total)).toBeNull();
  });

  it('requires an https target and a well-formed nonce', () => {
    expect(drawerTarget(TARGET)).toEqual({
      url: TARGET.url,
      origin: ORIGIN,
      origins: [ORIGIN],
      nonce: NONCE,
    });
    for (const target of [
      { url: 'http://confirm.login.example.invalid/confirm', nonce: NONCE },
      { url: 'https://user:pass@confirm.login.example.invalid/confirm', nonce: NONCE },
      { url: 'not a url', nonce: NONCE },
      { url: TARGET.url, nonce: 'short' },
      { url: TARGET.url, nonce: `${'n'.repeat(42)}!` },
    ])
      expect(() => drawerTarget(target)).toThrow();
    expect(drawerStartMessage(NONCE)).toEqual({ type: 'xkova.drawer.start', nonce: NONCE });
  });
});

describe('presentation selection', () => {
  it('redirects when embedding is off or inside an embedded web view', () => {
    expect(selectXKOVAPresentation({ embedding: false })).toBe('redirect');
    expect(selectXKOVAPresentation({ embedding: true, hostEnvironment: 'webview' })).toBe(
      'redirect',
    );
    expect(
      selectXKOVAPresentation({
        embedding: true,
        userAgent: 'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit Chrome Mobile Safari',
      }),
    ).toBe('redirect');
    expect(
      selectXKOVAPresentation({
        embedding: true,
        hostEnvironment: 'browser',
        userAgent: 'Mozilla/5.0 (Macintosh) AppleWebKit Chrome Safari/537.36',
      }),
    ).toBe('drawer');
  });

  it('recognizes in-app iOS views without the Safari token', () => {
    expect(
      isEmbeddedWebView('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit Mobile/15E148'),
    ).toBe(true);
    expect(
      isEmbeddedWebView(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit Version/17.0 Mobile/15E148 Safari/604.1',
      ),
    ).toBe(false);
  });
});

describe('openXKOVADrawer', () => {
  it('renders a labelled modal dialog, makes the page inert and delegates passkeys to the frame', () => {
    const { host, sibling, drawer, root } = setup();
    const panel = root()!.find((element) => element.getAttribute('role') === 'dialog')!;
    expect(panel.getAttribute('aria-modal')).toBe('true');
    const heading = panel.find((element) => element.tagName === 'h2')!;
    expect(panel.getAttribute('aria-labelledby')).toBe(heading.id);
    expect(heading.textContent).toBe('Step 1 of 2: Approve Transfer');
    expect(sibling.hasAttribute('inert')).toBe(true);
    expect(host.document.body.style['overflow']).toBe('hidden');
    expect(host.document.activeElement).toBe(panel);

    const { frameWindow, origin } = drawer.load(TARGET);
    const frame = root()!.byAttribute('data-xkova-drawer-frame')!;
    expect(frame.getAttribute('allow')).toBe('publickey-credentials-get');
    expect(frame.getAttribute('referrerpolicy')).toBe('no-referrer');
    expect(frame.src).toBe(TARGET.url);
    expect(frameWindow).toBe(frame.contentWindow);
    expect(origin).toBe(ORIGIN);
  });

  it('keeps its presses and focus from a page modal underneath', () => {
    const { root } = setup();
    for (const type of ['pointerdown', 'mousedown', 'touchstart', 'focusin']) {
      let stopped = false;
      root()!.dispatch(type, {
        stopPropagation: () => {
          stopped = true;
        },
      });
      expect(stopped, type).toBe(true);
    }
    expect(root()!.style['cssText']).toContain('pointer-events:auto');
  });

  it('draws the frame and its ancestors with no effect that defeats visibility tracking', () => {
    // A framed control is enabled only while IntersectionObserver v2 reports
    // it visible; an opacity, transform, filter or animation on any ancestor
    // of the frame reads as not visible and would keep it disabled.
    const { drawer, root } = setup();
    drawer.load(TARGET);
    const frame = root()!.byAttribute('data-xkova-drawer-frame')!;
    const chain: FakeElement[] = [];
    for (let node: FakeElement | null = frame; node && node !== root()!.parent; node = node.parent)
      chain.push(node);
    expect(chain.length).toBeGreaterThanOrEqual(4);
    for (const element of chain)
      expect(element.style['cssText'], element.tagName).not.toMatch(
        /opacity|transform|filter|animation|transition|will-change|perspective|mix-blend|mask|clip-path/,
      );
  });

  it('omits the passkey delegation unless asked', () => {
    const { drawer, root } = setup({ allowPasskeys: false });
    drawer.load(TARGET);
    expect(root()!.byAttribute('data-xkova-drawer-frame')!.hasAttribute('allow')).toBe(false);
  });

  it('answers the handshake only to the exact frame and origin, then completes', async () => {
    const steps: Array<{ position: number; total: number }> = [];
    const { host, sibling, trigger, drawer, root } = setup({ onStep: (step) => steps.push(step) });
    const { frameWindow } = drawer.load(TARGET);
    const frame = frameWindow as unknown as FakeFrameWindow;
    host.dispatch(
      'message',
      frameEvent(
        frame,
        { type: 'xkova.drawer.ready', nonce: NONCE },
        'https://evil.example.invalid',
      ),
    );
    host.dispatch(
      'message',
      frameEvent(new FakeFrameWindow(), { type: 'xkova.drawer.ready', nonce: NONCE }),
    );
    expect(frame.posted).toEqual([]);
    host.dispatch('message', frameEvent(frame, { type: 'xkova.drawer.ready', nonce: NONCE }));
    expect(frame.posted).toEqual([
      { message: { type: 'xkova.drawer.start', nonce: NONCE }, origin: ORIGIN },
    ]);
    // The handshake deadline was cleared: running timers shows no fallback.
    host.runTimers();
    expect(root()!.byAttribute('data-xkova-drawer-continue')).toBeNull();
    expect(root()!.byAttribute('data-xkova-drawer-frame')).not.toBeNull();
    host.dispatch(
      'message',
      frameEvent(frame, { type: 'xkova.drawer.step', nonce: NONCE, position: 1, total: 2 }),
    );
    expect(steps).toEqual([{ position: 1, total: 2 }]);
    host.dispatch('message', frameEvent(frame, { type: 'xkova.drawer.complete', nonce: NONCE }));
    expect(await drawer.outcome).toEqual({ kind: 'complete' });
    expect(root()).toBeNull();
    expect(sibling.hasAttribute('inert')).toBe(false);
    expect(host.document.body.style['overflow']).toBe('');
    expect(host.document.activeElement).toBe(trigger);
    expect(host.count('message')).toBe(0);
    expect(host.count('keydown')).toBe(0);
  });

  it('cancels on Escape, on the close control and on abort', async () => {
    const escape = setup();
    let stopped = false;
    escape.host.dispatch('keydown', { key: 'Tab', preventDefault: () => undefined });
    expect(escape.root()).not.toBeNull();
    escape.host.dispatch('keydown', {
      key: 'Escape',
      preventDefault: () => undefined,
      stopPropagation: () => {
        stopped = true;
      },
    });
    expect(await escape.drawer.outcome).toEqual({ kind: 'cancelled' });
    // Escape never reaches a page modal still open underneath.
    expect(stopped).toBe(true);

    const close = setup();
    close.root()!.byAttribute('data-xkova-drawer-close')!.click();
    expect(await close.drawer.outcome).toEqual({ kind: 'cancelled' });

    const controller = new AbortController();
    const aborted = setup({ signal: controller.signal });
    controller.abort();
    expect(await aborted.drawer.outcome).toEqual({ kind: 'cancelled' });
    expect(aborted.root()).toBeNull();
    expect(() => aborted.drawer.load(TARGET)).toThrow();
  });

  it('takes focus back when a closing page dialog returns it to the page', () => {
    const { host, trigger, root } = setup();
    trigger.focus();
    host.runTimers();
    expect(host.document.activeElement).toBe(
      root()!.find((element) => element.getAttribute('role') === 'dialog'),
    );
  });

  it('keeps focus inside the drawer', () => {
    const { host, drawer, root } = setup();
    drawer.load(TARGET);
    const close = root()!.byAttribute('data-xkova-drawer-close')!;
    const frame = root()!.byAttribute('data-xkova-drawer-frame')!;
    root()!
      .find((element) => element.getAttribute('data-xkova-drawer-sentinel') === 'end')!
      .focus();
    expect(host.document.activeElement).toBe(close);
    root()!
      .find((element) => element.getAttribute('data-xkova-drawer-sentinel') === 'start')!
      .focus();
    expect(host.document.activeElement).toBe(frame);
  });

  it('falls back to a popup from the click after a handshake timeout', async () => {
    const { host, drawer, root } = setup();
    const { frameWindow } = drawer.load(TARGET);
    host.runTimers();
    expect(root()!.byAttribute('data-xkova-drawer-frame')).toBeNull();
    // A late message from the removed frame is ignored.
    host.dispatch(
      'message',
      frameEvent(frameWindow, { type: 'xkova.drawer.complete', nonce: NONCE }),
    );
    const proceed = root()!.byAttribute('data-xkova-drawer-continue')!;
    expect(proceed.textContent).toBe('Continue in a New Window');
    expect(host.document.activeElement).toBe(proceed);
    expect(host.opened).toBe(0);
    proceed.click();
    expect(host.opened).toBe(1);
    expect(await drawer.outcome).toEqual({
      kind: 'popup',
      popup: host.popup,
      reason: 'handshake_timeout',
    });
  });

  it('falls back when the frame asks for a popup, and to a redirect when the popup is blocked', async () => {
    const { host, drawer, root } = setup({ openPopup: () => null });
    const { frameWindow } = drawer.load(TARGET);
    host.dispatch(
      'message',
      frameEvent(frameWindow, {
        type: 'xkova.drawer.needs_popup',
        nonce: NONCE,
        reason: 'no_passkey_api',
      }),
    );
    expect(root()!.byAttribute('data-xkova-drawer-frame')).toBeNull();
    root()!.byAttribute('data-xkova-drawer-continue')!.click();
    expect(await drawer.outcome).toEqual({ kind: 'redirect', reason: 'no_passkey_api' });
  });

  it('lets the caller trigger the fallback for a condition it detected', async () => {
    const { host, drawer, root } = setup();
    drawer.fallback('unexpected_origin');
    root()!.byAttribute('data-xkova-drawer-continue')!.click();
    expect(await drawer.outcome).toEqual({
      kind: 'popup',
      popup: host.popup,
      reason: 'unexpected_origin',
    });
  });

  it('holds after complete until the caller closes it, or falls back when its backend refused', async () => {
    const held = setup({ holdOnComplete: true });
    const first = held.drawer.load(TARGET).frameWindow;
    held.host.dispatch(
      'message',
      frameEvent(first, { type: 'xkova.drawer.complete', nonce: NONCE }),
    );
    expect(held.root()).not.toBeNull();
    expect(held.root()!.byAttribute('data-xkova-drawer-frame')).toBeNull();
    expect(held.root()!.byAttribute('data-xkova-drawer-status')!.textContent).toBe(
      'Finishing the approval.',
    );
    held.drawer.close();
    expect(await held.drawer.outcome).toEqual({ kind: 'complete' });

    const refused = setup({ holdOnComplete: true });
    const second = refused.drawer.load(TARGET).frameWindow;
    refused.host.dispatch(
      'message',
      frameEvent(second, { type: 'xkova.drawer.complete', nonce: NONCE }),
    );
    refused.drawer.fallback('verify_refused');
    refused.root()!.byAttribute('data-xkova-drawer-continue')!.click();
    expect(await refused.drawer.outcome).toEqual({
      kind: 'popup',
      popup: refused.host.popup,
      reason: 'verify_refused',
    });
  });

  it('offers the window instead of closing when the frame fails and fallbackOnFailed is set', async () => {
    const { host, drawer, root } = setup({ fallbackOnFailed: true });
    const { frameWindow } = drawer.load(TARGET);
    host.dispatch(
      'message',
      frameEvent(frameWindow, {
        type: 'xkova.drawer.failed',
        nonce: NONCE,
        reason: 'not_completed',
      }),
    );
    expect(root()).not.toBeNull();
    expect(root()!.byAttribute('data-xkova-drawer-frame')).toBeNull();
    root()!.byAttribute('data-xkova-drawer-continue')!.click();
    expect(await drawer.outcome).toEqual({
      kind: 'popup',
      popup: host.popup,
      reason: 'not_completed',
    });
  });

  it('reports a frame failure and a frame cancellation', async () => {
    const failed = setup();
    const first = failed.drawer.load(TARGET).frameWindow;
    failed.host.dispatch(
      'message',
      frameEvent(first, { type: 'xkova.drawer.failed', nonce: NONCE, reason: 'expired' }),
    );
    expect(await failed.drawer.outcome).toEqual({ kind: 'failed', reason: 'expired' });

    const cancelled = setup();
    const second = cancelled.drawer.load(TARGET).frameWindow;
    cancelled.host.dispatch(
      'message',
      frameEvent(second, { type: 'xkova.drawer.cancelled', nonce: NONCE }),
    );
    expect(await cancelled.drawer.outcome).toEqual({ kind: 'cancelled' });
  });

  it('never opens inside a declared or detected embedded web view', async () => {
    const declared = setup({ hostEnvironment: 'webview' });
    expect(await declared.drawer.outcome).toEqual({
      kind: 'redirect',
      reason: 'embedded_web_view',
    });
    expect(declared.root()).toBeNull();
    expect(declared.sibling.hasAttribute('inert')).toBe(false);

    const host = new FakeHost();
    (host.navigator as { userAgent: string }).userAgent =
      'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit Chrome Mobile Safari';
    const detected = openXKOVADrawer({ title: 'Approve', window: host as unknown as Window });
    expect(await detected.outcome).toEqual({ kind: 'redirect', reason: 'embedded_web_view' });
  });

  it('accepts one target per drawer', () => {
    const { drawer } = setup();
    drawer.load(TARGET);
    expect(() => drawer.load(TARGET)).toThrow(/already/);
  });

  it('reports only the state of the frame’s own small window and returns focus to the frame when it closes', () => {
    const states: string[] = [];
    const { host, drawer, root, trigger } = setup({ onWindow: (state) => states.push(state) });
    const { frameWindow } = drawer.load(TARGET);
    host.dispatch('message', frameEvent(frameWindow, { type: 'xkova.drawer.ready', nonce: NONCE }));
    // A window event from another source, origin or nonce is ignored, and a
    // window object, ticket or credential in the message never reaches the host.
    host.dispatch(
      'message',
      frameEvent(new FakeFrameWindow(), {
        type: 'xkova.drawer.window',
        nonce: NONCE,
        state: 'opened',
      }),
    );
    host.dispatch(
      'message',
      frameEvent(
        frameWindow,
        { type: 'xkova.drawer.window', nonce: NONCE, state: 'opened' },
        'https://evil.example.invalid',
      ),
    );
    expect(states).toEqual([]);
    host.dispatch(
      'message',
      frameEvent(frameWindow, {
        type: 'xkova.drawer.window',
        nonce: NONCE,
        state: 'opened',
        window: {},
        ticket: 'sealed',
      }),
    );
    expect(states).toEqual(['opened']);
    trigger.focus();
    host.dispatch(
      'message',
      frameEvent(frameWindow, { type: 'xkova.drawer.window', nonce: NONCE, state: 'closed' }),
    );
    expect(states).toEqual(['opened', 'closed']);
    expect(host.document.activeElement).toBe(root()!.byAttribute('data-xkova-drawer-frame'));
  });

  it('validates the window state value', () => {
    const source = new FakeFrameWindow() as unknown as Window;
    const expected = { source, origin: ORIGIN, nonce: NONCE };
    for (const state of ['open', 'focus', undefined, 1])
      expect(
        drawerMessage(
          frameEvent(source, { type: 'xkova.drawer.window', nonce: NONCE, state }),
          expected,
        ),
      ).toBeNull();
    expect(
      drawerMessage(
        frameEvent(source, { type: 'xkova.drawer.window', nonce: NONCE, state: 'closed' }),
        expected,
      ),
    ).toEqual({ type: 'window', state: 'closed' });
  });

  it('shows a result line on succeed, then closes as complete', async () => {
    const { host, drawer, root, trigger } = setup({ holdOnComplete: true });
    const { frameWindow } = drawer.load(TARGET);
    host.dispatch(
      'message',
      frameEvent(frameWindow, { type: 'xkova.drawer.complete', nonce: NONCE }),
    );
    drawer.succeed('Approved.');
    expect(root()!.byAttribute('data-xkova-drawer-status')!.textContent).toBe('Approved.');
    expect(root()!.byAttribute('data-xkova-drawer-frame')).toBeNull();
    // A second call, or a late close, does not change the outcome.
    drawer.succeed('Again.');
    expect(root()!.byAttribute('data-xkova-drawer-status')!.textContent).toBe('Approved.');
    host.runTimers();
    expect(await drawer.outcome).toEqual({ kind: 'complete' });
    expect(root()).toBeNull();
    expect(host.document.activeElement).toBe(trigger);
  });
});

// ---------------------------------------------------------------------------
// Member actions
// ---------------------------------------------------------------------------

const HOSTED = 'https://member-login.example.invalid';
const SIGNING = 'https://sign.example.invalid';
const CUSTOMER = 'https://bank.customer.example';
const MEMBER_TARGET: XKOVAMemberDrawerTarget = {
  url: `${HOSTED}/embedded/action/xfr_${'a'.repeat(32)}`,
  nonce: NONCE,
  origins: [HOSTED, SIGNING],
  resource: { type: 'payment', id: 'pay_0123456789' },
  expiresAt: new Date(Date.now() + 300_000).toISOString(),
};

class MemberHost extends FakeHost {
  location = { origin: CUSTOMER };
  isSecureContext = true;
  readonly openedWith: unknown[][] = [];
  override open(...args: unknown[]): object | null {
    this.openedWith.push(args);
    return super.open();
  }
  setInterval(callback: () => void): number {
    return this.setTimeout(callback);
  }
  clearInterval(id: number): void {
    this.clearTimeout(id);
  }
}

function memberSetup(target: Partial<XKOVAMemberDrawerTarget> = {}, host = new MemberHost()) {
  host.document.body.appendChild(host.document.createElement('main'));
  const outcome = openXKOVAMemberAction({
    target: { ...MEMBER_TARGET, ...target },
    title: 'Approve Payment',
    window: host as unknown as Window,
  });
  const root = () => host.document.body.byAttribute('data-xkova-drawer');
  const frame = () => root()?.byAttribute('data-xkova-drawer-frame') ?? null;
  return { host, outcome, root, frame };
}

describe('member panel target', () => {
  it('accepts the server shape, puts the nonce in the fragment and defaults to the window tap', () => {
    const checked = memberDrawerTarget(MEMBER_TARGET, CUSTOMER);
    expect(checked.entryUrl).toBe(`${MEMBER_TARGET.url}#n=${NONCE}`);
    expect(checked.origins).toEqual([HOSTED, SIGNING]);
    expect(checked.approvalTap).toBe('window');
    expect(
      memberDrawerTarget({ ...MEMBER_TARGET, approvalTap: 'other' as never }, CUSTOMER).approvalTap,
    ).toBe('window');
  });

  it('refuses a target whose entry is not the first origin, carries a query, or is malformed', () => {
    for (const target of [
      { ...MEMBER_TARGET, origins: [SIGNING, HOSTED] },
      { ...MEMBER_TARGET, origins: [SIGNING] },
      { ...MEMBER_TARGET, origins: [HOSTED, `${SIGNING}/path`] },
      { ...MEMBER_TARGET, origins: [HOSTED, SIGNING, 'https://a.example', 'https://b.example'] },
      { ...MEMBER_TARGET, url: `${MEMBER_TARGET.url}?x=1` },
      { ...MEMBER_TARGET, nonce: 'n'.repeat(30) },
      { ...MEMBER_TARGET, resource: { type: 'wallet' as never, id: 'w_1' } },
      { ...MEMBER_TARGET, resource: { type: 'payment' as const, id: 'pay 1' } },
      { ...MEMBER_TARGET, expiresAt: 'soon' },
    ])
      expect(() => memberDrawerTarget(target, CUSTOMER)).toThrow();
  });

  it('allows loopback HTTP only when the page itself is on a loopback origin', () => {
    const local = {
      ...MEMBER_TARGET,
      url: 'http://localhost:3008/embedded/action/xfr_' + 'a'.repeat(32),
      origins: ['http://localhost:3008', 'http://localhost:3001'],
    };
    expect(() => memberDrawerTarget(local, CUSTOMER)).toThrow();
    expect(() => memberDrawerTarget(local, undefined)).toThrow();
    expect(memberDrawerTarget(local, 'http://127.0.0.1:3010').origins).toEqual(local.origins);
    expect(() =>
      memberDrawerTarget(
        { ...local, url: 'http://member-login.example.invalid/x', origins: ['http://member-login.example.invalid'] },
        'http://127.0.0.1:3010',
      ),
    ).toThrow();
  });

  it('maps panel ends to a closed member outcome', () => {
    const resource = MEMBER_TARGET.resource;
    expect(memberOutcome({ kind: 'complete' }, resource)).toEqual({
      kind: 'complete',
      resourceType: 'payment',
      resourceId: 'pay_0123456789',
    });
    for (const reason of ['popup_blocked', 'sign_in_required', 'embedding_not_allowed', 'window_blocked'])
      expect(memberOutcome({ kind: 'failed', reason }, resource)).toEqual({
        kind: 'redirect_required',
        reason,
      });
    expect(memberOutcome({ kind: 'failed', reason: 'signing_failed' }, resource)).toEqual({
      kind: 'failed',
      reason: 'signing_failed',
    });
    expect(memberOutcome({ kind: 'redirect', reason: 'handshake_timeout' }, resource)).toEqual({
      kind: 'redirect_required',
      reason: 'handshake_timeout',
    });
  });
});

describe('openXKOVAMemberAction', () => {
  it('never delegates passkeys by default, and only to the approval origin when the tap is in the frame', () => {
    const plain = memberSetup();
    expect(plain.frame()!.hasAttribute('allow')).toBe(false);
    expect(plain.frame()!.src).toBe(`${MEMBER_TARGET.url}#n=${NONCE}`);
    const inFrame = memberSetup({ approvalTap: 'frame' });
    expect(inFrame.frame()!.getAttribute('allow')).toBe(`publickey-credentials-get ${HOSTED}`);
  });

  it('follows the frame from the approval origin to the signing origin and reports only the outcome', async () => {
    const steps: unknown[] = [];
    const host = new MemberHost();
    host.document.body.appendChild(host.document.createElement('main'));
    const pending = openXKOVAMemberAction({
      target: MEMBER_TARGET,
      title: 'Approve Payment',
      window: host as unknown as Window,
      onStep: (step) => steps.push(step),
    });
    const frame = host.document.body.byAttribute('data-xkova-drawer-frame')!;
    const frameWindow = frame.contentWindow!;
    host.dispatch('message', frameEvent(frameWindow, { type: 'xkova.drawer.ready', nonce: NONCE }, HOSTED));
    host.dispatch(
      'message',
      frameEvent(frameWindow, { type: 'xkova.drawer.step', nonce: NONCE, position: 1, total: 2 }, HOSTED),
    );
    // The frame navigated itself to the signing page, which handshakes again.
    host.dispatch('message', frameEvent(frameWindow, { type: 'xkova.drawer.ready', nonce: NONCE }, SIGNING));
    // Refused: the customer origin, another window, a wrong nonce.
    host.dispatch('message', frameEvent(frameWindow, { type: 'xkova.drawer.complete', nonce: NONCE }, CUSTOMER));
    host.dispatch(
      'message',
      frameEvent(new FakeFrameWindow(), { type: 'xkova.drawer.complete', nonce: NONCE }, SIGNING),
    );
    host.dispatch(
      'message',
      frameEvent(frameWindow, { type: 'xkova.drawer.complete', nonce: 'm'.repeat(43) }, SIGNING),
    );
    host.dispatch(
      'message',
      frameEvent(
        frameWindow,
        {
          type: 'xkova.drawer.complete',
          nonce: NONCE,
          resource_id: 'pay_0123456789',
          signature: `0x${'a'.repeat(130)}`,
          signing_exchange_code: 'c'.repeat(43),
          credential: { id: 'x', response: {} },
        },
        SIGNING,
      ),
    );
    const outcome = await pending;
    expect(outcome).toEqual({ kind: 'complete', resourceType: 'payment', resourceId: 'pay_0123456789' });
    expect(Object.keys(outcome).sort()).toEqual(['kind', 'resourceId', 'resourceType']);
    expect(steps).toEqual([{ position: 1, total: 2 }]);
    expect(frameWindow.posted).toEqual([
      { message: { type: 'xkova.drawer.start', nonce: NONCE }, origin: HOSTED },
      { message: { type: 'xkova.drawer.start', nonce: NONCE }, origin: SIGNING },
    ]);
    expect(frameWindow.posted.some((entry) => entry.origin === '*')).toBe(false);
  });

  it('fails a completion that echoes another resource', async () => {
    const { host, outcome, frame } = memberSetup();
    const frameWindow = frame()!.contentWindow!;
    host.dispatch('message', frameEvent(frameWindow, { type: 'xkova.drawer.ready', nonce: NONCE }, HOSTED));
    host.dispatch(
      'message',
      frameEvent(frameWindow, { type: 'xkova.drawer.complete', nonce: NONCE, resource_id: 'pay_other' }, SIGNING),
    );
    expect(await outcome).toEqual({ kind: 'failed', reason: 'resource_mismatch' });
  });

  it('asks for the redirect when the panel reports a blocked window or a sign-in need', async () => {
    for (const reason of ['popup_blocked', 'sign_in_required']) {
      const { host, outcome, frame } = memberSetup();
      const frameWindow = frame()!.contentWindow!;
      host.dispatch('message', frameEvent(frameWindow, { type: 'xkova.drawer.ready', nonce: NONCE }, HOSTED));
      host.dispatch('message', frameEvent(frameWindow, { type: 'xkova.drawer.failed', nonce: NONCE, reason }, HOSTED));
      expect(await outcome).toEqual({ kind: 'redirect_required', reason });
    }
  });

  it('never opens a window of its own after the panel handshook', async () => {
    const { host, outcome, frame, root } = memberSetup();
    const frameWindow = frame()!.contentWindow!;
    host.dispatch('message', frameEvent(frameWindow, { type: 'xkova.drawer.ready', nonce: NONCE }, HOSTED));
    host.dispatch(
      'message',
      frameEvent(frameWindow, { type: 'xkova.drawer.needs_popup', nonce: NONCE, reason: 'window_blocked' }, HOSTED),
    );
    expect(await outcome).toEqual({ kind: 'redirect_required', reason: 'window_blocked' });
    expect(host.opened).toBe(0);
    expect(root()).toBeNull();
  });

  it('tells the frame when the member closes the panel', async () => {
    const { host, outcome, frame, root } = memberSetup();
    const frameWindow = frame()!.contentWindow!;
    host.dispatch('message', frameEvent(frameWindow, { type: 'xkova.drawer.ready', nonce: NONCE }, HOSTED));
    host.dispatch('message', frameEvent(frameWindow, { type: 'xkova.drawer.ready', nonce: NONCE }, SIGNING));
    root()!.byAttribute('data-xkova-drawer-close')!.click();
    expect(await outcome).toEqual({ kind: 'cancelled' });
    expect(frameWindow.posted.at(-1)).toEqual({ message: drawerCloseMessage(NONCE), origin: SIGNING });
  });

  // Review of ccbe34a7f, finding 1: a posted close is delivered in a later
  // task, so the frame must outlive the click long enough to end its step.
  it('keeps the closed panel hidden until the frame reports the end of its step, or a bound passes', async () => {
    const answered = memberSetup();
    const frameWindow = answered.frame()!.contentWindow!;
    answered.host.dispatch('message', frameEvent(frameWindow, { type: 'xkova.drawer.ready', nonce: NONCE }, HOSTED));
    answered.root()!.byAttribute('data-xkova-drawer-close')!.click();
    expect(await answered.outcome).toEqual({ kind: 'cancelled' });
    // The page is usable at once (outcome settled), the frame still exists, hidden.
    expect(answered.root()).not.toBeNull();
    expect(answered.root()!.style['display']).toBe('none');
    expect(answered.frame()).not.toBeNull();
    answered.host.dispatch('message', frameEvent(frameWindow, { type: 'xkova.drawer.cancelled', nonce: NONCE }, HOSTED));
    expect(answered.root()).toBeNull();
    expect(answered.host.count('message')).toBe(0);

    const silent = memberSetup();
    const silentFrame = silent.frame()!.contentWindow!;
    silent.host.dispatch('message', frameEvent(silentFrame, { type: 'xkova.drawer.ready', nonce: NONCE }, HOSTED));
    silent.root()!.byAttribute('data-xkova-drawer-close')!.click();
    await silent.outcome;
    // A message from another window does not remove it early.
    silent.host.dispatch('message', frameEvent(new FakeFrameWindow(), { type: 'xkova.drawer.cancelled', nonce: NONCE }, HOSTED));
    expect(silent.root()).not.toBeNull();
    silent.host.runTimers();
    expect(silent.root()).toBeNull();
    expect(silent.host.count('message')).toBe(0);
  });

  it('removes a closed panel at once when its frame never handshook', async () => {
    const { outcome, root } = memberSetup();
    root()!.byAttribute('data-xkova-drawer-close')!.click();
    await outcome;
    expect(root()).toBeNull();
  });

  // Review of ccbe34a7f, finding 5: the in-frame tap is decided by XKOVA.
  // A page can set approvalTap itself; the delegation it gets is only
  // permission for the XKOVA document to call WebAuthn for its own relying
  // party. The XKOVA frame calls it only when the API's claim says so, and the
  // API accepts a framed assertion only for a flow it froze with that method.
  it('a page-set approvalTap only adds the scoped delegation; it is the only effect', () => {
    const plain = memberSetup();
    const forced = memberSetup({ approvalTap: 'frame' });
    const plainFrame = plain.frame()!;
    const forcedFrame = forced.frame()!;
    expect(plainFrame.getAttribute('allow')).toBeNull();
    expect(forcedFrame.getAttribute('allow')).toBe(`publickey-credentials-get ${HOSTED}`);
    // Same entry, same nonce: the page cannot change what the panel loads.
    expect(forcedFrame.src).toBe(plainFrame.src);
    expect(forcedFrame.getAttribute('allow')).not.toContain(SIGNING);
  });

  it('redirects at once inside a declared or detected embedded web view', async () => {
    const host = new MemberHost();
    expect(
      await openXKOVAMemberAction({
        target: MEMBER_TARGET,
        title: 'Approve Payment',
        hostEnvironment: 'webview',
        window: host as unknown as Window,
      }),
    ).toEqual({ kind: 'redirect_required', reason: 'embedded_web_view' });
    const android = new MemberHost();
    (android as unknown as { navigator: { userAgent: string } }).navigator = {
      userAgent: 'Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit Chrome Mobile Safari',
    };
    expect(
      await openXKOVAMemberAction({ target: MEMBER_TARGET, title: 'x', window: android as unknown as Window }),
    ).toEqual({ kind: 'redirect_required', reason: 'embedded_web_view' });
    expect(host.document.body.byAttribute('data-xkova-drawer')).toBeNull();
  });

  it('offers the XKOVA window when the panel never loads, then follows that window to its end', async () => {
    const host = new MemberHost();
    const popup = new FakeFrameWindow() as FakeFrameWindow & { closed: boolean };
    popup.closed = false;
    host.popup = popup;
    const { outcome, root } = memberSetup({}, host);
    host.runTimers(); // handshake timeout
    root()!.byAttribute('data-xkova-drawer-continue')!.click();
    expect(host.openedWith[0]).toEqual([
      `${MEMBER_TARGET.url}#n=${NONCE}`,
      '_blank',
      'popup,width=560,height=760',
    ]);
    await new Promise((resolve) => globalThis.setTimeout(resolve, 0));
    host.dispatch('message', frameEvent(popup, { type: 'xkova.drawer.ready', nonce: NONCE }, HOSTED));
    host.dispatch('message', frameEvent(popup, { type: 'xkova.drawer.complete', nonce: NONCE }, SIGNING));
    expect(await outcome).toEqual({ kind: 'complete', resourceType: 'payment', resourceId: 'pay_0123456789' });
    expect(popup.posted).toEqual([{ message: { type: 'xkova.drawer.start', nonce: NONCE }, origin: HOSTED }]);
  });

  it('treats a closed XKOVA window as cancelled', async () => {
    const host = new MemberHost();
    const popup = Object.assign(new FakeFrameWindow(), { closed: false });
    const pending = watchMemberWindow(host as unknown as Window, popup as unknown as Window, MEMBER_TARGET);
    popup.closed = true;
    host.runTimers();
    expect(await pending).toEqual({ kind: 'cancelled' });
  });
});
