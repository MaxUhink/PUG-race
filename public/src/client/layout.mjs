// Eigene Anordnung der Bildschirm-Tasten (Touch): im Übungsplatz verschieben, wird je Steuerungsart im Browser gemerkt.
import { breite, hoehe, versatz } from './sicht.mjs';
const has = c => document.body.classList.contains(c);
const mode = () => ['btn', 'pad', 'wheel', 'finger', 'tilt'].find(c => has('c-' + c)) || 'x';
const storeKey = () => 'ur-lay-' + mode() + (has('swap') ? '-s' : '');
const load = () => { try { return JSON.parse(localStorage.getItem(storeKey()) || '{}') || {}; } catch { return {}; } };
const els = () => [...document.querySelectorAll('[data-lay]')];
const PROPS = ['left', 'top', 'right', 'bottom', 'transform'];

function place(el, fx, fy) {                      // fx, fy = Mitte des Elements als Anteil des Bildschirms
  const w = el.offsetWidth, h = el.offsetHeight;
  const B = breite(), H = hoehe(), x = Math.max(0, Math.min(B - w, fx * B - w / 2)), y = Math.max(0, Math.min(H - h, fy * H - h / 2));
  el.style.setProperty('left', x + 'px', 'important'); el.style.setProperty('top', y + 'px', 'important');
  el.style.setProperty('right', 'auto', 'important'); el.style.setProperty('bottom', 'auto', 'important'); el.style.setProperty('transform', 'none', 'important');
}
export function clearLayout() { for (const el of els()) for (const p of PROPS) el.style.removeProperty(p); }
export function applyLayout() {
  clearLayout(); const m = load(); if (!Object.keys(m).length) return;
  for (const el of els()) { const v = m[el.dataset.lay]; if (v) place(el, v[0], v[1]); }
}
// Gerät gedreht oder sichtbarer Ausschnitt geändert: verschobene Tasten neu setzen (gespeichert sind Anteile, gesetzt werden Pixel)
let neu = null; for (const ev of ['resize', 'orientationchange', 'ur-sicht']) addEventListener(ev, () => { clearTimeout(neu); neu = setTimeout(() => { if (!has('layoutedit')) applyLayout(); }, 150); });
export function resetLayout() { try { localStorage.removeItem(storeKey()); } catch {} clearLayout(); }

let bar = null;
export function startEdit(onDone) {
  document.body.classList.add('layoutedit');
  applyLayout();
  const m = load();
  const down = e => {
    const el = e.currentTarget; e.preventDefault(); e.stopPropagation(); el.setPointerCapture?.(e.pointerId);
    const move = ev => { place(el, ev.clientX / breite(), (ev.clientY - versatz()) / hoehe()); const b = el.getBoundingClientRect(); m[el.dataset.lay] = [(b.left + b.width / 2) / breite(), (b.top + b.height / 2 - versatz()) / hoehe()]; };
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); try { localStorage.setItem(storeKey(), JSON.stringify(m)); } catch {} };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); move(e);
  };
  for (const el of els()) { el._lay = down; el.addEventListener('pointerdown', down); }
  bar = document.createElement('div'); bar.id = 'layBar';
  bar.innerHTML = '<b>🧩 Tasten verschieben</b><span>Knopf mit dem Finger an die gewünschte Stelle ziehen.</span><button class="btn small grey" id="layReset">Zurücksetzen</button><button class="btn small" id="layDone">Fertig</button>';
  document.body.appendChild(bar);
  const stop = () => { stopEdit(); onDone?.(); };
  bar.querySelector('#layDone').onclick = stop;
  bar.querySelector('#layReset').onclick = () => { for (const k in m) delete m[k]; resetLayout(); };
}
export function stopEdit() {
  document.body.classList.remove('layoutedit');
  for (const el of els()) if (el._lay) { el.removeEventListener('pointerdown', el._lay); el._lay = null; }
  bar?.remove(); bar = null; applyLayout();
}
