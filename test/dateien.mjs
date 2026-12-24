// Prüft die ausgelieferten Dateien und den Webserver: fehlt etwas, stimmt die Vorlade-Liste, werden Dateien gepackt und nur bei Änderung geschickt?
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { PUBLIC, SEITEN, module, mitVorladen } from '../scripts/vorladen.mjs';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FEHL ') + m); if (!c) process.exitCode = 1; };
const alle = fs.readdirSync(PUBLIC, { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => fs.statSync(path.join(PUBLIC, f)).isFile()), da = new Set(alle), lies = f => fs.readFileSync(path.join(PUBLIC, f), 'utf8');

for (const s of Object.keys(SEITEN)) ok(lies(s) === mitVorladen(s), `${s}: Vorlade-Liste aktuell (${module(SEITEN[s]).length} Module) – sonst „npm run vorladen“ ausführen`);
const fehlt = [];                               // im Code genannte Bilder, Modelle, Daten und Seiten
for (const f of alle.filter(x => /\.(html|mjs|css|webmanifest)$/.test(x) && !x.startsWith('vendor/'))) for (const [, z] of lies(f).matchAll(/['"`(/]((?:assets|models|src|vendor)\/[\w./-]+\.\w+|[\w-]+\.(?:json|webmanifest|ico|html|svg))['"`)]/g)) if (!da.has(z) && !['models.json', 'objekte.json', 'version.json', 'qr.svg', 'index.json', 'fern/index.json'].includes(z)) fehlt.push(f + ' → ' + z);
ok(!fehlt.length, 'Alle genannten Dateien sind vorhanden' + (fehlt.length ? ': ' + fehlt.join(', ') : ''));
const json = alle.filter(f => /\.(json|webmanifest)$/.test(f)); ok(json.every(f => { try { JSON.parse(lies(f)); return true; } catch { return false; } }), `${json.length} JSON-Dateien lesbar`);
const ungenutzt = alle.filter(f => /^src\/.*\.mjs$/.test(f)), benutzt = new Set(Object.values(SEITEN).flatMap(module)); for (const d of ['src/client/blender.mjs', 'src/client/podium3d.mjs']) for (const m of module(d)) benutzt.add(m);
ok(ungenutzt.every(f => benutzt.has(f)), 'Kein verwaistes Modul' + (ungenutzt.filter(f => !benutzt.has(f)).map(f => ' ' + f).join('')));
ok(!alle.some(f => /(^|\/)\.env|passwor[dt]/i.test(f)), 'Keine Zugangsdaten im ausgelieferten Ordner');

const PORT = 8127, srv = spawn('node', ['server.mjs'], { cwd: path.join(PUBLIC, '..'), env: { ...process.env, PORT, HOST_PASSWORD: 'geheim-im-test' }, stdio: ['ignore', 'pipe', 'inherit'] }); let log = '';
await new Promise(r => srv.stdout.on('data', d => { log += d; if (log.includes('Lehrkraft')) r(); }));
const hol = (p, kopf = {}, method = 'GET') => new Promise((r, n) => http.request({ port: PORT, path: p, method, headers: kopf }, a => { const t = []; a.on('data', d => t.push(d)); a.on('end', () => r({ s: a.statusCode, k: a.headers, d: Buffer.concat(t) })); }).on('error', n).end());
const i = await hol('/'); ok(i.s === 200 && /text\/html/.test(i.k['content-type']) && i.k['x-content-type-options'] === 'nosniff', 'Startseite');
const roh = fs.statSync(path.join(PUBLIC, 'map_data.json')).size, gz = await hol('/map_data.json', { 'Accept-Encoding': 'gzip' }); ok(gz.k['content-encoding'] === 'gzip' && gz.d.length < roh / 3 && gz.k.vary === 'Accept-Encoding', `Karte gepackt: ${Math.round(roh / 1000)} → ${Math.round(gz.d.length / 1000)} KB`);
const viele = await Promise.all([...Array(30)].map(() => hol('/map_data.json', { 'Accept-Encoding': 'gzip, br' }))); ok(viele.every(a => a.s === 200 && a.d.length === viele[0].d.length), '30 Geräte gleichzeitig');
ok((await hol('/map_data.json', { 'If-None-Match': gz.k.etag })).s === 304, 'Unverändert: 304, nichts erneut geladen');
ok((await hol('/', {}, 'POST')).s === 405 && (await hol('/', {}, 'HEAD')).d.length === 0, 'Nur GET und HEAD');
for (const p of ['/../server.mjs', '/%2e%2e/server.mjs', '/..%2fserver.mjs', '/%00', '/.git/config', '/src', '/gibts-nicht']) { const a = await hol(p); if (![400, 403, 404].includes(a.s)) ok(false, `${p} → ${a.s}`); } ok(true, 'Keine Dateien außerhalb von public/');
for (const p of ['/healthz', '/version.json', '/models.json', '/objekte.json', '/qr.svg', '/robots.txt', '/favicon.ico', '/spiel.webmanifest']) { const a = await hol(p); if (a.s !== 200) ok(false, p + ' → ' + a.s); } ok(true, 'Sonderadressen antworten');
ok(!log.includes('geheim-im-test'), 'Passwort steht nicht im Protokoll');
const zu = new Promise(r => srv.on('exit', r)); srv.kill('SIGTERM'); ok(await Promise.race([zu.then(() => true), new Promise(r => setTimeout(() => r(false), 3000))]), 'Server beendet sich sauber (Deploy)');
process.exit(process.exitCode || 0);
