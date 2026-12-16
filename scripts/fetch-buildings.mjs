// Lädt echte 3D-Gebäude (LoD2, Geobasis NRW) und Dachfarben aus dem Luftbild (DOP, Geobasis NRW) für das Spielgebiet
// und schreibt public/buildings3d.json. Beide Datensätze: Datenlizenz Deutschland – Zero – Version 2.0.
// Läuft in GitHub Actions (Netzzugang): node scripts/fetch-buildings.mjs   (braucht: npm i --no-save pngjs)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { project, unproject } from '../public/src/shared/osm.mjs';
import { buildWorld } from '../public/src/shared/world.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://ogc-api.nrw.de/3dg/v1/collections/building/items';
const WMS = 'https://www.wms.nrw.de/geobasis/wms_nw_dop';
const map = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/map_data.json'), 'utf8'));
const C = map.meta.center, B = buildWorld(map).bounds, M = 40;
const sw = unproject(B.minx - M, B.maxy + M, C), ne = unproject(B.maxx + M, B.miny - M, C);
const BBOX = [sw.lon, sw.lat, ne.lon, ne.lat];
console.log('Gebiet (lon/lat):', BBOX.map(v => v.toFixed(6)).join(','));

// ---- UTM 32N -> WGS84 (falls der Dienst in EPSG:25832/5555 liefert) ----
function utmToLatLon(E, N, zone = 32) {
  const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2), x = E - 500000, y = N;
  const m = y / k0, mu = m / (a * (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 ** 3 / 256)), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + (151 * e1 ** 3 / 96) * Math.sin(6 * mu);
  const n1 = a / Math.sqrt(1 - e2 * Math.sin(p1) ** 2), t1 = Math.tan(p1) ** 2, c1 = ep2 * Math.cos(p1) ** 2, r1 = a * (1 - e2) / (1 - e2 * Math.sin(p1) ** 2) ** 1.5, d = x / (n1 * k0);
  const lat = p1 - (n1 * Math.tan(p1) / r1) * (d * d / 2 - (5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * ep2) * d ** 4 / 24 + (61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * ep2 - 3 * c1 * c1) * d ** 6 / 720);
  const lon = (d - (1 + 2 * t1 + c1) * d ** 3 / 6 + (5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * ep2 + 24 * t1 * t1) * d ** 5 / 120) / Math.cos(p1);
  return { lat: lat * 180 / Math.PI, lon: (zone - 1) * 6 - 180 + 3 + lon * 180 / Math.PI };
}

async function get(url, accept) {
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { headers: { Accept: accept, 'User-Agent': 'ustinov-race-3d (Schulprojekt)' } });
      if (r.ok) return r;
      console.warn(`  HTTP ${r.status} für ${url.slice(0, 160)}`); if (r.status < 500 && r.status !== 429) return r;
    } catch (e) { console.warn('  Netzfehler:', e.message); }
    await new Promise(res => setTimeout(res, 2000 * (i + 1)));
  }
  throw new Error('Nicht erreichbar: ' + url);
}

