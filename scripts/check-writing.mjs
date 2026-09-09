#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import ts from 'typescript';

const PUBLIC_COMMIT_MESSAGES = true;
const CODE = /\.(?:[cm]?[jt]sx?)$/;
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
  'delve',
  'boasts',
  'dive in',
  'unlock',
  'elevate',
  'streamline',
  'empower',
  'facilitate',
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
  'in short:',
  'in conclusion',
];
const VOCABULARY = new RegExp(
  `\\b(?:${PHRASES.join('|').replaceAll(' ', '\\s+')})(?=\\W|$)`,
  'giu',
);
const ATTRIBUTION =
  /(?:^[\t ]*(?:co-authored-by|generated-by|assisted-by)[\t ]*:.*|\b(?:generated|written|authored|created|assisted|powered)\s+(?:by|with|using)\s+(?:(?:an?|the)\s+)?(?:AI|LLM|ChatGPT|Claude|Codex|GPT(?:-\w+)?|Copilot|Gemini|OpenAI|Anthropic)\b)/gimu;
const SYMBOLS =
  /\u2014|&mdash;|&#(?:8212|x2014);|\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/giu;
const INTERNAL = /(?:\b(?:ADR|QA|CERT)[- ](?:[A-Z]+-)*\d+\b|\bthe backend team\b)/giu;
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
const GIT_LOCAL_VARIABLES = new Set(
  execFileSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' }).trim().split('\n'),
);

