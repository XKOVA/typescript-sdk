# Changelog

Changes to `@xkova/sdk` and `@xkova/browser`.

## 0.1.0-alpha.2 (unreleased)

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
