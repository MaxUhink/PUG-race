// Karte laden. Reihenfolge: echte map_data.json (vom Server/GitHub) -> Zwischenspeicher im Browser -> live von OpenStreetMap -> Demo.
// So funktioniert das Spiel auch ohne Node/Installation: Der Browser kann die OSM-Daten selbst abrufen.
import { OVERPASS_URL, buildQuery, convert, fetchOverpass } from '../shared/osm.mjs';

const KEY = 'ustinov-map-v1';
export async function loadMap(setStatus) {
  const hol = async (datei, warum) => { for (let i = 0; i < 2; i++) { try { const a = await fetch(datei, { cache: 'no-cache' }); return a.ok ? await a.json() : undefined; } catch (e) { if (i) console.warn(datei + ' nicht lesbar' + warum, e); } } };
  // alles gleichzeitig holen (nacheinander kostet im Schul-WLAN je Datei eine Wartezeit)
  const [r, places, facades, b3d, objekte] = await Promise.all([loadMapRaw(setStatus), hol('places.json', ''), hol('facades.json', ''), hol('buildings3d.json', ' (Häuser werden geschätzt)'), hol('objekte.json', '')]);
  if (places) r.map.places = places; if (facades) r.map.facades = facades; if (b3d) r.map.b3d = b3d; if (objekte) r.map.objekte = objekte;      // objekte: eigene Blender-Objekte
  return r;
}
async function loadMapRaw(setStatus) {
  const q = new URLSearchParams(location.search);
  if (q.has('reload')) { try { localStorage.removeItem(KEY); } catch {} }
  let demo = null;
  try {
    const r = await fetch('map_data.json', { cache: 'no-cache' });
    if (r.ok) { const m = await r.json(); if (!m.meta?.synthetic) return { map: m, source: 'map_data.json' }; demo = m; }
  } catch (e) { console.warn('map_data.json nicht lesbar', e); }
  if (q.has('demo') && demo) return { map: demo, source: 'Demo' };
  try {
    const c = localStorage.getItem(KEY);
    if (c) { const m = JSON.parse(c); if (m?.ways?.length) return { map: m, source: 'Zwischenspeicher' }; }
  } catch {}
  try {
    setStatus('Lade Karte von OpenStreetMap …');
    const m = convert(await fetchOverpass(OVERPASS_URL, buildQuery(), 2));
    if (m.ways.length) { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch {} return { map: m, source: 'OpenStreetMap (live)' }; }
  } catch (e) { console.warn('Overpass im Browser nicht erreichbar', e); }
  if (demo) return { map: demo, source: 'Demo', note: 'Echte Karte nicht erreichbar – Demo-Karte.' };
  throw new Error('Keine Karte gefunden (map_data.json fehlt und OpenStreetMap ist nicht erreichbar).');
}
