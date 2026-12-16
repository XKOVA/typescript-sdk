# @xkova/sdk

TypeScript client for the XKOVA API. Use it on your server to manage account
holders, wallets, payments, tokenization, and other customer resources.

## Install

```bash
npm install @xkova/sdk@alpha
```

Requires Node.js 22 or newer. Keep this package and your API keys on the server.

For a web application with signed-in account holders, use the included
`@xkova/sdk/member-bff` helper to manage sessions in your backend for frontend
(BFF). The optional `@xkova/browser` package calls that BFF from the browser.

## Create a client

```ts
import { XKOVAClient } from '@xkova/sdk';

const xkova = XKOVAClient.forTenant({
  baseUrl: 'https://sandbox-api.xkova.com',
  apiKey: process.env.XKOVA_API_KEY!,
  timeoutMs: 10_000,
});

const chains = await xkova.chains.listAvailable();
const assets = await xkova.workspaceTokens.list();
```

Create one client per workspace API key. The key determines the tenant,
workspace, and environment. You can pass an API origin or a URL ending in `/v1`.
Failed API requests throw `XKOVAApiError`.

A tenant client sends only the API key credentials. It adds a member,
account-holder or workforce identity header only when you call a method that
takes an explicit member or workforce context. For a server principal that must
never act for a person, such as a relay, pass `tenantOnly: true`: the client then
refuses, before sending, any call that would carry one of
`XKOVA_IDENTITY_HEADERS`.

```ts
const relay = XKOVAClient.forTenant({
  baseUrl: 'https://sandbox-api.xkova.com',
  apiKey: process.env.XKOVA_RELAY_API_KEY!,
  tenantOnly: true,
});
```

## Production request signing

Production writes require your bearer API key and an active signing credential
registered to the same API principal. Supply the credential ID, algorithm, and
a callback to your key provider:

```ts
import { XKOVAClient, type XKOVARequestSignInput } from '@xkova/sdk';

async function signWithCustomerKey(input: XKOVARequestSignInput): Promise<Uint8Array> {
  // Adapt this call to your KMS or HSM. Return signature bytes, not base64 text.
  return customerKeyProvider.sign(input);
}

const production = XKOVAClient.forTenant({
  baseUrl: 'https://api.xkova.com',
  apiKey: process.env.XKOVA_API_KEY!,
  requestSigner: {
    credentialId: process.env.XKOVA_SIGNING_CREDENTIAL_ID!,
    algorithm: 'ecdsa-p256-sha256',
    sign: signWithCustomerKey,
  },
});
```

The private key stays with your key provider. The callback must return:

| Algorithm           | Signature format                                       |
| ------------------- | ------------------------------------------------------ |
| `ecdsa-p256-sha256` | 64-byte IEEE P1363                                     |
| `ed25519`           | 64 bytes                                               |
| `rsa-pss-sha256`    | RSA-PSS with SHA-256, MGF1 SHA-256, and a 32-byte salt |

The optional `lifetimeSeconds` accepts an integer from 30 to 60; the default is 45. The registered credential determines the algorithm. XKOVA omits the RFC
9421 `alg` parameter because that RFC has no `rsa-pss-sha256` identifier.

The SDK sets `Signature-Input` and `Signature` using RFC 9421. Requests with a
body also receive an RFC 9530 SHA-256 `Content-Digest`. The signature covers the
destination, path, query, authorization, body metadata, idempotency key, and
XKOVA routing and member headers. The SDK serializes the body once, so it signs
the same bytes it sends.

Send signed requests to the configured public API origin. A proxy that changes
the `Host` authority will cause signature verification to fail.

A production write fails before sending if no signer is configured. Production
reads use bearer authentication. Sandbox requests need the API key; sandbox
writes are signed only when you configure `requestSigner`.

Each call gets a fresh nonce and signature. To retry a write, call the method
again with the same idempotency key and unchanged input. Manage signing
credentials in the Console.

Key rotation requires proof of possession of the successor key. Activation
allows five minutes of overlap with the previous key. Each credential can have
one live successor; either key can be revoked immediately.

## Typed resources

### Customer workforce applications

Use `@xkova/sdk/workforce-bff` on a confidential server for an institution's
staff application. It is separate from member login and Console operator
sessions. The Console administrator first registers an exact issuer, audience,
JWKS endpoint, application origins/callbacks and dedicated workspace API
principal. They explicitly admit each immutable provider subject to an existing
staff membership with narrowed roles and assigned resources. Email and provider
groups never grant authority. A transport key cannot admit its own users.

```ts
import { XKOVAWorkforceBffClient } from '@xkova/sdk/workforce-bff';

const workforce = new XKOVAWorkforceBffClient({
  baseUrl: 'https://sandbox-api.xkova.com',
  apiKey: process.env.XKOVA_WORKFORCE_API_KEY!,
  workforceKey: process.env.XKOVA_WORKFORCE_KEY!,
});
```

Use separate encrypted durable transaction/session stores implementing
`XKOVAWorkforceStore`. Each write must commit independently of a later callback
error. Serialize each reference across replicas, and make `replace` fail when
the record is absent. The included PostgreSQL adapter demonstrates this contract.
Use a distinct namespace from member sessions. Keep session material, provider
proofs, PKCE verifiers and refresh attempts on the server.

`beginAuthorization` returns the registered provider endpoint, audience, nonce,
PKCE challenge and policy. Use a short-lived HttpOnly flow cookie for its state.
Your BFF exchanges the real provider code and verifies its signature, issuer,
audience, nonce and PKCE through `completeAuthorizationCallback`. XKOVA performs
its own registered-provider verification before issuing the workforce session.
An uncertain provider exchange cannot redeem the code again. A staged proof can
recover the same API exchange attempt. A provider token's actual expiry bounds
the session; refreshing XKOVA credentials does not refresh upstream identity.

