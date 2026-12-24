// Manche Handy-Browser lassen das Bild nach dem Schließen der Tastatur verschoben stehen: Anzeigen oben liegen dann außerhalb des Bildschirms.
// Hier wird geprüft, welcher Ausschnitt wirklich zu sehen ist; weicht er im Spiel dauerhaft ab, wird die ganze Seite auf diesen Ausschnitt gelegt.
const S = { fit: false, w: 0, h: 0, y: 0, seit: 0 };
export const breite = () => S.fit ? S.w : innerWidth, hoehe = () => S.fit ? S.h : innerHeight, versatz = () => S.fit ? S.y : 0;

function pruefe() {
  const v = window.visualViewport, b = document.body, a = document.activeElement; if (!v) return;
  const tippt = a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName), schief = b.classList.contains('ingame') && !tippt && v.scale < 1.02 && (v.offsetTop > 20 || innerHeight - v.height > 60);
  if (!schief) { S.seit = 0; if (S.fit) { S.fit = false; b.style.cssText = ''; dispatchEvent(new Event('ur-sicht')); } return; }
  const now = performance.now(); if (!S.seit) S.seit = now; if (!S.fit && now - S.seit < 350) return;        // kurze Übergänge (Tastatur fährt ein) abwarten
  const w = Math.round(v.width), h = Math.round(v.height), y = Math.round(v.pageTop);
  if (S.fit && S.w === w && S.h === h && S.y === y) return;
  Object.assign(S, { fit: true, w, h, y }); b.style.cssText = `position:absolute;left:0;top:${y}px;width:${w}px;height:${h}px;transform:translateZ(0);overflow:hidden`; dispatchEvent(new Event('ur-sicht'));      // transform: „fixed“ richtet sich dann nach body statt nach dem Browserfenster
}
export function tastaturZu() { const a = document.activeElement; if (a && a !== document.body) a.blur?.(); scrollTo(0, 0); }      // vor dem Spielstart: Tastatur schließen, Seite nach oben
export function startSicht() { setInterval(pruefe, 400); window.visualViewport?.addEventListener('resize', pruefe); window.visualViewport?.addEventListener('scroll', pruefe); }
