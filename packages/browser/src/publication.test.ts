import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import * as drawer from './drawer';
import * as inPage from './in-page';
import * as member from './index';
import * as server from './server';

it('keeps both publish builder inventories equal to the customer exports', () => {
  const expected = JSON.parse(
    readFileSync(new URL('../scripts/public-exports.json', import.meta.url), 'utf8'),
  ) as Record<string, string[]>;
  const actual = {
    '.': Object.keys(member).sort(),
    './drawer': Object.keys(drawer).sort(),
    './in-page': Object.keys(inPage).sort(),
    './server': Object.keys(server).sort(),
  };
  expect(actual).toEqual(
    Object.fromEntries(Object.entries(expected).map(([key, names]) => [key, [...names].sort()])),
  );
});

it('keeps the in-page entry free of vendor code, imports and server credentials', () => {
  const files = ['in-page.ts', 'in-page-box.ts', 'hidden-signing.ts', 'webauthn.ts', 'in-page-transport.ts'];
  for (const file of files) {
    const fullSource = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8');
    // The transport names the one-use token keys only to refuse them, in
    // exactly one deny-list literal. That literal is checked on its own and
    // removed before the credential checks below, so every other line of the
    // transport is held to the same rules as the other files.
    let source = fullSource;
    if (file === 'in-page-transport.ts') {
      const denyLists = [
        ...fullSource.matchAll(
          /const ONE_USE_TOKEN_KEYS: ReadonlySet<string> = new Set\(\[([^\]]*)\]\);/g,
        ),
      ];
      expect(denyLists, `${file} has exactly one ONE_USE_TOKEN_KEYS literal`).toHaveLength(1);
      const entries = denyLists[0]![1]!;
      // Nothing but quoted plain key names, commas and whitespace.
      expect(entries.replace(/'[A-Za-z_]+'/g, '').replace(/[\s,]/g, ''), file).toBe('');
      for (const name of entries.match(/'[A-Za-z_]+'/g) ?? [])
        expect(name, `${file} deny-list entry`).toMatch(
          /^'(?:ceremony|flow|code|pkce|exchange|signing|member|id|access|refresh|proof|session)[A-Za-z_]*'$/,
        );
      expect(entries, file).toContain("'proof_token'");
      source = fullSource.replace(denyLists[0]![0], '');
    }
    // Only relative imports: no package, no dynamic import, no require.
    for (const match of source.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g))
      expect(match[1], `${file} imports ${match[1]}`).toMatch(/^\.\//);
    expect(source, file).not.toMatch(/\bimport\s*\(|\brequire\s*\(/);
    expect(source, file).not.toMatch(
      /thirdweb|privy|turnkey|fireblocks|crossmint|dynamic-labs|web3auth|circle-fin|inAppWallet|createWalletClient|createPublicClient|sendRawTransaction|eth_|window\.ethereum/i,
    );
    for (const fragment of [
      'X-Member-Session-Id',
      'X-OIDC-ID-Token',
      'X-XKOVA-Publishable-Key',
      'proof_token',
      'refresh_token',
      'ceremony_token',
      'flow_token',
      'xkv_live_',
      'xkv_test_',
      'localStorage',
      'sessionStorage',
      'document.cookie',
    ])
      expect(source.includes(fragment), `${file} contains ${fragment}`).toBe(false);
    // Never hides the signing frame in a way a browser may refuse to run.
    expect(source, file).not.toMatch(/display\s*:\s*none|visibility\s*:\s*hidden/);
  }
});
