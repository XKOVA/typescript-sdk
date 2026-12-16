/**
 * The hidden XKOVA signing frame for in-page member actions.
 *
 * When your server begins an in-page action, XKOVA returns the frame for it
 * (`signingFrame`): an address on the XKOVA signing origin, a frame id and a
 * nonce. `prepareXKOVAHiddenSigning` adds that frame to the page, hidden,
 * BEFORE the member confirms. The frame creates its own key, which never
 * leaves it, and reports only the key's thumbprint. Your server sends the
 * thumbprint to XKOVA with the confirmation-options request, and the
 * member's passkey (or your bank step's ID token) commits to it. After the
 * confirmation, `run` tells the same frame to sign and submit, and reports
 * how it ended. No window opens and the member does nothing more.
 *
 * Only that frame's key can claim the signing step, so the confirmation
 * answer, the frame id and the nonce are useless to anyone who copies them
 * from a log, a response or the page. The binding cannot protect against a
 * page that is itself hostile when the member confirms: such a page can show
 * a frame of its own choosing, just as it controls what the member reads.
 *
 * What crosses between the page and the frame is presentation only: ready
 * (with the public key thumbprint), start, step, complete, failed and cancel.
 * No token, session, signature, wallet data or credential is ever in a
 * message. All wallet code runs inside the XKOVA frame, never on the
 * customer's page.
 *
 * The frame is hidden by size and opacity only. It is never removed from
 * layout or made invisible by display or visibility rules, because a browser
 * may not run a frame it does not lay out. It has no `allow` permissions.
 *
 * `complete` is a hint for the page's own progress display. Read the verified
 * result through your server before you tell the member the action is done.
 */

/** The start's hidden signing frame, which your server returns to the page unchanged. No credential. */
export interface XKOVAInPageSigningFrameView {
  readonly frameId: string;
  readonly nonce: string;
  readonly frameUrl: string;
  readonly frameOrigin: string;
}

/** The confirmation answer your server returns to the page, unchanged. It holds no credential. */
export interface XKOVAInPageSigningTargetView {
  readonly frameId: string;
  readonly nonce: string;
  readonly frameUrl: string;
  readonly frameOrigin: string;
  readonly expiresAt: string;
}

/** The member action resource a completed signing reports. */
export interface XKOVAInPageResource {
  readonly type: 'payment' | 'escrow' | 'approval_request';
  readonly id: string;
}

/** How an in-page member action ended. Read the result through your server in every case. */
export type XKOVAInPageOutcome =
  | { readonly kind: 'complete'; readonly resource: XKOVAInPageResource }
  | { readonly kind: 'cancelled' }
  | { readonly kind: 'expired' }
  | {
      readonly kind: 'failed';
      readonly reason: 'wallet_stalled' | 'passkey_not_found' | 'signed_out' | 'error';
    };

/** A progress step the frame reports. */
export type XKOVAInPageSigningStep = 'signing' | 'submitting';

/** The parts of a window this module uses. Tests pass their own. */
export interface XKOVASigningHost {
  readonly document: Document;
  readonly location?: { readonly origin: string };
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
  removeEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
  setTimeout(handler: () => void, timeout: number): unknown;
  clearTimeout(handle: unknown): void;
}

/**
 * Detail about a `wallet_stalled` or `error` end that the page can use to
 * choose its words. `submitted` is true when the frame had reported the
 * `submitting` step before it went quiet: the action may have been sent, so
 * the page must read the result through its server before it says anything.
 */
export interface XKOVAHiddenSigningReport {
  readonly outcome: XKOVAInPageOutcome;
  readonly submitted: boolean;
}

/** How long the frame has to say it is ready. */
export const XKOVA_FRAME_READY_LIMIT_MS = 15_000;
/** The wallet step limit the frame works within. */
export const XKOVA_WALLET_STEP_LIMIT_MS = 45_000;
/** Extra time for the submit after the wallet step. */
export const XKOVA_SUBMIT_LIMIT_MS = 30_000;
/** How long a cancelled frame is kept so it can end its step on the server. */
const CANCEL_GRACE_MS = 1_500;

