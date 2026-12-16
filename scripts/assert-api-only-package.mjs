import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import ts from 'typescript';

function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    assert.ok(!entry.isSymbolicLink(), 'Public packages cannot contain symlinks');
    return entry.isDirectory() ? files(path) : [path];
  });
}

/** Enforce the customer SDK boundary on the package bytes before publication. */
export function assertApiOnlyPackage(root) {
  const manifest = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
  const browser = manifest.name === '@xkova/browser';
  assert.ok(browser || manifest.name === '@xkova/sdk', 'Unexpected SDK package');
  if (browser) {
    // The opt-in panel (./drawer) and the in-page confirmation (./in-page)
    // are DOM-only; the content scan below still applies to their files like
    // every other entry point.
    assert.deepEqual(Object.keys(manifest.exports ?? {}).sort(), [
      '.',
      './drawer',
      './in-page',
      './server',
    ]);
  }
  for (const field of [
    'dependencies',
    'devDependencies',
    'optionalDependencies',
    'peerDependencies',
    'bundledDependencies',
    'bundleDependencies',
  ]) {
    const expected = !browser && field === 'dependencies' ? ['viem'] : [];
    assert.deepEqual(
      Object.keys(manifest[field] ?? {}).sort(),
      expected,
      `Unexpected runtime dependency field: ${field}`,
    );
  }
  for (const file of files(resolve(root, 'dist'))) {
    const path = relative(root, file);
    assert.match(
      path,
      browser ? /^dist\/[\w.-]+\.(?:js|d\.ts)$/ : /^dist\/[\w./-]+\.(?:js|d\.ts)$/,
      `unexpected public package file: ${path}`,
    );
    assert.doesNotMatch(
      path,
      /(?:^|\/)(?:wallet-ceremony-policy|thirdweb[^/]*|chunks)(?:\.|\/|$)/i,
    );
    if (browser) assert.doesNotMatch(path, /(?:^|\/)wallet\.(?:js|d\.ts)$/);
    const content = readFileSync(file, 'utf8');
    assert.doesNotMatch(
      content,
      /thirdweb(?:\.com|[/-])|@(?:privy-io|turnkey|dynamic-labs|web3auth|circle-fin)\/|\b(?:inAppWallet|createWalletClient|createPublicClient|sendRawTransaction)\b/i,
      `Vendor or chain runtime in ${path}`,
    );
    const source = ts.createSourceFile(
      path,
      content,
      ts.ScriptTarget.Latest,
      false,
      ts.ScriptKind.TS,
    );
    function allowed(specifier) {
      assert.ok(specifier && ts.isStringLiteral(specifier), `Nonliteral import in ${path}`);
      const name = specifier.text;
      if (/^\.\.?\//.test(name)) {
        const target = resolve(file, '..', name);
        assert.ok(target.startsWith(resolve(root, 'dist') + '/'), `Escaping import in ${path}`);
        return;
      }
      assert.ok(
        !browser &&
          (name === 'node:crypto' ||
            (name === 'viem' && /^dist\/rwa-verify\.(?:js|d\.ts)$/.test(path))),
        `Unapproved module in ${path}: ${name}`,
      );
    }
    function visit(node) {
      if (ts.isImportDeclaration(node) || (ts.isExportDeclaration(node) && node.moduleSpecifier))
        allowed(node.moduleSpecifier);
      if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument))
        allowed(node.argument.literal);
      if (
        ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(node.expression) && node.expression.text === 'require'))
      )
        allowed(node.arguments[0]);
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
}
