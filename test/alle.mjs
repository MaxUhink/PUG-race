// Führt alle Tests nacheinander aus (npm test). Einzeln: node test/<name>.mjs · Auswahl: npm test -- soccer relay
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const DIR = fileURLToPath(new URL('.', import.meta.url)), wahl = process.argv.slice(2), namen = fs.readdirSync(DIR).filter(f => f.endsWith('.mjs') && f !== 'alle.mjs').map(f => f.slice(0, -4)).filter(n => !wahl.length || wahl.includes(n));
let schlecht = 0, punkte = 0;
for (const n of namen) {
  const t = Date.now(), r = spawnSync(process.execPath, [DIR + n + '.mjs'], { cwd: DIR + '..', encoding: 'utf8', timeout: 180000 }), out = r.stdout || '', gut = r.status === 0 && !/^FEHL/m.test(out); punkte += (out.match(/^OK/gm) || []).length;
  console.log(`${gut ? '✅' : '❌'} ${n.padEnd(12)} ${((Date.now() - t) / 1000).toFixed(1)} s`); if (!gut) { schlecht++; console.log(out.split('\n').filter(l => l.startsWith('FEHL')).join('\n') || out.slice(-1500), (r.stderr || '').slice(-1500), r.error?.message || ''); }
}
console.log(`\n${namen.length - schlecht} von ${namen.length} Testdateien in Ordnung, ${punkte} Prüfpunkte.`); process.exit(schlecht ? 1 : 0);