// ---- 1) LoD2-Gebäude als CityJSON laden (seitenweise) ----
const objs = [];          // { id, type, parent, faces:[{kind, pts:[[lon,lat,h]...]}] }
function readCityJSON(doc, header) {
  const tf = doc.transform || header?.transform, verts = doc.vertices || [];
  const V = i => { const v = verts[i]; return tf ? [v[0] * tf.scale[0] + tf.translate[0], v[1] * tf.scale[1] + tf.translate[1], v[2] * tf.scale[2] + tf.translate[2]] : v; };
  for (const [id, o] of Object.entries(doc.CityObjects || {})) {
    if (!/^Building/.test(o.type)) continue;
    const faces = [];
    const geoms = (o.geometry || []).filter(g => String(g.lod ?? '2').startsWith('2'));
    for (const g of geoms.length ? geoms : (o.geometry || [])) {
      const surfs = g.semantics?.surfaces || [];
      const push = (surface, sv) => {
        const ring = surface[0]; if (!ring || ring.length < 3) return;
        const kind = surfs[sv]?.type || null;
        faces.push({ kind, pts: ring.map(V) });
      };
      if (g.type === 'Solid') g.boundaries.forEach((shell, si) => shell.forEach((s, k) => push(s, g.semantics?.values?.[si]?.[k])));
      else if (g.type === 'MultiSolid' || g.type === 'CompositeSolid') g.boundaries.forEach((sol, a) => sol.forEach((shell, si) => shell.forEach((s, k) => push(s, g.semantics?.values?.[a]?.[si]?.[k]))));
      else if (g.type === 'MultiSurface' || g.type === 'CompositeSurface') g.boundaries.forEach((s, k) => push(s, g.semantics?.values?.[k]));
    }
    objs.push({ id, type: o.type, parent: o.parents?.[0] || null, roofType: o.attributes?.roofType ?? null, h: o.attributes?.measuredHeight ?? null, faces });
  }
}
const seen = new Set();
function readAny(txt) {           // liefert Anzahl neuer Objekte oder null bei kaputter Antwort
  const before = objs.length;
  let doc = null; try { doc = JSON.parse(txt); } catch {}
  if (doc && doc.type === 'CityJSON') readCityJSON(doc);
  else if (doc) throw new Error('Unerwartetes Format: ' + txt.slice(0, 400));
  else {
    const lines = txt.split('\n').filter(l => l.trim());
    try { const header = JSON.parse(lines[0]); for (const l of lines.slice(header.type === 'CityJSON' ? 1 : 0)) readCityJSON(JSON.parse(l), header); }
    catch { objs.length = before; return null; }
  }
  // doppelte (gleiche ID) entfernen
  let k = before; for (let i = before; i < objs.length; i++) { const o = objs[i]; if (seen.has(o.id)) continue; seen.add(o.id); objs[k++] = o; } objs.length = k;
  if (!readAny.logged && doc) { readAny.logged = true; console.log('  Format: CityJSON', doc.version, '| CRS:', JSON.stringify(doc.metadata?.referenceSystem || '')); }
  return objs.length - before;
}
async function fetchPage(offset, limit) {
  const url = `${API}?bbox=${BBOX.join(',')}&limit=${limit}&offset=${offset}`;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const r = await get(url, 'application/city+json, application/city+json-seq;q=0.9, application/json;q=0.5');
    const txt = await r.text().catch(() => '');
    if (r.status === 400 && offset > 0) { console.log(`  HTTP 400 ab Position ${offset} – Ende der Daten`); return 0; }
    if (!r.ok) throw new Error(`LoD2-Abfrage fehlgeschlagen (HTTP ${r.status}): ${txt.slice(0, 300)}`);
    if (!txt.trim()) return 0;
    const n = readAny(txt); if (n !== null) return n;
    await new Promise(res => setTimeout(res, 2000));
  }
  return null;     // Antwort bricht immer an derselben Stelle ab
}
let skipped = 0;
async function fetchRange(offset, limit) {    // bei kaputter Seite: in kleinere Seiten teilen, einzelnes kaputtes Gebäude überspringen
  const n = await fetchPage(offset, limit);
  if (n !== null) return n;
  if (limit === 1) { skipped++; console.warn(`  Gebäude an Position ${offset} lässt sich nicht laden – übersprungen`); return 1; }
  console.warn(`  Seite ab ${offset} (${limit}) unvollständig – lade in kleineren Teilen`);
  const sub = Math.max(1, Math.ceil(limit / 5)); let tot = 0;
  for (let o = offset; o < offset + limit; o += sub) tot += await fetchRange(o, Math.min(sub, offset + limit - o));
  return tot;
}
async function loadLod2() {
  const limit = 250;
  for (let offset = 0, page = 1; page <= 120; offset += limit, page++) {
    const n = await fetchRange(offset, limit);
    console.log(`  Seite ${page} (ab ${offset}): ${n} Objekte (gesamt ${objs.length})`);
    if (n === 0) break;
  }
  if (skipped) console.warn('  Übersprungene Gebäude:', skipped);
}

// ---- 2) Luftbild (DOP) in Kacheln laden ----
async function loadDop() {
  const { PNG } = await import('pngjs');
  const tiles = [], NX = 4, NY = 4, mPerPx = 0.3;
  const wM = (B.maxx - B.minx + 2 * M) / NX, hM = (B.maxy - B.miny + 2 * M) / NY;
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) {
    const lon0 = BBOX[0] + (BBOX[2] - BBOX[0]) * i / NX, lon1 = BBOX[0] + (BBOX[2] - BBOX[0]) * (i + 1) / NX;
    const lat0 = BBOX[1] + (BBOX[3] - BBOX[1]) * j / NY, lat1 = BBOX[1] + (BBOX[3] - BBOX[1]) * (j + 1) / NY;
    const w = Math.min(5000, Math.round(wM / mPerPx)), h = Math.min(5000, Math.round(hM / mPerPx));
    const url = `${WMS}?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=nw_dop_rgb&STYLES=&SRS=EPSG:4326&BBOX=${lon0},${lat0},${lon1},${lat1}&WIDTH=${w}&HEIGHT=${h}&FORMAT=image/png`;
    const r = await get(url, 'image/png'); const buf = Buffer.from(await r.arrayBuffer());
    if (!r.ok || !(r.headers.get('content-type') || '').includes('png')) { console.warn('  Luftbild-Kachel fehlt:', r.status, buf.slice(0, 200).toString()); continue; }
    const png = PNG.sync.read(buf); tiles.push({ lon0, lon1, lat0, lat1, png });
    console.log(`  Luftbild-Kachel ${tiles.length}/${NX * NY}: ${png.width}×${png.height}`);
  }
  return tiles;
}
function roofColor(tiles, polys) {   // polys: [[ [lon,lat], ... ], ...] -> mittlere Farbe der Pixel innerhalb
  let r = 0, g = 0, b = 0, n = 0;
  for (const poly of polys) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [lo, la] of poly) { x0 = Math.min(x0, lo); x1 = Math.max(x1, lo); y0 = Math.min(y0, la); y1 = Math.max(y1, la); }
    for (const t of tiles) {
      if (x1 < t.lon0 || x0 > t.lon1 || y1 < t.lat0 || y0 > t.lat1) continue;
      const W = t.png.width, H = t.png.height, px = lo => (lo - t.lon0) / (t.lon1 - t.lon0) * W, py = la => (t.lat1 - la) / (t.lat1 - t.lat0) * H;
      const pp = poly.map(([lo, la]) => [px(lo), py(la)]);
      const ax = Math.max(0, Math.floor(px(x0))), bx = Math.min(W - 1, Math.ceil(px(x1))), ay = Math.max(0, Math.floor(py(y1))), by = Math.min(H - 1, Math.ceil(py(y0)));
      for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
        let inside = false; for (let i = 0, j = pp.length - 1; i < pp.length; j = i++) { const [xi, yi] = pp[i], [xj, yj] = pp[j]; if ((yi > y + .5) !== (yj > y + .5) && x + .5 < (xj - xi) * (y + .5 - yi) / (yj - yi) + xi) inside = !inside; }
        if (!inside) continue; const k = (y * W + x) * 4; r += t.png.data[k]; g += t.png.data[k + 1]; b += t.png.data[k + 2]; n++;
      }
    }
  }
  if (!n) return null;
  r /= n; g /= n; b /= n;
  const m = (r + g + b) / 3, s = 1.18;              // Luftbilder wirken blass: Sättigung leicht anheben
  return [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(m + (v - m) * s))));
}

