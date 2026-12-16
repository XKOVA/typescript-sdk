/**
 * The XKOVA confirmation box and sign-in box, drawn inside the customer's own
 * page in the customer's branding (the developer experience).
 *
 * Rules the screens follow:
 * - One step at a time. Each screen shows only the step the person is on.
 * - One main button. Pressing it starts the step straight away.
 * - Told in advance. Before the browser asks for a passkey, the box says so and
 *   says how many times.
 * - Moves on by itself. When a step finishes, the next one appears.
 * - Every error says what happened and that nothing was sent, with one main
 *   button for the next step.
 *
 * The box never holds an XKOVA credential. It calls functions the application
 * supplies; those call the application's own server, which keeps every token
 * and talks to XKOVA. The box receives only display data and passkey options,
 * and returns only passkey results. Wallet signing runs in a hidden XKOVA frame.
 *
 * Styles live in a shadow root, added with a constructed style sheet where the
 * browser supports it, so a strict Content-Security-Policy needs no change for
 * styles. The box uses only standard browser APIs and has no dependencies.
 */

import {
  checkedXKOVASigningOrigin,
  prepareXKOVAHiddenSigning,
  type XKOVAInPageOutcome,
  type XKOVAInPageSigningFrameView,
  type XKOVAInPageSigningTargetView,
  type XKOVAPreparedSigning,
  type XKOVASigningHost,
} from './hidden-signing';
import {
  createXKOVAPasskey,
  getXKOVAPasskey,
  XKOVAPasskeyCeremonyError,
  XKOVAPasskeyHostError,
  type XKOVAAuthenticationResponseJSON,
  type XKOVACreationOptionsJSON,
  type XKOVAPasskeyHost,
  type XKOVARegistrationResponseJSON,
  type XKOVARequestOptionsJSON,
} from './webauthn';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** The application's branding, from XKOVA's experience read. Shown on every box. */
export interface XKOVABranding {
  readonly displayName: string;
  /** An HTTPS image address. Allow its origin in your `img-src`. */
  readonly logoUrl: string | null;
  /** Main colour, `#RRGGBB`. */
  readonly primaryColor: string;
  /** Soft background colour, `#RRGGBB`, or null to derive one. */
  readonly surfaceColor: string | null;
  /** Shows the small "Secured by XKOVA" line. */
  readonly securedByXKOVA: boolean;
}

/** One row of the review. Rows are never shortened. */
export interface XKOVAReviewDisplayRow {
  readonly label: string;
  readonly value: string;
  readonly detail?: string | null;
  readonly kind: 'address' | 'text' | 'network' | 'origin';
}

/** The review XKOVA computed from the frozen action. The box shows it exactly. */
export interface XKOVAReviewDisplay {
  readonly kind: 'payment' | 'escrow_create' | 'escrow_cancel' | 'approval_attest';
  readonly title: string;
  readonly amount: { readonly value: string; readonly asset: string } | null;
  readonly total: { readonly value: string; readonly asset: string; readonly fee: string } | null;
  readonly rows: readonly XKOVAReviewDisplayRow[];
  /** False when XKOVA could not show every part of the action. The box then refuses to approve. */
  readonly complete: boolean;
}

/** How the action is confirmed. Never a token. */
export type XKOVAInPageConfirmationView =
  /** `ready`: the member has a passkey. `enrolment_required`: create it first. */
  | { readonly kind: 'passkey'; readonly passkeyStatus: 'ready' | 'enrolment_required' }
  /**
   * The bank's own confirmation step. Prepare the signing frame with
   * `prepareXKOVAHiddenSigning`, run the step through your server with the
   * frame's key thumbprint, then call the prepared frame's `run`.
   */
  | { readonly kind: 'institution_step_up' };

/** What your server returns to the page when it begins an in-page action. No tokens. */
export interface XKOVAInPageStartView {
  readonly reviewDisplay: XKOVAReviewDisplay;
  readonly confirmation: XKOVAInPageConfirmationView;
  /** The hidden signing frame, added before the member confirms. No credential. */
  readonly signingFrame: XKOVAInPageSigningFrameView;
  readonly expiresAt: string;
}

/** The functions your page supplies. Each calls your own server. */
export interface XKOVAConfirmationFunctions {
  /** Begins the action and returns the review and confirmation. */
  readonly begin: () => Promise<XKOVAInPageStartView>;
  /** Passkey creation options, for the member's first action (or a new device). */
  readonly enrolOptions: () => Promise<XKOVACreationOptionsJSON>;
  /** Sends the new passkey to your server. */
  readonly enrolVerify: (credential: XKOVARegistrationResponseJSON) => Promise<void>;
  /**
   * Passkey options for this action, bound to the hidden signing frame's key.
   * Send `frameKeyThumbprint` (public, from the frame) to your server, which
   * passes it to XKOVA's confirmation-options request.
   */
  readonly confirmationOptions: (frameKeyThumbprint: string) => Promise<XKOVARequestOptionsJSON>;
  /** Sends the passkey answer to your server and returns the signing target. */
  readonly confirm: (
    credential: XKOVAAuthenticationResponseJSON,
  ) => Promise<XKOVAInPageSigningTargetView>;
  /** Ends the action on your server when the member closes before approving. */
  readonly cancel: () => Promise<void>;
  /** Called once, when the action ends. Read the result through your server. */
  readonly onOutcome: (outcome: XKOVAInPageOutcome) => void;
  /** Called when the member must sign in again (session ended, or a new passkey is needed). */
  readonly onSignInAgain?: () => void;
}

export interface XKOVAConfirmationOptions extends XKOVAConfirmationFunctions {
  readonly branding: XKOVABranding;
  /**
   * The XKOVA signing origin, for example `https://sign.xkova.com`: the same
   * value you allow in `frame-src`. Required. A signing target on any other
   * origin ends as an error and no frame is added.
   */
  readonly signingOrigin: string;
  /**
   * How members of this application sign in, from XKOVA's experience read.
   * Chooses the words on "Passkey Not Found". Default `oidc` (your own sign-in).
   */
  readonly signIn?: 'xkova_hosted' | 'oidc' | 'signed_launch';
  /**
   * Start by creating a new passkey on this device, because the last attempt
   * found no passkey here and the member has signed in again. Your server
   * requests enrolment options with purpose `recovery_session`.
   */
  readonly recoverPasskey?: boolean;
  /** The window to use. Default: the global window. */
  readonly window?: Window;
}

/** The functions the sign-in box uses. Each calls your own server. */
export interface XKOVASignInOptions {
  readonly branding: XKOVABranding;
  /** Asks your server to email a 6-digit code. `resend` asks again on the same sign-in. */
  readonly sendCode: (
    email: string,
    options?: { readonly resend: boolean },
  ) => Promise<{ readonly codeLength?: number } | void>;
  /** Checks the code. Returns the options to create the member's passkey. */
  readonly verifyCode: (code: string) => Promise<{
    readonly isRecovery: boolean;
    readonly publicKey: XKOVACreationOptionsJSON;
  }>;
  /** Sends the new passkey to your server, which signs the member in. */
  readonly setupVerify: (credential: XKOVARegistrationResponseJSON) => Promise<void>;
  /** Passkey options to sign in with an existing passkey. */
  readonly passkeyOptions: () => Promise<XKOVARequestOptionsJSON>;
  /** Sends the passkey answer to your server, which signs the member in. */
  readonly passkeyVerify: (credential: XKOVAAuthenticationResponseJSON) => Promise<void>;
  /** The email from the member's last visit. Shows "Welcome Back". */
  readonly rememberedEmail?: string;
  readonly onSignedIn: () => void;
  /** The window to use. Default: the global window. */
  readonly window?: Window;
}

export interface XKOVAMountedBox {
  /** Removes the box. A signing step in progress is told to stop. */
  destroy(): void;
}

