// Bäume, Büsche, Hecken, Zäune und Laternen für die 3D-Strecke. Alles als Instanzen in Kacheln; weit weg einfachere Bäume.
import * as THREE from 'three';
import { tex, foliage, ground } from './stoffe.mjs';
import { inEinfahrt } from './parken.mjs';
import { mergeGeometries } from '../../vendor/addons/utils/BufferGeometryUtils.js';
import { distPointSeg, pointInPoly } from '../shared/geometry.mjs';

const rng = s => () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// Krone mit Radius 1 um den Nullpunkt: Laubbüschel aus gekreuzten Flächen, Normalen zeigen nach außen (weiche Schattierung)
function crown(seed, n, size, cell, flat = 0.85) {
  const r = rng(seed), P = [], U = [], N = [], C = [], I = [], q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), lobes = [];
  for (let k = 0; k < 7; k++) { const a = k * 2.4 + r(), y = -0.35 + k / 6 * 0.95, d = 0.55 * Math.sqrt(Math.max(0.05, 1 - y * y)); lobes.push([Math.cos(a) * d, y * flat, Math.sin(a) * d, 0.42 + r() * 0.16]); }
  const cx = (cell % 2) * 0.5, cy = cell < 2 ? 0.5 : 0;
  for (let i = 0; i < n; i++) {
    const L = lobes[i % lobes.length], a = r() * 6.283, z = r() * 2 - 1, s = Math.sqrt(1 - z * z), R = L[3] * (0.55 + 0.45 * Math.sqrt(r())), px = L[0] + Math.cos(a) * s * R, py = L[1] + z * R * 0.9, pz = L[2] + Math.sin(a) * s * R;
    const w = size * (0.75 + r() * 0.5), o = P.length / 3, len = Math.hypot(px, py, pz) || 1, shade = Math.min(1, 0.42 + 0.42 * len + 0.26 * (py + 0.5)) * (0.88 + r() * 0.2);
    q.setFromEuler(e.set((r() - 0.5) * 2.4, r() * 6.283, (r() - 0.5) * 1.2));
    for (const [x, y, uu, vv] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
      v.set(x * w, y * w, 0).applyQuaternion(q); P.push(px + v.x, py + v.y, pz + v.z); U.push(cx + (uu * 0.98 + 0.01) * 0.5, cy + (vv * 0.98 + 0.01) * 0.5);
      const nx = px + v.x * 0.5, ny = py + v.y * 0.5 + 0.25, nz = pz + v.z * 0.5, l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l); C.push(shade, shade, shade * 0.96);
    }
    I.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
// Stamm mit Ästen, Höhe 1 (oben beginnt die Krone), Radius 1 = Kronenradius
function trunk(seed, branches) {
  const r = rng(seed), parts = [], tube = (a, b, r1, r2, n) => { const d = b.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(r2, r1, l, n, 1, true); g.translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); return g; };
  parts.push(tube(new THREE.Vector3(0, -0.02, 0), new THREE.Vector3(0, 0.12, 0), 0.17, 0.115, 9), tube(new THREE.Vector3(0, 0.12, 0), new THREE.Vector3(0.02, 1.0, 0.01), 0.115, 0.085, 9), tube(new THREE.Vector3(0.02, 1.0, 0.01), new THREE.Vector3(0.05, 1.5, -0.03), 0.085, 0.03, 6));
  for (let k = 0; k < branches; k++) { const a = k * 2.4 + r(), y = 0.85 + k * 0.09; parts.push(tube(new THREE.Vector3(0.02, y, 0.01), new THREE.Vector3(Math.cos(a) * 0.5, y + 0.38 + r() * 0.2, Math.sin(a) * 0.5), 0.055, 0.015, 5)); }
  return mergeGeometries(parts);
}
const BARK = () => new THREE.MeshStandardMaterial({ map: tex('rinde_c'), normalMap: tex('rinde_n'), roughness: 0.95 });

