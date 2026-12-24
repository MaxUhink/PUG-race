// Statische 3D-Welt der Strecke: Boden, Straßen mit Bordstein, Häuser mit Fenstern, Dächern und Türen, Grün.
// Welt-x -> 3D-x, Welt-y -> 3D-z, oben = 3D-y. Einmal pro Karte gebaut, von allen Strecken geteilt.
import * as THREE from 'three';
import { objektListe, ladeObjekte } from './objekte.mjs';
import { buildScenery } from './scenery.mjs';
import { footOnRoad } from '../shared/world.mjs';
import { ground, painted, wall, roof, windows } from './stoffe.mjs';
import { parkplaetze, parkendeAutos } from './parken.mjs';
import { plantTrees, frontGardens } from './gruen.mjs';

// ---- Geometrie-Helfer: Dreiecke in Arrays sammeln, am Ende EIN Mesh pro Farbe/Ebene ----
export class Bucket {
  constructor() { this.p = []; this.c = []; this.uv = []; }
  tri(a, b, c, col) {           // a,b,c = [x,y,z]; Normale aus dem Dreieck
    this.p.push(...a, ...b, ...c); if (col) for (let i = 0; i < 3; i++) this.c.push(col.r, col.g, col.b);
  }
  triUp(a, b, c, col) {         // flaches Dreieck immer mit Vorderseite nach oben (sonst dunkel/unsichtbar)
    const cy = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    cy >= 0 ? this.tri(a, b, c, col) : this.tri(a, c, b, col);
  }
  quadFlat(x1, z1, x2, z2, x3, z3, x4, z4, y) { this.triUp([x1, y, z1], [x3, y, z3], [x2, y, z2]); this.triUp([x1, y, z1], [x4, y, z4], [x3, y, z3]); }
  mesh(material, flatUp = false, worldUV = 0) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    if (worldUV && !this.uv.length) { const uv = new Float32Array(this.p.length / 3 * 2); for (let i = 0, j = 0; i < this.p.length; i += 3, j += 2) { uv[j] = this.p[i] / worldUV; uv[j + 1] = this.p[i + 2] / worldUV; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    if (this.c.length) { const c = new Uint8Array(this.c.length / 3 * 4); for (let i = 0, j = 0; i < this.c.length; i += 3, j += 4) { c[j] = this.c[i] * 255 + 0.5; c[j + 1] = this.c[i + 1] * 255 + 0.5; c[j + 2] = this.c[i + 2] * 255 + 0.5; c[j + 3] = 255; } g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); }
    if (this.uv.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (flatUp) { const n = new Float32Array(this.p.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); }
    else g.computeVertexNormals();
    { const n = g.attributes.normal.array, k = new Int8Array(n.length / 3 * 4); for (let i = 0, j = 0; i < n.length; i += 3, j += 4) { k[j] = Math.round(n[i] * 127); k[j + 1] = Math.round(n[i + 1] * 127); k[j + 2] = Math.round(n[i + 2] * 127); } g.setAttribute('normal', new THREE.BufferAttribute(k, 4, true)); }
    g.computeBoundingSphere(); this.p = this.c = this.uv = null;                                  // Speicher sparen: kleine Datentypen, nach dem Hochladen zur Grafikkarte freigeben
    for (const a in g.attributes) g.attributes[a].onUpload(function () { this.array = null; });
    return new THREE.Mesh(g, material);
  }
}
export const flatMat = color => new THREE.MeshLambertMaterial({ color });

// Band entlang einer Linie (Welt x,y) mit runden Gelenken, flach auf Höhe y
export function ribbon(bk, pts, hw, y, caps = true) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); if (l < 1e-6) continue;
    const nx = -dz / l * hw, nz = dx / l * hw;
    bk.quadFlat(ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz, y);
  }
  if (!caps || hw < 0.4) return;
  const seg = hw > 3 ? 12 : 8;
  for (let i = 0; i < pts.length; i++) {
    const [cx, cz] = pts[i];
    for (let k = 0; k < seg; k++) { const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2; bk.triUp([cx, y, cz], [cx + Math.cos(a1) * hw, y, cz + Math.sin(a1) * hw], [cx + Math.cos(a0) * hw, y, cz + Math.sin(a0) * hw]); }
  }
}
// Polygon (Welt x,y) als flache Fläche
export function polyFlat(bk, pts, y) {
  const shape = pts.map(([x, z]) => new THREE.Vector2(x, z)), tris = THREE.ShapeUtils.triangulateShape(shape, []);
  for (const [a, b, c] of tris) bk.triUp([pts[a][0], y, pts[a][1]], [pts[c][0], y, pts[c][1]], [pts[b][0], y, pts[b][1]]);
}

