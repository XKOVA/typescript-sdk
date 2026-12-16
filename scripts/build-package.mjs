import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { assertApiOnlyPackage } from './assert-api-only-package.mjs';
import { assertPackageWriting } from './check-writing.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pkg = process.cwd();
execFileSync(process.execPath, [resolve(root, 'scripts/check-writing.mjs'), '--directory', root, '--repository'], {
  cwd: root,
  stdio: 'inherit',
});
assert.ok(
  ['sdk', 'browser'].some((name) => resolve(root, 'packages', name) === pkg),
  'Run from a package directory',
);
const manifest = JSON.parse(readFileSync(resolve(pkg, 'package.json'), 'utf8'));
if (manifest.name === '@xkova/browser') {
  const priorBrowserAlpha = /^0\.1\.0-alpha\.(\d+)$/.exec(manifest.version);
  assert.ok(!priorBrowserAlpha || Number(priorBrowserAlpha[1]) >= 11, 'The API-only browser package requires a new version');
}
const out = resolve(pkg, 'publish');
const dist = resolve(pkg, 'dist');
rmSync(dist, { recursive: true, force: true });
rmSync(out, { recursive: true, force: true });
execFileSync('pnpm', ['exec', 'tsc'], { cwd: pkg, stdio: 'inherit' });
mkdirSync(out, { recursive: true });
cpSync(dist, resolve(out, 'dist'), { recursive: true });

function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(dir, entry.name);
    return entry.isDirectory() ? files(path) : [path];
  });
}
// Node ESM requires full relative specifiers, including directory indexes.
const specifiers =
  /(\bfrom\s*['"]|\bimport\s*\(\s*['"]|\bexport\s+\*\s+from\s*['"])(\.\.?\/[^'"]+)(['"])/g;
for (const path of files(resolve(out, 'dist'))) {
  assert.match(path, /\.(?:js|d\.ts)$/);
  assert.ok(!/\.test\./.test(path), 'A test was compiled into the package');
  const text = readFileSync(path, 'utf8').replace(specifiers, (match, lead, specifier, quote) => {
    if (/\.(?:js|mjs|cjs|json)$/.test(specifier)) return match;
    const target = resolve(dirname(path), specifier);
    const suffix = existsSync(target) && statSync(target).isDirectory() ? '/index.js' : '.js';
    return `${lead}${specifier}${suffix}${quote}`;
  });
  writeFileSync(path, text);
}

const published = { ...manifest };
delete published.devDependencies;
delete published.scripts;
assert.equal(published.license, 'Apache-2.0');
assert.equal(published.publishConfig.access, 'public');
writeFileSync(resolve(out, 'package.json'), JSON.stringify(published, null, 2) + '\n');
for (const file of ['README.md', 'LICENSE', 'llms.txt']) {
  assert.ok(readFileSync(resolve(pkg, file), 'utf8').trim(), `${file} is empty`);
  cpSync(resolve(pkg, file), resolve(out, file));
}
if (manifest.name === '@xkova/sdk') {
  for (const file of ['postgres-checkpoint-store.mjs', 'postgres-checkpoints.sql']) {
    mkdirSync(resolve(out, 'examples'), { recursive: true });
    cpSync(resolve(pkg, 'examples', file), resolve(out, 'examples', file));
  }
}
assertPackageWriting(out);
assertApiOnlyPackage(out);
const inventory = JSON.parse(readFileSync(resolve(pkg, 'scripts/public-exports.json'), 'utf8'));
for (const [subpath, target] of Object.entries(published.exports)) {
  const exports = Object.keys(
    await import(pathToFileURL(resolve(out, target.default)).href),
  ).sort();
  const expected = Array.isArray(inventory)
    ? subpath === '.'
      ? inventory
      : undefined
    : inventory[subpath];
  if (expected) assert.deepEqual(exports, [...expected].sort(), `${subpath}: exports differ`);
  assert.ok(existsSync(resolve(out, target.types)), `${subpath}: declarations missing`);
}
console.log(`${published.name}@${published.version}: all entry points load.`);
