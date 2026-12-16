import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { assertPackageWriting, checkArchive } from './check-writing.mjs';
import { parsePackRecord } from './read-pack-record.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
execFileSync(process.execPath, [resolve(root, 'scripts/check-writing.mjs'), '--secrets'], {
  cwd: root,
  stdio: 'inherit',
});
const revision = execFileSync('git', ['rev-parse', '--verify', 'HEAD'], {
  cwd: root,
  encoding: 'utf8',
}).trim();
const changes = execFileSync('git', ['status', '--porcelain', '--untracked-files=normal'], {
  cwd: root,
  encoding: 'utf8',
}).trim();
assert.equal(changes, '', 'Commit source changes before packing a release');
const out = resolve(root, 'artifacts');
mkdirSync(out, { recursive: true });
const selected = process.argv.slice(2);
assert.ok(selected.length <= 1 && selected.every(name => ['sdk', 'browser'].includes(name)), 'Pass sdk, browser, or no selector');
const packageNames = selected.length ? selected : ['sdk', 'browser'];
const records = [];
for (const name of packageNames) {
  const pkg = resolve(root, 'packages', name);
  const { assertApiOnlyPackage } = await import(pathToFileURL(resolve(root, 'scripts/assert-api-only-package.mjs')).href);
  assertApiOnlyPackage(resolve(pkg, 'publish'));
  assertPackageWriting(resolve(pkg, 'publish'));
  const record = parsePackRecord(
    execFileSync('npm', ['pack', './publish', '--json', '--pack-destination', out], {
      cwd: pkg,
      encoding: 'utf8',
    }),
  );
  const inspected = checkArchive(resolve(out, record.filename), { kind: 'npm' });
  assert.equal(
    inspected.findings.length,
    0,
    inspected.findings.map((f) => `${f.path}:${f.line}: ${f.ruleId}`).join('\n'),
  );
  const manifest = JSON.parse(readFileSync(resolve(pkg, 'publish/package.json'), 'utf8'));
  assert.equal(record.name, manifest.name);
  assert.equal(record.version, manifest.version);
  for (const file of ['README.md', 'LICENSE', 'llms.txt', 'package.json']) {
    assert.ok(
      record.files.some((item) => item.path === file),
      `Missing ${file}`,
    );
  }
  for (const { path } of record.files) {
    assert.ok(
      ['README.md', 'LICENSE', 'llms.txt', 'package.json'].includes(path) ||
        (manifest.name === '@xkova/sdk' &&
          ['examples/postgres-checkpoint-store.mjs', 'examples/postgres-checkpoints.sql'].includes(
            path,
          )) ||
        /^dist\/[\w./-]+\.(?:js|d\.ts)$/.test(path),
      `Unexpected package file ${path}`,
    );
    assert.ok(!/\.test\.|\.map$|\.\./.test(path), `Unexpected package file ${path}`);
  }
  records.push({
    name: record.name,
    version: record.version,
    filename: record.filename,
    integrity: record.integrity,
    sha256: createHash('sha256')
      .update(readFileSync(resolve(out, record.filename)))
      .digest('hex'),
    files: record.files.map(({ path }) => path),
    exports: manifest.exports,
  });
}
// Components already have independent canonical versions. A browser-only pack
// must not rebuild or replace a previously published server artifact.

const consumer = mkdtempSync(resolve(tmpdir(), 'xkova-sdk-consumer-'));
try {
  writeFileSync(resolve(consumer, 'package.json'), '{"private":true,"type":"module"}\n');
  execFileSync(
    'npm',
    [
      'install',
      '--ignore-scripts',
      '--no-audit',
      '--no-fund',
      ...records.map((record) => resolve(out, record.filename)),
    ],
    { cwd: consumer, stdio: 'inherit' },
  );
  const imports = records.flatMap((record) =>
    Object.keys(record.exports).map(
      (subpath) => record.name + (subpath === '.' ? '' : subpath.slice(1)),
    ),
  );
  writeFileSync(
    resolve(consumer, 'imports.mjs'),
    imports.map((name) => `await import(${JSON.stringify(name)});`).join('\n'),
  );
  execFileSync(process.execPath, ['imports.mjs'], { cwd: consumer, stdio: 'inherit' });
  writeFileSync(
    resolve(consumer, 'types.mts'),
    imports
      .map(
        (name, index) =>
          `import * as entry${index} from ${JSON.stringify(name)}; void entry${index};`,
      )
      .join('\n'),
  );
  execFileSync(
    process.execPath,
    [
      resolve(root, 'node_modules/typescript/bin/tsc'),
      '--noEmit',
      '--strict',
      '--skipLibCheck',
      '--module',
      'NodeNext',
      '--moduleResolution',
      'NodeNext',
      '--target',
      'ES2022',
      'types.mts',
    ],
    { cwd: consumer, stdio: 'inherit' },
  );
} finally {
  rmSync(consumer, { recursive: true, force: true });
}
writeFileSync(
  resolve(out, 'manifest.json'),
  JSON.stringify({ revision, packages: records, consumer: 'passed' }, null, 2) + '\n',
);
console.log(
  'Selected tarballs passed the separate consumer import and type checks. See artifacts/manifest.json.',
);
