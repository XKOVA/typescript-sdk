# @xkova/browser

Call your XKOVA backend from a browser application. The client covers sign-in,
profiles, wallets, payments, and other account-holder features through your own
same-origin routes.

```sh
npm install @xkova/browser@alpha
```

```ts
import { createMemberClient } from '@xkova/browser';

const member = createMemberClient({ basePath: '/api/member' });
const session = await member.getSession();

if (session) {
  const { data: wallets } = await member.listWallets();
  if (wallets.length === 0) await member.ensureWalletProvisioning();
}
```

The client acts on the signed-in account holder.

## Wallet setup and signing

Use the XKOVA API through your backend. Send the user to the XKOVA-hosted
wallet or signing page for the approved request and read the result from the
API when they return. The browser package provides the application transport
and session helpers.

## Connect your backend

Implement the `/api/member` routes in your backend for frontend (BFF) with
`@xkova/sdk@alpha`. Its `@xkova/sdk/member-bff` entry point manages
session exchange, refresh, and logout. Installing the browser package does not
create routes or a session database.

The browser sends its application cookie. Before a mutation, the client fetches
a short-lived CSRF token from the BFF and sends it in `X-XKOVA-Member-CSRF`.
Your BFF must validate the exact `Origin` and bind the token to the session.
The fixed `X-XKOVA-Member-Request` header alone is not CSRF protection.

Keep API keys, provider proofs, XKOVA sessions, refresh tokens, and wallet
credentials on the server. The client accepts none of these, and it rejects
custom authorization headers. Your BFF resolves the acting member, selects the
configured asset and wallet, and checks permission for each operation. A
recipient or payer field identifies the other participant, never the caller.

Use the cookie helpers from `@xkova/browser/server` for host-only, Secure,
HttpOnly application cookies with `SameSite=Strict`. Implement the durable
store contracts from `@xkova/sdk/member-bff`. Serialize refresh and logout per
session across all BFF instances so two workers cannot reuse a rotating token.

## Build the account screens

The client supports enrollment, profile and avatar changes, balances, history,
consents, data exports, verification, and wallet provisioning. Business methods
cover contacts, payment quotes and status, escrow reviews, payment requests,
deposits, withdrawals, bank transfers, and receiving QR codes. Check the
installed declarations for each method's inputs and results.

Contacts use `listContacts()`, `createContact()`, `updateContact(id, changes)`
and `deleteContact(id)`. `updateContact` sends `PATCH /contacts/<id>` with only
the changed fields; your BFF route must accept `PATCH` and resolve the owning
member from the session. Each contact returns its readable `email` to the
member who owns it, and `email_on_file`. An older contact can have
`email_on_file: true` with `email: null`; ask the member to enter the address
again, and save it with `updateContact` so it can be shown next time.

`ensureWalletProvisioning()` starts or resumes provisioning for the signed-in
member. It takes no body: wallet ownership, chain selection, and provider
registration belong to the BFF and XKOVA.

For an optional account, call `getEnrollment()` on page load. After the member
accepts your terms, call `acceptEnrollment({ terms_version })`. Your BFF binds
the route to its configured product and any sandbox welcome credit. Keep the
amount and token selection on the server. Show progress while status is
`opening`, enable account controls at `active`, and surface `requires_review`
without requesting another credit. Both methods accept an abort signal.

For transaction links, call `transactionExplorerUrl(chainRef, transactionRef)`.
It returns a URL only for a supported explorer and a valid transaction hash.

## Sign-in and security setup

Installing this package does not choose an identity provider. Your registered
application uses Hosted Auth, your OIDC provider, or a supported signed-launch
adapter. Confirm adapter support before enabling a provider's signed-launch
flow; never submit an unverified launch payload. Applications may also call
the same BFF routes with their own browser client.

Call `getActionReadiness()` before enabling signing controls. Keep controls
disabled while the request is pending or unavailable, and show any required
setup step. Readiness describes setup; each action still needs fresh approval.
Recheck after Account Center, credential changes, or session changes.

Account Center accepts `security`, `sessions`, and `wallet_readiness` intents.
Your BFF starts and completes the handoff with the SDK, validating the registered
origin, return URI, single-use state, and S256 PKCE. Applications using their
own OIDC provider continue to use that provider's account management and
step-up authentication.

## Keep a review through reloads

