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
import { checkPush, checkText, checkTree } from './check-writing.mjs';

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
  const base = commit({ 'README.md': 'Call the API.\n' });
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
