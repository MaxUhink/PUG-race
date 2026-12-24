// 3D-Darstellung mit Three.js. Spiellogik bleibt flach (x, y in Metern); hier: Welt-x -> 3D-x, Welt-y -> 3D-z, oben = 3D-y.
// Gleiche Schnittstelle wie der 2D-Renderer: render(session, hud, view), reset(), screenToWorld(), worldToScreen(), angle().
import { breite, hoehe } from './sicht.mjs';
import * as THREE from 'three';
import { ITEMS } from '../shared/items.mjs';
import { kidsAt, KID, PLACE_ICON } from '../shared/places.mjs';
import { buildStatic, Bucket, ribbon, flatMat } from './welt3d.mjs';
import { ground, painted, skyDome, applyEnvironment, HORIZON, wind } from './stoffe.mjs';
import { PHYS } from '../shared/config.mjs';
import { plantTrees } from './gruen.mjs';
import { makeVehicle, makeOutline, animateVehicle, leanVehicle, loadModels, hasOwnModel } from './models3d.mjs';
import { hopOf } from './session.mjs';
import { soccerStations, STATION_R } from '../shared/arena.mjs';
import { zoom } from './zoom.mjs';
import { pointInPoly } from '../shared/geometry.mjs';
import { mergeGeometries } from '../../vendor/addons/utils/BufferGeometryUtils.js';

export function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

let GL = null;
function getGL(canvas) {
  if (!GL) {
    GL = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    GL.outputColorSpace = THREE.SRGBColorSpace; GL.shadowMap.type = THREE.PCFShadowMap; GL.toneMapping = THREE.NeutralToneMapping; GL.toneMappingExposure = 1.12;
  }
  return GL;
}

// ---- Grafikstufen: automatisch (je Gerät gemerkt) oder in der Lobby fest gewählt ----
// viele = höchstens so viele fremde Fahrzeuge gleichzeitig in voller Ausführung (Start mit 30 Kindern)
// nah = bis zu dieser Entfernung volle Bäume, lod = ab hier einfache Fahrzeuge
const LV = [
  { dpr: 1.75, far: 430, shadows: true, map: 2048, nah: 85, lod: 32, viele: 9, garten: true },
  { dpr: 1.35, far: 330, shadows: true, map: 1024, nah: 45, lod: 20, viele: 6, garten: true },
  { dpr: 1.0, far: 230, shadows: false, map: 0, nah: 0, lod: 12, viele: 3, garten: true },
  { dpr: 0.75, far: 150, shadows: false, map: 0, nah: 0, lod: 0, viele: 0, garten: false }];
const Q = { lvl: 0, ema: 16, bad: 0, t: 0, fix: false, lahm: 0, zu: 0, probe: false, getestet: false, ruhe: 0, takt: 16.7, fein: false };      // takt = Bildschirmtakt ohne Spiel (Stromsparmodus: 33 ms)      // fein: starke Geräte zeichnen auf „Hoch“ noch schärfer
const heute = () => new Date().toDateString();
const gebremst = () => { try { const [d, l] = (localStorage.getItem('ur-q4s') || '').split('|'); return d === heute() ? Math.min(3, +l || 0) : 0; } catch { return 0; } };      // Stufe, auf die heute im Rennen zurückgeschaltet wurde
export function setQuality(v) {       // 'auto' oder 0…3
  if (v === 'auto' && Q.getestet && !Q.fix) { Q.bad = Q.lahm = Q.zu = 0; Q.ema = 16; return; }      // schon gemessen (z. B. zurück aus 2D): Ergebnis behalten
  Q.fix = v !== 'auto' && v !== null && v !== undefined; Q.bad = 0; Q.ema = 16; Q.lahm = Q.zu = 0; Q.fein = false; Q.getestet = false;
  try { Q.lvl = Q.fix ? Math.min(3, Math.max(0, +v || 0)) : Math.min(3, Math.max(0, +localStorage.getItem('ur-q4') || 0)); } catch { Q.lvl = Q.fix ? +v || 0 : 0; }
}
export const getQuality = () => Q.lvl;
export const istFein = () => Q.fein && Q.lvl === 0;
export const tooSlow = () => Q.zu > 4000;      // auch auf der kleinsten Stufe unter ca. 11 Bilder/s: besser auf 2D wechseln
try { setQuality(localStorage.getItem('ur-gfx') ?? 'auto'); } catch { setQuality('auto'); }
function adapt() {
  const now = performance.now(); let dt = now - (Q.t || now); Q.t = now;
  if (Q.fix || Q.probe || dt <= 0 || document.hidden) return;
  if (now < Q.ruhe) { Q.bad = 0; Q.ema = 16; return; }      // kurz nach dem Start wird noch geladen: das ist kein Zeichen für ein schwaches Gerät
  if (dt > 250) { if (++Q.lahm < 4 || dt > 6000) return; } else Q.lahm = 0;      // einzelne Pausen (Tabwechsel, Laden) zählen nicht, dauerhaft langsame Geräte schon

  Q.ema += (dt - Q.ema) * 0.08;
  Q.bad = Q.ema > Math.max(Q.fein ? 19.5 : Q.lvl === 2 ? 36 : 25, Q.takt * 1.4) ? Q.bad + dt : Math.max(0, Q.bad - dt * 0.5);
  if (Q.bad > 1500 && Q.fein) { Q.fein = false; Q.bad = 0; Q.ema = 16; try { localStorage.setItem('ur-fein0', heute()); } catch {} }      // zuerst nur die Extra-Schärfe zurücknehmen
  else if (Q.bad > 1500 && Q.lvl < 3) { Q.lvl++; Q.bad = 0; Q.ema = 16; try { localStorage.setItem('ur-q4', Q.lvl); localStorage.setItem('ur-q4s', heute() + '|' + Q.lvl); } catch {} }
  Q.zu = Q.lvl === 3 && Q.ema > 90 ? Q.zu + dt : 0;
}

function textSprite(text, { size = 48, color = '#fff', bg = 'rgba(0,0,0,.55)', h = 1.4, pad = 14 } = {}) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), font = `bold ${size}px system-ui, "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", Arial`;
  g.font = font; const w = Math.ceil(g.measureText(text).width) + pad * 2; cv.width = w; cv.height = size + pad * 1.4;
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, cv.width, cv.height, cv.height / 2.5); g.fill(); }
  g.lineWidth = size / 8; g.strokeStyle = 'rgba(0,0,0,.8)'; g.strokeText(text, w / 2, cv.height / 2 + 2); g.fillStyle = color; g.fillText(text, w / 2, cv.height / 2 + 2);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  sp.scale.set(h * cv.width / cv.height, h, 1); sp.renderOrder = 5; sp.userData.w = h * cv.width / cv.height / h * 1.1;
  return sp;
}