Read only `projectXKOVAWorkforceSession` into browser UI. Resolve resource access
per request with `resolveResources({ reference, sessionStore, browserOrigin })`.
The browser's Origin and session-bound CSRF proof must be checked before writes.
The BFF pins its registered origin, workforce application and resolved human
session. Roles/scopes/resources are intersected by the API, never combined with
the transport principal's authority. A member credential cannot supply workforce
authority, and workforce sessions cannot enter Console operator routes.

For `human_authorization_required`, preserve the exact request, body, origin and
idempotency key in a private review record. Use `inspectAction` and
`beginActionProof` for its exact `authorization_token`. Show the returned review
before starting real fresh provider authentication with the returned nonce and
qualified assurance policy. Validate the provider callback's own state, PKCE,
issuer, audience, nonce and current subject; require fresh authentication rather
than accepting a cached login. Submit the real token with `completeActionProof`.
Keep its short-lived grant server-side and pass it as `actionGrant` to
`resolveResources` for only the unchanged frozen request. A grant never approves
another request or replaces independent Safe signatures/quorum. These methods
do not automatically retry an action or an uncertain proof completion.

### Durable workforce requests

Server alpha.11 adds `resources.requests.reserve()` and
`resources.requests.receipt()` to the result of `resolveResources`. It requires
the matching API release. Earlier server versions do not expose these methods.

For a delegated creation or governed mutation, persist one random idempotency
key and the exact intended operation, body, resource and query on your server.
Reserve that material before submitting the mutation. Preserve the returned
`request_id`, then pass it as `requestId` when resolving resources for that same
mutation, together with its fresh `actionGrant`. A reservation is neither
authorization nor permission to replay a write. The API rechecks the current
person, application, workspace, delegation, resource access and exact material.

If the response is lost, read that request's receipt. `unresolved` is not a retry
instruction. `no_effect` means that this request created no execution draft;
audit and governance records can still exist. `accepted` establishes the local
result, not a successful provider operation or confirmed settlement. Preserve
the same request while deliberately completing its pinned approval with fresh
action proof; never automatically resubmit financial POSTs.

Creation delegation is an explicit Console policy, disabled by default. Creating
a vault or token does not assign it to the workforce admission. A Console
administrator must assign the returned resource normally, followed by a new
workforce login before ordinary reads. Token deployment receipts identify the
`customer_token`; follow its normal lifecycle. The generic operation reader does
not expose internal deployment operations.

`logoutSession` durably blocks the local session before retiring it at XKOVA.
Retry only that same logout if the network result is uncertain. It does not
promise a global logout at the external provider. No request may fall back to a
machine principal after workforce authentication fails.

The workforce `wallets` resource starts wallet setup and transaction signing
on XKOVA’s hosted signing page. Open the returned launch URL in a popup from
the user’s click. Save the hosted action ID and use `hostedStatus` to resume
after a closed window or timeout. Use `register` or `completeHostedSignature`
with the ID after XKOVA reports `signed`. Preserve the one-use human proof
required by each endpoint. Signatures, wallet provisioning and blockchain
operations stay inside XKOVA. A signed result is separate from quorum and
settlement.

Workforce session staff IDs and assigned treasury/token IDs use the API's
canonical 22-character base62 bodies (`stf_`, `vlt_`, `ctk_`). Preserve these
opaque values exactly. Server SDK alpha.9 fixes alpha.8's incorrect rejection
of these API responses. The separate enrollment typed-data UUID strings must
also remain unchanged; they are not the session's public resource IDs.

Call resource methods with typed inputs:

```ts
const quote = await xkova.payments.quote(
  {
    account_holder_id: 'ah_...',
    from_wallet_id: 'wlt_...',
    to_address: '0x...',
    token_deployment_id: '...',
    gross_amount: '25.00',
  },
  { idempotencyKey: crypto.randomUUID() },
);

const contacts = await xkova.contacts.list({ limit: 25 });
const paymentRequests = await xkova.paymentRequests.list({ limit: 25 });
```

Writes accept an optional caller-provided `idempotencyKey`. Reuse the same key when retrying the same logical request. If omitted, the SDK generates a new key for that individual call.

Optional mutation queries follow the existing mutation options. For contact
search, pass the returned cursor to fetch another page; each page is a distinct
request, so use a new idempotency key or leave the options undefined:

```ts
const matches = await xkova.contacts.search(
  { account_holder_id: holderId, email: contactEmail },
  undefined,
  { cursor: nextCursor, limit: 25 },
);
```

Signer removal accepts its explicit acknowledgement as the fourth argument:

```ts
await xkova.treasury.deleteSigner(
  vaultId,
  signerStaffId,
  { idempotencyKey: crypto.randomUUID() },
  { acknowledged_unsafe: true },
);
```

Set that flag only after reviewing the reduced lost-key safety buffer. Omission
keeps the API's normal safety check; the SDK never selects acknowledgement.
The API's minimum threshold, human authorization, current signer authority and
other controls still apply.

Optional bodies for webhook secret rotation, token pause/unpause and access
registry disable follow the existing mutation options as a third argument:

```ts
await xkova.webhooks.rotateSecret(
  endpointId,
  { idempotencyKey: crypto.randomUUID() },
  { overlap_sec: 120 },
);
```

Omitting that body keeps the API's default behavior. If a token operation's
body includes `idempotencyKey`, keep it equal to the mutation option's key.

Account-holder `self` methods require a member session and its application's
publishable key. Load both from your BFF's session store. These methods act on
the signed-in account holder; browser input cannot select a different person:

```ts
const balance = await xkova.accountHolders.selfBalance({
  memberSessionId: session.sessionId,
  memberAuthPublishableKey: session.applicationData.memberAuthPublishableKey,
});
```

`selfBalance` can return a partial answer. A chain not known right now has no
entries in `balances` and a null `through_block` in `data_freshness`, so check
that before treating a missing token as zero or adding balances together.

## Register a Hosted Auth application

Hosted Auth provides an optional XKOVA-hosted sign-in flow. Register an
application against an existing API principal in the same workspace, then add
its exact origin and callback URL:

