// Kleine 3D-Bilder der Fahrzeuge für die Auswahl in der Lobby (in der gewählten Farbe). Ein gemeinsamer kleiner Grafik-Kontext, beim Rennstart freigegeben.
import * as THREE from 'three';
import { makeVehicle, loadModels } from './models3d.mjs';
import { applyEnvironment, tex } from './stoffe.mjs';

let S = null;
function stage() {
  if (S) return S;
  const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); gl.setSize(240, 168, false); gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.15;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 240 / 168, 0.1, 60), sun = new THREE.DirectionalLight('#fff1da', 3); sun.position.set(3, 7, 5); scene.add(sun, new THREE.HemisphereLight('#dcecff', '#6d7484', 1.3));
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 4, 32, 32, 32); r.addColorStop(0, 'rgba(0,0,0,.6)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
  applyEnvironment(gl, scene, 0.8); return (S = { gl, scene, cam, shadow });
}
let job = 0;
// slots: [{ canvas, kind }]. Zeichnet nach und nach, damit die Lobby bedienbar bleibt; ein neuer Aufruf bricht den alten ab.
export async function drawPreviews(slots, color) {
  const id = ++job; await loadModels(); if (id !== job) return;
  let s; try { s = stage(); } catch { return; }
  for (let i = 0; i < 40 && !(s.scene.environment && tex('himmel').image?.width); i++) { await new Promise(r => setTimeout(r, 100)); if (id !== job) return; }
  const box = new THREE.Box3(), c = new THREE.Vector3(), d = new THREE.Vector3(), done = new Map();
  for (const { canvas, kind } of slots) {
    if (id !== job || !S) return;
    if (!done.has(kind)) {
      const v = makeVehicle(kind, color); s.scene.add(v); v.updateMatrixWorld(true); box.setFromObject(v); box.getCenter(c); box.getSize(d);
      const R = Math.hypot(d.x, d.y, d.z) / 2, k = R / Math.sin(s.cam.fov * Math.PI / 360) * 0.76; s.cam.position.set(c.x + k * 0.66, c.y + k * 0.34, c.z + k * 0.67); s.cam.lookAt(c); s.shadow.scale.set(d.x * 1.35, d.z * 1.7, 1); s.shadow.position.set(c.x, 0.01, c.z);
      s.gl.render(s.scene, s.cam); s.scene.remove(v); const o = document.createElement('canvas'); o.width = 240; o.height = 168; o.getContext('2d').drawImage(s.gl.domElement, 0, 0); done.set(kind, o); await new Promise(r => setTimeout(r, 0));
    }
    canvas.width = 240; canvas.height = 168; canvas.classList.add('k3d'); canvas.getContext('2d').drawImage(done.get(kind), 0, 0);
  }
}
export function freePreviews() { job++; if (!S) return; S.gl.dispose(); S.gl.forceContextLoss?.(); S = null; }
