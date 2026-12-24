// Modell-Prüfer (modell.html): eigene Blender-Fahrzeuge und -Objekte vor dem Hochladen ansehen und prüfen.
import './speicher.mjs';                                  // muss zuerst kommen
import * as THREE from 'three';
import { makeVehicle, makeOutline, animateVehicle, builtInSize, useModel, MODEL_KINDS } from './models3d.mjs';
import { parseModel, LIMITS } from './blender.mjs';
import { skyDome, applyEnvironment } from './stoffe.mjs';
import { KINDS } from './vehicles.mjs';
import { parseObjekt, macheName, objektListe } from './objekte.mjs';
import { createKarte } from './ortswahl.mjs';
const $ = id => document.getElementById(id), COLS = ['#e53935', '#1e88e5', '#43a047', '#fdd835', '#8e24aa'];
let color = COLS[0], buf = null, fname = '', model = null, mineG = null, oldG = null, outG = null, yaw = -0.8, drag = null, turn = 0;
const gl = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 2, 0.1, 100);
gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); scene.background = new THREE.Color('#d3dbe3'); scene.add(skyDome()); gl.toneMapping = THREE.NeutralToneMapping; applyEnvironment(gl, scene, 0.7);
scene.add(new THREE.HemisphereLight('#ffffff', '#887766', 1.5)); const sun = new THREE.DirectionalLight('#fff3dd', 1.8); sun.position.set(4, 10, 6); scene.add(sun);
const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshLambertMaterial({ color: '#5f6670' })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.01; scene.add(floor);
const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.9, 3), new THREE.MeshBasicMaterial({ color: '#ffd54f' })); arrow.rotation.z = -Math.PI / 2; arrow.scale.z = 0.15; arrow.position.set(3.4, 0.1, 0); scene.add(arrow);
const outMat = new THREE.MeshBasicMaterial({ color: '#00e5ff', side: THREE.BackSide });
$('kind').innerHTML = MODEL_KINDS.map(k => `<option value="${k}">${KINDS[k]?.icon || ''} ${KINDS[k]?.name || k}</option>`).join('') + '<option value="objekt">🏫 Objekt für die Schulwelt</option>';
for (const c of COLS) { const b = document.createElement('button'); b.className = 'sw' + (c === color ? ' sel' : ''); b.style.background = c; b.setAttribute('aria-label', 'Farbe ' + c); b.onclick = () => { color = c; for (const x of $('cols').children) x.classList.toggle('sel', x === b); build(); }; $('cols').append(b); }

