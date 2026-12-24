// Kleine Karte (Modell-Prüfer): Stelle für ein eigenes Objekt antippen, ziehen verschiebt, ＋/－ zoomt.
import { loadMap } from './mapsource.mjs';
import { buildWorld } from '../shared/world.mjs';

export async function createKarte(cv, schon, gewaehlt) {
  const { map } = await loadMap(() => {}), world = buildWorld(map), g = cv.getContext('2d');
  let [cx, cy] = world.mainSchoolCenter || [0, 0], ppm = 1.6, ort = null, dreh = 0, size = null, haus = false, down = null;
  const X = x => (x - cx) * ppm + cv.clientWidth / 2, Y = y => (y - cy) * ppm + cv.clientHeight / 2;
  const poly = pts => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); g.closePath(); };
  const line = pts => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); };
  function male() {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight; if (!w) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#9fc486'; g.fillRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round';
    const R = Math.hypot(w, h) / 2 / ppm + 60, near = pts => pts.some(p => Math.abs(p[0] - cx) < R && Math.abs(p[1] - cy) < R);
    g.fillStyle = '#d9d3c3'; for (const s of world.schools) if (near(s.pts)) { poly(s.pts); g.fill(); }
    g.fillStyle = '#5fa463'; for (const s of world.pitches) if (near(s.pts)) { poly(s.pts); g.fill(); }
    g.strokeStyle = '#c9c0ab'; g.lineWidth = Math.max(1, 1.5 * ppm); for (const r of world.decorRoads) if (near(r.pts)) { line(r.pts); g.stroke(); }
    g.strokeStyle = '#6f7278'; for (const r of world.roads) if (near(r.pts)) { g.lineWidth = Math.max(2, r.hw * 2 * ppm); line(r.pts); g.stroke(); }
    for (const b of world.buildings) if (near(b.pts)) { poly(b.pts); g.fillStyle = b.main || b.school ? '#e08a3c' : '#b98d7c'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1; g.stroke(); }
    g.font = '600 13px system-ui, sans-serif'; g.textAlign = 'center';
    for (const o of schon) { g.fillStyle = '#1565c0'; g.beginPath(); g.arc(X(o.x), Y(o.y), 6, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.strokeText(o.name, X(o.x), Y(o.y) - 10); g.fillText(o.name, X(o.x), Y(o.y) - 10); }
    if (ort) {
      g.save(); g.translate(X(ort.x), Y(ort.y)); g.rotate(dreh * Math.PI / 180); const a = Math.max(8, (size?.x || 2) * ppm), b = Math.max(8, (size?.z || 2) * ppm);
      g.fillStyle = haus ? 'rgba(229,57,53,.55)' : 'rgba(255,193,7,.7)'; g.fillRect(-a / 2, -b / 2, a, b); g.strokeStyle = '#000'; g.lineWidth = 2; g.strokeRect(-a / 2, -b / 2, a, b); g.restore();
      g.strokeStyle = '#d50000'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(ort.x) - 14, Y(ort.y)); g.lineTo(X(ort.x) + 14, Y(ort.y)); g.moveTo(X(ort.x), Y(ort.y) - 14); g.lineTo(X(ort.x), Y(ort.y) + 14); g.stroke();
    }
  }
  const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.onpointerdown = e => { const [x, y] = pos(e); down = { x, y, cx, cy, zieht: false }; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (!down) return; const [x, y] = pos(e); if (Math.hypot(x - down.x, y - down.y) > 8) down.zieht = true; if (down.zieht) { cx = down.cx - (x - down.x) / ppm; cy = down.cy - (y - down.y) / ppm; male(); } };
  cv.onpointerup = e => { if (down && !down.zieht) { const [x, y] = pos(e); gewaehlt({ x: Math.round(cx + (x - cv.clientWidth / 2) / ppm), y: Math.round(cy + (y - cv.clientHeight / 2) / ppm) }); } down = null; };
  cv.onpointercancel = () => (down = null); addEventListener('resize', male);
  male();
  return { setze(o, d, s, h) { ort = o; dreh = d; size = s; haus = h; male(); }, zoom(k) { ppm = Math.max(0.4, Math.min(12, ppm * k)); male(); } };
}