const hash = (x, y) => { let h = Math.imul((x | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(y | 0, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x27d4eb2f); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
const ROOF = ['#b5533c', '#a24a37', '#8e4433', '#c0664a', '#5a5e66', '#4a4e55', '#7a4f3e'].map(c => new THREE.Color(c));
const WALL = ['#f3e7d3', '#ead8bd', '#f6f1e8', '#e9d2b4', '#dcd6cc', '#f2dcc2', '#e8c9a8'].map(c => new THREE.Color(c));
const FLAT_SMALL = new Set(['garage', 'garages', 'carport', 'shed', 'roof', 'service']);

const PLASTER = ['#f4efe6', '#efe6d2', '#e9e2d6', '#f2e6c9', '#ddd8d0', '#f6f2ea'].map(c => new THREE.Color(c));
const BRICKC = ['#9c5a45', '#a8735c', '#b0603f', '#d6c08e', '#c8ad7a', '#cdb88f', '#a99886'].map(c => new THREE.Color(c));
// OSM-Gebäude 1343556260 = Neubau der Peter-Ustinov-Gesamtschule an der Falkenstraße (seit 2026, noch nicht in den LoD2-Daten).
// Aussehen nach Foto der AG: 3 Geschosse, Flachdach, graubeiger Klinker, dunkles Vordach mit weißer Schrift, buntes Logo rechts oben.
const NEUBAU_ID = 1343556260;
function addNeubauFront(world, grp, pts) {
  // Straßenseite = längste Kante, deren Außenseite der Straße am nächsten ist
  let best = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], q = pts[(i + 1) % pts.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (L < 20) continue;
    const ux = (q[0] - a[0]) / L, uz = (q[1] - a[1]) / L, mx = (a[0] + q[0]) / 2, mz = (a[1] + q[1]) / 2;
    for (const sg of [1, -1]) { const nx = -uz * sg, nz = ux * sg, d = world.roadDist(mx + nx * 6, mz + nz * 6, 60); if (!best || d < best.d) best = { d, a, q, L, ux, uz, nx, nz }; }
  }
  if (!best) return;
  // Kante von West nach Ost ausrichten (wer davor steht und nach Süden schaut, hat Osten links)
  let { a, q, L, ux, uz, nx, nz } = best; if (ux < 0) { [a, q] = [q, a]; ux = -ux; uz = -uz; }
  const at = (f, out, y) => new THREE.Vector3(a[0] + ux * L * f + nx * out, y, a[1] + uz * L * f + nz * out), yaw = Math.atan2(nx, nz);
  // Vordach: 0,27–0,60 der Länge ab West, 2,6 m tief, Unterkante 3,1 m
  const f0 = 0.27, f1 = 0.60, cl = L * (f1 - f0), c = at((f0 + f1) / 2, 1.3, 3.45);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(cl, 0.7, 2.6), new THREE.MeshLambertMaterial({ color: '#2b2f33' }));
  roof.position.copy(c); roof.rotation.y = yaw; grp.add(roof);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 64; const g = cv.getContext('2d');
  g.fillStyle = '#2b2f33'; g.fillRect(0, 0, 1024, 64); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center';
  g.font = 'bold 40px system-ui, Arial'; const w1 = g.measureText('PETER-USTINOV-').width; g.font = '40px system-ui, Arial'; const w2 = g.measureText('GESAMTSCHULE').width;
  g.textAlign = 'left'; let x = 512 - (w1 + w2) / 2; g.font = 'bold 40px system-ui, Arial'; g.fillText('PETER-USTINOV-', x, 34); g.font = '40px system-ui, Arial'; g.fillText('GESAMTSCHULE', x + w1, 34);
  const tt = new THREE.CanvasTexture(cv); tt.colorSpace = THREE.SRGBColorSpace; tt.anisotropy = 4;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(cl, 0.7), new THREE.MeshBasicMaterial({ map: tt }));
  sign.position.copy(at((f0 + f1) / 2, 2.62, 3.45)); sign.rotation.y = yaw; grp.add(sign);
  // Schwarz-weißes Schachbrett-Pflaster zwischen Gehweg und Vorplatz (Foto der AG), 1,2 m breit, über die ganze Front
  let D = 0; for (let o = 0; o < 30; o += 0.25) { const p = at(0.5, o, 0); if (world.roadDist(p.x, p.z, 60) < 3.6) { D = o; break; } }
  if (D > 2) {
    const cb = document.createElement('canvas'); cb.width = 256; cb.height = 16; const h = cb.getContext('2d');
    for (let i = 0; i < 32; i++) for (let j = 0; j < 2; j++) { h.fillStyle = (i + j) % 2 ? '#26282b' : '#eeeeea'; h.fillRect(i * 8, j * 8, 8, 8); }
    const ct = new THREE.CanvasTexture(cb); ct.colorSpace = THREE.SRGBColorSpace; ct.wrapS = THREE.RepeatWrapping; ct.magFilter = THREE.NearestFilter; ct.repeat.set(L / 19.2, 1); ct.anisotropy = 4;
    const band = new THREE.Mesh(new THREE.PlaneGeometry(L, 1.2), new THREE.MeshLambertMaterial({ map: ct, polygonOffset: true, polygonOffsetFactor: -4 }));
    band.rotation.order = 'YXZ'; band.rotation.y = yaw; band.rotation.x = -Math.PI / 2; band.position.copy(at(0.5, D - 0.6, 0.05)); band.receiveShadow = true; grp.add(band);
  }
  // Logo an der Fassade (oben, rechts vom Vordach von der Straße aus gesehen = westlich)
  const m = new THREE.MeshBasicMaterial({ transparent: true }); const lg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
  lg.position.copy(at(0.34, 0.08, 8.4)); lg.rotation.y = yaw; lg.visible = false; grp.add(lg);
  const img = new Image(); img.onload = () => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; m.map = t; m.needsUpdate = true; lg.scale.set(2.8, 2.8 * img.naturalHeight / img.naturalWidth, 1); lg.visible = true; }; img.src = 'assets/pug-logo.webp';
}

const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const KINDS = ['roof', 'flat', 'plaster', 'brick', 'plain', 'win', 'trim'];
const T_PLASTER = 2.0, T_BRICK = 2.0, T_ROOF = 2.4;
const UP = new THREE.Vector3(0, 1, 0);