// ---- 3) Umrechnen und schreiben ----
async function main() {
  console.log('Lade LoD2-Gebäude …'); await loadLod2();
  if (!objs.length) throw new Error('Keine Gebäude erhalten – Antwort prüfen.');
  const sample = objs.find(o => o.faces.length)?.faces[0]?.pts[0] || [0, 0, 0];
  const utm = Math.abs(sample[0]) > 180; console.log('Koordinaten:', utm ? 'UTM 32N' : 'lon/lat', 'Beispiel:', sample.map(v => +v.toFixed(5)).join(', '));
  const toLL = p => utm ? (q => [q.lon, q.lat, p[2]])(utmToLatLon(p[0], p[1])) : p;
  console.log('Lade Luftbild …'); let tiles = [];
  try { tiles = await loadDop(); } catch (e) { console.warn('Luftbild nicht geladen, Dachfarben werden geschätzt:', e.message); }
  const kinds = {}, out = [];
  for (const o of objs) {
    if (!o.faces.length) continue;
    const ll = o.faces.map(f => ({ kind: f.kind, pts: f.pts.map(toLL) }));
    const zmin = Math.min(...ll.flatMap(f => f.pts.map(p => p[2])));
    const faces = [], roofs = [], foot = [];
    for (const f of ll) {
      let kind = f.kind;
      if (!kind) {     // ohne Semantik: nach Neigung einordnen
        const [a, b, c] = f.pts, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
        const nz = Math.abs((ux * vy - uy * vx)), nl = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) || 1;
        kind = nz / nl < 0.2 ? 'WallSurface' : Math.min(...f.pts.map(p => p[2])) - zmin < 0.3 ? 'GroundSurface' : 'RoofSurface';
      }
      kinds[kind] = (kinds[kind] || 0) + 1;
      if (kind === 'GroundSurface') { foot.push(f.pts); continue; }
      if (kind === 'ClosureSurface') continue;
      const isRoof = kind === 'RoofSurface';
      if (isRoof) roofs.push(f.pts.map(p => [p[0], p[1]]));
      const flat = [isRoof ? 1 : 0];
      for (const p of f.pts) { const [x, y] = project(p[1], p[0], C); flat.push(Math.round(x * 10), Math.round(y * 10), Math.round((p[2] - zmin) * 10)); }
      faces.push(flat);
    }
    if (!faces.length) continue;
    const fp = (foot.length ? foot : ll.filter(f => f.kind !== 'RoofSurface').slice(0, 1).map(f => f.pts)).map(r => r.flatMap(p => { const [x, y] = project(p[1], p[0], C); return [Math.round(x * 10), Math.round(y * 10)]; }));
    const col = tiles.length && roofs.length ? roofColor(tiles, roofs) : null;
    out.push({ id: o.parent || o.id, rt: o.roofType, c: col, fp, f: faces });
  }
  console.log('Flächenarten:', JSON.stringify(kinds));
  console.log('Gebäude(-teile) mit Geometrie:', out.length, '| mit Dachfarbe:', out.filter(b => b.c).length);
  const file = path.join(ROOT, 'public', 'buildings3d.json');
  fs.writeFileSync(file, JSON.stringify({ v: 1, source: 'Geobasis NRW: 3D-Gebäudemodell LoD2 und Digitale Orthophotos (Datenlizenz Deutschland – Zero – Version 2.0)', date: new Date().toISOString().slice(0, 10), center: C, scale: 10, b: out }));
  console.log('Geschrieben:', file, (fs.statSync(file).size / 1024).toFixed(0), 'KB');
}
main().catch(e => { console.error('Fehler:', e.stack || e.message); process.exit(1); });
