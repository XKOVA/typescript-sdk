# @xkova/browser

Call your XKOVA backend from a browser application. The client covers sign-in,
profiles, wallets, payments, and other account-holder features through your own
same-origin routes. It has no runtime dependencies.

```sh
npm install @xkova/browser@0.1.0-alpha.2
```

```ts
import { createMemberClient } from '@xkova/browser';

const member = createMemberClient({ basePath: '/api/member' });
const session = await member.getSession();

if (session) {
  const wallets = await member.listWallets();
  if (wallets.length === 0) await member.ensureWalletProvisioning();
}
```

The client acts on the signed-in account holder.

## Connect your backend

Implement the `/api/member` routes in your backend for frontend (BFF) with
`@xkova/sdk@0.1.0-alpha.2`. Its `@xkova/sdk/member-bff` entry point manages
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