// ---------------------------------------------------------------------------
// Error classification (shared with the headless confirm)
// ---------------------------------------------------------------------------

/** How a failed call or passkey step ends, in the words the box uses. */
export type XKOVAInPageEnd =
  | 'cancelled'
  | 'expired'
  | 'passkey_not_found'
  | 'signed_out'
  | 'host'
  | 'error';

const SIGNED_OUT_CODES = new Set([
  'member_auth_session_revoked',
  'member_auth_refresh_replay_detected',
  'member_auth_account_holder_inactive',
  'member_auth_token_invalid',
  'member_auth_token_expired',
  'member_session_unavailable',
]);
const EXPIRED_CODES = new Set([
  'member_passkey_ceremony_expired',
  'member_sign_in_code_expired',
  'human_authorization_invalid',
  'payment_expired',
]);
const NOT_FOUND_CODES = new Set(['member_passkey_not_recognized', 'member_passkey_required']);

function codeOf(error: unknown): string | null {
  if (!error || typeof error !== 'object') return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === 'string' ? code : null;
}

function statusOf(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const status = (error as { status?: unknown }).status;
  return typeof status === 'number' ? status : null;
}

/**
 * Classifies an error thrown by a passkey step or by one of your functions.
 * Your functions may throw `MemberBffError` (or any error with the XKOVA
 * `code` and the HTTP `status`): the box reads those two fields only.
 */
export function inPageErrorEnd(error: unknown): XKOVAInPageEnd {
  if (error instanceof XKOVAPasskeyHostError) return 'host';
  if (error instanceof XKOVAPasskeyCeremonyError) {
    if (error.outcome.kind === 'cancelled') return 'cancelled';
    return error.outcome.reason === 'passkey_not_found' ? 'passkey_not_found' : 'error';
  }
  const code = codeOf(error);
  if (code !== null) {
    if (SIGNED_OUT_CODES.has(code)) return 'signed_out';
    if (EXPIRED_CODES.has(code)) return 'expired';
    if (NOT_FOUND_CODES.has(code)) return 'passkey_not_found';
  }
  const status = statusOf(error);
  if (status === 401) return 'signed_out';
  if (status === 410) return 'expired';
  return 'error';
}

/** Maps an end to the outcome the application receives. */
export function inPageOutcomeForEnd(end: XKOVAInPageEnd): XKOVAInPageOutcome {
  switch (end) {
    case 'cancelled':
      return { kind: 'cancelled' };
    case 'expired':
      return { kind: 'expired' };
    case 'passkey_not_found':
      return { kind: 'failed', reason: 'passkey_not_found' };
    case 'signed_out':
      return { kind: 'failed', reason: 'signed_out' };
    default:
      return { kind: 'failed', reason: 'error' };
  }
}

const HEX = /^#[0-9a-fA-F]{6}$/;

/** Validates branding. Unknown colours fall back to a neutral blue. */
export function checkedBranding(branding: XKOVABranding): XKOVABranding {
  if (!branding || typeof branding.displayName !== 'string' || branding.displayName.trim() === '')
    throw new Error('Branding needs a display name.');
  let logoUrl: string | null = null;
  if (typeof branding.logoUrl === 'string') {
    try {
      const url = new URL(branding.logoUrl);
      if (url.protocol === 'https:' && !url.username && !url.password) logoUrl = url.toString();
    } catch {
      logoUrl = null;
    }
  }
  return Object.freeze({
    displayName: branding.displayName.trim().slice(0, 80),
    logoUrl,
    primaryColor: HEX.test(branding.primaryColor) ? branding.primaryColor : '#2563EB',
    surfaceColor:
      typeof branding.surfaceColor === 'string' && HEX.test(branding.surfaceColor)
        ? branding.surfaceColor
        : null,
    securedByXKOVA: branding.securedByXKOVA !== false,
  });
}

/** Black or white, whichever reads better on the colour. */
function textOn(hex: string): string {
  const channel = (offset: number) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  return luminance > 0.4 ? '#111111' : '#FFFFFF';
}

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

type Noun = { readonly noun: string; readonly sending: string; readonly done: string };

function nounFor(kind: XKOVAReviewDisplay['kind']): Noun {
  switch (kind) {
    case 'escrow_cancel':
      return { noun: 'payment', sending: 'Cancelling Your Payment', done: 'Payment Cancelled' };
    case 'approval_attest':
      return { noun: 'approval', sending: 'Sending Your Approval', done: 'Approval Sent' };
    default:
      return { noun: 'payment', sending: 'Sending Your Payment', done: 'Payment Sent' };
  }
}

/** The fixed words of every screen, in one place for review. */
export const XKOVA_IN_PAGE_TEXT = Object.freeze({
  securedBy: 'Secured by XKOVA',
  loading: 'Getting this ready.',
  saving: 'Saving your passkey.',
  checking: 'Checking.',
  enrolHeading: 'Create a Passkey to Approve Payments',
  enrolWhy:
    'Your passkey approves every payment from your wallet, with your fingerprint, face or screen lock.',
  recoverHeading: 'Create a Passkey on This Device',
  recoverWhy:
    'Your passkey is not on this device. A new one approves payments from here. Your wallet and money stay the same.',
  nextCaption: 'What Happens Next',
  enrolNext1:
    'Your browser asks you to create a passkey. Touch the sensor or use your screen lock.',
  enrolNext2: (noun: string) => `Then you see this ${noun} and approve it with the same passkey.`,
  enrolUses: (noun: string) =>
    `You will use your passkey twice: once to create it, once to approve this ${noun}.`,
  createPasskey: 'Create Passkey',
  cancel: 'Cancel',
  close: 'Close',
  created: 'Passkey Created',
  createdNext: (noun: string) => `Now check your ${noun}.`,
  totalLine: (total: { value: string; asset: string; fee: string }) =>
    `Total ${total.value} ${total.asset}, including a ${total.fee} fee`,
  toldOnce: 'Your browser will ask for your passkey once. No window opens.',
  approve: 'Approve',
  sendingWait: 'Nothing to do. This takes a few seconds.',
  closesItself: 'This box closes by itself.',
  cancelledHeading: 'Cancelled',
  cancelledBody: 'You stopped before it finished. Nothing was sent.',
  tryAgain: 'Try Again',
  expiredHeading: 'Request Expired',
  expiredBody: (noun: string) => `This ${noun} waited too long and expired. Nothing was sent.`,
  startAgain: 'Start Again',
  notFoundHeading: 'Passkey Not Found',
  notFoundOwnSignIn:
    'This device does not have your passkey. Nothing was sent. Sign in again, then create a new passkey here.',
  notFoundHosted:
    'This device does not have your passkey. Nothing was sent. We will email you a code so you can create a new one.',
  signInAgainButton: 'Sign In Again',
  emailMeCode: 'Email Me a Code',
  signedOutHeading: 'Sign In Again',
  signedOutBody: 'Your session ended. Nothing was sent.',
  signIn: 'Sign In',
  errorHeading: 'We Could Not Finish',
  errorBody: 'Nothing was sent.',
  hostBody:
    'Passkeys need a host name, not an IP address. Use localhost instead of 127.0.0.1. Nothing was sent.',
  incompleteBody: 'This request cannot be shown in full, so it cannot be approved here. Nothing was sent.',
  unknownHeading: 'Still Checking',
  unknownBody: (noun: string) =>
    `We could not confirm this ${noun} yet. Check your activity before you try again.`,
  // Sign-in box
  signInHeading: 'Sign In',
  signInWhy: 'Enter your email. We will send you a 6-digit code.',
  emailLabel: 'Email',
  continue: 'Continue',
  codeHeading: 'Enter Your Code',
  codeWhy: (email: string) => `We sent a 6-digit code to ${email}.`,
  codeLabel: 'Code',
  recoverNext1: 'Enter the code from the email.',
  recoverNext2: 'Create a new passkey on this device.',
  recoverUses: 'Your wallet and money stay the same.',
  verify: 'Verify',
  passkeyHeading: 'Create a Passkey',
  newPasskeyHeading: 'Create a New Passkey',
  passkeyWhy: 'One passkey signs you in next time and approves your payments.',
  oldPasskeyMissing: 'Your old passkey is not on this device. ',
  passkeyNext2New: 'You are signed in and your wallet is ready.',
  passkeyNext2Recover: 'You are signed in on this device.',
  usesOnce: 'You will use your passkey once.',
  welcomeHeading: 'Welcome Back',
  welcomeWhy: 'Use your passkey if this device has it. If not, we will email you a code.',
  usePasskey: 'Use Passkey',
  codeInvalid: (left: number | null) =>
    left === null
      ? 'That code is not right. Try again.'
      : `That code is not right. You have ${left} ${left === 1 ? 'try' : 'tries'} left.`,
  codeExpired: 'This code expired. We can send a new one.',
  sendNewCode: 'Send a New Code',
  rateLimited: (until: string | null) =>
    until === null ? 'Too many tries. Wait a few minutes, then try again.' : `Too many tries. Try again at ${until}.`,
  emailInvalid: 'Enter a full email address.',
});

