import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { normalizeProse, codeRanges } from './content-text.mjs';
import { contractRanges } from './contract-text.mjs';

export function extractLinks(path, text) {
  if (/\.(?:[cm]?[jt]sx?|sol)$/i.test(path)) {
    return (
      path.endsWith('.sol')
        ? contractRanges(path, text).filter((r) => r.contractValue === undefined)
        : codeRanges(path, text).filter((r) => r.kind === 'comment')
    ).flatMap((range) =>
      extractLinks('comment.md', range.text).map((link) => ({
        ...link,
        path,
        line: link.line + text.slice(0, range.start).split('\n').length - 1,
      })),
    );
  }
  const links = new Map();
  function add(url, position, kind = 'link') {
    url = normalizeProse(url).text.trim();
    if (!url || /\$\{|\{[^}]+\}/.test(url)) return;
    if (url.startsWith('git+https://')) url = url.slice(4);
    if (/^https:\/\/github\.com\/[^/]+\/[^/]+\.git$/.test(url)) url = url.slice(0, -4);
    const line = text.slice(0, position).split('\n').length;
    links.set(`${line}:${url}`, {
      path,
      line,
      url,
      kind,
      ...(/\/(?:assets\/nav|data\/search-index)\.json$/.test(path)
        ? { base: dirname(dirname(path)) }
        : {}),
    });
  }
  if (/\.json$/.test(path)) {
    function visit(value, key, ancestry = []) {
      if (typeof value === 'string') {
        if (
          ['href', 'url', 'homepage'].includes(key) &&
          !(ancestry.includes('servers') && key === 'url')
        )
          add(value, Math.max(0, text.indexOf(JSON.stringify(value))), 'metadata');
        else if (['description', 'summary', 'text', 'content'].includes(key)) {
          const language =
            key === 'content' && /(?:^|\/)verification\/(?:inputs|legacy-v1)\.json$/.test(path)
              ? 'embedded.sol'
              : 'description.md';
          for (const link of extractLinks(language, value))
            links.set(key + ':' + link.url, {
              ...link,
              path,
              line: Math.max(
                0,
                text.slice(0, text.indexOf(JSON.stringify(value))).split('\n').length,
              ),
            });
        }
      } else if (value && typeof value === 'object')
        for (const [name, child] of Object.entries(value)) visit(child, name, [...ancestry, key]);
    }
    visit(JSON.parse(text));
    return [...links.values()];
  }
  for (const match of text.matchAll(/\b(?:href|src)\s*=\s*(["'])([^"']+)\1/gi))
    add(match[2], match.index, /^src/i.test(match[0]) ? 'asset' : 'link');
  if (/\.html$/.test(path)) {
    for (const script of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
      for (const match of script[1].matchAll(/\burl\s*:\s*(["'])([^"']+)\1/g))
        add(match[2], script.index + script[0].indexOf(script[1]) + match.index, 'asset');
    }
  }
  for (const match of text.matchAll(
    /\]\(([^\s)]+)(?:\s+[^)]*)?\)|^\s*\[[^\]]+\]:\s*(\S+)|<(https?:\/\/[^>]+)>/gm,
  ))
    add(match[1] || match[2] || match[3], match.index);
  for (const match of text.matchAll(/<meta\b[^>]+>/gi)) {
    if (/\b(?:og:(?:image|url)|twitter:image)(?![:\w])/.test(match[0])) {
      const content = match[0].match(/\bcontent\s*=\s*(["'])(.*?)\1/);
      if (content) add(content[2], match.index, /image/.test(match[0]) ? 'asset' : 'metadata');
    }
  }
  for (const match of text.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/g))
    add(match[1], match.index, 'metadata');
  return [...links.values()];
}

export function collectLinks(directory, options = {}) {
  const root = resolve(directory);
  const links = [];
  const files = [];
  function walk(parent) {
    for (const entry of readdirSync(parent, { withFileTypes: true })) {
      if (['node_modules', '.git', 'dist', 'publish', 'artifacts'].includes(entry.name)) continue;
      if (entry.isSymbolicLink()) throw new Error('links.type: a linked input is forbidden');
      if (entry.isDirectory()) {
        if (
          !['node_modules', '.git', 'dist', 'publish', 'artifacts'].includes(entry.name) &&
          !(options.portal && entry.name === 'gen')
        )
          walk(resolve(parent, entry.name));
      } else if (/\.(?:html|md|mdx|txt|json|xml|svg|[cm]?[jt]sx?)$/.test(entry.name)) {
        if (/\.(?:test|node-test)\.[cm]?[jt]sx?$/.test(entry.name)) continue;
        const path = resolve(parent, entry.name);
        files.push(path);
        links.push(...extractLinks(path, readFileSync(path, 'utf8')));
      }
    }
  }
  walk(root);
  return { root, files, links };
}

export function checkRelativeLinks({ root, links }) {
  const findings = [];
  for (const link of links) {
    if (/^(?:https?:|mailto:|tel:|data:|\/\/)/.test(link.url)) continue;
    const [location, fragment] = link.url.split('#');
    const target = resolve(
      link.base || dirname(link.path),
      decodeURIComponent((location || '').split('?')[0] || link.path),
    );
    if (!target.startsWith(root + '/'))
      throw new Error('links.path: a link escapes its documentation root');
    let text;
    try {
      const stat = lstatSync(target);
      if (stat.isDirectory()) {
        if (fragment)
          findings.push({
            ...link,
            ruleId: 'links.missing-anchor',
            rule: 'A directory has no document fragment.',
          });
        continue;
      }
      if (!stat.isFile())
        throw new Error('links.type: linked targets must be regular files or directories');
      text = readFileSync(target, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      findings.push({
        ...link,
        ruleId: 'links.missing-target',
        rule: 'The linked file does not exist.',
      });
      continue;
    }
    if (!fragment) continue;
    const id = decodeURIComponent(fragment);
    const ids = new Set(
      [...text.matchAll(/\b(?:id|name)\s*=\s*(["'])([^"']+)\1/g)].map(
        (m) => normalizeProse(m[2]).text,
      ),
    );
    if (/\.md(?:x)?$/.test(target)) {
      const used = new Map();
      for (const heading of text.matchAll(/^#{1,6}\s+(.+?)\s*#*$/gm)) {
        const slug = normalizeProse(heading[1])
          .text.toLowerCase()
          .replace(/[^\p{L}\p{N}\s_-]/gu, '')
          .replace(/\s/g, '-');
        const count = used.get(slug) ?? 0;
        ids.add(slug + (count ? `-${count}` : ''));
        used.set(slug, count + 1);
      }
    }
    if (!ids.has(id))
      findings.push({
        ...link,
        ruleId: 'links.missing-anchor',
        rule: 'The linked fragment does not exist in the target file.',
      });
  }
  return findings;
}

/** GET is the verification method. No HEAD retry or alternative destination can make a bad link pass. */
export async function checkExternalLink(url, request = fetch, options = {}) {
  let current = new URL(url);
  const visited = new Set();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 12000);
  try {
    for (let redirects = 0; redirects <= 6; redirects++) {
      if (!['http:', 'https:'].includes(current.protocol) || current.username || current.password)
        throw new Error('links.scheme: unsupported or credential-bearing URL');
      if (visited.has(current.href)) throw new Error('links.redirect: redirect loop');
      visited.add(current.href);
      const response = await request(current, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: { 'User-Agent': 'XKOVA-Documentation-Link-Check/1.0' },
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) throw new Error('links.redirect: missing redirect destination');
        await response.body?.cancel();
        const fragment = current.hash;
        current = new URL(location, current);
        if (!location.includes('#')) current.hash = fragment;
        continue;
      }
      const ok = response.status >= 200 && response.status < 300;
      if (ok && current.hash && /html/i.test(response.headers.get('content-type') || '')) {
        const reader = response.body?.getReader();
        let size = 0;
        const chunks = [];
        if (reader)
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > 2_000_000) {
              await reader.cancel();
              throw new Error('links.size: fragment document exceeds inspection limit');
            }
            chunks.push(value);
          }
        const html = Buffer.concat(chunks).toString('utf8');
        const id = decodeURIComponent(current.hash.slice(1));
        const ids = new Set(
          [...html.matchAll(/\b(?:id|name)\s*=\s*(["'])([^"']+)\1/g)].map(
            (m) => normalizeProse(m[2]).text,
          ),
        );
        if (!ids.has(id) && !(current.hostname === 'github.com' && ids.has('user-content-' + id)))
          return {
            url,
            finalUrl: current.href,
            status: response.status,
            ok: false,
            error: 'links.missing-anchor',
          };
      } else await response.body?.cancel();
      return { url, finalUrl: current.href, status: response.status, ok };
    }
    throw new Error('links.redirect: redirect limit exceeded');
  } catch (error) {
    return {
      url,
      finalUrl: current.href,
      ok: false,
      error: error.name === 'AbortError' ? 'links.timeout' : error.message,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function checkExternalLinks(links, options = {}) {
  const urls = [
    ...new Set(links.filter(({ url }) => /^https?:\/\//.test(url)).map(({ url }) => url)),
  ].sort();
  const results = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(options.concurrency ?? 6, urls.length) }, async () => {
      while (next < urls.length)
        results.push(await checkExternalLink(urls[next++], options.request, options));
    }),
  );
  return results.sort((a, b) => a.url.localeCompare(b.url));
}
