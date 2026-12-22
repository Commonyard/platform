// Usage: node check.mjs [buildings folder] [file with `git diff --name-status --no-renames` output]
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkBuilding, checkScope } from './lib/building.mjs';

const dir = process.argv[2] ?? fileURLToPath(new URL('./buildings/', import.meta.url));
let failed = false;
const report = (label, problems) => {
  if (problems.length) failed = true;
  console.log(`${problems.length ? 'FAIL' : 'ok  '} ${label}`);
  for (const p of problems) console.log(`       - ${p}`);
};

for (const name of readdirSync(dir).sort()) {
  const path = join(dir, name);
  // lstat: a link to another file on the machine must not be followed.
  if (!lstatSync(path).isFile()) report(JSON.stringify(name), ['only plain files are allowed here']);
  else report(JSON.stringify(name), checkBuilding(name, readFileSync(path, 'utf8')));
}
if (process.argv[3]) {
  const changes = readFileSync(process.argv[3], 'utf8').split('\n').filter(Boolean)
    .map((line) => { const [status, path] = line.split('\t'); return { status, path }; });
  report('scope of the pull request', checkScope(changes));
}
process.exit(failed ? 1 : 0);
