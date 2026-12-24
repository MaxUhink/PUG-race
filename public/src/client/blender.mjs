// Eigene Fahrzeuge aus Blender (oder Tinkercad usw.): lädt .glb-Dateien und bereitet sie für das Spiel auf.
// Der Server meldet unter /models.json, welche Fahrzeugarten eine Datei public/models/<art>.glb haben. Fehlt sie, ist sie kaputt oder
// zu groß, bleibt das eingebaute Fahrzeug aus models3d.mjs. Alles wird auf wenige Meshes zusammengefasst (bis zu 30 Fahrzeuge gleichzeitig).
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from '../../vendor/addons/utils/BufferGeometryUtils.js';

export const LIMITS = { bytes: 3e6, tris: 20000, goodTris: 8000, goodBytes: 5e5, goodTex: 1024 };
const LACK = /^(body|lack|karosserie|farbe|paint)(?![a-z])/i;                       // Material in Spielerfarbe
const ROLES = [['wheel', /^(rad|reifen|wheel|tire)(?![a-z])/i], ['leg', /^(bein|leg)(?![a-z])/i], ['tail', /^(schweif|schwanz|tail)(?![a-z])/i]];   // Objekte, die sich bewegen

export const plain = src => {                       // Material mit Spiegelung des Himmels (Umgebungslicht kommt aus stoffe.mjs)
  const m = new THREE.MeshStandardMaterial({ color: src.color || '#cccccc', map: src.map || null, side: src.side, transparent: src.transparent, opacity: src.opacity, alphaTest: src.alphaTest || 0, vertexColors: !!src.vertexColors, roughness: src.roughness ?? 0.6, metalness: Math.min(0.7, src.metalness ?? 0) });
  if (src.emissive) { m.emissive.copy(src.emissive).multiplyScalar(Math.min(1, src.emissiveIntensity ?? 1)); m.emissiveMap = src.emissiveMap || null; }
  if (/^(glas|glass)/i.test(src.name || '')) { m.metalness = 0.35; m.roughness = Math.min(m.roughness, 0.1); m.envMapIntensity = 1.5; }
  m.name = src.name || ''; return m;
};

// Ein Mesh mit seiner Lage im Raum fest verrechnen; nur die Daten behalten, die gebraucht werden
export function bake(mesh, mat) {
  const g0 = mesh.geometry, g = new THREE.BufferGeometry(), n = g0.attributes.position.count;
  const copy = (name, size) => { const a = g0.attributes[name], out = new Float32Array(n * size); if (a) for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[i * size + k] = k < a.itemSize ? a.getComponent(i, k) : 1; return new THREE.BufferAttribute(out, size); };
  g.setAttribute('position', copy('position', 3)); g.setAttribute('uv', copy('uv', 2));
  if (mat.vertexColors) g.setAttribute('color', copy('color', 4));
  const idx = g0.index ? Array.from(g0.index.array) : Array.from({ length: n }, (_, i) => i);
  if (mesh.matrixWorld.determinant() < 0) for (let i = 0; i + 2 < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];   // gespiegelte Teile (Blender: Skalierung −1)
  g.setIndex(idx);
  if (g0.attributes.normal) g.setAttribute('normal', copy('normal', 3)); else g.computeVertexNormals();
  g.applyMatrix4(mesh.matrixWorld);
  return g;
}

// Kontur des eigenen Autos: alle Punkte entlang der gemittelten Normalen etwas nach außen
function outlineOf(geos, d = 0.022) {
  const g = mergeGeometries(geos.map(x => { const c = new THREE.BufferGeometry(); c.setAttribute('position', x.attributes.position.clone()); c.setAttribute('normal', x.attributes.normal.clone()); c.setIndex(x.index.clone()); return c; }));
  const p = g.attributes.position, nn = g.attributes.normal, sum = new Map(), key = i => `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`, keys = [];
  for (let i = 0; i < p.count; i++) { const k = key(i); keys.push(k); let s = sum.get(k); if (!s) sum.set(k, s = new THREE.Vector3()); s.x += nn.getX(i); s.y += nn.getY(i); s.z += nn.getZ(i); }
  for (const s of sum.values()) s.normalize();
  for (let i = 0; i < p.count; i++) { const s = sum.get(keys[i]); p.setXYZ(i, p.getX(i) + s.x * d, p.getY(i) + s.y * d, p.getZ(i) + s.z * d); }
  return g;
}