// ---------------------------------------------------------------------------
// Drawing
// ---------------------------------------------------------------------------

const STYLE = `
:host{all:initial;display:block}
*{box-sizing:border-box}
.box{font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:var(--xk-text);background:var(--xk-card);border:1px solid var(--xk-line);border-radius:16px;padding:14px 18px;display:flex;flex-direction:column;gap:10px;width:100%;max-width:410px;outline:none}
.head{display:flex;align-items:center;gap:8px;font-weight:700;padding-bottom:10px;border-bottom:1px solid var(--xk-line)}
.mark{width:24px;height:24px;border-radius:7px;background:var(--xk-primary);color:var(--xk-on);display:inline-grid;place-items:center;font-weight:800;font-size:12px;flex:none;overflow:hidden}
.mark img{width:24px;height:24px;object-fit:cover;display:block}
.step{margin-left:auto;font-size:12px;color:var(--xk-muted);font-weight:600;text-align:right}
h3{margin:0;font-size:19px;line-height:1.25}
p{margin:0}
.why{color:var(--xk-muted);font-size:14px}
.next{border:1px solid var(--xk-line);border-radius:10px;padding:10px 12px;background:var(--xk-bg);display:flex;flex-direction:column;gap:6px;font-size:13px}
.cap{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--xk-muted);font-weight:700}
.next ol{margin:0;padding-left:18px}
.main{width:100%;border:0;border-radius:12px;background:var(--xk-primary);color:var(--xk-on);font:inherit;font-weight:650;min-height:46px;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer}
.main.alt{background:transparent;color:inherit;border:1px solid currentColor}
.main[disabled]{opacity:.6;cursor:default}
.quiet{width:100%;border:0;background:transparent;color:var(--xk-muted);font:inherit;font-weight:600;min-height:34px;cursor:pointer}
.main:focus-visible,.quiet:focus-visible,input:focus-visible{outline:2px solid var(--xk-primary);outline-offset:2px}
.told{display:flex;gap:8px;align-items:center;font-size:13px;color:var(--xk-muted)}
.told svg{flex:none;color:var(--xk-ptext)}
.amt{border-radius:12px;background:var(--xk-soft);padding:12px 14px}
.big{font-size:28px;font-weight:700;letter-spacing:-.02em;line-height:1.15}
.big span{font-size:16px;font-weight:500;color:var(--xk-muted)}
.sub{font-size:13px;color:var(--xk-muted)}
dl{display:grid;gap:8px;margin:0;font-size:13px}
dl>div{display:flex;justify-content:space-between;gap:12px}
dt{color:var(--xk-muted)}
dd{margin:0;text-align:right;font-weight:600;min-width:0}
dd small{display:block;font-weight:400;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:var(--xk-muted);overflow-wrap:anywhere}
label{font-size:13px;font-weight:650}
input{width:100%;border:1px solid var(--xk-line);border-radius:10px;padding:10px 12px;font:inherit;font-size:15px;color:inherit;background:var(--xk-card)}
input.code{letter-spacing:.4em;font-weight:700;font-size:18px;text-align:center}
.field{display:flex;flex-direction:column;gap:4px}
.inline-error{color:var(--xk-err);font-size:13px}
.center{text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px;padding:8px 0;min-height:150px;justify-content:center}
.center p{color:var(--xk-muted);font-size:14px;max-width:300px}
.ic{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;background:var(--xk-soft);color:var(--xk-ptext)}
.ic.ok{background:var(--xk-ok-soft);color:var(--xk-ok)}
.ic.err{background:var(--xk-err-soft);color:var(--xk-err)}
.ic.warn{background:var(--xk-amber-soft);color:var(--xk-amber)}
.sending{display:flex;align-items:center;gap:10px;font-weight:650;font-size:16px}
.spin{width:20px;height:20px;border-radius:50%;border:2.5px solid var(--xk-line);border-top-color:var(--xk-primary);animation:xk-spin .8s linear infinite;flex:none}
.foot{display:flex;align-items:center;justify-content:center;gap:6px;padding-top:10px;border-top:1px solid var(--xk-line);font-size:11px;color:var(--xk-muted);font-weight:600}
@keyframes xk-spin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.spin{animation:none}}
`;

const SVG_NS = 'http://www.w3.org/2000/svg';
type IconName = 'shield' | 'check' | 'key' | 'fingerprint' | 'clock' | 'x' | 'user';
const ICON_PATHS: Record<IconName, readonly string[]> = {
  shield: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  key: ['M11 12l9-9M17 6l3 3M15 8l2 2', 'M8 11a4 4 0 1 0 0 8a4 4 0 1 0 0-8z'],
  fingerprint: [
    'M6.5 6.3A8 8 0 0 1 20 12v1',
    'M4 9.5A8 8 0 0 0 4 12v2',
    'M8 18.5c.6-1.6 1-3.4 1-5.5a3 3 0 0 1 6 0c0 1 0 2-.2 3',
    'M12 13c0 3-.7 5.6-2 7.5',
    'M15.5 18.5c-.3 1-.7 1.9-1.2 2.7',
    'M18.6 16.5c.2-.8.4-1.7.4-3.5a7 7 0 0 0-3-5.8',
    'M6 13a6 6 0 0 1 3-5.2',
  ],
  clock: ['M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z', 'M12 7v5l3 2'],
  x: ['M6 6l12 12M18 6L6 18'],
  user: ['M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8z', 'M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6'],
};

interface Drawing {
  readonly document: Document;
  readonly root: HTMLElement;
  readonly host: HTMLElement;
}

function icon(document: Document, name: IconName, size: number): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of ICON_PATHS[name]) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  }
  return svg;
}

type Child = Node | string | null | undefined | false;

function el(
  document: Document,
  tag: string,
  attributes: Record<string, string> = {},
  children: readonly Child[] = [],
): HTMLElement {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    element.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return element;
}