```ts
const application = await xkova.tenant.createHostedApplication({
  api_key_id: 'key_1A2b3C4d5E6f7G8h9I0jK1',
  name: 'Acme Member App',
  enrollment_mode: 'invite_only',
  is_default: true,
});

await xkova.tenant.createAllowedOrigin({
  application_id: application.id,
  origin: 'https://app.example.com',
});

await xkova.tenant.createRedirectUrl({
  application_id: application.id,
  purpose: 'authorization_result',
  url: 'https://app.example.com/api/auth/callback',
});

const applications = await xkova.tenant.listMemberAuthApplications();
await xkova.tenant.updateHostedApplication(application.id, {
  enrollment_mode: 'open',
});
await xkova.tenant.disableHostedApplication(application.id);
```

The response includes a publishable key that identifies the application. It is
not a secret and grants no authority on its own. You control the name,
enrollment policy, default selection, allowed origins, callbacks, and enabled
state. XKOVA manages the Hosted identity provider.

## Member BFF integration

Use `@xkova/sdk/member-bff` to manage account-holder authentication and sessions:

```ts
import { XKOVAMemberBffClient, serializeXKOVAMemberSessionCookie } from '@xkova/sdk/member-bff';

const memberAuth = new XKOVAMemberBffClient({
  baseUrl: process.env.XKOVA_API_URL!,
  apiKey: process.env.XKOVA_API_KEY!,
  publishableKey: process.env.XKOVA_PUBLISHABLE_KEY!,
  requestSigner,
});

const start = await memberAuth.beginHostedAuthorization({
  browserOrigin: 'https://app.example.com',
  redirectUri: 'https://app.example.com/api/auth/callback',
  transactionStore,
});

// Redirect only to start.authorizationUrl. Store start.state in the
// short-lived SameSite=Lax flow cookie, then recover it at callback.
const established = await memberAuth.completeHostedAuthorization({
  callbackUrl: request.url,
  expectedState: flowCookieState,
  transactionStore,
  sessionStore,
  applicationData: {},
});
```

For your own OIDC provider, use `beginAuthorization` and
`completeAuthorizationCallback`. Your BFF exchanges the provider's authorization
code unless your integration explicitly assigns that exchange to XKOVA. Both
sign-in paths use the same XKOVA session and store contracts.

### Local development

The SDK accepts HTTP API URLs, browser origins, callbacks, and storage URLs on
`localhost` and `127.0.0.1`. Remote hosts require HTTPS. Register each origin
and callback with its exact scheme, host, port, and path. These two local hosts
are distinct origins; cookies and browser storage are not shared between them.

For local passkeys, serve the authentication page on `localhost` and use
`localhost` as its relying-party ID. An IP address cannot be a passkey
relying-party ID. Keep API keys and member sessions in your BFF, including
during local development.

### Stores and callback recovery

The helper creates state, nonce, and PKCE values, validates callbacks, exchanges
proofs, and manages session refresh and logout. Implement its session,
authorization-transaction, and direct proof-exchange store contracts in your
own database. It does not include a web framework or database adapter.

`runExclusive` is an exclusivity boundary, not an all-or-nothing SQL
transaction. Every awaited `put`, `replace` and `delete` must commit before
returning, and remain committed if later callback work throws. Wrapping the
whole callback in a rollback transaction can erase a staged proof after its
one-time provider code was consumed. The same rule protects refresh-attempt
checkpoints. Reconcile an uncertain write acknowledgement using the exact
record and attempt identity, rather than starting a new operation.

The package includes [a PostgreSQL checkpoint-store example](examples/postgres-checkpoint-store.mjs)
and its [application-owned table definition](examples/postgres-checkpoints.sql).
Install `pg` in your backend and apply the table definition through your own
migration process. Instantiate separate stores with namespaces such as
`authorization`, `sessions` and `exchange`, one shared pool and an existing
32-byte application encryption key. The example uses session advisory locks
across replicas, independent autocommit checkpoints, authenticated encryption
bound to namespace/reference, exact replacement without upsert, and connection
discard when lock release is uncertain. Do not use a transaction-pooling proxy
for session locks. Own key rotation, pool deadlines and expired-record cleanup
in your application; do not log records or encryption material.

Authorization, Account Center, and action transactions expire within ten
minutes of starting the request, or at the server's expiry if sooner. Late,
expired, or excessively long-lived responses are rejected. Keep your BFF's
clock synchronized so it can validate these deadlines.

After your authorization store persists `stagedProviderExchange`, repeating
the same callback reuses the stored proof, exchange attempt, and session
reference. It does not redeem the provider code again. Keep completed records
until their expiry so a lost response or store acknowledgement can recover the
session that was already created.

Before that record is stored, a lost provider response or store acknowledgement
may cause another call to `exchangeProviderCode`. Your provider adapter must
resolve that uncertainty or reject the attempt and start a new authorization
transaction. For later recoverable failures, preserve the flow cookie and
transaction. `XKOVAMemberAuthorizationTerminalError` means the transaction
cannot continue.

Recovery records bind the API origin, principal, and application. A shared store
can serve several applications, but one client cannot resume another's records.

If `exchangeProviderCode` returns a separate `nonceToken`, validate its JOSE
signature, issuer, audience, algorithm, expiry, and nonce first. The helper only
compares its nonce claim; XKOVA cannot validate a token it never receives.

To exchange a proof without a browser callback, call `establishSession` with an
`XKOVAMemberProofExchangeTransactionStore`, a session store, and a stable
`exchangeId`. Persist that ID before the first attempt and reuse it on retries.
The store serializes attempts and preserves the exchange and session references.

### Enroll an external identity-provider member

For a registered OIDC connection, the confidential backend can call
`memberAuth.enrollExternalMember({ externalSub, applicationConfigVersion,
idempotencyKey })`. Use the exact opaque subject from a fully verified provider
proof, the final read-back application configuration version, and one persisted
operation key. Never link by email. The API derives issuer namespace, tenant,
workspace and application from the registered connection and its bound
`member_auth` API principal. The header selector and body selector must match.
An existing issuer/subject membership is returned without replacing its identity,
status or wallet bindings. A held or closed member remains held or closed.