// Sammelt Wände, Dächer und Fenster je 150-m-Kachel (weit entfernte Kacheln werden nicht gezeichnet)
function houseBuilder(world, grp) {
  const CH = 150, chunks = new Map(), chunkOf = (x, y) => { const k = Math.floor(x / CH) + ':' + Math.floor(y / CH); if (!chunks.has(k)) { const o = {}; for (const q of KINDS) o[q] = new Bucket(); chunks.set(k, o); } return chunks.get(k); };
  const N = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3();
  const quad = (bk, a, b, c, d, col, uv) => { bk.tri(a, b, c, col); bk.tri(a, c, d, col); if (uv) bk.uv.push(...uv[0], ...uv[1], ...uv[2], ...uv[0], ...uv[2], ...uv[3]); };
  function normalOf(P) { N.set(0, 0, 0); for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length]; N.x += (a[1] - c[1]) * (a[2] + c[2]); N.y += (a[2] - c[2]) * (a[0] + c[0]); N.z += (a[0] - c[0]) * (a[1] + c[1]); } if (N.lengthSq() < 1e-9) return false; N.normalize(); return true; }
  const tri = f2 => { try { return THREE.ShapeUtils.triangulateShape(f2, []); } catch { return []; } };
  // Dreieck so herum ablegen, dass es nach außen (nx, ny, nz) zeigt: sonst wirft die Fläche Schatten auf sich selbst (Streifen)
  const triOut = (bk, P, a, c, d, col, nx, ny, nz) => {
    const A = P[a], C = P[c], D = P[d], x1 = C[0] - A[0], y1 = C[1] - A[1], z1 = C[2] - A[2], x2 = D[0] - A[0], y2 = D[1] - A[1], z2 = D[2] - A[2];
    if ((y1 * z2 - z1 * y2) * nx + (z1 * x2 - x1 * z2) * ny + (x1 * y2 - y1 * x2) * nz < 0) [c, d] = [d, c];
    bk.tri(P[a], P[c], P[d], col); return [a, c, d];
  };
  // b = { rings, wallC, roofC, kind, typ, h, door, win }   P = [[x, Höhe, y], ...]
  function addWall(ck, P, b) {
    if (!normalOf(P) || Math.abs(N.y) > 0.5) return;
    U.crossVectors(UP, N).normalize(); const f2 = P.map(p => new THREE.Vector2(p[0] * U.x + p[2] * U.z, p[1])), T = b.kind === 'brick' ? T_BRICK : T_PLASTER, bk = ck[b.kind];
    let u0 = 1e9, u1 = -1e9, h1 = -1e9, h0 = 1e9; for (const p of f2) { u0 = Math.min(u0, p.x); u1 = Math.max(u1, p.x); h1 = Math.max(h1, p.y); h0 = Math.min(h0, p.y); }
    const A = P[0], a0 = f2[0].x, poly = f2.map(p => [p.x, p.y]); let nx = N.x, nz = N.z; { const m = (u0 + u1) / 2 - a0, x = A[0] + U.x * m, z = A[2] + U.z * m; if (b.rings.some(r => inPoly(x + nx * 0.4, z + nz * 0.4, r))) { nx = -nx; nz = -nz; } }
    for (const [a, c, d] of tri(f2)) for (const k of triOut(bk, P, a, c, d, b.wallC, nx, 0, nz)) bk.uv.push(f2[k].x / T, P[k][1] / T);
    const L = u1 - u0; if (b.win === undefined || L < 2.2 || h1 - h0 < 2.2) return;
    const flip = nx * N.x + nz * N.z < 0, at = (u, h, o) => [A[0] + U.x * (u - a0) + nx * o, h, A[2] + U.z * (u - a0) + nz * o];
    const inside = (a, c, d, e) => [[a, d], [c, d], [a, e], [c, e]].every(q => inPoly(q[0], q[1], poly));
    const pane = (ua, ub, ha, hb, cell, o = 0.05) => {
      const cu = cell % 4 * 0.25, cv = cell < 4 ? 0.5 : 0, e = 0.004, uv = [[cu + e, cv + e], [cu + 0.25 - e, cv + e], [cu + 0.25 - e, cv + 0.5 - e], [cu + e, cv + 0.5 - e]], q = [at(ua, ha, o), at(ub, ha, o), at(ub, hb, o), at(ua, hb, o)];
      flip ? quad(ck.win, q[1], q[0], q[3], q[2], null, uv) : quad(ck.win, ...q, null, uv);
    };
    const slab = (ua, ub, ha, hb, o, col) => { const a = at(ua, ha, o), c = at(ub, ha, o), d = at(ub, hb, o), e = at(ua, hb, o), d0 = at(ub, hb, 0), e0 = at(ua, hb, 0), a1 = at(ua, ha, 0), c1 = at(ub, ha, 0); quad(ck.trim, a, c, d, e, col); quad(ck.trim, e, d, d0, e0, col); quad(ck.trim, a, a1, c1, c, col); };
    const S = b.school, ww = S ? 2.3 : 1.25, wh = S ? 1.75 : 1.32, sill = S ? 0.95 : 0.98, fl = S ? 3.5 : 2.8, n = Math.max(1, Math.floor((L - 0.5) / (S ? 2.9 : 2.75))), gap = L / n, F0 = 0.35;
    const mx = A[0] + U.x * ((u0 + u1) / 2 - a0), mz = A[2] + U.z * ((u0 + u1) / 2 - a0), street = !S && b.door && b.door.d < 1e8 && Math.hypot(mx - b.door.x, mz - b.door.z) < 0.6, doorAt = street ? Math.floor(b.h * 97) % n : -1;
    for (let f = 0; F0 + sill + f * fl + wh < h1; f++) for (let k = 0; k < n; k++) {
      const m = u0 + (k + 0.5) * gap, y = F0 + sill + f * fl;
      if (f === 0 && k === doorAt && h0 < 0.6) { pane(m - 0.75, m + 0.75, 0.12, 2.35, b.h < 0.5 ? 6 : 7, 0.06); slab(m - 0.95, m + 0.95, 2.5, 2.62, 0.95, b.trimC); slab(m - 0.95, m + 0.95, 0, 0.14, 0.9, b.stepC); continue; }
      if (!inside(m - ww / 2 - 0.18, m + ww / 2 + 0.18, y - 0.2, y + wh + 0.15)) continue;
      const r = hash(Math.round(mx * 3) + k * 17, Math.round(mz * 3) + f * 31), cell = S ? 4 : b.win === 5 ? 5 : r < 0.14 ? 1 : r > 0.9 && f === 0 ? 3 : b.win;
      pane(m - ww / 2, m + ww / 2, y, y + wh, cell); slab(m - ww / 2 - 0.08, m + ww / 2 + 0.08, y - 0.08, y, 0.17, b.sillC);
    }
  }
  function addRoof(ck, P, b) {
    if (!normalOf(P)) return; if (N.y < 0) { P.reverse(); N.negate(); }
    const f2 = P.map(p => new THREE.Vector2(p[0], p[2])), T = tri(f2); if (N.y > 0.985) { for (const [a, c, d] of T) for (const k of triOut(ck.flat, P, a, c, d, b.roofC, 0, 1, 0)) ck.flat.uv.push(P[k][0] / 4, P[k][2] / 4); return; }
    U.crossVectors(UP, N).normalize(); V.crossVectors(N, U);                                 // U waagerecht, V die Schräge hinauf
    const uvOf = p => [(p[0] * U.x + p[2] * U.z) / T_ROOF, (p[0] * V.x + p[1] * V.y + p[2] * V.z) / T_ROOF];
    for (const [a, c, d] of T) for (const k of triOut(ck.roof, P, a, c, d, b.roofC, N.x, N.y, N.z)) ck.roof.uv.push(...uvOf(P[k]));
    let lo = 1e9, hi = -1e9; for (const p of P) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    if (hi - lo < 0.8) return;
    for (let i = 0; i < P.length; i++) {                                                         // Traufe: Dachüberstand mit Rinne
      const a = P[i], c = P[(i + 1) % P.length], l = Math.hypot(c[0] - a[0], c[2] - a[2]);
      if (l < 1) continue;
      if (a[1] < lo + 0.12 && c[1] < lo + 0.12) {
        const e = 0.42, x = -V.x * e, y = -V.y * e, z = -V.z * e, a2 = [a[0] + x, a[1] + y, a[2] + z], c2 = [c[0] + x, c[1] + y, c[2] + z]; quad(ck.roof, a, a2, c2, c, b.roofC, [uvOf(a), uvOf(a2), uvOf(c2), uvOf(c)]);
        const g = 0.13; quad(ck.trim, [a2[0], a2[1] + 0.02, a2[2]], [a2[0], a2[1] - g, a2[2]], [c2[0], c2[1] - g, c2[2]], [c2[0], c2[1] + 0.02, c2[2]], b.gutC); quad(ck.trim, [a2[0], a2[1] - g, a2[2]], [a[0], a2[1] - g, a[2]], [c[0], c2[1] - g, c[2]], [c2[0], c2[1] - g, c2[2]], b.sillC);
      } else if (a[1] > hi - 0.1 && c[1] > hi - 0.1 && hi > (b.ridge?.y ?? 0)) b.ridge = { y: hi, x: a[0] + (c[0] - a[0]) * 0.3, z: a[2] + (c[2] - a[2]) * 0.3, ux: (c[0] - a[0]) / l, uz: (c[2] - a[2]) / l };
    }
  }
  function box(bk, x, z, y0, y1, w, d, ux, uz, col, T) {
    const q = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, c]) => [x + ux * a / 2 - uz * c / 2, z + uz * a / 2 + ux * c / 2]);
    for (let i = 0; i < 4; i++) { const a = q[i], c = q[(i + 1) % 4], l = i % 2 ? d : w; quad(bk, [a[0], y0, a[1]], [c[0], y0, c[1]], [c[0], y1, c[1]], [a[0], y1, a[1]], col, T && [[0, y0 / T], [l / T, y0 / T], [l / T, y1 / T], [0, y1 / T]]); }
    quad(bk, [q[0][0], y1, q[0][1]], [q[1][0], y1, q[1][1]], [q[2][0], y1, q[2][1]], [q[3][0], y1, q[3][1]], col, T && [[0, 5], [w / T, 5], [w / T, 5 + d / T], [0, 5 + d / T]]);
  }
  const DARK = new THREE.Color('#5b5f63'), SILL = new THREE.Color('#e9e6de'), STEP = new THREE.Color('#a9a59c'), CHIM = new THREE.Color('#8d5a48'), GUT = new THREE.Color('#8d9499'), SCHOOLTRIM = new THREE.Color('#2f5f66');
  return {
    chunkOf, addWall, addRoof,
    style(b) { b.trimC = DARK; b.stepC = STEP; b.sillC = SILL; b.gutC = b.school ? SCHOOLTRIM : GUT; return b; },
    chimney(ck, b) { const r = b.ridge; if (!r || r.y < 5 || b.school || b.h > 0.75) return; box(ck.brick, r.x, r.z, r.y - 0.8, r.y + 0.85, 0.62, 0.5, r.ux, r.uz, CHIM, T_BRICK); box(ck.trim, r.x, r.z, r.y + 0.85, r.y + 0.93, 0.74, 0.62, r.ux, r.uz, DARK); },
    finish() {
      const M = { roof: roof(), flat: ground('putz', { n: 0.5, avg: 0.79, macro: 0.35, vertexColors: true, side: THREE.DoubleSide }), plaster: wall('putz', 0.6, T_PLASTER), brick: wall('klinker', 0.9, T_BRICK), win: windows(), trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }) }; M.plain = M.plaster;
      for (const ck of chunks.values()) for (const k of KINDS) if (ck[k].p.length) { const m = ck[k].mesh(M[k]); m.receiveShadow = k !== 'win'; m.castShadow = k !== 'win' && k !== 'trim'; m.userData.haus = true; m.userData.zier = k === 'trim'; grp.add(m); }
    }
  };
}

