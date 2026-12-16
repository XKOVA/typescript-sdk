import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const spec = JSON.parse(readFileSync(resolve(root, 'schema/customer-api.json'), 'utf8'));
const namespaces = JSON.parse(
  readFileSync(resolve(root, 'schema/customer-operations.json'), 'utf8'),
);
const ids = Object.values(namespaces).flat();
const expected = new Set(ids);
assert.equal(expected.size, ids.length, 'Duplicate customer operation ID');
const verbs = {
  getJson: 'get',
  getText: 'get',
  postJson: 'post',
  recoverablePostJson: 'post',
  putJson: 'put',
  patchJson: 'patch',
  deleteJson: 'delete',
};
const operations = new Map();
const shape = (path) => path.replace(/\{[^}]*\}/g, '{}').replace(/\/+$/, '');
for (const [path, item] of Object.entries(spec.paths)) {
  for (const [verb, op] of Object.entries(item)) {
    if (!op?.operationId) continue;
    assert.ok(!operations.has(op.operationId), `Duplicate schema operation ${op.operationId}`);
    operations.set(op.operationId, {
      ...op,
      verb,
      path,
      parameters: [...(item.parameters ?? []), ...(op.parameters ?? [])],
    });
  }
}
assert.deepEqual(new Set(operations.keys()), expected, 'Schema and operation list differ');

const directory = resolve(root, 'packages/sdk/src');
const files = [
  'client.ts',
  'member-bff.ts',
  'workforce-bff.ts',
  ...readdirSync(resolve(directory, 'resources'))
    .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'))
    .map((file) => `resources/${file}`),
];
const bound = new Set();
const absent = (node) => !node || (ts.isIdentifier(node) && node.text === 'undefined');
for (const file of files) {
  const source = ts.createSourceFile(
    file,
    readFileSync(resolve(directory, file), 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
  function visit(node) {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const helper = node.expression.name.text;
      const type = node.typeArguments?.[0];
      if (verbs[helper] && type && ts.isLiteralTypeNode(type) && ts.isStringLiteral(type.literal)) {
        const id = type.literal.text;
        const op = operations.get(id);
        assert.ok(op, `${file}: unknown operation ${id}`);
        bound.add(id);
        assert.equal(verbs[helper], op.verb, `${file}: ${id} HTTP verb differs`);
        const arg = node.arguments[0];
        let path;
        if (arg && ts.isStringLiteralLike(arg)) path = arg.text;
        else if (arg && ts.isTemplateExpression(arg)) {
          path = arg.head.text + arg.templateSpans.map((span) => '{}' + span.literal.text).join('');
        } else throw new Error(`${file}: ${id} needs a reviewable path literal`);
        assert.equal(shape(path), shape(op.path), `${file}: ${id} path differs`);
        const writesBody = ['post', 'put', 'patch'].includes(op.verb);
        if (writesBody) {
          if (op.requestBody?.required)
            assert.ok(!absent(node.arguments[1]), `${file}: ${id} drops its body`);
          if (!op.requestBody)
            assert.ok(absent(node.arguments[1]), `${file}: ${id} sends an undeclared body`);
        }
        const query = op.parameters
          .map((param) =>
            param.$ref ? spec.components.parameters[param.$ref.split('/').at(-1)] : param,
          )
          .filter((param) => param.in === 'query');
        if (query.some((param) => op.verb === 'get' || param.required)) {
          const queryIndex = writesBody ? 3 : op.verb === 'delete' ? 2 : 1;
          assert.ok(!absent(node.arguments[queryIndex]), `${file}: ${id} drops query arguments`);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
assert.deepEqual(bound, expected, 'SDK bindings and operation list differ');
console.log(`Customer contract matches ${expected.size} SDK operations.`);