const FRAME_ID = /^xfr_[A-Za-z0-9_-]{32}$/;
const NONCE = /^[A-Za-z0-9_-]{43}$/;
const THUMBPRINT = /^[A-Za-z0-9_-]{43}$/;
const RESOURCE_ID = /^[A-Za-z0-9_-]{1,80}$/;
const RESOURCE_TYPES = new Set(['payment', 'escrow', 'approval_request']);
const FAILED_REASONS = new Set(['expired', 'cancelled', 'wallet_stalled', 'error']);
const STEPS = new Set(['signing', 'submitting']);
const PREFIX = 'xkova.inpage.';
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * The hidden frame's style: 1 by 1 pixel, transparent, not clickable, still
 * laid out, and pinned to the top left corner of the viewport.
 *
 * The `top:0;left:0` pin is load-bearing. Without offsets a fixed element sits
 * at its static position, which on a page at least one screen tall (a
 * `min-h-screen` shell) is below the viewport. Chromium throttles a
 * cross-origin frame that is outside the viewport and pauses its
 * `requestAnimationFrame`. The signing page is streamed by React, whose
 * Suspense reveal and hydration retry run through `requestAnimationFrame`, so
 * an offscreen frame never runs its script and never says it is ready; the
 * confirmation then times out at the ready limit.
 */
export const XKOVA_HIDDEN_FRAME_STYLE =
  'width:1px;height:1px;opacity:0;pointer-events:none;position:fixed;top:0;left:0;border:0;';

/**
 * Checks the signing origin a page configured. It must be an exact origin
 * (scheme, host and optional port, nothing else): HTTPS, or plain HTTP only
 * for a loopback host.
 *
 * @returns the origin unchanged.
 * @throws TypeError when it is not such an origin.
 */
export function checkedXKOVASigningOrigin(value: string): string {
  const invalid = () =>
    new TypeError('@xkova/browser signingOrigin must be an exact https origin such as https://sign.xkova.com');
  if (typeof value !== 'string') throw invalid();
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw invalid();
  }
  if (url.origin !== value) throw invalid();
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && LOOPBACK.has(url.hostname))) throw invalid();
  return value;
}

/** What `inPageSigningTarget` checks the target against. */
export interface XKOVASigningTargetExpectation {
  /** The signing origin the page expects (see `XKOVAPrepareSigningOptions.signingOrigin`). */
  readonly signingOrigin: string;
  /** The page's own origin. Plain HTTP frames are accepted only while it is a loopback host. */
  readonly hostOrigin?: string;
}

/**
 * Validates the start's signing frame. The frame address must be on exactly
 * the expected signing origin, which `frameOrigin` must also equal. It must be
 * HTTPS (plain HTTP only on a loopback host while the page itself runs on a
 * loopback host, for local development), with the path exactly
 * `/embedded/in-page/<frame id>` and no query, fragment or user info.
 *
 * @returns the frame address with the nonce in its fragment (a fragment never reaches a server).
 * @throws Error when the frame is not exactly the server's shape or is on another origin.
 */
export function inPageSigningFrame(
  frame: XKOVAInPageSigningFrameView,
  expected: XKOVASigningTargetExpectation,
): XKOVAInPageSigningFrameView & { readonly entryUrl: string } {
  const invalid = () => new Error('The signing step address is invalid.');
  if (!expected || typeof expected !== 'object') throw invalid();
  let signingOrigin: string;
  try {
    signingOrigin = checkedXKOVASigningOrigin(expected.signingOrigin);
  } catch {
    throw invalid();
  }
  const hostOrigin = expected.hostOrigin;
  if (!frame || typeof frame !== 'object') throw invalid();
  if (typeof frame.frameId !== 'string' || !FRAME_ID.test(frame.frameId)) throw invalid();
  if (typeof frame.nonce !== 'string' || !NONCE.test(frame.nonce)) throw invalid();
  let url: URL;
  try {
    url = new URL(frame.frameUrl);
  } catch {
    throw invalid();
  }
  let pageLoopback = false;
  try {
    pageLoopback = hostOrigin !== undefined && LOOPBACK.has(new URL(hostOrigin).hostname);
  } catch {
    pageLoopback = false;
  }
  const secure =
    url.protocol === 'https:' || (url.protocol === 'http:' && LOOPBACK.has(url.hostname) && pageLoopback);
  if (!secure || url.username || url.password || url.search || url.hash) throw invalid();
  if (url.origin !== frame.frameOrigin || url.origin !== signingOrigin) throw invalid();
  if (url.pathname !== `/embedded/in-page/${frame.frameId}`) throw invalid();
  const entry = new URL(url.toString());
  entry.hash = `n=${frame.nonce}`;
  return Object.freeze({
    frameId: frame.frameId,
    nonce: frame.nonce,
    frameUrl: url.toString(),
    frameOrigin: url.origin,
    entryUrl: entry.toString(),
  });
}

/**
 * Validates a signing target (the confirmation answer): the frame rules of
 * `inPageSigningFrame` plus a valid `expiresAt`.
 *
 * @throws Error when the target is not exactly the server's shape or is on another origin.
 */
