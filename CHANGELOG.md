# Changelog

Changes to `@xkova/sdk` and `@xkova/browser`.

## @xkova/sdk 0.1.0-alpha.24 (2026-12-06)

### Added

- `enrollExternalMember` in `@xkova/sdk/member-bff` accepts an optional
  `email`: the sign-in email your backend verified with the identity provider.
  It never selects or links an identity and is not stored on the account
  holder. A value that is not a single address of at most 254 characters is
  refused before any request.

The browser companion remains `0.1.0-alpha.18`.

## @xkova/sdk 0.1.0-alpha.23 (2026-12-05)

### Added

- Token reads include `admin_safe_address`, the Safe that signs the token's
  administrative operations, so you no longer read it from an operation's
  typed data.

## @xkova/sdk 0.1.0-alpha.22 (2026-12-05)

### Added

- Typed errors. `XKOVA_ERROR_CODES` lists every customer error code this
  release knows. `isXKOVAErrorCode`, `hasErrorCode` and `hasErrorDetails`
  narrow an `XKOVAApiError`, and `isHumanAuthorizationRequired`,
  `isStepUpRequired`, `isSafeNonceBlocked`, `isStaffMpcProvisioningPending`
  and `isWalletMonitoringNotReady` check a code and its published `details`
  together. `XKOVAApiError.code` remains a string, because the API can add a
  code in a minor release.
- `tenantOnly: true` on a client refuses, before any request, every call that
  would carry a member, account-holder, workforce, human-authorization or
  end-user identity header. `XKOVA_IDENTITY_HEADERS` lists those headers.
- `tokenization.cancelOperation(id, opId)` cancels an operation that is still
  awaiting signatures and was never submitted, which frees its Safe nonce. It
  is the recovery for a `tokenization_safe_nonce_blocked` refusal.
- Token reads include `access_registry_attachment` with its `state` and
  `operation_id`. Account holder balance entries include `token_standard` and
  `token_id`.

## @xkova/sdk 0.1.0-alpha.21 (2026-12-05)

### Added

- `tokenization.safeQueue(address, query)` lists everything waiting on one
  Safe on one chain, lowest nonce first: blocking and stale tokenization
  operations and treasury transfers, the nonces no entry holds, and the Safe's
  on-chain nonce. It requires `token.read` or `treasury.read`.
- `getApplicationStatus()` in `@xkova/sdk/workforce-bff` is a read-only
  startup check that the workforce key, its workspace and the application
  selector match an active registered application. It needs no session and
  changes no state.
- The customer API schema carries each operation's required permission.

## @xkova/sdk 0.1.0-alpha.20 (2026-12-05)

### Added

- Funding requests carry `transaction_hash`. Once a sandbox funding request is
  `settled`, it is the verified transaction that delivered the stablecoin on
  the request's `chain`; it is null before settlement.

## @xkova/sdk 0.1.0-alpha.19 and @xkova/browser 0.1.0-alpha.18 (2026-12-02)

### Added

- Contacts return `email` to the member who owns them and `email_on_file`. An
  older contact can have `email_on_file: true` with `email: null`; ask the
  member to enter the address again.
- The browser companion adds `updateContact(id, changes)`, which sends
  `PATCH` with only the changed fields to your contacts route. Your BFF route
  must accept `PATCH`.
- Generated types follow the current API reference: payment quotes and
  payments accept `net_amount` as an alternative to `gross_amount`, payments
  accept `notify_recipient`, `recipient_email` and `contact_id`, and payment
  responses include `notification_status`.

### Fixed

- The member session refresh ceiling is decided against the expiry XKOVA
  returns when it validates the session, not the local-clock estimate from the
  refresh. A clock offset no longer makes a capped refresh look like an
  extension.

## @xkova/browser 0.1.0-alpha.17 (2026-12-01)

### Fixed

- After a refused in-page confirmation, the confirmation box stops and removes
  the hidden signing frame at once. Only Cancelled keeps it, so Try Again can
  reuse the passkey request bound to that frame.

## @xkova/browser 0.1.0-alpha.16 (2026-11-30)

### Fixed

- The hidden signing frame is pinned to the top left corner of the viewport.
  On a page at least one screen tall, the frame could sit below the viewport,
  where the browser paused it, and the confirmation timed out waiting for it.

## @xkova/sdk 0.1.0-alpha.18 and @xkova/browser 0.1.0-alpha.15 (2026-11-29)

### Changed

- Breaking for type checks and for code that reads or passes the field: the
  branding field `securedByXkova` is now `securedByXKOVA`, on
  `XKOVAMemberExperienceBranding` (the `getExperience()` result in
  `@xkova/sdk/member-bff`) and on `XKOVABranding` (`@xkova/browser/in-page`).
  The API field `secured_by_xkova` is unchanged.

