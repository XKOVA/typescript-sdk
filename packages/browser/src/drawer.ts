/**
 * In-page drawer for an XKOVA-hosted approval or signing step.
 *
 * The drawer shows an XKOVA page in a frame beside the application page. The
 * application and the frame exchange presentation events only: ready, start,
 * step, window, needs_popup, complete, cancelled and failed. No code, token,
 * session, signature, proof or credential is ever part of a drawer event, and
 * the frame renders its own step text and review.
 *
 * Panel and small window. A step that must run in a top-level window (a
 * passkey that the verifier refuses inside a frame) is opened by the XKOVA
 * frame itself, from the person's click inside the frame. The frame owns that
 * window and its messages: the application never receives a reference to it
 * and never sees what passes between the frame and the window. The frame only
 * tells the drawer that a window is open or closed (`window` event), so the
 * drawer can return focus into itself when the window closes.
 *
 * Opt-in. Nothing in this package opens a drawer unless the application calls
 * `openXKOVADrawer`. When the drawer cannot be used it falls back to a window
 * opened from the person's click, then to the redirect the application already
 * uses.
 *
 * The drawer uses only standard browser APIs and has no dependencies.
 */

/** Where the application runs. A declared embedded web view never uses the drawer. */
export type XKOVAHostEnvironment = 'browser' | 'webview';

/** The presentation the application should start with. */
export type XKOVAPresentation = 'drawer' | 'redirect';

/** A target the application received from its own backend: the frame URL and its per-open nonce. */
export interface XKOVADrawerTarget {
  readonly url: string;
  readonly nonce: string;
  /**
   * The exact XKOVA origins the frame may show, in order (for a member action:
   * the approval page, then the signing page). Must include the origin of
   * `url`. Default: only the origin of `url`.
   */
  readonly origins?: readonly string[];
}

/** Events a frame may send. Every event also carries the per-open nonce. */
export type XKOVADrawerEvent =
  | { readonly type: 'ready' }
  | { readonly type: 'step'; readonly position: number; readonly total: number }
  /** The frame opened (or its window closed) the small window for a top-level step. */
  | { readonly type: 'window'; readonly state: XKOVADrawerWindowState }
  | { readonly type: 'needs_popup'; readonly reason: string }
  /** `resourceId` is an optional echo of the application's own resource id. */
  | { readonly type: 'complete'; readonly resourceId?: string }
  | { readonly type: 'cancelled' }
  | { readonly type: 'failed'; readonly reason: string };

/** Whether the frame's own small window is open. Only the state crosses, never the window. */
export type XKOVADrawerWindowState = 'opened' | 'closed';

/** How a drawer ended. `popup` and `redirect` are the automatic fallbacks. */
export type XKOVADrawerOutcome =
  | { readonly kind: 'complete' }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'failed'; readonly reason: string }
  | { readonly kind: 'popup'; readonly popup: Window; readonly reason: string }
  | { readonly kind: 'redirect'; readonly reason: string };

export interface XKOVADrawerOptions {
  /** Heading shown in the drawer, also its accessible name. */
  readonly title: string;
  readonly closeLabel?: string;
  readonly loadingText?: string;
  readonly fallbackText?: string;
  readonly fallbackLabel?: string;
  /** Delegate passkey sign-in (`publickey-credentials-get`) to the frame. */
  readonly allowPasskeys?: boolean;
  /**
   * With `allowPasskeys`, delegate only to this one exact origin (it must be
   * one of the target's origins): `allow="publickey-credentials-get <origin>"`.
   * Without it the browser's default applies (the frame's first origin).
   */
  readonly passkeyOrigin?: string;
  /**
   * After the frame's handshake, ignore its `needs_popup` request and end as
   * `failed` with that reason instead: the frame owns any window it needs from
   * then on, and the application never opens one for it. Member actions use
   * this; before the handshake the continue control is still offered.
   */
  readonly popupBeforeHandshakeOnly?: boolean;
  /**
   * The application's own resource id. A `complete` event that echoes a
   * different id ends the drawer as `failed` (`resource_mismatch`).
   */
  readonly expectedResourceId?: string;
  /** How long the frame has to complete its handshake. Default 10 seconds. */
  readonly handshakeTimeoutMs?: number;
  /** Declared by the host application. `webview` skips the drawer. */
  readonly hostEnvironment?: XKOVAHostEnvironment;
  /**
   * Opens the fallback window. Called synchronously from the person's click on
   * the drawer's continue control, so the browser allows it. Return null when
   * blocked. Default: a 560 by 760 popup.
   */
  readonly openPopup?: () => Window | null;
  readonly onStep?: (step: { readonly position: number; readonly total: number }) => void;
  /**
   * The frame opened or closed its own small window. Only the state is
   * reported: the application never holds the window. When it closes, the
   * drawer returns focus to the frame.
   */
  readonly onWindow?: (state: XKOVADrawerWindowState) => void;
  /** How long `succeed` shows its result line before closing. Default 1.2 seconds. */
  readonly resultDisplayMs?: number;
  /**
   * Keep the drawer open after the frame reports `complete`, showing
   * `completingText`, until the caller calls `close()` (outcome `complete`) or
   * `fallback()` because its own backend refused the result.
   */
  readonly holdOnComplete?: boolean;
  readonly completingText?: string;
  /** Called once when the frame reports `complete` (held or not). */
  readonly onComplete?: () => void;
  /**
   * When the frame reports `failed`, offer the continue control instead of
   * closing, so a browser that refuses the step in a frame for a reason the
   * frame cannot recognise still reaches the window in one click.
   */
  readonly fallbackOnFailed?: boolean;
  /**
   * After the person closes the drawer, its hidden frame is kept this long
   * (or until the frame reports the end of its step) so the frame can end the
   * step on the server. The page is usable at once. Default 1.5 seconds.
   */
  readonly closeGraceMs?: number;
  readonly signal?: AbortSignal;
  /** The window that hosts the drawer. Default: the global window. */
  readonly window?: Window;
}