function buildLod2(world, HB) {
  const D = world.map.b3d, s = 1 / (D.scale || 10), feet = [], grid = new Map(), G = 25, key = (i, j) => i + ':' + j;
  const schoolC = world.buildings.filter(b => b.main || b.school).map(b => ({ main: !!b.main, c: b.pts.reduce((a, p) => [a[0] + p[0] / b.pts.length, a[1] + p[1] / b.pts.length], [0, 0]) }));
  const neuPts = world.buildings.find(b => b.id === NEUBAU_ID)?.pts || null;
  // Fassaden je Straße (public/facades.json, von der AG gepflegt): nächstgelegene benannte Straße bestimmt Klinker-Anteil und Farben
  const FAC = world.map.facades || {}, segG = new Map(), SG = 30;
  for (const r of world.roads) if (r.name && FAC[r.name] && Object.keys(FAC[r.name]).length) for (let i = 0; i < r.pts.length - 1; i++) { const a = r.pts[i], q = r.pts[i + 1], k = Math.floor((a[0] + q[0]) / 2 / SG) + ':' + Math.floor((a[1] + q[1]) / 2 / SG); if (!segG.has(k)) segG.set(k, []); segG.get(k).push([a[0], a[1], q[0], q[1], r.name]); }
  const streetOf = (x, y) => { let best = null, bd = 45; const gx = Math.floor(x / SG), gy = Math.floor(y / SG);
    for (let i = gx - 2; i <= gx + 2; i++) for (let j = gy - 2; j <= gy + 2; j++) for (const sg of segG.get(i + ':' + j) || []) { const dx = sg[2] - sg[0], dy = sg[3] - sg[1], l2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((x - sg[0]) * dx + (y - sg[1]) * dy) / l2)), d = Math.hypot(x - sg[0] - u * dx, y - sg[1] - u * dy); if (d < bd) { bd = d; best = sg[4]; } }
    return best ? FAC[best] : null; };
  const cols = a => Array.isArray(a) && a.length ? a.map(c => new THREE.Color(c)) : null, hsl = {};
  for (const b of D.b) {
    const rings = (b.fp || []).map(r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push([r[i] * s, r[i + 1] * s]); return o; }).filter(r => r.length > 2);
    if (rings.length && rings.every(r => footOnRoad(world, r))) continue;        // steht auf der Fahrbahn: weglassen (wie bei der Kollision)
    if (neuPts && rings.length && inPoly(rings[0].reduce((q, p) => q + p[0], 0) / rings[0].length, rings[0].reduce((q, p) => q + p[1], 0) / rings[0].length, neuPts)) continue;   // alter Bestand, wo jetzt der Neubau steht
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, zmax = 0;
    for (const f of b.f) for (let i = 1; i < f.length; i += 3) { const x = f[i] * s, y = f[i + 1] * s; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); zmax = Math.max(zmax, f[i + 2] * s); }
    if (rings.length) { const fi = feet.push(rings) - 1; for (let i = Math.floor(x0 / G); i <= Math.floor(x1 / G); i++) for (let j = Math.floor(y0 / G); j <= Math.floor(y1 / G); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(fi); } }
    if (rings.some(r => world.ersetzt(r))) continue;
    const h = hash(Math.round(x0 * 7), Math.round(y0 * 7)), cxb = (x0 + x1) / 2, cyb = (y0 + y1) / 2;
    const sc = schoolC.find(q => rings.some(r => inPoly(q.c[0], q.c[1], r))) || (world.mainSchool?.type === 'school' && inPoly(cxb, cyb, world.mainSchool.pts) ? { main: true } : null);   // alles auf dem Schulgelände = Schulgebäude
    const fac = streetOf(cxb, cyb), brickShare = Number.isFinite(fac?.klinker) ? fac.klinker : 0.3, small = zmax < 3.6;
    const kind = small ? 'plain' : sc ? 'plaster' : h < 1 - brickShare ? 'plaster' : 'brick', PC = cols(fac?.putzfarben) || PLASTER, BC = cols(fac?.klinkerfarben) || BRICKC;
    const wallC = sc ? new THREE.Color('#efe9de')          /* Schulgebäude: helle Wände wie auf den Luftbildern */ : kind === 'brick' ? BC[Math.floor(hash(Math.round(y0), 3) * BC.length)] : PC[Math.floor(hash(Math.round(x0), 5) * PC.length)];
    // Dachfarbe aus dem Luftbild: dort durch Dunst und Schatten flau, deshalb etwas kräftiger
    const roofC = b.c ? new THREE.Color().setRGB(b.c[0] / 255, b.c[1] / 255, b.c[2] / 255, THREE.SRGBColorSpace) : ROOF[Math.floor(h * ROOF.length)].clone(); roofC.getHSL(hsl); roofC.setHSL(hsl.h, Math.min(1, hsl.s * 1.55 + 0.02), Math.min(0.75, hsl.l * 1.12));
    const H = HB.style({ rings, wallC, roofC, kind, h, school: !!sc && !small, win: small ? undefined : h > 0.86 ? 5 : h > 0.45 ? 0 : 2 }), ck = HB.chunkOf(cxb, cyb), walls = [];
    for (const f of b.f) {
      const P = []; for (let i = 1; i < f.length; i += 3) P.push([f[i] * s, f[i + 2] * s, f[i + 1] * s]);   // 3D: (x, Höhe, y)
      if (P.length > 3 && P[0][0] === P.at(-1)[0] && P[0][1] === P.at(-1)[1] && P[0][2] === P.at(-1)[2]) P.pop();
      if (P.length < 3) continue;
      if (f[0] === 1) HB.addRoof(ck, P, H); else walls.push(P);
    }
    if (!small && !sc && world.roadDist(cxb, cyb, 30) < 24) {           // Haustür: Wand, die der Straße am nächsten ist
      let best = { d: 1e9 }; for (const P of walls) { let u = 0, a = null, c = null; for (const p of P) for (const q of P) { const l = Math.hypot(p[0] - q[0], p[2] - q[2]); if (l > u) { u = l; a = p; c = q; } } if (u < 3 || Math.min(...P.map(p => p[1])) > 0.6) continue; const x = (a[0] + c[0]) / 2, z = (a[2] + c[2]) / 2, d = world.roadDist(x, z, 30); if (d < best.d) best = { d, x, z }; }
      H.door = best;
    }
    for (const P of walls) HB.addWall(ck, P, H);
    HB.chimney(ck, H);
  }
  return pts => {          // OSM-Gebäude liegt in einem echten 3D-Gebäude -> nicht doppelt zeichnen
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    return (grid.get(key(Math.floor(cx / G), Math.floor(cy / G))) || []).some(fi => feet[fi].some(r => inPoly(cx, cy, r)));
  };
}

