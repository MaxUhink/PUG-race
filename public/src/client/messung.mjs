// Misst während der Fahrt, wie flüssig das Spiel läuft, und meldet es alle paar Sekunden an die Lehrkraft-Seite.
// Übertragen werden nur: Bilder/s, Zahl der Ruckler, Grafikstufe, Gerätetyp und Bildschirmgröße. Nichts wird dauerhaft gespeichert.
export const STUFE = ['Hoch', 'Mittel', 'Sparsam', 'Minimal', '2D'];
export function geraet(ua = navigator.userAgent, tp = navigator.maxTouchPoints || 0) {
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && tp > 1)) return 'iPad';      // iPadOS gibt sich als Mac aus
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Android-Handy' : 'Android-Tablet';
  if (/CrOS/.test(ua)) return 'Chromebook';
  return /Windows/.test(ua) ? 'Windows-PC' : /Mac/.test(ua) ? 'Mac' : 'anderes Gerät';
}
export function createMessung(send, stufe, alle = 8000) {
  let t0 = 0, n = 0, ruck = 0, last = 0;
  const neu = now => { t0 = now; n = ruck = 0; };
  return function bild(now, aktiv) {
    const dt = now - last; last = now;
    if (!aktiv || document.hidden || dt > 3000) return neu(now);          // Pausen, Tabwechsel, Countdown zählen nicht
    if (!t0) return neu(now);
    n++; if (dt > 100) ruck++;
    if (now - t0 < alle) return;
    const s = window.screen || {};
    send({ t: 'perf', f: Math.round(n * 1000 / (now - t0)), r: ruck, q: stufe(), d: geraet(), w: Math.max(s.width || 0, s.height || 0), h: Math.min(s.width || 0, s.height || 0) }); neu(now);
  };
}
