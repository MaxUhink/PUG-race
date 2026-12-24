// Eigene Gegenstände und Gebäude aus Blender in der Spielwelt. Der Dateiname sagt, wo sie stehen – keine weitere Datei nötig:
//   public/models/objekte/<name>_<x>_<y>_<drehung>.glb        z. B. tischtennis_152_-20_90.glb   (Meter, Grad im Uhrzeigersinn)
//   …_haus.glb  = ersetzt das Gebäude, das an dieser Stelle steht (dessen Umriss bleibt für das Anstoßen gültig)
// Stelle aussuchen und Dateinamen erzeugen: /modell.html
import * as THREE from 'three';
import { mergeGeometries } from '../../vendor/addons/utils/BufferGeometryUtils.js';
import { readGlb, bake, plain, LIMITS } from './blender.mjs';

export const MAX_OBJEKTE = 20;
const NAME = /^([\p{L}\d-]{1,40})_(-?\d{1,4}(?:\.\d+)?)_(-?\d{1,4}(?:\.\d+)?)_(-?\d{1,3})(_haus)?\.glb$/iu;
export function leseName(datei) { const m = NAME.exec(String(datei).normalize('NFC')); return m && { datei, name: m[1], x: +m[2], y: +m[3], dreh: +m[4], haus: !!m[5] }; }
export const macheName = (name, x, y, dreh, haus) => `${String(name).replace(/\.glb$/i, '').split('_')[0].replace(/[^\p{L}\d-]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40).toLowerCase() || 'objekt'}_${Math.round(x)}_${Math.round(y)}_${Math.round(dreh)}${haus ? '_haus' : ''}.glb`;
export function objektListe(l) {               // Meldung des Servers -> { ok: [...], nein: [{ datei, grund }] }
  const ok = [], nein = [];
  for (const e of Array.isArray(l) ? l : []) {
    const o = leseName(e.datei);
    if (!o) nein.push({ datei: e.datei, grund: 'Dateiname passt nicht' }); else if (e.bytes > LIMITS.bytes) nein.push({ datei: e.datei, grund: 'größer als 3 MB' });
    else if (ok.length >= MAX_OBJEKTE) nein.push({ datei: e.datei, grund: `mehr als ${MAX_OBJEKTE} Objekte` }); else ok.push(o);
  }
  return { ok, nein };
}

// gltf-Szene -> Gruppe in echter Größe (1 Einheit = 1 m), mittig, auf dem Boden; je Material ein Mesh
export function prepareObjekt(scene) {
  scene.updateMatrixWorld(true); const mats = new Map(), texs = new Set(); let tris = 0;
  scene.traverse(o => {
    if (!o.isMesh || !o.geometry?.attributes.position) return;
    const src = Array.isArray(o.material) ? o.material[0] : o.material || {}; for (const k of ['map', 'emissiveMap']) if (src[k]) texs.add(src[k]);
    if (!mats.has(src)) mats.set(src, { m: plain(src), g: [] }); const e = mats.get(src), g = bake(o, e.m); e.g.push(g); tris += g.index.count / 3;
  });
  if (!mats.size) throw new Error('Die Datei enthält kein 3D-Objekt.');
  tris = Math.round(tris); if (tris > LIMITS.tris) throw new Error(`Zu viele Dreiecke: ${tris} (höchstens ${LIMITS.tris}). In Blender den Modifikator „Dezimieren“ verwenden.`);
  const grp = new THREE.Group(); for (const { m, g } of mats.values()) { const q = new THREE.Mesh(g.length > 1 ? mergeGeometries(g) : g[0], m); q.castShadow = !m.transparent; q.receiveShadow = true; grp.add(q); }
  const b = new THREE.Box3().setFromObject(grp), c = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3());
  if (!(size.length() > 0) || !isFinite(size.length())) throw new Error('Das Modell hat keine Ausdehnung.');
  for (const q of grp.children) { q.geometry.translate(-c.x, -b.min.y, -c.z); q.geometry.computeBoundingSphere(); }
  let texMax = 0; for (const t of texs) texMax = Math.max(texMax, t.image?.width || 0, t.image?.height || 0);
  return { grp, info: { tris, meshes: mats.size, size, texMax } };
}
export const parseObjekt = async buffer => prepareObjekt(await readGlb(buffer));
export function stelle(g, o) { g.position.set(o.x, 0.03, o.y); g.rotation.y = -o.dreh * Math.PI / 180; g.updateMatrixWorld(true); return g; }

export function ladeObjekte(liste, grp, fehler) {
  return Promise.all(liste.map(async o => {
    try { const r = await fetch('models/objekte/' + encodeURIComponent(o.datei)); if (!r.ok) throw new Error('nicht gefunden'); const m = await parseObjekt(await r.arrayBuffer()); grp.add(stelle(m.grp, o)); }
    catch (e) { fehler(o, e); }
  }));
}
