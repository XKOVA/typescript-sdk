#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync,
  realpathSync,
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { matchesGlob, posix, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import ts from 'typescript';
import { browserRuntimeForPackage } from '../packages/browser/scripts/runtime-inventory.mjs';
import { contentRanges, normalizeProse } from './content-text.mjs';
import { assertDirectorySecrets, scanDirectorySecrets } from './secret-scan.mjs';

const PACKAGE_ROOTS = ['.'];
const PUBLIC_COMMIT_MESSAGES = true;
const PUBLIC_ROOTS = ['.'];
const CODE = /\.(?:[cm]?[jt]sx?)$/;
const CONTRACT_CODE = /\.(?:sol|sh|toml)$|(?:^|\/)pre-push$/;
const PROSE = /\.(?:md|mdx|txt|rst|html)$/i;
const PHRASES = [
  'leverag(?:e[ds]?|ing)',
  'utiliz(?:e[ds]?|ing)',
  'seamless(?:ly)?',
  'robust',
  'powerful',
  'comprehensive',
  'effortless(?:ly)?',
  'cutting-edge',
  'blazingly fast',
  'delv(?:e[ds]?|ing)',
  'boast(?:s|ed|ing)?',
  'dive in',
  'unlock(?:s|ed|ing)?',
  'elevat(?:e[ds]?|ing)',
  'streamlin(?:e[ds]?|ing)',
  'empower(?:s|ed|ing)?',
  'facilitat(?:e[ds]?|ing)',
  'first-class',
  'out of the box',
  'battle-tested',
  "it['’]s worth noting",
  'designed to',
  'ensures that',
  'rich set of',
  "in today['’]s [^.\\n]{0,80}world",
  'not only',
  "in this section (?:we['’]ll|we will)",
  'in short',
  'in conclusion',
];
const VOCABULARY = new RegExp(
  `\\b(?:${PHRASES.join('|').replaceAll(' ', '\\s+')})(?=\\W|$)`,
  'giu',
);
const ATTRIBUTION =
  /(?:^[\t ]*(?:(?:\/\/|#|\*)[\t ]*)?(?:co-authored-by|generated-by|assisted-by)[\t ]*:.*|\b(?:generated|written|authored|created|assisted|powered)\s+(?:by|with|using)\s+(?:(?:an?|the)\s+)?(?:AI|LLM|ChatGPT|Claude|Codex|GPT(?:-\w+)?|Copilot|Gemini|OpenAI|Anthropic)\b)/gimu;
const SYMBOLS =
  /\u2014|&mdash;|&#(?:8212|x2014);|\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/giu;
const DEVOPS =
  /(?:\b(?:xkova[-_](?:staging|prod|tooling|bootstrap|ci)(?:[-_][\w-]+)?|Xkova(?:Staging|Prod|Tooling)\w+|DOCKER_CONTEXT|DOCS_(?:CF_ID|BUCKET)_\w+|desktop-linux|dev-apps\.sh)\b|\bmake\s+(?:(?:deploy|docs|db|certify|verify)-[\w-]+|dev(?:-[\w-]+)?)\b|\b(?:ops\/scripts|docs\/(?:runbooks|hardening|adr))\/|\b(?:XKOVA(?:'s)?|our)\s+(?:internal\s+)?(?:Identity Center|deployment identity|infrastructure account|AWS account)\b)/giu;
const INTERNAL = /(?:\b(?:ADR|QA|CERT)[- ](?:[A-Z]+-)*\d+\b|\bthe backend team\b)/giu;
const DOCS_INTERNAL = INTERNAL;
const LOCAL_PATH = /\/(?:Users|home)\/[A-Za-z0-9._-]+\//gu;
const DECISION_NARRATIVE =
  /\b(?:customer[\s-]+only|only\s+(?:the\s+)?customer\s+operations|(?:private|internal)\s+(?:APIs?|endpoints?|modules?|namespaces?)|(?:we|the\s+(?:owner|team|maintainer))\s+(?:(?:have|has)\s+)?(?:decided|chose|selected|approved|renamed)|(?:package\s+name|renamed\s+(?:from|to))\s+[^.\n]{0,80}\b(?:identifies|reflects|because)|(?:does\s+not|neither)\s+imports?\s+|provider\s+metadata\s+(?:may|can)|(?:no|neither)\s+(?:an?\s+)?[\w.-]+\s+SDK\s+(?:or|nor)\s+(?:[\w.-]+\s+)?credentials)\b/giu;
const PROVIDER_TYPES = new URL('../packages/sdk/src/generated/types.ts', import.meta.url);

export function providerNames(text) {
  const names = new Set();
  const source = parseCode('types.ts', text);
  function visit(node) {
    if (ts.isPropertySignature(node) && node.name.getText(source) === 'provider') {
      const types = node.type && ts.isUnionTypeNode(node.type) ? node.type.types : [node.type];
      for (const type of types) {
        if (type && ts.isLiteralTypeNode(type) && ts.isStringLiteral(type.literal)) {
          names.add(type.literal.text.toLowerCase());
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return names;
}

const implementationProviders = providerNames(readFileSync(PROVIDER_TYPES, 'utf8'));
let gitLocalVariables;

function git(repo, args, binary = false) {
  gitLocalVariables ||= new Set(
    execFileSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' }).trim().split('\n'),
  );
  return execFileSync('git', args, {
    cwd: repo,
    // Hook environment variables must not redirect an explicitly selected repository.
    env: Object.fromEntries(
      Object.entries(process.env).filter(([name]) => !gitLocalVariables.has(name)),
    ),
    encoding: binary ? undefined : 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function snapshot(repo, revision, roots = PUBLIC_COMMIT_MESSAGES ? ['.'] : PACKAGE_ROOTS) {
  const entries = new Map();
  if (revision === undefined) {
    const names = git(repo, [
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      '--',
      ...roots,
    ]);
    for (const path of names.split('\0').filter(Boolean)) {
      if (/(?:^|\/)(?:node_modules|dist|publish|artifacts)(?:\/|$)/.test(path)) continue;
      try {
        entries.set(path, { regular: lstatSync(resolve(repo, path)).isFile() });
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
  } else {
    const tree = git(repo, ['ls-tree', '-rz', '--full-tree', revision, '--', ...roots]);
    for (const entry of tree.split('\0').filter(Boolean)) {
      const separator = entry.indexOf('\t');
      const [mode, , oid] = entry.slice(0, separator).split(' ');
      entries.set(entry.slice(separator + 1), { regular: /^100(?:644|755)$/.test(mode), oid });
    }
  }
  const cache = new Map();
  return {
    paths: [...entries.keys()].sort(),
    read(path, binary = false) {
      if (!cache.has(path)) {
        const entry = entries.get(path);
        if (!entry?.regular) throw new Error(`${path}: expected a regular file`);
        cache.set(
          path,
          revision === undefined
            ? readFileSync(resolve(repo, path))
            : git(repo, ['cat-file', 'blob', entry.oid], true),
        );
      }
      return binary ? cache.get(path) : cache.get(path).toString('utf8');
    },
  };
}

function parseCode(path, text) {
  return ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
}

function publicFiles(tree) {
  return tree.paths.filter((path) =>
    !/(?:^|\/)(?:node_modules|dist|publish|artifacts)\//.test(path) &&
    !['scripts/check-writing.mjs', 'scripts/content-text.mjs', 'scripts/check-writing.node-test.mjs', 'scripts/content-quality.node-test.mjs'].includes(path) &&
    (CODE.test(path) || PROSE.test(path) || /\.(?:json|xml|svg)$/.test(path)));
}

function proseRanges(path, text) {
  return contentRanges(path, text).flatMap((range) => {
    if (CODE.test(path) && /<\w+\b[^>]*>/.test(range.text))
      return contentRanges('embedded.html', range.text).map((nested) => ({
        ...nested,
        start: range.start + nested.start,
      }));
    return [range];
  });
}

export function checkText(
  path,
  text,
  providers = implementationProviders,
  publicContent = true,
  policy = {},
) {
  const findings = new Map();
  const externalUrls = policy.preservedRuntimeEvidence ? [...text.matchAll(/https?:\/\/[^\s"'`<>]+/g)].flatMap(match => {
    try { const url = new URL(match[0]); return !url.username && !url.password && !/(?:^|\.)xkova\.(?:com|net)$/.test(url.hostname) ? [{ start: match.index, end: match.index + match[0].length }] : []; } catch { return []; }
  }) : [];
  function add(rule, position) {
    const line = text.slice(0, position).split('\n').length;
    const ruleId = {
      'Use plain punctuation and remove emoji.': 'writing.punctuation',
      'Remove the internal name, path, or tracker reference.': 'public.internal-reference',
      'Remove internal deployment identities, configuration, and operations commands.':
        'public.devops-disclosure',
      'Remove the local filesystem path.': 'writing.local-path',
      'Replace stock wording with a concrete statement.': 'writing.stock-wording',
      'Remove attribution and co-author trailers.': 'writing.attribution',
      'Describe SDK usage, not internal decisions or publication boundaries.':
        'public.decision-narrative',
      'Remove implementation-provider commentary from integration guidance.':
        'public.provider-commentary',
    }[rule];
    findings.set(`${line}:${rule}`, { path, line, rule, ruleId });
  }
  function scan(pattern, rule, range) {
    for (const match of range.text.matchAll(pattern)) {
      const position = range.start + (range.offsets?.[match.index] ?? match.index);
      // Preserve genuine external application/store URLs in hash-bound vendor bytes.
      if (rule === 'Remove the internal name, path, or tracker reference.' && /^(?:apps|ops|packages)\/$/.test(match[0]) && externalUrls.some(url => position >= url.start && position + match[0].length <= url.end)) continue;
      // Exact upstream repository/source-path fields are provenance, not private workspace paths.
      if (policy.preservedRuntimeEvidence && path.endsWith('.json') && rule === 'Remove the internal name, path, or tracker reference.' && /^(?:apps|ops|packages)\/$/.test(match[0]) && /"(?:path|directory)"\s*:\s*"[^"\n]*$/.test(text.slice(text.lastIndexOf('\n', position) + 1, position))) continue;
      add(rule, position);
    }
  }
  if (
    !CONTRACT_CODE.test(path) &&
    publicContent &&
    policy.internalPattern !== null &&
    policy.operations !== false
  )
    scan(DEVOPS, 'Remove internal deployment identities, configuration, and operations commands.', {
      start: 0,
      ...normalizeProse(text),
    });
  if (policy.operationsOnly) return [...findings.values()];
  if (!CODE.test(path)) {
    scan(SYMBOLS, 'Use plain punctuation and remove emoji.', { start: 0, text });
    scan(SYMBOLS, 'Use plain punctuation and remove emoji.', { start: 0, ...normalizeProse(text) });
  }
  const internalPattern = policy.internalPattern === undefined ? INTERNAL : policy.internalPattern;
  if (!CONTRACT_CODE.test(path) && publicContent && internalPattern)
    scan(internalPattern, 'Remove the internal name, path, or tracker reference.', {
      start: 0,
      text,
    });
  scan(LOCAL_PATH, 'Remove the local filesystem path.', { start: 0, text });
  for (const original of proseRanges(path, text)) {
    const normalized = normalizeProse(original.text);
    const range = { ...original, ...normalized };
    scan(SYMBOLS, 'Use plain punctuation and remove emoji.', range);
    if (publicContent && internalPattern && !range.contractValue)
      scan(internalPattern, 'Remove the internal name, path, or tracker reference.', range);
    if (
      CONTRACT_CODE.test(path) &&
      publicContent &&
      !range.contractValue &&
      policy.operations !== false
    )
      scan(
        DEVOPS,
        'Remove internal deployment identities, configuration, and operations commands.',
        range,
      );
    scan(LOCAL_PATH, 'Remove the local filesystem path.', range);
    if (!range.contractValue)
      scan(VOCABULARY, 'Replace stock wording with a concrete statement.', range);
    scan(ATTRIBUTION, 'Remove attribution and co-author trailers.', range);
    if (!publicContent || range.contractValue || policy.decisions === false) continue;
    const prose = range;
    scan(
      DECISION_NARRATIVE,
      'Describe SDK usage, not internal decisions or publication boundaries.',
      prose,
    );
    if (!providers.has(range.text.toLowerCase())) {
      for (const word of prose.text.matchAll(/[A-Za-z][\w-]*/g)) {
        if (providers.has(word[0].toLowerCase())) {
          add(
            'Remove implementation-provider commentary from integration guidance.',
            range.start + word.index,
          );
        }
      }
    }
  }
  return [...findings.values()];
}

export function checkFile(path, text, providers, policy = {}) {
  const operations = checkText(path, text, providers, true, { ...policy, operationsOnly: true });
  if (/^(?:LICENSE|NOTICE|COPYING)(?:[.-]|$)/i.test(posix.basename(path))) return operations;
  if (policy.preservedRuntimeEvidence) return checkText(path, text, providers, true, policy).filter(finding => !['writing.punctuation', 'public.provider-commentary'].includes(finding.ruleId));
  if (path.endsWith('.json') && !path.endsWith('package.json')) {
    const source = ts.parseJsonText(path, text);
    if (source.parseDiagnostics.length) throw new Error(`${path}: invalid JSON`);
    const findings = [];
    function visit(node) {
      if (
        ts.isPropertyAssignment(node) &&
        ts.isStringLiteral(node.name) &&
        [
          'title',
          'summary',
          'description',
          'desc',
          'text',
          'keywords',
          '$comment',
          '_comment',
          'content',
        ].includes(node.name.text)
      ) {
        function descriptive(value) {
          if (ts.isStringLiteral(value)) {
            const lineOffset = text.slice(0, value.getStart(source)).split('\n').length - 1;
            findings.push(
              ...checkText(
                node.name.text === 'content' &&
                  /(?:^|\/)verification\/(?:inputs|legacy-v1)\.json$/.test(path)
                  ? 'embedded.sol'
                  : path,
                value.text,
                providers,
                true,
                { ...policy, operations: false },
              ).map((finding) => ({
                ...finding,
                path,
                line: lineOffset + 1,
                decodedLine: finding.line,
              })),
            );
          } else if (ts.isArrayLiteralExpression(value)) value.elements.forEach(descriptive);
        }
        descriptive(node.initializer);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
    return [...operations, ...findings];
  }
  if (!path.endsWith('package.json')) return checkText(path, text, providers, true, policy);
  const metadata = JSON.parse(text);
  const findings = [];
  for (const field of [
    'description',
    'keywords',
    'homepage',
    'repository',
    'bugs',
    'author',
    'contributors',
  ]) {
    if (metadata[field] === undefined) continue;
    const position = text.search(new RegExp(`"${field}"\\s*:`));
    const lineOffset = text.slice(0, position).split('\n').length - 1;
    function visit(value) {
      if (typeof value === 'string')
        findings.push(
          ...checkText(path, value, providers, true, { ...policy, operations: false }).map(
            (finding) => ({
              ...finding,
              line: finding.line + lineOffset,
            }),
          ),
        );
      else if (value && typeof value === 'object') Object.values(value).forEach(visit);
    }
    if (field === 'repository' && metadata[field] && typeof metadata[field] === 'object') {
      visit(metadata[field].url);
    } else visit(metadata[field]);
  }
  return [...operations, ...findings];
}

export function checkPackageDirectory(directory, options = {}) {
  const browserRuntime = options.repository || options.docs ? null : browserRuntimeForPackage(directory);
  const files = [];
  function walk(root) {
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      const path = resolve(root, entry.name);
      if (
        options.repository &&
        ['.git', 'node_modules', 'dist', 'publish', 'artifacts'].includes(entry.name)
      )
        continue;
      if (entry.isSymbolicLink()) throw new Error(`${path}: expected a regular file`);
      if (entry.isDirectory()) {
        if (
          options.repository &&
          ['.git', 'node_modules', 'dist', 'publish', 'artifacts'].includes(entry.name)
        )
          continue;
        walk(path);
      } else if (
        CODE.test(path) ||
        CONTRACT_CODE.test(path) ||
        PROSE.test(path) ||
        /\.(?:json|xml|svg)$/.test(path)
      )
        files.push(path);
    }
  }
  walk(directory);
  return {
    files,
    findings: files.flatMap((path) =>
      options.repository &&
      [
        'scripts/check-writing.mjs',
        'scripts/content-text.mjs',
        'scripts/check-writing.node-test.mjs',
        'scripts/content-quality.node-test.mjs',
      ].includes(posix.relative(resolve(directory), path))
        ? []
        : checkFile(
            path,
            readFileSync(path, 'utf8'),
            options.docs ? new Set() : implementationProviders,
            options.docs
              ? { internalPattern: DOCS_INTERNAL }
              : options.repository
                ? {
                    internalPattern:
                      /(?:\b(?:ADR|QA|CERT)[- ](?:[A-Z]+-)*\d+\b|\bthe backend team\b)/giu,
                  }
                : { preservedRuntimeEvidence: browserRuntime?.runtimeFilePaths.has(posix.relative(resolve(directory), path)) ?? false },
          ),
    ),
  };
}

export function assertPackageWriting(directory) {
  const { findings } = checkPackageDirectory(directory);
  if (findings.length)
    throw new Error(findings.map((f) => `${f.path}:${f.line}: ${f.rule}`).join('\n'));
  assertDirectorySecrets(directory);
}

/** Materialize only public inputs, from the same committed snapshot as the writing check. */
export function checkTreeSecrets(repo, revision, options = {}) {
  const tree = snapshot(repo, revision, options.scope === 'all-public' ? PUBLIC_ROOTS : undefined);
  const directory = mkdtempSync(resolve(tmpdir(), 'public-inputs-'));
  try {
    for (const path of tree.paths) {
      const destination = resolve(directory, path);
      if (!destination.startsWith(directory + '/') || path.split('/').includes('..'))
        throw new Error('secrets.path: public input escapes its inspection directory');
      mkdirSync(posix.dirname(destination), { recursive: true });
      writeFileSync(destination, tree.read(path, true));
    }
    if (revision !== undefined) {
      mkdirSync(resolve(directory, '.content-history'), { recursive: true });
      writeFileSync(
        resolve(directory, '.content-history/message.txt'),
        git(repo, ['show', '-s', '--format=%B', revision]),
      );
    }
    return scanDirectorySecrets(directory).map((finding) => ({
      ...finding,
      path: finding.path.startsWith(directory + '/')
        ? finding.path.slice(directory.length + 1)
        : finding.path,
    }));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

export function checkArchive(archive, options = {}) {
  const directory = mkdtempSync(resolve(tmpdir(), 'content-archive-'));
  try {
    execFileSync(
      'python3',
      [
        fileURLToPath(new URL('./inspect-content-archive.py', import.meta.url)),
        resolve(archive),
        directory,
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );
    const root = options.kind === 'npm' ? resolve(directory, 'package') : directory;
    if (options.kind === 'npm') {
      const packageName = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).name;
      const browserRuntime = browserRuntimeForPackage(root);
      const reviewedExamples =
        packageName === '@xkova/sdk'
          ? [
              'package/examples/postgres-checkpoint-store.mjs',
              'package/examples/postgres-checkpoints.sql',
            ]
          : [];
      const visit = (parent) => {
        for (const entry of readdirSync(parent, { withFileTypes: true })) {
          const path = resolve(parent, entry.name);
          const relative = posix.relative(directory, path);
          if (entry.isDirectory()) visit(path);
          else if (
            !reviewedExamples.includes(relative) &&
            !browserRuntime?.runtimeFilePaths.has(relative.replace(/^package\//, '')) &&
            !/^package\/(?:README\.md|LICENSE|NOTICE|llms\.txt|package\.json|dist\/(?!.*(?:\.test\.|\.map$))[\w./-]+\.(?:js|d\.ts))$/.test(
              relative,
            )
          )
            throw new Error(`artifact.contents: unexpected npm file ${relative}`);
        }
      };
      visit(directory);
      for (const name of ['package.json', 'README.md', 'LICENSE', 'llms.txt'])
        if (!readFileSync(resolve(root, name), 'utf8').trim())
          throw new Error(`artifact.required: ${name} is empty`);
    }
    if (options.kind === 'docs') {
      for (const name of ['index.html', 'llms.txt', 'llms-full.txt', 'sitemap.xml', 'robots.txt'])
        if (!readFileSync(resolve(root, name), 'utf8').trim())
          throw new Error(`artifact.required: ${name} is empty`);
      const visit = (parent) => {
        for (const entry of readdirSync(parent, { withFileTypes: true })) {
          if (['gen', '.git', 'node_modules'].includes(entry.name))
            throw new Error(
              'artifact.contents: private or dependency content in documentation archive',
            );
          if (entry.isDirectory()) visit(resolve(parent, entry.name));
        }
      };
      visit(root);
    }
    const result = checkPackageDirectory(root, { docs: options.kind === 'docs' });
    result.findings.push(...scanDirectorySecrets(root));
    return result;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

export function checkTree(repo, revision) {
  const tree = snapshot(repo, revision, ['.']);
  const files = publicFiles(tree);
  const providers = providerNames(tree.read('packages/sdk/src/generated/types.ts'));
  return { files, findings: files.flatMap((path) => checkFile(path, tree.read(path), providers)) };
}

export function checkPush(repo, refs, remote, options = {}) {
  if (!refs.trim())
    throw new Error('Git supplied no push refs; refusing to guess the push contents');
  if (!remote || remote.startsWith('-')) throw new Error('A remote name is required');
  const tips = new Set();
  const annotations = new Map();
  const commits = new Set();
  for (const line of refs.trim().split('\n')) {
    const fields = line.trim().split(/\s+/);
    if (
      fields.length !== 4 ||
      ![fields[1], fields[3]].every((sha) => /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(sha))
    ) {
      throw new Error('Malformed push-ref input');
    }
    const [, localSha, , remoteSha] = fields;
    if (/^0+$/.test(localSha)) continue;
    let object = localSha;
    while (git(repo, ['cat-file', '-t', object]).trim() === 'tag') {
      const tag = git(repo, ['cat-file', '-p', object]);
      annotations.set(object, tag.slice(tag.indexOf('\n\n') + 2));
      object = tag.match(/^object ([0-9a-f]+)\n/)?.[1];
      if (!object) throw new Error('content.tag: malformed annotation');
    }
    const tip = git(repo, ['rev-parse', '--verify', `${localSha}^{commit}`]).trim();
    tips.add(tip);
    const range = /^0+$/.test(remoteSha)
      ? [tip, '--not', `--remotes=${remote}`]
      : [tip, `^${git(repo, ['rev-parse', '--verify', `${remoteSha}^{commit}`]).trim()}`];
    for (const commit of git(repo, ['rev-list', ...range])
      .trim()
      .split('\n')
      .filter(Boolean)) {
      if (commits.has(commit)) continue;
      const changed = git(repo, [
        'diff-tree',
        '--root',
        '-m',
        '--no-commit-id',
        '--name-only',
        '-r',
        commit,
        '--',
        ...(options.scope === 'all-public'
          ? PUBLIC_ROOTS
          : PUBLIC_COMMIT_MESSAGES
            ? ['.']
            : PACKAGE_ROOTS),
      ]);
      if (changed.trim()) commits.add(commit);
    }
  }
  const findings = [...annotations].flatMap(([id, message]) =>
    checkText(`tag ${id.slice(0, 12)}`, message, undefined, PUBLIC_COMMIT_MESSAGES),
  );
  let fileCount = 0;
  for (const tip of tips) {
    const result = checkTree(repo, tip, options);
    fileCount += result.files.length;
    findings.push(
      ...result.findings.map((finding) => ({ ...finding, revision: tip.slice(0, 12) })),
    );
  }
  for (const commit of commits) {
    const message = git(repo, ['show', '-s', '--format=%B', commit]);
    findings.push(
      ...checkText(`commit ${commit.slice(0, 12)}`, message, undefined, PUBLIC_COMMIT_MESSAGES),
    );
  }
  return {
    findings,
    fileCount,
    commitCount: commits.size,
    tipCount: tips.size,
    revisions: [...new Set([...tips, ...commits])],
    annotations: [...annotations],
  };
}

function main() {
  const { values } = parseArgs({
    options: {
      'push-refs': { type: 'string' },
      remote: { type: 'string' },
      revision: { type: 'string' },
      'all-public': { type: 'boolean', default: false },
      secrets: { type: 'boolean', default: false },
      'text-input': { type: 'string' },
      format: { type: 'string', default: 'md' },
      artifact: { type: 'string' },
      'artifact-kind': { type: 'string' },
      directory: { type: 'string' },
      docs: { type: 'boolean', default: false },
      repository: { type: 'boolean', default: false },
    },
  });
  if ((values['push-refs'] && values.revision) || (values.remote && !values['push-refs'])) {
    throw new Error('Choose a working-tree check, --revision, or --push-refs with --remote');
  }
  const inputModes = [
    values['push-refs'],
    values.revision,
    values['text-input'],
    values.artifact,
    values.directory,
  ].filter(Boolean);
  if (inputModes.length > 1) throw new Error('content.mode: choose exactly one input mode');
  const options = values['all-public'] ? { scope: 'all-public' } : {};
  if (values['text-input'] || values.artifact || values.directory) {
    let result;
    if (values['text-input']) {
      if (!/^(?:md|mdx|txt|rst|html|ts|tsx|js|json|xml|sol|sh|toml)$/.test(values.format))
        throw new Error('content.format: unsupported input format');
      const input = readFileSync(values['text-input'] === '-' ? 0 : values['text-input'], 'utf8');
      result = {
        files: [values['text-input']],
        findings: checkFile(
          `external.${values.format}`,
          input,
          values.docs ? new Set() : implementationProviders,
          values.docs ? { internalPattern: DOCS_INTERNAL } : {},
        ),
      };
      if (values.secrets) {
        const temporary = mkdtempSync(resolve(tmpdir(), 'external-content-'));
        try {
          writeFileSync(resolve(temporary, `external.${values.format}`), input);
          result.findings.push(
            ...scanDirectorySecrets(temporary).map((finding) => ({
              ...finding,
              path: values['text-input'],
            })),
          );
        } finally {
          rmSync(temporary, { recursive: true, force: true });
        }
      }
    } else if (values.artifact) {
      if (!['npm', 'docs'].includes(values['artifact-kind']))
        throw new Error('artifact.kind: choose npm or docs');
      result = checkArchive(values.artifact, { kind: values['artifact-kind'] });
    } else {
      result = checkPackageDirectory(values.directory, {
        docs: values.docs,
        repository: values.repository,
      });
      if (values.secrets) result.findings.push(...scanDirectorySecrets(values.directory));
    }
    for (const finding of result.findings)
      console.error(`${finding.path}:${finding.line}: ${finding.ruleId}: ${finding.rule}`);
    process.exitCode = result.findings.length ? 1 : 0;
    console.log(
      `Content quality checked ${result.files.length} input(s), ${result.findings.length} finding(s).`,
    );
    return;
  }
  const repo = git(process.cwd(), ['rev-parse', '--show-toplevel']).trim();
  const result = values['push-refs']
    ? checkPush(repo, readFileSync(values['push-refs'], 'utf8'), values.remote, options)
    : checkTree(
        repo,
        values.revision === undefined
          ? undefined
          : git(repo, ['rev-parse', '--verify', `${values.revision}^{commit}`]).trim(),
        options,
      );
  if (values.secrets) {
    if (result.annotations?.length) {
      const temporary = mkdtempSync(resolve(tmpdir(), 'tag-content-'));
      try {
        for (const [id, message] of result.annotations)
          writeFileSync(resolve(temporary, `${id}.txt`), message);
        result.findings.push(...scanDirectorySecrets(temporary));
      } finally {
        rmSync(temporary, { recursive: true, force: true });
      }
    }
    for (const revision of result.revisions ?? [values.revision])
      result.findings.push(
        ...checkTreeSecrets(repo, revision, options).map((finding) => ({
          ...finding,
          ...(revision ? { revision: revision.slice(0, 12) } : {}),
        })),
      );
  }
  for (const finding of result.findings) {
    console.error(
      `${finding.revision ? `${finding.revision} ` : ''}${finding.path}:${finding.line}: ${finding.ruleId}: ${finding.rule}`,
    );
  }
  if (result.findings.length > 0) {
    console.error('SDK writing check failed. Revise the prose and commit the fix before pushing.');
    process.exitCode = 1;
  } else {
    console.log(
      `SDK writing check passed: ${result.fileCount ?? result.files.length} files${result.commitCount === undefined ? '' : `, ${result.commitCount} commit messages`}.`,
    );
  }
}

if (
  process.argv[1] &&
  existsSync(process.argv[1]) &&
  pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url
) {
  try {
    main();
  } catch (error) {
    console.error(`SDK writing check failed: ${error.message}`);
    process.exitCode = 1;
  }
}
