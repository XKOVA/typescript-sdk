import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { checkArchive, checkPackageDirectory, checkText } from './check-writing.mjs';
import { scanDirectorySecrets } from './secret-scan.mjs';
import {
  collectLinks,
  checkRelativeLinks,
  checkExternalLink,
  extractLinks,
} from './content-links.mjs';

test('directory resources and embedded Solidity links are inspected without treating code as Markdown', (t) => {
  const dir = fixture(t);
  mkdirSync(join(dir, 'abi'));
  writeFileSync(join(dir, 'README.md'), '[ABIs](./abi/)');
  assert.deepEqual(checkRelativeLinks(collectLinks(dir)), []);
  writeFileSync(join(dir, 'README.md'), '[ABIs](./abi/#missing)');
  assert.ok(checkRelativeLinks(collectLinks(dir)).length);
  assert.deepEqual(
    extractLinks(
      'verification/inputs.json',
      JSON.stringify({
        sources: {
          'C.sol': {
            content: 'contract C { function f() external {uint[] memory a=new uint[](1);} }',
          },
        },
      }),
    ),
    [],
  );
  assert.equal(extractLinks('metadata.json', '{"description":"[Read](./README.md)"}').length, 1);
  const legacy = JSON.stringify({
    sources: {
      'C.sol': {
        content:
          '// [Origin](https://example.test/source)\ncontract C { string private value = "[x](not-a-document)"; }',
      },
    },
  });
  assert.deepEqual(
    extractLinks('verification/legacy-v1.json', legacy).map((link) => link.url),
    ['https://example.test/source'],
  );
});

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'content-quality-test-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test('normalizes wording and symbols across Markdown, HTML, Unicode, and JSON encodings', () => {
  for (const text of [
    '**Blazingly**\nfast',
    'In **short**:',
    'unlocking access',
    'Utilizing a client',
  ]) {
    assert.ok(checkText('guide.md', text).some((f) => f.ruleId === 'writing.stock-wording'));
  }
  for (const text of ['&#x2014;', '&mdash;', String.raw`\u2014`, String.raw`\u{1F600}`]) {
    assert.ok(checkText('guide.md', text).some((f) => f.ruleId === 'writing.punctuation'));
  }
  assert.ok(checkText('guide.html', '<p>Blazingly <strong>fast</strong>.</p>').length);
  assert.ok(checkText('guide.html', '<img alt="A powerful client" src="image.png">').length);
  assert.equal(checkText('guide.md', 'Call `unlock()` on the contract.').length, 0);
  assert.equal(checkText('types.ts', 'interface Result { state: "robust" }').length, 0);
  assert.equal(
    checkText('client.ts', 'import { unlock } from "robust-parser"; unlock();').length,
    0,
  );
});

test('scans descriptive JSON, typed snippets, output messages, and legal notices separately', (t) => {
  const dir = fixture(t);
  writeFileSync(join(dir, 'search.json'), '{"title":"A powerful client","text":"Seamless access"}');
  writeFileSync(join(dir, 'metadata.json'), '{"keywords":["Effortless access"]}');
  writeFileSync(
    join(dir, 'guide.md'),
    '```ts\n// Seamless access\nthrow new Error("Effortless requests");\n```\n',
  );
  writeFileSync(join(dir, 'LICENSE'), 'Standard powerful license language.');
  const findings = checkPackageDirectory(dir).findings;
  assert.ok(findings.some((f) => f.path.endsWith('search.json')));
  assert.ok(findings.some((f) => f.path.endsWith('metadata.json')));
  assert.ok(findings.some((f) => f.path.endsWith('guide.md')));
  assert.ok(!findings.some((f) => f.path.endsWith('LICENSE')));
});

test('secrets scan includes README, tests, data, compiled files, and license without printing values', (t) => {
  const dir = fixture(t);
  const secret = ['gh', 'p_', '7aC9dE2fG4hJ6kL8mN0pQ1rS3tU5vW7xY9zB'].join('');
  for (const name of [
    'README.md',
    'client.test.ts',
    'LICENSE',
    'data/fixture.txt',
    'dist/index.js',
  ]) {
    mkdirSync(join(dir, name.includes('/') ? name.split('/')[0] : '.'), { recursive: true });
    writeFileSync(join(dir, name), `github_token = "${secret}"\n`);
  }
  const findings = scanDirectorySecrets(dir);
  for (const name of ['README.md', 'client.test.ts', 'LICENSE', 'fixture.txt', 'index.js']) {
    assert.ok(
      findings.some((f) => f.path.endsWith(name)),
      name,
    );
  }
  assert.ok(!JSON.stringify(findings).includes(secret));
});

