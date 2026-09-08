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

The pre-push hook checks the committed files at every pushed branch or tag tip
and each outgoing commit message. It then runs `pnpm check` from a clean tracked
checkout. Uncommitted edits cannot hide a violation in a pushed commit.
For an earlier check, run `pnpm writing:check`. Use `pnpm writing:test` after
changing the writing rules or hook.

The writing check covers guides, source comments and strings, examples, and
descriptive package metadata. It rejects decision narratives and provider
commentary; API enum values remain part of the type contract. Package builds
and packing run the gate again and inspect the staged package files.
Standard license text, generated data, rule
definitions, and negative test fixtures are excluded from prose checks.
Review those files separately. The gate catches wording and formatting rules;
sentence rhythm, useful comments, and test quality need human review. Review PR
descriptions separately, too.

Git hooks are local and can be bypassed. A passing hook is not a secret scan or
a review of historical file contents. Before a release or first push, review
every outgoing file and commit and run a secret scanner against the proposed
history. Do not publish service configuration or credentials in a bug report.

## Release

Update both package versions and the changelog for an approved release. Run
`pnpm check`, then `pnpm pack:release` from that clean committed revision. Review
the tarballs and `artifacts/manifest.json`; preserve those bytes through npm
publication. The release owner publishes each approved tarball with
`npm publish <tarball> --access public --tag alpha`.

Packaging does not test live identity providers, wallet signing, or settlement.
Those require a configured integration environment and separate test evidence.