Enrollment creates or finds a membership, not an authenticated session or wallet.
The normal nonce-bound provider-proof exchange remains required. For callback
flows use `completeAuthorizationCallback`'s optional `ensureMemberEnrollment`
hook. It runs after the one-time provider proof is durably staged, with a stable
`idempotencyKey` preserved across retries. Verify the staged proof's signature,
issuer, audience, algorithm, expiry and nonce, then call `enrollExternalMember`
with its exact `sub`. Return that result from the hook. The helper checks that
the resulting authenticated session resolves to the enrolled account holder.
Do not put a fallible enrollment call inside `exchangeProviderCode`, before
the provider result has been staged. A version conflict requires reviewing the
changed registration and starting a new authorization flow, not blind retries.

```ts
const completion = await memberAuth.completeAuthorizationCallback({
  ...callbackInput,
  ensureMemberEnrollment: async ({ proofToken, idempotencyKey }) => {
    // This application function performs full JOSE and exact nonce validation.
    const verified = await verifyRegisteredProviderProof(proofToken);
    return memberAuth.enrollExternalMember({
      externalSub: verified.sub,
      applicationConfigVersion: registration.config_version,
      idempotencyKey,
    });
  },
});
```

The verifier and `registration` are application prerequisites in this example,
not SDK-provided provider validation or discovery functions. The public endpoint
is `POST /v1/member-auth/enrollments`; it accepts no caller-selected account
holder, tenant, issuer namespace, email or permissions. Enrollment alone never
qualifies fresh action assurance, signing authority or settlement.

### Account Center and action callbacks

Direct Account Center starts accept `security`, `sessions`, or
`wallet_readiness`. Resource-bound actions start through the member action
flow; their shared callback result may contain the `action` intent. Refresh
preserves the session ID, account holder, and provider subject. A changed
identity is rejected before replacing stored credentials, including when
separate session validation is disabled for an immediate business request.

Account Center accepts a same-origin `applicationReturnUri` and preserves it
through successful callback recovery. Member actions separately accept
`applicationReviewUri` for cancellation or expiry and `applicationReturnUri`
for the signing-completion destination. The exact resource and review location
stay in the confidential transaction. Callback query parameters cannot override
them. Terminal errors expose a stored review location only after validating the
client fingerprint and exact callback; missing transactions have no trusted
return location. They must use a neutral result screen, not guess an action.

Use `xkovaMemberFlowCookieName(prefix, state)` when setting the short-lived
HttpOnly Lax cookie and `readXKOVAMemberCallbackFlow()` when receiving the callback.
Each ceremony gets a distinct cookie, so concurrent tabs do not replace one
another's binding. Clear only the returned `cookieName` on completion or a
terminal error. Preserve both the cookie and durable transaction after a
recoverable failure. Never clear the ordinary application-session cookie just
because an action failed. These helpers do not themselves persist unfinished
form input or deduplicate business-resource creation.

### Save and recover a payment review

Use `resolveActionIntents({ reference, sessionStore, intentStore })` to preserve
a review across reloads and authentication steps. The manager is bound to the
principal, application, member, and opaque application session. Its `create()`
stores a frozen typed payment, escrow, or payment-request approval plus reviewed
form fields and an exact same-origin review URI. It creates no business resource.
`read()` restores that review. Explicit `prepare()` serializes across replicas,
uses one stable creation idempotency key, and persists the resulting resource.
An ambiguous create/store acknowledgement can retry the identical request with
that same key. A changed request is a conflict, not a replacement. Signing and
execution remain separate, freshly authorized operations.

Generate the public review reference once with `createMemberActionReference()`
from `@xkova/browser`. It contains a six-byte millisecond creation time and 26
random bytes, encoded as 43 base64url characters. It grants no authority. The
server enforces one-hour expiry and at most five minutes of future clock skew.
Even after complete store loss, the same old reference cannot restart after the
API's 24-hour idempotency window. The store must encrypt review payloads at rest,
serialize each reference across replicas, and retain records through
`retainUntil` (the application session), not just the shorter review expiry.
Expired references return 410. Unknown or differently bound reviews return 404.
Do not silently create a new reference after either result; ask the person to
check activity and explicitly start a separate review.

### Authorize an action

For payment, escrow, or member approval signing, use
`beginMemberAction()` and `completeMemberAction()` from the BFF helper. The
begin result selects the registered method: a Hosted application redirects to
the branded Account Center passkey ceremony. Your own OIDC integration receives
the required issuer, audience, nonce, maximum authentication age, ACR, and AMR
requirements for a fresh provider proof. Completion exchanges the one-use
result into `signingExchangeCode` and `signingUrl`. The BFF redirects the
browser to `/api/member-action/exchange` on the returned signing URL's trusted
XKOVA origin, passing the one-use code as `code`. XKOVA's controlled signing
surface exchanges it server-side and sets its own HttpOnly signing-session
cookie. The tenant BFF does not exchange or store that signing session. Keep
the redirect response uncached, use `Referrer-Policy: no-referrer`, and never
place the exchange code, member session, provider proof, or wallet signing
credentials in browser-accessible storage.

### Show the action in the XKOVA panel on your page (opt-in)

Pass `presentation: 'embedded'` (and, if you want it, `includeStepPlan: true`)
to `beginMemberAction()` to ask for the XKOVA member panel instead of the
redirect. It is granted only when the member application has Embedded
Presentation enabled in the Console, `browserOrigin` is one of its Embedding
Origins, and the member signed in through XKOVA Hosted Auth without needing a
fresh sign-in.

```ts
const started = await memberAuth.beginMemberAction({ ...input, presentation: 'embedded' });
if (started.presentation === 'embedded') return Response.json({ drawer: started.drawer });
return Response.json({ authorization_url: started.authorizationUrl }); // redirect as today
```

