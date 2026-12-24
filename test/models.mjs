// Eigene Fahrzeuge (.glb): Beispielmodell aus Blender einlesen, einpassen, einfärben, Räder erkennen; kaputte Dateien verständlich ablehnen
import fs from 'node:fs';
globalThis.self ??= globalThis;
const THREE = await import('three');
const { parseModel, prepareModel, LIMITS } = await import('../public/src/client/blender.mjs');
const { builtInSize, makeVehicle, makeOutline, animateVehicle, useModel, MODEL_KINDS } = await import('../public/src/client/models3d.mjs');
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FEHL ') + m); if (!c) process.exitCode = 1; };
const fails = async (buf, re, m) => { let e = null; try { await parseModel(buf, builtInSize('auto')); } catch (x) { e = x; } ok(e && re.test(e.message), `${m}: ${e?.message}`); };
const raw = fs.readFileSync(new URL('../public/models/beispiel.glb', import.meta.url)), buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
const M = await parseModel(buf, builtInSize('auto')), i = M.info;
ok(i.wheels === 4 && i.lack.length === 1 && !i.turned && !i.warn.length, `Beispiel: ${i.tris} Dreiecke, ${i.meshes} Meshes, 4 Räder, Lack erkannt`);
ok(i.tris <= LIMITS.goodTris, 'Beispiel hält die eigene Empfehlung ein');
for (const k of MODEL_KINDS) { const t = builtInSize(k), s = (await parseModel(buf, t)).info.size; ok(s.x <= t.x + 0.01 && s.z <= Math.max(1.2, t.z * 1.15) + 0.01, `${k}: eingepasst auf ${s.x.toFixed(1)} × ${s.z.toFixed(1)} m`); }
useModel('auto', M);
const a = makeVehicle('auto', '#1e88e5'), b = makeVehicle('auto', '#43a047'), box = new THREE.Box3().setFromObject(a);
ok(Math.abs(box.min.y) < 1e-3 && Math.abs(box.min.x + box.max.x) < 1e-3, 'Steht auf dem Boden, Mitte im Nullpunkt');
const cols = g => { const s = new Set(); g.traverse(o => o.isMesh && s.add(o.material.color.getHexString())); return s; };
ok(cols(a).has('1e88e5') && !cols(a).has('43a047') && cols(b).has('43a047'), 'Jedes Fahrzeug in seiner Spielerfarbe');
let ga, gb; a.traverse(o => o.isMesh && (ga ??= o.geometry)); b.traverse(o => o.isMesh && (gb ??= o.geometry)); ok(ga === gb, 'Geometrie wird geteilt');
animateVehicle(a, 'auto', 1, 5); animateVehicle(a, 'auto', 1.05, 5); const w = a.userData.spin[0];
ok(Math.abs(w.h.rotation.z + 5 * 0.05 / w.r) < 1e-6, 'Räder drehen passend zum Tempo (vorwärts)');
const ob = new THREE.Box3().setFromObject(makeOutline(a, new THREE.MeshBasicMaterial())); ok(ob.max.x > box.max.x + 0.008 && ob.max.x < box.max.x + 0.12, 'Kontur liegt knapp um das Modell');
useModel('auto', null);
// Vorderseite in Blender-Vorderansicht (−Y = glTF +Z) wird zur Fahrtrichtung +x
const s = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(180, 60, 420)), nose = new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ name: 'Nase' })); nose.position.z = 215; s.add(body, nose); s.position.set(500, 9, 7);
const P = prepareModel(s, builtInSize('auto')); let nx = 0; P.make('#fff').traverse(o => { if (o.isMesh && o.material.name === 'Nase') { o.geometry.computeBoundingBox(); nx = o.geometry.boundingBox.max.x; } });
ok(P.info.turned && nx > 2 && P.info.warn.includes('lack'), `Modell in Zentimetern, nach −Y gebaut: gedreht und verkleinert (Nase bei x = ${nx.toFixed(1)}), Hinweis auf fehlenden Lack`);
// Mitgelieferte Fahrzeuge: vollständig, einfärbbar, mit passender einfacher Fassung für die Ferne
{ const dir = new URL('../public/models/', import.meta.url), idx = JSON.parse(fs.readFileSync(new URL('fern/index.json', dir), 'utf8'));
  const json = u => { const b = fs.readFileSync(u); return { size: b.length, j: JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) }; };   // nur die Beschreibung: Bilder kann Node nicht laden
  const tris = j => j.meshes.flatMap(m => m.primitives).reduce((a, p) => a + j.accessors[p.indices].count / 3, 0);
  for (const k of MODEL_KINDS) { const a = json(new URL(k + '.glb', dir)), f = json(new URL('fern/' + k + '.glb', dir)), ta = tris(a.j), tf = tris(f.j);
    ok(a.size < LIMITS.bytes && ta < LIMITS.tris && idx[k] === a.size && a.j.materials.some(m => /^Lack/.test(m.name)) && tf < 3000, `${k}: ${ta} Dreiecke, fern ${tf}, ${Math.round(a.size / 1000)} KB`); } }
await fails(new TextEncoder().encode('solid stl datei mit text darin').buffer, /keine \.glb/, 'Falscher Dateityp');
await fails(new ArrayBuffer(LIMITS.bytes + 1), /zu groß/, 'Zu große Datei');
await fails(buf.slice(0, 400), /nicht lesen/, 'Abgeschnittene Datei');