export interface XKOVADrawer {
  /**
   * Shows the frame for one target. Returns the frame's window and exact origin
   * so the caller can pin its own listener to them. Call once per drawer.
   */
  load(target: XKOVADrawerTarget): {
    readonly frameWindow: Window;
    readonly origin: string;
    /** Every origin the frame may show (the target's `origins`, or `origin`). */
    readonly origins?: readonly string[];
  };
  /** Replaces the frame with the continue control (for a condition the caller detected). */
  fallback(reason: string): void;
  /**
   * Closes the drawer. An unsettled drawer ends as `cancelled`, or as
   * `complete` when it is held after the frame completed.
   */
  close(): void;
  /**
   * Shows a short result line (for example "Approved.") in place of the frame,
   * then closes the drawer as `complete` after `resultDisplayMs`. For a drawer
   * held after the frame completed, once the caller's backend accepted the
   * result. The caller continues at once; only the drawer waits.
   */
  succeed(text: string): void;
  readonly outcome: Promise<XKOVADrawerOutcome>;
}

const DEFAULT_HANDSHAKE_MS = 10_000;
const DEFAULT_RESULT_DISPLAY_MS = 1_200;
/** How long a closed drawer keeps its hidden frame so the frame can end its step. */
const DRAWER_CLOSE_GRACE_MS = 1_500;
const NONCE = /^[A-Za-z0-9_-]{22,128}$/;
const REASON = /^[a-z][a-z_]{0,39}$/;
const PREFIX = 'xkova.drawer.';

/**
 * Recognizes common in-app browsers. A second signal only: the host
 * application's own declaration comes first.
 */
export function isEmbeddedWebView(userAgent: string): boolean {
  if (/; wv\)|\bFBA[NV]\/|\bInstagram\b|\bLine\/|\bGSA\/|\bWebView\b/i.test(userAgent)) return true;
  // iOS in-app views report AppleWebKit without the Safari token.
  return /\b(?:iPhone|iPad|iPod)\b/.test(userAgent) && !/\bSafari\//.test(userAgent);
}

/**
 * The first presentation to try. Redirect when the application has not enabled
 * embedding for this origin or runs inside an embedded web view; otherwise the
 * drawer, which falls back on its own.
 */
export function selectXKOVAPresentation(input: {
  readonly embedding: boolean;
  readonly hostEnvironment?: XKOVAHostEnvironment;
  readonly userAgent?: string;
}): XKOVAPresentation {
  if (!input.embedding) return 'redirect';
  if (input.hostEnvironment === 'webview') return 'redirect';
  if (input.userAgent !== undefined && isEmbeddedWebView(input.userAgent)) return 'redirect';
  return 'drawer';
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function isLoopbackHost(hostname: string): boolean {
  return LOOPBACK_HOSTS.has(hostname);
}

/**
 * One exact frame origin: HTTPS, or plain HTTP on a loopback host only while
 * the hosting page itself runs on a loopback origin (local development).
 */
function frameOrigin(value: string, hostOrigin: string | undefined): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('The secure step address is invalid.');
  }
  let hostLoopback = false;
  try {
    hostLoopback = hostOrigin !== undefined && isLoopbackHost(new URL(hostOrigin).hostname);
  } catch {
    hostLoopback = false;
  }
  const allowed =
    url.protocol === 'https:' ||
    (url.protocol === 'http:' && isLoopbackHost(url.hostname) && hostLoopback);
  if (!allowed || url.username || url.password)
    throw new Error('The secure step address is invalid.');
  return url.origin;
}

