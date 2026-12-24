// Spiel-Server: liefert die Webseiten aus (public/) UND betreibt den Mehrspieler-Raum per WebSocket (/ws).
//   Start:  npm start         -> http://localhost:8080  (Spieler)   http://localhost:8080/host.html  (Lehrkraft)
//   Passwort der Lehrkraft:  Umgebungsvariable HOST_PASSWORD (sonst wird beim Start ein zufälliges ausgegeben)
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { buildWorld } from './public/src/shared/world.mjs';
import { Room } from './server/room.mjs';
import QRCode from 'qrcode';
import { COURSES } from './public/src/shared/config.mjs';
import { inhaltsKennung, PACKBAR } from './server/packung.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const PORT = parseInt(process.env.PORT, 10) || 8080;
const PACK = path.join(path.dirname(fileURLToPath(import.meta.url)), '.gepackt');      // vorab stark komprimierte Dateien (scripts/packen.mjs, läuft nach npm install)
const MIME = { '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const FASSUNG = { commit: (process.env.RENDER_GIT_COMMIT || '').replace(/[^0-9a-f]/gi, '').slice(0, 7) || 'lokal', seit: new Date().toISOString() };      // Render setzt RENDER_GIT_COMMIT: zeigt, welche Fassung wirklich läuft
const hostPassword = process.env.HOST_PASSWORD || Array.from({ length: 8 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[crypto.randomInt(31)]).join('');

const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'map_data.json'), 'utf8'));
try { map.places = JSON.parse(fs.readFileSync(path.join(ROOT, 'places.json'), 'utf8')); } catch { map.places = []; }
try { map.b3d = JSON.parse(fs.readFileSync(path.join(ROOT, 'buildings3d.json'), 'utf8')); } catch { map.b3d = null; }   // echte Grundrisse für die Kollision (wie im Browser)
const room = new Room(() => buildWorld(map), { hostPassword, log: m => console.log(new Date().toISOString().slice(11, 19), m) });
// Strecken beim Start bauen: Fehler sofort sehen, erster Spielstart ohne Verzögerung
for (const { id } of COURSES) { try { room.courseFor(id); } catch (e) { console.error('Strecke', id, 'nicht baubar:', e.message); } }

const server = http.createServer((req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'same-origin');
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end(); }
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
  if (p === '/healthz') { res.writeHead(200); return res.end('ok'); }
  if (p === '/version.json') { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' }); return res.end(JSON.stringify(FASSUNG)); }
  if (p === '/models.json') {                // eigene Fahrzeug-Modelle: public/models/<art>.glb (bis 3 MB)
    return fs.readdir(path.join(ROOT, 'models'), (e, l) => {
      const out = {}; for (const f of l || []) { const m = /^([a-z]+)\.glb$/.exec(f); if (m) { try { const s = fs.statSync(path.join(ROOT, 'models', f)); if (s.size <= 3e6) out[m[1]] = s.size; } catch { /* egal */ } } }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' }); res.end(JSON.stringify(out));
    });
  }
  if (p === '/objekte.json') {               // eigene Gegenstände/Gebäude: public/models/objekte/<name>_<x>_<y>_<drehung>[_haus].glb
    return fs.readdir(path.join(ROOT, 'models', 'objekte'), (e, l) => {
      const out = []; for (const f of (l || []).filter(n => /\.glb$/i.test(n)).sort().slice(0, 40)) { try { out.push({ datei: f, bytes: fs.statSync(path.join(ROOT, 'models', 'objekte', f)).size }); } catch { /* egal */ } }
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' }); res.end(JSON.stringify(out));
    });
  }
  if (p === '/qr.svg') {                     // QR-Code zur Spieleradresse (für Tafel und Lobby)
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost').replace(/[^\w.:-]/g, '');
    const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0] === 'https' ? 'https' : 'http';
    QRCode.toString(`${proto}://${host}/`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' })
      .then(svg => { res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-cache' }); res.end(svg); })
      .catch(() => { res.writeHead(500); res.end(); });
    return;
  }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT + path.sep) || p.includes('\0')) { res.writeHead(403); return res.end(); }
  ausliefern(file, req, res).catch(() => { if (!res.headersSent) res.writeHead(404); res.end('Nicht gefunden'); });
});