function git(repo, args) {
  return execFileSync('git', args, {
    cwd: repo,
    // Hook environment variables must not redirect an explicitly selected repository.
    env: Object.fromEntries(
      Object.entries(process.env).filter(([name]) => !GIT_LOCAL_VARIABLES.has(name)),
    ),
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function snapshot(repo, revision) {
  const entries = new Map();
  if (revision === undefined) {
    const names = git(repo, [
      'ls-files',
      '-z',
      '--cached',
      '--others',
      '--exclude-standard',
      '--',
      '.',
    ]);
    for (const path of names.split('\0').filter(Boolean)) {
      try {
        entries.set(path, { regular: lstatSync(resolve(repo, path)).isFile() });
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
  } else {
    const tree = git(repo, ['ls-tree', '-rz', '--full-tree', revision, '--', '.']);
    for (const entry of tree.split('\0').filter(Boolean)) {
      const separator = entry.indexOf('\t');
      const [mode, , oid] = entry.slice(0, separator).split(' ');
      entries.set(entry.slice(separator + 1), { regular: /^100(?:644|755)$/.test(mode), oid });
    }
  }
  const cache = new Map();
  return {
    paths: [...entries.keys()].sort(),
    read(path) {
      if (!cache.has(path)) {
        const entry = entries.get(path);
        if (!entry?.regular) throw new Error(`${path}: expected a regular file`);
        cache.set(
          path,
          revision === undefined
            ? readFileSync(resolve(repo, path), 'utf8')
            : git(repo, ['cat-file', 'blob', entry.oid]),
        );
      }
      return cache.get(path);
    },
  };
}

function parseCode(path, text) {
  return ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
}

function publicFiles(tree) {
  return tree.paths.filter((path) =>
    !/(?:^|\/)(?:node_modules|dist|publish|artifacts)\//.test(path) &&
    !path.startsWith('scripts/check-writing') &&
    !/\.(?:test|node-test)\.[cm]?[jt]sx?$/.test(path) &&
    (CODE.test(path) || PROSE.test(path) || path.endsWith('.json')));
}

function proseRanges(path, text) {
  if (!CODE.test(path)) return [{ start: 0, text }];
  const source = parseCode(path, text);
  const ranges = new Map();
  function comments(position, trailing) {
    const found = trailing
      ? ts.getTrailingCommentRanges(text, position)
      : ts.getLeadingCommentRanges(text, position);
    for (const range of found ?? [])
      ranges.set(range.pos, {
        start: range.pos,
        text: text
          .slice(range.pos, range.end)
          .replace(/^[\t ]*\*(?!\/)/gm, (prefix) => ' '.repeat(prefix.length)),
      });
  }
  function visit(node) {
    comments(node.pos, false);
    comments(node.end, true);
    if (
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      // Module names are identifiers. Their spelling is not a prose choice.
      if (
        !(
          (ts.isImportDeclaration(node.parent) || ts.isExportDeclaration(node.parent)) &&
          node.parent.moduleSpecifier === node
        )
      ) {
        ranges.set(node.getStart(source), {
          start: node.getStart(source),
          text: node.text,
          contractValue: ts.isLiteralTypeNode(node.parent),
        });
      }
    }
    for (const child of node.getChildren(source)) visit(child);
  }
  visit(source);
  return [...ranges.values()];
}

export function checkText(path, text, providers = implementationProviders, publicContent = true) {
  const findings = new Map();
  function add(rule, position) {
    const line = text.slice(0, position).split('\n').length;
    findings.set(`${line}:${rule}`, { path, line, rule });
  }
  function scan(pattern, rule, range) {
    for (const match of range.text.matchAll(pattern)) {
      add(rule, range.start + match.index);
    }
  }
  scan(SYMBOLS, 'Use plain punctuation and remove emoji.', { start: 0, text });
  if (publicContent)
    scan(INTERNAL, 'Remove the internal name, path, or tracker reference.', { start: 0, text });
  scan(LOCAL_PATH, 'Remove the local filesystem path.', { start: 0, text });
  for (const range of proseRanges(path, text)) {
    for (const entity of range.text.matchAll(/&#(x[\da-f]+|\d+);/giu)) {
      const value = entity[1].toLowerCase();
      const point = value.startsWith('x') ? Number.parseInt(value.slice(1), 16) : Number(value);
      if (point <= 0x10ffff && String.fromCodePoint(point).match(SYMBOLS)) {
        add('Use plain punctuation and remove emoji.', range.start + entity.index);
      }
    }
    scan(SYMBOLS, 'Use plain punctuation and remove emoji.', range);
    if (publicContent)
      scan(INTERNAL, 'Remove the internal name, path, or tracker reference.', range);
    scan(LOCAL_PATH, 'Remove the local filesystem path.', range);
    scan(VOCABULARY, 'Replace stock wording with a concrete statement.', range);
    scan(ATTRIBUTION, 'Remove attribution and co-author trailers.', range);
    if (!publicContent) continue;
    const prose = { ...range, text: range.text.replace(/[`*_]/g, ' ') };
    scan(
      DECISION_NARRATIVE,
      'Describe SDK usage, not internal decisions or publication boundaries.',
      prose,
    );
    if (!(range.contractValue && providers.has(range.text.toLowerCase()))) {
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

function checkFile(path, text, providers) {
  if (path.endsWith('.json') && !path.endsWith('package.json')) {
    const source = ts.parseJsonText(path, text);
    if (source.parseDiagnostics.length) throw new Error(`${path}: invalid JSON`);
    const findings = [];
    function visit(node) {
      if (
        ts.isPropertyAssignment(node) &&
        ts.isStringLiteral(node.name) &&
        ['title', 'summary', 'description', '$comment'].includes(node.name.text) &&
        ts.isStringLiteral(node.initializer)
      ) {
        const lineOffset = text.slice(0, node.initializer.getStart(source)).split('\n').length - 1;
        findings.push(
          ...checkText(path, node.initializer.text, providers).map((finding) => ({
            ...finding,
            line: finding.line + lineOffset,
          })),
        );
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
    return findings;
  }
  if (!path.endsWith('package.json')) return checkText(path, text, providers);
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
          ...checkText(path, value, providers).map((finding) => ({
            ...finding,
            line: finding.line + lineOffset,
          })),
        );
      else if (value && typeof value === 'object') Object.values(value).forEach(visit);
    }
    if (field === 'repository' && metadata[field] && typeof metadata[field] === 'object') {
      visit(metadata[field].url);
    } else visit(metadata[field]);
  }
  return findings;
}

export function checkPackageDirectory(directory) {
  const files = [];
  function walk(root) {
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      const path = resolve(root, entry.name);
      if (entry.isSymbolicLink()) throw new Error(`${path}: expected a regular file`);
      if (entry.isDirectory()) walk(path);
      else if (CODE.test(path) || PROSE.test(path) || entry.name === 'package.json')
        files.push(path);
    }
  }
  walk(directory);
  return {
    files,
    findings: files.flatMap((path) =>
      checkFile(path, readFileSync(path, 'utf8'), implementationProviders),
    ),
  };
}

export function assertPackageWriting(directory) {
  const { findings } = checkPackageDirectory(directory);
  if (findings.length)
    throw new Error(findings.map((f) => `${f.path}:${f.line}: ${f.rule}`).join('\n'));
}

export function checkTree(repo, revision) {
  const tree = snapshot(repo, revision);
  const files = publicFiles(tree);
  const findings = [];
  const providers = providerNames(tree.read('packages/sdk/src/generated/types.ts'));
  for (const path of files) {
    const text = tree.read(path);
    findings.push(...checkFile(path, text, providers));
  }
  return { files, findings };
}

export function checkPush(repo, refs, remote) {
  if (!refs.trim())
    throw new Error('Git supplied no push refs; refusing to guess the push contents');
  if (!remote || remote.startsWith('-')) throw new Error('A remote name is required');
  const tips = new Set();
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
        '.',
      ]);
      if (changed.trim()) commits.add(commit);
    }
  }
  const findings = [];
  let fileCount = 0;
  for (const tip of tips) {
    const result = checkTree(repo, tip);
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
  return { findings, fileCount, commitCount: commits.size, tipCount: tips.size };
}

function main() {
  const { values } = parseArgs({
    options: {
      'push-refs': { type: 'string' },
      remote: { type: 'string' },
      revision: { type: 'string' },
    },
  });
  if ((values['push-refs'] && values.revision) || (values.remote && !values['push-refs'])) {
    throw new Error('Choose a working-tree check, --revision, or --push-refs with --remote');
  }
  const repo = git(process.cwd(), ['rev-parse', '--show-toplevel']).trim();
  const result = values['push-refs']
    ? checkPush(repo, readFileSync(values['push-refs'], 'utf8'), values.remote)
    : checkTree(
        repo,
        values.revision === undefined
          ? undefined
          : git(repo, ['rev-parse', '--verify', `${values.revision}^{commit}`]).trim(),
      );
  for (const finding of result.findings) {
    console.error(
      `${finding.revision ? `${finding.revision} ` : ''}${finding.path}:${finding.line}: ${finding.rule}`,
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
