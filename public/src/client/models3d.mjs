// Low-Poly-3D-Fahrzeuge, im Code gebaut. Liegt in public/models/ eine passende .glb-Datei (z. B. auto.glb aus Blender), wird sie stattdessen benutzt.
// Koordinaten: Fahrtrichtung = +x, oben = +y, Boden bei y = 0. Länge ca. 4,2 m, Breite ca. 1,9 m (gleich für alle).
import * as THREE from 'three';

const mats = new Map();
function mat(color, opts = {}) {
  const k = color + JSON.stringify(opts);
  // Lack und Glas mit Glanzlicht (Phong): wirkt deutlich hochwertiger, kostet bei den wenigen Fahrzeugen kaum Leistung
  if (!mats.has(k)) mats.set(k, color === GLASS ? new THREE.MeshPhongMaterial({ color, shininess: 120, specular: '#9fb4cc', ...opts }) : ['#1b1b1b', '#111'].includes(color) ? new THREE.MeshLambertMaterial({ color, ...opts }) : new THREE.MeshPhongMaterial({ color, shininess: 45, specular: '#3a3a3a', ...opts }));
  return mats.get(k);
}
const BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 12), SPH = new THREE.SphereGeometry(1, 12, 8);
function part(g, geo, color, [x, y, z], [sx, sy, sz], rot, opts) {
  const m = new THREE.Mesh(geo, typeof color === 'string' ? mat(color, opts) : color);
  m.position.set(x, y, z); m.scale.set(sx, sy, sz); if (rot) m.rotation.set(rot[0] || 0, rot[1] || 0, rot[2] || 0);
  g.add(m); return m;
}
const box = (g, c, p, s, r, o) => part(g, BOX, c, p, s, r, o);
const ball = (g, c, p, s, r, o) => part(g, SPH, c, p, s, r, o);
function wheel(g, x, z, r = 0.38, w = 0.3) {
  const m = part(g, CYL, '#1b1b1b', [x, r, z], [r, w, r], [Math.PI / 2, 0, 0]);
  part(g, CYL, '#9aa3ad', [x, r, z + Math.sign(z) * w * 0.52], [r * 0.5, 0.02, r * 0.5], [Math.PI / 2, 0, 0]);
  return m;
}
const GLASS = '#1d2b3e';
const lighter = (c, f) => '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), f).getHexString();
const darker = (c, f) => '#' + new THREE.Color(c).lerp(new THREE.Color('#000000'), f).getHexString();

function rider(g, x, y, jacket, helmet, lean = 0) {
  box(g, jacket, [x, y + 0.35, 0], [0.45, 0.7, 0.55], [0, 0, -lean]);
  ball(g, helmet, [x + 0.12 + lean * 0.4, y + 0.88, 0], [0.24, 0.24, 0.24]);
  box(g, '#111', [x + 0.3 + lean * 0.4, y + 0.88, 0], [0.06, 0.12, 0.3]);
}

