// Test der Geräte-Messwerte: Spieler melden Bilder/s, nur die Lehrkraft bekommt sie; unsinnige Werte werden begrenzt. Dazu: ETag nach Inhalt.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import WebSocket from 'ws';
import { geraet, createMessung } from '../public/src/client/messung.mjs';
const PORT = 8149, PASS = 't', ok = (c, m) => { console.log((c ? 'OK   ' : 'FEHL ') + m); if (!c) process.exitCode = 1; }, warte = ms => new Promise(r => setTimeout(r, ms));
ok(geraet('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5) === 'iPad', 'iPad wird trotz Mac-Kennung erkannt');
ok(geraet('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0) === 'Mac', 'Mac bleibt Mac');
ok(geraet('Mozilla/5.0 (Linux; Android 15; Pixel 8 Pro) Mobile', 5) === 'Android-Handy', 'Pixel = Android-Handy');
{ globalThis.document = { hidden: false }; globalThis.window = { screen: { width: 810, height: 1080 } }; const a = [], b = createMessung(m => a.push(m), () => 1); let t = 1000; for (let i = 0; i < 600; i++) b(t += i === 300 ? 200 : 20, true);
  ok(a.length === 1 && a[0].f >= 48 && a[0].f <= 50 && a[0].r === 1 && a[0].w === 1080, 'Messung: ~50 Bilder/s, 1 Ruckler, Größe quer'); const n = a.length; for (let i = 0; i < 900; i++) b(t += 20, false); ok(a.length === n, 'außerhalb der Fahrt wird nichts gemeldet'); }
const srv = spawn('node', ['server.mjs'], { env: { ...process.env, PORT, HOST_PASSWORD: PASS }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise(r => srv.stdout.on('data', d => String(d).includes('Lehrkraft') && r()));
const auf = () => new Promise(r => { const ws = new WebSocket(`ws://localhost:${PORT}/ws`), q = []; ws.on('message', d => q.push(JSON.parse(d))); ws.on('open', () => r({ q, send: o => ws.send(JSON.stringify(o)), close: () => ws.close() })); });
try {
  const h = await auf(); h.send({ t: 'host', pass: PASS }); const a = await auf(), b = await auf(); a.send({ t: 'join', name: 'Ali', token: 'a' }); b.send({ t: 'join', name: 'Bea', token: 'b' }); await warte(300);
  const fremd = await auf(); fremd.send({ t: 'perf', f: 60, q: 0, d: 'iPad' });
  a.send({ t: 'perf', f: 42, r: 2, q: 1, d: 'iPad', w: 1080, h: 810 }); b.send({ t: 'perf', f: 1e9, r: -5, q: 'x', d: '<b>böse</b>', w: 'NaN' }); a.send({ t: 'perf', f: 1, q: 3, d: 'iPad' }); await warte(2000);
  const m = h.q.filter(x => x.t === 'perf').at(-1), A = m?.list.find(e => e.name === 'Ali'), B = m?.list.find(e => e.name === 'Bea');
  ok(m?.list.length === 2, 'Lehrkraft bekommt beide Geräte, Nicht-Spieler zählen nicht'); ok(A?.f === 42 && A.q === 1 && A.w === 1080, 'Werte stimmen, zu schnelle zweite Meldung wird ignoriert');
  ok(B?.f === 240 && B.r === 0 && B.q === 0 && B.d === 'anderes Gerät', 'unsinnige Werte werden begrenzt'); ok(![...a.q, ...b.q].some(x => x.t === 'perf'), 'Spieler sehen die Messwerte nicht');
  const h2 = await auf(); h2.send({ t: 'host', pass: PASS }); await warte(300); ok(h2.q.some(x => x.t === 'perf'), 'neu angemeldete Lehrkraft bekommt die Liste sofort');
  const f = new URL('../public/ui.css', import.meta.url), e1 = (await fetch(`http://localhost:${PORT}/ui.css`)).headers.get('etag'); fs.utimesSync(f, new Date(), new Date()); const r2 = await fetch(`http://localhost:${PORT}/ui.css`, { headers: { 'If-None-Match': e1 } });
  ok(r2.status === 304, 'gleiche Datei mit neuem Datum wird nicht erneut geladen');
} finally { srv.kill(); }
process.exit();
