// Fehlerfälle aus dem Schulalltag: WLAN-Aussetzer, Umbenennen, Entfernen, doppelte Tabs, Nachzügler, Schummelwerte
import fs from 'node:fs';
import { Room } from '../server/room.mjs';
import { buildWorld } from '../public/src/shared/world.mjs';
import { TEAM_COLOR } from '../public/src/shared/teams.mjs';
const ok = (c, m) => { console.log((c ? 'OK   ' : 'FEHL ') + m); if (!c) process.exitCode = 1; };
const map = JSON.parse(fs.readFileSync(new URL('../public/map_data.json', import.meta.url), 'utf8'));
const neu = () => {
  const room = new Room(() => buildWorld(map), { hostPassword: 'x' }), conn = () => { const c = { q: [], zu: false, send: m => c.q.push(m), close() { c.zu = true; } }; room.connect(c); return c; };
  const host = conn(); room.message(host, { t: 'host', pass: 'x' });
  return { room, conn, host, join: (name, token, x = {}) => { const c = conn(); room.message(c, { t: 'join', name, token, ...x }); return c; } };
};
const last = (c, t, f = () => true) => [...c.q].reverse().find(m => m.t === t && f(m)), echt = Date.now; let vor = 0; Date.now = () => echt() + vor;

{ // Lobby: Aussetzer
  const { room, host, join } = neu(); room.message(host, { t: 'setup', course: 'kurz', teamRace: true, teamMode: 'lehrer' });
  const a = join('Ali', 't1'), b = join('Bea', 't2'), ida = a.player.id; room.message(host, { t: 'setteam', id: ida, team: 'b' });
  room.disconnect(a); ok(room.players.size === 2 && !last(host, 'lobby').players.find(p => p.id === ida).on, 'Aussetzer in der Lobby: Platz bleibt frei, als „weg“ angezeigt');
  const a2 = join('Ali', 't1'); ok(a2.player.id === ida && a2.player.team === 'b' && a2.player.name === 'Ali', 'Wieder da: gleiche Nummer, gleiches Team, kein „Ali 2“');
  room.disconnect(a2); const a3 = join('ali', 'andererTab'); ok(a3.player.id === ida && a3.player.name.toLowerCase() === 'ali' && room.players.size === 2, 'Tab geschlossen und neu geöffnet: gleicher Name übernimmt den Platz');
  const c = join('Bea', 'fremd'); ok(c.player.name === 'Bea 2' && b.player.name === 'Bea', 'Wer da ist, wird nicht verdrängt: zweite Bea heißt „Bea 2“');
  room.disconnect(a3); vor += 31000; room.tick(0.066); ok(room.players.size === 2 && !last(host, 'lobby').players.some(p => p.name === 'Ali'), 'Nach 30 s ohne Verbindung ist der Platz frei');
  const d = join('Bea', 't2'); ok(b.q.some(m => m.t === 'ersetzt') && b.zu && d.player.name === 'Bea', 'Doppelter Tab: der alte bekommt „ersetzt“ und verbindet sich nicht endlos neu');
}
{ // Teams nach Weggang wieder ausgeglichen
  const { room, host, join } = neu(); room.message(host, { t: 'setup', mode: 'soccer', teamMode: 'zufall' }); const cs = [...Array(8)].map((_, i) => join('P' + i, 'q' + i));
  cs.filter(c => c.player.team === 'r').slice(0, 3).forEach(c => room.disconnect(c)); room.message(host, { t: 'start' });
  const n = room.teamCounts(); ok(n.r + n.b === 5 && Math.abs(n.r - n.b) <= 1, `Drei aus einem Team gegangen: Start mit ${n.r} gegen ${n.b}`);
}
{ // Rennen: Umbenennen, Entfernen, Schummelwerte, Verbindung weg
  const { room, host, join } = neu(); room.message(host, { t: 'setup', course: 'kurz', teamRace: true, teamMode: 'zufall' }); const a = join('Ali', 'a', { color: '#43a047' }), b = join('Bea', 'b'), c = join('Cem', 'c');
  room.message(host, { t: 'start' }); const st = last(a, 'start'); ok(!!st.lauf && st.lauf === room.lauf, 'Start nennt die Kennung des Server-Laufs'); room.tick(4); room.tick(0.1);
  room.message(host, { t: 'rename', id: a.player.id, name: 'Aylin' }); const pi = last(b, 'pinfo').p; ok(pi.name === 'Aylin' && pi.color === TEAM_COLOR[a.player.team], 'Umbenennen im Team-Rennen: Teamfarbe bleibt');
  const car = a.player.car; room.message(a, { t: 'p', x: car.x, y: car.y, h: 'quatsch', vx: 1e9, vy: -1e9 }); ok(Math.abs(car.vx) <= 130 && Math.abs(car.vy) <= 130 && car.heading === 0, `Unmögliches Tempo wird begrenzt (${car.vx}, ${car.vy} m/s)`);
  room.disconnect(b); room.tick(0.066); const f = () => last(a, 's').cars.find(x => x[0] === b.player.id)[6] & 256; const gleich = f(); vor += 3500; room.tick(0.066); ok(!gleich && f(), 'Verbindung weg: nach 3 s ist das Auto kein Hindernis mehr');
  room.message(host, { t: 'kick', id: c.player.id }); room.tick(0.066); ok(last(a, 'weg')?.id === c.player.id && !last(a, 's').cars.some(x => x[0] === c.player.id), 'Entfernen: alle erfahren es, das Auto verschwindet');
  const b2 = join('Bea', 'b'); ok(b2.player.id === b.player?.id || last(b2, 'start')?.rejoin, 'Zurück ins laufende Rennen'); room.message(host, { t: 'lobby' }); ok(room.players.size === 2, 'Zurück in der Lobby sind alle Verbundenen da');
}
{ // Staffel: Nachzügler, wenn schon ein Team oder alle Teams im Ziel sind
  const { room, host, join } = neu(); room.message(host, { t: 'setup', course: 'kurz', laps: 1, relay: true, relaySize: 3, teamMode: 'zufall' }); for (let i = 0; i < 5; i++) join('S' + i, 's' + i); room.message(host, { t: 'start' }); room.tick(4); room.tick(0.1);
  const T = room.relay.teams, ziel = t => { const p = room.players.get(t.active); p.car.finished = { place: 1, time: 60 }; room.relay.finish(t, p); };
  const klein = [...T].sort((x, y) => x.members.length - y.members.length)[0], andere = T.find(t => t !== klein); ziel(klein);
  const n = join('Spät', 'sp'); ok(n.player.team === andere.k && !n.player.car.finished, 'Nachzügler kommt in ein Team, das noch fährt'); ziel(andere); room.tick(0.066); ok(room.phase === 'finished', 'Alle Teams im Ziel: das Rennen endet');
}
{ // Raum voll, Anmeldesperre
  const { room, conn, host, join } = neu(); const cs = [...Array(40)].map((_, i) => join('V' + i, 'v' + i)); ok(last(join('Zuviel', 'z'), 'error')?.msg.includes('voll'), '41. Person: Raum voll'); room.disconnect(cs[0]); ok(!!join('Neu', 'n').player, 'Ein Platz ist frei: wer weg ist, zählt nicht mit');
  const key = last(host, 'hostok').key, x = conn(); for (let i = 0; i < 10; i++) room.message(x, { t: 'host', pass: 'falsch' + i });
  const y = conn(); room.message(y, { t: 'host', pass: 'x' }); ok(last(y, 'hostdenied')?.locked > 0, 'Nach 10 falschen Passwörtern gesperrt'); room.message(y, { t: 'host', pass: 'x', key }); ok(!!last(y, 'hostok'), 'Die schon angemeldete Lehrkraft kommt trotzdem wieder hinein'); const z = conn(); room.message(z, { t: 'host', pass: 'falsch', key: 'geraten' }); ok(!last(z, 'hostok'), 'Eine geratene Kennung hilft nicht');
  room.message(z, { t: 'ping', z: 5 }); ok(last(z, 'pong')?.z === 5, 'Netz-Test bekommt Antwort');
}
{ // Protokoll ohne Namen
  const log = [], room = new Room(() => buildWorld(map), { hostPassword: 'x', log: m => log.push(m) }), conn = () => { const c = { send() {}, close() {} }; room.connect(c); return c; }, h = conn(); room.message(h, { t: 'host', pass: 'x' }); room.message(h, { t: 'setup', course: 'kurz', relay: true, relaySize: 3, teamMode: 'zufall' });
  for (let i = 0; i < 4; i++) room.message(conn(), { t: 'join', name: 'Geheim' + i, token: 'g' + i }); room.message(h, { t: 'start' }); room.tick(4); room.tick(0.1); room.message(conn(), { t: 'join', name: 'Geheim9', token: 'g9' });
  const t = room.relay.teams[0]; room.relay.handover(t, room.players.get(t.active), true); ok(log.length >= 3 && !log.join().includes('Geheim'), 'Serverprotokoll enthält keine Namen');
}
process.exit(process.exitCode || 0);
