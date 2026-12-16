import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { filterReviewedFidoFindings } from '../packages/browser/scripts/public-fido-identifiers.mjs';

/** Public artifacts use a separate config with no directory or test exclusions. */
export function scanDirectorySecrets(
  directory,
  config = fileURLToPath(new URL('./public-secrets.toml', import.meta.url)),
) {
  const temporary = mkdtempSync(resolve(tmpdir(), 'content-secrets-'));
  try {
    const report = resolve(temporary, 'report.json');
    const result = spawnSync(
      'gitleaks',
      [
        'dir',
        resolve(directory),
        '--config',
        config,
        '--no-banner',
        '--redact',
        '--report-format',
        'json',
        '--report-path',
        report,
      ],
      { stdio: ['ignore', 'ignore', 'ignore'] },
    );
    if (result.error)
      throw new Error('secrets.tool: gitleaks is required and could not be executed');
    if (result.status !== 0 && result.status !== 1)
      throw new Error(`secrets.scanner: gitleaks failed with status ${result.status}`);
    const rawFindings = JSON.parse(readFileSync(report, 'utf8'));
    if (!Array.isArray(rawFindings)) throw new Error('secrets.report: invalid scanner report');
    const findings = filterReviewedFidoFindings(directory, rawFindings);
    return findings.map(({ File, StartLine, RuleID }) => ({
      path: File,
      line: StartLine,
      ruleId: `secrets.${RuleID}`,
      rule: 'Remove the credential and follow the credential-rotation procedure.',
    }));
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

export function assertDirectorySecrets(directory) {
  const findings = scanDirectorySecrets(directory);
  if (findings.length)
    throw new Error(findings.map((f) => `${f.path}:${f.line}: ${f.ruleId}: ${f.rule}`).join('\n'));
}