export function inPageSigningTarget(
  target: XKOVAInPageSigningTargetView,
  expected: XKOVASigningTargetExpectation,
): XKOVAInPageSigningTargetView & { readonly entryUrl: string } {
  const frame = inPageSigningFrame(target, expected);
  if (typeof target.expiresAt !== 'string' || !Number.isFinite(Date.parse(target.expiresAt)))
    throw new Error('The signing step address is invalid.');
  return Object.freeze({ ...frame, expiresAt: target.expiresAt });
}

/** A message from the frame, rebuilt from validated fields only. */
export type XKOVAInPageFrameMessage =
  | { readonly type: 'ready'; readonly keyThumbprint: string }
  | { readonly type: 'step'; readonly step: XKOVAInPageSigningStep }
  | { readonly type: 'complete'; readonly resource: XKOVAInPageResource }
  | {
      readonly type: 'failed';
      readonly reason: 'expired' | 'cancelled' | 'wallet_stalled' | 'error';
    };

/**
 * Accepts a frame message only from the exact frame window, at the exact
 * frame origin, with the nonce. Anything else returns null and is ignored.
 * `xkova.embed.sign_diagnostics` and any other type are ignored too.
 */
export function inPageFrameMessage(
  event: Pick<MessageEvent, 'source' | 'origin' | 'data'>,
  expected: { readonly source: unknown; readonly origin: string; readonly nonce: string },
): XKOVAInPageFrameMessage | null {
  if (expected.source === null || expected.source === undefined || event.source !== expected.source)
    return null;
  if (event.origin !== expected.origin) return null;
  const data: unknown = event.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const record = data as Record<string, unknown>;
  if (record['nonce'] !== expected.nonce || typeof record['type'] !== 'string') return null;
  if (!record['type'].startsWith(PREFIX)) return null;
  switch (record['type'].slice(PREFIX.length)) {
    case 'ready': {
      // The frame's key thumbprint (public). A ready without one is ignored.
      const thumbprint = record['key_thumbprint'];
      if (typeof thumbprint !== 'string' || !THUMBPRINT.test(thumbprint)) return null;
      return { type: 'ready', keyThumbprint: thumbprint };
    }
    case 'step': {
      const step = record['step'];
      if (typeof step !== 'string' || !STEPS.has(step)) return null;
      return { type: 'step', step: step as XKOVAInPageSigningStep };
    }
    case 'complete': {
      const resource = record['resource'];
      if (!resource || typeof resource !== 'object' || Array.isArray(resource)) return null;
      const { type, id } = resource as Record<string, unknown>;
      if (typeof type !== 'string' || !RESOURCE_TYPES.has(type)) return null;
      if (typeof id !== 'string' || !RESOURCE_ID.test(id)) return null;
      return { type: 'complete', resource: { type: type as XKOVAInPageResource['type'], id } };
    }
    case 'failed': {
      const reason = record['reason'];
      // An unknown reason still ends the signing, as a plain error.
      if (typeof reason !== 'string' || !FAILED_REASONS.has(reason))
        return { type: 'failed', reason: 'error' };
      return { type: 'failed', reason: reason as 'expired' | 'cancelled' | 'wallet_stalled' | 'error' };
    }
    default:
      return null;
  }
}

/** The message sent to the frame after it says it is ready. */
export function inPageStartMessage(nonce: string): { type: 'xkova.inpage.start'; nonce: string } {
  return { type: 'xkova.inpage.start', nonce };
}

/** The message sent to the frame to end its step. */
export function inPageCancelMessage(nonce: string): { type: 'xkova.inpage.cancel'; nonce: string } {
  return { type: 'xkova.inpage.cancel', nonce };
}

/** Options for `prepareXKOVAHiddenSigning`. */
export interface XKOVAPrepareSigningOptions {
  /**
   * The XKOVA signing origin your page expects, for example
   * `https://sign.xkova.com`. Required. A frame on any other origin is
   * refused before it is added. Use the same value you allow in `frame-src`.
   */
  readonly signingOrigin: string;
  /** Removes the frame before it is ready; the promise rejects. */
  readonly signal?: AbortSignal;
  /** The window to use. Default: the global window. */
  readonly window?: XKOVASigningHost;
}

/** Options for one `run` of a prepared frame. */
export interface XKOVAPreparedRunOptions {
  /** Called when the frame reports a step. Use it to update your own progress text. */
  readonly onStep?: (step: XKOVAInPageSigningStep) => void;
  /** Ends the signing early. The frame is told to cancel; the outcome is `cancelled`. */
  readonly signal?: AbortSignal;
}