// ---- Dateien ausliefern: nur bei Änderung, so klein wie möglich, und jede Datei höchstens einmal packen (auch wenn 30 Geräte gleichzeitig kommen) ----
const stand = new Map();     // Datei -> { sig, etag }
const gepackt = new Map();   // etag + Verfahren -> Promise mit den fertigen Daten
async function etagVon(file) {
  const st = await fs.promises.stat(file); if (!st.isFile()) throw new Error('keine Datei');
  const sig = `${st.size}-${Math.round(st.mtimeMs)}`, alt = stand.get(file); if (alt?.sig === sig) return alt.etag;
  const etag = inhaltsKennung(await fs.promises.readFile(file)); stand.set(file, { sig, etag }); return etag;      // nach Inhalt: ein neues Deployment lädt nur wirklich geänderte Dateien neu
}
function packen(file, etag, art) {
  const k = art + etag;
  if (!gepackt.has(k)) gepackt.set(k, (art === 'br' ? fs.promises.readFile(path.join(PACK, etag + '.br')) : fs.promises.readFile(file).then(d => new Promise((ok, no) => zlib.gzip(d, { level: 7 }, (e, z) => (e ? no(e) : ok(z)))))).catch(() => null));
  return gepackt.get(k);
}
async function ausliefern(file, req, res) {
  const etag = await etagVon(file), type = MIME[path.extname(file)] || 'application/octet-stream', kopf = { ETag: `"${etag}"`, 'Cache-Control': 'no-cache' };
  const text = PACKBAR.test(type), kann = String(req.headers['accept-encoding'] || ''); if (text) kopf.Vary = 'Accept-Encoding';
  if (req.headers['if-none-match'] === kopf.ETag) { res.writeHead(304, kopf); return res.end(); }      // unverändert: nichts erneut senden (30 Geräte im Schul-WLAN)
  let art = null, data = null;
  if (text && /\bbr\b/.test(kann)) { data = await packen(file, etag, 'br'); if (data) art = 'br'; }
  if (text && !data && /\bgzip\b/.test(kann)) { data = await packen(file, etag, 'gzip'); if (data) art = 'gzip'; }
  data ||= await fs.promises.readFile(file);
  res.writeHead(200, { ...kopf, 'Content-Type': type, 'Content-Length': data.length, ...(art ? { 'Content-Encoding': art } : {}) }); res.end(data);
}

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 2048 });
wss.on('connection', ws => {
  const conn = { send: o => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); }, sendRaw: s => { if (ws.readyState === 1 && ws.bufferedAmount < 256e3) ws.send(s); }, close: () => ws.close(), player: null };
  ws.isAlive = true; ws.on('pong', () => (ws.isAlive = true));
  room.connect(conn);
  let win = Date.now(), cnt = 0;           // höchstens 60 Nachrichten pro Sekunde je Verbindung (normal: ~20)
  ws.on('message', d => { const n = Date.now(); if (n - win > 1000) { win = n; cnt = 0; } if (++cnt > 60) return; let m; try { m = JSON.parse(d); } catch { return; } try { room.message(conn, m); } catch (e) { console.error('Fehler bei Nachricht', e); } });
  ws.on('close', () => room.disconnect(conn));
  ws.on('error', () => {});
});
// tote Verbindungen erkennen (Gerät aus, WLAN weg) und den Raum im Takt weiterlaufen lassen
setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); } }, 10000);
let last = Date.now();
setInterval(() => { const n = Date.now(), dt = Math.min((n - last) / 1000, 0.5); last = n; try { room.tick(dt); } catch (e) { console.error('Tick-Fehler', e); } }, 66);

// Render beendet den alten Server beim Deploy mit SIGTERM: Verbindungen sauber schließen, die Geräte verbinden sich von selbst mit dem neuen
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { for (const ws of wss.clients) ws.close(1012, 'Neustart'); server.close(); setTimeout(() => process.exit(0), 300); });

server.listen(PORT, () => {
  console.log(`Spiel läuft:   http://localhost:${PORT}`);
  console.log(`Lehrkraft:     http://localhost:${PORT}/host.html   Passwort: ${process.env.HOST_PASSWORD ? '(aus HOST_PASSWORD, wird nicht angezeigt)' : hostPassword + ' (zufällig – für Dauerbetrieb HOST_PASSWORD setzen)'}`);
});