// Bordsteine: echte kleine Stufe, nur dort, wo keine andere Fahrbahn einmündet
function kerbs(world, grp) {
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#b9b6ae'; g.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 1500; i++) { g.fillStyle = hash(i, 1) < 0.5 ? 'rgba(90,88,84,.18)' : 'rgba(255,255,250,.16)'; g.fillRect(hash(i, 2) * 128, hash(i, 3) * 64, 2, 2); } g.fillStyle = 'rgba(50,48,46,.75)'; g.fillRect(0, 0, 2.5, 64);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, side: THREE.DoubleSide }), CH = 200, tiles = new Map(), Y0 = 0.08, Y1 = 0.17, WD = 0.24;
  for (const r of world.roads) {
    if (!r.hw || r.pts.length < 2) continue;
    const n = r.pts.length, nr = r.pts.map((p, i) => { const a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(n - 1, i + 1)], d1 = [p[0] - a[0], p[1] - a[1]], d2 = [b[0] - p[0], b[1] - p[1]], l1 = Math.hypot(...d1) || 1, l2 = Math.hypot(...d2) || 1; let x = 0, y = 0; if (i) { x -= d1[1] / l1; y += d1[0] / l1; } if (i < n - 1) { x -= d2[1] / l2; y += d2[0] / l2; } const l = Math.hypot(x, y) || 1, c = i && i < n - 1 ? Math.max(0.6, l / 2) : 1; return [x / l / c, y / l / c]; });
    for (const sd of [-1, 1]) {
      let run = 0;
      for (let i = 0; i < n - 1; i++) {
        const a = r.pts[i], b = r.pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) continue; const k = Math.max(1, Math.round(L / 1.5));
        const P = (u, o) => { const x = nr[i][0] * (1 - u) + nr[i + 1][0] * u, y = nr[i][1] * (1 - u) + nr[i + 1][1] * u; return [a[0] + (b[0] - a[0]) * u + x * sd * (r.hw + o), a[1] + (b[1] - a[1]) * u + y * sd * (r.hw + o)]; };
        for (let j = 0; j < k; j++) {
          const u0 = j / k, u1 = (j + 1) / k, c = P((u0 + u1) / 2, 0.14); if (world.roadDist(c[0], c[1]) < 0.06) continue;
          const key = Math.floor(c[0] / CH) + ':' + Math.floor(c[1] / CH); if (!tiles.has(key)) tiles.set(key, new Bucket()); const bk = tiles.get(key), p = P(u0, 0), q = P(u1, 0), p2 = P(u0, WD), q2 = P(u1, WD), s0 = run + u0 * L, s1 = run + u1 * L;
          const Q = (A, B, C, D, v0, v1) => { bk.tri(A, B, C); bk.tri(A, C, D); bk.uv.push(s0, v0, s1, v0, s1, v1, s0, v0, s1, v1, s0, v1); };
          Q([p[0], Y0 - 0.03, p[1]], [q[0], Y0 - 0.03, q[1]], [q[0], Y1, q[1]], [p[0], Y1, p[1]], 0, 0.3); Q([p[0], Y1, p[1]], [q[0], Y1, q[1]], [q2[0], Y1, q2[1]], [p2[0], Y1, p2[1]], 0.3, 0.9); Q([p2[0], Y1, p2[1]], [q2[0], Y1, q2[1]], [q2[0], 0.04, q2[1]], [p2[0], 0.04, p2[1]], 0.9, 1);
        }
        run += L;
      }
    }
  }
  for (const bk of tiles.values()) { const me = bk.mesh(m); me.receiveShadow = true; grp.add(me); }
}

