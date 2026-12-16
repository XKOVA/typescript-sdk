import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { checkPackageDirectory, checkPush, checkText, checkTree } from './check-writing.mjs';

const zero = '0'.repeat(40);
const refs = (tip, base = zero, name = 'main') =>
  `refs/heads/${name} ${tip} refs/heads/${name} ${base}\n`;
function fixture(t) {
  const dir = mkdtempSync(resolve(tmpdir(), 'sdk-writing-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_'))),
    GIT_AUTHOR_NAME: 'Test Maintainer',
    GIT_COMMITTER_NAME: 'Test Maintainer',
    GIT_AUTHOR_EMAIL: 'maintainer@example.test',
    GIT_COMMITTER_EMAIL: 'maintainer@example.test',
  };
  const git = (...args) =>
    execFileSync('git', args, {
      cwd: dir,
      env,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  git('init', '-q', '--initial-branch=main');
  let head;
  const write = (path, text) => {
    mkdirSync(dirname(resolve(dir, path)), { recursive: true });
    writeFileSync(resolve(dir, path), text);
  };
  const commit = (files, message = 'sdk: update the guide', parents = head ? [head] : []) => {
    for (const [path, text] of Object.entries(files)) write(path, text);
    if (Object.keys(files).length) git('add', '--', ...Object.keys(files));
    head = git(
      'commit-tree',
      git('write-tree'),
      ...parents.flatMap((parent) => ['-p', parent]),
      '-m',
      message,
    );
    git('update-ref', 'refs/heads/main', head);
    return head;
  };
  const base = commit({
    'README.md': 'Call the API.\n',
    'packages/sdk/src/generated/types.ts':
      'export interface Tenant { provider: "wallet-vendor"; }\n',
  });
  git('update-ref', 'refs/remotes/origin/main', base);
  return { dir, env, git, write, commit, base };
}

test('checks prose and decoded strings while leaving identifiers and regexes alone', () => {
  assert.ok(checkText('README.md', 'A seamless client.').length);
  assert.ok(checkText('client.ts', '/** BLAZINGLY\n * FAST. */').length);
  assert.ok(checkText('client.ts', "throw new Error('A powerful client');").length);
  assert.equal(checkText('client.ts', 'function unlock() {} const pattern = /robust/;').length, 0);
  assert.ok(checkText('client.ts', "const label = '\\u{1F600}';").length);
  assert.ok(checkText('guide.html', '<p>&#x1F600;</p>').length);
  assert.ok(checkText('README.md', '\u2014').length);
  assert.ok(checkText('commit', 'Co-Authored-By: Example <example@example.test>').length);
  assert.equal(checkText('README.md', 'Read the installed declarations.').length, 0);
});

test('checks root guides, both packages, and scripts', (t) => {
  const f = fixture(t);
  for (const path of [
    'README.md',
    'packages/sdk/README.md',
    'packages/browser/src/client.ts',
    'scripts/example.mjs',
  ]) {
    f.write(path, '// A seamless client.\n');
    assert.ok(checkTree(f.dir).findings.some((finding) => finding.path === path));
    f.write(path, '// Call the API.\n');
  }
});

test('rejects decision narratives and provider commentary while preserving contract values', (t) => {
  const f = fixture(t);
  for (const text of [
    'with customer-only generated types',
    'with **customer-only** generated types',
    'The owner chose the package names.',
    'The package name browser identifies where it runs.',
    'This SDK does not import a wallet provider.',
    'It needs no WalletVendor SDK or credentials.',
  ])
    assert.ok(checkText('README.md', text).length, text);
  f.write('README.md', '## Wallet-vendor and dependencies\n');
  assert.ok(checkTree(f.dir).findings.some((finding) => finding.path === 'README.md'));
  f.write('README.md', 'Call the API.\n');
  assert.equal(checkTree(f.dir).findings.length, 0);
  assert.equal(
    checkText('client.ts', 'Do not import server helpers into a browser bundle.').length,
    0,
  );
});

test('checks staged descriptions, guides, and comments before packing', (t) => {
  const f = fixture(t);
  const stage = resolve(f.dir, 'stage');
  f.write('stage/package.json', '{"description":"with customer-only generated types"}');
  f.write('stage/README.md', 'The owner chose the package names.');
  f.write('stage/llms.txt', 'This SDK does not import a wallet provider.');
  f.write('stage/dist/index.d.ts', '/** We chose this structure. */\nexport interface Client {}');
  const findings = checkPackageDirectory(stage).findings;
  for (const file of ['package.json', 'README.md', 'llms.txt', 'index.d.ts']) {
    assert.ok(
      findings.some((finding) => finding.path.endsWith(file)),
      file,
    );
  }
});

test('checks schema descriptions without rejecting response enum values', (t) => {
  const f = fixture(t);
  f.write(
    'schema/api.json',
    JSON.stringify({
      properties: { provider: { enum: ['wallet-vendor'] } },
      description: 'Wallet-vendor handles requests.',
    }),
  );
  assert.ok(checkTree(f.dir).findings.some((finding) => finding.path === 'schema/api.json'));
  f.write(
    'schema/api.json',
    JSON.stringify({
      properties: { provider: { enum: ['wallet-vendor'] } },
      description: 'Read the account settings.',
    }),
  );
  assert.equal(checkTree(f.dir).findings.length, 0);
});

test('build and pack commands stop before compilation or packing when copy fails review', (t) => {
  const f = fixture(t);
  const sourceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  f.commit({
    '.gitignore': 'packages/*/publish/\nartifacts/\nnode_modules\npackages/browser/scripts/\nscripts/check-writing.mjs\nscripts/assert-api-only-package.mjs\nscripts/content-text.mjs\nscripts/contract-text.mjs\nscripts/secret-scan.mjs\nscripts/public-secrets.toml\nbin/\n',
    'packages/sdk/package.json':
      '{"name":"@xkova/sdk","description":"TypeScript SDK for the XKOVA API."}',
    'scripts/build-package.mjs': readFileSync(
      resolve(sourceRoot, 'scripts/build-package.mjs'),
      'utf8',
    ),
    'scripts/pack.mjs': readFileSync(resolve(sourceRoot, 'scripts/pack.mjs'), 'utf8'),
    'scripts/read-pack-record.mjs': readFileSync(
      resolve(sourceRoot, 'scripts/read-pack-record.mjs'),
      'utf8',
    ),
    'README.md': 'with customer-only generated types',
  });
  for (const path of [
    'scripts/assert-api-only-package.mjs',
    'scripts/check-writing.mjs',
    'scripts/content-text.mjs',
    'scripts/contract-text.mjs',
    'scripts/secret-scan.mjs',
    'scripts/public-secrets.toml',
    'packages/browser/scripts/runtime-inventory.mjs',
    'packages/browser/scripts/public-fido-identifiers.mjs',
    'packages/browser/scripts/public-fido-identifiers.json',
  ]) {
    mkdirSync(dirname(resolve(f.dir, path)), { recursive: true });
    copyFileSync(resolve(sourceRoot, path), resolve(f.dir, path));
  }
  symlinkSync(resolve(sourceRoot, 'node_modules'), resolve(f.dir, 'node_modules'));
  mkdirSync(resolve(f.dir, 'bin'));
  for (const name of ['npm', 'pnpm']) {
    writeFileSync(
      resolve(f.dir, 'bin', name),
      '#!/bin/sh\nprintf unexpected > external-command.log\nexit 99\n',
    );
    chmodSync(resolve(f.dir, 'bin', name), 0o755);
  }
  const run = (script, cwd) =>
    spawnSync(process.execPath, [resolve(f.dir, 'scripts', script)], {
      cwd,
      encoding: 'utf8',
      env: { ...f.env, PATH: `${resolve(f.dir, 'bin')}:${process.env.PATH}` },
    });
  const build = run('build-package.mjs', resolve(f.dir, 'packages/sdk'));
  assert.notEqual(build.status, 0);
  assert.match(build.stderr, /Describe SDK usage/);
  assert.throws(() => readFileSync(resolve(f.dir, 'packages/sdk/external-command.log')), /ENOENT/);
  f.commit({ 'README.md': 'Call the API.' });
  // A package that passes the dependency boundary, so the copy review is what stops packing.
  f.write(
    'packages/sdk/publish/package.json',
    '{"name":"@xkova/sdk","dependencies":{"viem":"^2.21.0"}}',
  );
  f.write('packages/sdk/publish/dist/index.js', 'export {};\n');
  f.write('packages/sdk/publish/llms.txt', 'The owner chose the package names.');
  const pack = run('pack.mjs', f.dir);
  assert.notEqual(pack.status, 0);
  assert.match(pack.stderr, /publish\/llms.txt.*Describe SDK usage/);
  assert.throws(() => readFileSync(resolve(f.dir, 'packages/sdk/external-command.log')), /ENOENT/);
});

test('reads pushed bytes even when the working tree has a fix', (t) => {
  const f = fixture(t);
  const bad = f.commit({ 'README.md': 'A robust SDK.\n' });
  f.write('README.md', 'Call the API.\n');
  assert.equal(checkTree(f.dir).findings.length, 0);
  assert.ok(checkPush(f.dir, refs(bad, f.base), 'origin').findings.length);
  const good = f.commit({ 'README.md': 'Call the API.\n' });
  assert.equal(checkPush(f.dir, refs(good, f.base), 'origin').findings.length, 0);
  assert.ok(
    checkPush(f.dir, refs(good, f.base) + refs(bad, zero, 'topic'), 'origin').findings.length,
  );
});

test('checks merge messages and ignores messages already on the remote', (t) => {
  const f = fixture(t);
  const old = f.commit({ 'README.md': 'Read the types.\n' }, 'sdk: add a powerful client');
  f.git('update-ref', 'refs/remotes/origin/main', old);
  const left = f.commit({ 'README.md': 'Read the installed types.\n' });
  const right = f.commit({ 'guide.md': 'Call the API.\n' }, 'sdk: describe the API', [old]);
  const merge = f.commit({}, 'sdk: combine a seamless update', [left, right]);
  const result = checkPush(f.dir, refs(merge), 'origin');
  assert.ok(result.findings.some((finding) => finding.path === `commit ${merge.slice(0, 12)}`));
  assert.ok(!result.findings.some((finding) => finding.path === `commit ${old.slice(0, 12)}`));
});

test('rejects missing refs and symlinks and handles deletion', (t) => {
  const f = fixture(t);
  for (const input of ['', 'bad input', refs('1'.repeat(40))])
    assert.throws(() => checkPush(f.dir, input, 'origin'));
  assert.equal(checkPush(f.dir, refs(zero, f.base), 'origin').fileCount, 0);
  rmSync(resolve(f.dir, 'README.md'));
  symlinkSync('/etc/hosts', resolve(f.dir, 'README.md'));
  assert.throws(() => checkTree(f.dir), /regular file/);
});

test('public commit messages reject disclosures even when package prose is clean', (t) => {
  const f = fixture(t);
  for (const message of [
    `sdk: update the client\n\nSee ${['ADR', '123'].join('-')} for the decision.`,
    'sdk: update the guide\n\nThe owner chose the package names.',
    'sdk: update the guide\n\nCo-Authored-By: Example <example@example.test>',
  ]) {
    const tip = f.commit({ 'README.md': 'Read the installed types.\n' }, message);
    assert.ok(
      checkPush(f.dir, refs(tip, f.base), 'origin').findings.some(
        (finding) => finding.path === `commit ${tip.slice(0, 12)}`,
      ),
      message,
    );
    f.commit({ 'README.md': 'Call the API.\n' });
  }
});

test('annotated tag messages are inspected along with their exact target', (t) => {
  const f = fixture(t);
  f.git('tag', '-a', 'candidate', '-m', 'A seamless release', f.base);
  const tag = f.git('rev-parse', 'refs/tags/candidate');
  const result = checkPush(
    f.dir,
    `refs/tags/candidate ${tag} refs/tags/candidate ${zero}\n`,
    'origin',
  );
  assert.ok(result.findings.some((finding) => finding.path === `tag ${tag.slice(0, 12)}`));
  assert.equal(result.annotations.length, 1);
});

test('the installed hook rejects bad committed prose before running checks', (t) => {
  const f = fixture(t);
  const sourceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  mkdirSync(resolve(f.dir, 'scripts'));
  symlinkSync(
    resolve(sourceRoot, 'scripts/check-writing.mjs'),
    resolve(f.dir, 'scripts/check-writing.mjs'),
  );
  copyFileSync(resolve(sourceRoot, '.githooks/pre-push'), resolve(f.dir, 'pre-push'));
  mkdirSync(resolve(f.dir, 'bin'));
  writeFileSync(resolve(f.dir, 'bin/pnpm'), '#!/bin/sh\nprintf "%s\\n" "$*" >> checks.log\n');
  chmodSync(resolve(f.dir, 'bin/pnpm'), 0o755);
  const run = (input) =>
    spawnSync('sh', ['pre-push', 'origin'], {
      cwd: f.dir,
      input,
      encoding: 'utf8',
      env: {
        ...f.env,
        PATH: `${resolve(f.dir, 'bin')}:${dirname(process.execPath)}:${process.env.PATH}`,
      },
    });
  const bad = f.commit({ 'README.md': 'A robust SDK.\n' });
  assert.equal(run(refs(bad, f.base)).status, 1);
  assert.throws(() => readFileSync(resolve(f.dir, 'checks.log')), /ENOENT/);
  const good = f.commit({ 'README.md': 'Read the installed types.\n' });
  const result = run(refs(good, f.base));
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(resolve(f.dir, 'checks.log'), 'utf8'), 'check\n');
  f.write('README.md', 'Uncommitted update.\n');
  assert.equal(run(refs(good, f.base)).status, 1);
});