- Granted: `presentation: 'embedded'` with a `drawer` target (the panel entry
  address, a per-action nonce, the two XKOVA frame origins, and your resource).
  It carries no credential; return it to your page unchanged and pass it to
  `openXKOVAMemberAction({ target })` from `@xkova/browser/drawer`. No callback
  arrives for it, so the SDK removes the stored callback transaction, and your
  BFF never receives an Account Center result or a signing exchange code.
  `drawer.approvalTap` is `'frame'` only when XKOVA permits the member's
  approval passkey tap inside the panel for this action. The panel then takes
  the tap itself only on browsers that report whether it is covered (Chrome,
  Edge and other Chromium browsers) and only while the whole review is fully
  shown; Firefox, Safari, iPhone and iPad browsers use the small XKOVA window.
  Pass it through unchanged.
- Not granted: the usual redirect start with `presentation: 'redirect'` and a
  `presentationReason` (`embedding_disabled`, `origin_not_embeddable`,
  `institution_login` or `sign_in_required`). Redirect to `authorizationUrl`
  as before.
- Without `presentation` the request and the result are exactly as before, and
  the result type is unchanged.

If the page reports `redirect_required`, begin the action again with
`presentation: 'redirect'`. In every case, read the resource through your BFF
afterwards; a completed panel means the signature was submitted, not settled.
Allow both frame origins in your page's Content-Security-Policy `frame-src`.

### Confirm actions on your own page (developer and bank experiences)

An application set to the developer or bank experience in the Console confirms
member actions on your page with one passkey tap and no XKOVA window. The
passkey belongs to your registered site address (its exact host), and XKOVA
verifies it against the frozen review. `getExperience()` reads the experience,
site address and tenant branding with the BFF's API key; pass `branding`
unchanged to `@xkova/browser/in-page`.

```ts
const started = await memberAuth.beginMemberAction({ ...input, presentation: 'in_page' });
await flowStore.put(flowReference, { actionId: started.actionId, confirmation: started.confirmation });
return Response.json(projectXKOVAInPageStart(started)); // review, confirmation and signing frame, no tokens
```

- Every in-page start also returns `signingFrame` (frame id, message nonce,
  frame address and origin; no credential). Send it to the page, which adds
  the hidden XKOVA signing frame with `prepareXKOVAHiddenSigning` from
  `@xkova/browser/in-page` before the member confirms. The frame creates its
  own key and reports only the key's thumbprint; your page sends it to your
  BFF, and your BFF passes it as `frameKeyThumbprint` (not a secret). XKOVA
  records it once for the action and the member's confirmation commits to
  it, so only that frame can sign: a copied confirmation answer, frame id or
  nonce is useless to anyone else.
- `confirmation.passkeyStatus === 'ready'`: call
  `getInPageConfirmationOptions({ actionId, frameKeyThumbprint })` for the
  passkey request, send the browser `projectXKOVAInPageConfirmation(result)`,
  and confirm with `confirmInPageAction({ actionId, ceremonyToken: result.ceremonyToken,
  credential, sessionReference, sessionStore })`.
- `confirmation.passkeyStatus === 'enrolment_required'` (first payment, your
  own sign-in): call `beginPasskeyEnrolment({ purpose: 'first_action' })`,
  then `completePasskeyEnrolment(...)`, then
  `getInPageConfirmationOptions({ actionId, frameKeyThumbprint })` and
  confirm. XKOVA requires a recent sign-in through your login to add a
  passkey and refuses with `member_passkey_enrolment_reauth_required`
  otherwise. Use `purpose: 'recovery_session'` after the member signs in again
  to replace a lost passkey; the old one stops working and the member is
  emailed a notice.