export function plantTrees(trees, grp) {
  const leaf = foliage(); leaf.vertexColors = true; const bark = BARK(), CH = 100, tiles = new Map();
  const G = { plat: [crown(3, 150, 0.36, 0), crown(3, 46, 0.62, 0)], laub: [crown(8, 120, 0.36, 1), crown(8, 34, 0.64, 1)], busch: [crown(12, 46, 0.5, 2, 0.6), crown(12, 14, 0.85, 2, 0.6)], bluete: [crown(15, 46, 0.5, 3, 0.6), crown(15, 14, 0.85, 3, 0.6)] }, T = trunk(5, 6), T2 = trunk(5, 0);
  const miniGeo = new THREE.IcosahedronGeometry(0.9, 0), miniMat = new THREE.MeshLambertMaterial({ color: '#5c8036', flatShading: true });      // sehr weit weg bzw. Tafelansicht
  const kindOf = t => t.bush ? (t.s < 0.3 ? 'bluete' : 'busch') : t.avenue || t.s > 0.75 ? 'plat' : 'laub';
  for (const t of trees) { const k = Math.floor(t.x / CH) + ':' + Math.floor(t.y / CH); if (!tiles.has(k)) tiles.set(k, { x: (Math.floor(t.x / CH) + 0.5) * CH, y: (Math.floor(t.y / CH) + 0.5) * CH, list: [] }); tiles.get(k).list.push(t); }
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color(), out = [];
  for (const tile of tiles.values()) {
    const near = new THREE.Group(), far = new THREE.Group(), mini = new THREE.Group(), all = new THREE.Group(), im = new THREE.InstancedMesh(miniGeo, miniMat, tile.list.length); let mi = 0; mini.add(im);
    for (const kind of Object.keys(G)) {
      const L = tile.list.filter(t => kindOf(t) === kind); if (!L.length) continue;
      const mk = (geo, mat, dst) => { const m = new THREE.InstancedMesh(geo, mat, L.length); dst.add(m); return m; };
      const cN = mk(G[kind][0], leaf, near), cF = mk(G[kind][1], leaf, far); cN.castShadow = true; cN.customDepthMaterial = leaf.userData.depth; cN.receiveShadow = false;
      const wood = !L[0].bush, tN = wood ? mk(T, bark, near) : null, tF = wood ? mk(T2, bark, far) : null; if (tN) { tN.castShadow = true; tN.receiveShadow = true; }
      L.forEach((t, i) => {
        const R = t.bush ? t.r * 0.95 : t.avenue ? 3.5 : t.r * 1.15, h = t.bush ? 0 : t.avenue ? 4.3 : 1.9 + t.r * 0.55, y = t.bush ? R * 0.5 : h + R * 0.62;
        q.setFromAxisAngle(up, t.s * 39); M.compose(p.set(t.x, y, t.y), q, s.set(R, R * (t.bush ? 0.85 : 1.0 + t.s * 0.15), R)); cN.setMatrixAt(i, M); cF.setMatrixAt(i, M);
        const f = 0.92 + (t.s * 7 % 1) * 0.28; col.setRGB(f * (0.96 + (t.s * 13 % 1) * 0.12), f, f * 0.92); cN.setColorAt(i, col); cF.setColorAt(i, col); im.setMatrixAt(mi, M); im.setColorAt(mi++, col);
        if (wood) { const w = t.avenue ? 2.9 : 0.9 + t.r * 0.35; M.compose(p.set(t.x, 0, t.y), q, s.set(w, h, w)); tN.setMatrixAt(i, M); tF.setMatrixAt(i, M); }
      });
      for (const m of [cN, cF, tN, tF]) m?.computeBoundingSphere();
    }
    im.computeBoundingSphere(); near.visible = mini.visible = false; all.add(near, far, mini); grp.add(all); out.push({ x: tile.x, y: tile.y, all, near, far, mini, state: 1 });
  }
  return out;       // Kacheln zum Umschalten nah/fern
}

