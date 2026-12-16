import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format } from 'prettier';
import { buildAbiModule } from '../packages/sdk/scripts/gen-abi.mjs';
import {
  renderCustomerTypes,
  renderErrorTypes,
  renderPublicLifecycles,
  renderWebhookTypes,
} from '../packages/sdk/scripts/lib/public-codegen.mjs';

// Every generated source file is rebuilt from the reviewed inputs in schema/:
//   customer-api.json       customer API schema
//   lifecycles.json         public lifecycle metadata for API status fields
//   customer-errors.json    customer error catalog
//   webhook-events.json     webhook event catalog
//   chain-explorers.json    explorer address per supported chain
//   abi/*.abi.json          public contract ABIs
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const input = (name) => JSON.parse(readFileSync(resolve(root, 'schema', name), 'utf8'));
const spec = input('customer-api.json');
const lifecycles = input('lifecycles.json');
const explorers = input('chain-explorers.json');
const prettierConfig = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).prettier;
const lifecycleModule = await format(renderPublicLifecycles(lifecycles), {
  ...prettierConfig,
  parser: 'typescript',
});
const outputs = new Map([
  ['packages/sdk/src/generated/types.ts', (await renderCustomerTypes(spec, lifecycles)).contents],
  ['packages/sdk/src/generated/errors.ts', renderErrorTypes(input('customer-errors.json'))],
  ['packages/sdk/src/generated/webhook-events.ts', renderWebhookTypes(input('webhook-events.json'))],
  ['packages/sdk/src/generated/lifecycles.ts', lifecycleModule],
  ['packages/sdk/src/abi.ts', buildAbiModule()],
  ['packages/browser/src/lifecycles.generated.ts', lifecycleModule],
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
  `${outputs.size} generated files ${process.argv.includes('--check') ? 'match their inputs' : 'updated'}.`,
);
