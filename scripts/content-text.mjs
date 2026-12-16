import ts from 'typescript';
import { contractRanges } from './contract-text.mjs';

/** Decode supported prose encodings while retaining offsets into the original input. */
export function normalizeProse(text) {
  const named = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    mdash: String.fromCodePoint(8212),
  };
  let value = '';
  const offsets = [];
  const token =
    /&(?:#(x[\da-f]+|\d+)|([a-z]+));|\\u\{([\da-f]+)\}|\\u([\da-f]{4})|\\x([\da-f]{2})|\\([nrt])|\*{1,3}|(?<!\w)_{1,3}(?!\w)/giu;
  let end = 0;
  function append(part, start, encoded = false) {
    value += part;
    for (let i = 0; i < part.length; i++) offsets.push(encoded ? start : start + i);
  }
  for (const match of text.matchAll(token)) {
    append(text.slice(end, match.index), end);
    let decoded = match[0];
    if (match[1]) {
      const n = match[1].toLowerCase();
      const point = Number.parseInt(
        n.startsWith('x') ? n.slice(1) : n,
        n.startsWith('x') ? 16 : 10,
      );
      if (point <= 0x10ffff) decoded = String.fromCodePoint(point);
    } else if (match[2]) decoded = named[match[2].toLowerCase()] ?? match[0];
    else if (match[3] || match[4] || match[5]) {
      const point = Number.parseInt(match[3] || match[4] || match[5], 16);
      if (point <= 0x10ffff) decoded = String.fromCodePoint(point);
    } else if (match[6]) decoded = { n: '\n', r: '\r', t: '\t' }[match[6]];
    else decoded = '';
    append(decoded, match.index, true);
    end = match.index + match[0].length;
  }
  append(text.slice(end), end);
  return { text: value, offsets };
}

export function codeRanges(path, text) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const ranges = new Map();
  function comments(position, trailing) {
    for (const range of (trailing
      ? ts.getTrailingCommentRanges(text, position)
      : ts.getLeadingCommentRanges(text, position)) ?? []) {
      ranges.set(range.pos, {
        kind: 'comment',
        start: range.pos,
        text: text
          .slice(range.pos, range.end)
          .replace(/^[\t ]*\*(?!\/)/gm, (prefix) => ' '.repeat(prefix.length)),
      });
    }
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
      const moduleName =
        ((ts.isImportDeclaration(node.parent) || ts.isExportDeclaration(node.parent)) &&
          node.parent.moduleSpecifier === node) ||
        (ts.isCallExpression(node.parent) &&
          (node.parent.expression.kind === ts.SyntaxKind.ImportKeyword ||
            node.parent.expression.getText(source) === 'require' ||
            (ts.isPropertyAccessExpression(node.parent.expression) &&
              ts.isIdentifier(node.parent.expression.expression) &&
              ((node.parent.expression.expression.text === 'require' &&
                node.parent.expression.name.text === 'resolve') ||
               (node.parent.expression.expression.text === 'vi' &&
                node.parent.expression.name.text === 'mock')) &&
              /^(?:@[-\w.]+\/)?[-\w.]+(?:\/[-\w.]+)*$/.test(node.text))) &&
          node.parent.arguments[0] === node);
      if (!moduleName)
        ranges.set(node.getStart(source), {
          start: node.getStart(source),
          text: node.text,
          contractValue: ts.isLiteralTypeNode(node.parent),
        });
    }
    for (const child of node.getChildren(source)) visit(child);
  }
  visit(source);
  return [...ranges.values()];
}

/** Extract explanations and descriptive attributes, preserving embedded code contracts. */
export function contentRanges(path, text) {
  if (/\.(?:sol|sh|toml)$|(?:^|\/)pre-push$/.test(path)) return contractRanges(path, text);
  if (/\.(?:[cm]?[jt]sx?)$/i.test(path)) return codeRanges(path, text);
  const ranges = [];
  let prose = text;
  function mask(start, length) {
    prose =
      prose.slice(0, start) +
      text.slice(start, start + length).replace(/[^\n]/g, ' ') +
      prose.slice(start + length);
  }
  if (/\.(?:html|xml|svg)$/i.test(path)) {
    for (const match of text.matchAll(/<(script|style|svg)\b[^>]*>[\s\S]*?<\/\1>/gi))
      mask(match.index, match[0].length);
    for (const match of text.matchAll(/<code\b[^>]*>([\s\S]*?)<\/code>/gi)) {
      const start = match.index + match[0].indexOf('>') + 1;
      const decoded = normalizeProse(match[1]);
      if (/\b(?:import|const|export|throw|function)\b/.test(decoded.text)) {
        for (const range of codeRanges('snippet.ts', decoded.text))
          ranges.push({ ...range, start: start + (decoded.offsets[range.start] ?? range.start) });
      }
      mask(match.index, match[0].length);
    }
    for (const match of text.matchAll(/<[^>]+>/g)) {
      for (const attr of match[0].matchAll(
        /\b(?:alt|title|aria-label|content)\s*=\s*(["'])([\s\S]*?)\1/gi,
      ))
        ranges.push({ start: match.index + attr.index, text: attr[2] });
      mask(match.index, match[0].length);
    }
  } else if (/\.(?:md|mdx|txt|rst)$/i.test(path)) {
    for (const match of text.matchAll(/^(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)^\1[\t ]*$/gm)) {
      if (/^(?:[cm]?[jt]s|[jt]sx|typescript|javascript)\b/i.test(match[2].trim())) {
        const start = match.index + match[0].indexOf('\n') + 1;
        for (const range of codeRanges('snippet.ts', match[3]))
          ranges.push({ ...range, start: start + range.start });
      }
      mask(match.index, match[0].length);
    }
    for (const match of prose.matchAll(/(`+)[^\n]*?\1/g)) mask(match.index, match[0].length);
    // Link destinations are contract locations; link labels remain explanatory prose.
    for (const match of prose.matchAll(/\]\(([^)]+)\)/g)) mask(match.index + 2, match[1].length);
  }
  ranges.push({ start: 0, text: prose });
  return ranges;
}
