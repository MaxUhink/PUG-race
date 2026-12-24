// Seite der Lehrkraft (host.html): Anmeldung, Rennleitung, Tafelansicht, Siegerehrung.
import './speicher.mjs';                                  // muss zuerst kommen
import { showPodium, fmtTime } from './podium.mjs';
import { createNet } from './net.mjs';
import { KINDS } from './vehicles.mjs';
import { createAudio } from './audio.mjs';
import { loadMap } from './mapsource.mjs';
import { buildWorld } from '../shared/world.mjs';
import { buildCourse } from '../shared/course.mjs';
import { courseConfig } from '../shared/config.mjs';
import { placeBoxes } from '../shared/items.mjs';
import { createRenderer } from './render.mjs';
import { STUFE } from './messung.mjs';
import { wachHalten, beiRueckkehr } from './wach.mjs';
import { createRenderer3D, webglOK, tooSlow, setQuality } from './render3d.mjs';
import { buildArena } from '../shared/arena.mjs';
const W3D = webglOK(); let USE3D = W3D && localStorage.getItem('ur-tv2d') !== '1';
function setTv(d3) { USE3D = d3 && W3D; try { localStorage.setItem('ur-tv2d', USE3D ? '0' : '1'); } catch {} setQuality('auto'); $('tvDim').textContent = USE3D ? '2D' : '3D'; const alt = tv; tv = null; const t = getTv(); if (t && alt) t.cars = alt.cars; }
const audio = createAudio();
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let net, authed = false, lobby = null, pod = null;
let schluessel = sessionStorage.getItem('ur-hostkey') || '';      // nach der Anmeldung vom Server: Wiederverbinden klappt damit auch, wenn jemand die Anmeldung mit falschen Passwörtern sperrt
const html = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };      // Anzeige nur anfassen, wenn sich etwas ändert (15 Meldungen je Sekunde)
$('pw').value = sessionStorage.getItem('ur-hostpw') || '';
$('link').textContent = location.origin + '/';
fetch('version.json', { cache: 'no-cache' }).then(r => r.json()).then(v => { document.getElementById('fassung').textContent = 'Fassung ' + v.commit; }).catch(() => {});
const login = () => { $('loginErr').textContent = ''; net.send({ t: 'host', pass: $('pw').value, key: schluessel || undefined }); };
net = createNet(m => {
  switch (m.t) {
    case 'hostdenied': authed = false; schluessel = ''; sessionStorage.removeItem('ur-hostkey'); $('loginErr').textContent = m.locked ? `Zu viele Fehlversuche – bitte ${m.locked} s warten.` : 'Passwort falsch.'; $('login').classList.remove('hidden'); $('main').classList.add('hidden'); break;
    case 'hostok': authed = true; wachHalten(); sessionStorage.setItem('ur-hostpw', $('pw').value); if (m.key) sessionStorage.setItem('ur-hostkey', schluessel = m.key); $('err').textContent = ''; $('login').classList.add('hidden'); if (!tvOn) $('main').classList.remove('hidden');   // Neu verbunden mitten im Rennen: Tafelansicht nicht verdecken
      $('course').innerHTML = m.courses.map(c => `<option value="${c.id}">${esc(c.label)}</option>`).join(''); break;
    case 'lobby': lobby = m; draw(); prepare(); if (m.phase === 'lobby' || m.phase === 'finished') hideTv(); break;
    case 'perf': drawPerf(m.list); break;
    case 's': tvState(m); if (!tvOn) drawLive(m); break;
    case 'results': hideTv(); pod?.stop(); audio.stopMusic(); if (m.soccer || m.list?.some(e => e.finished)) audio.playMusic();
      try { pod = showPodium($('podium'), m, null, '<button id="backBtn" class="btn grey">Neue Runde – zurück zur Lobby</button>', () => audio.reveal()); } catch (e) { console.error(e); }
      { const bb = document.getElementById('backBtn'); if (bb) bb.onclick = () => net.send({ t: 'lobby' }); } break;
    case 'tolobby': pod?.stop(); pod = null; audio.stopMusic(); hideTv(); break;
    case 'error': $('err').textContent = m.msg; break;
  }
}, st => { $('conn').classList.toggle('hidden', st !== 'reconnecting'); if (st === 'open' && $('pw').value && sessionStorage.getItem('ur-hostpw')) login(); if (st === 'failed') $('loginErr').textContent = 'Server nicht erreichbar.'; });
beiRueckkehr(sek => { if (authed && sek > 15) net.reconnect(); });
$('loginBtn').onclick = login; $('pw').onkeydown = e => { if (e.key === 'Enter') login(); };
let perf = [];
const ampel = e => e.f >= 28 ? '🟢' : e.f >= 18 ? '🟡' : '🔴', groesse = e => e.w ? ` ${e.w}×${e.h}` : '';
function drawPerf(l) {
  perf = [...l].sort((a, b) => a.f - b.f); $('perfBox').classList.toggle('hidden', !perf.length);
  const n = c => perf.filter(e => ampel(e) === c).length; $('perfSum').textContent = ['🟢', '🟡', '🔴'].filter(c => n(c)).map(c => c + ' ' + n(c)).join('  ');
  $('perfList').innerHTML = '<table class="perf"><tr><th></th><th>Name</th><th>Gerät</th><th>Grafik</th><th>Bilder/s</th><th>Ruckler</th></tr>' + perf.map(e => `<tr><td>${ampel(e)}</td><td>${esc(e.name)}</td><td>${esc(e.d)}<small>${groesse(e)}</small></td><td>${STUFE[e.q]}</td><td>${e.f}<small> (min. ${e.min})</small></td><td>${e.r}</td></tr>`).join('') + '</table>';
}
$('perfCopy').onclick = async () => {
  const t = 'Ustinov-Rennen, Messung ' + new Date().toLocaleString('de-DE') + '\n' + perf.map(e => `${e.d}${groesse(e)} | ${STUFE[e.q]} | ${e.f} Bilder/s (min. ${e.min}) | ${e.r} Ruckler`).join('\n');
  try { await navigator.clipboard.writeText(t); $('perfCopy').textContent = '✓ kopiert'; } catch { prompt('Text markieren und kopieren:', t); }
  setTimeout(() => ($('perfCopy').textContent = 'Liste kopieren (ohne Namen)'), 2500);
};
function draw() {
  const m = lobby, inLobby = m.phase === 'lobby', soccer = m.settings.mode === 'soccer', teams = soccer || (m.settings.mode === 'race' && (!!m.settings.teamRace || !!m.settings.relay)), TK = (m.teams || []).map(t => t.k), TC = Object.fromEntries((m.teams || []).map(t => [t.k, t]));
  const da = m.players.filter(p => p.on).length; $('cnt').textContent = da;
  $('plist').innerHTML = m.players.map(p => `<li class="${p.on ? '' : 'off'}"><span class="dot" style="background:${p.color}"></span><span style="flex:1;overflow:hidden;text-overflow:ellipsis">${KINDS[p.kind]?.icon || ''} ${esc(p.name)}</span>${teams ? `<button class="btn small grey" data-tm="${p.id}" title="Team wechseln (tippen = nächstes Team)" style="min-width:34px"><span class="dot" style="display:inline-block;margin:0;background:${TC[p.team]?.color || '#fff'}"></span></button>` : ''}<button class="btn small grey" data-r="${p.id}" title="Umbenennen">✏️</button><button class="btn small red" data-k="${p.id}" title="Entfernen">✕</button></li>`).join('');
  $('plist').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const p = m.players.find(x => x.id === +b.dataset.k); if (confirm(`${p?.name || 'Spieler'} entfernen?`)) net.send({ t: 'kick', id: +b.dataset.k }); });
  $('plist').querySelectorAll('[data-tm]').forEach(b => b.onclick = () => { const p = m.players.find(x => x.id === +b.dataset.tm); net.send({ t: 'setteam', id: p.id, team: TK[(TK.indexOf(p.team) + 1) % TK.length] }); });
  if (inLobby) {
    const st = m.settings; $('mode').value = st.mode; $('soccerSet').classList.toggle('hidden', st.mode !== 'soccer'); $('raceSet').classList.toggle('hidden', st.mode !== 'race');
    $('teamMode').value = st.teamMode; $('teamMode2').value = st.teamMode; $('teamRaceSet').classList.toggle('hidden', !(st.mode === 'race' && (st.teamRace || st.relay))); if (document.activeElement !== $('teamRace')) $('teamRace').checked = !!st.teamRace;
    if (document.activeElement !== $('relay')) $('relay').checked = !!st.relay; $('relaySize').value = String(st.relaySize || 'auto'); $('relaySizeBox').classList.toggle('hidden', !st.relay);
    $('relayInfo').textContent = st.relay ? `${(m.teams || []).length} Teams (${(m.teams || []).map(t => t.name).join(', ')}), je ca. ${m.relaySize} Personen. Die Strecke wird in ${Math.max(1, ...(m.teams || []).map(t => m.players.filter(p => p.team === t.k).length))} gleich lange Teile geteilt; kleinere Teams: eine Person fährt zwei Teile.` : ''; $('endType').value = st.endType; if (document.activeElement !== $('endValue')) $('endValue').value = st.endValue;
    $('endLbl').textContent = st.endType === 'zeit' ? 'Minuten' : 'Tore'; $('startBtn').textContent = st.mode === 'soccer' ? 'Anpfiff!' : st.mode === 'practice' ? 'Übungsplatz öffnen' : 'Rennen starten';
  }
  document.querySelectorAll('.fxb[data-fx="rockets"]').forEach(b => b.classList.toggle('hidden', m.settings.mode !== 'race'));
  document.querySelectorAll('.ballb').forEach(b => b.classList.toggle('hidden', m.settings.mode !== 'soccer'));
  $('plist').querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const p = m.players.find(x => x.id === +b.dataset.r); const n = prompt('Neuer Name (max. 14 Zeichen):', p?.name || ''); if (n && n.trim()) net.send({ t: 'rename', id: +b.dataset.r, name: n.trim() }); });
  const tot = (m.total || []).filter(t => t.races > 0);
  $('totBox').classList.toggle('hidden', !tot.length); $('totN').textContent = m.raceCount || 0;
  $('totList').innerHTML = '<table class="board"><tr><th>#</th><th>Fahrer</th><th>Punkte</th><th>Siege</th><th>Rennen</th></tr>' + tot.map((t, i) => `<tr><td>${i + 1}.</td><td><span class="dot" style="display:inline-block;background:${t.color};vertical-align:middle"></span> ${KINDS[t.kind]?.icon || ''} ${esc(t.name)}</td><td><b>${t.points}</b></td><td>${t.wins}</td><td>${t.races}</td></tr>`).join('') + '</table>';
  if (document.activeElement !== $('grid')) $('grid').checked = !!m.settings.grid;
  if (inLobby) { $('spd').value = String(m.settings.speed || 100); $('coll').value = m.settings.collide === false ? '0' : '1'; $('obst').value = m.settings.obstacles || 'mittel'; $('itm').value = m.settings.items || 'mittel'; }
  const says = m.players.filter(p => p.say);
  $('sayBox').classList.toggle('hidden', !says.length); $('sayPend').textContent = says.filter(p => !p.sayOk).length;
  $('sayList').innerHTML = says.map(p => `<li><span class="dot" style="background:${p.color}"></span><b>${esc(p.name)}:</b><span class="txt">„${esc(p.say)}“</span>${p.sayOk ? '<span class="okd">✓ frei</span>' : `<span class="pend">wartet</span><button class="btn small" data-sok="${p.id}">✓</button>`}<button class="btn small red" data-sdel="${p.id}" title="Löschen">✕</button></li>`).join('');
  $('sayList').querySelectorAll('[data-sok]').forEach(b => b.onclick = () => net.send({ t: 'say', id: +b.dataset.sok, ok: true }));
  $('sayList').querySelectorAll('[data-sdel]').forEach(b => b.onclick = () => net.send({ t: 'say', id: +b.dataset.sdel, ok: false }));
  $('setup').classList.toggle('hidden', !inLobby); $('live').classList.toggle('hidden', inLobby);
  const fin = m.phase === 'finished';                    // nach Spielende: derselbe Knopf führt zurück zur Lobby (neue Runde)
  $('endBtn').textContent = fin ? '↩ Neue Runde – zurück zur Lobby' : (soccer ? 'Spiel jetzt beenden' : m.settings.mode === 'practice' ? 'Übungsplatz beenden' : 'Rennen jetzt beenden');
  $('endBtn').classList.toggle('red', !fin); $('endBtn').classList.toggle('grey', fin);
  if (inLobby && document.activeElement !== $('laps')) { $('course').value = m.settings.course; $('laps').value = m.settings.laps; }
  $('startBtn').disabled = !da;
  $('startInfo').textContent = da ? `${da} Fahrer bereit.` : 'Noch niemand in der Lobby.';
}
const sendSetup = () => net.send({ t: 'setup', course: $('course').value, laps: +$('laps').value, grid: $('grid').checked, obstacles: $('obst').value, items: $('itm').value, speed: +$('spd').value, collide: $('coll').value === '1',
  mode: $('mode').value, teamRace: $('teamRace').checked, relay: $('relay').checked, relaySize: $('relaySize').value, teamMode: $('mode').value === 'soccer' ? $('teamMode').value : $('teamMode2').value, endType: $('endType').value, endValue: +$('endValue').value });