const BUILD = {
  auto(g, c) {
    [[1.3, 0.85], [1.3, -0.85], [-1.3, 0.85], [-1.3, -0.85]].forEach(([x, z]) => wheel(g, x, z));
    box(g, c, [0, 0.65, 0], [4.2, 0.6, 1.8]);
    box(g, c, [-0.25, 1.2, 0], [2.1, 0.55, 1.6]);
    box(g, GLASS, [0.82, 1.2, 0], [0.06, 0.48, 1.5], [0, 0, 0.55]);
    box(g, GLASS, [-1.3, 1.2, 0], [0.06, 0.46, 1.5], [0, 0, -0.5]);
    box(g, GLASS, [-0.25, 1.22, 0.81], [1.8, 0.4, 0.02]); box(g, GLASS, [-0.25, 1.22, -0.81], [1.8, 0.4, 0.02]);
    box(g, '#fff6c4', [2.1, 0.7, 0.6], [0.04, 0.18, 0.35], null, { emissive: '#665a20' }); box(g, '#fff6c4', [2.1, 0.7, -0.6], [0.04, 0.18, 0.35], null, { emissive: '#665a20' });
    box(g, '#e0262a', [-2.1, 0.75, 0.62], [0.04, 0.16, 0.3], null, { emissive: '#600' }); box(g, '#e0262a', [-2.1, 0.75, -0.62], [0.04, 0.16, 0.3], null, { emissive: '#600' });
    box(g, darker(c, 0.3), [0.7, 1.0, 0.98], [0.2, 0.1, 0.12]); box(g, darker(c, 0.3), [0.7, 1.0, -0.98], [0.2, 0.1, 0.12]);
  },
  sport(g, c) {
    wheel(g, 1.35, 0.88, 0.36, 0.3); wheel(g, 1.35, -0.88, 0.36, 0.3); wheel(g, -1.35, 0.9, 0.4, 0.42); wheel(g, -1.35, -0.9, 0.4, 0.42);
    box(g, c, [0, 0.52, 0], [4.4, 0.45, 1.9]);
    box(g, c, [1.6, 0.72, 0], [1.2, 0.12, 1.6], [0, 0, -0.18]);
    box(g, GLASS, [0.0, 0.95, 0], [1.8, 0.4, 1.3], [0, 0, 0]);
    box(g, c, [-1.3, 0.85, 0], [1.2, 0.25, 1.7]);
    box(g, '#ffffff', [0, 0.76, 0.22], [4.42, 0.02, 0.16]); box(g, '#ffffff', [0, 0.76, -0.22], [4.42, 0.02, 0.16]);
    box(g, '#1a1a1a', [-2.15, 1.25, 0], [0.35, 0.06, 2.0]); box(g, '#1a1a1a', [-2.1, 1.05, 0.6], [0.1, 0.4, 0.06]); box(g, '#1a1a1a', [-2.1, 1.05, -0.6], [0.1, 0.4, 0.06]);
    box(g, '#ff2a2a', [-2.21, 0.6, 0.6], [0.03, 0.08, 0.4], null, { emissive: '#700' }); box(g, '#ff2a2a', [-2.21, 0.6, -0.6], [0.03, 0.08, 0.4], null, { emissive: '#700' });
    box(g, '#111', [2.22, 0.35, 0], [0.12, 0.08, 1.7]);
  },
  moto(g, c) {
    wheel(g, 1.4, 0, 0.4, 0.22); wheel(g, -1.4, 0, 0.42, 0.3);
    box(g, c, [0.2, 0.75, 0], [2.6, 0.5, 0.5]);
    box(g, c, [1.3, 1.0, 0], [0.7, 0.45, 0.55], [0, 0, 0.3]);
    box(g, 'rgb(90,130,180)', [1.55, 1.3, 0], [0.08, 0.3, 0.45], [0, 0, 0.5], { transparent: true, opacity: 0.7 });
    box(g, '#888', [-1.0, 0.55, 0.32], [1.1, 0.12, 0.12]);
    rider(g, -0.1, 0.9, darker(c, 0.6), lighter(c, 0.4), 0.6);
  },
  scooter(g, c) {
    wheel(g, 0.95, 0, 0.18, 0.1); wheel(g, -0.9, 0, 0.18, 0.1);
    box(g, '#2b2b2b', [0, 0.25, 0], [2.0, 0.1, 0.4]);
    box(g, '#333', [0.95, 0.85, 0], [0.06, 1.2, 0.06]); box(g, '#111', [0.95, 1.45, 0], [0.06, 0.06, 0.7]);
    box(g, darker(c, 0.4), [-0.25, 1.25, 0], [0.25, 0.45, 0.45]);
    box(g, '#334', [0.05, 0.62, 0.12], [0.16, 0.75, 0.16]); box(g, '#334', [0.05, 0.62, -0.12], [0.16, 0.75, 0.16]);
    rider(g, 0.0, 1.0, c, lighter(c, 0.5), 0.1);
  },
  bike(g, c) {
    for (const x of [1.15, -1.15]) part(g, new THREE.TorusGeometry(0.45, 0.05, 6, 16), '#1b1b1b', [x, 0.45, 0], [1, 1, 1]);
    box(g, darker(c, 0.1), [0, 0.75, 0], [2.0, 0.07, 0.07], [0, 0, 0.05]);
    box(g, darker(c, 0.1), [-0.3, 0.6, 0], [0.07, 0.6, 0.07], [0, 0, 0.3]);
    box(g, '#222', [1.0, 1.05, 0], [0.07, 0.07, 0.6]);
    box(g, '#222', [-0.05, 0.6, 0.15], [0.14, 0.6, 0.14]); box(g, '#222', [-0.05, 0.6, -0.15], [0.14, 0.6, 0.14]);
    rider(g, -0.15, 0.85, c, lighter(c, 0.5), 0.5);
  },
  horse(g, c) {
    const dk = darker(c, 0.45), mane = darker(c, 0.65);
    for (const [x, z] of [[0.9, 0.3], [0.9, -0.3], [-0.9, 0.3], [-0.9, -0.3]]) { box(g, dk, [x, 0.55, z], [0.18, 1.1, 0.18]).userData.leg = Math.sign(x) * Math.sign(z); box(g, '#2a2420', [x, 0.06, z], [0.2, 0.12, 0.2]); }
    ball(g, c, [0, 1.35, 0], [1.25, 0.5, 0.45]);
    box(g, c, [1.25, 1.75, 0], [0.4, 0.9, 0.32], [0, 0, -0.6]);
    box(g, c, [1.7, 2.05, 0], [0.75, 0.3, 0.28], [0, 0, 0.25]);
    box(g, '#f5f0e8', [1.85, 2.13, 0], [0.5, 0.05, 0.08], [0, 0, 0.25]);
    box(g, mane, [1.15, 1.95, 0], [0.55, 0.25, 0.08], [0, 0, -0.6]);
    box(g, mane, [-1.35, 1.2, 0], [0.12, 0.8, 0.14], [0, 0, 0.5]).userData.tail = true;
    box(g, '#f4f4f4', [-0.1, 1.83, 0], [0.9, 0.04, 1.0]); box(g, '#6d4426', [-0.1, 1.9, 0], [0.7, 0.12, 0.6]);
    rider(g, -0.15, 1.95, '#34495e', '#263238', 0.15);
  },
  squirrel(g, c) {
    const lt = lighter(c, 0.35), dk = darker(c, 0.4);
    ball(g, c, [0.1, 0.55, 0], [0.9, 0.5, 0.45]);
    ball(g, c, [1.0, 0.85, 0], [0.38, 0.35, 0.35]);
    for (const z of [0.18, -0.18]) { box(g, dk, [0.95, 1.25, z], [0.08, 0.25, 0.1]); ball(g, '#111', [1.32, 0.95, z * 0.9], [0.06, 0.06, 0.06]); }
    ball(g, '#e8a0a0', [1.38, 0.82, 0], [0.05, 0.05, 0.05]);
    const tail = new THREE.Group(); tail.position.set(-0.7, 0.7, 0); tail.userData.tail = true; g.add(tail);
    ball(tail, c, [-0.45, 0.55, 0], [0.55, 0.9, 0.42], [0, 0, 0.45]); ball(tail, lt, [-0.6, 1.1, 0], [0.42, 0.5, 0.38]);
    ball(g, '#a1764a', [1.45, 0.55, 0], [0.13, 0.15, 0.13]); ball(g, '#6d4c2e', [1.45, 0.67, 0], [0.12, 0.06, 0.12]);
    for (const [x, z] of [[0.6, 0.3], [0.6, -0.3], [-0.4, 0.35], [-0.4, -0.35]]) ball(g, dk, [x, 0.12, z], [0.2, 0.12, 0.12]);
  },
  snail(g, c) {
    box(g, '#cbb58c', [0.1, 0.25, 0], [3.6, 0.45, 0.8]);
    ball(g, '#cbb58c', [1.9, 0.35, 0], [0.3, 0.3, 0.4]);
    for (const z of [0.22, -0.22]) { box(g, '#8a7350', [2.1, 0.75, z], [0.06, 0.7, 0.06], [0, 0, -0.3]); ball(g, '#3a2f20', [2.22, 1.1, z], [0.1, 0.1, 0.1]); }
    const shell = ball(g, c, [-0.25, 1.05, 0], [1.05, 0.95, 0.7]);
    part(g, new THREE.TorusGeometry(0.55, 0.12, 8, 20), darker(c, 0.5), [-0.25, 1.05, 0.62], [1, 1, 1]);
    part(g, new THREE.TorusGeometry(0.55, 0.12, 8, 20), darker(c, 0.5), [-0.25, 1.05, -0.62], [1, 1, 1]);
    shell.userData.shell = true;
  }
};