For a send, escrow, withdrawal, or request payment, create one
`createMemberActionReference()` and keep it in the review URL. Save the input
with `saveActionDraft(reference, input)` before sending the person to security
setup. Restore it with `getActionDraft(reference)` when they return or reload.
Put only the reference in the URL, never amounts, recipients, or credentials.

On explicit approval, call `authorizeActionDraft(reference)`. The BFF prepares
the resource and starts fresh authorization. Changed input with the same
reference is rejected. If a review has expired or is missing, ask the person
to check activity before starting a new review. Cancelling authorization does
not cancel an existing payment or sign the person out.

`beginMemberAction()` supports payment signing, escrow creation or cancellation,
and approval attestation. It validates the action, resource, and relative return
path. Your BFF uses the matching SDK methods to complete a Hosted passkey flow
or obtain a fresh proof from the registered OIDC provider. Provider proofs and
signing credentials must remain inaccessible to browser JavaScript.

## Member panel on your own page

`openXKOVAMemberAction` from `@xkova/browser/drawer` shows a member action
(payment signing, escrow creation or cancellation, approval attestation) in an
XKOVA panel on your own page instead of a full-page redirect. It is opt-in:
nothing changes until you turn it on.

To turn it on:

1. In the Console, on the member application, enable Embedded Presentation and
   add your page's origin as an Embedding Origin (it must already be one of the
   application's allowed origins).
2. Allow both XKOVA panel origins in your page's Content-Security-Policy
   `frame-src`. They are the two `frame_origins` your server receives (the
   approval page, then the signing page), for example
   `frame-src https://member-login.xkova.com https://sign.xkova.com`.
3. In your server, call `beginMemberAction({ ..., presentation: 'embedded' })`
   from `@xkova/sdk/member-bff`. When the result has
   `presentation: 'embedded'`, return its `drawer` target to your page as is;
   otherwise return `authorizationUrl` and redirect as today.
4. In your page:

```ts
import { openXKOVAMemberAction } from '@xkova/browser/drawer';

const started = await fetch('/api/pay/authorize', { method: 'POST' }).then((r) => r.json());
if (!started.drawer) return location.assign(started.authorization_url);
const outcome = await openXKOVAMemberAction({ target: started.drawer, title: 'Approve Payment' });
if (outcome.kind === 'redirect_required') return startRedirectFlow(); // begin again with presentation: 'redirect'
if (outcome.kind === 'complete') await refreshPayment(outcome.resourceId); // read the result through your server
```

What the member sees: the panel slides in with your institution's branding,
the step ("Step 1 of 2"), the amount, recipient and network. Confirm with
Passkey opens a small XKOVA window for the passkey tap; it closes itself and
the panel continues with the signing step, then closes. The member never
leaves your page.

Approval passkeys: a member who added an approval passkey in Account Center
taps it inside the panel, with no window, only on browsers that can report
whether the panel is covered (Chrome, Edge and other Chromium browsers), and
only while the panel sees the whole review and the Confirm control fully
shown and uncovered. Everywhere else (Firefox, Safari, iPhone and iPad
browsers), and whenever part of the review is covered, cropped or scrolled
away, the panel uses the small XKOVA window, which repeats the review where
your page cannot draw; the action is never lost. XKOVA says per action whether
the in-panel tap is permitted (`approvalTap: 'frame'` on the target); the
panel then lets the XKOVA approval frame, and only it, use passkeys
(`allow="publickey-credentials-get <approval origin>"`). Setting `approvalTap`
yourself grants nothing beyond that frame permission: XKOVA accepts an
in-panel passkey only for an action it started that way, and never for an
application set to approve in a separate window.

Closing the panel hides it at once; its frame stays a moment (up to
`closeGraceMs`, 1.5 seconds) so it can end the action on XKOVA's side.

With the browser companion, ask for the panel first and the redirect after
`redirect_required`: `authorizeActionDraft(reference, { presentation:
'embedded' })` and `continuePayment(id, { presentation: 'embedded' })` send
`{ presentation }` as the JSON body and return `MemberDraftAuthorizationStart`:
today's `MemberDraftAuthorization` or `MemberDraftEmbeddedAuthorization`
(`{ presentation: 'embedded', drawer, return_path, resource }`). Without the
option the request and result type are unchanged.

