// Bildschirm anlassen, solange das Spiel offen ist (sonst sperrt sich das iPad beim Warten in der Lobby). Braucht iPadOS 16.4 oder neuer; ältere Geräte: ohne Wirkung.
let an = false, sperre = null, weg = 0;
async function holen() {
  if (!an || sperre || document.hidden || !navigator.wakeLock) return;
  try { const s = sperre = await navigator.wakeLock.request('screen'); s.addEventListener('release', () => { if (sperre === s) sperre = null; }); } catch { sperre = null; }     // z. B. Stromsparmodus
}
export function wachHalten() { an = true; holen(); }
// zurueck(sekunden) wird gerufen, wenn die Seite nach einer Pause wieder sichtbar ist (Tab gewechselt, iPad gesperrt)
export function beiRueckkehr(zurueck) {
  document.addEventListener('visibilitychange', () => { if (document.hidden) { weg = Date.now(); return; } holen(); if (weg) zurueck((Date.now() - weg) / 1000); weg = 0; });
  addEventListener('pointerdown', holen, { passive: true });
}