for (const id of ['spd', 'coll', 'mode', 'teamMode', 'teamMode2', 'teamRace', 'relay', 'relaySize', 'endType', 'endValue']) $(id).onchange = sendSetup;
$('teamRace').onchange = () => { if ($('teamRace').checked) $('relay').checked = false; sendSetup(); };      // Team-Rennen und Staffel schließen sich aus
$('relay').onchange = () => { if ($('relay').checked) $('teamRace').checked = false; sendSetup(); };
$('shuffle').onclick = $('shuffle2').onclick = () => net.send({ t: 'shuffle' });
document.querySelectorAll('.ballb').forEach(b => b.onclick = () => net.send({ t: 'ball', d: +b.dataset.b }));
$('obst').onchange = sendSetup; $('itm').onchange = sendSetup; $('sayAll').onclick = () => net.send({ t: 'say', all: true, ok: true });
$('course').onchange = sendSetup; $('laps').onchange = sendSetup; $('grid').onchange = sendSetup;
$('totReset').onclick = () => { if (confirm('Gesamtwertung wirklich auf 0 zurücksetzen?')) net.send({ t: 'resetTotals' }); };
$('startBtn').onclick = () => { sendSetup(); net.send({ t: 'start' }); };
$('endBtn').onclick = () => {
  if (lobby?.phase === 'finished') return net.send({ t: 'lobby' });
  const soccer = lobby?.settings.mode === 'soccer';
  if (confirm(soccer ? 'Spiel jetzt beenden? Es zählt der aktuelle Spielstand.' : 'Rennen jetzt beenden? Wer noch nicht im Ziel ist, wird nach Fortschritt gewertet.')) net.send({ t: 'end' });
};
function drawLive(m) {
  $('liveTitle').textContent = m.ph === 'countdown' ? 'Countdown …' : `Rennen läuft – ${fmtTime(m.time)}`;
  html($('liveBoard'), '<table class="board"><tr><th>#</th><th>Fahrer</th><th>Runde</th><th>Ziel</th></tr>' + (m.board || []).map((b, i) =>
    `<tr style="${b.on ? '' : 'opacity:.45'}"><td>${i + 1}</td><td><span class="dot" style="display:inline-block;background:${b.color};vertical-align:middle"></span> ${KINDS[b.kind]?.icon || ''} ${esc(b.name)}</td><td>${b.fin ? '–' : (b.lap + 1)}</td><td>${b.fin ? '🏁 ' + fmtTime(b.fin.time) : ''}</td></tr>`).join('') + '</table>');
}

