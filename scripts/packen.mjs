// Packt alle größeren Textdateien und Modelle einmal mit Brotli auf höchster Stufe nach .gepackt/ (läuft automatisch nach „npm install“, also auch
// bei jedem Deploy auf Render). Der Server liefert die gepackte Fassung nur aus, wenn ihre Kennung zum aktuellen Inhalt passt; fehlt sie, packt er selbst mit gzip.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { inhaltsKennung } from '../server/packung.mjs';
const WURZEL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), AUS = path.join(WURZEL, '.gepackt'), C = zlib.constants, br = promisify(zlib.brotliCompress);
if (process.env.GITHUB_ACTIONS) process.exit(0);      // im Test-Ablauf unnötig
try {
  const t0 = Date.now(), dateien = fs.readdirSync(path.join(WURZEL, 'public'), { recursive: true }).map(f => path.join(WURZEL, 'public', f)).filter(f => /\.(html|mjs|js|css|json|svg|glb|webmanifest)$/.test(f) && fs.statSync(f).size > 1000);
  fs.mkdirSync(AUS, { recursive: true }); let vor = 0, nach = 0, neu = 0; const da = new Set();
  await Promise.all(dateien.map(async f => {
    const d = fs.readFileSync(f), name = inhaltsKennung(d) + '.br', ziel = path.join(AUS, name); da.add(name);
    if (!fs.existsSync(ziel)) { const z = await br(d, { params: { [C.BROTLI_PARAM_QUALITY]: 11, [C.BROTLI_PARAM_LGWIN]: 22, [C.BROTLI_PARAM_SIZE_HINT]: d.length } }); fs.writeFileSync(ziel + '.neu', z); fs.renameSync(ziel + '.neu', ziel); neu++; }
    vor += d.length; nach += fs.statSync(ziel).size;
  }));
  for (const f of fs.readdirSync(AUS)) if (!da.has(f)) fs.rmSync(path.join(AUS, f), { force: true });      // alte Fassungen weg
  console.log(`Gepackt: ${dateien.length} Dateien (${neu} neu), ${(vor / 1e6).toFixed(1)} MB -> ${(nach / 1e6).toFixed(1)} MB in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
} catch (e) { console.warn('Packen übersprungen (Spiel läuft trotzdem):', e.message); }      // darf einen Deploy nie verhindern