Fallback order. The panel first. If it never loads (for example your
`frame-src` does not allow the XKOVA origins), the panel offers Continue in a
New Window, which finishes the action in an XKOVA window. If a window is
blocked, or the member must sign in again, the outcome is `redirect_required`:
begin the action again from your server with `presentation: 'redirect'`. In a
mobile app's embedded web view (declare `hostEnvironment: 'webview'`, or a
recognised in-app browser) the outcome is `redirect_required` at once; open
the redirect in the system browser.

What your page receives: progress (`onStep`, `onWindow`) and one outcome,
`complete` (with your own resource type and id), `cancelled`, `failed` (with a
reason) or `redirect_required` (with a reason). Never a code, session, passkey
result, signature or token, and never the XKOVA window. Always read the result
of the action through your server, as after a redirect; a completed panel
means the signature was submitted, not that the payment settled.

Members who sign in through their institution's own login always use the
redirect.

For local development only, the panel accepts `http://localhost` or
`http://127.0.0.1` XKOVA origins when your page itself runs on a loopback
origin.

## In-page drawer

`openXKOVADrawer` is the generic drawer the member panel and the XKOVA
Workspace Console are built on. Its contract:

- The drawer frames an XKOVA page whose URL and nonce your backend received,
  and derives the frame origin from that URL. A target may list several exact
  XKOVA `origins` the frame moves between. It accepts a message only from that
  frame window, at one of those origins, with that nonce, and posts only to
  the origin of the frame's last valid message.
- The frame and your page exchange presentation events only (ready, step,
  window, needs_popup, complete, cancelled, failed). No code, token, session,
  signature or credential reaches your page.
- Panel and small window. A step that must run in a top-level window (some
  passkey verifiers refuse a passkey made inside a frame) is opened by the
  XKOVA frame itself, from the person's click inside the frame. Your page
  never receives a reference to that window and never sees its messages; the
  frame reports only `window` with `opened` or `closed` (option `onWindow`),
  and the drawer returns focus to itself when the window closes.
- `succeed(text)` shows a short result line (for example "Approved.") and then
  closes the drawer as `complete` (after `resultDisplayMs`, 1.2 seconds by
  default).
- It is a modal dialog: the page is inert while it is open, focus stays inside
  it and returns afterwards, and Close ends it as `cancelled`.
- When the frame cannot be used, the drawer shows Continue in a New Window.
  Its click opens an empty window, returned as `{ kind: 'popup', popup }`; the
  caller navigates that window to the address its backend returns for a
  window presentation. A blocked window ends as `{ kind: 'redirect' }`.
- `hostEnvironment: 'webview'` (or a recognized in-app browser) never opens the
  drawer.

## Confirm in your own page (`@xkova/browser/in-page`)

For an application set to the developer or bank experience in the Console,
the member reviews once, clicks once and taps their passkey once, with no
extra window. The passkey belongs to your site address. Wallet signing then
runs in a hidden XKOVA frame on your page; no wallet code loads on your page.

Your page holds no XKOVA credential. Each function you pass calls your own
server, which keeps every ceremony token and session server-side and calls
XKOVA through `@xkova/sdk/member-bff`. The functions return display data and
passkey JSON only.

Content-Security-Policy: allow the XKOVA signing origin in `frame-src` (for
example `https://sign.xkova.com`) and the branding logo origin in `img-src`.
Styles need no change.

Pass that same signing origin as `signingOrigin` to `mountXKOVAConfirmation`,
`confirmXKOVAAction` and `prepareXKOVAHiddenSigning`. It is required. The
signing frame and the signing target your server returns must name a frame at exactly
`<signingOrigin>/embedded/in-page/<frameId>` (HTTPS; plain HTTP only on a
loopback host while your page is on one); any other origin or path is refused
before a frame is added, and the action ends as an error.

Passkeys need a host name. In sandbox, `http://localhost:<port>` works;
`127.0.0.1` does not (the functions refuse it before any browser call).

### Developer experience: the XKOVA box

```ts
import { mountXKOVAConfirmation } from '@xkova/browser/in-page';

const box = mountXKOVAConfirmation(container, {
  branding, // from your server's experience read
  signingOrigin: 'https://sign.xkova.com', // the origin in your frame-src
  signIn: 'oidc', // or 'xkova_hosted'
  begin: () => post('/api/xkova/actions/begin', { paymentId }),
  enrolOptions: () => post('/api/xkova/passkeys/enrolment-options'),
  enrolVerify: (credential) => post('/api/xkova/passkeys/enrolment-verify', { credential }),
  confirmationOptions: () => post('/api/xkova/actions/confirmation-options'),
  confirm: (credential) => post('/api/xkova/actions/confirm', { credential }),
  cancel: () => post('/api/xkova/actions/cancel'),
  onOutcome: (outcome) => refreshPayment(), // read the result through your server
  onSignInAgain: () => startSignIn(),
});
```