/**
 * Validates a target. The frame origin always comes from the URL the backend
 * returned; `origins` lists every origin the frame may show and must include
 * it. `hostOrigin` is the hosting page's own origin (loopback rule).
 */
export function drawerTarget(
  target: XKOVADrawerTarget,
  hostOrigin?: string,
): {
  readonly url: string;
  readonly origin: string;
  readonly origins: readonly string[];
  readonly nonce: string;
} {
  if (!target || typeof target.url !== 'string')
    throw new Error('The secure step address is invalid.');
  const origin = frameOrigin(target.url, hostOrigin);
  if (typeof target.nonce !== 'string' || !NONCE.test(target.nonce))
    throw new Error('The secure step address is invalid.');
  let origins: string[] = [origin];
  if (target.origins !== undefined) {
    if (!Array.isArray(target.origins) || target.origins.length < 1 || target.origins.length > 4)
      throw new Error('The secure step address is invalid.');
    origins = target.origins.map((value) => {
      if (typeof value !== 'string') throw new Error('The secure step address is invalid.');
      const exact = frameOrigin(value, hostOrigin);
      // An origin, not a URL: no path, query or fragment.
      if (exact !== value) throw new Error('The secure step address is invalid.');
      return exact;
    });
    if (!origins.includes(origin)) throw new Error('The secure step address is invalid.');
  }
  return {
    url: new URL(target.url).toString(),
    origin,
    origins: Object.freeze([...new Set(origins)]),
    nonce: target.nonce,
  };
}

const RESOURCE_ID = /^[A-Za-z0-9_-]{1,80}$/;

/**
 * Accepts a frame message only from the exact frame window, at the exact
 * origin (or one of the exact origins), with the per-open nonce. Anything else
 * is ignored. The returned event is rebuilt from validated fields only, so any
 * other field the sender added never reaches the application.
 */
export function drawerMessage(
  event: Pick<MessageEvent, 'source' | 'origin' | 'data'>,
  expected: {
    readonly source: Window | null;
    readonly origin: string | readonly string[];
    readonly nonce: string;
  },
): XKOVADrawerEvent | null {
  if (expected.source === null || event.source !== expected.source) return null;
  const origins = typeof expected.origin === 'string' ? [expected.origin] : expected.origin;
  if (typeof event.origin !== 'string' || !origins.includes(event.origin)) return null;
  const data: unknown = event.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const record = data as Record<string, unknown>;
  if (record['nonce'] !== expected.nonce || typeof record['type'] !== 'string') return null;
  if (!record['type'].startsWith(PREFIX)) return null;
  const type = record['type'].slice(PREFIX.length);
  const reason = () =>
    typeof record['reason'] === 'string' && REASON.test(record['reason'])
      ? record['reason']
      : 'unspecified';
  switch (type) {
    case 'ready':
    case 'cancelled':
      return { type };
    case 'complete': {
      const resourceId = record['resource_id'];
      if (resourceId === undefined) return { type };
      if (typeof resourceId !== 'string' || !RESOURCE_ID.test(resourceId)) return null;
      return { type, resourceId };
    }
    case 'needs_popup':
    case 'failed':
      return { type, reason: reason() };
    case 'window': {
      const state = record['state'];
      if (state !== 'opened' && state !== 'closed') return null;
      return { type, state };
    }
    case 'step': {
      const position = record['position'];
      const total = record['total'];
      if (
        typeof position !== 'number' ||
        typeof total !== 'number' ||
        !Number.isInteger(position) ||
        !Number.isInteger(total) ||
        position < 1 ||
        total < position ||
        total > 50
      )
        return null;
      return { type, position, total };
    }
    default:
      return null;
  }
}

/** The message the drawer sends after accepting the frame's handshake. */
export function drawerStartMessage(nonce: string): { type: 'xkova.drawer.start'; nonce: string } {
  return { type: 'xkova.drawer.start', nonce };
}

/** Sent to the frame when the person closes the drawer, so the frame can end its step. */
export function drawerCloseMessage(nonce: string): { type: 'xkova.drawer.close'; nonce: string } {
  return { type: 'xkova.drawer.close', nonce };
}

/**
 * Opens the drawer immediately, normally from the person's click. Load the
 * frame target with `load` once the backend returns it.
 */