/** A hidden signing frame on the page, ready before the member confirms. */
export interface XKOVAPreparedSigning {
  readonly frameId: string;
  /**
   * The thumbprint of the frame's own key (public, not a secret). Send it to
   * your server, which passes it to XKOVA with the confirmation-options
   * request. The member's confirmation commits to it.
   */
  readonly frameKeyThumbprint: string;
  /**
   * After the confirmation: tells this frame to sign and submit the action,
   * and resolves with how it ended. `target` must be the confirmation answer
   * for this same frame. Never throws; runs once.
   */
  run(target: XKOVAInPageSigningTargetView, options?: XKOVAPreparedRunOptions): Promise<XKOVAInPageOutcome>;
  /** Same as `run`, and also says whether the frame had reached the submit step. */
  runReport(
    target: XKOVAInPageSigningTargetView,
    options?: XKOVAPreparedRunOptions,
  ): Promise<XKOVAHiddenSigningReport>;
  /** Tells the frame to stop and removes it. Call it when the member leaves before confirming. */
  destroy(): void;
}

/** Thrown when the hidden signing frame could not be added or did not become ready. */
export class XKOVAHiddenSigningUnavailableError extends Error {
  constructor(message = 'The signing step could not start.') {
    super(message);
    this.name = 'XKOVAHiddenSigningUnavailableError';
  }
}

/**
 * Adds the start's hidden signing frame to the page, before the member
 * confirms, and resolves once the frame has created its key. Pass the
 * returned `frameKeyThumbprint` to your server for the confirmation-options
 * request, then call `run` with the confirmation answer.
 *
 * @throws XKOVAHiddenSigningUnavailableError (as a rejection) when the frame is
 *   invalid, on another origin, refused, or not ready within
 *   `XKOVA_FRAME_READY_LIMIT_MS`.
 */