- `confirmation.kind === 'institution_step_up'` (bank experience with the
  institution's own confirmation): call
  `getInPageStepUpNonce({ sessionReference, sessionStore, actionId, frameKeyThumbprint })`
  for the ID token
  nonce, request the institution provider with that nonce and the returned
  issuer, audience, state and code challenge, then call
  `completeInPageStepUp({ sessionReference, sessionStore, actionId, idToken, state, codeVerifier })`.
  `codeVerifier` is required.

Confirmation returns a signing target (`frameId`, `nonce`, `frameUrl`,
`frameOrigin`, `expiresAt`) for the same frame. It carries no credential:
return it to the page for the prepared frame's `run`, allow `frameOrigin` in
`frame-src`, and read the resource through your BFF afterwards.

The frame key binding does not protect against your own page being hostile
when the member confirms: in-page mode trusts your site for the ceremony,
as it already trusts it to show the review. `cancelInPageAction` ends an action
before confirmation.

XKOVA hosted sign-in inside your page (Path 2) uses `startInPageSignIn`,
`verifyInPageSignInCode` and `completeInPagePasskeySetup` for a new member or a
recovery, and `beginPasskeySignIn` with `completePasskeySignIn` for a returning
member. Both completions write the member session to your session store under a
new reference; set your Strict session cookie to `result.reference`.

Ceremony tokens, flow tokens and the step-up `codeVerifier` are BFF material.
Keep them in a server-side record keyed to the browser's session or flow cookie
and send the browser only the `project*` views. Call
`assertXKOVAMemberMutation` first in every route that changes state (exact
Origin plus a CSRF token bound to the session or flow reference), and return
`classifyXKOVAMemberExperienceError(error)` to the page instead of API text.
In a sandbox workspace the site address may be `http://localhost:<port>`;
`127.0.0.1` and other IP addresses are refused because passkeys need a domain
name.

### Call resources for the signed-in member

Validate the browser's exact Origin and session-bound CSRF token in your BFF
before handling a mutation. Resolve the session for each request:

```ts
const resolved = await memberAuth.resolveResources({ reference, sessionStore });
if (!resolved) return new Response('Sign in required', { status: 401 });
const readiness = await resolved.resources.self.walletReadiness();
const security = await resolved.resources.self.actionReadiness();
const payment = await resolved.resources.payments.retrieve('pay_...');
```

`self.walletReadiness()` returns `wallets`, one `chains` entry per wallet, and
an aggregate `status`. Before an action on one chain, check that chain's entry:

```ts
const ready = readiness.chains.some((entry) => entry.chain.ref === '43113' && entry.ready);
```

The aggregate `status` reads `provisioning` whenever monitoring on any one chain
lags, and returns to `ready` by itself, so do not gate a single-chain action on
it. Readiness is a point-in-time read: re-read while the entry is not ready. The
action re-checks its own wallet and can return `wallet_monitoring_not_ready`
(HTTP 503 with `Retry-After`); retry after the delay. Relay `chains` to the
browser if it uses `waitForChainWalletReadiness`.

`self.actionReadiness()` reports passkey enrollment, recovery steps, or OIDC
setup without calling the provider or creating an action. Refresh it after
Account Center or credential changes. `requires_fresh_proof` stays true and
`provider_status` is `not_checked`: readiness describes setup, not approval or
provider health. Ownership, policy, quorum, and settlement still need their
own checks. A failed read must not enable an action.

A customer-OIDC member session cannot outlive the provider ID token that
created it, and refresh cannot extend it. When it ends, refresh returns HTTP
401 `member_auth_session_revoked`, and `resolveSession` and `resolveResources`
delete the stored record and return `null`: send the member back to provider
sign-in. After one refresh that does not move `expiresAt` later, the SDK
records `refreshCeilingExpiresAt` on the stored record and does not refresh
again while that expiry stands, so the last refresh window does not refresh
on every request; store the field with the rest of the record.
`XKOVAWorkforceBffClient` does the same when the absolute session limit caps
the expiry. Cap your own application session and cookie at the XKOVA session's
`expiresAt`. To classify an error, use `isXKOVAMemberSessionTerminalError(error)`
instead of matching text; the SDK raises `XKOVAMemberSessionEndedError` if XKOVA
reports a session with no time left.

```ts
import { isXKOVAMemberSessionTerminalError } from '@xkova/sdk/member-bff';

try {
  await memberAuth.refresh(stored.refreshToken, { attemptId });
} catch (error) {
  if (isXKOVAMemberSessionTerminalError(error)) return redirectToSignIn();
  throw error;
}
```

By default the exact-session validation runs outside your store's exclusive
section, and concurrent requests for one reference share one in-flight
validation; the section is held only to refresh or update the stored record.
Pass `exclusiveValidation: true` to validate while holding it, and
`refreshSkewSeconds` (default 60) to `resolveResources` or `resolveSession` to
refresh earlier. `XKOVAWorkforceBffClient.resolveSession` and
`resolveResources` accept the same `exclusiveValidation` option.

`resolveResources` refreshes and validates the session, then binds every call
to its principal, application, and account holder. It rejects conflicting
session headers and actor overrides before sending. Resolve it for each BFF
request; do not cache it or send it to the browser. API scopes, roles, ownership,
revocation, and fresh authorization checks still apply.

Business requests use `no-store` and reject redirects so credentials cannot
follow a redirect. Network failures preserve the application session. Reuse the
original idempotency key when reconciling an uncertain write.

`resolved.resources.self.profile()` returns the current member's profile,
including email and name. These fields are display metadata, not authentication
proof. Read the profile when displaying it instead of caching it in the session.

`resolved.resources.self.verification()` returns the member's verification
requirements and sessions through the public self-verification operation.
`resolved.resources.self.uploadAvatar(image)` performs presign, object upload,
confirmation, and refreshed avatar lookup. Pass a nonempty PNG, JPEG, WebP, or GIF
`Blob` of at most 5 MiB. Storage receives only the image bytes and their content
headers, never bearer credentials, request signatures, member context, or cookies.
The helper rejects redirects, expired capabilities, URL credentials, and non-HTTPS
storage URLs (HTTP on `localhost` or `127.0.0.1` is permitted for local development). It does not
retry an upload. `XKOVAUploadError` identifies the object-storage stage without
exposing the signed URL; API failures retain `XKOVAApiError` metadata.

`resolved.resources.self.beginHostedTokenTransfer(id, origin)` returns a one-use
XKOVA signing page URL for an existing holder token transfer owned by the
current member, for the registered application origin.
`resolved.resources.self.hostedTokenTransferStatus(id, origin)` reads that
transfer's saved signing status; read it before continuing a saved request.

In sandbox, `resolved.resources.self.sandboxBankingContext()` returns the
member's simulated bank account and funding references. Keep them server-side
and pass them to the funding and off-ramp methods. This read creates no accounts
and moves no money. It rejects a mismatched tenant and returns 404 in production.

### Session storage and cookies

Your application owns the routes, identity-provider integration, database,
deployment, and store encryption. Authorization and proof-exchange records can
contain provider proofs; protect them like refresh credentials. Serialize
refresh and logout for each session reference across all BFF instances.

Durable application cookies use the host-only `__Host-` prefix, `Secure`, `HttpOnly`, `Path=/`, and `SameSite=Strict`. A separate short-lived `SameSite=Lax` flow cookie is available only for OAuth or OIDC callback state. Do not send the API key, provider proof, XKOVA session ID, refresh token, or provider credentials to browser SDK code.

The publishable key is a non-secret application registration identifier. It grants no member or tenant authority by itself. The registered application pins tenant, workspace, environment, provider kind, issuer, audience, origins, redirects, and session policy, and must also match the authenticated workspace principal.

### Recover an existing member payment

Read recovery state through the resolved member resources:

```ts
const recovery = await resolved.resources.payments.recovery(paymentId);
// Call only after the member confirms cancellation in your app.
if (recovery.can_cancel) {
  await resolved.resources.payments.cancelForMember(paymentId);
}
```

The API permits reads by the sender or recipient. Only the sender can cancel
or continue. The API principal needs `payment.read` and `payment.cancel`
permissions for these operations. Your BFF must validate the session, exact
Origin, and CSRF token before cancellation. Cancellation does not require a
passkey because it sends no value.

When `can_continue` is true, use `beginMemberAction()` with
`resourceType: 'payment'`, the existing `resourceId`, and `action: 'sign'`.
Complete fresh authorization through the registered provider. Keep the original
amount, recipient, fees, and deadline. Do not create a second payment or reuse
an expired signing credential. Recovery uses the payment ID, so a new valid
session for the same member can recover it without the original form draft.

`approval_expired` means the signing window has closed. It remains cancellable
until a signature has been accepted. After acceptance, `processing` disables
both actions. `cancelled`, `completed`, and `failed` are separate outcomes;
retain all three in history. These actions apply to payments; escrow
cancellation has its own authorization and settlement rules.

Availability can change between a read and a click. After a conflict or an
uncertain cancellation response, read recovery state again. Repeating an
already completed member cancellation returns the cancelled payment. Aborting
an HTTP request or cancelling an authorization ceremony does not cancel the
payment.

## Request cancellation and deadlines

Set `timeoutMs` on the client for a default request deadline. Mutation options and workflow polling also accept an `AbortSignal`:

```ts
const controller = new AbortController();

await xkova.payments.cancel('pay_...', {
  idempotencyKey: crypto.randomUUID(),
  signal: controller.signal,
});
```

The SDK does not automatically retry writes. Use `withRetry` with a stable idempotency key when retry behavior is appropriate for your application.

## Product enrollment

After a member accepts your displayed terms, call
`resources.self.acceptProductEnrollment(product, { terms_version })` from the
BFF. Select the product and terms version on your server. Read the saved result
with `resources.self.productEnrollment(product)` when the member returns.
Acceptance does not require an `Idempotency-Key` header. Repeating the same
acceptance preserves its timestamp. Changed terms or credit parameters with the
same product are rejected.

Sandbox applications can include `sandbox_credit: { token_deployment_id,
amount }` to issue a test-token welcome credit. Use an active dUSDC deployment.
The credit is issued once per member, workspace, and product, across application
registrations. The daily workspace budget is 1000 dUSDC. Keep amounts and token
selection in the BFF, and give each product a stable identifier.

For Hosted Auth, set `require_passkey: true` to hold activation and the credit
until the member has an active passkey and has acknowledged recovery codes.
`setup_required` means terms are saved and security setup remains incomplete.
Open Account Center with the `security` intent, then read the enrollment again
on return. The setup requirement is fixed when the enrollment is accepted.

Poll the enrollment after acceptance. `opening` means delivery is pending;
`active` means the credit has a successful receipt and an indexed balance.
`requires_review` needs operator investigation. Do not create another product
identifier to retry an uncertain credit. Credits do not debit bank accounts.

## Errors

`XKOVAApiError.retryAfter` preserves the upstream `Retry-After` header when
present. A BFF should forward valid retry guidance with the original status and
correlation ID. This is response metadata, not automatic mutation retry.

```ts
import { XKOVAApiError } from '@xkova/sdk/errors';

try {
  await xkova.payments.retrieve('pay_...');
} catch (error) {
  if (error instanceof XKOVAApiError) {
    console.error(error.code, error.correlationId);
  }
  throw error;
}
```

### Typed errors

`XKOVA_ERROR_CODES` lists every reviewed customer error code, and
`XKOVAErrorCode` is their union. `error.code` stays a `string`, because XKOVA
may add a code in a minor release. `hasErrorCode(error, code)` narrows the code.
Codes with a published details schema have typed guards that also check the
shape of `details` at runtime, so an application does not parse it by hand:

| Guard | Codes |
| --- | --- |
| `isSafeNonceBlocked` | `tokenization_safe_nonce_blocked`, `treasury_transfer_nonce_blocked` |
| `isHumanAuthorizationRequired` | `human_authorization_required` |
| `isStaffMpcProvisioningPending` | `staff_mpc_provisioning_pending` |
| `isWalletMonitoringNotReady` | `wallet_monitoring_not_ready` |
| `isStepUpRequired` | `step_up_required` (details are optional) |

`hasErrorDetails(error, code)` is the generic form. A guard returns `false`
when a required field is missing or has the wrong type; extra fields and new
enum values are accepted. `error.retryAfterSeconds` reads the `Retry-After`
header, then `details.retry_after_seconds`.

```ts
import { hasErrorCode, isSafeNonceBlocked, isWalletMonitoringNotReady } from '@xkova/sdk';

try {
  await xkova.tokenization.mint(tokenId, input);
} catch (error) {
  if (isSafeNonceBlocked(error)) {
    // Both nonce refusals share one details shape.
    return showBlockers(error.details.blocking_operations, error.details.blocking_transfers);
  }
  if (isWalletMonitoringNotReady(error)) return retryLater(error.retryAfterSeconds);
  if (hasErrorCode(error, 'idempotency_conflict')) return useNewIdempotencyKey();
  throw error;
}
```

## Treasury vaults and transfer proposals

Use `client.treasury` from a trusted backend with the workspace's explicitly
granted treasury scopes and roles. Discover the chain and eligible assets before
creating a vault or proposal. An existing same-chain vault retains its real
owner set and threshold.

```ts
import { isHeldApproval } from '@xkova/sdk';

const vaults = await xkova.treasury.listWallets();
const proposal = await xkova.treasury.getTransfer('trf_...');
const counterparties = await xkova.treasury.listCounterparties({ limit: 20 });
```

Vault and counterparty setup can return a governance hold. Check `isHeldApproval`
before reading entity fields. Keep the original request and idempotency key;
resume through normal policy after independently eligible approvers complete the
required approval. The SDK does not approve, sign or retry a held operation.

`draftTransfer` creates a proposal. `getTransfer` reads its frozen signing context
and current quorum.

Verify a signing payload before anyone signs it. XKOVA returns the EIP-712 typed
data and its digest (for a Safe transaction, `safe_tx_hash`). The supported
pattern is to recompute the digest locally from the returned typed data with a
standard EIP-712 library, for example `hashTypedData` from viem, and refuse to sign
when it differs. The SDK does not bundle a signing or hashing library, so your
application chooses and pins its own; restore decimal-string uint256 values to
`bigint` before hashing. Each eligible owner produces their own signature over that
exact Safe transaction. `submitTransferSignature` submits an existing signature;
it does not create a wallet or sign on anyone's behalf. `executeTransfer` retains
current role, signer, nonce, quorum and policy checks. A returned relay result is
not settlement; read the proposal until its actual confirmed or failed outcome.
After a timeout, reconcile the existing proposal before creating another one.

The API key's attributed staff ID is audit metadata, not a per-human session or
permission to bootstrap a staff wallet. This namespace does not expose Console
credentials, staff-wallet bootstrap credentials, or raw private-key material.
The supported workforce authentication and independent signer ceremonies remain
separate requirements for a complete customer treasury application.

## Webhooks and generated types

```ts
import { verifyWebhookSignature } from '@xkova/sdk/webhook';
import type { components, paths } from '@xkova/sdk/types';
```

Pass the raw request body to `verifyWebhookSignature`. Import request and response types from `@xkova/sdk/types`.

Every webhook event's `data` is typed. After the signature verifies, parse the
body as a `WebhookEvent`, a union discriminated on `type`:

```ts
import { verifyWebhookSignature, type WebhookEvent } from '@xkova/sdk/webhook';

const check = verifyWebhookSignature({ rawBody, header, secret });
if (!check.valid) throw new Error(check.reason);
const event = JSON.parse(rawBody) as WebhookEvent;
if (event.type === 'escrow.cancelled') {
  // event.data.reason is an EscrowCancelReason: approval_not_granted,
  // create_relay_failed, sender_cancelled or operator_cancelled.
}
```

`WebhookEventData<'payment.confirmed'>` names one event's data type. XKOVA may
add fields and enum values in a minor release, so enum fields accept any string
and data objects allow unknown fields; handle values you do not recognize.

Each `v1` signature must contain exactly 64 lowercase hexadecimal characters.
Malformed candidates are rejected without truncation; valid multiple-signature
rotation headers remain supported.

`tokenDeploy` submits once and observes the returned token until it is active.
Deployment operations cannot be read through the generic operation endpoint.
`tokenMint` waits for its exact mint operation to be confirmed before returning
the token. An already-active token does not establish mint success.
Cancellation, pending exhaustion, a failed operation, or an uncertain response
never causes these helpers to submit another mutation. Reconcile the retained
token or operation before deciding whether to retry explicitly.

When these helpers stop without success they throw `XKOVAWorkflowError`. Its
`outcome` is `failed` (a terminal status that is not success), `halted` (a
status such as `failed_resumable` or `paused` that needs an administrator
action), `unknown_status` (a value this release does not know) or `pending`
(the polling window ended). `lifecycle` and `status` name what was observed.

## Status values and lifecycles

Response status fields are typed `KnownStatus | (string & {})`. Editors still
suggest the known values, and the compiler asks you to handle a value a newer
API adds. Request inputs such as list filters and create bodies stay closed,
because the API rejects values it does not accept.

`LIFECYCLES` describes each public status field, keyed by the name of its status
schema in the API reference (`PaymentStatus`, `StatusCanonical`,
`CustomerTokenStatus`).
Use the helpers instead of hardcoding terminal or success sets:

```ts
import { isSuccess, isTerminal, statusOutcome, statusPresentation } from '@xkova/sdk';

const payment = await xkova.payments.retrieve('pay_...');
statusOutcome('PaymentStatus', payment.status); // 'succeeded' | 'failed' | 'halted' | 'in_progress' | 'unknown'
isTerminal('PaymentStatus', payment.status);
statusPresentation('PaymentStatus', payment.status)?.label; // 'Completed'
```

An unknown value is never success and never terminal; treat it as still in
progress and read the resource again. A success value can be provisional:
`isProvisionalSuccess('PaymentStatus', 'confirmed')` is true, because a chain
reorganization moves a confirmed payment to `reorg_detected`. `isHalted` marks
a non-terminal status that does not progress without an outside action.

Versioning policy: adding a status value is a minor release. Removing or
renaming a status value is a major release.

## Available actions

Payment, treasury transfer, approval request, tokenization operation,
compliance case, escrow, funding request, off-ramp request, corporate action
and account holder reads can include `available_actions`: the operator actions
the caller may take on that resource now, such as `payment_cancel`,
`payment_retry`, `treasury_transfer_execute`, `approval_attest`,
`tokenization_operation_cancel`, `case_close` or `fiat_payout_record`. XKOVA
computes the list from the resource's lifecycle state, the caller's
permissions and the action's preconditions, so render controls from it instead
of recomputing state rules. The list is advisory: every route still enforces
its own permission, step-up, human authorization and state checks, so a stale
list produces a refused request, never an unauthorized change. The field is
typed with the known values; new values may be added, so ignore a value you do
not know. Single resource reads carry it; most lists omit it. The value set
and each action's endpoint are in the `AvailableActions` schema of the API
reference.

The package also exposes `@xkova/sdk/rwa-verify` for offline RWA transparency proof verification and `@xkova/sdk/abi` for the documented customer contract ABIs.

## Compatibility and documentation

This release targets API namespace `/v1` and Node.js 22+. See the
[XKOVA documentation](https://docs.xkova.com) for API and workflow guides. The
installed declarations list the methods in your version. Use the Console for
staff administration, API-key management, and signing-key registration.

## Build with a coding assistant

Give your coding assistant the package-local [llms.txt](llms.txt), this README,
and the installed package declarations. The guide maps capabilities to resource
namespaces and explains authentication, production signing, member BFF stores,
idempotency, and settlement. It links the public customer OpenAPI and expanded
documentation. Installed declarations determine the methods available in your
version; live documentation may describe a newer release.

## Contributing

Run `pnpm check` from the source repository root before committing. The
[contributor guide](https://github.com/XKOVA/typescript-sdk/blob/main/CONTRIBUTING.md)
covers generated files, local pre-push checks, writing rules, and packaging.

## License

Copyright 2026 XKOVA LLC.

This package is licensed under the [Apache License, Version 2.0](LICENSE).