export function openXKOVADrawer(options: XKOVADrawerOptions): XKOVADrawer {
  const host = options.window ?? globalThis.window;
  let settle!: (outcome: XKOVADrawerOutcome) => void;
  const outcome = new Promise<XKOVADrawerOutcome>((resolve) => {
    settle = resolve;
  });
  let settled = false;
  const cleanups: Array<() => void> = [];
  const finish = (result: XKOVADrawerOutcome) => {
    if (settled) return;
    settled = true;
    for (const cleanup of cleanups.splice(0).reverse()) {
      try {
        cleanup();
      } catch {
        // Cleanup continues for every remaining step.
      }
    }
    settle(result);
  };

  if (options.hostEnvironment === 'webview' || isEmbeddedWebView(host.navigator?.userAgent ?? '')) {
    finish({ kind: 'redirect', reason: 'embedded_web_view' });
    return {
      load() {
        throw new Error('The drawer is closed.');
      },
      fallback: () => undefined,
      close: () => undefined,
      succeed: () => undefined,
      outcome,
    };
  }

  const document = host.document;
  const previousFocus = document.activeElement as HTMLElement | null;
  const titleId = `xkova-drawer-title-${Math.random().toString(36).slice(2, 10)}`;

  // The frame and every element around it are drawn with no opacity,
  // transform, filter or animation (not even an opening slide or fade): the
  // framed page enables its control only while Chromium's IntersectionObserver
  // v2 reports it visible, and any such effect on an ancestor reads as not
  // visible.
  const root = document.createElement('div');
  root.setAttribute('data-xkova-drawer', '');
  root.style.cssText =
    'position:fixed;inset:0;z-index:2147483000;color-scheme:light dark;font:inherit;pointer-events:auto;';
  // A page modal that is still open underneath (for example a settings dialog
  // that started this step) listens on the document for outside presses and
  // focus. The drawer keeps its own presses and focus to itself so that modal
  // neither closes nor pulls focus back.
  for (const type of ['pointerdown', 'mousedown', 'touchstart', 'focusin'])
    root.addEventListener(type, (event: Event) => event.stopPropagation());
  const backdrop = document.createElement('div');
  backdrop.setAttribute('data-xkova-drawer-backdrop', '');
  backdrop.style.cssText = 'position:absolute;inset:0;background:rgba(0,0,0,0.5);';
  const panel = document.createElement('div');
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-labelledby', titleId);
  panel.setAttribute('tabindex', '-1');
  panel.style.cssText =
    'position:absolute;top:0;right:0;bottom:0;width:min(480px,100%);display:flex;flex-direction:column;background:Canvas;color:CanvasText;box-shadow:0 0 24px rgba(0,0,0,0.3);outline:none;';
  const startSentinel = document.createElement('span');
  startSentinel.setAttribute('tabindex', '0');
  startSentinel.setAttribute('data-xkova-drawer-sentinel', 'start');
  const endSentinel = document.createElement('span');
  endSentinel.setAttribute('tabindex', '0');
  endSentinel.setAttribute('data-xkova-drawer-sentinel', 'end');
  const header = document.createElement('div');
  header.style.cssText =
    'display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px;border-bottom:1px solid rgba(128,128,128,0.35);';
  const heading = document.createElement('h2');
  heading.id = titleId;
  heading.textContent = options.title;
  heading.style.cssText = 'margin:0;font-size:1.05rem;font-weight:600;line-height:1.3;';
  const closeButton = document.createElement('button');
  closeButton.setAttribute('type', 'button');
  closeButton.setAttribute('data-xkova-drawer-close', '');
  closeButton.textContent = options.closeLabel ?? 'Close';
  closeButton.style.cssText = 'cursor:pointer;padding:6px 10px;';
  const body = document.createElement('div');
  body.style.cssText = 'position:relative;flex:1 1 auto;display:flex;flex-direction:column;';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.setAttribute('data-xkova-drawer-status', '');
  status.textContent = options.loadingText ?? 'Loading the secure step.';
  status.style.cssText = 'margin:16px;';

  header.appendChild(heading);
  header.appendChild(closeButton);
  body.appendChild(status);
  panel.appendChild(startSentinel);
  panel.appendChild(header);
  panel.appendChild(body);
  panel.appendChild(endSentinel);
  root.appendChild(backdrop);
  root.appendChild(panel);

  // Everything else on the page is inert while the drawer is open.
  const inerted: Element[] = [];
  for (const child of Array.from(document.body.children)) {
    if (child.hasAttribute('inert')) continue;
    child.setAttribute('inert', '');
    inerted.push(child);
  }
  cleanups.push(() => {
    for (const element of inerted) element.removeAttribute('inert');
  });
  const overflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  cleanups.push(() => {
    document.body.style.overflow = overflow;
  });
  document.body.appendChild(root);
  // Set when the person closed a drawer whose frame completed its handshake:
  // the frame needs a moment to end its step on the server, so the drawer is
  // hidden at once and removed when the frame answers or after a short bound.
  let removeAfterClose: (() => void) | null = null;
  cleanups.push(() => (removeAfterClose ? removeAfterClose() : root.remove()));
  cleanups.push(() => {
    if (previousFocus && previousFocus.isConnected !== false) previousFocus.focus?.();
  });

  // Set once the frame has loaded: tells it the person closed the drawer, at
  // the origin of its last valid message (never '*').
  let notifyClose: () => void = () => undefined;
  const cancel = () => {
    if (!settled) {
      try {
        notifyClose();
      } catch {
        // The frame may already be gone.
      }
    }
    finish({ kind: 'cancelled' });
  };
  closeButton.addEventListener('click', cancel);
  backdrop.addEventListener('click', cancel);
  // Window capture runs before any document listener, so Escape closes only
  // the drawer, never a page modal underneath it.
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    cancel();
  };
  host.addEventListener('keydown', onKey, true);
  cleanups.push(() => host.removeEventListener('keydown', onKey, true));

  let focusables: () => HTMLElement[] = () => [closeButton];
  startSentinel.addEventListener('focus', () => {
    const list = focusables();
    list[list.length - 1]?.focus();
  });
  endSentinel.addEventListener('focus', () => {
    focusables()[0]?.focus();
  });
  panel.focus();
  // A dialog the application closed just before opening the drawer may return
  // focus to the page on its next task; bring it back inside the drawer.
  const refocus = host.setTimeout(() => {
    let node = document.activeElement as Node | null;
    while (node && node !== (root as Node)) node = node.parentNode;
    if (!node) panel.focus();
  }, 0);
  cleanups.push(() => host.clearTimeout(refocus));

  const abort = () => cancel();
  if (options.signal?.aborted) cancel();
  options.signal?.addEventListener('abort', abort, { once: true });
  cleanups.push(() => options.signal?.removeEventListener('abort', abort));

  let frame: HTMLIFrameElement | null = null;
  let fallbackShown = false;
  const showFallback = (reason: string) => {
    if (settled || fallbackShown) return;
    fallbackShown = true;
    // The frame is removed so the abandoned step cannot continue in it.
    frame?.remove();
    frame = null;
    status.textContent =
      options.fallbackText ?? 'This step cannot open here. Continue in a separate window.';
    const proceed = document.createElement('button');
    proceed.setAttribute('type', 'button');
    proceed.setAttribute('data-xkova-drawer-continue', '');
    proceed.textContent = options.fallbackLabel ?? 'Continue in a New Window';
    proceed.style.cssText = 'margin:0 16px;cursor:pointer;padding:8px 12px;align-self:flex-start;';
    proceed.addEventListener('click', () => {
      const opener =
        options.openPopup ?? (() => host.open('', '_blank', 'popup,width=560,height=760'));
      let popup: Window | null = null;
      try {
        popup = opener();
      } catch {
        popup = null;
      }
      finish(popup ? { kind: 'popup', popup, reason } : { kind: 'redirect', reason });
    });
    body.appendChild(proceed);
    focusables = () => [closeButton, proceed];
    proceed.focus();
  };

  let loaded = false;
  let completed = false;
  let succeeding = false;
  return {
    outcome,
    close: () => (completed ? finish({ kind: 'complete' }) : cancel()),
    succeed(text: string) {
      if (settled || succeeding) return;
      succeeding = true;
      completed = true;
      frame?.remove();
      frame = null;
      focusables = () => [closeButton];
      status.textContent = text;
      const timer = host.setTimeout(
        () => finish({ kind: 'complete' }),
        options.resultDisplayMs ?? DEFAULT_RESULT_DISPLAY_MS,
      );
      cleanups.push(() => host.clearTimeout(timer));
    },
    fallback: (reason: string) => {
      // A held drawer whose result the caller's backend refused falls back too.
      completed = false;
      showFallback(reason);
    },
    load(input) {
      if (settled) throw new Error('The drawer is closed.');
      if (loaded) throw new Error('The drawer already has a step.');
      loaded = true;
      const target = drawerTarget(input, host.location?.origin);
      const element = document.createElement('iframe');
      element.setAttribute('data-xkova-drawer-frame', '');
      element.setAttribute('title', options.title);
      element.setAttribute('referrerpolicy', 'no-referrer');
      if (options.allowPasskeys) {
        if (options.passkeyOrigin !== undefined) {
          if (!target.origins.includes(options.passkeyOrigin))
            throw new Error('The secure step address is invalid.');
          element.setAttribute('allow', `publickey-credentials-get ${options.passkeyOrigin}`);
        } else element.setAttribute('allow', 'publickey-credentials-get');
      }
      element.style.cssText = 'flex:1 1 auto;width:100%;border:0;';
      body.appendChild(element);
      frame = element;
      const frameWindow = element.contentWindow;
      if (!frameWindow) {
        showFallback('frame_unavailable');
        throw new Error('The secure step could not open.');
      }
      focusables = () => (frame ? [closeButton, frame] : [closeButton]);
      const handshake = host.setTimeout(
        () => showFallback('handshake_timeout'),
        options.handshakeTimeoutMs ?? DEFAULT_HANDSHAKE_MS,
      );
      cleanups.push(() => host.clearTimeout(handshake));
      // The frame may move between the target's origins (approval page, then
      // signing page). Replies go to the origin of its last valid message.
      let currentOrigin = target.origin;
      let handshaken = false;
      notifyClose = () => {
        if (!handshaken || !frame) return;
        frameWindow.postMessage(drawerCloseMessage(target.nonce), currentOrigin);
        // A posted message is delivered in a later task; removing the frame
        // now would discard its document before it could cancel. Hide the
        // drawer (the page is usable at once) and remove it when the frame
        // reports the end of its step, or after DRAWER_CLOSE_GRACE_MS.
        const origins = target.origins;
        removeAfterClose = () => {
          root.style.display = 'none';
          root.setAttribute('aria-hidden', 'true');
          let timer: ReturnType<Window['setTimeout']> | null = null;
          const done = () => {
            if (timer !== null) host.clearTimeout(timer);
            host.removeEventListener('message', answered);
            root.remove();
          };
          const answered = (event: MessageEvent) => {
            const message = drawerMessage(event, {
              source: frameWindow,
              origin: origins,
              nonce: target.nonce,
            });
            if (message && (message.type === 'cancelled' || message.type === 'failed')) done();
          };
          host.addEventListener('message', answered);
          timer = host.setTimeout(done, options.closeGraceMs ?? DRAWER_CLOSE_GRACE_MS);
        };
      };
      const receive = (event: MessageEvent) => {
        if (fallbackShown) return;
        const message = drawerMessage(event, {
          source: frameWindow,
          origin: target.origins,
          nonce: target.nonce,
        });
        if (!message) return;
        currentOrigin = event.origin;
        switch (message.type) {
          case 'ready':
            // Every new document in the frame (the signing page after the
            // approval page) completes its own handshake.
            host.clearTimeout(handshake);
            handshaken = true;
            status.textContent = '';
            frameWindow.postMessage(drawerStartMessage(target.nonce), event.origin);
            return;
          case 'step':
            options.onStep?.({ position: message.position, total: message.total });
            return;
          case 'window':
            options.onWindow?.(message.state);
            // The small window closed: the browser returns focus to this page;
            // bring it back into the drawer's frame.
            if (message.state === 'closed') frame?.focus();
            return;
          case 'needs_popup':
            host.clearTimeout(handshake);
            if (options.popupBeforeHandshakeOnly && handshaken) {
              finish({ kind: 'failed', reason: message.reason });
              return;
            }
            showFallback(message.reason);
            return;
          case 'complete':
            if (completed) return;
            if (
              options.expectedResourceId !== undefined &&
              message.resourceId !== undefined &&
              message.resourceId !== options.expectedResourceId
            ) {
              finish({ kind: 'failed', reason: 'resource_mismatch' });
              return;
            }
            options.onComplete?.();
            if (!options.holdOnComplete) {
              finish({ kind: 'complete' });
              return;
            }
            completed = true;
            frame?.remove();
            frame = null;
            focusables = () => [closeButton];
            status.textContent = options.completingText ?? 'Finishing the approval.';
            return;
          case 'cancelled':
            finish({ kind: 'cancelled' });
            return;
          case 'failed':
            if (options.fallbackOnFailed) {
              host.clearTimeout(handshake);
              showFallback(message.reason);
              return;
            }
            finish({ kind: 'failed', reason: message.reason });
            return;
        }
      };
      host.addEventListener('message', receive);
      cleanups.push(() => host.removeEventListener('message', receive));
      element.src = target.url;
      return { frameWindow, origin: target.origin, origins: target.origins };
    },
  };
}

