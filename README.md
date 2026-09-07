# XKOVA TypeScript SDKs

Use XKOVA from a Node.js server or connect a browser application to your own
backend. Both packages are Apache-2.0 and are preparing their first release at
`0.1.0-alpha.1`.

| Package          | Runs in                                       | Start here                                  |
| ---------------- | --------------------------------------------- | ------------------------------------------- |
| `@xkova/sdk`     | Node.js 22+                                   | [Server guide](packages/sdk/README.md)      |
| `@xkova/browser` | The browser, calling your same-origin backend | [Browser guide](packages/browser/README.md) |

```sh
npm install @xkova/sdk@0.1.0-alpha.1
```

```ts
import { XKOVAClient } from '@xkova/sdk';

const apiKey = process.env.XKOVA_API_KEY;
if (!apiKey) throw new Error('XKOVA_API_KEY is required');

const client = XKOVAClient.forTenant({
  baseUrl: 'https://sandbox-api.xkova.com',
  apiKey,
});

const chains = await client.chains.listAvailable();
```

The install command will work after the alpha is published to npm. For now,
contributors can build and pack the source with the commands below.

The server guide covers production request signing, idempotency, pagination,
webhooks, account holders, payments, escrow, funding, tokenization, and RWA.
For an end-user application, use `@xkova/sdk/member-bff` on the server and
optionally `@xkova/browser` in the browser. Keep the API key and member sessions
on the server. Installing the browser client does not create your backend routes
or a session store.

Here, a member is a signed-in account holder. The package name `browser` identifies
where the client runs. Hosted Auth is one supported sign-in option; your own
registered identity provider can also be used.

The server SDK uses `viem` for offline signature verification. The browser
package has no runtime dependencies. Neither imports Thirdweb or requires
Thirdweb credentials.

## Build an application with a coding assistant

Start with [llms.txt](llms.txt), then read the package guide and declarations.
The checked-in [customer API schema](schema/customer-api.json) belongs to this
source revision. Use it when online documentation describes a newer version.
The package guides link the [XKOVA documentation](https://docs.xkova.com) for
Console setup and workflow details.

## Work on the SDKs

Install the Node version in `.nvmrc` and pnpm 9.12.0.

```sh
pnpm install --frozen-lockfile
pnpm check
```

Installation enables the local pre-push hook. Checks include generated-file
freshness, API bindings, types, unit tests, and the writing gate. They run locally.
See [CONTRIBUTING.md](CONTRIBUTING.md) for the review checklist and hook limits.

From a clean committed checkout, build and inspect both npm tarballs:

```sh
pnpm pack:release
```

This writes the packages and their hashes to `artifacts/`. It does not publish.
The release owner reviews those exact files and publishes both with the `alpha`
tag. [CHANGELOG.md](CHANGELOG.md) records changes to both packages.

Copyright 2026 XKOVA LLC. Licensed under [Apache-2.0](LICENSE).
