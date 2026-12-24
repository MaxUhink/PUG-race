// Parkende Autos in den Einfahrten (nur Aussehen, neben der Strecke; man fährt nicht dagegen). Ein Modell, je Kachel ein Zeichenaufruf pro Material.
import * as THREE from 'three';
import { ground } from './stoffe.mjs';
import { parseObjekt } from './objekte.mjs';
import { mergeGeometries } from '../../vendor/addons/utils/BufferGeometryUtils.js';
import { distPointSeg, pointInPoly } from '../shared/geometry.mjs';

const LACK = ['#c9ced3', '#8f979e', '#23272b', '#e9ebec', '#2d4a73', '#7d1f22', '#5d6b5a', '#b9b2a3', '#394a57'];
const zufall = n => { const v = Math.sin(n * 91.17 + 4.7) * 43758.5453; return v - Math.floor(v); };

export function parkplaetze(world, trees) {          // Lücken in den Hecken = Einfahrten (gleiche Einteilung wie in gruen.mjs)
  const segs = [], tmp = {}, out = [], school = world.mainSchool?.pts; for (const r of [...world.decorRoads]) for (let i = 0; i < r.pts.length - 1; i++) segs.push([...r.pts[i], ...r.pts[i + 1]]);
  const frei = (x, y, d) => { let ok = true; world.queryObstacles(x - 3, y - 3, x + 3, y + 3, o => { if (!ok || !o.pts) return; if (pointInPoly(x, y, o.pts)) { ok = false; return; } for (let i = 0; i < o.pts.length; i++) { const a = o.pts[i], b = o.pts[(i + 1) % o.pts.length]; if (distPointSeg(x, y, a[0], a[1], b[0], b[1], tmp) < d) { ok = false; return; } } }); return ok; };
  const haus = (x, y, nx, ny) => [5, 8, 11, 14].some(d => !frei(x + nx * d, y + ny * d, 0.1));
  let n = 0;
  world.roads.forEach(r => {
    if (!r.hw || !r.name) return;
    for (const side of [-1, 1]) for (let i = 0; i < r.pts.length - 1; i++) {
      const [ax, ay] = r.pts[i], [bx, by] = r.pts[i + 1], L = Math.hypot(bx - ax, by - ay); if (L < 8) continue;
      const ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy * side, ny = ux * side;
      for (let d = 5; d < L - 4; d += 8) {
        if (zufall(++n) > 0.8) continue;
        const dd = d + (zufall(n + 0.3) - 0.5) * 5, off = r.hw + 5.9, P = q => [ax + ux * dd + nx * (off + q), ay + uy * dd + ny * (off + q)], [x, y] = P(0);
        if ([-2.4, 0, 2.4].some(q => { const [a, b] = P(q); return !frei(a, b, 1.5) || world.roadDist(a, b, 9) < (q < 0 ? 3.0 : 4.5) || (school && pointInPoly(a, b, school)) || world.pitches.some(p => pointInPoly(a, b, p.pts)); })) continue;
        if (!haus(x, y, nx, ny) || trees.some(t => Math.abs(t.x - x) < 6 && Math.hypot(t.x - x, t.y - y) < 2.7) || out.some(o => Math.hypot(o.x - x, o.y - y) < 6)) continue;
        if (segs.some(s => distPointSeg(x, y, s[0], s[1], s[2], s[3], tmp) < 2.6)) continue;
        out.push({ x, y, yaw: -Math.atan2(ny, nx) + (zufall(n + 0.7) < 0.5 ? Math.PI : 0), nx, ny, c: LACK[Math.floor(zufall(n + 0.9) * LACK.length)] });
      }
    }
  });
  return out;
}
// frei gehaltene Stelle für Hecken: Abstand zur Mitte der Einfahrt
export const inEinfahrt = (P, x, y) => P.some(o => { const dx = x - o.x, dy = y - o.y; return Math.abs(dx) < 9 && Math.abs(dy) < 9 && Math.abs(-dx * o.ny + dy * o.nx) < 2.9 && Math.abs(dx * o.nx + dy * o.ny) < 5; });

export function parkendeAutos(P, grp) {
  const CH = 120, K = new Map(); for (const o of P) { const k = Math.floor(o.x / CH) + ':' + Math.floor(o.y / CH); if (!K.has(k)) K.set(k, []); K.get(k).push(o); }
  const stein = ground('pflaster', { n: 1.0, avg: 0.15, macro: 0.3 }), tiles = [];
  for (const L of K.values()) {
    const boden = mergeGeometries(L.map(o => { const g = new THREE.PlaneGeometry(6.8, 2.7), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6.8 / 2.4, uv.getY(i) * 2.7 / 2.4); g.rotateX(-Math.PI / 2); g.rotateY(o.yaw); g.translate(o.x - o.nx * 0.2, 0.035, o.y - o.ny * 0.2); return g; }));
    const m = new THREE.Mesh(boden, stein); m.receiveShadow = true; m.userData.garten = true; grp.add(m);
    const g = new THREE.Group(); g.visible = false; grp.add(g); tiles.push({ x: L.reduce((s, o) => s + o.x, 0) / L.length, y: L.reduce((s, o) => s + o.y, 0) / L.length, g, L });
  }
  fetch('models/fern/auto.glb').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(parseObjekt).then(({ grp: A }) => {
    const M = new THREE.Matrix4(), c = new THREE.Color(); for (const q of A.children) if (/^lack/i.test(q.material.name)) q.material.color.set('#ffffff');
    for (const T of tiles) for (const q of A.children) {
      const m = new THREE.InstancedMesh(q.geometry, q.material, T.L.length); T.L.forEach((o, i) => { M.makeRotationY(o.yaw); M.setPosition(o.x, 0.04, o.y); m.setMatrixAt(i, M); if (/^lack/i.test(q.material.name)) m.setColorAt(i, c.set(o.c)); });
      m.castShadow = !q.material.transparent; m.receiveShadow = true; m.computeBoundingSphere(); T.g.add(m);
    }
  }).catch(e => console.warn('Parkende Autos', e.message));
  return tiles;
}