// ---------------------------------------------------------------------------
// Member actions on a customer's own page
// ---------------------------------------------------------------------------

/** The member action resource types the XKOVA panel serves. */
export type XKOVAMemberResourceType = 'payment' | 'escrow' | 'approval_request';

/**
 * The panel target the customer's server returns to its page, unchanged, from
 * `beginMemberAction({ presentation: 'embedded' })` (`@xkova/sdk/member-bff`).
 * It contains no credential: the panel entry address, the per-action nonce,
 * the XKOVA origins the panel may show, and the customer's own resource.
 */
export interface XKOVAMemberDrawerTarget {
  readonly url: string;
  readonly nonce: string;
  readonly origins: readonly string[];
  readonly resource: { readonly type: XKOVAMemberResourceType; readonly id: string };
  readonly expiresAt: string;
  /**
   * Where the member's passkey tap happens. `window` (the default, also when
   * absent): a small XKOVA window the panel opens. `frame`: inside the panel,
   * when XKOVA says the member's approval passkey and browser allow it; the
   * panel's frame is then allowed `publickey-credentials-get` for the
   * approval origin only.
   */
  readonly approvalTap?: 'window' | 'frame';
}

/** How a member action panel ended. Read the resource through your server in every case. */
export type XKOVAMemberActionOutcome =
  | {
      readonly kind: 'complete';
      readonly resourceType: XKOVAMemberResourceType;
      readonly resourceId: string;
    }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'failed'; readonly reason: string }
  /** Begin the action again from your server with `presentation: 'redirect'`. */
  | { readonly kind: 'redirect_required'; readonly reason: string };