/** Creates the shadow-rooted box inside `container`. */
function createDrawing(container: HTMLElement, branding: XKOVABranding, title: string): Drawing {
  const document = container.ownerDocument;
  const host = document.createElement('div');
  host.setAttribute('data-xkova-box', '');
  const shadow: ShadowRoot | HTMLElement =
    typeof host.attachShadow === 'function' ? host.attachShadow({ mode: 'open' }) : host;
  const view = document.defaultView as (Window & { CSSStyleSheet?: typeof CSSStyleSheet }) | null;
  let styled = false;
  if (shadow !== host && view?.CSSStyleSheet && 'adoptedStyleSheets' in shadow) {
    try {
      const sheet = new view.CSSStyleSheet();
      sheet.replaceSync(STYLE);
      (shadow as ShadowRoot).adoptedStyleSheets = [sheet];
      styled = true;
    } catch {
      styled = false;
    }
  }
  if (!styled) shadow.appendChild(el(document, 'style', {}, [STYLE]));
  const primary = branding.primaryColor;
  const variables: Record<string, string> = {
    '--xk-primary': primary,
    '--xk-on': textOn(primary),
    '--xk-soft': branding.surfaceColor ?? `color-mix(in srgb, ${primary} 10%, #ffffff)`,
    '--xk-ptext': primary,
    '--xk-text': '#16152b',
    '--xk-muted': '#62607a',
    '--xk-line': '#e3e2ee',
    '--xk-card': '#ffffff',
    '--xk-bg': '#f7f7fb',
    '--xk-ok': '#15803d',
    '--xk-ok-soft': '#e8f5ec',
    '--xk-err': '#b42318',
    '--xk-err-soft': '#fdecea',
    '--xk-amber': '#8a5a10',
    '--xk-amber-soft': '#fdf3df',
  };
  const dark = view?.matchMedia?.('(prefers-color-scheme: dark)').matches === true;
  if (dark)
    Object.assign(variables, {
      '--xk-soft': `color-mix(in srgb, ${primary} 22%, #1c1b33)`,
      '--xk-ptext': `color-mix(in srgb, ${primary} 55%, #ffffff)`,
      '--xk-text': '#ecebfa',
      '--xk-muted': '#a6a4c4',
      '--xk-line': '#2f2d4d',
      '--xk-card': '#1c1b33',
      '--xk-bg': '#121124',
      '--xk-ok': '#4ade80',
      '--xk-ok-soft': '#14301f',
      '--xk-err': '#ff8a80',
      '--xk-err-soft': '#3b1715',
      '--xk-amber': '#f3c472',
      '--xk-amber-soft': '#3a2c10',
    });
  for (const [name, value] of Object.entries(variables)) host.style.setProperty(name, value);
  const root = el(document, 'section', { class: 'box', 'aria-label': title, tabindex: '-1' });
  shadow.appendChild(root);
  container.appendChild(host);
  return { document, root, host };
}

function header(drawing: Drawing, branding: XKOVABranding, step: string | null): HTMLElement {
  const { document } = drawing;
  const mark = el(document, 'span', { class: 'mark', 'aria-hidden': 'true' });
  if (branding.logoUrl) {
    const img = el(document, 'img', { src: branding.logoUrl, alt: '', width: '24', height: '24' });
    img.setAttribute('referrerpolicy', 'no-referrer');
    mark.appendChild(img);
  } else mark.textContent = branding.displayName.charAt(0).toUpperCase();
  return el(document, 'div', { class: 'head' }, [
    mark,
    el(document, 'span', {}, [branding.displayName]),
    step ? el(document, 'span', { class: 'step', 'data-xkova-step': '' }, [step]) : null,
  ]);
}

function footer(drawing: Drawing, branding: XKOVABranding): HTMLElement | null {
  if (!branding.securedByXKOVA) return null;
  return el(drawing.document, 'div', { class: 'foot' }, [
    icon(drawing.document, 'shield', 12),
    XKOVA_IN_PAGE_TEXT.securedBy,
  ]);
}

interface ScreenButton {
  readonly label: string;
  readonly role: 'main' | 'alt' | 'quiet';
  readonly icon?: IconName;
  readonly action: string;
}

interface Screen {
  readonly name: string;
  readonly step: string | null;
  readonly body: readonly Child[];
  readonly buttons: readonly ScreenButton[];
  /** The element to focus; default the first main button. */
  readonly focus?: HTMLElement;
  /** What Escape does: the action of one of the buttons, or nothing. */
  readonly escape?: string;
}

function headingWithWhy(document: Document, heading: string, why: string | null): Child[] {
  return [el(document, 'h3', {}, [heading]), why ? el(document, 'p', { class: 'why' }, [why]) : null];
}

function nextBox(document: Document, items: readonly string[], uses: string | null): HTMLElement {
  return el(document, 'div', { class: 'next' }, [
    el(document, 'span', { class: 'cap' }, [XKOVA_IN_PAGE_TEXT.nextCaption]),
    el(
      document,
      'ol',
      {},
      items.map((item) => el(document, 'li', {}, [item])),
    ),
    uses ? el(document, 'b', {}, [uses]) : null,
  ]);
}

function centered(
  document: Document,
  iconName: IconName | 'spinner',
  tone: '' | 'ok' | 'err' | 'warn',
  heading: string,
  text: string | null,
  status: boolean,
): HTMLElement {
  if (iconName === 'spinner')
    return el(document, 'div', { class: 'center', role: 'status', 'aria-live': 'polite' }, [
      el(document, 'div', { class: 'sending' }, [
        el(document, 'span', { class: 'spin', 'aria-hidden': 'true' }),
        heading,
      ]),
      text ? el(document, 'p', {}, [text]) : null,
    ]);
  return el(
    document,
    'div',
    { class: 'center', ...(status && { role: 'status', 'aria-live': 'polite' }) },
    [
      el(document, 'span', { class: `ic ${tone}`.trim() }, [icon(document, iconName, 26)]),
      el(document, 'h3', {}, [heading]),
      text ? el(document, 'p', {}, [text]) : null,
    ],
  );
}

