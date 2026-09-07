#!/usr/bin/env node
/**
 * Inline the contract ABIs so the published SDK needs no workspace dependency.
 * Run `pnpm --filter @xkova/sdk abi` after changing the source ABIs.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ABI_DIR = resolve(here, '../../../schema/abi');
export const OUT = resolve(here, '..', 'src', 'abi.ts');

const CONTRACTS = [
  ['erc20XGaslessAbi', 'ERC20XGasless', 'The gasless ERC-20 customer token (meta-transaction transfers via EIP-2771).'],
  ['erc721XGaslessAbi', 'ERC721XGasless', 'The gasless ERC-721 RWA / NFT customer token.'],
  ['erc1155XGaslessAbi', 'ERC1155XGasless', 'The gasless ERC-1155 RWA / NFT customer token.'],
  ['accessRegistryAbi', 'AccessRegistry', 'Shared ABI for the allow-list / deny-list access registry.'],
  ['rolesAbi', 'Roles', 'The per-token roles modifier scoped by mint policy.'],
  ['tokenFactoryAbi', 'TokenFactory', 'The CREATE2 token-proxy factory; its Created event announces each newly deployed token proxy.'],
];

export function buildAbiModule() {
  let out =
    `// Generated contract ABIs. Do not edit directly.\n` +
    `// Import from '@xkova/sdk/abi' to encode calls or decode events.\n\n`;
  const mapEntries = [];
  for (const [varName, contract, doc] of CONTRACTS) {
    const json = JSON.parse(readFileSync(resolve(ABI_DIR, `${contract}.abi.json`), 'utf8'));
    out += `/** ${doc} */\nexport const ${varName} = ${JSON.stringify(json, null, 2)} as const;\n\n`;
    mapEntries.push(`  ${contract}: ${varName},`);
  }
  out +=
    `export const tokenizationAbis = {\n${mapEntries.join('\n')}\n} as const;\n`;
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  writeFileSync(OUT, buildAbiModule());
  console.log(`Wrote src/abi.ts (${CONTRACTS.length} ABIs).`);
}