export interface XKOVAMemberActionOptions {
  readonly target: XKOVAMemberDrawerTarget;
  /** Heading of the panel chrome (yours, for example "Approve Payment"). */
  readonly title: string;
  /** Declare `webview` when the page runs inside a mobile app's embedded browser. */
  readonly hostEnvironment?: XKOVAHostEnvironment;
  readonly onStep?: (step: { readonly position: number; readonly total: number }) => void;
  /** The panel opened or closed its small XKOVA window. Only the state is reported. */
  readonly onWindow?: (state: XKOVADrawerWindowState) => void;
  readonly closeLabel?: string;
  readonly handshakeTimeoutMs?: number;
  readonly signal?: AbortSignal;
  readonly window?: Window;
}

const MEMBER_RESOURCE_TYPES: readonly XKOVAMemberResourceType[] = [
  'payment',
  'escrow',
  'approval_request',
];
const MEMBER_NONCE = /^[A-Za-z0-9_-]{43}$/;
/**
 * Panel failure reasons that mean "use the redirect for this action". The
 * panel has already ended its own attempt server-side for each of them.
 */
const REDIRECT_REASONS = new Set([
  'popup_blocked',
  'window_blocked',
  'window_unavailable',
  'sign_in_required',
  'embedding_not_allowed',
  'embedded_web_view',
  'insecure_context',
  // The panel was covered or too small to read.
  'frame_not_visible',
  'frame_too_small',
]);