// ---- Vorgärten: Hecken, Mauern und Zäune hinter dem Gehweg, dazu Laternen ----
export function frontGardens(world, grp, einfahrten = []) {
  const segs = []; for (const r of world.decorRoads) for (let i = 0; i < r.pts.length - 1; i++) segs.push([...r.pts[i], ...r.pts[i + 1]]);
  const CH = 90, tiles = new Map(), tile = (x, y) => { const k = Math.floor(x / CH) + ':' + Math.floor(y / CH); if (!tiles.has(k)) tiles.set(k, { hecke: [], mauer: [], zaun: [] }); return tiles.get(k); };
  const school = world.mainSchool?.pts, tmp = {};
  const clear = (x, y, d) => { let ok = true; world.queryObstacles(x - 4, y - 4, x + 4, y + 4, o => { if (!ok || !o.pts) return; if (pointInPoly(x, y, o.pts)) { ok = false; return; } for (let i = 0; i < o.pts.length; i++) { const a = o.pts[i], b = o.pts[(i + 1) % o.pts.length]; if (distPointSeg(x, y, a[0], a[1], b[0], b[1], tmp) < d) { ok = false; return; } } }); return ok; };
  const house = (x, y, nx, ny) => { for (const d of [5, 9, 13, 17]) if (!clear(x + nx * d, y + ny * d, 0.1)) return true; return false; };
  const box = (w, h, d, x, y, z, yaw, tu) => { const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < uv.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)); uv.setXY(i, (ax > 0.5 ? p.getZ(i) : p.getX(i)) / tu + x * 0.37, (ay > 0.5 ? p.getZ(i) : p.getY(i)) / tu); } g.rotateY(yaw); g.translate(x, y, z); return g; };
  const lamps = [];
  world.roads.forEach((r, ri) => {
    if (!r.hw || !r.name) return;
    for (const side of [-1, 1]) {
      let run = 0, lampAt = 12 + (ri * 7 + side * 5) % 20;
      for (let i = 0; i < r.pts.length - 1; i++) {
        const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1], L = Math.hypot(bx - ax, by - ay); if (L < 0.5) continue;
        const ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy * side, ny = ux * side, yaw = -Math.atan2(uy, ux), step = 3;
        for (let d = 0; d < L; d += 1) if (run + d >= lampAt) { lampAt += 34; const off = r.hw + 0.75, x = ax + ux * d + nx * off, y = ay + uy * d + ny * off; if (world.roadDist(x, y) > 0.6 && clear(x, y, 0.6) && (side > 0) === (Math.floor(lampAt / 34) % 2 > 0)) lamps.push([x, y, Math.atan2(-ny, -nx)]); }
        for (let d = step / 2; d + step / 2 <= L + 0.01; d += step) {
          const off = r.hw + 3.25, x = ax + ux * d + nx * off, y = ay + uy * d + ny * off, R = rng(Math.floor((run + d) / 18) * 131 + ri * 977 + (side > 0 ? 7 : 0)), kind = R(), gap = R();
          if (inEinfahrt(einfahrten, x, y) || kind < 0.16 || Math.abs(((run + d) % 18) - gap * 18) < 2.1) continue;                                  // offen bzw. Einfahrt
          if (world.roadDist(x, y) < 3.0 || world.roadDist(x + nx * 5, y + ny * 5, 9) < 7 || !clear(x, y, 1.3) || (school && pointInPoly(x, y, school)) || !house(x, y, nx, ny)) continue;
          if (segs.some(s => Math.abs(s[0] - x) < 90 && distPointSeg(x, y, s[0], s[1], s[2], s[3], tmp) < 2.2 && Math.abs((s[2] - s[0]) * ux + (s[3] - s[1]) * uy) < 0.9 * Math.hypot(s[2] - s[0], s[3] - s[1]))) continue;      // einmündender Weg: frei lassen (Wege längs der Straße stören nicht)
          const T = tile(x, y), cz = y;
          if (kind < 0.62) T.hecke.push(box(step + 0.05, 1.05 + R() * 0.35, 0.75, x, 0.55, cz, yaw, 1.1));
          else if (kind < 0.86) { T.mauer.push(box(step + 0.02, 0.62, 0.24, x, 0.31, cz, yaw, 2.0), box(0.36, 0.95, 0.36, x - ux * step / 2, 0.47, cz - uy * step / 2, yaw, 2.0)); T.hecke.push(box(step, 0.95, 0.6, x + nx * 0.55, 0.62, cz + ny * 0.55, yaw, 1.1)); }
          else { for (const h of [0.35, 0.95]) T.zaun.push(box(step, 0.05, 0.05, x, h, cz, yaw, 1)); for (let k = 0; k < 12; k++) { const e = (k + 0.5) / 12 - 0.5; T.zaun.push(box(0.035, 0.95, 0.035, x + ux * step * e, 0.58, cz + uy * step * e, yaw, 1)); } }
        }
        run += L;
      }
    }
  });
  const mat = { hecke: ground('hecke', { n: 1.2, avg: 0.18, macro: 0.2, rough: 1 }), mauer: new THREE.MeshStandardMaterial({ map: tex('klinker_c'), normalMap: tex('klinker_n'), color: '#b0705a', roughness: 0.9 }), zaun: new THREE.MeshStandardMaterial({ color: '#3a4147', roughness: 0.5, metalness: 0.4 }) };
  for (const T of tiles.values()) for (const k in T) if (T[k].length) { const m = new THREE.Mesh(mergeGeometries(T[k]), mat[k]); m.castShadow = m.receiveShadow = k !== 'zaun'; m.userData.garten = true; grp.add(m); }
  if (lamps.length) {
    const pole = new THREE.CylinderGeometry(0.045, 0.075, 5.6, 8); pole.translate(0, 2.8, 0); const base = new THREE.CylinderGeometry(0.11, 0.12, 0.7, 8); base.translate(0, 0.35, 0); const arm = new THREE.CylinderGeometry(0.035, 0.035, 1.0, 6); arm.rotateZ(Math.PI / 2 - 0.12); arm.translate(0.48, 5.62, 0); const head = new THREE.BoxGeometry(0.62, 0.09, 0.24); head.translate(1.1, 5.68, 0);
    const lm = new THREE.InstancedMesh(mergeGeometries([pole, base, arm, head]), new THREE.MeshStandardMaterial({ color: '#7d868f', roughness: 0.45, metalness: 0.6 }), lamps.length), M = new THREE.Matrix4();
    lamps.forEach(([x, y, a], i) => { M.makeRotationY(-a); M.setPosition(x, 0, y); lm.setMatrixAt(i, M); }); lm.castShadow = true; lm.computeBoundingSphere(); grp.add(lm);
  }
}