// Symbole, die oft vorkommen (💫 je Fahrzeug, ⚠️, ▼): alle teilen sich ein Bild
const ZEICHEN = new Map();
function zeichen(text, opt) { const k = text + JSON.stringify(opt); if (!ZEICHEN.has(k)) ZEICHEN.set(k, textSprite(text, opt)); const v = ZEICHEN.get(k), s = new THREE.Sprite(v.material); s.scale.copy(v.scale); s.renderOrder = v.renderOrder; s.userData.w = v.userData.w; return s; }
// Kamera-Stufen (Faktoren für Abstand, Höhe, Blick nach vorn): −2 Vogelperspektive … +1 nah; +2 = Ich-Perspektive (eigener Zweig)
const ZOOM3D = { '-2': { d: 2.5, h: 6.5, l: 2.6 }, '-1': { d: 1.6, h: 2.6, l: 1.6 }, 0: { d: 1, h: 1, l: 1 }, 1: { d: 0.66, h: 0.78, l: 0.8 } };
// ---- Stadion / Übungsplatz (statisch, je Art einmal) ----
const ARENA_ST = new Map();
function bannerTex() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const g = cv.getContext('2d');
  const C = ['#e94e1b', '#2a9fd6', '#f4b400', '#8bb83a', '#b4318e', '#0097a7'];
  for (let i = 0; i < 2; i++) { g.fillStyle = C[i * 3 % 6]; g.fillRect(i * 256, 0, 256, 64); g.fillStyle = '#fff'; g.font = 'bold 34px system-ui, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(i ? 'PETER-USTINOV' : 'PUG MONHEIM', i * 256 + 128, 34); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildArenaStatic(world) {
  const A = world.arena; if (ARENA_ST.has(A.kind)) return ARENA_ST.get(A.kind);
  const grp = new THREE.Group(), hl = A.L / 2, hw = A.W / 2, PX = 8;
  // Umgebung: Rasen
  const grd = new THREE.Mesh(new THREE.PlaneGeometry(A.L + 1400, A.W + 1400), ground('gras', { normal: false, avg: 0.22, macro: 0.5, color: '#b7bf9c' })); { const uv = grd.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (A.L + 1400) / 7, uv.getY(i) * (A.W + 1400) / 7); } grd.rotation.x = -Math.PI / 2; grd.position.y = -0.02; grd.receiveShadow = true; grp.add(grd);
  // Spielfläche als gemalte Textur (Streifen, Linien, Logo)
  const fw = A.L + (A.goalD || 0) * 2 + 8, fh = A.W + 8, cv = document.createElement('canvas'); cv.width = Math.min(2048, fw * PX); cv.height = Math.round(cv.width * fh / fw); const g = cv.getContext('2d'), k = cv.width / fw;
  g.setTransform(k, 0, 0, k, cv.width / 2, cv.height / 2);
  if (A.kind === 'soccer') {
    g.fillStyle = '#5aa04a'; g.fillRect(-fw / 2, -fh / 2, fw, fh);
    for (let i = 0; i < A.L / 10; i++) { g.fillStyle = i % 2 ? '#5aa04a' : '#66b055'; g.fillRect(-hl + i * 10, -hw, 10, A.W); }
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 0.45; const s = A.W / 68;
    g.strokeRect(-hl, -hw, A.L, A.W); g.beginPath(); g.moveTo(0, -hw); g.lineTo(0, hw); g.stroke();
    g.beginPath(); g.arc(0, 0, 9.15 * s, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 0.6, 0, 7); g.fill();
    for (const sg of [-1, 1]) { g.strokeRect(sg < 0 ? -hl : hl - 16.5 * s, -20 * s, 16.5 * s, 40 * s); g.strokeRect(sg < 0 ? -hl : hl - 5.5 * s, -9.2 * s, 5.5 * s, 18.4 * s); g.beginPath(); g.arc(sg * (hl - 11 * s), 0, 0.6, 0, 7); g.fill(); }
    for (const sg of [-1, 1]) { g.fillStyle = sg < 0 ? 'rgba(229,57,53,.45)' : 'rgba(30,136,229,.45)'; g.fillRect(sg < 0 ? -hl - A.goalD : hl, -A.goalW / 2, A.goalD, A.goalW); }
    for (const st of soccerStations(A)) {                      // Aufladestationen: Ecken und Mitte der Längsseiten
      const col = { boost: '#ffc400', rocket: '#e53935', shield: '#1e88e5' }[st.k];
      g.globalAlpha = .4; g.fillStyle = col; g.beginPath(); g.arc(st.x, st.y, STATION_R, 0, 7); g.fill(); g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = .6; g.setLineDash([2, 1.2]); g.stroke(); g.setLineDash([]);
      g.font = '9px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText({ boost: '⚡', rocket: '🚀', shield: '🛡️' }[st.k], st.x, st.y + 0.5);
    }
  } else {
    g.fillStyle = '#6d7178'; g.fillRect(-fw / 2, -fh / 2, fw, fh);
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 0.3; g.setLineDash([2, 2]); for (let x = -hl + 15; x < hl; x += 15) { g.beginPath(); g.moveTo(x, -hw); g.lineTo(x, hw); g.stroke(); } g.setLineDash([]);
    g.font = 'bold 9px system-ui, Arial'; g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.25)'; g.fillText('ÜBUNGSPLATZ', 0, 40);
  }
  const ftex = new THREE.CanvasTexture(cv); ftex.colorSpace = THREE.SRGBColorSpace; ftex.anisotropy = 8;
  const field = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), painted(ftex, fw, fh, A.kind === 'soccer' ? 'gras' : 'asphalt', A.kind === 'soccer' ? 0.22 : 0.10, A.kind === 'soccer' ? '#c2cbaf' : '#ffffff')); field.rotation.x = -Math.PI / 2; field.position.y = 0.02; field.receiveShadow = true; grp.add(field);
  const img = new Image(); img.src = 'assets/pug-ring.webp';
  const lm = new THREE.MeshBasicMaterial({ transparent: true, opacity: A.kind === 'soccer' ? 0.55 : 0.35, depthWrite: false }); const ls = A.kind === 'soccer' ? 16 * A.W / 68 : 20;
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(ls, ls), lm); logo.rotation.x = -Math.PI / 2; logo.position.y = 0.05; logo.visible = false; grp.add(logo);
  img.onload = () => { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; lm.map = t; lm.needsUpdate = true; logo.visible = true; };
  // Banden mit Werbeband
  const bt = bannerTex(), wallMat = new THREE.MeshLambertMaterial({ color: '#3b4048' });
  for (const o of world.obstacles) {
    const xs = o.pts.map(p => p[0]), ys = o.pts.map(p => p[1]); let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (o.kind === 'wall') {        // nur die 0,5 m starke Bande zum Platz hin zeichnen; dahinter Rasen (sonst schwarze Fläche, wenn die Kamera darüber steht)
      if (x1 - x0 > y1 - y0) { if (y0 >= 0) y1 = Math.min(y1, y0 + 0.5); else y0 = Math.max(y0, y1 - 0.5); } else if (x0 >= 0) x1 = Math.min(x1, x0 + 0.5); else x0 = Math.max(x0, x1 - 0.5);
      const len = Math.max(x1 - x0, y1 - y0), tb = bt.clone(); tb.repeat.set(len / 16, 1); tb.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1.2, y1 - y0), [wallMat, wallMat, wallMat, wallMat, new THREE.MeshLambertMaterial({ map: tb }), new THREE.MeshLambertMaterial({ map: tb })]);
      if (y1 - y0 > x1 - x0) { const tb2 = bt.clone(); tb2.repeat.set(len / 16, 1); tb2.needsUpdate = true; m.material = [new THREE.MeshLambertMaterial({ map: tb2 }), new THREE.MeshLambertMaterial({ map: tb2 }), wallMat, wallMat, wallMat, wallMat]; }
      m.position.set((x0 + x1) / 2, 0.6, (y0 + y1) / 2); grp.add(m);
    } else if (o.kind === 'cone') {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.6, 12), new THREE.MeshLambertMaterial({ color: '#ff7a1a' })); c.position.set((x0 + x1) / 2, 0.8, (y0 + y1) / 2); grp.add(c);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.25, 12), new THREE.MeshLambertMaterial({ color: '#fff' })); st.position.set(c.position.x, 0.95, c.position.z); grp.add(st);
    }
  }
  if (A.kind === 'soccer') {
    // Tore: Pfosten, Latte, Netz
    const post = new THREE.MeshLambertMaterial({ color: '#ffffff' }), GH = 4.5, g2 = A.goalW / 2;
    const netTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.strokeStyle = 'rgba(255,255,255,.9)'; q.lineWidth = 3; for (let i = 0; i <= 64; i += 16) { q.beginPath(); q.moveTo(i, 0); q.lineTo(i, 64); q.moveTo(0, i); q.lineTo(64, i); q.stroke(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
    for (const sg of [-1, 1]) {
      const x = sg * hl, bx = x + sg * A.goalD, gg = new THREE.Group();
      for (const z of [-g2, g2]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, GH, 10), post); p.position.set(x, GH / 2, z); gg.add(p); }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, A.goalW), post); bar.position.set(x, GH, 0); gg.add(bar);
      const nm = (w, h) => { const t = netTex.clone(); t.repeat.set(w / 1.2, h / 1.2); t.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false }); };
      const back = new THREE.Mesh(new THREE.PlaneGeometry(A.goalW, GH), nm(A.goalW, GH)); back.position.set(bx, GH / 2, 0); back.rotation.y = Math.PI / 2; gg.add(back);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(A.goalD, A.goalW), nm(A.goalD, A.goalW)); top.position.set((x + bx) / 2, GH, 0); top.rotation.x = -Math.PI / 2; gg.add(top);
      for (const z of [-g2, g2]) { const sd = new THREE.Mesh(new THREE.PlaneGeometry(A.goalD, GH), nm(A.goalD, GH)); sd.position.set((x + bx) / 2, GH / 2, z); gg.add(sd); }
      grp.add(gg);
    }
    // Tribünen an den Längsseiten mit bunten Zuschauer-Punkten
    const crowd = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const q = c.getContext('2d'); q.fillStyle = '#5b6470'; q.fillRect(0, 0, 512, 64); const C = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#fff', '#8e24aa', '#fb8c00']; for (let i = 0; i < 700; i++) { q.fillStyle = C[i % C.length]; q.fillRect(Math.random() * 512, Math.random() * 64, 4, 5); } const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; })();
    for (const sg of [-1, 1]) for (let row = 0; row < 6; row++) {
      const t = crowd.clone(); t.repeat.set(A.L / 30, 1); t.offset.x = row * 0.37; t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.BoxGeometry(A.L + 20, 1.1, 3.2), [new THREE.MeshLambertMaterial({ color: '#4a525d' }), new THREE.MeshLambertMaterial({ color: '#4a525d' }), new THREE.MeshLambertMaterial({ color: '#6b7480' }), new THREE.MeshLambertMaterial({ color: '#4a525d' }), new THREE.MeshLambertMaterial({ map: t }), new THREE.MeshLambertMaterial({ map: t })]);
      m.position.set(0, 0.55 + row * 1.1, sg * (hw + 6 + row * 3.2)); grp.add(m);
    }
    // Flutlichtmasten
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 28, 8), new THREE.MeshLambertMaterial({ color: '#9aa3ad' })); mast.position.set(sx * (hl + 14), 14, sz * (hw + 14)); grp.add(mast);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 1), new THREE.MeshLambertMaterial({ color: '#eeeeee', emissive: '#777766' })); lamp.position.set(sx * (hl + 14), 28, sz * (hw + 14)); lamp.lookAt(0, 0, 0); grp.add(lamp);
    }
  }
  // Bäume und Büsche rundherum, damit der Platz nicht im Leeren liegt
  const treeGrp = new THREE.Group(); grp.add(treeGrp); const list = [], in0 = A.kind === 'soccer' ? 40 : 9, zf = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0, n = 0; i < 900 && list.length < 230; i++) {
    const x = (zf(++n) - 0.5) * (A.L + 2 * in0 + 130), y = (zf(++n) - 0.5) * (A.W + 2 * in0 + 130), d = Math.max(Math.abs(x) - hl, Math.abs(y) - hw), s = zf(++n), bush = s < 0.35;
    if (d < in0 + (bush ? 0 : 3) || list.some(t => Math.hypot(t.x - x, t.y - y) < (bush ? 3.5 : 6))) continue;
    list.push({ x, y, r: bush ? 1.2 + s * 2 : 2.4 + s * 1.6, bush, s: zf(++n) });
  }
  const st = { grp, treeGrp, tiles: plantTrees(list, treeGrp), center: [0, 0], size: A.L };
  ARENA_ST.set(A.kind, st);
  return st;
}