test('archive inspection rejects traversal, links, special files, and unexpected npm files', (t) => {
  const dir = fixture(t);
  for (const [name, kind] of [
    ['../escape.txt', 'file'],
    ['package/link', 'link'],
    ['package/pipe', 'fifo'],
    ['package/dist/index.test.js', 'file'],
  ]) {
    const archive = join(dir, 'candidate.tgz');
    execFileSync('python3', [
      '-c',
      'import tarfile,io,sys\nt=tarfile.open(sys.argv[1],"w:gz")\ni=tarfile.TarInfo(sys.argv[2])\nk=sys.argv[3]\ni.type=tarfile.SYMTYPE if k=="link" else tarfile.FIFOTYPE if k=="fifo" else tarfile.REGTYPE\ni.linkname="/etc/hosts" if k=="link" else ""\ni.size=1 if k=="file" else 0\nt.addfile(i,io.BytesIO(b"x") if k=="file" else None)\nt.close()',
      archive,
      name,
      kind,
    ]);
    assert.throws(() => checkArchive(archive, { kind: 'npm' }));
  }
});

test('only the server SDK admits its two reviewed checkpoint example paths', (t) => {
  const dir = fixture(t);
  const pkg = join(dir, 'package');
  mkdirSync(join(pkg, 'examples'), { recursive: true });
  for (const name of ['README.md', 'LICENSE', 'llms.txt'])
    writeFileSync(join(pkg, name), 'Application instructions.');
  const manifest = join(pkg, 'package.json');
  writeFileSync(manifest, '{"name":"@xkova/sdk","version":"0.1.0-alpha.7"}');
  writeFileSync(
    join(pkg, 'examples/postgres-checkpoint-store.mjs'),
    'export const checkpoint = true;',
  );
  writeFileSync(
    join(pkg, 'examples/postgres-checkpoints.sql'),
    'CREATE TABLE checkpoint (id text);',
  );
  const archive = join(dir, 'candidate.tgz');
  const pack = () =>
    execFileSync('python3', [
      '-c',
      'import tarfile,sys\nwith tarfile.open(sys.argv[1],"w:gz") as t: t.add(sys.argv[2],arcname="package")',
      archive,
      pkg,
    ]);
  pack();
  assert.deepEqual(checkArchive(archive, { kind: 'npm' }).findings, []);
  writeFileSync(manifest, '{"name":"@xkova/browser","version":"0.1.0-alpha.6"}');
  pack();
  assert.throws(() => checkArchive(archive, { kind: 'npm' }), /unexpected npm file/);
  writeFileSync(manifest, '{"name":"@xkova/sdk","version":"0.1.0-alpha.7"}');
  writeFileSync(join(pkg, 'examples/unreviewed.mjs'), 'export const other = true;');
  pack();
  assert.throws(() => checkArchive(archive, { kind: 'npm' }), /unexpected npm file/);
});

test('final tarball inspection finds prose and secrets in emitted code', (t) => {
  const dir = fixture(t);
  const pkg = join(dir, 'package');
  mkdirSync(join(pkg, 'dist'), { recursive: true });
  for (const name of ['README.md', 'LICENSE', 'llms.txt'])
    writeFileSync(join(pkg, name), 'Application instructions.');
  writeFileSync(join(pkg, 'package.json'), '{"name":"example","version":"0.1.0"}');
  const key = ['xkv', '_live_', '7aC9dE2fG4hJ6kL8mN0pQ1rS3tU5vW7xY9zB'].join('');
  writeFileSync(
    join(pkg, 'dist/index.js'),
    `const apiKey = ${JSON.stringify(key)}; throw new Error("Seamless access");`,
  );
  const archive = join(dir, 'candidate.tgz');
  execFileSync('python3', [
    '-c',
    'import tarfile,sys\nwith tarfile.open(sys.argv[1],"w:gz") as t: t.add(sys.argv[2],arcname="package")',
    archive,
    pkg,
  ]);
  const result = checkArchive(archive, { kind: 'npm' });
  assert.ok(
    result.findings.some(
      (f) => f.path.endsWith('index.js') && f.ruleId === 'writing.stock-wording',
    ),
  );
  assert.ok(result.findings.some((f) => f.ruleId === 'secrets.xkova-api-key'));
  assert.ok(!JSON.stringify(result.findings).includes(key));
});