export function prepareXKOVAHiddenSigning(
  signingFrame: XKOVAInPageSigningFrameView,
  options: XKOVAPrepareSigningOptions,
): Promise<XKOVAPreparedSigning> {
  const host =
    options?.window ?? (globalThis as unknown as { window?: XKOVASigningHost }).window;
  return new Promise((resolve, reject) => {
    if (!host) {
      reject(new XKOVAHiddenSigningUnavailableError());
      return;
    }
    let checked: ReturnType<typeof inPageSigningFrame>;
    try {
      const hostOrigin = host.location?.origin;
      checked = inPageSigningFrame(signingFrame, {
        signingOrigin: options?.signingOrigin ?? '',
        ...(hostOrigin !== undefined && { hostOrigin }),
      });
    } catch {
      reject(new XKOVAHiddenSigningUnavailableError('The signing step address is invalid.'));
      return;
    }
    if (options.signal?.aborted) {
      reject(new XKOVAHiddenSigningUnavailableError('The signing step was cancelled.'));
      return;
    }

    const document = host.document;
    const frame = document.createElement('iframe');
    frame.setAttribute('data-xkova-signing-frame', '');
    frame.setAttribute('title', 'XKOVA signing');
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('tabindex', '-1');
    frame.setAttribute('referrerpolicy', 'origin');
    frame.style.cssText = XKOVA_HIDDEN_FRAME_STYLE;

    type Phase = 'preparing' | 'ready' | 'running' | 'ended';
    let phase: Phase = 'preparing';
    let thumbprint = '';
    let submitted = false;
    let earlyEnd: XKOVAInPageOutcome | null = null;
    let runResolve: ((report: XKOVAHiddenSigningReport) => void) | null = null;
    let runOptions: XKOVAPreparedRunOptions = {};
    const timers: unknown[] = [];
    const clearTimers = () => {
      for (const timer of timers.splice(0)) host.clearTimeout(timer);
    };
    const post = (message: unknown) => {
      try {
        frame.contentWindow?.postMessage(message, checked.frameOrigin);
      } catch {
        // The frame may never have loaded or may already be gone.
      }
    };
    const remove = (keepFrame: boolean) => {
      host.removeEventListener('message', receive);
      options.signal?.removeEventListener('abort', abortPrepare);
      runOptions.signal?.removeEventListener('abort', abortRun);
      clearTimers();
      if (keepFrame) host.setTimeout(() => frame.remove(), CANCEL_GRACE_MS);
      else frame.remove();
    };
    const end = (outcome: XKOVAInPageOutcome, keepFrame = false) => {
      if (phase === 'ended') return;
      const wasPreparing = phase === 'preparing';
      const wasRunning = phase === 'running';
      phase = 'ended';
      remove(keepFrame);
      if (wasPreparing) reject(new XKOVAHiddenSigningUnavailableError());
      else if (wasRunning) runResolve?.({ outcome, submitted });
      else earlyEnd = outcome;
    };
    const stop = (outcome: XKOVAInPageOutcome) => {
      post(inPageCancelMessage(checked.nonce));
      end(outcome, true);
    };
    const abortPrepare = () => {
      if (phase === 'preparing') stop({ kind: 'cancelled' });
    };
    const abortRun = () => {
      if (phase === 'running') stop({ kind: 'cancelled' });
    };
    const receive = (event: MessageEvent) => {
      const message = inPageFrameMessage(event, {
        source: frame.contentWindow,
        origin: checked.frameOrigin,
        nonce: checked.nonce,
      });
      if (!message || phase === 'ended') return;
      switch (message.type) {
        case 'ready':
          if (phase !== 'preparing') return;
          phase = 'ready';
          thumbprint = message.keyThumbprint;
          clearTimers();
          options.signal?.removeEventListener('abort', abortPrepare);
          resolve(handle);
          return;
        case 'step':
          if (phase !== 'running') return;
          if (message.step === 'submitting') submitted = true;
          runOptions.onStep?.(message.step);
          return;
        case 'complete':
          if (phase !== 'running') return;
          end({ kind: 'complete', resource: message.resource });
          return;
        case 'failed':
          end(
            message.reason === 'expired'
              ? { kind: 'expired' }
              : message.reason === 'cancelled'
                ? { kind: 'cancelled' }
                : { kind: 'failed', reason: message.reason },
          );
          return;
      }
    };

    const handle: XKOVAPreparedSigning = {
      frameId: checked.frameId,
      get frameKeyThumbprint() {
        return thumbprint;
      },
      async run(target, runOpts) {
        return (await handle.runReport(target, runOpts)).outcome;
      },
      runReport(target, runOpts = {}) {
        return new Promise<XKOVAHiddenSigningReport>((resolveRun) => {
          if (phase !== 'ready') {
            resolveRun({ outcome: earlyEnd ?? { kind: 'failed', reason: 'error' }, submitted: false });
            return;
          }
          let same: ReturnType<typeof inPageSigningTarget>;
          try {
            const hostOrigin = host.location?.origin;
            same = inPageSigningTarget(target, {
              signingOrigin: options.signingOrigin,
              ...(hostOrigin !== undefined && { hostOrigin }),
            });
          } catch {
            stop({ kind: 'failed', reason: 'error' });
            resolveRun({ outcome: { kind: 'failed', reason: 'error' }, submitted: false });
            return;
          }
          // The confirmation must name this same frame.
          if (
            same.frameId !== checked.frameId ||
            same.nonce !== checked.nonce ||
            same.frameUrl !== checked.frameUrl ||
            same.frameOrigin !== checked.frameOrigin
          ) {
            stop({ kind: 'failed', reason: 'error' });
            resolveRun({ outcome: { kind: 'failed', reason: 'error' }, submitted: false });
            return;
          }
          if (Date.parse(same.expiresAt) <= Date.now()) {
            stop({ kind: 'expired' });
            resolveRun({ outcome: { kind: 'expired' }, submitted: false });
            return;
          }
          if (runOpts.signal?.aborted) {
            stop({ kind: 'cancelled' });
            resolveRun({ outcome: { kind: 'cancelled' }, submitted: false });
            return;
          }
          phase = 'running';
          runResolve = resolveRun;
          runOptions = runOpts;
          runOpts.signal?.addEventListener('abort', abortRun, { once: true });
          // Tell the frame to stop, so a late signature is never sent after the page gave up.
          timers.push(
            host.setTimeout(
              () => stop({ kind: 'failed', reason: 'wallet_stalled' }),
              XKOVA_WALLET_STEP_LIMIT_MS + XKOVA_SUBMIT_LIMIT_MS,
            ),
          );
          post(inPageStartMessage(checked.nonce));
        });
      },
      destroy() {
        if (phase === 'ended') return;
        stop({ kind: 'cancelled' });
      },
    };

    host.addEventListener('message', receive);
    options.signal?.addEventListener('abort', abortPrepare, { once: true });
    timers.push(host.setTimeout(() => stop({ kind: 'failed', reason: 'error' }), XKOVA_FRAME_READY_LIMIT_MS));
    frame.src = checked.entryUrl;
    document.body.appendChild(frame);
  });
}
