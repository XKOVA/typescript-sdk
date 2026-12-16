/**
 * `@xkova/browser/in-page`: member actions confirmed inside the customer's own
 * page, with no extra window.
 *
 * Two experiences, never mixed:
 * - Developer: `mountXKOVAConfirmation` shows the XKOVA box in your branding
 *   (with a small "Secured by XKOVA" line), and `mountXKOVASignIn` shows the
 *   XKOVA sign-in box when your users sign in with an email code and a passkey.
 * - Bank: you draw the review yourself, then `confirmXKOVAAction` runs the
 *   passkey tap and the hidden signing with no XKOVA screen at all.
 *
 * In both, the member reviews once, clicks once and taps their passkey once.
 * The passkey belongs to your site's own address. Wallet signing runs in a
 * hidden XKOVA frame; no wallet code ever loads on your page.
 *
 * Your page never holds an XKOVA credential. Every function you pass calls
 * your own server, which keeps tokens server-side and talks to XKOVA with the
 * server SDK. The functions receive and return display data and passkey
 * JSON only.
 *
 * Content-Security-Policy for your page: allow the XKOVA signing origin in
 * `frame-src`, and the branding logo origin in `img-src`. Styles need no change.
 */

import {
  checkedXKOVASigningOrigin,
  prepareXKOVAHiddenSigning,
  type XKOVAInPageOutcome,
  type XKOVAInPageSigningTargetView,
  type XKOVAPreparedSigning,
  type XKOVASigningHost,
} from './hidden-signing';
import {
  checkedInPageStart,
  inPageErrorEnd,
  inPageOutcomeForEnd,
  type XKOVAConfirmationFunctions,
  type XKOVAInPageStartView,
} from './in-page-box';
import {
  createXKOVAPasskey,
  getXKOVAPasskey,
  type XKOVAAuthenticationResponseJSON,
  type XKOVAPasskeyHost,
} from './webauthn';

export {
  mountXKOVAConfirmation,
  mountXKOVASignIn,
  inPageErrorEnd,
  inPageOutcomeForEnd,
  XKOVA_IN_PAGE_TEXT,
} from './in-page-box';
export type {
  XKOVABranding,
  XKOVAConfirmationFunctions,
  XKOVAConfirmationOptions,
  XKOVAInPageConfirmationView,
  XKOVAInPageEnd,
  XKOVAInPageStartView,
  XKOVAMountedBox,
  XKOVAReviewDisplay,
  XKOVAReviewDisplayRow,
  XKOVASignInOptions,
} from './in-page-box';
export {
  prepareXKOVAHiddenSigning,
  checkedXKOVASigningOrigin,
  inPageFrameMessage,
  inPageSigningFrame,
  inPageSigningTarget,
  XKOVAHiddenSigningUnavailableError,
  XKOVA_HIDDEN_FRAME_STYLE,
} from './hidden-signing';
export type {
  XKOVAHiddenSigningReport,
  XKOVAInPageSigningFrameView,
  XKOVAPreparedRunOptions,
  XKOVAPreparedSigning,
  XKOVAPrepareSigningOptions,
  XKOVAInPageFrameMessage,
  XKOVAInPageOutcome,
  XKOVAInPageResource,
  XKOVAInPageSigningStep,
  XKOVAInPageSigningTargetView,
  XKOVASigningTargetExpectation,
} from './hidden-signing';
export { createXKOVAInPageTransport } from './in-page-transport';
export type {
  XKOVAInPageCsrfSource,
  XKOVAInPageRequestOptions,
  XKOVAInPageTransport,
  XKOVAInPageTransportOptions,
} from './in-page-transport';
export {
  createXKOVAPasskey,
  getXKOVAPasskey,
  isIpAddressHost,
  XKOVAPasskeyCeremonyError,
  XKOVAPasskeyHostError,
} from './webauthn';
export type {
  XKOVAAuthenticationResponseJSON,
  XKOVACreationOptionsJSON,
  XKOVACredentialDescriptorJSON,
  XKOVAPasskeyEnd,
  XKOVAPasskeyOptions,
  XKOVARegistrationResponseJSON,
  XKOVARequestOptionsJSON,
} from './webauthn';

/** Options for the bank's confirm call. `onOutcome` is optional here: the promise resolves with the outcome too. */
export type XKOVAHeadlessConfirmOptions = Omit<XKOVAConfirmationFunctions, 'onOutcome'> & {
  /**
   * The XKOVA signing origin, for example `https://sign.xkova.com`: the same
   * value you allow in `frame-src`. Required. A signing target on any other
   * origin ends as `failed` with reason `error` and no frame is added.
   */
  readonly signingOrigin: string;
  readonly onOutcome?: (outcome: XKOVAInPageOutcome) => void;
  /** Called with the signing progress, for your own progress text. */
  readonly onStep?: (step: 'signing' | 'submitting') => void;
  /** Ends the signing early (the outcome is `cancelled`). */
  readonly signal?: AbortSignal;
  /** The window to use. Default: the global window. */
  readonly window?: Window;
  /**
   * The hidden signing frame you already prepared for this start with
   * `prepareXKOVAHiddenSigning(start.signingFrame, ...)`, for example while
   * you drew the review, so the passkey prompt opens straight from the click.
   * Without it, this call prepares the frame after the click.
   */
  readonly prepared?: XKOVAPreparedSigning;
};