/** Validates a member panel target. Throws on anything that is not exactly the server's shape. */
export function memberDrawerTarget(
  target: XKOVAMemberDrawerTarget,
  hostOrigin?: string,
): XKOVAMemberDrawerTarget & { readonly entryUrl: string } {
  if (!target || typeof target !== 'object') throw new Error('The secure step address is invalid.');
  if (!Array.isArray(target.origins) || target.origins.length < 1 || target.origins.length > 2)
    throw new Error('The secure step address is invalid.');
  if (typeof target.nonce !== 'string' || !MEMBER_NONCE.test(target.nonce))
    throw new Error('The secure step address is invalid.');
  const checked = drawerTarget(
    { url: target.url, nonce: target.nonce, origins: target.origins },
    hostOrigin,
  );
  // The panel always starts on the approval origin, the first listed.
  if (checked.origin !== target.origins[0]) throw new Error('The secure step address is invalid.');
  const url = new URL(checked.url);
  if (url.search || url.hash) throw new Error('The secure step address is invalid.');
  const resource = target.resource;
  if (
    !resource ||
    !MEMBER_RESOURCE_TYPES.includes(resource.type) ||
    typeof resource.id !== 'string' ||
    !RESOURCE_ID.test(resource.id)
  )
    throw new Error('The secure step address is invalid.');
  if (typeof target.expiresAt !== 'string' || !Number.isFinite(Date.parse(target.expiresAt)))
    throw new Error('The secure step address is invalid.');
  const approvalTap = target.approvalTap === 'frame' ? 'frame' : 'window';
  // The nonce rides in the fragment, which never reaches a server.
  url.hash = `n=${target.nonce}`;
  return Object.freeze({
    url: checked.url,
    nonce: target.nonce,
    origins: checked.origins,
    resource: Object.freeze({ type: resource.type, id: resource.id }),
    expiresAt: target.expiresAt,
    approvalTap,
    entryUrl: url.toString(),
  });
}

/** Maps a panel or window end to the member outcome (closed reason set). */
export function memberOutcome(
  outcome: XKOVADrawerOutcome | { readonly kind: 'complete' },
  resource: XKOVAMemberDrawerTarget['resource'],
): XKOVAMemberActionOutcome {
  switch (outcome.kind) {
    case 'complete':
      return { kind: 'complete', resourceType: resource.type, resourceId: resource.id };
    case 'cancelled':
      return { kind: 'cancelled' };
    case 'redirect':
      return { kind: 'redirect_required', reason: outcome.reason };
    case 'failed':
      return REDIRECT_REASONS.has(outcome.reason)
        ? { kind: 'redirect_required', reason: outcome.reason }
        : { kind: 'failed', reason: outcome.reason };
    case 'popup':
      // Handled by the caller (the window continues the action).
      return { kind: 'failed', reason: 'unavailable' };
  }
}

