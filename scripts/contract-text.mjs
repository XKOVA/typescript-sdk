/** Extract Solidity, shell, and TOML explanations without interpreting identifiers as prose. */
export function contractRanges(path, text) {
  const solidity = path.endsWith('.sol');
  const shell = path.endsWith('.sh') || /(?:^|\/)pre-push$/.test(path);
  const ranges = [];
  let i = 0;
  while (i < text.length) {
    const start = i;
    if ((solidity && text.startsWith('//', i)) || (!solidity && text[i] === '#')) {
      i = text.indexOf('\n', i);
      if (i < 0) i = text.length;
      if (!text.startsWith('#!', start)) ranges.push({ start, text: text.slice(start, i) });
    } else if (solidity && text.startsWith('/*', i)) {
      const end = text.indexOf('*/', i + 2);
      if (end < 0) throw new Error('content.syntax: unterminated Solidity comment');
      i = end + 2;
      ranges.push({
        start,
        text: text.slice(start, i).replace(/^[\t ]*\*(?!\/)/gm, (p) => ' '.repeat(p.length)),
      });
    } else if (text[i] === '"' || text[i] === "'") {
      const quote = text[i++];
      const multiline = !solidity && text.slice(start, start + 3) === quote.repeat(3);
      if (multiline) i = start + 3;
      const contentStart = i;
      while (i < text.length) {
        if (text[i] === '\\' && quote === '"') {
          i += 2;
          continue;
        }
        if (solidity && text[i] === '\\') {
          i += 2;
          continue;
        }
        if (text.slice(i, i + (multiline ? 3 : 1)) === quote.repeat(multiline ? 3 : 1)) break;
        i++;
      }
      if (i >= text.length) throw new Error('content.syntax: unterminated string');
      const prefix = text.slice(Math.max(0, start - 500), start);
      const message = solidity
        ? /\b(?:require|revert|console2?\.(?:log\w*))\s*\([^;{}]*$/.test(prefix)
        : shell
          ? /\b(?:echo|printf)\s+[^\n;]*$/.test(prefix)
          : /\b(?:description|summary|title)\s*=\s*$/.test(prefix);
      ranges.push({
        start: contentStart,
        text: text.slice(contentStart, i),
        contractValue: !message,
      });
      i += multiline ? 3 : 1;
    } else i++;
  }
  // Comment continuations form one explanation, so phrases split over lines remain visible.
  const joined = [];
  for (const range of ranges) {
    const previous = joined.at(-1);
    if (
      previous &&
      previous.contractValue === undefined &&
      range.contractValue === undefined &&
      /^\s*$/.test(text.slice(previous.end, range.start))
    ) {
      previous.text +=
        text.slice(previous.end, range.start).replace(/[^\n]/g, ' ') +
        range.text.replace(/^\s*(?:\/\/\/?|#)\s?/, (p) => ' '.repeat(p.length));
      previous.end = range.start + range.text.length;
    } else joined.push({ ...range, end: range.start + range.text.length });
  }
  return joined.map((range) =>
    range.contractValue !== undefined
      ? range
      : {
          ...range,
          text: range.text
            .replace(/(@(?:param|return)\s+)[A-Za-z_$][\w$]*/g, (m) => ' '.repeat(m.length))
            .replace(/`[^`\n]+`|\{[A-Za-z_$][\w$]*(?:[.()][\w$., ]*)?\}/g, (m) =>
              ' '.repeat(m.length),
            ),
        },
  );
}

/** Solidity imports are required build inputs, including imports in tests and scripts. */
export function solidityImports(text) {
  const tokens = solidityTokens(text).split('\n'),
    imports = [];
  for (let i = 0; i < tokens.length; i++)
    if (tokens[i] === 'import') {
      const statement = [];
      while (++i < tokens.length && tokens[i] !== ';') statement.push(tokens[i]);
      const paths = statement.filter((t) => /^["']/.test(t));
      if (i >= tokens.length || paths.length !== 1)
        throw new Error('source.import: malformed Solidity import');
      imports.push(paths[0].slice(1, -1));
    }
  return imports;
}

export function solidityTokens(text) {
  let code = text;
  for (const r of contractRanges('source.sol', text)
    .filter((r) => r.contractValue === undefined)
    .reverse())
    code =
      code.slice(0, r.start) +
      code.slice(r.start, r.end).replace(/[^\n]/g, ' ') +
      code.slice(r.end);
  return [
    ...code.matchAll(
      /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[A-Za-z_$][\w$]*|\d[\w.]*|<<=|>>=|\+\+|--|\*\*|<<|>>|<=|>=|==|!=|&&|\|\||\+=|-=|\*=|\/=|%=|\|=|&=|\^=|=>|:=|[^\s]/g,
    ),
  ]
    .map((m) => m[0])
    .join('\n');
}