/**
 * Thrown by `confirmXKOVAAction` when the application uses the bank's own
 * confirmation step: prepare the frame with `prepareXKOVAHiddenSigning`, run
 * that step through your server with the frame's key thumbprint, then call
 * the prepared frame's `run` with the signing target.
 */
export class XKOVAInPageUsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'XKOVAInPageUsageError';
  }
}

/**
 * The bank experience: confirms one member action with no XKOVA screen. You
 * draw the review (from `reviewDisplay`) and your own Confirm button; call
 * this from that button's click.
 *
 * Order: begin, the hidden signing frame (before the tap, so the passkey
 * request can commit to its key), then (first action only) create the
 * passkey, then the passkey request for that frame key and one passkey tap,
 * then the frame signs. Pass a `begin` that returns the start you already
 * fetched to draw the review, a `prepared` frame and a `confirmationOptions`
 * that returns the request you already fetched, so the passkey prompt opens
 * straight from the click.
 *
 * On a member's first action the browser asks twice (create, then approve)
 * with no click between them. Tell the member before they click.
 *
 * Never throws for an ordinary end: resolves with the outcome (and calls
 * `onOutcome` if given). Read the result through your server in every case.
 *
 * @throws XKOVAInPageUsageError when the application uses the bank's own confirmation step.
 * @throws TypeError when `signingOrigin` is not an exact HTTPS origin (checked before any request).
 */
export async function confirmXKOVAAction(
  options: XKOVAHeadlessConfirmOptions,
): Promise<XKOVAInPageOutcome> {
  const signingOrigin = checkedXKOVASigningOrigin(options.signingOrigin);
  const view = (options.window ?? globalThis.window) as Window;
  const passkeyHost = view as unknown as XKOVAPasskeyHost;
  const signingHost = view as unknown as XKOVASigningHost;
  let confirmed = false;
  const end = (outcome: XKOVAInPageOutcome): XKOVAInPageOutcome => {
    if (!confirmed && (outcome.kind === 'cancelled' || (outcome.kind === 'failed' && outcome.reason === 'passkey_not_found')))
      options.cancel().catch(() => undefined);
    try {
      options.onOutcome?.(outcome);
    } catch {
      // The application's handler is its own.
    }
    if (outcome.kind === 'failed' && (outcome.reason === 'signed_out' || outcome.reason === 'passkey_not_found'))
      options.onSignInAgain?.();
    return outcome;
  };

  let start: XKOVAInPageStartView;
  try {
    start = checkedInPageStart(await options.begin());
  } catch (error) {
    return end(inPageOutcomeForEnd(inPageErrorEnd(error)));
  }
  if (start.confirmation.kind === 'institution_step_up')
    throw new XKOVAInPageUsageError(
      'This application uses your own confirmation step. Prepare the frame with prepareXKOVAHiddenSigning, complete the step through your server, then call the prepared frame run.',
    );
  if (!start.reviewDisplay.complete) return end({ kind: 'failed', reason: 'error' });

  let frame: XKOVAPreparedSigning;
  try {
    frame =
      options.prepared ??
      (await prepareXKOVAHiddenSigning(start.signingFrame, {
        signingOrigin,
        window: signingHost,
        ...(options.signal !== undefined && { signal: options.signal }),
      }));
    if (frame.frameId !== start.signingFrame.frameId) throw new Error('The signing step is for another action.');
  } catch (error) {
    options.prepared?.destroy();
    return end(inPageOutcomeForEnd(inPageErrorEnd(error)));
  }

  let credential: XKOVAAuthenticationResponseJSON;
  try {
    if (start.confirmation.passkeyStatus === 'enrolment_required') {
      const created = await createXKOVAPasskey(await options.enrolOptions(), { window: passkeyHost });
      await options.enrolVerify(created);
    }
    credential = await getXKOVAPasskey(await options.confirmationOptions(frame.frameKeyThumbprint), {
      window: passkeyHost,
    });
  } catch (error) {
    frame.destroy();
    return end(inPageOutcomeForEnd(inPageErrorEnd(error)));
  }

  let target: XKOVAInPageSigningTargetView;
  try {
    target = await options.confirm(credential);
  } catch (error) {
    frame.destroy();
    return end(inPageOutcomeForEnd(inPageErrorEnd(error)));
  }
  confirmed = true;
  const report = await frame.runReport(target, {
    ...(options.onStep !== undefined && { onStep: options.onStep }),
    ...(options.signal !== undefined && { signal: options.signal }),
  });
  return end(report.outcome);
}