test('relative resources, navigation bases, duplicate heading fragments, and redirects are checked', async (t) => {
  const dir = fixture(t);
  mkdirSync(join(dir, 'assets'));
  writeFileSync(
    join(dir, 'index.html'),
    '<h1 id="start">Start</h1><a href="guide.md#answer-1">Answers</a>',
  );
  writeFileSync(join(dir, 'guide.md'), '# Answer\n\n# Answer\n\n[Missing](missing.html)\n');
  writeFileSync(join(dir, 'assets/nav.json'), '{"pages":[{"href":"index.html#start"}]}');
  const result = checkRelativeLinks(collectLinks(dir));
  assert.equal(result.length, 1);
  assert.equal(result[0].ruleId, 'links.missing-target');
  assert.equal(
    extractLinks('reference.html', '<script>create({ url: "data/spec.json" })</script>')[0].url,
    'data/spec.json',
  );
  assert.equal(
    extractLinks(
      'schema.json',
      '{"servers":[{"url":"https://example.test/api"}],"homepage":"https://example.test/docs"}',
    ).length,
    1,
  );
  const redirect = async (url) =>
    new Response(
      null,
      url.pathname === '/old' ? { status: 301, headers: { location: '/new' } } : { status: 200 },
    );
  assert.equal((await checkExternalLink('https://example.test/old', redirect)).ok, true);
  const html = async () =>
    new Response('<h1 id="answer">Answer</h1>', {
      status: 200,
      headers: { 'content-type': 'text/html' },
    });
  assert.equal((await checkExternalLink('https://example.test/page#answer', html)).ok, true);
  assert.equal((await checkExternalLink('https://example.test/page#absent', html)).ok, false);
  assert.equal(
    (
      await checkExternalLink(
        'https://example.test/missing',
        async () => new Response(null, { status: 404 }),
      )
    ).ok,
    false,
  );
  assert.equal(
    (
      await checkExternalLink(
        'https://example.test/loop',
        async () => new Response(null, { status: 302, headers: { location: '/loop' } }),
      )
    ).ok,
    false,
  );
});

test('prepared text works outside Git and a missing secret scanner fails closed', (t) => {
  const dir = fixture(t);
  const checker = new URL('./check-writing.mjs', import.meta.url);
  writeFileSync(join(dir, 'description.txt'), 'A powerful client.');
  const run = spawnSync(process.execPath, [checker.pathname, '--text-input', 'description.txt'], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, PATH: dir },
  });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /writing.stock-wording/);
  const prior = process.env.PATH;
  try {
    process.env.PATH = dir;
    assert.throws(() => scanDirectorySecrets(dir), /secrets.tool/);
  } finally {
    process.env.PATH = prior;
  }
});

test('push inspection finds a credential removed before the tip and identifies its revision', (t) => {
  const dir = fixture(t);
  const env = {
    ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_'))),
    GIT_AUTHOR_NAME: 'Test Maintainer',
    GIT_COMMITTER_NAME: 'Test Maintainer',
    GIT_AUTHOR_EMAIL: 'maintainer@example.test',
    GIT_COMMITTER_EMAIL: 'maintainer@example.test',
  };
  const git = (...args) => execFileSync('git', args, { cwd: dir, env, encoding: 'utf8' }).trim();
  git('init', '-q', '--initial-branch=main');
  mkdirSync(join(dir, 'packages/sdk/src/generated'), { recursive: true });
  writeFileSync(join(dir, 'packages/sdk/tsconfig.json'), '{"include":["src/**/*"]}');
  writeFileSync(join(dir, 'packages/sdk/package.json'), '{"name":"example"}');
  writeFileSync(
    join(dir, 'packages/sdk/src/generated/types.ts'),
    'export interface Tenant { provider: "wallet-vendor" }',
  );
  const key = ['xkv', '_test_', '7aC9dE2fG4hJ6kL8mN0pQ1rS3tU5vW7xY9zB'].join('');
  writeFileSync(join(dir, 'packages/sdk/README.md'), `api_key = "${key}"`);
  git(
    'add',
    'packages/sdk/package.json',
    'packages/sdk/tsconfig.json',
    'packages/sdk/src/generated/types.ts',
    'packages/sdk/README.md',
  );
  const bad = git('commit-tree', git('write-tree'), '-m', 'sdk: describe the client');
  writeFileSync(join(dir, 'packages/sdk/README.md'), 'Call the API.');
  git('add', 'packages/sdk/README.md');
  const tip = git('commit-tree', git('write-tree'), '-p', bad, '-m', 'sdk: correct the guide');
  git('update-ref', 'refs/heads/main', tip);
  writeFileSync(
    join(dir, 'refs.txt'),
    `refs/heads/main ${tip} refs/heads/main ${'0'.repeat(40)}\n`,
  );
  const result = spawnSync(
    process.execPath,
    [
      new URL('./check-writing.mjs', import.meta.url).pathname,
      '--push-refs',
      'refs.txt',
      '--remote',
      'origin',
      '--secrets',
    ],
    { cwd: dir, env, encoding: 'utf8' },
  );
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /secrets.xkova-api-key/);
  assert.ok(result.stderr.includes(bad.slice(0, 12)));
  assert.ok(!result.stderr.includes(key));
});

