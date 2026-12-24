// Trägt in die HTML-Seiten ein, welche Module gebraucht werden (modulepreload). Der Browser holt sie dann alle auf einmal, statt sich Datei für Datei
// durch die Importe zu hangeln. Nach neuen oder umbenannten Modulen ausführen: npm run vorladen. Der Test test/dateien.mjs meldet, wenn es vergessen wurde.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
export const SEITEN = { 'index.html': 'src/client/main.mjs', 'host.html': 'src/client/host.mjs', 'modell.html': 'src/client/modell.mjs' };
const VON = '<!-- Vorladen Anfang (erzeugt mit: npm run vorladen) -->\n', BIS = '<!-- Vorladen Ende -->';
export function module(start) {               // alle fest eingebundenen Module, in der Reihenfolge des Findens
  const da = new Set(), los = f => {
    if (da.has(f)) return; da.add(f);
    for (const [, ziel] of fs.readFileSync(path.join(PUBLIC, f), 'utf8').matchAll(/^\s*(?:import|export)\s+(?:[^'"();]*?\bfrom\s*)?['"]([^'"]+)['"]/gm)) los(ziel === 'three' ? 'vendor/three.module.js' : path.posix.join(path.posix.dirname(f), ziel));
  };
  los(start); return [...da];
}
export function mitVorladen(seite) {
  const s = fs.readFileSync(path.join(PUBLIC, seite), 'utf8'), a = s.indexOf(VON) + VON.length, b = s.indexOf(BIS);
  if (a < VON.length || b < 0) throw new Error(seite + ': Markierung „Vorladen“ fehlt');
  return s.slice(0, a) + module(SEITEN[seite]).map(f => `<link rel="modulepreload" href="${f}">`).join('') + '\n' + s.slice(b);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const seite of Object.keys(SEITEN)) { fs.writeFileSync(path.join(PUBLIC, seite), mitVorladen(seite)); console.log(seite, module(SEITEN[seite]).length, 'Module'); }