### Security

- `createXKOVAInPageTransport` refuses more server-only values. Besides
  ceremony tokens and ids, flow tokens and the PKCE code verifier, a request
  body or response that names a signing exchange code, a signing session, a
  member session id, a PKCE verifier, or an ID, access, refresh, proof or
  session token (at any depth, in either casing) is refused. Query strings are
  now checked too: a query key with one of these names, or a query value that
  carries one as a parameter or field (raw or percent-encoded once), is
  refused before any request.

### Migration notes

- Rename `securedByXkova` to `securedByXKOVA` wherever you read
  `getExperience().branding` or pass `branding` to `mountXKOVAConfirmation`.
  The box shows the "Secured by XKOVA" line unless `securedByXKOVA` is
  `false`, so a branding object that still uses the old name shows the line,
  including in the bank experience. Pass the `getExperience()` branding
  unchanged to avoid this.
- If your in-page routes return any of the newly refused names to the page,
  the transport now rejects the answer with `invalid_response`. Keep those
  values on your server.

## @xkova/sdk 0.1.0-alpha.17 and @xkova/browser 0.1.0-alpha.14 (2026-11-27)

### Added

- In-page confirmation (opt-in) for an application set to the developer or
  bank experience: the member confirms on your page with one passkey tap and
  no XKOVA window. `beginMemberAction` in `@xkova/sdk/member-bff` accepts
  `presentation: 'in_page'` and returns `actionId`, `reviewDisplay`,
  `signingFrame` and a `confirmation` (passkey ready, passkey enrolment
  required, or the institution's own step). It is never downgraded: an
  application without that experience is refused with
  `member_experience_not_enabled`.
- `getInPageConfirmationOptions({ actionId, frameKeyThumbprint })` and
  `confirmInPageAction` confirm with the member's passkey.
  `getInPageStepUpNonce({ actionId, frameKeyThumbprint })` and
  `completeInPageStepUp({ idToken, state, codeVerifier })` confirm with the
  institution's own step; `codeVerifier` is required. Both return a signing
  target for the hidden signing frame. `cancelInPageAction` ends an action
  before it is confirmed.
- Site passkeys: `beginPasskeyEnrolment` (`first_action` or
  `recovery_session`), `completePasskeyEnrolment` and `listMemberPasskeys`.
- XKOVA hosted sign-in inside your page: `startInPageSignIn`,
  `verifyInPageSignInCode`, `completeInPagePasskeySetup`,
  `beginPasskeySignIn` and `completePasskeySignIn`. Both completions write the
  member session to your session store under a new reference.
- `getExperience()` reads the application's experience, site address and
  branding.
- Browser-safe `projectXKOVA*` views that keep ceremony tokens, flow tokens and
  the code verifier on your server, `assertXKOVAMemberMutation` (exact Origin
  plus CSRF) and `classifyXKOVAMemberExperienceError`.
- `@xkova/browser/in-page`: `mountXKOVAConfirmation`, `mountXKOVASignIn`,
  `confirmXKOVAAction`, `prepareXKOVAHiddenSigning`,
  `createXKOVAInPageTransport`, `createXKOVAPasskey` and `getXKOVAPasskey`.
  `signingOrigin` is required; a signing frame at any other origin or path is
  refused before it is added. The transport refuses to send or return any
  value that must stay on your server.
- Customer token reads may include `access_registry_wire_waiting_on`.

### Changed

- Breaking for type checks only: the generated `MemberActionAuthorizationStart`
  union gains the in-page branch and `presentation` accepts `'in_page'`. An
  exhaustive switch over the earlier branches no longer compiles. Existing
  requests are unchanged on the wire.

## @xkova/sdk 0.1.0-alpha.16 and @xkova/browser 0.1.0-alpha.13 (2026-11-23)

### Added

- Member panel on your own page (opt-in). `beginMemberAction` in
  `@xkova/sdk/member-bff` accepts `presentation: 'embedded'`. When XKOVA grants
  it, the result has `presentation: 'embedded'` and a `drawer` target that
  carries no credential; return it to your page unchanged. No authorization
  callback follows an embedded start. When XKOVA does not grant it, the result
  is the usual redirect start with `presentation: 'redirect'` and a
  `presentationReason` (`embedding_disabled`, `origin_not_embeddable`,
  `institution_login` or `sign_in_required`). Without `presentation`, the
  request and the result type are unchanged.
- `@xkova/browser/drawer` exports `openXKOVAMemberAction`. It shows the action
  in an XKOVA panel on your page and resolves with one outcome: `complete`,
  `cancelled`, `failed` or `redirect_required`. Your page never receives a code,
  session, passkey result, signature or token. A target's `approvalTap: 'frame'`
  means XKOVA permits the approval passkey tap inside the panel for that action;
  pass the target through unchanged.
- The browser client's `authorizeActionDraft(reference, { presentation })` and
  `continuePayment(id, { presentation })` send `presentation` to your server and
  return `MemberDraftAuthorizationStart`: `MemberDraftAuthorization` or
  `MemberDraftEmbeddedAuthorization` (`presentation: 'embedded'`, `drawer`,
  `return_path`, `resource`). Without options, the request and result type are
  unchanged.
- `includeStepPlan: true` on `beginMemberAction` adds `stepPlan`. Treasury
  transfer, revenue treasury change and tokenization operation reads accept
  `include: ['step_plan']` and return `step_plans`; `tokenization.getOperation`
  and `treasury.getRevenueChange` take that query as a new optional last
  argument.
- `tenant.getMemberAuthEmbedding(applicationId)` reads a member application's
  embedded presentation setting, approval window and embedding origins. The SDK
  has no methods that change them: those changes are staff actions in the XKOVA
  Console with a fresh passkey approval, and API keys cannot make them.
- Per-chain wallet readiness: the readiness response has a `chains` list, and
  the browser client adds `waitForChainWalletReadiness(chainRef)`.
- `isXKOVAMemberSessionTerminalError(error)` and `XKOVAMemberSessionEndedError`
  identify a member session that only a new sign-in can continue.

### Changed

- Breaking for type checks only: `MemberActionAuthorizationStart` declared
  `authorization_method` with placeholder schema names the API never sent. It
  now declares `hosted_passkey`, `xkova_webauthn` or `external_oidc`, and the
  union gains the embedded branch. Code compared with the old placeholders, or
  an exhaustive switch over the old two branches, no longer compiles. Narrow on
  `presentation` first, then on `authorization_method`. The wire format is
  unchanged.
- Member and workforce sessions stop repeating refreshes that cannot extend
  them. After one refresh that does not move the expiry later, the SDK does not
  refresh that session again, and the session ends normally. The SDK records
  this in the new optional stored session field `refreshCeilingExpiresAt`.
  Your session store must persist it with the rest of the record; never set it
  yourself.
- `resolveSession` validates outside your store's exclusive section by default,
  and concurrent requests for one session share one validation. Pass
  `exclusiveValidation: true` for the earlier serialized behavior.
- Generated types follow the current API reference: payment event `source`
  adds `api`; the gateway status operation accepts an optional human
  authorization header; the embedded start carries an optional `approval_tap`;
  webhook endpoints and token metadata carry an optional `description`.

## @xkova/sdk 0.1.0-alpha.15 (2026-11-14)

Treasury transfer list pages are typed correctly. `TreasuryTransferList`
declares a required `data` array of `TreasuryTransfer` rows with the existing
`next_cursor` and `has_more` fields, so array callbacks on
`treasury.listTransfers` results infer the transfer row type without casts. The
request, the response on the wire and pagination are unchanged. The browser
companion remains `0.1.0-alpha.12`.

## @xkova/sdk 0.1.0-alpha.14 (2026-11-11)

The gateway certificate operation declares its documented `409 Conflict`
response, returned when the certificate changes concurrently. This corrects the
generated response declaration only; the request and response fields are
unchanged. The browser companion remains `0.1.0-alpha.12`.

## @xkova/sdk 0.1.0-alpha.13 and @xkova/browser 0.1.0-alpha.12 (2026-11-09)

Both packages export `LIFECYCLES`, the lifecycle metadata for every API status
field, keyed by the status schema name in the API reference (for example
`PaymentStatus`, `OffRampRequestState`, `WalletProvisioningStatus`). Helpers
`statusOutcome`, `isTerminal`, `isSuccess`, `isProvisionalSuccess`, `isHalted`,
`isKnownStatus` and `statusPresentation` classify a status value. The SDK
terminal sets no longer include reserved values.

Response status fields are typed as `KnownStatus | (string & {})`: the known
values plus any other string, so a value a newer API adds still type checks
and code needs a default branch for it. Treat an unknown status as still in
progress.

Generated server SDK types add `available_actions` on payments, escrows,
funding and off-ramp requests, treasury transfers, tokenization operations,
corporate actions and account holders; the named status components; the
off-ramp `fiat_owed` state; and the documented error response headers. Handle
`fiat_owed` as money owed to the member, not as a failure.

Browser wait methods, including `waitForWalletReadiness`, reject with code
`operation_halted` as soon as the operation reaches a halted status that needs
an outside action, instead of waiting until their deadline.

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