/** Draws one screen and wires its buttons. Returns the main button, if any. */
function draw(
  drawing: Drawing,
  branding: XKOVABranding,
  screen: Screen,
  onAction: (action: string) => void,
): void {
  const { document, root } = drawing;
  root.replaceChildren();
  root.setAttribute('data-xkova-screen', screen.name);
  root.appendChild(header(drawing, branding, screen.step));
  for (const child of screen.body) {
    if (child === null || child === undefined || child === false) continue;
    root.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  let first: HTMLElement | null = null;
  for (const button of screen.buttons) {
    const element = el(document, 'button', {
      type: 'button',
      class: button.role === 'quiet' ? 'quiet' : button.role === 'alt' ? 'main alt' : 'main',
      'data-xkova-action': button.action,
      ...(button.role === 'main' && { 'data-xkova-main': '' }),
    });
    if (button.icon) element.appendChild(icon(document, button.icon, 18));
    element.appendChild(document.createTextNode(button.label));
    element.addEventListener('click', () => onAction(button.action));
    root.appendChild(element);
    if (!first && button.role !== 'quiet') first = element;
  }
  const foot = footer(drawing, branding);
  if (foot) root.appendChild(foot);
  const target = screen.focus ?? first ?? root;
  try {
    target.focus({ preventScroll: true });
  } catch {
    target.focus();
  }
}

function setBusy(drawing: Drawing, busy: boolean) {
  for (const button of Array.from(drawing.root.querySelectorAll('button')))
    if (busy) button.setAttribute('disabled', '');
    else button.removeAttribute('disabled');
}

function reviewBody(document: Document, review: XKOVAReviewDisplay): Child[] {
  const parts: Child[] = [el(document, 'h3', {}, [review.title])];
  if (review.amount)
    parts.push(
      el(document, 'div', { class: 'amt' }, [
        el(document, 'div', { class: 'big' }, [
          `${review.amount.value} `,
          el(document, 'span', {}, [review.amount.asset]),
        ]),
        review.total
          ? el(document, 'div', { class: 'sub' }, [XKOVA_IN_PAGE_TEXT.totalLine(review.total)])
          : null,
      ]),
    );
  if (review.rows.length > 0)
    parts.push(
      el(
        document,
        'dl',
        {},
        review.rows.map((row) =>
          el(document, 'div', {}, [
            el(document, 'dt', {}, [row.label]),
            el(document, 'dd', {}, [
              row.value,
              row.detail ? el(document, 'small', {}, [row.detail]) : null,
            ]),
          ]),
        ),
      ),
    );
  parts.push(
    el(document, 'p', { class: 'told' }, [
      icon(document, 'fingerprint', 18),
      XKOVA_IN_PAGE_TEXT.toldOnce,
    ]),
  );
  return parts;
}

/** Validates the start view your server returned. Throws on anything else. */
export function checkedInPageStart(start: XKOVAInPageStartView): XKOVAInPageStartView {
  const review = start?.reviewDisplay;
  const kinds = ['payment', 'escrow_create', 'escrow_cancel', 'approval_attest'];
  if (
    !review ||
    !kinds.includes(review.kind) ||
    typeof review.title !== 'string' ||
    !Array.isArray(review.rows) ||
    typeof review.complete !== 'boolean' ||
    !start.confirmation ||
    !start.signingFrame ||
    typeof start.signingFrame !== 'object' ||
    typeof start.expiresAt !== 'string'
  )
    throw new Error('The review is invalid.');
  for (const row of review.rows)
    if (!row || typeof row.label !== 'string' || typeof row.value !== 'string')
      throw new Error('The review is invalid.');
  return start;
}

function doneText(review: XKOVAReviewDisplay): string {
  const to = review.rows.find((row) => row.label === 'To');
  if (review.amount && to)
    return `${review.amount.value} ${review.amount.asset} to ${to.value}. ${XKOVA_IN_PAGE_TEXT.closesItself}`;
  return XKOVA_IN_PAGE_TEXT.closesItself;
}

const DONE_DISPLAY_MS = 1_600;
const CREATED_DISPLAY_MS = 1_300;

// ---------------------------------------------------------------------------
// Confirmation box
// ---------------------------------------------------------------------------

/**
 * Shows the XKOVA confirmation box in `container`, in the application's
 * branding, and runs one member action: create a passkey if this is the
 * member's first action (Step 1 of 2), show the review once, one passkey tap,
 * then the hidden signing frame. No window opens.
 *
 * `onOutcome` is called once. The box removes itself after the outcome
 * (after "Payment Sent" has shown for a moment). Read the result through your
 * server before you show the member that the action is done.
 */
export function mountXKOVAConfirmation(
  container: HTMLElement,
  options: XKOVAConfirmationOptions,
): XKOVAMountedBox {
  const branding = checkedBranding(options.branding);
  const signingOrigin = checkedXKOVASigningOrigin(options.signingOrigin);
  const drawing = createDrawing(container, branding, branding.displayName);
  const view = (options.window ?? drawing.document.defaultView ?? globalThis.window) as Window;
  const passkeyHost = view as unknown as XKOVAPasskeyHost;
  const signingHost = view as unknown as XKOVASigningHost;
  const hosted = options.signIn === 'xkova_hosted';
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const signingAbort = new AbortController();
  let alive = true;
  let finished = false;
  let confirmed = false;
  let start: XKOVAInPageStartView | null = null;
  let enrolled = false;
  let requestOptions: XKOVARequestOptionsJSON | null = null;
  let prepared: XKOVAPreparedSigning | null = null;
  let creationOptions: XKOVACreationOptionsJSON | null = null;
  let creationPromise: Promise<XKOVACreationOptionsJSON> | null = null;
  let retryStep: 'enrol' | 'review' = 'review';
  let screen: Screen | null = null;
  let actionHandler: (action: string) => void = () => undefined;

  const later = (handler: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (alive) handler();
    }, ms);
    timers.add(timer);
  };

  const show = (next: Screen, handler: (action: string) => void) => {
    if (!alive) return;
    screen = next;
    actionHandler = handler;
    draw(drawing, branding, next, (action) => actionHandler(action));
  };

  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !screen?.escape) return;
    event.preventDefault();
    event.stopPropagation();
    actionHandler(screen.escape);
  };
  drawing.root.addEventListener('keydown', onKey);

  const teardown = () => {
    alive = false;
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    signingAbort.abort();
    prepared?.destroy();
    prepared = null;
    drawing.root.removeEventListener('keydown', onKey);
    drawing.host.remove();
  };

  const finish = (outcome: XKOVAInPageOutcome) => {
    if (finished) return;
    finished = true;
    teardown();
    try {
      options.onOutcome(outcome);
    } catch {
      // The application's handler is its own.
    }
  };

  const cancelOnServer = () => {
    if (confirmed) return;
    options.cancel().catch(() => undefined);
  };

  const noun = () => nounFor(start?.reviewDisplay.kind ?? 'payment');
  const stepLabel = (n: 1 | 2) =>
    enrolled || retryStep === 'enrol'
      ? `${start?.reviewDisplay.title ?? 'Confirm'}: Step ${n} of 2`
      : null;

  const showLoading = (text: string) =>
    show(
      {
        name: 'loading',
        step: null,
        body: [centered(drawing.document, 'spinner', '', text, null, true)],
        buttons: [],
      },
      () => undefined,
    );

  const showError = (end: XKOVAInPageEnd, submitted = false) => {
    if (!alive) return;
    // The hidden signing frame never outlives a refusal: only Cancelled's Try
    // Again reuses it (its passkey request is bound to the frame's key). Every
    // other error screen tells the frame to stop and removes it now, rather
    // than when the member closes the screen; a retry from the generic error
    // starts over with a new frame (run). A frame that already ran has ended
    // itself, and destroying it again does nothing.
    if (end !== 'cancelled' || submitted) {
      prepared?.destroy();
      prepared = null;
    }
    const d = drawing.document;
    const words = noun();
    if (submitted) {
      show(
        {
          name: 'error-unknown',
          step: null,
          body: [
            centered(d, 'clock', 'warn', XKOVA_IN_PAGE_TEXT.unknownHeading, XKOVA_IN_PAGE_TEXT.unknownBody(words.noun), false),
          ],
          buttons: [{ label: XKOVA_IN_PAGE_TEXT.close, role: 'main', action: 'close' }],
          escape: 'close',
        },
        () => finish({ kind: 'failed', reason: 'wallet_stalled' }),
      );
      return;
    }
    switch (end) {
      case 'cancelled':
        show(
          {
            name: 'error-cancelled',
            step: null,
            body: [centered(d, 'x', '', XKOVA_IN_PAGE_TEXT.cancelledHeading, XKOVA_IN_PAGE_TEXT.cancelledBody, false)],
            buttons: [
              { label: XKOVA_IN_PAGE_TEXT.tryAgain, role: 'main', action: 'retry' },
              { label: XKOVA_IN_PAGE_TEXT.close, role: 'quiet', action: 'close' },
            ],
            escape: 'close',
          },
          (action) => {
            if (action === 'retry') {
              if (retryStep === 'enrol') showEnrol(options.recoverPasskey === true);
              else if (requestOptions) showReview();
              else void run();
            } else {
              cancelOnServer();
              finish({ kind: 'cancelled' });
            }
          },
        );
        return;
      case 'expired':
        show(
          {
            name: 'error-expired',
            step: null,
            body: [centered(d, 'clock', 'warn', XKOVA_IN_PAGE_TEXT.expiredHeading, XKOVA_IN_PAGE_TEXT.expiredBody(words.noun), false)],
            buttons: [
              { label: XKOVA_IN_PAGE_TEXT.startAgain, role: 'main', action: 'again' },
              { label: XKOVA_IN_PAGE_TEXT.close, role: 'quiet', action: 'close' },
            ],
            escape: 'close',
          },
          () => finish({ kind: 'expired' }),
        );
        return;
      case 'passkey_not_found':
        show(
          {
            name: 'error-passkey-not-found',
            step: null,
            body: [
              centered(
                d,
                'key',
                'err',
                XKOVA_IN_PAGE_TEXT.notFoundHeading,
                hosted ? XKOVA_IN_PAGE_TEXT.notFoundHosted : XKOVA_IN_PAGE_TEXT.notFoundOwnSignIn,
                false,
              ),
            ],
            buttons: [
              {
                label: hosted ? XKOVA_IN_PAGE_TEXT.emailMeCode : XKOVA_IN_PAGE_TEXT.signInAgainButton,
                role: 'main',
                action: 'sign-in',
              },
              { label: XKOVA_IN_PAGE_TEXT.close, role: 'quiet', action: 'close' },
            ],
            escape: 'close',
          },
          (action) => {
            cancelOnServer();
            finish({ kind: 'failed', reason: 'passkey_not_found' });
            if (action === 'sign-in') options.onSignInAgain?.();
          },
        );
        return;
      case 'signed_out':
        show(
          {
            name: 'error-signed-out',
            step: null,
            body: [centered(d, 'user', '', XKOVA_IN_PAGE_TEXT.signedOutHeading, XKOVA_IN_PAGE_TEXT.signedOutBody, false)],
            buttons: [
              { label: XKOVA_IN_PAGE_TEXT.signIn, role: 'main', action: 'sign-in' },
              { label: XKOVA_IN_PAGE_TEXT.close, role: 'quiet', action: 'close' },
            ],
            escape: 'close',
          },
          (action) => {
            finish({ kind: 'failed', reason: 'signed_out' });
            if (action === 'sign-in') options.onSignInAgain?.();
          },
        );
        return;
      default:
        show(
          {
            name: end === 'host' ? 'error-host' : 'error',
            step: null,
            body: [
              centered(
                d,
                'x',
                'err',
                XKOVA_IN_PAGE_TEXT.errorHeading,
                end === 'host' ? XKOVA_IN_PAGE_TEXT.hostBody : XKOVA_IN_PAGE_TEXT.errorBody,
                false,
              ),
            ],
            buttons: [
              { label: XKOVA_IN_PAGE_TEXT.tryAgain, role: 'main', action: 'retry' },
              { label: XKOVA_IN_PAGE_TEXT.close, role: 'quiet', action: 'close' },
            ],
            escape: 'close',
          },
          (action) => {
            if (action === 'retry') {
              // A fresh start: a new review and a new tap.
              confirmed = false;
              requestOptions = null;
              void run();
            } else {
              cancelOnServer();
              finish({ kind: 'failed', reason: 'error' });
            }
          },
        );
    }
  };

  const fail = (error: unknown) => {
    if (!alive) return;
    showError(inPageErrorEnd(error));
  };

  const prefetchCreation = () => {
    creationOptions = null;
    creationPromise = options.enrolOptions();
    creationPromise.then(
      (value) => {
        creationOptions = value;
      },
      () => undefined,
    );
  };

  function showEnrol(recover: boolean) {
    retryStep = 'enrol';
    if (!creationPromise) prefetchCreation();
    const d = drawing.document;
    const words = noun();
    show(
      {
        name: recover ? 'enrol-recover' : 'enrol',
        step: stepLabel(1),
        body: [
          ...headingWithWhy(
            d,
            recover ? XKOVA_IN_PAGE_TEXT.recoverHeading : XKOVA_IN_PAGE_TEXT.enrolHeading,
            recover ? XKOVA_IN_PAGE_TEXT.recoverWhy : XKOVA_IN_PAGE_TEXT.enrolWhy,
          ),
          nextBox(
            d,
            [XKOVA_IN_PAGE_TEXT.enrolNext1, XKOVA_IN_PAGE_TEXT.enrolNext2(words.noun)],
            XKOVA_IN_PAGE_TEXT.enrolUses(words.noun),
          ),
        ],
        buttons: [
          { label: XKOVA_IN_PAGE_TEXT.createPasskey, role: 'main', action: 'create' },
          { label: XKOVA_IN_PAGE_TEXT.cancel, role: 'quiet', action: 'cancel' },
        ],
        escape: 'cancel',
      },
      (action) => {
        if (action === 'cancel') {
          showError('cancelled');
          return;
        }
        void createPasskey();
      },
    );
  }

  async function createPasskey() {
    setBusy(drawing, true);
    try {
      // When the options are already here, the browser prompt opens straight
      // from the click, which some browsers require.
      const publicKey = creationOptions ?? (await creationPromise!);
      const credential = await createXKOVAPasskey(publicKey, { window: passkeyHost });
      if (!alive) return;
      showLoading(XKOVA_IN_PAGE_TEXT.saving);
      await options.enrolVerify(credential);
      if (!alive) return;
      enrolled = true;
      creationPromise = null;
      creationOptions = null;
      const words = noun();
      show(
        {
          name: 'enrolled',
          step: stepLabel(1),
          body: [
            centered(drawing.document, 'check', 'ok', XKOVA_IN_PAGE_TEXT.created, XKOVA_IN_PAGE_TEXT.createdNext(words.noun), true),
          ],
          buttons: [],
        },
        () => undefined,
      );
      const shownAt = Date.now();
      if (!prepared) throw new Error('The signing step is not ready.');
      const next = await options.confirmationOptions(prepared.frameKeyThumbprint);
      if (!alive) return;
      requestOptions = next;
      later(showReview, Math.max(0, CREATED_DISPLAY_MS - (Date.now() - shownAt)));
    } catch (error) {
      // A cancelled or failed creation needs fresh options next time.
      if (inPageErrorEnd(error) !== 'cancelled') creationPromise = null;
      else if (!creationOptions) creationPromise = null;
      fail(error);
    }
  }

  function showReview() {
    if (!start || !requestOptions) return;
    retryStep = 'review';
    const review = start.reviewDisplay;
    if (!review.complete) {
      show(
        {
          name: 'error-incomplete',
          step: null,
          body: [centered(drawing.document, 'x', 'err', XKOVA_IN_PAGE_TEXT.errorHeading, XKOVA_IN_PAGE_TEXT.incompleteBody, false)],
          buttons: [{ label: XKOVA_IN_PAGE_TEXT.close, role: 'main', action: 'close' }],
          escape: 'close',
        },
        () => {
          cancelOnServer();
          finish({ kind: 'failed', reason: 'error' });
        },
      );
      return;
    }
    show(
      {
        name: 'review',
        step: stepLabel(2),
        body: reviewBody(drawing.document, review),
        buttons: [
          { label: XKOVA_IN_PAGE_TEXT.approve, role: 'main', icon: 'key', action: 'approve' },
          { label: XKOVA_IN_PAGE_TEXT.cancel, role: 'quiet', action: 'cancel' },
        ],
        escape: 'cancel',
      },
      (action) => {
        if (action === 'cancel') {
          showError('cancelled');
          return;
        }
        void approve();
      },
    );
  }

  async function approve() {
    if (!requestOptions || !start) return;
    setBusy(drawing, true);
    let credential: XKOVAAuthenticationResponseJSON;
    try {
      credential = await getXKOVAPasskey(requestOptions, { window: passkeyHost });
    } catch (error) {
      fail(error);
      return;
    }
    if (!alive) return;
    const words = noun();
    const sending = () =>
      show(
        {
          name: 'sending',
          step: stepLabel(2),
          body: [centered(drawing.document, 'spinner', '', words.sending, XKOVA_IN_PAGE_TEXT.sendingWait, true)],
          buttons: [],
        },
        () => undefined,
      );
    sending();
    let target: XKOVAInPageSigningTargetView;
    try {
      target = await options.confirm(credential);
    } catch (error) {
      fail(error);
      return;
    }
    if (!alive) return;
    confirmed = true;
    const frame = prepared;
    const report = frame
      ? await frame.runReport(target, { signal: signingAbort.signal })
      : { outcome: { kind: 'failed', reason: 'error' } as XKOVAInPageOutcome, submitted: false };
    if (!alive) return;
    const outcome = report.outcome;
    if (outcome.kind === 'complete') {
      show(
        {
          name: 'done',
          step: stepLabel(2),
          body: [centered(drawing.document, 'check', 'ok', words.done, doneText(start.reviewDisplay), true)],
          buttons: [],
        },
        () => undefined,
      );
      later(() => finish(outcome), DONE_DISPLAY_MS);
      return;
    }
    if (outcome.kind === 'expired') return showError('expired');
    if (outcome.kind === 'cancelled') return showError('cancelled');
    // wallet_stalled or error: never say "Nothing was sent" once the frame reached the submit step.
    showError('error', report.submitted);
  }

  async function run() {
    showLoading(XKOVA_IN_PAGE_TEXT.loading);
    try {
      start = checkedInPageStart(await options.begin());
    } catch (error) {
      fail(error);
      return;
    }
    if (!alive) return;
    const confirmation = start.confirmation;
    if (confirmation.kind === 'institution_step_up') {
      // The bank's own confirmation step is never shown in this box.
      showError('error');
      return;
    }
    // The hidden signing frame is added now, before the tap; the passkey
    // request commits to its key.
    prepared?.destroy();
    prepared = null;
    try {
      prepared = await prepareXKOVAHiddenSigning(start.signingFrame, {
        signingOrigin,
        window: signingHost,
        signal: signingAbort.signal,
      });
    } catch (error) {
      fail(error);
      return;
    }
    if (!alive) return;
    if (options.recoverPasskey === true) {
      showEnrol(true);
      return;
    }
    if (confirmation.passkeyStatus === 'enrolment_required') {
      showEnrol(false);
      return;
    }
    try {
      requestOptions = await options.confirmationOptions(prepared.frameKeyThumbprint);
    } catch (error) {
      fail(error);
      return;
    }
    if (!alive) return;
    showReview();
  }

  void run();

  return {
    destroy() {
      if (!alive) return;
      finished = true;
      teardown();
    },
  };
}