test('public documentation rejects internal operations without rejecting customer signing contracts', (t) => {
  const dir = fixture(t);
  const profile = ['xkova', 'staging', 'deploy'].join('-');
  const role = ['Xkova', 'Prod', 'Deploy'].join('');
  const command = 'make ' + ['docs', 'deploy', 'prod'].join('-');
  for (const text of [
    `Use Identity Center role ${role}.`,
    `Run \`${command}\` before publication.`,
    `<pre><code>AWS_PROFILE=${profile}</code></pre>`,
    `AWS_PROFILE=${profile.replace(/-/g, '&#45;')}`,
  ])
    assert.ok(
      checkText('guide.html', text, new Set(), true, { decisions: false }).some(
        (f) => f.ruleId === 'public.devops-disclosure',
      ),
      text,
    );
  writeFileSync(
    join(dir, 'metadata.json'),
    JSON.stringify({ configuration: { AWS_PROFILE: profile } }),
  );
  assert.ok(
    checkPackageDirectory(dir, { docs: true }).findings.some(
      (f) => f.ruleId === 'public.devops-disclosure',
    ),
  );
  assert.equal(
    checkText(
      'guide.md',
      'Use your own KMS or HSM through the asynchronous request signer.',
      new Set(),
      true,
      { decisions: false },
    ).length,
    0,
  );
  assert.equal(checkText('types.ts', 'type Tag = "xkova-production-mutation-v1";').length, 0);
  assert.equal(
    checkText(
      'guide.md',
      'Configure AWS_PROFILE=customer-signing for your own KMS signer.',
      new Set(),
      true,
      { decisions: false },
    ).length,
    0,
  );
});


test('recognizes module resolver and mock arguments without suppressing provider prose', () => {
  const providers = new Set(['thirdweb']);
  const providerFindings = source => checkText('fixture.ts', source, providers)
    .filter(finding => finding.ruleId === 'public.provider-commentary');
  for (const source of [
    "require.resolve('thirdweb/wallets/in-app');",
    "require . resolve('thirdweb/wallets/in-app');",
    "vi.mock('thirdweb/wallets/in-app', () => ({}));",
    "vi . mock('thirdweb/wallets/in-app', () => ({}));",
    "import { inAppWallet } from 'thirdweb/wallets/in-app';",
    "require('thirdweb/wallets/in-app');",
  ]) assert.deepEqual(providerFindings(source), [], source);
  for (const source of [
    "settings.resolve('thirdweb/wallets/in-app');",
    "require.resolvePath('thirdweb/wallets/in-app');",
    "vi.mocked('thirdweb/wallets/in-app');",
    "other.mock('thirdweb/wallets/in-app');",
    "const value = 'thirdweb/wallets/in-app';",
    "require.resolve('thirdweb manages wallets');",
    "vi.mock('thirdweb manages wallets', () => ({}));",
    "vi.mock('./wallet', () => ({ message: 'thirdweb manages wallets' }));",
    "require.resolve('./wallet', { paths: ['thirdweb/wallets/in-app'] });",
    "// thirdweb manages wallets\nvi.mock('thirdweb/wallets/in-app', () => ({}));",
  ]) assert.ok(providerFindings(source).length, source);
  const localPath = '/' + 'Users/example/private.js';
  for (const source of [
    `require.resolve(${JSON.stringify(localPath)});`,
    `vi.mock(${JSON.stringify(localPath)}, () => ({}));`,
  ]) assert.ok(checkText('fixture.ts', source, providers)
    .some(finding => finding.ruleId === 'writing.local-path'), source);
});
