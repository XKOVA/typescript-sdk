# Contributing

Use the Node version in `.nvmrc` and pnpm 9.12.0. Run
`pnpm install --frozen-lockfile` after cloning, then `pnpm check` before
committing. Tests use local fixtures and mocked transports; they need no API key,
running service, or database.

Run `pnpm codegen` after changing the customer API schema, contract ABI JSON,
or chain explorer data. Commit the input and generated output together.
`pnpm codegen:check` fails when they differ. The operation list in
`schema/customer-operations.json` must match both the schema and SDK request
bindings. A method needs the correct HTTP verb, path, body, and query arguments.

To test package boundaries, run `pnpm pack:release`. It builds ESM JavaScript and
declarations, checks every export, inspects each tarball, and loads both packages
from a separate consumer installation. Release artifacts contain compiled code,
package metadata, the package README, license, and `llms.txt`.

## Writing and review

Write from the developer's side. Use plain verbs and concrete examples. Vary
sentence and section length; remove repeated conclusions and stock phrases.
Comments explain decisions that the code cannot make clear. Keep commits small,
with a short imperative subject and a reason when it helps the reviewer.
Omit attribution and co-author trailers.

Package documentation explains how to install and use the SDK. Keep planning
discussions, naming rationale, release approvals, and implementation-provider
commentary out of descriptions, guides, examples, and code comments. State what
an application developer needs to configure, send, or handle.

Reread each change as a developer seeing the SDK for the first time. Check that
examples use real exported methods, comments explain a decision, and tests cover
failures such as denied access, expired sessions, uncertain writes, or malformed
responses. Keep private implementation names, local paths, credentials, and
ticket references out of public files. Use plain punctuation and no emoji.

The pre-push hook checks committed content at every pushed branch or tag tip and
outgoing commit messages. It scans public files and messages at every outgoing
revision for secrets, including content removed before the tip, then runs `pnpm check`
from a clean tracked checkout. Uncommitted edits cannot hide a committed violation.

Run `pnpm writing:check` early and `pnpm writing:test` after changing the parser,
policy, or hook. The check includes guides, ordinary test source, comments, descriptive
strings, metadata, and generated declarations. Imports, identifiers, required protocol
literals, and enum values retain their meaning. Only standard legal notices and the
exact policy-definition and synthetic regression files are exempt from prose rules.
The separate secret scanner covers those files too, with no README, test, data, or
compiled-directory exclusions. Install `gitleaks` and Python 3.9 or newer on PATH;
a missing scanner fails the check.

Check PR descriptions, release notes, and other prepared text with the same rules:

```sh
node scripts/check-writing.mjs --text-input description.md --secrets
node scripts/check-writing.mjs --text-input - --format md --secrets
node scripts/check-writing.mjs --directory packages/sdk/publish --secrets
node scripts/check-writing.mjs --artifact candidate.tgz --artifact-kind npm
pnpm links:check
pnpm links:live
```

The live link check uses GET, follows bounded redirects, and fails on missing resources,
timeouts, and redirect errors. Run it before release. Package builds check staged files;
packing also inspects actual archive contents and secrets before consumer validation.
Archive inspection rejects traversal, links, special files, and unexpected npm contents.

Review sentence rhythm, examples, factual accuracy, comments, setup requirements, and
failure cases manually. Deterministic rules cannot establish those qualities or judge
who wrote a sentence. Git hooks are local and can be bypassed; keep release checks in
the supported packaging command and review the exact bytes before publication.

## Release

Update both package versions and the changelog for an approved release. Run
`pnpm check`, then `pnpm pack:release` from that clean committed revision. Review
the tarballs and `artifacts/manifest.json`; preserve those bytes through npm
publication. The release owner publishes each approved tarball with
`npm publish <tarball> --access public --tag alpha`.

Packaging does not test live identity providers, wallet signing, or settlement.
Those require a configured integration environment and separate test evidence.