// ---------------------------------------------------------------------------
// Sign-in box (XKOVA hosted sign-in inside the developer's page)
// ---------------------------------------------------------------------------

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatClock(iso: unknown): string | null {
  if (typeof iso !== 'string') return null;
  const at = Date.parse(iso);
  if (!Number.isFinite(at)) return null;
  try {
    return new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  } catch {
    return null;
  }
}

function detailsOf(error: unknown): Record<string, unknown> {
  if (!error || typeof error !== 'object') return {};
  const details = (error as { details?: unknown }).details;
  return details && typeof details === 'object' ? (details as Record<string, unknown>) : {};
}

/**
 * Shows the XKOVA sign-in box in `container`, in the application's branding:
 * email, a 6-digit code, then one passkey that signs the member in and
 * approves payments. With `rememberedEmail`, starts on "Welcome Back" with two
 * equal choices: Use Passkey and Email Me a Code.
 *
 * `onSignedIn` is called once, after your server has signed the member in.
 */
export function mountXKOVASignIn(container: HTMLElement, options: XKOVASignInOptions): XKOVAMountedBox {
  const branding = checkedBranding(options.branding);
  const drawing = createDrawing(container, branding, branding.displayName);
  const view = (options.window ?? drawing.document.defaultView ?? globalThis.window) as Window;
  const passkeyHost = view as unknown as XKOVAPasskeyHost;
  const d = drawing.document;
  let alive = true;
  let done = false;
  let email = typeof options.rememberedEmail === 'string' ? options.rememberedEmail.trim() : '';
  let codeLength = 6;
  let setup: { isRecovery: boolean; publicKey: XKOVACreationOptionsJSON } | null = null;
  let signInOptions: XKOVARequestOptionsJSON | null = null;
  let signInPromise: Promise<XKOVARequestOptionsJSON> | null = null;
  let screen: Screen | null = null;
  let actionHandler: (action: string) => void = () => undefined;
  let retry: () => void = () => undefined;

  const show = (next: Screen, handler: (action: string) => void) => {
    if (!alive) return;
    screen = next;
    actionHandler = handler;
    draw(drawing, branding, next, (action) => actionHandler(action));
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !screen?.escape) return;
    event.preventDefault();
    event.stopPropagation();
    actionHandler(screen.escape);
  };
  drawing.root.addEventListener('keydown', onKey);
  const teardown = () => {
    alive = false;
    drawing.root.removeEventListener('keydown', onKey);
    drawing.host.remove();
  };
  const signedIn = () => {
    if (done) return;
    done = true;
    teardown();
    try {
      options.onSignedIn();
    } catch {
      // The application's handler is its own.
    }
  };
  const busy = (value: boolean) => setBusy(drawing, value);
  const loading = (text: string) =>
    show(
      { name: 'loading', step: null, body: [centered(d, 'spinner', '', text, null, true)], buttons: [] },
      () => undefined,
    );

  const showError = (end: XKOVAInPageEnd) => {
    if (!alive) return;
    if (end === 'cancelled') {
      show(
        {
          name: 'error-cancelled',
          step: null,
          body: [centered(d, 'x', '', XKOVA_IN_PAGE_TEXT.cancelledHeading, XKOVA_IN_PAGE_TEXT.cancelledBody, false)],
          buttons: [{ label: XKOVA_IN_PAGE_TEXT.tryAgain, role: 'main', action: 'retry' }],
        },
        () => retry(),
      );
      return;
    }
    if (end === 'passkey_not_found') {
      show(
        {
          name: 'error-passkey-not-found',
          step: null,
          body: [centered(d, 'key', 'err', XKOVA_IN_PAGE_TEXT.notFoundHeading, XKOVA_IN_PAGE_TEXT.notFoundHosted, false)],
          buttons: [{ label: XKOVA_IN_PAGE_TEXT.emailMeCode, role: 'main', action: 'email' }],
        },
        () => (email ? void sendCode(false) : showEmail()),
      );
      return;
    }
    if (end === 'expired') {
      show(
        {
          name: 'error-expired',
          step: null,
          body: [centered(d, 'clock', 'warn', XKOVA_IN_PAGE_TEXT.expiredHeading, XKOVA_IN_PAGE_TEXT.codeExpired, false)],
          buttons: [{ label: XKOVA_IN_PAGE_TEXT.sendNewCode, role: 'main', action: 'again' }],
        },
        () => (email ? void sendCode(false) : showEmail()),
      );
      return;
    }
    show(
      {
        name: end === 'host' ? 'error-host' : 'error',
        step: null,
        body: [
          centered(
            d,
            'x',
            'err',
            XKOVA_IN_PAGE_TEXT.errorHeading,
            end === 'host' ? XKOVA_IN_PAGE_TEXT.hostBody : XKOVA_IN_PAGE_TEXT.errorBody,
            false,
          ),
        ],
        buttons: [{ label: XKOVA_IN_PAGE_TEXT.tryAgain, role: 'main', action: 'retry' }],
      },
      () => (options.rememberedEmail ? showWelcome() : showEmail()),
    );
  };

  function showEmail(message: string | null = null) {
    const input = el(d, 'input', {
      type: 'email',
      id: 'xk-email',
      name: 'email',
      autocomplete: 'email',
      inputmode: 'email',
      required: '',
      ...(message !== null && { 'aria-invalid': 'true', 'aria-describedby': 'xk-email-error' }),
    }) as HTMLInputElement;
    input.value = email;
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        actionHandler('continue');
      }
    });
    show(
      {
        name: 'email',
        step: null,
        body: [
          ...headingWithWhy(d, XKOVA_IN_PAGE_TEXT.signInHeading, XKOVA_IN_PAGE_TEXT.signInWhy),
          el(d, 'div', { class: 'field' }, [
            el(d, 'label', { for: 'xk-email' }, [XKOVA_IN_PAGE_TEXT.emailLabel]),
            input,
            message ? el(d, 'p', { class: 'inline-error', id: 'xk-email-error', role: 'alert' }, [message]) : null,
          ]),
        ],
        buttons: [{ label: XKOVA_IN_PAGE_TEXT.continue, role: 'main', action: 'continue' }],
        focus: input,
      },
      () => {
        const value = input.value.trim();
        if (!EMAIL.test(value)) {
          email = value;
          showEmail(XKOVA_IN_PAGE_TEXT.emailInvalid);
          return;
        }
        email = value;
        void sendCode(false);
      },
    );
  }

  async function sendCode(resend: boolean) {
    busy(true);
    try {
      // `void` cannot be tested for truthiness; the function may return nothing.
      const result = (await options.sendCode(email, { resend })) as
        | { readonly codeLength?: number }
        | undefined;
      if (!alive) return;
      if (result && typeof result.codeLength === 'number' && result.codeLength >= 4 && result.codeLength <= 10)
        codeLength = result.codeLength;
      showCode(null, options.rememberedEmail !== undefined && email === options.rememberedEmail.trim());
    } catch (error) {
      if (!alive) return;
      if (codeOf(error) === 'member_sign_in_rate_limited') {
        const until = formatClock(detailsOf(error)['clears_at']);
        if (screen?.name === 'code') showCode(XKOVA_IN_PAGE_TEXT.rateLimited(until), false);
        else showEmail(XKOVA_IN_PAGE_TEXT.rateLimited(until));
        return;
      }
      retry = () => void sendCode(resend);
      showError(inPageErrorEnd(error) === 'host' ? 'host' : 'error');
    }
  }

  let recoveryFlow = false;
  function showCode(message: string | null, recovery: boolean) {
    recoveryFlow = recovery || recoveryFlow;
    const input = el(d, 'input', {
      type: 'text',
      id: 'xk-code',
      name: 'code',
      class: 'code',
      autocomplete: 'one-time-code',
      inputmode: 'numeric',
      pattern: '[0-9]*',
      maxlength: String(codeLength),
      required: '',
      ...(message !== null && { 'aria-invalid': 'true', 'aria-describedby': 'xk-code-error' }),
    }) as HTMLInputElement;
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        actionHandler('verify');
      }
    });
    show(
      {
        name: recoveryFlow ? 'code-recover' : 'code',
        step: null,
        body: [
          ...headingWithWhy(d, XKOVA_IN_PAGE_TEXT.codeHeading, XKOVA_IN_PAGE_TEXT.codeWhy(email)),
          el(d, 'div', { class: 'field' }, [
            el(d, 'label', { for: 'xk-code' }, [XKOVA_IN_PAGE_TEXT.codeLabel]),
            input,
            message ? el(d, 'p', { class: 'inline-error', id: 'xk-code-error', role: 'alert' }, [message]) : null,
          ]),
          recoveryFlow
            ? nextBox(d, [XKOVA_IN_PAGE_TEXT.recoverNext1, XKOVA_IN_PAGE_TEXT.recoverNext2], XKOVA_IN_PAGE_TEXT.recoverUses)
            : null,
        ],
        buttons: [{ label: XKOVA_IN_PAGE_TEXT.verify, role: 'main', action: 'verify' }],
        focus: input,
      },
      () => {
        const code = input.value.replace(/\s+/g, '');
        if (!/^\d+$/.test(code) || code.length !== codeLength) {
          showCode(XKOVA_IN_PAGE_TEXT.codeInvalid(null), false);
          return;
        }
        void verifyCode(code);
      },
    );
  }

  async function verifyCode(code: string) {
    busy(true);
    try {
      const result = await options.verifyCode(code);
      if (!alive) return;
      if (!result || !result.publicKey) throw new Error('The passkey options are invalid.');
      setup = { isRecovery: result.isRecovery === true, publicKey: result.publicKey };
      showPasskeySetup();
    } catch (error) {
      if (!alive) return;
      const code = codeOf(error);
      if (code === 'member_sign_in_code_invalid') {
        const left = detailsOf(error)['attempts_left'];
        showCode(XKOVA_IN_PAGE_TEXT.codeInvalid(typeof left === 'number' ? left : null), false);
        return;
      }
      if (code === 'member_sign_in_rate_limited') {
        showCode(XKOVA_IN_PAGE_TEXT.rateLimited(formatClock(detailsOf(error)['clears_at'])), false);
        return;
      }
      if (code === 'member_sign_in_code_expired' || inPageErrorEnd(error) === 'expired') {
        showError('expired');
        return;
      }
      retry = () => showCode(null, false);
      showError('error');
    }
  }

  function showPasskeySetup() {
    if (!setup) return;
    const recover = setup.isRecovery;
    show(
      {
        name: recover ? 'passkey-recover' : 'passkey',
        step: null,
        body: [
          ...headingWithWhy(
            d,
            recover ? XKOVA_IN_PAGE_TEXT.newPasskeyHeading : XKOVA_IN_PAGE_TEXT.passkeyHeading,
            (recover ? XKOVA_IN_PAGE_TEXT.oldPasskeyMissing : '') + XKOVA_IN_PAGE_TEXT.passkeyWhy,
          ),
          nextBox(
            d,
            [
              XKOVA_IN_PAGE_TEXT.enrolNext1,
              recover ? XKOVA_IN_PAGE_TEXT.passkeyNext2Recover : XKOVA_IN_PAGE_TEXT.passkeyNext2New,
            ],
            XKOVA_IN_PAGE_TEXT.usesOnce,
          ),
        ],
        buttons: [
          { label: XKOVA_IN_PAGE_TEXT.createPasskey, role: 'main', action: 'create' },
          { label: XKOVA_IN_PAGE_TEXT.cancel, role: 'quiet', action: 'cancel' },
        ],
        escape: 'cancel',
      },
      (action) => {
        retry = showPasskeySetup;
        if (action === 'cancel') {
          showError('cancelled');
          return;
        }
        void createPasskey();
      },
    );
  }

  async function createPasskey() {
    if (!setup) return;
    busy(true);
    try {
      const credential = await createXKOVAPasskey(setup.publicKey, { window: passkeyHost });
      if (!alive) return;
      loading(XKOVA_IN_PAGE_TEXT.saving);
      await options.setupVerify(credential);
      if (!alive) return;
      signedIn();
    } catch (error) {
      if (!alive) return;
      retry = showPasskeySetup;
      showError(inPageErrorEnd(error));
    }
  }

  const prefetchSignIn = () => {
    signInOptions = null;
    signInPromise = options.passkeyOptions();
    signInPromise.then(
      (value) => {
        signInOptions = value;
      },
      () => undefined,
    );
  };

  function showWelcome() {
    prefetchSignIn();
    show(
      {
        name: 'welcome',
        step: null,
        body: headingWithWhy(d, XKOVA_IN_PAGE_TEXT.welcomeHeading, XKOVA_IN_PAGE_TEXT.welcomeWhy),
        buttons: [
          { label: XKOVA_IN_PAGE_TEXT.usePasskey, role: 'main', icon: 'key', action: 'passkey' },
          { label: XKOVA_IN_PAGE_TEXT.emailMeCode, role: 'alt', action: 'email' },
        ],
      },
      (action) => {
        if (action === 'email') {
          recoveryFlow = true;
          void sendCode(false);
          return;
        }
        void usePasskey();
      },
    );
  }

  async function usePasskey() {
    busy(true);
    try {
      const publicKey = signInOptions ?? (await signInPromise!);
      const credential = await getXKOVAPasskey(publicKey, { window: passkeyHost });
      if (!alive) return;
      loading(XKOVA_IN_PAGE_TEXT.checking);
      await options.passkeyVerify(credential);
      if (!alive) return;
      signedIn();
    } catch (error) {
      if (!alive) return;
      retry = showWelcome;
      showError(inPageErrorEnd(error));
    }
  }

  if (email && options.rememberedEmail !== undefined) showWelcome();
  else showEmail();

  return {
    destroy() {
      if (!alive) return;
      done = true;
      teardown();
    },
  };
}
