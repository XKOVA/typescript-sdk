# Changelog

Changes to `@xkova/sdk` and `@xkova/browser`.

## 0.1.0-alpha.5 (2026-09-15)

Content checks now cover public repository text, outgoing history secrets,
prepared descriptions, staged files, and actual release archives. Link checks
run locally and before packing. LLM notes use the public source schema and
installed declaration filenames. The customer schema includes the current
managed Safe lifecycle state.
Public output also rejects internal deployment configuration and operations
instructions, including content inside code snippets and JSON metadata.

## 0.1.0-alpha.4 (2026-09-14)

Installation commands use the `alpha` distribution tag everywhere, including
the published documentation portal, which still showed a bare install that
resolved to the oldest published alpha.

Carries the SDK and browser-companion changes made since 0.1.0-alpha.3:
regenerated customer types from the repaired contract, bank-account selection
for conversions carried into the browser companion, loopback member callbacks
and shared loopback validation, Hosted action exchange attempt identifiers, and
product enrollment acceptance contract alignment.

## 0.1.0-alpha.3 (2026-09-09)

Added member payment recovery and cancellation. The server SDK reads available
actions with `payments.recovery` and cancels unsigned payments with
`payments.cancelForMember`. The browser companion adds `getPaymentRecovery`,
`continuePayment`, and `cancelPayment`. Continue reauthorizes the same payment;
expired approvals remain cancellable. Both packages include integration notes
and coding-assistant guidance for these flows.

Member applications can read and accept a product enrollment. Sandbox
acceptance can include a one-time dUSDC credit; its status remains pending
until the transaction and indexed balance are confirmed. The browser companion
adds `acceptEnrollment` and the corresponding status projection.

Removed the sandbox persona authorization helper and automatic welcome-funding
browser method. Use email sign-in and explicit product enrollment.

The SDK accepts HTTP on `localhost` and `127.0.0.1` for local API and storage
URLs, sign-in callbacks, payment reviews, and Account Center return URLs. Remote hosts still
require HTTPS.

Account Center callbacks use UUID exchange attempt IDs. Member applications
can read the signed-in account holder's profile with `resolved.resources.self.profile()`.

## 0.1.0-alpha.2 (2026-09-08)

Updated package descriptions and integration guides. Build and pack commands
now check documentation and staged package contents.
Release packing accepts npm 12 output.

## 0.1.0-alpha.1 (2026-09-08)

`@xkova/sdk` provides the customer server API, generated request and response
types, production request signing, member BFF session helpers, pagination,
idempotency helpers, webhook verification, and offline RWA proof verification.
Customer contract ABIs are available through `@xkova/sdk/abi`.

`@xkova/browser` calls an application's same-origin BFF for sign-in, profile,
wallet, payment, escrow, and funding flows. It includes action-review recovery,
bounded status polling, and server cookie helpers.

Both packages include integration notes for coding assistants and use the
Apache License, Version 2.0. This is an alpha; API and SDK shapes may change
before the first stable release.
