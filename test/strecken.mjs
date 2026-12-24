// Ein Computerfahrer fährt jede Strecke eine Runde weit ab: Ist sie überall befahrbar?
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const r = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/check-course.mjs', import.meta.url)), '1'], { encoding: 'utf8' });
process.stdout.write(r.stdout); process.stderr.write(r.stderr); process.exit(r.status || 0);
