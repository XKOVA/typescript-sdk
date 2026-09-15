#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { collectLinks, checkRelativeLinks, checkExternalLinks } from './content-links.mjs';

const { values } = parseArgs({
  options: {
    directory: { type: 'string' },
    live: { type: 'boolean', default: false },
    portal: { type: 'boolean', default: false },
    report: { type: 'string' },
  },
});
if (!values.directory)
  throw new Error('links.directory: select a final documentation or repository directory');
const collection = collectLinks(values.directory, { portal: values.portal });
const findings = checkRelativeLinks(collection);
const external = values.live ? await checkExternalLinks(collection.links) : [];
for (const result of external.filter((item) => !item.ok)) {
  for (const origin of collection.links.filter((link) => link.url === result.url)) {
    findings.push({
      ...origin,
      ruleId: 'links.external',
      rule: `${result.error || `HTTP ${result.status}`}. Verify the resource or correct the source link.`,
    });
  }
}
if (values.report)
  writeFileSync(
    values.report,
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        mode: values.live ? 'live' : 'offline',
        files: collection.files.length,
        references: collection.links.length,
        findings,
        external,
      },
      null,
      2,
    ) + '\n',
  );
for (const finding of findings)
  console.error(`${finding.path}:${finding.line}: ${finding.ruleId}: ${finding.rule}`);
console.log(
  `Content links: ${collection.files.length} files, ${collection.links.length} references, ${external.length} live URLs, ${findings.length} finding(s).`,
);
process.exitCode = findings.length ? 1 : 0;
