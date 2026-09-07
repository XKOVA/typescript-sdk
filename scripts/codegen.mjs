import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import openapiTS, { astToString } from 'openapi-typescript';
import { format } from 'prettier';
import { buildAbiModule } from '../packages/sdk/scripts/gen-abi.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const spec = JSON.parse(readFileSync(resolve(root, 'schema/customer-api.json'), 'utf8'));
const explorers = JSON.parse(readFileSync(resolve(root, 'schema/chain-explorers.json'), 'utf8'));
const outputs = new Map([
  [
    'packages/sdk/src/generated/types.ts',
    '/** Generated from the XKOVA customer API schema. Do not edit directly. */\n' +
      '/* eslint-disable */\n\n' +
      astToString(await openapiTS(spec)),
  ],
  ['packages/sdk/src/abi.ts', buildAbiModule()],
  [
    'packages/browser/src/chain-explorers.generated.ts',
    await format(
      '// Generated explorer URLs for supported chains. Do not edit directly.\n' +
        `export const CHAIN_EXPLORERS: Readonly<Record<string, string | null>> = ${JSON.stringify(explorers)};\n`,
      { parser: 'typescript', singleQuote: true, printWidth: 100 },
    ),
  ],
]);

if (process.argv.slice(2).some((arg) => arg !== '--check'))
  throw new Error('Use --check or no arguments.');
for (const [path, contents] of outputs) {
  if (process.argv.includes('--check')) {
    if (readFileSync(resolve(root, path), 'utf8') !== contents) {
      throw new Error(`${path} is stale. Run pnpm codegen and commit the result.`);
    }
  } else writeFileSync(resolve(root, path), contents);
}
console.log(
  `Generated files ${process.argv.includes('--check') ? 'match their inputs' : 'updated'}.`,
);
