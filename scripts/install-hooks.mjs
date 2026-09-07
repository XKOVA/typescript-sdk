import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';

const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
if (realpathSync(top) !== realpathSync(process.cwd())) {
  throw new Error('Install dependencies from the SDK repository root.');
}
execFileSync('git', ['config', '--local', 'core.hooksPath', '.githooks'], { stdio: 'inherit' });
console.log('SDK pre-push hook installed.');