// Sportplätze aus der Karte (Fußball mit roter Laufbahn, Basketball, Beachvolleyball, Tennis) mit Linien, Toren, Körben und Netz
function sportfeld(w, grp) {
  if (w.pts.length < 4 || w.pts.length > 5) return false;
  const P = w.pts, sport = w.tags?.sport || 'soccer', c = [0, 1].map(k => (P[0][k] + P[1][k] + P[2][k] + P[3][k]) / 4); let ux = P[1][0] - P[0][0], uy = P[1][1] - P[0][1], L = Math.hypot(ux, uy), W = Math.hypot(P[2][0] - P[1][0], P[2][1] - P[1][1]);
  if (W > L) { ux = P[2][0] - P[1][0]; uy = P[2][1] - P[1][1]; [L, W] = [W, L]; } ux /= L; uy /= L;
  const g = new THREE.Group(); g.position.set(c[0], 0, c[1]); g.rotation.y = -Math.atan2(uy, ux); grp.add(g);
  const K = Math.min(24, 1024 / L), cv = document.createElement('canvas'); cv.width = L * K; cv.height = W * K; const q = cv.getContext('2d'); q.setTransform(K, 0, 0, K, cv.width / 2, cv.height / 2);
  const BG = { soccer: '#4d7f3a', basketball: '#5b6d86', beachvolleyball: '#dcc798', tennis: '#a8553a' }[sport] || '#4d7f3a', base = sport === 'beachvolleyball' || sport === 'tennis' ? 'putz' : sport === 'basketball' ? 'asphalt' : 'gras';
  q.fillStyle = BG; q.fillRect(-L / 2, -W / 2, L, W); q.strokeStyle = 'rgba(255,255,255,.92)'; q.lineWidth = 0.1; const ln = (...a) => { q.beginPath(); a.forEach(([x, y], i) => i ? q.lineTo(x, y) : q.moveTo(x, y)); q.stroke(); };
  const l = L / 2 - 0.8, b = W / 2 - 0.8, metal = new THREE.MeshStandardMaterial({ color: '#dfe3e6', roughness: 0.4, metalness: 0.4 }), bar = (x, y, z, sx, sy, sz, m = metal) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); };
  const net = (x, y, z, w2, h, ry) => { const n = document.createElement('canvas'); n.width = n.height = 32; const e = n.getContext('2d'); e.strokeStyle = '#fff'; e.lineWidth = 3; e.strokeRect(0, 0, 32, 32); const t = new THREE.CanvasTexture(n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w2 * 4, h * 4); const o = new THREE.Mesh(new THREE.PlaneGeometry(w2, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); o.position.set(x, y, z); o.rotation.y = ry; g.add(o); };
  if (sport === 'tennis') {
    const n = Math.max(1, Math.floor(L / 17)); for (let i = 0; i < n; i++) { const x = -L / 2 + (i + 0.5) * L / n, m = Math.max(1, Math.round(W / 36)); for (let j = 0; j < m; j++) { const y = -W / 2 + (j + 0.5) * W / m; q.strokeRect(x - 5.49, y - 11.9, 10.97, 23.8); q.strokeRect(x - 4.1, y - 11.9, 8.2, 23.8); ln([x - 4.1, y - 6.4], [x + 4.1, y - 6.4]); ln([x - 4.1, y + 6.4], [x + 4.1, y + 6.4]); ln([x, y - 6.4], [x, y + 6.4]); net(x, 0.5, y, 12, 0.95, 0); } }
  } else if (sport === 'beachvolleyball') { q.strokeStyle = '#2f62b0'; q.lineWidth = 0.14; q.strokeRect(-8, -4, 16, 8); net(0, 1.95, 0, 9, 1, Math.PI / 2); bar(0, 1.25, -4.6, 0.1, 2.5, 0.1); bar(0, 1.25, 4.6, 0.1, 2.5, 0.1); }
  else {
    q.strokeRect(-l, -b, 2 * l, 2 * b); ln([0, -b], [0, b]); q.beginPath(); q.arc(0, 0, sport === 'basketball' ? 1.8 : Math.min(3, b * 0.4), 0, 7); q.stroke();
    for (const s of [-1, 1]) {
      if (sport === 'basketball') { q.fillStyle = 'rgba(190,80,50,.8)'; q.fillRect(s > 0 ? l - 5.8 : -l, -2.45, 5.8, 4.9); q.strokeRect(s > 0 ? l - 5.8 : -l, -2.45, 5.8, 4.9); q.beginPath(); q.arc(s * (l - 1.6), 0, Math.min(6.75, b), s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2); q.stroke(); bar(s * (l + 0.4), 1.75, 0, 0.16, 3.5, 0.16); bar(s * (l - 0.5), 3.5, 0, 0.05, 1.05, 1.8); const r = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.02, 6, 16), new THREE.MeshStandardMaterial({ color: '#e0571f' })); r.rotation.x = Math.PI / 2; r.position.set(s * (l - 0.8), 3.05, 0); g.add(r); }
      else { q.beginPath(); q.arc(s * l, 0, Math.min(6, b * 0.75), s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2); q.stroke(); for (const z of [-1.5, 1.5]) bar(s * l, 1, z, 0.1, 2, 0.1); bar(s * l, 2, 0, 0.1, 0.1, 3.1); net(s * (l + 0.8), 1, 0, 3, 2, Math.PI / 2); }
    }
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(L, W), painted(t, L, W, base, base === 'gras' ? 0.22 : base === 'putz' ? 0.79 : 0.10)); m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.receiveShadow = true; g.add(m);
  if (sport === 'soccer') {                                      // rote Laufbahn rundherum, wie auf den Luftbildern der Schule
    const o = 1.2, wd = 5, sh = (a, d, r) => { const s = new THREE.Shape(); s.moveTo(-a + r, -d); s.lineTo(a - r, -d); s.absarc(a - r, -d + r, r, -Math.PI / 2, 0); s.lineTo(a, d - r); s.absarc(a - r, d - r, r, 0, Math.PI / 2); s.lineTo(-a + r, d); s.absarc(-a + r, d - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -d + r); s.absarc(-a + r, -d + r, r, Math.PI, Math.PI * 1.5); return s; };
    const flat = (s, y, mat) => { const e = new THREE.Mesh(new THREE.ShapeGeometry(s, 10), mat); e.rotation.x = -Math.PI / 2; e.position.y = y; e.receiveShadow = true; g.add(e); };
    flat(sh(L / 2 + o + wd, W / 2 + o + wd, W * 0.45), 0.018, ground('putz', { n: 0.6, avg: 0.79, macro: 0.3, color: '#b5443a' })); flat(sh(L / 2 + o, W / 2 + o, W * 0.22), 0.022, new THREE.MeshLambertMaterial({ color: '#5f7f45' }));
    for (let i = 1; i < 4; i++) { const a = o + wd * i / 4, s = sh(L / 2 + a, W / 2 + a, W * (0.22 + 0.23 * i / 4)); s.holes.push(new THREE.Path(sh(L / 2 + a - 0.07, W / 2 + a - 0.07, W * (0.22 + 0.23 * i / 4) - 0.07).getPoints(10))); flat(s, 0.024, new THREE.MeshLambertMaterial({ color: '#f2efe8' })); }
  }
  return true;
}