// ---- Tafelansicht: ganze Strecke von oben, Live-Positionen
let mapData = null, karte = null, built = new Map(), tv = null, liveM = null, tvOn = false, tvHidden = false;
async function prepare() {
  if (!mapData) { try { mapData = (await (karte ||= loadMap(() => {}))).map; } catch (e) { karte = null; $('err').textContent = 'Karte nicht ladbar: ' + e.message; return; } }      // karte: läuft nur einmal, auch wenn 30 Kinder gleichzeitig beitreten
  const st = lobby?.settings, id = st && tvKey(st); if (!st || built.has(id) || (!mapData && st.mode === 'race')) return;
  built.set(id, null);
  setTimeout(() => {
    if (st.mode !== 'race') { const { world, course } = buildArena(st.mode); course.world = world; course.boxes = placeBoxes(course, world); built.set(id, course); return; }
    try { const world = buildWorld(mapData), course = buildCourse(world, { ...courseConfig(st.course), obstacles: st.obstacles }); course.world = world; course.boxes = placeBoxes(course, world, st.items); built.set(id, course); }
    catch (e) { built.delete(id); $('err').textContent = 'Strecke nicht baubar: ' + e.message; }
  }, 30);
}
const tvKey = st => st.mode === 'race' ? `${st.course}:${st.obstacles}:${st.items}` : 'arena:' + st.mode;
function getTv() {
  const st = lobby?.settings, id = st && tvKey(st), course = built.get(id);
  if (!course) return null;
  if (!tv || tv.id !== id) {
    const r3 = USE3D, r = r3 ? (course.tv3 ||= createRenderer3D($('tvmap3d'), course.world, course)) : (course.tv2 ||= createRenderer($('tvmap'), course.world, course));   // 3D-Tafel (ohne WebGL: 2D)
    $('tvmap3d').classList.toggle('hidden', !r3); $('tvmap').classList.toggle('hidden', r3);
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const sg of course.route.segs) for (const [x, y] of [[sg.ax, sg.ay], [sg.bx, sg.by]]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    tv = { id, course, r, bb: course.bb || [x0 - 45, y0 - 45, x1 + 45, y1 + 45], cars: new Map(), dummy: { x: 0, y: 0, vx: 0, vy: 0, heading: 0, next: -1, slip: 0, onRoad: false } };
  }
  return tv;
}
let liveAt = 0;
function tvState(m) {
  liveM = m; liveAt = performance.now();
  if (tvHidden && m.ph !== 'countdown') return;
  if (!tvOn) { tvOn = true; $('tv').classList.remove('hidden'); $('main').classList.add('hidden'); requestAnimationFrame(frame); }
  const t = getTv(); if (!t) return;
  { const da = new Set((m.cars || []).map(a => a[0])); for (const id of t.cars.keys()) if (!da.has(id)) t.cars.delete(id); }      // entfernt, gegangen oder aus dem letzten Rennen: kein Geisterauto
  for (const a of m.cars || []) {
    let c = t.cars.get(a[0]);
    const info = (m.board || []).find(b => b.id === a[0]) || {};
    if (!c) { c = { id: a[0], x: a[1], y: a[2], heading: a[3], vx: 0, vy: 0 }; t.cars.set(a[0], c); }
    Object.assign(c, { tx: a[1], ty: a[2], th: a[3], vx: a[4], vy: a[5], flags: a[6] | 0, tAt: performance.now(), name: info.name ?? c.name, color: info.color ?? c.color, kind: info.kind ?? c.kind });
    if (Math.hypot(c.tx - c.x, c.ty - c.y) > 25) { c.x = c.tx; c.y = c.ty; c.heading = c.th; }
  }
  const laps = lobby?.settings?.laps || 1;
  const mode = lobby?.settings?.mode || 'race';
  if (mode !== 'race') {
    const sc = m.score || { r: 0, b: 0 };
    html($('tvTitle'), mode === 'soccer' ? `⚽ <span style="color:#ff6b66">Rot ${sc.r}</span> : <span style="color:#64b5f6">${sc.b} Blau</span>` : '🏟️ Übungsplatz');
    $('tvInfo').textContent = m.ph === 'countdown' ? ' · gleich geht’s los' : mode === 'soccer' ? (m.golden ? ' · GOLDEN GOAL' : m.left != null ? ` · noch ${Math.floor(m.left / 60)}:${String(m.left % 60).padStart(2, '0')}` : ` · bis ${lobby.settings.endValue} Tore`) + ` · ${(m.balls || []).length} ${(m.balls || []).length === 1 ? 'Ball' : 'Bälle'}` : ` · ${fmtTime(m.time)}`;
    const cd = $('tvCount'); cd.classList.toggle('hidden', m.ph !== 'countdown'); if (m.ph === 'countdown') cd.textContent = Math.max(1, Math.ceil(m.cd));
    const grp = tm => (m.board || []).filter(b => (b.team || null) === tm).map(b => `<div class="tvrow"><span class="dot" style="background:${b.color}"></span><span class="tvname">${KINDS[b.kind]?.icon || ''} ${esc(b.name)}</span></div>`).join('');
    html($('tvList'), mode === 'soccer' ? `<div class="tvrow" style="color:#ff6b66">Team Rot</div>${grp('r')}<div class="tvrow" style="color:#64b5f6;margin-top:6px">Team Blau</div>${grp('b')}` : grp(null));
    return;
  }
  html($('tvTitle'), '🏁 Ustinov-Rennen');
  $('tvInfo').textContent = m.ph === 'countdown' ? ' · Start gleich' : ` · ${fmtTime(m.time)} · ${laps} Runden${m.lim != null ? ` · ⏱️ Rennende in ${m.lim} s` : ''}`;
  const cd = $('tvCount'); cd.classList.toggle('hidden', m.ph !== 'countdown'); if (m.ph === 'countdown') cd.textContent = Math.max(1, Math.ceil(m.cd));
  const nb = (m.board || []).length; $('tvList').style.fontSize = `min(19px, 2.4vh, calc((100vh - 150px) / ${Math.max(nb, 1)} * .72))`;
  html($('tvList'), (m.board || []).map((b, i) => `<div class="tvrow" style="${b.on ? '' : 'opacity:.4'}"><span class="tvn">${i + 1}</span><span class="dot" style="background:${b.color}"></span><span class="tvname">${KINDS[b.kind]?.icon || ''} ${esc(b.name)}</span><span class="tvl">${b.fin ? '🏁' : (b.lap + 1) + '/' + laps}</span></div>`).join(''));
}
let lastFrame = 0, bumpUntil = 0;
function frame(ts) {
  if (!tvOn) return;
  requestAnimationFrame(frame);
  const t = getTv(); if (!t || !liveM) return;
  const dt = Math.min((ts - lastFrame) / 1000 || .016, .1); lastFrame = ts; const now = performance.now(), k = Math.min(1, dt * 10);
  for (const c of t.cars.values()) {
    if (c.tx === undefined) continue;
    const age = Math.min((now - c.tAt) / 1000, .4);
    c.x += (c.tx + c.vx * age - c.x) * k; c.y += (c.ty + c.vy * age - c.y) * k;
    let d = c.th - c.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); c.heading += d * k; c.spin = (c.flags & 1) ? (c.spin || 0) + 14 * dt : 0;
  }
  const W = innerWidth, H = innerHeight, top = 46, bot = 60, usableW = W * .78, usableH = H - top - bot;
  const bw = t.bb[2] - t.bb[0], bh = t.bb[3] - t.bb[1], ppm = Math.min(usableW / bw, usableH / bh);
  const cx = (t.bb[0] + t.bb[2]) / 2, cy = (t.bb[1] + t.bb[3]) / 2;
  const view = { ppm, x: cx + (W / 2 - usableW / 2) / ppm, y: cy - (top + usableH / 2 - H / 2) / ppm, labelPx: Math.max(13, Math.min(22, H / 50)), bb: t.r.is3d ? t.bb : undefined, ox: t.r.is3d ? 0.1 : 0 };
  t.dummy.open = new Set((liveM.ob || []).map(o => o[0]));
  const balls = (liveM.balls || []).map(a => ({ id: a[0], x: a[1] + a[3] * Math.min((performance.now() - liveAt) / 1000, .3), y: a[2] + a[4] * Math.min((performance.now() - liveAt) / 1000, .3), carrier: a[5] }));
  const sess = { me: t.dummy, race: { cars: t.cars }, boxes: t.course.boxes, taken: new Set(liveM.bx || []), soon: new Set(liveM.bs || []), bananas: liveM.bn || [], rockets: liveM.rk || [], srk: liveM.srk || [], balls,
    ballPos: b => { const c = b.carrier && t.cars.get(b.carrier); return c ? { x: c.x + Math.cos(c.heading) * 2.9, y: c.y + Math.sin(c.heading) * 2.9 } : b; }, openSet: new Set((liveM.ob || []).map(o => o[0])), bumpT: performance.now() < bumpUntil ? 1 : 0 };
  t.r.render(sess, null, view);
  if (USE3D && tooSlow()) setTv(false);         // Schul-PC ohne Grafikkarte: von selbst auf die flüssige 2D-Tafel
}
function hideTv() { tvOn = false; tvHidden = false; $('tv').classList.add('hidden'); if (authed) $('main').classList.remove('hidden'); if (!$('podium').classList.contains('hidden')) $('main').classList.add('hidden'); }
$('tvShow').onclick = () => { tvHidden = false; if (liveM) tvState(liveM); };
$('tvEnd').onclick = () => $('endBtn').onclick();
$('tvDim').onclick = () => setTv(!USE3D); $('tvDim').textContent = USE3D ? '2D' : '3D'; $('tvDim').classList.toggle('hidden', !W3D);
$('fsBtn').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.(); };
document.querySelectorAll('.fxb').forEach(b => b.onclick = () => {
  net.send({ t: 'fx', k: b.dataset.fx }); if (b.dataset.fx === 'bump') bumpUntil = performance.now() + 3000; b.disabled = true; setTimeout(() => b.disabled = false, 6000);
});
addEventListener('keydown', e => { if (e.key === 'Escape' && tvOn) { tvHidden = true; tvOn = false; $('tv').classList.add('hidden'); $('main').classList.remove('hidden'); } });
