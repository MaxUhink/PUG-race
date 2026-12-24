// Muss als erstes Modul geladen werden. Manche Schul-iPads verbieten Webseiten das Speichern („Alle Cookies blockieren“): dann wirft schon der Zugriff auf
// localStorage einen Fehler und das Spiel würde nicht starten. Ersatz: ein Speicher, der nur bis zum Schließen der Seite hält.
function ersatz() {
  const m = new Map();
  return { getItem: k => (m.has(String(k)) ? m.get(String(k)) : null), setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: k => { m.delete(String(k)); }, clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } };
}
for (const name of ['localStorage', 'sessionStorage']) {
  try { const s = window[name]; s.setItem('ur-test', '1'); s.removeItem('ur-test'); }
  catch { try { Object.defineProperty(window, name, { value: ersatz(), configurable: true }); } catch { /* dann bleibt es beim Original */ } }
}