/**
 * Opens the XKOVA member panel for one action begun by your server.
 *
 * Order of presentation: the panel on your page; if the panel never loads
 * (for example your Content-Security-Policy `frame-src` does not allow the
 * XKOVA origins), a continue control that opens the same step in an XKOVA
 * window; if the window is blocked, or the member's browser or session needs
 * it, `redirect_required` (begin the action again with
 * `presentation: 'redirect'`). Inside a declared or detected mobile embedded
 * web view, `redirect_required` at once.
 *
 * The passkey tap runs in a small XKOVA window the panel opens itself; your
 * page never receives that window, any code, session, passkey result or
 * signature. It receives only progress events and the outcome, and then reads
 * the verified result through your server.
 */
export async function openXKOVAMemberAction(
  options: XKOVAMemberActionOptions,
): Promise<XKOVAMemberActionOutcome> {
  const host = options.window ?? globalThis.window;
  if (
    options.hostEnvironment === 'webview' ||
    isEmbeddedWebView(host.navigator?.userAgent ?? '')
  )
    return { kind: 'redirect_required', reason: 'embedded_web_view' };
  if (host.isSecureContext === false)
    return { kind: 'redirect_required', reason: 'insecure_context' };
  const target = memberDrawerTarget(options.target, host.location?.origin);
  if (Date.parse(target.expiresAt) <= Date.now()) return { kind: 'failed', reason: 'expired' };
  const passkeyInFrame = target.approvalTap === 'frame';
  const drawer = openXKOVADrawer({
    title: options.title,
    ...(options.closeLabel !== undefined && { closeLabel: options.closeLabel }),
    ...(options.handshakeTimeoutMs !== undefined && {
      handshakeTimeoutMs: options.handshakeTimeoutMs,
    }),
    hostEnvironment: 'browser',
    allowPasskeys: passkeyInFrame,
    ...(passkeyInFrame && { passkeyOrigin: target.origins[0]! }),
    popupBeforeHandshakeOnly: true,
    expectedResourceId: target.resource.id,
    // The panel never loaded, so the same entry opens top level, from
    // the member's click on the continue control. That window claims the flow.
    openPopup: () => host.open(target.entryUrl, '_blank', 'popup,width=560,height=760'),
    ...(options.onStep && { onStep: options.onStep }),
    ...(options.onWindow && { onWindow: options.onWindow }),
    ...(options.signal && { signal: options.signal }),
    window: host,
  });
  try {
    drawer.load({ url: target.entryUrl, nonce: target.nonce, origins: target.origins });
  } catch {
    drawer.close();
    return { kind: 'redirect_required', reason: 'unavailable' };
  }
  const ended = await drawer.outcome;
  if (ended.kind !== 'popup') return memberOutcome(ended, target.resource);
  return watchMemberWindow(host, ended.popup, target, options.signal);
}

/**
 * The XKOVA window opened from the continue control finishes the action
 * top level and reports to this page with the same presentation events, from
 * the exact window, at one of the target's origins, with the nonce. The window
 * is never returned to the caller.
 */
export function watchMemberWindow(
  host: Window,
  popup: Window,
  target: Pick<XKOVAMemberDrawerTarget, 'nonce' | 'origins' | 'resource'>,
  signal?: AbortSignal,
  pollMs = 500,
): Promise<XKOVAMemberActionOutcome> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (outcome: XKOVAMemberActionOutcome) => {
      if (done) return;
      done = true;
      host.removeEventListener('message', receive);
      host.clearInterval(poll);
      signal?.removeEventListener('abort', abort);
      resolve(outcome);
    };
    const receive = (event: MessageEvent) => {
      const message = drawerMessage(event, {
        source: popup,
        origin: target.origins,
        nonce: target.nonce,
      });
      if (!message) return;
      switch (message.type) {
        case 'ready':
          popup.postMessage(drawerStartMessage(target.nonce), event.origin);
          return;
        case 'complete':
          if (message.resourceId !== undefined && message.resourceId !== target.resource.id) {
            finish({ kind: 'failed', reason: 'resource_mismatch' });
            return;
          }
          finish(memberOutcome({ kind: 'complete' }, target.resource));
          return;
        case 'cancelled':
          finish({ kind: 'cancelled' });
          return;
        case 'failed':
        case 'needs_popup':
          finish(memberOutcome({ kind: 'failed', reason: message.reason }, target.resource));
          return;
        default:
          return;
      }
    };
    const abort = () => {
      try {
        popup.close();
      } catch {
        // Already gone.
      }
      finish({ kind: 'cancelled' });
    };
    host.addEventListener('message', receive);
    signal?.addEventListener('abort', abort, { once: true });
    const poll = host.setInterval(() => {
      if (popup.closed) finish({ kind: 'cancelled' });
    }, pollMs);
  });
}