const STATIC = new WeakMap();
export function buildStatic(world) {
  if (STATIC.has(world.map)) return STATIC.get(world.map);
  const grp = new THREE.Group(), B = world.bounds, cx = (B.minx + B.maxx) / 2, cz = (B.miny + B.maxy) / 2, size = Math.max(B.maxx - B.minx, B.maxy - B.miny) + 1200;
  const flat = (bk, mat, scale) => { if (!bk.p.length) return null; const m = bk.mesh(mat, true, scale); m.receiveShadow = true; grp.add(m); return m; };
  const gm = ground('gras', { normal: false, avg: 0.22, macro: 0.55, rough: 1, color: '#b7bf9c' }), gg = new THREE.PlaneGeometry(size, size); { const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * size / 7, uv.getY(i) * size / 7); }
  const gnd = new THREE.Mesh(gg, gm); gnd.rotation.x = -Math.PI / 2; gnd.position.set(cx, 0, cz); gnd.receiveShadow = true; grp.add(gnd);

  const area = new Bucket(), pitch = new Bucket(), walk = new Bucket(), path = new Bucket(), lines = new Bucket(), asph = new Bucket();
  for (const s of world.schools) polyFlat(area, s.pts, 0.012);
  for (const p of world.pitches) if (!sportfeld(p, grp)) polyFlat(pitch, p.pts, 0.022);
  for (const r of world.decorRoads) ribbon(path, r.pts, 0.75, 0.03);
  for (const r of world.roads) {
    ribbon(walk, r.pts, r.hw + 2.5, 0.05);       // Gehweg: 75 % Tempo
    ribbon(asph, r.pts, r.hw, 0.08);
    if (r.hw * 2 < 6) continue;
    let acc = 0;                                             // gestrichelte Mittellinie
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 1e-6) continue;
      const ux = (bx - ax) / l, uz = (bz - az) / l, nx = -uz * 0.09, nz = ux * 0.09;
      for (let s = (7 - acc % 7) % 7; s < l; s += 7) { const e = Math.min(l, s + 3), x0 = ax + ux * s, z0 = az + uz * s, x1 = ax + ux * e, z1 = az + uz * e; lines.quadFlat(x0 + nx, z0 + nz, x1 + nx, z1 + nz, x1 - nx, z1 - nz, x0 - nx, z0 - nz, 0.105); }
      acc += l;
    }
  }
  flat(area, ground('putz', { n: 0.7, avg: 0.79, macro: 0.5, color: '#b9b2a4' }), 3); flat(pitch, ground('gras', { normal: false, avg: 0.22, macro: 0.25, color: '#b4cc9c' }), 5);
  flat(path, ground('putz', { n: 0.8, avg: 0.79, macro: 0.4, color: '#b3a78f' }), 2.5); flat(walk, ground('pflaster', { n: 1.0, avg: 0.15, macro: 0.3 }), 2.4);
  flat(asph, ground('asphalt', { n: 0.7, avg: 0.10, macro: 0.35, rough: 0.88, color: '#ffffff' }), 4.5); flat(lines, new THREE.MeshStandardMaterial({ color: '#f1f0ea', roughness: 0.7 }), 0);
  kerbs(world, grp);

  const OBJ = objektListe(world.map.objekte).ok, ERSATZ = OBJ.filter(o => o.haus), weg = []; world.ersetzt = r => { const o = ERSATZ.find(q => inPoly(q.x, q.y, r)); if (o) weg.push([o, r]); return !!o; };      // eigenes Gebäude steht dort: das alte weglassen
  const HB = houseBuilder(world, grp), covered = world.map.b3d?.b?.length ? buildLod2(world, HB) : null; let neubau = null;
  for (const b of world.buildings) {                              // OSM-Gebäude ohne echtes 3D-Modell: Wände hochziehen, Sattel- oder Flachdach
    const pts = b.pts; if (pts.length < 3 || (covered && covered(pts)) || world.ersetzt(pts)) continue;
    let ar = 0, cxb = 0, czb = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; ar += p[0] * q[1] - q[0] * p[1]; cxb += p[0]; czb += p[1]; }
    ar = Math.abs(ar) / 2; cxb /= pts.length; czb /= pts.length;
    const typ = b.tags?.building || 'yes', h0 = hash(Math.round(cxb * 3), Math.round(czb * 3)), levels = parseFloat(b.tags?.['building:levels']), neu = b.id === NEUBAU_ID; if (neu) neubau = b;
    const main = !!b.main, school = !!b.school, small = FLAT_SMALL.has(typ), isFlat = main || school || small || ar > 320 || typ === 'apartments' || typ === 'commercial' || typ === 'retail';
    const H = neu ? 11 : Number.isFinite(levels) ? levels * 3 : main ? 10 : school ? 7 : small ? 2.8 : ar > 320 ? 9 : 5.6;
    const roofC = neu ? new THREE.Color('#9a9c9e') : isFlat ? new THREE.Color(h0 < 0.5 ? '#c9c6bf' : '#b9b5af') : typ === 'church' ? new THREE.Color('#5f6670') : ROOF[Math.floor(h0 * ROOF.length)];
    const S = HB.style({ rings: [pts], wallC: neu ? new THREE.Color('#bfb3a1') : main || school ? new THREE.Color('#efe9de') : WALL[Math.floor(h0 * WALL.length)], roofC, kind: neu ? 'brick' : small ? 'plain' : 'plaster', h: h0, school: main || school || neu, win: small ? undefined : isFlat && !school ? 5 : 0 }), ck = HB.chunkOf(cxb, czb);
    for (let i = 0; i < pts.length; i++) { const a = pts[i], q = pts[(i + 1) % pts.length]; if (Math.hypot(a[0] - q[0], a[1] - q[1]) > 0.05) HB.addWall(ck, [[a[0], 0, a[1]], [q[0], 0, q[1]], [q[0], H, q[1]], [a[0], H, a[1]]], S); }
    if (isFlat) { HB.addRoof(ck, pts.map(p => [p[0], H, p[1]]), S); continue; }
    let ux = 1, uz = 0, best = 0;                              // First entlang der längsten Seite
    for (let i = 0; i < pts.length; i++) { const a = pts[i], q = pts[(i + 1) % pts.length], l = Math.hypot(q[0] - a[0], q[1] - a[1]); if (l > best) { best = l; ux = (q[0] - a[0]) / l; uz = (q[1] - a[1]) / l; } }
    const nx = -uz, nz = ux; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const [x, z] of pts) { const u = (x - cxb) * ux + (z - czb) * uz, v = (x - cxb) * nx + (z - czb) * nz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const vm = (v0 + v1) / 2, rise = Math.min(3.2, (v1 - v0) * 0.38), P = (u, v, y) => [cxb + ux * u + nx * v, y, czb + uz * u + nz * v], r0 = P(u0, vm, H + rise), r1 = P(u1, vm, H + rise);
    HB.addRoof(ck, [P(u0, v0, H), P(u1, v0, H), r1, r0], S); HB.addRoof(ck, [P(u0, v1, H), r0, r1, P(u1, v1, H)], S); S.win = undefined; HB.addWall(ck, [P(u0, v0, H), P(u0, v1, H), r0], S); HB.addWall(ck, [P(u1, v0, H), r1, P(u1, v1, H)], S); HB.chimney(ck, S);
  }
  HB.finish();
  ladeObjekte(OBJ, grp, (o, e) => {                      // Datei kaputt: schlichter Klotz statt unsichtbarer Wand
    console.warn('Objekt', o.datei, e.message);
    for (const [q, r] of weg) if (q === o) { const s = new THREE.Shape(r.map(p => new THREE.Vector2(p[0], -p[1]))), m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 8, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#d8d2c6', roughness: 0.9 })); m.rotation.x = -Math.PI / 2; m.castShadow = m.receiveShadow = true; m.updateMatrixWorld(true); grp.add(m); }
  });
  if (neubau) addNeubauFront(world, grp, neubau.pts);      // Neubau an der Falkenstraße (2026, Foto der AG): Vordach mit Schriftzug, PUG-Logo
  if (world.mainSchoolCenter) {                                    // Schullogo groß auf dem Schulhof
    const img = new Image(); img.src = 'assets/pug-logo.webp';
    const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 });
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); logo.rotation.x = -Math.PI / 2; logo.position.set(world.mainSchoolCenter[0], 0.04, world.mainSchoolCenter[1]); logo.visible = false;
    img.onload = () => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; m.map = t; m.needsUpdate = true; logo.scale.set(64, 64 * img.naturalHeight / img.naturalWidth, 1); logo.visible = true; };
    grp.add(logo);
  }
  const treeGrp = new THREE.Group(); grp.add(treeGrp); const baeume = buildScenery(world).trees.filter(t => !world.pitches.some(p => { const c = p.pts.reduce((a, q) => [a[0] + q[0] / p.pts.length, a[1] + q[1] / p.pts.length], [0, 0]), k = 1.55; return inPoly(c[0] + (t.x - c[0]) / k, c[1] + (t.y - c[1]) / k, p.pts); })), tiles = plantTrees(baeume, treeGrp), P = parkplaetze(world, baeume); frontGardens(world, grp, P); const parken = parkendeAutos(P, grp);
  grp.updateMatrixWorld(true); grp.updateMatrixWorld = () => {};       // steht für immer still: nicht jedes Bild tausende Lagen neu rechnen
  const st = { grp, treeGrp, tiles, parken, center: [cx, cz], size }; STATIC.set(world.map, st); return st;
}