// gltf-Szene -> { make(farbe), outline, info }.  target = Maße des eingebauten Fahrzeugs {x, y, z}
export function prepareModel(scene, target) {
  scene.updateMatrixWorld(true);
  const found = [], warn = [], texs = new Set(); let tris = 0;
  scene.traverse(o => {
    if (!o.isMesh || !o.geometry?.attributes.position) return;
    if (o.isSkinnedMesh && !warn.includes('skin')) warn.push('skin');
    let role = 'fix', owner = null;
    for (let q = o; q && role === 'fix'; q = q.parent) for (const [r, re] of ROLES) if (re.test(q.name)) { role = r; owner = q; break; }
    const src = Array.isArray(o.material) ? o.material[0] : o.material;
    for (const k of ['map', 'emissiveMap']) if (src?.[k]) texs.add(src[k]);
    tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    found.push({ o, role, owner, src });
  });
  if (!found.length) throw new Error('Die Datei enthält kein 3D-Objekt.');
  tris = Math.round(tris); if (tris > LIMITS.tris) throw new Error(`Zu viele Dreiecke: ${tris} (höchstens ${LIMITS.tris}). In Blender den Modifikator „Dezimieren“ verwenden.`);
  const mats = new Map(), pm = src => { if (!mats.has(src)) mats.set(src, plain(src || {})); return mats.get(src); };
  for (const f of found) { f.mat = pm(f.src); f.geo = bake(f.o, f.mat); }

  // Einpassen: Fahrtrichtung +x (Blender: Vorderseite nach +X oder wie üblich nach −Y), mittig, auf dem Boden, Größe wie das eingebaute Fahrzeug
  const all = () => { const b = new THREE.Box3(); for (const f of found) { f.geo.computeBoundingBox(); b.union(f.geo.boundingBox); } return b; };
  const size = all().getSize(new THREE.Vector3()), raw = size.clone(), turned = size.z > size.x * 1.1;
  if (!(size.length() > 0) || !isFinite(size.length())) throw new Error('Das Modell hat keine Ausdehnung.');
  if (turned) for (const f of found) f.geo.rotateY(Math.PI / 2);
  const s2 = all().getSize(new THREE.Vector3());
  const k = Math.min(target.x / Math.max(s2.x, 1e-6), Math.max(target.z * 1.15, 1.2) / Math.max(s2.z, 1e-6), Math.max(target.y * 1.3, 1.5) / Math.max(s2.y, 1e-6));
  for (const f of found) f.geo.scale(k, k, k);
  const b = all(), c = b.getCenter(new THREE.Vector3()); for (const f of found) f.geo.translate(-c.x, -b.min.y, -c.z);
  const outline = outlineOf(found.map(f => f.geo));

  // Gruppen: alles Feste je Material ein Mesh, jedes Rad/Bein/jeder Schweif mit eigenem Drehpunkt
  const groups = new Map();
  for (const f of found) { const id = f.role === 'fix' ? 'fix' : f.owner; if (!groups.has(id)) groups.set(id, { role: f.role, list: [] }); groups.get(id).list.push(f); }
  const parts = []; let wheels = 0;
  for (const g of groups.values()) {
    const bb = new THREE.Box3(); for (const f of g.list) { f.geo.computeBoundingBox(); bb.union(f.geo.boundingBox); }
    const m = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()); let role = g.role, r = 0; const piv = new THREE.Vector3();
    if (role === 'wheel') { if (Math.abs(sz.x - sz.y) > 0.2 * Math.max(sz.x, sz.y)) { role = 'fix'; if (!warn.includes('wheel')) warn.push('wheel'); } else { piv.copy(m); r = (sz.x + sz.y) / 4; wheels++; } }   // von der Seite nicht rund: z. B. vier Räder in einem Objekt
    if (role === 'leg') piv.set(m.x, bb.max.y, m.z);
    if (role === 'tail') piv.set(bb.max.x, m.y, m.z);
    const byMat = new Map(); for (const f of g.list) { f.geo.translate(-piv.x, -piv.y, -piv.z); if (!byMat.has(f.mat)) byMat.set(f.mat, []); byMat.get(f.mat).push(f.geo); }
    parts.push({ role, piv, r, sign: Math.sign(m.x || 1) * Math.sign(m.z || 1), meshes: [...byMat].map(([mat, geos]) => ({ mat, geo: geos.length > 1 ? mergeGeometries(geos) : geos[0] })) });
  }
  const lack = [...mats.values()].filter(m => LACK.test(m.name)), tinted = new Map();
  if (!lack.length) warn.push('lack');
  const paint = (m, color) => { if (!lack.includes(m)) return m; const id = m.uuid + color; if (!tinted.has(id)) { const c2 = m.clone(); c2.color.set(color); tinted.set(id, c2); } return tinted.get(id); };

  const make = color => {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.userData.blend = { outline }; g.userData.spin = []; g.userData.chassis = body;     // Karosserie getrennt von den Rädern: neigt sich in Kurven
    for (const p of parts) {
      const h = p.role === 'fix' ? body : new THREE.Group(); if (h !== body) { h.position.copy(p.piv); (p.role === 'wheel' ? g : body).add(h); }
      if (p.role === 'leg') h.userData.leg = p.sign; if (p.role === 'tail') h.userData.tail = true; if (p.role === 'wheel') { h.rotation.order = 'YXZ'; g.userData.spin.push({ h, r: Math.max(0.1, p.r), front: p.piv.x > 0.2 }); }
      for (const { mat, geo } of p.meshes) h.add(new THREE.Mesh(geo, paint(mat, color)));
    }
    return g;
  };
  let texMax = 0; for (const t of texs) texMax = Math.max(texMax, t.image?.width || 0, t.image?.height || 0);
  const fin = b.getSize(new THREE.Vector3());
  return { make, outline, info: { tris, meshes: parts.reduce((a, p) => a + p.meshes.length, 0), materials: [...mats.values()].map(m => m.name || '(ohne Namen)'), lack: lack.map(m => m.name), wheels, legs: parts.filter(p => p.role === 'leg').length, tail: parts.some(p => p.role === 'tail'), raw, size: fin, turned, texMax, warn } };
}

export async function readGlb(buffer) {
  if (buffer.byteLength > LIMITS.bytes) throw new Error(`Die Datei ist zu groß: ${(buffer.byteLength / 1e6).toFixed(1)} MB (höchstens ${LIMITS.bytes / 1e6} MB).`);
  if (buffer.byteLength < 20 || new DataView(buffer).getUint32(0, true) !== 0x46546c67) throw new Error('Das ist keine .glb-Datei. In Blender beim Export das Format „glTF Binary (.glb)“ wählen.');
  let gltf; try { gltf = await new GLTFLoader().parseAsync(buffer, ''); }
  catch (e) { throw new Error(/draco|meshopt|ktx/i.test(e?.message || '') ? 'Die Datei ist komprimiert. In Blender beim Export „Komprimierung“ ausschalten.' : 'Die Datei lässt sich nicht lesen (' + (e?.message || e) + ').'); }
  return gltf.scene;
}
export async function parseModel(buffer, target) { return prepareModel(await readGlb(buffer), target); }