What the member sees, in your name, logo and colours, with a small "Secured by
XKOVA" line:

1. First action only: Create a Passkey to Approve Payments (Step 1 of 2). The
   box says the passkey is used twice: once to create it, once to approve.
2. The review (Step 2 of 2 on the first action): amount, total with fee,
   recipient with the full address, network. "Your browser will ask for your
   passkey once. No window opens." One button: Approve.
3. Sending Your Payment, then Payment Sent. The box closes by itself.

Every error says what happened and that nothing was sent, with one button:
Cancelled (Try Again), Request Expired (Start Again), Passkey Not Found (Sign
In Again, or Email Me a Code for XKOVA hosted sign-in), Sign In Again (your
session ended). Escape works like Cancel. If the signing frame stops after it
reached the submit step, the box does not say nothing was sent; it asks the
member to check their activity.

After Passkey Not Found and a new sign-in, mount the box with
`recoverPasskey: true`: it creates a new passkey on this device first (your
server asks for enrolment options with purpose `recovery_session`).

### Developer experience: XKOVA hosted sign-in in your page

`mountXKOVASignIn(container, { branding, sendCode, verifyCode, setupVerify,
passkeyOptions, passkeyVerify, rememberedEmail, onSignedIn })` shows Sign In
(email), Enter Your Code, then Create a Passkey: one passkey signs the member
in next time and approves payments. With `rememberedEmail` it starts on Welcome
Back with two choices, Use Passkey and Email Me a Code. Email Me a Code leads
to a new passkey on this device; the wallet and money stay the same.

Welcome Back calls `passkeyOptions` as soon as it is drawn, so the passkey
prompt is ready. The member can press Email Me a Code before that call
returns, so your server may receive `passkeyOptions` and `sendCode` for the
same sign-in at the same time, in either order. Keep each one's state
separately for that sign-in (merge, never replace): if `passkeyOptions` wipes
the pending code request, `verifyCode` then finds no code to check and the
member sees a refusal although the code they typed was right.

### Bank experience: no XKOVA screen

Draw the review yourself from `reviewDisplay`, with your own Confirm button,
then call `confirmXKOVAAction` from that click. Pass a `begin` that returns the
start you already fetched, so the passkey prompt opens straight from the click.

```ts
import { confirmXKOVAAction } from '@xkova/browser/in-page';

const start = await post('/api/xkova/actions/begin', { paymentId });
renderReview(start.reviewDisplay);
confirmButton.onclick = async () => {
  const outcome = await confirmXKOVAAction({
    ...functions,
    signingOrigin: 'https://sign.xkova.com',
    begin: async () => start,
  });
  await refreshPayment(); // read the result through your server
};
```

On a member's first action the browser asks twice (create, then approve) with
no click between. Tell the member before they click. When your application
uses your own confirmation step instead of a passkey, `confirmXKOVAAction`
throws `XKOVAInPageUsageError`: call
`prepareXKOVAHiddenSigning(start.signingFrame, { signingOrigin })`, send the
returned `frameKeyThumbprint` to your server for the step's nonce, complete
the step through your server, then call `prepared.run(target)`.

For the quickest prompt, prepare the frame while you draw the review and
fetch the passkey request then: pass `prepared` and a `confirmationOptions`
that returns the request you already fetched.

The hidden signing frame is added before the member confirms. It creates its
own key, which never leaves it, and reports only the key's thumbprint; the
confirmation commits to that key, so only that frame can sign the action. A
copied confirmation answer, frame id or nonce is useless to anyone else. This
does not protect against your own page being hostile when the member
confirms: in-page mode trusts your site for the ceremony, as it already
trusts it to show the review.

### Call your own in-page routes

