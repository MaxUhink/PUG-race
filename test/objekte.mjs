// Eigene Objekte für die Schulwelt: Dateinamen, Grenzen, Einlesen in echter Größe
import fs from 'node:fs';
globalThis.self ??= globalThis;
const THREE = await import('three');
const { leseName, macheName, objektListe, parseObjekt, stelle, MAX_OBJEKTE } = await import('../public/src/client/objekte.mjs');
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FEHL ') + m); if (!c) process.exitCode = 1; };
const a = leseName('tischtennis_64_-22_90.glb'); ok(a?.x === 64 && a.y === -22 && a.dreh === 90 && !a.haus, 'Name mit Stelle und Drehung');
ok(leseName('schul-aula_12.5_-3_-45_haus.glb')?.haus === true, 'Zusatz _haus'); ok(leseName('Bänke_1_2_3.glb'), 'Umlaute erlaubt');
ok(!leseName('bank.glb') && !leseName('bank_1_2_3 (1).glb') && !leseName('../x_1_2_3.glb'), 'falsche Namen werden abgelehnt');
for (const n of ['Meine Bank!.glb', 'tischtennis_64_22_-12.glb', '###.glb', 'Fahrradständer.glb']) { const x = macheName(n, 10.4, -5.6, 45, true), r = leseName(x); ok(r && r.x === 10 && r.y === -6 && r.haus, `${n} -> ${x}`); }
const l = objektListe([{ datei: 'x.glb', bytes: 1 }, { datei: 'gross_1_1_0.glb', bytes: 4e6 }, ...Array.from({ length: 25 }, (_, i) => ({ datei: `b_${i}_0_0.glb`, bytes: 10 }))]);
ok(l.ok.length === MAX_OBJEKTE && l.nein.length === 7, 'Grenzen: Größe, Anzahl, Name'); ok(objektListe(undefined).ok.length === 0, 'ohne Server keine Objekte');
const raw = fs.readFileSync(new URL('../public/models/beispielobjekt.glb', import.meta.url)), M = await parseObjekt(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
ok(Math.abs(M.info.size.x - 2.74) < 0.02 && M.info.size.y < 1, `Beispiel in echter Größe: ${M.info.size.x.toFixed(2)} m, ${M.info.tris} Dreiecke`);
const b = new THREE.Box3().setFromObject(stelle(M.grp, { x: 10, y: 20, dreh: 90 })); ok(Math.abs(b.getCenter(new THREE.Vector3()).x - 10) < 0.05 && Math.abs(b.max.z - b.min.z - 2.74) < 0.03 && b.min.y >= 0, 'steht an der Stelle, gedreht, auf dem Boden');
for (const f of fs.readdirSync(new URL('../public/models/objekte', import.meta.url)).filter(f => /\.glb$/i.test(f))) ok(leseName(f), 'im Spiel: ' + f);
