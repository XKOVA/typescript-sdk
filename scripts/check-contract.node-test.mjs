import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
function fixture(t, verb, operation) {
  const dir = mkdtempSync(resolve(tmpdir(), 'sdk-contract-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const path of ['scripts', 'schema', 'packages/sdk/src/resources'])
    mkdirSync(resolve(dir, path), { recursive: true });
  copyFileSync(
    resolve(root, 'scripts/check-contract.mjs'),
    resolve(dir, 'scripts/check-contract.mjs'),
  );
  symlinkSync(resolve(root, 'node_modules'), resolve(dir, 'node_modules'));
  writeFileSync(resolve(dir, 'schema/customer-operations.json'), '{"records":["readRecord"]}');
  writeFileSync(
    resolve(dir, 'schema/customer-api.json'),
    JSON.stringify({
      paths: {
        '/records/{id}': { [verb]: { operationId: 'readRecord', ...operation } },
      },
    }),
  );
  writeFileSync(resolve(dir, 'packages/sdk/src/member-bff.ts'), '');
  writeFileSync(resolve(dir, 'packages/sdk/src/workforce-bff.ts'), '');
  writeFileSync(resolve(dir, 'packages/sdk/src/client.ts'), '');
  return (source, file = 'client.ts') => {
    writeFileSync(resolve(dir, 'packages/sdk/src', file), source);
    return spawnSync(process.execPath, ['scripts/check-contract.mjs'], {
      cwd: dir,
      encoding: 'utf8',
    });
  };
}

test('checks path, verb, and missing operations independently', (t) => {
  const run = fixture(t, 'get', {});
  assert.equal(run("this.getJson<'readRecord'>(`/records/${id}`)").status, 0);
  assert.notEqual(run("this.getJson<'readRecord'>(`/wrong/${id}`)").status, 0);
  assert.notEqual(run("this.postJson<'readRecord'>(`/records/${id}`)").status, 0);
  assert.notEqual(run('').status, 0);
});

test('rejects missing required bodies and undeclared bodies', (t) => {
  const required = fixture(t, 'post', { requestBody: { required: true } });
  assert.equal(required("this.postJson<'readRecord'>(`/records/${id}`, body)").status, 0);
  assert.notEqual(required("this.postJson<'readRecord'>(`/records/${id}`, undefined)").status, 0);
  const bodyless = fixture(t, 'post', {});
  assert.notEqual(bodyless("this.postJson<'readRecord'>(`/records/${id}`, body)").status, 0);
});

test('requires read query parameters and uses the delete helper query position', (t) => {
  const read = fixture(t, 'get', { parameters: [{ in: 'query', name: 'cursor' }] });
  assert.notEqual(read("this.getJson<'readRecord'>(`/records/${id}`)").status, 0);
  assert.equal(read("this.getJson<'readRecord'>(`/records/${id}`, query)").status, 0);
  const remove = fixture(t, 'delete', {
    parameters: [{ in: 'query', name: 'scope', required: true }],
  });
  assert.notEqual(remove("this.deleteJson<'readRecord'>(`/records/${id}`, opts)").status, 0);
  assert.equal(remove("this.deleteJson<'readRecord'>(`/records/${id}`, opts, query)").status, 0);
});


test('includes workforce BFF bindings in verb and path checks', (t) => {
  const run = fixture(t, 'get', {});
  assert.equal(run("this.getJson<'readRecord'>(`/records/${id}`)", 'workforce-bff.ts').status, 0);
  assert.notEqual(run("this.getJson<'readRecord'>(`/wrong/${id}`)", 'workforce-bff.ts').status, 0);
  assert.notEqual(run("this.postJson<'readRecord'>(`/records/${id}`)", 'workforce-bff.ts').status, 0);
  assert.notEqual(run('', 'workforce-bff.ts').status, 0);
});