`createXKOVAInPageTransport(options?)` returns `{ request(path, options?) }`
for the functions above. It calls `<basePath>/<path>` on your own origin
only (default base path `/api/in-page`; absolute and cross-origin addresses
are refused), sends the session cookie, the member request marker and the
session CSRF token (fetched from `/api/auth/csrf` by default, or supplied by
your page with `csrf: { token }`, in the header you name with `csrfHeader`),
and sends and returns JSON. It refuses to send or return any value the server
SDK marks BFF only (a ceremony token, ceremony id, flow token or the
institution step-up's PKCE code verifier), a signing exchange code, a signing
session, a member session id, or an ID, access, refresh, proof or session
token, at any depth, in either casing: those stay on your server. Query
strings are checked too: a query key with one of those names, or a query
value that carries one as a parameter or field, is refused before any
request. The check reads field names, so it guards against a mistake on your
server; it is not a filter for a value sent under an unrelated name. Build each answer from the SDK's `projectXKOVA*`
views rather than filtering an SDK result. Errors are `MemberBffError` with `status`
and `code`, which the box reads to choose its error screen.

```ts
import { createXKOVAInPageTransport, mountXKOVAConfirmation } from '@xkova/browser/in-page';

const bff = createXKOVAInPageTransport();
mountXKOVAConfirmation(container, {
  branding,
  signingOrigin: 'https://sign.xkova.com',
  begin: () => bff.request('actions/begin', { body: { payment_id } }),
  confirm: (credential) => bff.request('actions/confirm', { body: { credential } }),
  // ...
});
const passkeys = await bff.request('passkeys', { method: 'GET' });
```

### Building blocks

- `createXKOVAPasskey(options)` and `getXKOVAPasskey(options)`: the browser's
  passkey prompt, from and to JSON. They throw `XKOVAPasskeyHostError` on an
  IP address page and `XKOVAPasskeyCeremonyError` (with `outcome`) when the
  member stops the prompt or no passkey answers. Browsers report "stopped" and
  "no passkey here" the same way, so a device without the passkey usually
  shows as Cancelled.
- `prepareXKOVAHiddenSigning(signingFrame, { signingOrigin, signal })`:
  checks the start's frame against `signingOrigin` (`inPageSigningFrame` and
  `inPageSigningTarget` do the same checks alone; `checkedXKOVASigningOrigin`
  validates a configured origin), adds the hidden XKOVA signing frame (1 by 1
  pixel, transparent, no permissions, pinned to the top left corner of the
  viewport) before the member confirms; do not move it out of the viewport
  or hide it with your own CSS, because a browser pauses an offscreen
  cross-origin frame and it then never becomes ready; it accepts
  messages only from that frame at the signing origin with the nonce, and
  resolves with `{ frameKeyThumbprint, run, runReport, destroy }` once the
  frame has created its key (it rejects with
  `XKOVAHiddenSigningUnavailableError` otherwise). `run(target, { onStep,
  signal })` takes the confirmation answer for that same frame, starts the
  signing once and resolves with `complete`, `cancelled`, `expired` or
  `failed` (`wallet_stalled` after its time limit). It never opens a window.
  `complete` is a hint: read the result through your server. Call `destroy`
  when the member leaves before confirming.

## Recover an unfinished payment

Open activity details with `getPaymentRecovery(paymentId)`. Show Continue
Payment only when `can_continue` is true and Cancel Payment only when
`can_cancel` is true. An expired approval remains cancellable. A payment with
an accepted signature is processing and cannot be cancelled by the member.

On Continue, call `continuePayment(paymentId)` and navigate to its
`authorization_url`. On explicit cancellation confirmation, call
`cancelPayment(paymentId)` and render the returned state. Never recreate the
payment to resume it. Keep cancelled payments in history and distinguish them
from failed payments.

Implement these routes beneath the configured payments endpoint:

| Route                         | Server operation                                                         |
| ----------------------------- | ------------------------------------------------------------------------ |
| `GET /payments/:id/recovery`  | Resolved `resources.payments.recovery(id)`                               |
| `POST /payments/:id/cancel`   | Resolved `resources.payments.cancelForMember(id)`                        |
| `POST /payments/:id/continue` | Read recovery, then start a fresh member action for the existing payment |

Use the current server-held session for each request, including after a new
sign-in. Continue must preserve the payment's receipt destination and return to
its activity details if authorization is cancelled. Check status again after
a conflict or lost response; the browser client never retries a mutation.
Read-only polling can update an open dialog until a terminal state. Stop when
it closes and offer a retry if a read fails.

## Wait for a result