// ---- Eigene Modelle (public/models/<art>.glb) ----
export const MODEL_KINDS = Object.keys(BUILD);
const own = new Map(), far = new Map(); let loading = null;
const builtIn = (kind, color) => { const g = new THREE.Group(); (BUILD[kind] || BUILD.auto)(g, color); return g; };
export const builtInSize = kind => new THREE.Box3().setFromObject(builtIn(kind, '#e53935')).getSize(new THREE.Vector3());
export const hasOwnModel = kind => own.has(kind);
export const useModel = (kind, model) => { far.delete(kind); if (model) own.set(kind, model); else own.delete(kind); };   // auch für die Prüfseite modell.html
export function loadModels() {               // einmal je Seite; Fehler sind nie schlimm: dann bleibt das eingebaute Fahrzeug
  return loading ||= (async () => {
    const list = await (await fetch('./models.json')).json(), kinds = MODEL_KINDS.filter(k => list[k]);
    if (!kinds.length) return;
    const { parseModel } = await import('./blender.mjs'), fern = await fetch('./models/fern/index.json').then(r => r.ok ? r.json() : {}).catch(() => ({}));
    await Promise.all(kinds.map(async k => {
      try { const r = await fetch('./models/' + k + '.glb'); if (!r.ok) throw new Error('HTTP ' + r.status); own.set(k, await parseModel(await r.arrayBuffer(), builtInSize(k)));
        if (fern[k] === list[k]) { const q = await fetch('./models/fern/' + k + '.glb'); if (q.ok) far.set(k, await parseModel(await q.arrayBuffer(), builtInSize(k))); } }   // einfache Fassung nur, wenn sie zu genau dieser Datei gehört
      catch (e) { console.warn(`Modell ${k}.glb wird nicht benutzt:`, e.message); }
    }));
  })().catch(e => console.warn('Eigene Modelle nicht geladen:', e.message));
}