function build() {
  for (const g of [mineG, oldG, outG]) if (g) scene.remove(g); mineG = outG = null;
  const k = $('kind').value; if (k === 'objekt') { if (oldG) scene.remove(oldG); oldG = null; arrow.visible = false; if (model) { mineG = model.grp; scene.add(mineG); } return; } arrow.visible = true;
  useModel(k, now.get(k) || null); oldG = makeVehicle(k, color); oldG.position.z = model ? 1.9 : 0; scene.add(oldG);
  if (model) { useModel(k, model); mineG = makeVehicle(k, color); mineG.position.z = -1.9; scene.add(mineG); outG = makeOutline(mineG, outMat); outG.position.copy(mineG.position); scene.add(outG); }
  arrow.position.z = model ? -1.9 : 0;
}
const f = (x, n = 1) => x.toFixed(n).replace('.', ','), num = n => n.toLocaleString('de-DE');
function report(err) {
  const L = [], add = (cls, t) => L.push([cls, t]);
  const ob = $('kind').value === 'objekt'; $('next').hidden = !model || ob; $('ort').hidden = !model || !ob; $('autoBar').hidden = $('autoInfo').hidden = ob;
  if (err) add('no', '❌ ' + err);
  else if (model && ob) {
    const i = model.info, g = Math.max(i.size.x, i.size.y, i.size.z);
    add('', `✅ ${fname} lässt sich verwenden (${num(Math.max(1, Math.round(buf.byteLength / 1000)))} KB).`);
    add(g < 0.3 || g > 150 ? 'warn' : '', `📐 Größe im Spiel: ${f(i.size.x)} × ${f(i.size.z)} m, ${f(i.size.y)} m hoch.${g < 0.3 || g > 150 ? ' Stimmt das? In Blender Strg+A → Skalierung anwenden, 1 Einheit = 1 m.' : ''}`);
    add(i.tris > LIMITS.goodTris ? 'warn' : '', `${i.tris > LIMITS.goodTris ? '⚠️' : '✅'} ${num(i.tris)} Dreiecke, ${i.meshes} ${i.meshes === 1 ? 'Material' : 'Materialien'}${i.tris > LIMITS.goodTris ? ` – empfohlen sind höchstens ${num(LIMITS.goodTris)}.` : '.'}`);
    if (i.meshes > 8) add('warn', '⚠️ Viele Materialien kosten Tempo – möglichst höchstens 8.');
    if (i.texMax > LIMITS.goodTex) add('warn', `⚠️ Bild-Textur mit ${i.texMax} Pixeln – 1024 reichen.`);
    zeigeKarte();
  }
  else if (model) {
    const i = model.info, k = $('kind').value;
    add('', `✅ ${fname} lässt sich verwenden (${num(Math.max(1, Math.round(buf.byteLength / 1000)))} KB).`);
    add(i.tris > LIMITS.goodTris ? 'warn' : '', `${i.tris > LIMITS.goodTris ? '⚠️' : '✅'} ${num(i.tris)} Dreiecke${i.tris > LIMITS.goodTris ? ` – mehr als die empfohlenen ${num(LIMITS.goodTris)}, kann auf älteren iPads ruckeln.` : '.'}`);
    if (buf.byteLength > LIMITS.goodBytes) add('warn', '⚠️ Mehr als 500 KB: Bei 30 Geräten im Schul-WLAN dauert das Laden länger.');
    if (i.texMax > LIMITS.goodTex) add('warn', `⚠️ Bild-Textur mit ${i.texMax} Pixeln – 1024 reichen.`);
    add(i.lack.length ? '' : 'warn', i.lack.length ? '✅ Spielerfarbe auf Material „' + i.lack.join('“, „') + '“.' : `⚠️ Kein Material heißt „Lack“: Alle Kinder hätten dieselbe Farbe. Vorhanden: ${i.materials.join(', ')}.`);
    if (i.wheels) add('', `✅ ${i.wheels} drehende Räder.`); if (i.legs) add('', `✅ ${i.legs} bewegte Beine.`); if (i.tail) add('', '✅ Schweif bewegt sich.');
    if (i.warn.includes('wheel')) add('warn', '⚠️ Ein Rad-Objekt ist von der Seite nicht rund (z. B. mehrere Räder in einem Objekt). Es dreht sich nicht. In Blender: Bearbeitungsmodus → P → Nach losen Teilen.');
    if (i.warn.includes('skin')) add('warn', '⚠️ Knochen (Armature) werden nicht unterstützt: Das Modell steht in seiner Grundhaltung.');
    add('', `📐 Größe im Spiel: ${f(i.size.x)} m lang, ${f(i.size.z)} m breit, ${f(i.size.y)} m hoch${i.turned ? ' (automatisch gedreht)' : ''}. Zeigt der gelbe Pfeil nicht nach vorn, drehe das Modell in Blender.`);
    $('save').textContent = `💾 Als ${k}.glb speichern`;
  }
  $('rep').replaceChildren(...L.map(([c, t]) => { const li = document.createElement('li'); if (c) li.className = c; li.textContent = t; return li; }));
}
const now = new Map();                                  // Fahrzeug, das zurzeit im Spiel fährt
async function current(k) { if (k === 'objekt' || now.has(k)) return; now.set(k, null); try { const r = await fetch('models/' + k + '.glb'); if (r.ok) now.set(k, await parseModel(await r.arrayBuffer(), builtInSize(k))); } catch { /* dann eben das eingebaute */ } }
async function check() {
  await current($('kind').value);
  let err = ''; model = null;
  if (buf) try { model = $('kind').value === 'objekt' ? await parseObjekt(buf) : await parseModel(buf, builtInSize($('kind').value)); } catch (e) { err = e.message; }
  build(); report(err); window.__check = { info: model?.info, err };
}
$('file').onchange = async e => { const x = e.target.files[0]; if (!x) return; fname = x.name; buf = await x.arrayBuffer(); check(); e.target.value = ''; };
// Karte zum Aussuchen der Stelle
let karte = null, ort = null;
const nameJetzt = () => macheName(fname, ort.x, ort.y, +$('dreh').value, $('haus').checked);
function ortNeu() { karte?.setze(ort, +$('dreh').value, model?.info.size, $('haus').checked); $('drehZ').textContent = $('dreh').value; if (mineG && $('kind').value === 'objekt') mineG.rotation.y = -$('dreh').value * Math.PI / 180; if (ort) { $('saveO').disabled = false; $('saveO').textContent = '💾 ' + nameJetzt(); } }
async function zeigeKarte() {
  if (!karte) {
    karte = true; const l = objektListe(await fetch('objekte.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => []));
    try { karte = await createKarte($('karte'), l.ok, p => { ort = p; ortNeu(); }); } catch (e) { karte = null; $('schon').textContent = 'Karte nicht ladbar: ' + e.message; return; }
    $('schon').textContent = l.ok.length ? 'Schon im Spiel: ' + l.ok.map(o => o.datei).join(', ') : ''; if (l.nein.length) $('schon').textContent += ' – Nicht geladen: ' + l.nein.map(o => `${o.datei} (${o.grund})`).join(', ');
    window.__karte = karte;
  }
  if (karte !== true) ortNeu();
}
$('dreh').oninput = $('haus').onchange = ortNeu; $('kPlus').onclick = () => karte?.zoom?.(1.5); $('kMinus').onclick = () => karte?.zoom?.(1 / 1.5);
$('saveO').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'model/gltf-binary' })); a.download = nameJetzt(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
$('demo').onclick = async () => { if ($('kind').value === 'objekt') { fname = 'tischtennis.glb'; buf = await (await fetch('models/beispielobjekt.glb')).arrayBuffer(); return check(); } fname = 'beispiel.glb'; buf = await (await fetch('models/beispiel.glb')).arrayBuffer(); check(); };
$('kind').onchange = check;
$('save').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'model/gltf-binary' })); a.download = $('kind').value + '.glb'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
$('view').onpointerdown = e => { drag = e.clientX; $('view').setPointerCapture(e.pointerId); };
$('view').onpointermove = e => { if (drag !== null) { yaw += (e.clientX - drag) * 0.01; drag = e.clientX; turn = performance.now(); } };
$('view').onpointerup = $('view').onpointercancel = () => (drag = null);
function frame() {
  requestAnimationFrame(frame); const w = $('view').clientWidth, h = $('view').clientHeight, now = performance.now(), t = now / 1000;
  const s = gl.getSize(new THREE.Vector2()); if (s.x !== w || s.y !== h) { gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  if (drag === null && now - turn > 4000 && !matchMedia('(prefers-reduced-motion: reduce)').matches) yaw += 0.004;
  const obj = $('kind').value === 'objekt', gr = obj && model ? Math.max(1.5, model.info.size.length()) : 0, d = (obj ? gr * 1.9 : model ? 11.5 : 9) * Math.max(1, 1.25 / cam.aspect); cam.far = Math.max(100, d * 4); cam.updateProjectionMatrix(); floor.scale.setScalar(obj ? Math.max(1, gr / 9) : 1); cam.position.set(Math.cos(yaw) * d, d * 0.42, Math.sin(yaw) * d); cam.lookAt(0, gr ? model.info.size.y * 0.4 : 0.7, 0);
  const k = $('kind').value, v = $('drive').checked ? 6 : 0; if (mineG && !obj) animateVehicle(mineG, k, t, v); if (oldG) animateVehicle(oldG, k, t, v);
  if (outG) outG.visible = $('line').checked;
  gl.render(scene, cam);
}
check(); frame();