`waitForWalletReadiness`, `waitForPayment`, `waitForDeposit`, and
`waitForWithdrawal` poll an existing operation. They accept an `AbortSignal` and
`onUpdate`, stop on HTTP errors, and never repeat a create request. A timeout
returns `operation_pending`; the outcome remains unknown. Abort polling when a
page unmounts. That stops observation, not the transaction.

`waitForPayment`, `waitForDeposit` and `waitForWithdrawal` resolve on the first
success or failure read and reject with `operation_halted` when the operation
needs an outside action, such as a staff review, instead of polling until the
timeout. A status this release does not know keeps the wait going; it is never
treated as success or failure.

A payment's `success` is provisional: a chain reorganization moves it to
`failed`. `waitForPaymentOutcome`, `waitForDepositOutcome` and
`waitForWithdrawalOutcome` return a typed result: `succeeded` (with `final:
false` for a provisional success), `failed`, `halted`, or `reversed` when a
success was observed and then left. Pass `finalityWindowMs` to keep reading
after a provisional success:

```ts
const outcome = await member.waitForPaymentOutcome(paymentId, { finalityWindowMs: 60_000 });
if (outcome.kind === 'reversed') showNeedsReview(outcome.value);
```

`operation_halted` is a client-side `MemberBffError` code (its `status` is
`0`, because no HTTP request failed). It means the operation is waiting for an
outside action, such as a staff review; show its current status and do not
submit a duplicate. `operation_pending` means the polling window ended with the
outcome unresolved.

Resources your BFF relays may carry `available_actions`. That list names
operator actions for institution staff, not member actions; member cancel and
signing use the member operations. Ignore it in member interfaces, and ignore
values you do not know.

The package exports the same lifecycle helpers as `@xkova/sdk`: `LIFECYCLES`,
`isTerminal`, `isSuccess`, `isKnownStatus`, `isProvisionalSuccess`, `isHalted`,
`statusOutcome` and `statusPresentation`. Status fields are typed
`KnownStatus | (string & {})`. Adding a status value is a minor release;
removing or renaming one is a major release.

`waitForWalletReadiness()` resolves once every wallet is ready. It rejects with
code `operation_halted` as soon as a wallet on any chain reports a monitoring
status that is halted (`isHalted('WalletMonitoringStatus', wallet.monitoring_status)`) or
terminal without success. An unknown monitoring status keeps reading until the
polling window ends. This behaviour is unchanged.

Before an action on one chain, wait for that chain only:

```ts
await member.waitForChainWalletReadiness('43113');
```

`waitForChainWalletReadiness(chainRef)` resolves once the member's wallet on
`chainRef` is ready. A wallet on another chain that is catching up or halted
neither delays nor rejects it, and a halt on the requested chain keeps the wait
reading, because a monitoring stall clears by itself once observation resumes.
When the polling window ends it rejects with `operation_halted` if the
requested chain still reads halted, otherwise with `operation_pending`; read
again later and do not register the wallet again. It uses the readiness
`chains` entries when your BFF relays them, otherwise each wallet's
`monitoring_status` and `state`. Readiness is a point-in-time read: the action
re-checks the wallet and can still be refused while its monitoring catches up.

`completeWithdrawal(paymentId)` waits for payment success, requests finalization
once, and reads the withdrawal until settlement. Its result contains the actual
credited amount. A 202 response or completed signing flow is not settlement.
The BFF must bind finalization to the member, wallet, chain, asset, and redeem
recipient, and preserve the payment's finalization idempotency key.

`MemberBffError` exposes `status`, `code`, `correlationId`, and valid retry
guidance through `retryAfter` and `retryAfterSeconds`. A 429 tells you how long
to wait. It does not trigger an automatic retry. Network and malformed-response
errors use the same error type without exposing raw transport details. Create
methods never automatically repeat a write that may already have succeeded.

## Development

Run `pnpm --filter @xkova/browser test` and
`pnpm --filter @xkova/browser typecheck`. The tests cover routes, CSRF, rejected
identity overrides, polling, cancellation, throttling, and withdrawal outcomes.
Live identity-provider, wallet-signing, and settlement tests require a separate
integration environment.

For a coding assistant, start with [llms.txt](llms.txt) and the installed type
declarations. That file describes the browser flow and the server work needed
for each step.

## License

Copyright 2026 XKOVA LLC.

Licensed under the [Apache License, Version 2.0](LICENSE).