export function makeVehicle(kind, color) {
  color ||= '#e53935'; const g = own.has(kind) ? own.get(kind).make(color) : builtIn(kind, color);
  if (own.has(kind) && far.has(kind)) { const near = [...g.children], f = far.get(kind).make(color); f.visible = false; g.add(f); let on = false; g.userData.lod = v => { if (v === on) return; on = v; f.visible = v; for (const o of near) o.visible = !v; }; }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// Leuchtende Kontur um ein Fahrzeug (vergrößerte Rückseiten in Signalfarbe)
export function makeOutline(body, material) {
  if (body.userData.blend) { const g = new THREE.Group(); g.add(new THREE.Mesh(body.userData.blend.outline, material)); return g; }
  const out = body.clone(true);
  out.traverse(m => { if (m.isMesh) { m.material = material; m.castShadow = false; m.scale.x += 0.16; m.scale.y += 0.16; m.scale.z += 0.16; } });   // jedes Teil um ~8 cm dicker
  return out;
}

// Fahrgefühl, nur Aussehen: Vorderräder lenken ein, Autos neigen sich nach außen, Zweiräder legen sich in die Kurve
// d = { steer −1…1, lat Querbeschleunigung m/s², acc Längsbeschleunigung m/s² }; Rückgabe: Neigung für die Kontur
export function leanVehicle(g, kind, d) {
  if (!g.userData.blend) return 0;
  const cl = (v, m) => Math.max(-m, Math.min(m, v)), two = kind === 'moto' || kind === 'scooter' || kind === 'bike', b = g.userData.chassis;
  for (const w of g.userData.spin) if (w.front) w.h.rotation.y = -d.steer * (two ? 0.18 : 0.42);
  if (two) { const r = cl(d.lat * 0.03, 0.42); g.rotation.x = r; return r; }
  b.rotation.x = cl(-d.lat * 0.0042, 0.055); b.rotation.z = cl(d.acc * 0.0022, 0.028); return b.rotation.x;
}

// Kleine Bewegungen (Räder eigener Modelle, Beine, Schweif), nur Aussehen
export function animateVehicle(g, kind, t, speed) {
  const blend = g.userData.blend;
  if (blend) { const dt = Math.min(0.1, Math.max(0, t - (g.userData.t ?? t))); g.userData.t = t; for (const w of g.userData.spin) w.h.rotation.z -= speed * dt / w.r; }
  else if (kind !== 'horse' && kind !== 'squirrel' && kind !== 'snail') return;
  const f = Math.min(1, Math.abs(speed) / 8);
  if (!g.userData.mit) { const m = g.userData.mit = []; g.traverse(o => { if (o.userData.leg || o.userData.tail) m.push(o); }); }      // Beine und Schweif nur einmal suchen
  for (const o of g.userData.mit) {
    if (o.userData.leg) o.rotation.z = Math.sin(t * 12) * 0.5 * f * o.userData.leg;
    if (o.userData.tail) o.rotation.x = Math.sin(t * 6) * 0.25 * (0.3 + f);
  }
  if (kind === 'squirrel' && !blend) g.children[0].position.y = 0.55 + Math.abs(Math.sin(t * 10)) * 0.25 * f;
}
