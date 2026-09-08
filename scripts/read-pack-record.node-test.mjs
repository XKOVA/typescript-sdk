import assert from 'node:assert/strict';
import test from 'node:test';
import { parsePackRecord } from './read-pack-record.mjs';

const record = { name: '@xkova/sdk', filename: 'sdk.tgz', files: [] };

test('reads npm array and package-keyed output', () => {
  assert.deepEqual(parsePackRecord(JSON.stringify([record])), record);
  assert.deepEqual(parsePackRecord(JSON.stringify({ '@xkova/sdk': record })), record);
});

test('rejects missing, multiple, and incomplete package records', () => {
  for (const output of [null, 1, 'package', [], {}, [record, record], { a: record, b: record }]) {
    assert.throws(() => parsePackRecord(JSON.stringify(output)), /exactly one package record/);
  }
  assert.throws(() => parsePackRecord('[{}]'), /incomplete package metadata/);
  assert.throws(() => parsePackRecord('log output\n[]'), SyntaxError);
});

test('rejects a package key that names another package', () => {
  assert.throws(
    () => parsePackRecord(JSON.stringify({ '@xkova/browser': record })),
    /package key does not match/,
  );
});