// Fans auf den Tribünen im Stadion (6 Stufen je Längsseite, ca. 70 % besetzt): hinter der roten Hälfte eher rot, hinter der blauen eher blau
function stadiumFans(A) {
  const out = [], hw = A.W / 2, hl = A.L / 2; let k = 0; const rnd = () => { k = (k * 1103515245 + 12345) % 2147483648; return k / 2147483648; };
  const MIX = ['#fdd835', '#43a047', '#ffffff', '#8e24aa', '#fb8c00'];
  for (const sg of [-1, 1]) for (let row = 0; row < 6; row++) for (let x = -hl - 8; x <= hl + 8; x += 1.7) {
    if (rnd() > 0.7) continue;
    const r = rnd(), team = x < 0 ? '#e53935' : '#1e88e5', c = r < 0.6 ? team : r < 0.75 ? (x < 0 ? '#1e88e5' : '#e53935') : MIX[Math.floor(rnd() * MIX.length)];
    out.push({ x: x + (rnd() - 0.5) * 0.5, y: sg * (hw + 6 + row * 3.2) + (rnd() - 0.5) * 0.8, h: 1.1 + row * 1.1, face: sg < 0 ? Math.PI / 2 : -Math.PI / 2, c });
  }
  return out;
}
// ---- Figuren (Zuschauer, Schulkinder, ältere Menschen) aus weichen Grundkörpern ----
function personGeo(hair, senior, low = false) {
  const V = [], put = (g, x, y, z, c, sx = 1, sy = 1, sz = 1, rx = 0) => { g = g.toNonIndexed(); g.scale(sx, sy, sz); if (rx) g.rotateX(rx); g.translate(x, y, z); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const cap = (r, l) => low ? new THREE.CylinderGeometry(r, r, l + r * 1.4, 5, 1) : new THREE.CapsuleGeometry(r, l, 3, 8), sph = r => low ? new THREE.IcosahedronGeometry(r, 0) : new THREE.SphereGeometry(r, 12, 9);
  const body = mergeGeometries([put(cap(0.2, 0.26), 0, 0.31, 0, '#fff', 0.85, 1, 1.05), put(cap(0.065, 0.24), 0, 0.33, 0.27, '#fff', 1, 1, 1, -0.22), put(cap(0.065, 0.24), 0, 0.33, -0.27, '#fff', 1, 1, 1, 0.22)]);
  const h = 0.06; if (low) return { body, rest: mergeGeometries([put(new THREE.SphereGeometry(0.18, 7, 5), 0, h, 0, '#edbd95'), put(new THREE.SphereGeometry(0.19, 7, 3, 0, 6.3, 0, 1.5), -0.03, h + 0.03, 0, hair), ...[1, -1].map(s => put(cap(0.08, 0.36), 0, -0.79, 0.095 * s, '#33496b'))]) };
  V.push(put(sph(0.17), 0, h, 0, '#edbd95', 1, 1.12, 0.95), put(sph(0.18), -0.025, h + 0.05, 0, hair, 1, 1.0, 1.02), put(cap(0.06, 0.08), 0, h - 0.2, 0, '#e2b088'));
  V[1] = put(new THREE.SphereGeometry(0.185, 12, 6, 0, 6.3, 0, senior ? 1.25 : 1.6), -0.03, h + 0.03, 0, hair, 1, 1.15, 1);
  for (const s of [1, -1]) V.push(put(cap(0.08, 0.36), 0, -0.79, 0.095 * s, senior ? '#5a5f68' : '#33496b'), put(sph(0.09), 0.045, -1.05, 0.095 * s, senior ? '#4a3528' : '#eceae4', 1.4, 0.6, 0.85), put(sph(0.022), 0.155, h + 0.02, 0.06 * s, '#22252a'), put(sph(0.055), 0.03, -0.52, 0.335 * s, '#e2b088'));
  if (!senior) V.push(put(new THREE.BoxGeometry(0.16, 0.36, 0.3), -0.22, -0.28, 0, '#e08a2e'));
  return { body, rest: mergeGeometries(V) };
}
const PERSON = personGeo('#5a3a22', false), FAN = personGeo('#4a3222', false, true), SENIOR = personGeo('#e9e9ec', true);
PERSON.arms = mergeGeometries([1, -1].map(s => { const g = new THREE.CapsuleGeometry(0.055, 0.36, 3, 6); g.rotateX(0.35 * s); g.translate(0, 0, 0.27 * s); return g; }));
FAN.arms = mergeGeometries([1, -1].map(s => { const g = new THREE.CylinderGeometry(0.055, 0.055, 0.45, 4); g.rotateX(0.35 * s); g.translate(0, 0, 0.27 * s); return g; }));
// ---- Renderer für eine Strecke ----
export function createRenderer3D(canvas, world, course) {
  const gl = getGL(canvas), st = world.arena ? buildArenaStatic(world) : buildStatic(world);
  const scene = new THREE.Scene();
  const dome = skyDome(); scene.add(dome); scene.background = new THREE.Color(HORIZON); applyEnvironment(gl, scene, 0.6);
  scene.fog = new THREE.Fog(HORIZON, 140, 400);
  const hemi = new THREE.HemisphereLight('#dcecff', '#8f8a70', 0.95); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffedd0', 3.1); sun.position.set(60, 85, 50); scene.add(sun, sun.target);
  Object.assign(sun.shadow.camera, { left: -58, right: 58, top: 58, bottom: -58, near: 1, far: 260 }); sun.shadow.bias = -0.0009; sun.shadow.normalBias = 0.12; sun.shadow.radius = 2;
  const SUN = new THREE.Vector3(0.52, 0.74, 0.43).normalize();
  const camera = new THREE.PerspectiveCamera(70, 1, 0.5, 300);
  // Zuschauer auf dem Schulgelände: 3 Instanz-Meshes (Körper, Kopf, hochgerissene Arme) = nur 3 Zeichenaufrufe
  const fans = course.spectators || (world.arena?.kind === 'soccer' ? stadiumFans(world.arena) : []), fanObj = fans.length ? (() => {
    const n = fans.length, body = new THREE.InstancedMesh(world.arena ? FAN.body : PERSON.body, new THREE.MeshLambertMaterial({ color: '#ffffff' }), n);
    const head = new THREE.InstancedMesh(world.arena ? FAN.rest : PERSON.rest, new THREE.MeshLambertMaterial({ vertexColors: true }), n);
    const arms = new THREE.InstancedMesh(world.arena ? FAN.arms : PERSON.arms, new THREE.MeshLambertMaterial({ color: '#e8b890' }), n);
    const FC = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa', '#fb8c00', '#00acc1', '#f06292'].map(c => new THREE.Color(c));
    fans.forEach((f, i) => body.setColorAt(i, f.c ? new THREE.Color(f.c) : FC[i % FC.length])); body.instanceColor.needsUpdate = true;
    for (const m of [body, head, arms]) { m.frustumCulled = false; m.castShadow = !world.arena; scene.add(m); }
    return { body, head, arms, m4: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), p: new THREE.Vector3(), sc: new THREE.Vector3(1, 1, 1) };
  })() : null;
  let fanTakt = 0;
  function updateFans(t, cheer) {
    if (!fanObj || (fans.length > 100 && (fanTakt ^= 1))) return;                       // volle Tribüne (rund 700 Fans): nur jedes zweite Bild bewegen
    const { body, head, arms, m4, q, e, p, sc } = fanObj;
    if (!world.arena && camera.position.distanceTo(p.set(fans[0].x, 0, fans[0].y)) > 260) return;      // weit weg: nicht animieren
    fans.forEach((f, i) => {
      const j = cheer ? Math.abs(Math.sin(t * (5 + (i % 3)) + i)) * 0.35 : 0, wave = cheer ? Math.sin(t * 8 + i) * 0.4 : 0;
      q.setFromEuler(e.set(0, -f.face, 0));
      const h0 = f.h || 0;
      body.setMatrixAt(i, m4.compose(p.set(f.x, h0 + 0.45 + j, f.y), q, sc));
      head.setMatrixAt(i, m4.compose(p.set(f.x, h0 + 1.12 + j, f.y), q, sc));
      q.setFromEuler(e.set(wave, -f.face, 0)); arms.setMatrixAt(i, m4.compose(p.set(f.x, h0 + (cheer ? 1.25 + j : 0.6), f.y), q, sc));
    });
    body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = arms.instanceMatrix.needsUpdate = true;
  }
  const chicLamps = [], lampMat = new THREE.MeshBasicMaterial({ color: '#ffb300' });
  const pugObjs = [];   // PUG-Logos auf der Strecke (Materialien für Durchfahrbar-Anzeige)

  const floatNames = [];                                  // schwebende Straßennamen (werden unten mit der Strecke gefüllt)
  // Strecke: Fahrlinie mit Pfeilen, Start/Ziel, Zebrastreifen
  const route = new Bucket(), chev = new Bucket(), zebra = new Bucket();
  const rpts = course.route.segs.map(s => [s.ax, s.ay]); if (rpts.length) { rpts.push(rpts[0]); ribbon(route, rpts, 0.2, 0.115, false); }
  let tafelLinie = null;                                  // breite Streckenlinie nur für die Tafel-Übersicht
  if (rpts.length && !world.arena) { const b = new Bucket(); ribbon(b, rpts, 1.7, 0.5, false); tafelLinie = b.mesh(new THREE.MeshBasicMaterial({ color: '#ffc400', transparent: true, opacity: 0.85, side: THREE.DoubleSide, toneMapped: false })); tafelLinie.visible = false; scene.add(tafelLinie); }
  for (let s = 6; s < course.route.length; s += 9) {
    const p = course.route.pointAt(s), nx = -p.ty, nz = p.tx;
    const tip = [p.x + p.tx * 0.4, 0.14, p.y + p.ty * 0.4], l = [p.x - p.tx * 0.3 + nx * 0.4, 0.14, p.y - p.ty * 0.3 + nz * 0.4], r = [p.x - p.tx * 0.3 - nx * 0.4, 0.14, p.y - p.ty * 0.3 - nz * 0.4];
    chev.triUp(tip, l, r);
  }
  for (const sp of course.places?.spots || []) if (sp.zebra) {
    for (let i = -3; i <= 3; i++) { const a = i * 1.3, nx = -sp.ty, nz = sp.tx, x0 = sp.x + sp.tx * (a - 0.45), z0 = sp.y + sp.ty * (a - 0.45), x1 = sp.x + sp.tx * (a + 0.45), z1 = sp.y + sp.ty * (a + 0.45); zebra.quadFlat(x0 + nx * sp.hw, z0 + nz * sp.hw, x1 + nx * sp.hw, z1 + nz * sp.hw, x1 - nx * sp.hw, z1 - nz * sp.hw, x0 - nx * sp.hw, z0 - nz * sp.hw, 0.12); }
  }
  const trk = new THREE.Group(); scene.add(trk);
  trk.add(route.mesh(new THREE.MeshBasicMaterial({ color: '#ffcf3f', transparent: true, opacity: 0.55, depthWrite: false }), true), chev.mesh(new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.85, depthWrite: false }), true), zebra.mesh(flatMat('#ffffff', 5), true));

  // Kurven: große, aufrechte Pfeile über der Fahrbahn kurz vor jeder Kurve (zeigen in die neue Richtung)
  const curveArrows = [];
  {
    const L = course.route.length, turns = course.curves || [];
    const tex = right => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');
      if (!right) { g.translate(128, 0); g.scale(-1, 1); }
      g.lineJoin = 'round'; g.lineCap = 'round';
      const path = () => { g.beginPath(); g.moveTo(40, 116); g.lineTo(40, 62); g.quadraticCurveTo(40, 40, 62, 40); g.lineTo(84, 40); };
      g.strokeStyle = '#1b1b1b'; g.lineWidth = 30; path(); g.stroke(); g.strokeStyle = '#ffd54f'; g.lineWidth = 20; path(); g.stroke();
      g.fillStyle = '#ffd54f'; g.strokeStyle = '#1b1b1b'; g.lineWidth = 5; g.beginPath(); g.moveTo(80, 14); g.lineTo(120, 40); g.lineTo(80, 66); g.closePath(); g.fill(); g.stroke();
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const signTex = right => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d');      // Vorwarnschild: weiß mit rotem Rand, schwarzer Bogenpfeil
      g.fillStyle = '#fff'; g.strokeStyle = '#d32f2f'; g.lineWidth = 12; g.beginPath(); g.roundRect(6, 6, 116, 116, 14); g.fill(); g.stroke();
      if (!right) { g.translate(128, 0); g.scale(-1, 1); }
      g.strokeStyle = '#111'; g.lineWidth = 14; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(46, 104); g.lineTo(46, 66); g.quadraticCurveTo(46, 44, 68, 44); g.lineTo(78, 44); g.stroke();
      g.fillStyle = '#111'; g.beginPath(); g.moveTo(76, 24); g.lineTo(104, 44); g.lineTo(76, 64); g.closePath(); g.fill();
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    const chevTex = right => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');    // Richtungstafel: rot-weiße Winkel
      g.fillStyle = '#d32f2f'; g.fillRect(0, 0, 256, 64); if (!right) { g.translate(256, 0); g.scale(-1, 1); }
      g.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { const x = 40 + i * 70; g.beginPath(); g.moveTo(x, 6); g.lineTo(x + 34, 32); g.lineTo(x, 58); g.lineTo(x + 16, 58); g.lineTo(x + 50, 32); g.lineTo(x + 16, 6); g.closePath(); g.fill(); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    const TX = { r: tex(true), l: tex(false) }, SG = { r: signTex(true), l: signTex(false) }, CV = { r: chevTex(true), l: chevTex(false) }, geo = new THREE.PlaneGeometry(3.4, 3.4);
    const poleGeo = new THREE.CylinderGeometry(0.09, 0.09, 1, 6), poleMat = new THREE.MeshLambertMaterial({ color: '#9aa3ad' }), backMat = new THREE.MeshLambertMaterial({ color: '#8a9097' });
    const board = (w, h, map) => { const g2 = new THREE.Group(); const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map })); f.position.z = 0.03; const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), backMat); b.rotation.y = Math.PI; g2.add(f, b); return g2; };
    const pole = (g2, x, h) => { const m = new THREE.Mesh(poleGeo, poleMat); m.scale.y = h; m.position.set(x, h / 2, 0); g2.add(m); };
    for (const c of turns) {
      const k = c.right ? 'r' : 'l';
      // schwebender Pfeil kurz vor der Kurve
      const p = course.route.pointAt(((c.s - 14) % L + L) % L);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: TX[k], transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      m.position.set(p.x, 5.2, p.y); m.rotation.y = Math.atan2(-p.tx, -p.ty); m.renderOrder = 4; scene.add(m);
      curveArrows.push({ m, x: p.x, y: p.y });
      // Vorwarnschild 45 m vorher am rechten Fahrbahnrand (hoch, früh sichtbar)
      const a = c.adv, rx = -a.ty, ry = a.tx, sg = new THREE.Group();
      const sb = board(2.0, 2.0, SG[k]); sb.position.y = 3.3; sg.add(sb); pole(sg, 0, 2.4);
      sg.position.set(a.x + rx * (a.hw + 2.2), 0, a.y + ry * (a.hw + 2.2)); sg.rotation.y = Math.atan2(-a.tx, -a.ty); scene.add(sg);
      // Richtungstafel am Scheitel, außen
      const ap = c.apex, out = c.right ? -1 : 1, q = course.route.pointAt(((c.s - 10) % L + L) % L), cg = new THREE.Group();
      const cb = board(4.0, 1.0, CV[k]); cb.position.y = 1.7; cg.add(cb); pole(cg, -1.6, 1.3); pole(cg, 1.6, 1.3);
      cg.position.set(ap.x - ap.ty * out * (ap.hw + 2.5), 0, ap.y + ap.tx * out * (ap.hw + 2.5)); cg.rotation.y = Math.atan2(-q.tx, -q.ty); scene.add(cg);
    }
    // Straßennamen: dezent auf die Fahrbahn gemalt (wichtige Straßen und alle Straßen der Strecke) und ein Namensschild nach dem Einbiegen
    const routeNames = new Set(course.info?.streetsDriven || []), nameTex = new Map(), nameMat = new Map();
    const textTex = (text, sign) => {
      const k = (sign ? 's|' : 'r|') + text; if (nameTex.has(k)) return nameTex.get(k);
      const cv = document.createElement('canvas'), g = cv.getContext('2d'), font = 'bold 56px system-ui, Arial'; g.font = font;
      const w = Math.ceil(g.measureText(text).width) + (sign ? 44 : 16), h = sign ? 84 : 72; cv.width = w; cv.height = h;
      g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (sign) { g.fillStyle = '#1c4f9c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#fff'; g.fillText(text, w / 2, h / 2 + 3); }
      else { g.fillStyle = '#fff'; g.fillText(text, w / 2, h / 2 + 3); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const r = { t, ar: w / h }; nameTex.set(k, r); return r;
    };
    for (const l of world.labels || []) {
      if (!l.imp && !routeNames.has(l.text)) continue;
      const { t, ar } = textTex(l.text, false), h = l.size * 0.95;
      if (!nameMat.has(l.text)) nameMat.set(l.text, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.45, depthWrite: false }));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(h * ar, h), nameMat.get(l.text));
      m.rotation.set(-Math.PI / 2, -l.ang, 0, 'YXZ'); m.position.set(l.x, 0.125, l.y); m.renderOrder = 1; scene.add(m);
    }
    {
      const segs = course.route.segs; let prev = null;
      for (let i = 0; i < segs.length; i++) {
        const nm = segs[i].name; if (!nm || nm === prev) continue;
        let run = 0; for (let j = i; j < segs.length && (segs[j].name === nm || !segs[j].name); j++) run += segs[j].len;
        prev = nm; if (run < 40) continue;                                // nur bei längeren Abschnitten, nicht an jeder Kreuzung
        const p = course.route.pointAt(segs[i].s0 + Math.min(12, segs[i].len * 0.6)), rx = -p.ty, ry = p.tx, { t, ar } = textTex(nm, true), gs = new THREE.Group();
        const b = board(0.6 * ar, 0.6, t); b.position.y = 2.45; gs.add(b); pole(gs, 0, 2.2);
        gs.position.set(p.x + rx * (p.hw + 1.9), 0, p.y + ry * (p.hw + 1.9)); gs.rotation.y = Math.atan2(-p.tx, -p.ty); scene.add(gs);
      }
    }
    // Schwebende Straßennamen: groß und halbtransparent über der Strecke, damit man sofort sieht, wo man ist (wird mit Abstand größer, nah am Auto blass)
    {
      const pts = []; for (let s0 = 0; s0 < course.route.length; s0 += 25) { const p = course.route.pointAt(s0); pts.push([p.x, p.y]); }
      for (const l of world.labels || []) {
        if (!routeNames.has(l.text) || !pts.some(q => Math.hypot(q[0] - l.x, q[1] - l.y) < 22)) continue;
        const sp = textSprite(l.text, { size: 64, bg: 'rgba(15,25,40,.5)', h: 3.2 }); sp.position.set(l.x, 13, l.y); sp.userData.sx = sp.scale.x; sp.userData.sy = sp.scale.y; sp.userData.float = true; sp.renderOrder = 6; scene.add(sp); sp.userData.name = l.text; floatNames.push(sp);
      }
    }
    // Schleichwege: wie ein Fußweg, nur etwas breiter (unauffällig)
    if (course.shortcuts?.length) { const bk = new Bucket(); for (const c of course.shortcuts) ribbon(bk, c.pts, 1.25, 0.035); scene.add(bk.mesh(flatMat('#c2b6a2', 1), true)); }
    // Schikanen: rot-weiß gestreifte Baustellen-Absperrungen (1 m hoch)
    if (course.chicanes?.length) {
      const cv = document.createElement('canvas'); cv.width = 128; cv.height = 32; const g = cv.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#d32f2f';
      for (let x = -32; x < 160; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 32); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.fill(); }
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
      const legMat = new THREE.MeshLambertMaterial({ color: '#333' }), legGeo = new THREE.BoxGeometry(0.12, 0.6, 0.5), lampGeo = new THREE.SphereGeometry(0.2, 10, 8);
      for (const c of course.chicanes) for (const pt of c.parts) {
        const t = tex.clone(); t.repeat.set(pt.w / 2, 1); t.needsUpdate = true;
        const m = new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveIntensity: 0.15 }), gs = new THREE.Group();
        // zwei übereinanderliegende Warnbaken-Bretter (1,9 m hoch) + gelbe Warnleuchten: schon von weitem als Hindernis erkennbar
        for (const y of [0.75, 1.5]) { const board = new THREE.Mesh(new THREE.BoxGeometry(pt.w, 0.5, 0.14), m); board.position.y = y; board.castShadow = true; gs.add(board); }
        for (let x = -pt.w / 2 + 0.3; x <= pt.w / 2 - 0.3 + 0.01; x += Math.max(1.4, (pt.w - 0.6) / 3)) {
          const l = new THREE.Mesh(legGeo, legMat); l.scale.y = 3; l.position.set(x, 0.9, 0); gs.add(l);
          const lamp = new THREE.Mesh(lampGeo, lampMat); lamp.position.set(x, 1.95, 0); gs.add(lamp); chicLamps.push(lamp);
        }
        gs.position.set(pt.x, 0, pt.y); gs.rotation.y = Math.atan2(-pt.tx, -pt.ty); scene.add(gs);
      }
    }
    // PUG-Logos auf der Strecke (Hindernisse): große runde Logo-Scheibe auf Pfosten, quer zur Fahrtrichtung; nach Berührung 3 s blass/durchfahrbar
    const pcv = document.createElement('canvas'); pcv.width = pcv.height = 256; const pctx = pcv.getContext('2d');
    const pugDisc = im => { pctx.fillStyle = '#d32f2f'; pctx.beginPath(); pctx.arc(128, 128, 128, 0, 7); pctx.fill(); pctx.fillStyle = '#fff'; pctx.beginPath(); pctx.arc(128, 128, 114, 0, 7); pctx.fill(); if (im) { pctx.save(); pctx.translate(128, 128); pctx.rotate(-Math.PI / 2); pctx.drawImage(im, -100, -100, 200, 200); pctx.restore(); } };   // gedreht, damit „PUG“ auf der Zylinder-Deckfläche waagerecht steht
    pugDisc(null); const pugTex = new THREE.CanvasTexture(pcv); pugTex.colorSpace = THREE.SRGBColorSpace;
    { const im = new Image(); im.onload = () => { pugDisc(im); pugTex.needsUpdate = true; }; im.src = 'assets/pug-ring.webp'; }   // weiße Scheibe mit rotem Rand und PUG-Logo
    const discGeo = new THREE.CylinderGeometry(1, 1, 0.12, 32), postGeo = new THREE.CylinderGeometry(0.07, 0.07, 1, 6), baseGeo = new THREE.CylinderGeometry(1, 1.1, 0.25, 16);
    for (const pg of course.pugs || []) {
      const mats = { face: new THREE.MeshBasicMaterial({ map: pugTex, transparent: true }), rim: new THREE.MeshLambertMaterial({ color: '#d32f2f', transparent: true }), base: new THREE.MeshLambertMaterial({ color: '#f5f5f5', transparent: true }) };
      const g2 = new THREE.Group(), r = pg.r || 1.2;
      const base = new THREE.Mesh(baseGeo, mats.base); base.scale.set(r * 0.9, 1, r * 0.9); base.position.y = 0.12;
      const post = new THREE.Mesh(postGeo, mats.rim); post.scale.set(1.6, 1.4, 1.6); post.position.y = 0.8;
      const disc = new THREE.Mesh(discGeo, [mats.rim, mats.face, mats.face]); disc.scale.set(1.6, 1, 1.6); disc.rotation.x = Math.PI / 2; disc.position.y = 1.2 + 1.6;   // Schild groß und hoch (Aufprall nur am Fuß)
      g2.add(base, post, disc);
      g2.position.set(pg.x, 0, pg.y); g2.rotation.y = Math.atan2(-pg.tx, -pg.ty); g2.traverse(o => { if (o.isMesh) o.castShadow = true; }); g2.userData.pug = true; scene.add(g2);
      pugObjs.push({ i: pg.i, mats });
    }
  }

  // Start/Ziel: Schachbrett am Boden + Torbogen mit Banner
  const g0 = course.gates[0];
  if (g0) {
    const cb = new Bucket(), cw = new Bucket(), n = Math.max(2, Math.round(g0.hw * 2)), csz = g0.hw * 2 / n, nx = -g0.ty, nz = g0.tx;
    for (let r = 0; r < n; r++) for (let c = 0; c < 2; c++) {
      const a = -1 + c, v = -g0.hw + r * csz, P = (u, w) => [g0.x + g0.tx * u + nx * w, g0.y + g0.ty * u + nz * w];
      const [x1, z1] = P(a, v), [x2, z2] = P(a + 1, v), [x3, z3] = P(a + 1, v + csz), [x4, z4] = P(a, v + csz);
      ((r + c) % 2 ? cb : cw).quadFlat(x1, z1, x2, z2, x3, z3, x4, z4, 0.13); ((r + c) % 2 ? cb : cw).quadFlat(x1, z1, x4, z4, x3, z3, x2, z2, 0.13);
    }
    trk.add(cb.mesh(flatMat('#111', 6), true), cw.mesh(flatMat('#fff', 6), true));
    const arch = new THREE.Group(), poleM = new THREE.MeshLambertMaterial({ color: '#e0e0e0' });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 6, 8), poleM); p.position.set(0, 3, s * (g0.hw + 1.5)); arch.add(p); }
    const ban = textSprite('🏁 START / ZIEL 🏁', { size: 64, bg: 'rgba(20,20,20,.85)', h: 1.6 }); ban.position.set(0, 6.2, 0); arch.add(ban);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, g0.hw * 2 + 3), poleM); bar.position.y = 5.9; arch.add(bar);
    arch.position.set(g0.x, 0, g0.y); arch.rotation.y = -Math.atan2(g0.ty, g0.tx); trk.add(arch);
  }
  // Nächster Checkpoint: grüner Bogen
  const nextArch = new THREE.Group(); {
    const m = new THREE.MeshLambertMaterial({ color: '#4cff8a', emissive: '#1b7a3c', transparent: true, opacity: 0.85 });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.2, 6), m); p.position.set(0, 1.6, s); p.userData.side = s; nextArch.add(p); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 1), m); bar.position.y = 3.2; bar.userData.bar = true; nextArch.add(bar);
    scene.add(nextArch);
  }

  // PUG-Ring-Hindernisse: niedrige Wand mit farbigen Ringen, durchsichtig wenn geöffnet
  const PUGC = ['#e94e1b', '#2a9fd6', '#f4b400', '#8bb83a', '#b4318e', '#0097a7'];
  const barriers = course.barriers.map(b => {
    const grp = new THREE.Group(), mats = [], L = b.halfLen * 2;
    const wm = new THREE.MeshLambertMaterial({ color: '#f5f5f5', transparent: true }); mats.push(wm);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, L), wm); wall.position.y = 0.4; grp.add(wall);
    const n = Math.max(1, Math.round(L / 2.4));
    for (let i = 0; i < n; i++) { const rm = new THREE.MeshLambertMaterial({ color: PUGC[i % PUGC.length], transparent: true }); mats.push(rm); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.2, 8, 20), rm); ring.position.set(0, 1.85, -b.halfLen + (i + 0.5) * (L / n)); ring.rotation.y = Math.PI / 2; grp.add(ring); }
    grp.position.set(b.x, 0, b.y); grp.rotation.y = -Math.atan2(b.ty, b.tx); scene.add(grp);
    return { b, grp, mats };
  });

  // Orte: Symbole mit Namen
  const markSprites = [];
  // Schulname groß über dem Schulgelände (von weitem lesbar)
  let schoolSign = null;
  if (world.mainSchoolCenter) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const draw = img => { g.clearRect(0, 0, 1024, 256); g.fillStyle = 'rgba(38,42,46,.94)'; g.beginPath(); g.roundRect(4, 4, 1016, 248, 26); g.fill(); g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.roundRect(26, 24, 208, 208, 22); g.fill();
      let x0 = 262; if (img) { const k = Math.min(184 / img.naturalWidth, 184 / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k; g.drawImage(img, 130 - w / 2, 128 - h / 2, w, h); }
      g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = 'bold 84px system-ui, Arial'; g.fillText('PETER-USTINOV-', x0, 90); g.font = '84px system-ui, Arial'; g.fillText('GESAMTSCHULE', x0, 175); tex.needsUpdate = true; };
    draw(null); const im = new Image(); im.onload = () => draw(im); im.src = 'assets/pug-logo.webp';
    schoolSign = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true })); schoolSign.scale.set(44, 11, 1); schoolSign.position.set(world.mainSchoolCenter[0], 26, world.mainSchoolCenter[1]); schoolSign.renderOrder = 6; scene.add(schoolSign);
  }
  for (const m of course.places?.marks || []) {
    if (m.typ === 'zebrastreifen') continue;
    const s = textSprite(`${PLACE_ICON[m.typ] || '📍'} ${m.name.length > 26 ? m.name.slice(0, 25) + '…' : m.name}`, { size: 40, h: 0.9, bg: 'rgba(255,255,255,.85)', color: '#222' });
    s.position.set(m.x, 4.5, m.y); s.userData.mark = true; scene.add(s); markSprites.push(s);
  }
  // Schulkinder (Figuren-Pool)
  const KC = ['#e53935', '#1e88e5', '#fdd835', '#43a047'].map(c => new THREE.MeshLambertMaterial({ color: c })), skin = new THREE.MeshLambertMaterial({ vertexColors: true });
  const kidPool = [];
  const warnRingGeo = new THREE.RingGeometry(1.1, 1.55, 24), warnRingMat = new THREE.MeshBasicMaterial({ color: '#ff1744', transparent: true, opacity: 0.85, depthWrite: false });
  const addRing = g => { const r = new THREE.Mesh(warnRingGeo, warnRingMat); r.rotation.x = -Math.PI / 2; r.position.y = 0.06; g.add(r); g.scale.setScalar(1.45); };   // Fußgänger größer + signalroter Ring am Boden
  const kidFig = i => { const g = new THREE.Group(); const b = new THREE.Mesh(PERSON.body, KC[i % 4]); b.position.y = 0.45; const h = new THREE.Mesh(PERSON.rest, skin); h.position.y = 1.12; b.castShadow = h.castShadow = true; g.add(b, h); addRing(g); scene.add(g); return g; };
  const SC = ['#8d99ae', '#7d6e63'].map(c => new THREE.MeshLambertMaterial({ color: c })), cane = new THREE.MeshLambertMaterial({ color: '#5d4037' });
  const caneGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.0, 5), seniorPool = [];
  const seniorFig = i => { const g = new THREE.Group(), b = new THREE.Mesh(SENIOR.body, SC[i % 2]), h = new THREE.Mesh(SENIOR.rest, skin), c = new THREE.Mesh(caneGeo, cane); b.position.y = 0.45; h.position.y = 1.12; c.position.set(0.3, 0.42, 0.36); c.rotation.z = 0.15; b.castShadow = h.castShadow = true; g.add(b, h, c); addRing(g); g.scale.multiplyScalar(1.15); scene.add(g); return g; };
  const warn = []; const warnSprite = () => { const s = zeichen('⚠️', { size: 64, bg: null, h: 1.5 }); scene.add(s); return s; };

  // Item-Boxen, Raketen, Fahrzeuge
  // Item-Boxen: Farbe je Item-Art (Würfel, Lichtsäule, Schild), großes Symbol-Schild immer zur Kamera gedreht
  const boxMeshes = new Map(), boxRes = new Map(), boxGeo = new THREE.BoxGeometry(2.2, 2.2, 2.2), boxEdges = new THREE.EdgesGeometry(boxGeo), beamGeo = new THREE.CylinderGeometry(0.45, 0.45, 16, 10, 1, true);
  const boxStyle = (icon, color) => {
    const k = icon + color;
    if (!boxRes.has(k)) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 160; const g = cv.getContext('2d');
      g.fillStyle = color; g.beginPath(); g.arc(80, 80, 78, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(80, 80, 62, 0, 7); g.fill();
      g.font = '84px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(icon, 80, 88);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
      boxRes.set(k, {
        sign: new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true }),
        cube: new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.55, transparent: true, opacity: 0.8 }),
        edge: new THREE.LineBasicMaterial({ color: '#ffffff' }),
        beam: new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })
      });
      const r = boxRes.get(k);       // Vorschau-Variante: 1 s vor dem Wiedererscheinen blass
      r.ghost = { sign: new THREE.SpriteMaterial({ map: t, depthWrite: false, transparent: true, opacity: 0.35 }), cube: new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.25, depthWrite: false }) };
    }
    return boxRes.get(k);
  };
  // Bananen: gebogene gelbe Frucht auf der Straße
  const bananaPool = [], bananaGeo = new THREE.TorusGeometry(0.6, 0.2, 6, 12, Math.PI * 0.85), bananaMat = new THREE.MeshLambertMaterial({ color: '#ffd600', emissive: '#6b5a00' });
  const rocketPool = [], rocketGeo = new THREE.ConeGeometry(0.35, 1.6, 8); rocketGeo.rotateZ(-Math.PI / 2);
  const rocketMat = new THREE.MeshLambertMaterial({ color: '#e0e0e0', emissive: '#ff6a00', emissiveIntensity: 0.4 });
  const cars = new Map();
  // Fußbälle: Kugel mit Fünfeck-Muster, rollt sichtbar
  const ballTex = (() => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const g = cv.getContext('2d'); g.fillStyle = '#fafafa'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#1b1b1b'; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { const x = i * 44 + (j % 2) * 22 + 10, y = 18 + j * 44; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.57; g.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); } g.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const ballGeo = new THREE.SphereGeometry(1.3, 20, 14), ballMat = new THREE.MeshLambertMaterial({ map: ballTex }), ballShadow = new THREE.CircleGeometry(1.3, 16), shadowMat = new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.3, depthWrite: false });
  const ballMeshes = new Map();
  // Schutzhülle: innen fast durchsichtig, am Rand leuchtend
  const huelle = (farbe, kraft) => { const color = new THREE.Color(farbe), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: color }, k: { value: kraft } },
    vertexShader: 'varying vec3 n; varying vec3 v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 c; uniform float k; varying vec3 n; varying vec3 v; void main(){ float r = pow(1.0 - abs(dot(normalize(n), normalize(v))), 2.2); gl_FragColor = vec4(c * (0.9 + r * 0.6), (0.07 + r * 0.85) * k); \n#include <colorspace_fragment>\n }' }); m.color = color; return m; };
  const shieldMat = huelle('#ffc107', 0.9);
  const shieldGeo = new THREE.SphereGeometry(2.6, 32, 20);
  const outlineMat = new THREE.MeshBasicMaterial({ color: '#00e5ff', side: THREE.BackSide, depthWrite: false });
  const weich = (r, g, b) => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const q = cv.getContext('2d'), v = q.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [s, a] of [[0, 1], [0.35, 0.62], [0.7, 0.18], [1, 0]]) v.addColorStop(s, `rgba(${r},${g},${b},${a})`); q.fillStyle = v; q.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const glut = weich(255, 255, 255), flamme = ['#fff3c0', '#ffb02e', '#ff6a10', '#e8380a'].map(c => new THREE.SpriteMaterial({ map: glut, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));      // Boost: Feuerstrahl aus weichen Lichtpunkten
  const machFlamme = () => { const f = new THREE.Group(); flamme.forEach((m, i) => { const s = new THREE.Sprite(m); s.position.x = -i * 0.62; s.scale.setScalar(1.25 - i * 0.2); f.add(s); }); return f; };
  // Rauch hinter Raketen
  const rauch = weich(232, 232, 230), puffs = [];
  const puff = (x, z) => { let p = puffs.find(q => !q.visible); if (!p) { if (puffs.length > 160) return; p = new THREE.Sprite(new THREE.SpriteMaterial({ map: rauch, transparent: true, depthWrite: false })); puffs.push(p); scene.add(p); } p.visible = true; p.userData.age = 0; p.position.set(x + (Math.random() - 0.5) * 0.5, 0.6, z + (Math.random() - 0.5) * 0.5); };
  const mine = new THREE.Group(); {               // eigenes Fahrzeug: gelber Leuchtring + „DU“
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.7, 3.0, 40), new THREE.MeshBasicMaterial({ color: '#ffeb3b', transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.16; mine.add(ring);
    const du = textSprite('DU', { size: 64, color: '#000', bg: '#ffeb3b', h: 0.6 }); du.position.y = 2.5; du.userData.du = true; mine.add(du);
    scene.add(mine);
  }

  loadModels();
  const weg = o => { scene.remove(o.grp); o.label?.material.map.dispose(); o.label?.material.dispose(); o.star.material.dispose(); };      // Namensschild und Hülle aus dem Grafikspeicher nehmen
  function carObj(c, mineCar) {
    const key = (c.kind || 'auto') + '|' + (c.color || '') + '|' + (mineCar ? '' : c.name || '') + (hasOwnModel(c.kind || 'auto') ? '|glb' : '');   // Modell fertig geladen: Fahrzeug neu bauen
    let o = cars.get(c.id);
    if (o && o.key !== key) { weg(o); o = null; }
    if (!o) {
      const grp = new THREE.Group(), body = makeVehicle(c.kind || 'auto', c.color || '#1e88e5'); grp.add(body);
      const shield = new THREE.Mesh(shieldGeo, shieldMat); shield.visible = false; shield.position.y = 1; grp.add(shield);
      const star = new THREE.Mesh(shieldGeo, huelle('#ffd600', 1)); star.visible = false; star.position.y = 1; star.scale.setScalar(1.08); grp.add(star);
      let label = null; if (!mineCar && c.name) { label = textSprite(c.name, { size: 44, h: 0.7 }); label.position.y = 2.9; grp.add(label); }   // Namen der anderen kleiner
      let out = null;
      if (mineCar) {        // eigenes Auto: leuchtende Kontur (vergrößerte Rückseiten in Signalfarbe)
        out = makeOutline(body, outlineMat); grp.add(out);
        out.traverse(m => (m.renderOrder = 1)); body.traverse(m => (m.renderOrder = 2));       // erst die Kontur, dann das Auto darüber: nur der Umriss leuchtet, keine Linien im Auto
      }
      const flame = machFlamme(); flame.position.set(-2.45, 0.55, 0); flame.visible = false; grp.add(flame);
      const stars = zeichen('💫', { size: 64, bg: null, h: 1.2 }); stars.position.y = 2.6; stars.visible = false; grp.add(stars);
      scene.add(grp); o = { grp, body, shield, star, label, key, name: c.name, flame, stars, out };
      cars.set(c.id, o);
    }
    return o;
  }

  // Reifenspuren: feste Zahl dunkler Streifen, die ältesten werden überschrieben
  const ROLLS = new Set(['auto', 'sport', 'moto']), skids = (() => {
    const N = 420, g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#0c0d10', transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), N), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(); let n = 0, dirty = false;
    m.count = 0; m.frustumCulled = false; m.renderOrder = 2; scene.add(m);
    return {
      add(o, c, ch, sh) {
        const bx = c.x - ch * 1.3, by = c.y - sh * 1.3; if (!o.sk) { o.sk = [bx, by]; return; }
        const dx = bx - o.sk[0], dy = by - o.sk[1], l = Math.hypot(dx, dy); if (l < 0.4) return; o.sk = [bx, by]; if (l > 4) return;
        q.setFromAxisAngle(up, -Math.atan2(dy, dx)); for (const e of c.kind === 'moto' ? [0] : [-0.8, 0.8]) { m.setMatrixAt(n % N, M.compose(p.set(bx - dx / 2 - sh * e, 0.112, by - dy / 2 + ch * e), q, s.set(l + 0.05, 1, 0.2))); n++; } dirty = true;
      },
      flush() { if (dirty) { m.count = Math.min(n, N); m.instanceMatrix.needsUpdate = true; dirty = false; } }
    };
  })();
  // ---- Kamera ----
  const cam = { yaw: undefined, pos: new THREE.Vector3(), init: false, a: 0 };
  const EYE = { auto: [0.1, 1.15], sport: [-0.1, 0.95], moto: [0.4, 1.75], scooter: [0.3, 2.0], bike: [0.2, 1.85], horse: [1.0, 2.9], squirrel: [1.2, 1.15], snail: [1.6, 1.25] };
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v3 = new THREE.Vector3(), ndc = new THREE.Vector2();
  let lastT = performance.now(), W = 0, H = 0, pr = 0;

  function resize() {
    const p = Math.min(devicePixelRatio || 1, istFein() ? 2.4 : LV[Q.lvl].dpr), w = breite(), h = hoehe();
    if (p !== pr || w !== W || h !== H) { pr = p; W = w; H = h; gl.setPixelRatio(p); gl.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  }

  function render(session, hud, view) {
    adapt();
    resize();
    const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000), t = now / 1000; lastT = now;
    const L = LV[Q.lvl]; if (view) { scene.fog.near = 1e4; scene.fog.far = 2e4; camera.far = 4000; } else { scene.fog.near = L.far * 0.4; scene.fog.far = L.far; camera.far = L.far + 20; }   // Übersicht/Tafel: kein Nebel
    const shad = L.shadows && !view; gl.shadowMap.enabled = shad; sun.castShadow = shad; wind.value = t % 1000; dome.position.copy(camera.position);
    if (L.map && sun.shadow.mapSize.x !== L.map) { sun.shadow.mapSize.set(L.map, L.map); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    { const g = L.garten && !(view && view.bb), z = !(view && view.bb); if (st.garten !== g || st.zier !== z) { st.garten = g; st.zier = z; st.grp.traverse(o => { if (o.userData.garten) o.visible = g; if (o.userData.zier) o.visible = z; }); } }   // Tafel: Zäune, Simse usw. sieht man aus der Höhe nicht
    if (st.grp.parent !== scene) scene.add(st.grp);
    const me = session.viewCar || session.me, race = session.race;

    // Kamera
    let cockpit = false;
    if (view && world.arena) {       // Stadion/Übungsplatz: fest von der Seite, leicht schräg (Fernsehblick)
      const A = world.arena, frei = view.ox ? 0.74 : 0.96, D = Math.max(A.W * 1.42, (A.L + 8) / (0.828 * camera.aspect * frei) + A.W * 0.37);   // so weit weg, dass das ganze Feld samt Toren neben die Rangliste passt
      camera.fov = 45; camera.position.set(0, D * 0.67, D * 0.74); camera.lookAt(0, 0, 4); cam.a = 0;
    } else if (view && view.bb) {           // Tafel: Kamera kreist langsam schräg über der ganzen Strecke
      const [x0, y0, x1, y1] = view.bb, cx = (x0 + x1) / 2, cz = (y0 + y1) / 2, ext = Math.max(x1 - x0, y1 - y0) * 0.5;
      const a = t * 0.04, hgt = ext * 1.72, off = ext * 0.75;
      camera.fov = 50; camera.position.set(cx + Math.cos(a) * off, hgt, cz + Math.sin(a) * off); camera.lookAt(cx, 0, cz);
      cam.a = 0;
    } else if (view) {
      const hgt = Math.max(60, H / view.ppm * 0.75);
      camera.fov = 55; camera.position.set(view.x, hgt, view.y + hgt * 0.55); camera.lookAt(view.x, 0, view.y);
      cam.a = 0;
    } else {
      if (cam.yaw === undefined || !cam.init) { cam.yaw = me.heading; cam.init = true; }
      let d = me.heading - cam.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); cam.yaw += d * (1 - Math.exp(-dt * 7));
      const sp = Math.hypot(me.vx, me.vy), boost = me.boostT > 0 || (me.flags & 2);
      const zl = zoom.get(); cockpit = zl >= 2;
      const fx = Math.cos(cam.yaw), fz = Math.sin(cam.yaw);
      if (cockpit) {
        const [fwd, eye] = EYE[me.kind] || EYE.auto, hx = Math.cos(me.heading), hz = Math.sin(me.heading);
        camera.position.set(me.x + hx * fwd, eye, me.y + hz * fwd);
        camera.lookAt(me.x + hx * 20, eye - 0.6, me.y + hz * 20);
        camera.fov += ((boost ? 84 : 75) - camera.fov) * (1 - Math.exp(-dt * 5));
      } else {
        const ar = !!world.arena, Z = ZOOM3D[zl] || ZOOM3D[0];
        let dist = ((ar ? 12 : 7.5) + Math.min(sp / PHYS.maxSpeed, 1) * 2.5) * Z.d, ht = ((ar ? 7.5 : 3.3) + Math.min(sp / PHYS.maxSpeed, 1) * 0.6) * Z.h;   // Stadion: höher und weiter weg = mehr Überblick
        if (!ar && ht < 14) {            // Hauswand zwischen Auto und Kamera: Kamera davor ziehen und etwas anheben (Sicht frei)
          for (let i = 3; i <= 12; i++) {
            const u = i / 12, qx = me.x - fx * dist * u, qz = me.y - fz * dist * u; let hit = false;
            world.queryObstacles(qx - 0.3, qz - 0.3, qx + 0.3, qz + 0.3, o => { if (!hit && o.pts && (o.kind === 'building' || o.kind === 'school') && pointInPoly(qx, qz, o.pts)) hit = true; });
            if (hit) { const nd = Math.max(2.8, dist * u - 1.2); ht += (dist - nd) * 0.35; dist = nd; break; }
          }
        }
        const tx = me.x - fx * dist, tz = me.y - fz * dist;
        if (!cam.posInit) { cam.pos.set(tx, ht, tz); cam.posInit = true; }
        const k = 1 - Math.exp(-dt * 10); cam.pos.x += (tx - cam.pos.x) * k; cam.pos.z += (tz - cam.pos.z) * k; cam.pos.y += (ht - cam.pos.y) * k;
        if (race.phase === 'countdown') {           // Anflug: von hoch hinten zur Verfolgerkamera
          const u = Math.max(0, Math.min(1, 1 - race.countdown / Math.max(1, course.countdown || 3))), e = u * u * (3 - 2 * u);
          const hx = me.x - fx * 55, hz = me.y - fz * 55;
          cam.pos.set(hx + (tx - hx) * e, 38 + (ht - 38) * e, hz + (tz - hz) * e);
        }
        camera.position.copy(cam.pos); const la = (world.arena ? 12 : 6) * (ZOOM3D[zl] || ZOOM3D[0]).l; camera.lookAt(me.x + fx * la, world.arena ? 0 : 1.0, me.y + fz * la);
        camera.fov += ((boost ? 80 : 70) - camera.fov) * (1 - Math.exp(-dt * 5));
      }
      cam.a = -Math.PI / 2 - cam.yaw;
      // Schattenbereich vor die Kamera legen, auf Schatten-Bildpunkte gerastet (kein Flimmern)
      const g = 116 / (L.map || 1024) * 4, sx = Math.round((me.x + Math.cos(cam.yaw) * 30) / g) * g, sz = Math.round((me.y + Math.sin(cam.yaw) * 30) / g) * g;
      sun.target.position.set(sx, 0, sz); sun.position.set(sx + SUN.x * 130, SUN.y * 130, sz + SUN.z * 130);
    }
    if (tafelLinie) tafelLinie.visible = !!view;
    camera.near = view ? Math.max(0.5, camera.position.y * 0.4) : 0.5; dome.scale.setScalar(Math.max(50, camera.near * 3));   // von oben: genauere Tiefe, sonst flackern flache Flächen ineinander
    if (view?.ox) camera.setViewOffset(W, H, W * view.ox, 0, W, H); else if (camera.view?.enabled) camera.clearViewOffset();   // Tafel: Bild nach links, weg von der Rangliste
    camera.updateProjectionMatrix();

    // Bäume je Kachel: nah ausführlich, fern einfach
    for (const T of st.parken || []) T.g.visible = L.nah > 0 && !view && Math.hypot(T.x - camera.position.x, T.y - camera.position.z) < L.nah + 85;
    for (const T of st.tiles || []) { const d = Math.hypot(T.x - camera.position.x, T.y - camera.position.z), z = view ? 2 : d > L.far + 75 ? 3 : L.nah > 0 && d < L.nah + 40 ? 0 : d < Math.min(230, L.far * 0.7) ? 1 : 2; if (T.state !== z) { T.state = z; T.all.visible = z < 3; T.near.visible = z === 0; T.far.visible = z === 1; T.mini.visible = z === 2; } }
    dome.position.copy(camera.position);
    // Nächster Checkpoint
    const ng = !view && course.gates.find(g => g.i === me.next);
    nextArch.visible = !!(ng && ng.i !== 0);
    if (nextArch.visible) {
      nextArch.position.set(ng.x, 0, ng.y); nextArch.rotation.y = -Math.atan2(ng.ty, ng.tx);
      for (const c of nextArch.children) { if (c.userData.bar) c.scale.z = ng.hw * 2 + 1; else c.position.z = c.userData.side * (ng.hw + 0.5); }
    }
    // Hindernisse offen/zu
    for (const { b, mats } of barriers) {
      const open = session.openSet?.has(b.i), mineOpen = open && !me.open?.has(b.i);
      const op = !open ? 1 : mineOpen ? 0.75 : 0.25 + 0.12 * Math.sin(now / 90);
      for (const m of mats) m.opacity = op;
    }
    for (const po of pugObjs) { const op = session.me?.pugT?.[po.i] > 0 ? 0.3 : 1; if (po.mats.face.opacity !== op) for (const k in po.mats) po.mats[k].opacity = op; }
    if (chicLamps.length) lampMat.color.set(Math.floor(now / 350) % 2 ? '#ffb300' : '#5a3d00');   // Warnleuchten blinken
    // Kurvenpfeile: leicht wippend, ganz nah ausblenden (sonst fährt man „durch“ den Pfeil)
    for (const a of curveArrows) { const d = camera.position.distanceTo(a.m.position); a.m.visible = !view; a.m.material.opacity = Math.max(0, Math.min(1, (d - 7) / 10)); a.m.position.y = 5.2 + Math.sin(t * 2.5 + a.x) * 0.2; }
    // Schulkinder
    { const clk = race?.time || 0; let n = 0, ns = 0, w = 0;
      if (clk > KID.startAfter) for (const sp of course.places?.spots || []) {
        for (const k of kidsAt(sp, clk)) {
          const f = k.senior ? (seniorPool[ns] || (seniorPool[ns] = seniorFig(ns))) : (kidPool[n] || (kidPool[n] = kidFig(n))); if (k.senior) ns++; else n++;
          f.visible = true; f.position.set(k.x, k.walking ? Math.abs(Math.sin(clk * (k.senior ? 4 : 9) + k.i)) * (k.senior ? 0.05 : 0.12) : 0, k.y);
          if (!k.walking) { const s = warn[w] || (warn[w] = warnSprite()); w++; s.visible = true; s.position.set(k.x, 2.6, k.y); }
        }
      }
      for (let i = n; i < kidPool.length; i++) kidPool[i].visible = false;
      for (let i = ns; i < seniorPool.length; i++) seniorPool[i].visible = false;
      for (let i = w; i < warn.length; i++) warn[i].visible = false;
    }
    // Item-Boxen
    if (session.boxes) for (const b of session.boxes) {
      if (b.type === 'catchup' && !session.cu) { const m0 = boxMeshes.get(b.id); if (m0) m0.visible = m0.userData.sign.visible = m0.userData.beam.visible = false; continue; }   // Katapult sehen nur die Letzten
      let m = boxMeshes.get(b.id);
      if (!m) {
        const st = boxStyle(b.icon || ITEMS[b.type]?.icon || '?', ITEMS[b.type]?.color || '#ffc400');
        m = new THREE.Mesh(boxGeo, st.cube); m.add(new THREE.LineSegments(boxEdges, st.edge));
        m.userData.beam = new THREE.Mesh(beamGeo, st.beam); m.userData.sign = new THREE.Sprite(st.sign); m.userData.sign.renderOrder = 4;
        boxMeshes.set(b.id, m); scene.add(m, m.userData.beam, m.userData.sign);
      }
      const ghost = session.taken.has(b.id) && !!session.soon?.has(b.id), vis = !session.taken.has(b.id) || ghost;
      m.visible = m.userData.sign.visible = vis; m.userData.beam.visible = vis && !ghost && (!!view || Math.hypot(b.x - camera.position.x, b.y - camera.position.z) > 24);      // aus der Nähe verdeckt die Säule nur die Sicht
      if (!vis) continue;
      if (m.userData.ghost !== ghost) { const st = boxStyle(b.icon || ITEMS[b.type]?.icon || '?', ITEMS[b.type]?.color || '#ffc400'); m.material = ghost ? st.ghost.cube : st.cube; m.userData.sign.material = ghost ? st.ghost.sign : st.sign; m.userData.ghost = ghost; }
      const bob = Math.sin(t * 3 + b.id) * 0.25;
      m.position.set(b.x, 1.7 + bob, b.y); m.rotation.set(0.4, t * 1.5 + b.id, 0.3);
      m.userData.beam.position.set(b.x, 8, b.y);         // Lichtsäule in Item-Farbe: schon von weitem zu sehen
      const dist = Math.hypot(b.x - camera.position.x, b.y - camera.position.z), sz = (view && !world.arena ? Math.hypot(dist, camera.position.y) * 0.04 : Math.max(2.4, dist * 0.085)) * (1 + Math.sin(t * 5 + b.id) * 0.06);
      m.userData.sign.scale.set(sz, sz, 1); m.userData.sign.position.set(b.x, 3.2 + sz / 2 + bob, b.y);   // Symbol wächst mit Entfernung: früh lesbar
    }
    // Bananen
    { const bs = session.bananas || [];
      bs.forEach((b, i) => { let m = bananaPool[i]; if (!m) { m = bananaPool[i] = new THREE.Mesh(bananaGeo, bananaMat); m.rotation.x = -Math.PI / 2; m.castShadow = true; scene.add(m); } m.visible = true; m.position.set(b[0], 0.3, b[1]); m.rotation.z = (b[0] * 7 + b[1] * 3) % 6.28; });
      for (let i = bs.length; i < bananaPool.length; i++) bananaPool[i].visible = false; }
    // Raketen
    { const rs = session.rockets ? [...session.rockets, ...(session.srk || [])] : [];
      for (const p of puffs) if (p.visible) { p.userData.age += dt; const a = p.userData.age; p.material.opacity = 0.62 * Math.pow(Math.max(0, 1 - a / 1.1), 1.4); p.scale.setScalar(1.3 + a * 3.2); p.position.y += dt * 1.1; if (a > 1.1) p.visible = false; }
      rs.forEach(r => puff(r[0] - Math.cos(r[2]) * 1.2, r[1] - Math.sin(r[2]) * 1.2));
      rs.forEach((r, i) => { let m = rocketPool[i]; if (!m) { m = rocketPool[i] = new THREE.Mesh(rocketGeo, rocketMat); scene.add(m); } m.visible = true; m.position.set(r[0], 1.0, r[1]); m.rotation.y = -r[2]; });
      for (let i = rs.length; i < rocketPool.length; i++) rocketPool[i].visible = false; }
    // Bälle
    { const ids = new Set();
      for (const b of session.balls || []) {
        ids.add(b.id); let o = ballMeshes.get(b.id);
        if (!o) { const m = new THREE.Mesh(ballGeo, ballMat), sh = new THREE.Mesh(ballShadow, shadowMat), mk = zeichen('▼', { size: 64, color: '#ffeb3b', bg: null, h: 1.6 }); sh.rotation.x = -Math.PI / 2; m.castShadow = true; scene.add(m, sh, mk); o = { m, sh, mk, x: b.x, y: b.y }; ballMeshes.set(b.id, o); }
        const q = session.ballPos(b), dx = q.x - o.x, dz = q.y - o.y, d = Math.hypot(dx, dz);
        if (d > 0.001 && d < 8) { const ax = new THREE.Vector3(dz, 0, -dx).normalize(); o.m.rotateOnWorldAxis(ax, d / 1.3); }
        o.x = q.x; o.y = q.y; const bs = view ? 1.8 : 1; o.m.scale.setScalar(bs); o.sh.scale.setScalar(bs); o.m.position.set(q.x, 1.3 * bs, q.y); o.sh.position.set(q.x + 0.3, 0.05, q.y + 0.3);
        { const d = camera.position.distanceTo(o.m.position), k = Math.max(1, d / 25); o.mk.visible = !view && !b.carrier; o.mk.scale.set(1.6 * k * o.mk.userData.w / 1.1, 1.6 * k, 1); o.mk.position.set(q.x, 3.4 + k * 0.8 + Math.sin(t * 5) * 0.3, q.y); }   // Ball-Markierung, von weitem sichtbar
      }
      for (const [id, o] of ballMeshes) if (!ids.has(id)) { scene.remove(o.m, o.sh, o.mk); ballMeshes.delete(id); } }
    // Fahrzeuge
    const seen = new Set(), dists = []; if (!view) for (const c of race.cars.values()) if (c !== me && !(c.flags & (128 | 256))) dists.push(Math.hypot(c.x - camera.position.x, c.y - camera.position.z)); dists.sort((a, b) => a - b); const lodAt = Math.min(L.lod, L.viele ? dists[L.viele] ?? 1e9 : 0);
    for (const c of race.cars.values()) {
      if ((c.flags & (128 | 256)) || c.benched) continue;            // Staffel: wartende Teammitglieder sind nicht auf der Strecke; 256 = Verbindung verloren
      const isMe = c === me; seen.add(c.id);
      const o = carObj(c, c === session.me);
      const hop = hopOf(c);                                   // Treffer: Auto hüpft (Rakete: hoch, Salto, Rauch), Banane: kleiner Hopser, Sprung: hoch ohne Drehung
      o.grp.position.set(c.x, hop ? Math.sin(Math.PI * hop.f) * (hop.big ? 3.6 : hop.jump ? 2.4 : 1.2) : 0, c.y); o.grp.rotation.y = -c.heading;
      const vs = !view ? 1 : world.arena ? 1.8 : Math.max(1, Math.min(5, camera.position.distanceTo(o.grp.position) / 120)); if (o.grp.scale.x !== vs) o.grp.scale.setScalar(vs);   // Tafel: Fahrzeuge vergrößert, sonst sind sie aus der Höhe kaum zu sehen
      const stunned = c.stunT > 0 || (c.flags & 1); o.body.rotation.y = stunned ? t * 12 : 0;
      o.body.rotation.z = hop?.big ? hop.f * Math.PI * 2 : 0;
      if (hop?.big && hop.f < 0.45 && Math.random() < 0.6) puff(c.x + (Math.random() - 0.5) * 2, c.y + (Math.random() - 0.5) * 2);   // Rauchwolken beim Hochgeschleudert-Werden
      o.stars.visible = !!stunned && !(isMe && cockpit); if (o.stars.visible) o.stars.position.y = 2.6 + Math.sin(t * 8) * 0.15;
      const boosting = c.boostT > 0 || (c.flags & 2); o.flame.visible = !!boosting && !(isMe && cockpit);
      if (o.flame.visible) { const f = 0.8 + Math.random() * 0.5; o.flame.scale.set(f, 1, 1); }
      if (o.out) { o.out.rotation.order = o.body.rotation.order; o.out.rotation.y = o.body.rotation.y; o.out.rotation.z = o.body.rotation.z; }      // Umriss dreht sich beim Schleudern mit
      o.body.visible = !(isMe && cockpit); if (o.out) o.out.visible = !(isMe && cockpit);      // Ich-Perspektive: auch die Kontur ausblenden
      o.shield.visible = !!((c.flags & 8) || (isMe && c.ramT > 0)) && !(isMe && cockpit);
      o.star.visible = !!((c.flags & 16) || (isMe && c.starT > 0)) && !(isMe && cockpit); if (o.star.visible) o.star.material.color.setHSL((t * 0.9) % 1, 1, 0.55);
      if (o.label) { const d = camera.position.distanceTo(o.grp.position); if (view) { o.label.visible = true; const k = Math.max(1, d / (vs > 1 ? 38 : 30)); o.label.scale.set(o.label.userData.w * k / vs, 1.1 * k / vs, 1); o.label.position.y = vs > 1 ? 2.3 * k / vs : 3.3 * Math.min(k, 4); } else { o.label.visible = d < 70; const dm = me ? Math.hypot(c.x - me.x, c.y - me.y) : 99; o.label.material.opacity = dm < 9 ? 0.3 : 1; } }   // nah am eigenen Auto: blass, damit es nichts verdeckt
      o.body.userData.lod?.(view ? L.lod < 20 : !isMe && Math.hypot(c.x - camera.position.x, c.y - camera.position.z) >= lodAt); // Lenkung, Neigung und Reifenspuren aus der sichtbaren Bewegung ableiten (gilt so auch für die anderen Fahrer)
      { const D = o.dyn ||= { h: c.heading, v: 0, w: 0, steer: 0, lat: 0, acc: 0 }, ch = Math.cos(c.heading), sh = Math.sin(c.heading), v = (c.vx || 0) * ch + (c.vy || 0) * sh, slip = -(c.vx || 0) * sh + (c.vy || 0) * ch, idt = 1 / Math.max(dt, 0.008), k = 1 - Math.exp(-dt * 8);
        let dh = c.heading - D.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); D.w += (Math.max(-4, Math.min(4, dh * idt)) - D.w) * k; D.acc += (Math.max(-40, Math.min(40, (v - D.v) * idt)) - D.acc) * k; D.h = c.heading; D.v = v;
        const st = c === session.me ? c.steer || 0 : Math.max(-1, Math.min(1, D.w * 0.8)); D.steer += (st - D.steer) * k; D.lat += (D.w * v - D.lat) * k;
        if (!stunned && !hop) { const r = leanVehicle(o.body, c.kind, D); if (o.out) o.out.rotation.x = r; }
        if (!view && !hop && ROLLS.has(c.kind) && (Math.abs(slip) > 3.2 || (D.acc < -20 && Math.abs(v) > 6)) && Math.hypot(c.x - me.x, c.y - me.y) < 60) skids.add(o, c, ch, sh); else o.sk = null; }
      animateVehicle(o.body, c.kind, t, (c.vx || 0) * Math.cos(c.heading) + (c.vy || 0) * Math.sin(c.heading));   // vorwärts +, rückwärts −
    }
    skids.flush();
    for (const [id, o] of cars) if (!seen.has(id)) { weg(o); cars.delete(id); }
    mine.visible = !view && !cockpit && !!me && me === session.me && (race?.phase === 'countdown' || (race?.time || 0) < 6);   // Ring und „DU“ nur am Start: danach stört nichts den Blick
    if (mine.visible) { mine.position.set(me.x, 0, me.y); const s = 1 + 0.08 * Math.sin(t * 5); mine.children[0].scale.set(s, s, 1); mine.children[1].position.y = 2.5 + Math.sin(t * 4) * 0.1; mine.children[1].visible = race?.phase === 'countdown'; }   // „DU“ nur im Countdown: verdeckt sonst Hindernisse direkt voraus
    for (const s of markSprites) { const d = camera.position.distanceTo(s.position); s.visible = d > 14 && d < 90; }
    for (const s of floatNames) { const d = camera.position.distanceTo(s.position), k = Math.max(1, Math.min(3, d / 60)); s.visible = d > 45 && d < 210 && !view && s.userData.name !== API.strasse; s.scale.set(s.userData.sx * k, s.userData.sy * k, 1); s.material.opacity = 0.75 * Math.min(1, (d - 45) / 25); }
    if (schoolSign) { const d = camera.position.distanceTo(schoolSign.position), k = Math.max(1, Math.min(2.6, d / 120)); schoolSign.visible = d > 25 && d < 420; schoolSign.scale.set(44 * k, 11 * k, 1); schoolSign.material.opacity = d < 60 ? 0.35 : 1; }

    if (view) {                             // Tafel: Namen, die sich überdecken würden, ausblenden (bereits sichtbare haben Vorrang)
      const da = [], list = [...cars.values()].filter(o => o.label && o.grp.visible).sort((a, b) => (b.namOk ? 1 : 0) - (a.namOk ? 1 : 0)); camera.updateMatrixWorld();
      for (const o of list) {
        o.label.getWorldPosition(v3); const dist = v3.distanceTo(camera.position), px = H / (2 * Math.tan(camera.fov * Math.PI / 360) * dist), w = o.label.scale.x * o.grp.scale.x * px, h = o.label.scale.y * o.grp.scale.x * px;
        v3.project(camera); const x = (v3.x + 1) / 2 * W, y = (1 - v3.y) / 2 * H; o.namOk = !da.some(q => Math.abs(q.x - x) < (q.w + w) / 2 && Math.abs(q.y - y) < (q.h + h) * 0.45);
        o.label.visible = o.namOk; if (o.namOk) da.push({ x, y, w, h });
      }
    }
    updateFans(t, (!view || world.arena) && race && race.phase !== 'lobby');
    if (me?.drift && Math.random() < 0.6) puff(me.x - Math.cos(me.heading) * 2.1, me.y - Math.sin(me.heading) * 2.1);   // Reifenqualm beim Driften
    if (warmLvl !== Q.lvl) warmUp();
    gl.render(scene, camera);
    return cam;
  }
  // Ruckler vermeiden: alle Shader EINMAL vorab übersetzen (sonst passiert das beim ersten Kind/Rakete/Banane mitten im Rennen
  // und das Bild steht auf Tablets kurz still). Danach nur noch bei Wechsel der Qualitätsstufe (Schatten an/aus).
  let warmLvl = -1;
  function warmUp() {
    warmLvl = Q.lvl;
    try {
      for (let i = 0; i < 4; i++) kidPool[i] ||= kidFig(i);
      for (let i = 0; i < 2; i++) { seniorPool[i] ||= seniorFig(i); warn[i] ||= warnSprite(); }
      for (let i = 0; i < 2; i++) { if (!rocketPool[i]) { rocketPool[i] = new THREE.Mesh(rocketGeo, rocketMat); scene.add(rocketPool[i]); } if (!bananaPool[i]) { const m = bananaPool[i] = new THREE.Mesh(bananaGeo, bananaMat); m.rotation.x = -Math.PI / 2; scene.add(m); } }
      puff(0, 0);
      const shown = [];
      const show = o => { if (o && !o.visible) { o.visible = true; shown.push(o); } };
      [...kidPool, ...seniorPool, ...warn, ...rocketPool, ...bananaPool, ...puffs].forEach(show);
      for (const o of cars.values()) [o.flame, o.shield, o.star, o.stars, o.label].forEach(show);
      for (const m of boxMeshes.values()) { show(m); show(m.userData.beam); show(m.userData.sign); }
      gl.compile(scene, camera);
      for (const o of shown) o.visible = false;
    } catch (e) { console.warn('Vorwärmen fehlgeschlagen', e); }
  }

  function screenToWorld(sx, sy) {
    if (!W) return null;
    ndc.set(sx / W * 2 - 1, -(sy / H) * 2 + 1); ray.setFromCamera(ndc, camera);
    const hit = ray.ray.intersectPlane(plane, v3); return hit ? { x: hit.x, y: hit.z } : null;
  }
  function worldToScreen(x, y) {
    if (!W) return null;
    v3.set(x, 0, y).project(camera); return { x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H };
  }
  const info = () => ({ q: Q.lvl, calls: gl.info.render.calls, tris: gl.info.render.triangles, tex: gl.info.memory.textures });
  const reset = () => { Q.ruhe = Math.max(Q.ruhe, performance.now() + 6000); cam.init = false; cam.posInit = false; cam.yaw = undefined; };
  // Grafiktest in der Lobby: ein paar Bilder an drei Stellen der Strecke zeichnen und die Zeit bis zum fertigen Bild messen. So startet jedes
  // Gerät gleich auf der passenden Stufe. Nebenbei sind danach alle Shader übersetzt und Texturen geladen (kein Stocken beim Start).
  async function probe(weiter) {
    const ctx = gl.getContext(), px = new Uint8Array(4), pause = () => new Promise(r => setTimeout(r, 0)), R = world.arena ? null : course.route, auto = !Q.fix && !Q.getestet, vorher = Q.lvl;
    const me = { id: 'probe', kind: 'auto', name: '', color: '#1e88e5', x: 0, y: 0, vx: 0, vy: 0, heading: 0, speed: 0, next: -1, slip: 0, flags: 0, lap: 0, onRoad: true }, feld = new Map([['probe', me]]);
    for (let i = 1; i <= 12; i++) feld.set('p' + i, { ...me, id: 'p' + i, kind: ['auto', 'sport', 'moto', 'horse'][i % 4], color: ['#e53935', '#43a047', '#fdd835'][i % 3] });
    const sess = { me, race: { cars: feld, phase: 'running', countdown: 0 }, boxes: course.boxes || [], taken: new Set(), soon: new Set(), bananas: [], rockets: [], srk: [], balls: [], ballPos: b => b, openSet: new Set() };
    const stelle = u => { const s = R ? R.length * u : 0, P = d => R ? R.pointAt((s + d) % R.length) : { x: d, y: 0, tx: 1, ty: 0 }; let k = 0;
      for (const c of feld.values()) { const p = P(k * 3.5), q = k++ ? (k % 2 ? 2 : -2) : 0; c.x = p.x - p.ty * q; c.y = p.y + p.tx * q; c.heading = Math.atan2(p.ty, p.tx); } reset(); };
    const fertig = () => ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, px), takt = () => new Promise(f => requestAnimationFrame(f));
    // Echtes Tempo messen: Bilder im normalen Bildschirmtakt zeichnen, am Ende auf die Grafikkarte warten, Zeit durch Anzahl. (Einzelne Bilder zu stoppen
    // ergab auf einem Pixel 8 Pro „Sparsam“, obwohl es auf „Hoch“ 60 Bilder/s schafft: die Grafikkarte taktet erst unter Dauerlast hoch.)
    const messen = async () => {
      for (let i = 0; i < 4; i++) { const t0 = performance.now(); render(sess); fertig(); const d = performance.now() - t0; await takt(); if (!weiter() || document.hidden) return null; if (i === 3 && d > 150) return d; }
      for (let i = 0; i < 14; i++) { render(sess); await takt(); if (!weiter() || document.hidden) return null; }      // hochtakten lassen
      fertig(); const N = 36, t0 = performance.now(); for (let i = 0; i < N; i++) { render(sess); await takt(); if (!weiter() || document.hidden) return null; if (performance.now() - t0 > 2500) { fertig(); return (performance.now() - t0) / (i + 1); } }
      fertig(); return (performance.now() - t0) / N;
    };
    let ms = 0; Q.probe = true;
    try {
      stelle(0.02);
      if (!auto) { for (const u of [0.02, 0.35, 0.68]) { stelle(u); render(sess); fertig(); await pause(); if (!weiter()) return null; } }
      else {
        const L = []; let v0 = await takt(); for (let i = 0; i < 15; i++) { const v = await takt(); L.push(v - v0); v0 = v; if (!weiter() || document.hidden) return null; }
        L.sort((a, b) => a - b); Q.takt = Math.max(8, Math.min(34, L[7]));
        Q.fein = false; Q.lvl = Math.max(0, gebremst() - 1);
        for (;;) { ms = await messen(); if (ms === null) return null; if (ms <= Math.max(Q.lvl === 2 ? 30 : 22, Q.takt * 1.25) || Q.lvl === 3) break; Q.lvl++; }
        let darf = false; try { darf = localStorage.getItem('ur-fein0') !== heute(); } catch {}
        if (Q.lvl === 0 && ms <= 18 && darf) { Q.fein = true; const f = await messen(); if (f === null) return null; Q.fein = f <= 18; }      // Reserve? Dann noch schärfer
      }
      if (auto) { Q.getestet = true; try { localStorage.setItem('ur-q4', Q.lvl); } catch {} }
      return { lvl: Q.lvl, ms: Math.round(ms * 10) / 10 };
    } catch (e) { console.warn('Grafiktest', e); if (auto) Q.lvl = vorher; return null; }
    finally { Q.probe = false; Q.t = 0; Q.bad = 0; Q.ema = 16; Q.ruhe = performance.now() + 3000; for (const [id, o] of cars) { weg(o); cars.delete(id); } reset(); cam.init = false; }
  }
  const API = { strasse: '', render, reset, info, probe, is3d: true, toggleDebug: () => false, cam, screenToWorld, worldToScreen, angle: () => cam.a || 0 };
  return API;
}
