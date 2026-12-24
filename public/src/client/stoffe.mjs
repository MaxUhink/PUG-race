// Oberflächen, Himmel und Licht der 3D-Ansicht. Die Bilder stammen aus werkzeug/texturen.py und himmel.c (selbst erzeugt).
import * as THREE from 'three';

const loader = new THREE.TextureLoader(), cache = new Map();
export const wind = { value: 0 };                       // Uhr für das Laub (Sekunden)
export function tex(name, srgb = name.endsWith('_c') || !name.includes('_')) {
  if (!cache.has(name)) {
    const t = loader.load('assets/tex/' + name + '.webp'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    cache.set(name, t);
  }
  return cache.get(name);
}
const inject = (m, key, fn) => { m.onBeforeCompile = fn; m.customProgramCacheKey = () => key; return m; };

// Boden, Straße, Pflaster: Farbe + Normalen; eine zweite, grobe Abtastung derselben Textur bricht die sichtbare Wiederholung
export function ground(name, { n = 0.8, rough = 0.95, color = '#ffffff', avg = 0.10, macro = 0.35, normal = true, ...o } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: tex(name + '_c'), normalMap: normal ? tex(name + '_n') : null, normalScale: new THREE.Vector2(n, n), roughness: rough, metalness: 0, color, ...o });
  return inject(m, 'boden', sh => {
    sh.uniforms.uMac = { value: new THREE.Vector2(avg, macro) };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uMac;').replace('#include <map_fragment>', `#include <map_fragment>
      { float a = texture2D(map, vMapUv * 0.083 + 0.37, 3.0).g, b = mix(uMac.x, texture2D(map, vMapUv.yx * 0.021 + 0.11, 4.0).g, 0.8); diffuseColor.rgb *= clamp(1.0 + (a + b - 2.0 * uMac.x) / uMac.x * uMac.y, 0.6, 1.5); }`);
  });
}
// Gemalte Fläche (Linien, Felder) mit der Körnung einer Oberfläche: map = Zeichnung, w x h Meter
export function painted(map, w, h, name, avg, color = '#ffffff') {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1, color }), d = tex(name + '_c');
  return inject(m, 'gemalt', sh => { sh.uniforms.uD = { value: d }; sh.uniforms.uR = { value: new THREE.Vector3(w / 5, h / 5, avg) };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uD; uniform vec3 uR;').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix(1.0, clamp(texture2D(uD, vMapUv * uR.xy).g / uR.z, 0.3, 2.2), 0.55);'); });
}
// Hauswand: Farbe je Haus (Vertexfarbe) x Struktur; unten am Sockel und unter der Traufe etwas dunkler
export function wall(name, n, tileH) {
  const m = new THREE.MeshStandardMaterial({ map: tex(name + '_c'), normalMap: tex(name + '_n'), normalScale: new THREE.Vector2(n, n), roughness: 0.92, vertexColors: true, side: THREE.DoubleSide });
  return inject(m, 'wand' + tileH, sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n { float h = vMapUv.y * ${tileH.toFixed(2)}; diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.0, 1.1, h)); if (h < 0.42) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.19, 0.18), 0.6); }`); });
}
export function roof() { return new THREE.MeshStandardMaterial({ map: tex('dach_c'), normalMap: tex('dach_n'), normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.78, vertexColors: true, side: THREE.DoubleSide }); }
// Fenster und Türen: Alphakanal der Textur = Glas (glatt, spiegelt den Himmel)
export function windows() {
  const m = new THREE.MeshStandardMaterial({ map: tex('fenster'), roughness: 0.7, metalness: 0, envMapIntensity: 1.6 });
  return inject(m, 'fenster', sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float glas = clamp(sampledDiffuseColor.a * 2.0 - 1.0, 0.0, 1.0); diffuseColor.a = 1.0;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.7, 0.08, glas);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = glas * 0.45;');
  });
}
// Laub: Büschel mit Durchsicht, bewegt sich leicht im Wind, Licht scheint etwas durch
export function foliage(color = '#ffffff') {
  const m = new THREE.MeshLambertMaterial({ map: tex('laub'), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, color });
  const sway = sh => { sh.uniforms.uT = wind; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.9 + position.y * 2.0 + position.x * 3.0; transformed += vec3(sin(uT * 1.3 + ph), 0.35 * sin(uT * 1.9 + ph * 1.3), cos(uT * 1.1 + ph)) * 0.022 * smoothstep(0.2, 1.0, length(position));
      #endif`); };
  inject(m, 'laub', sh => { sway(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(0.05, 0.06, 0.0);\n#include <opaque_fragment>'); });
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex('laub'), alphaTest: 0.55, side: THREE.DoubleSide }); inject(d, 'laubtiefe', sway); m.userData.depth = d;
  return m;
}

// ---- Himmel (Halbkugel um die Kamera) und daraus berechnete Spiegelungen ----
export const HORIZON = '#d3dbe3';
let domeGeo = null;
export function skyDome() {
  if (!domeGeo) {
    const p = [], uv = [], ix = [], A = 48, E = 20;
    for (let j = 0; j <= E; j++) for (let i = 0; i <= A; i++) { const v = j / E, el = (v * v * 0.6 + v * 0.4) * Math.PI / 2, a = (i / A - 0.5) * 2 * Math.PI; p.push(Math.cos(el) * Math.cos(a), Math.sin(el), Math.cos(el) * Math.sin(a)); uv.push(i / A, el / (Math.PI / 2)); }
    for (let i = 0; i <= A; i++) { const a = (i / A - 0.5) * 2 * Math.PI; p.push(Math.cos(a), -0.6, Math.sin(a)); uv.push(i / A, 0.002); }
    for (let j = 0; j < E; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    const o = (E + 1) * (A + 1); for (let i = 0; i < A; i++) ix.push(o + i, o + i + 1, i, o + i + 1, i + 1, i);
    domeGeo = new THREE.BufferGeometry(); domeGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); domeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); domeGeo.setIndex(ix);
  }
  const t = tex('himmel'); t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  const m = new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, fog: false, depthWrite: false, depthTest: false, toneMapped: false })); m.renderOrder = -100; m.frustumCulled = false; m.scale.setScalar(50); m.rotation.y = -3.32; return m;       // Sonne im Bild = Richtung des Sonnenlichts (Südosten)
}
const ENV = new WeakMap();                              // je Grafik-Kontext eine Spiegelung
export function applyEnvironment(gl, scene, intensity = 0.55) {     // erst wenn das Himmelsbild da ist
  scene.environmentIntensity = intensity;
  const E = ENV.get(gl) || { env: null, wait: [] }; ENV.set(gl, E);
  if (E.env) { scene.environment = E.env; return; }
  E.wait.push(scene); if (E.wait.length > 1) return;
  const t = tex('himmel'), go = () => {
    if (!t.image?.width) return setTimeout(go, 120);
    const s = new THREE.Scene(), d = skyDome(); d.scale.setScalar(10); s.add(d);
    const f = new THREE.Mesh(new THREE.CircleGeometry(30, 24), new THREE.MeshBasicMaterial({ color: '#59605a' })); f.rotation.x = -Math.PI / 2; f.position.y = -1; s.add(f);
    const sun = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 12.5, 10), toneMapped: false })); sun.position.set(5.2, 7.4, 4.3).normalize().multiplyScalar(8); s.add(sun);
    const g = new THREE.PMREMGenerator(gl), tm = gl.toneMapping; gl.toneMapping = THREE.NoToneMapping; E.env = g.fromScene(s, 0.015).texture; gl.toneMapping = tm;
    for (const q of E.wait) q.environment = E.env; E.wait = [];
  }; go();
}
