// Fantômes, records, chronos à plusieurs, championnats, démolition, fichier de sauvegarde.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../js/modes.js';
import { Recorder, Ghost, encode, decode } from '../js/ghost.js';
import { exportAll, readAll, vault, mergePro } from '../js/save.js';
import { newCareer } from '../js/career.js';
import { TRACKS, ARENAS } from '../js/data/tracks.js';
import { PLACES, placeById, placesOf } from '../js/data/places.js';
import { DRIVERS } from '../js/data/drivers.js';
import { CARS, carStats } from '../js/data/cars.js';
import { ALL, racerById, raceStats, PTS_GP } from '../js/data/race.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { Race } from '../js/sim.js';
import { rng } from '../js/util.js';
import { ordreC } from '../js/coupe.js';

const H = 1 / 120, build = (id) => { const d = placeById(id); return (d.big ? buildBig : buildTrack)(d); };
const solo = (T, car, laps, skill = 0.95) => { const c = racerById(car), r = new Race(T, [{ isPlayer: true, auto: true, name: 'x', did: 'me', color: '#fff', car: c, up: {}, stats: raceStats(c, {}, !!T.big), skill }], { mode: 'chrono', laps, countdown: 0, rubber: 0 }), rec = new Recorder(r.player); while (!(r.player.finished && rec.done) && r.time < 900) { r.step(H); rec.step(r.time, H); r.events.length = 0; } return [r, rec]; };

test('un fantôme rejoue la course au centième près', () => {
  for (const [id, car] of [['bois', 'rs'], ['monza', 'mono']]) {
    const T = build(id), [r, rec] = solo(T, car, 2), p = r.player, g = new Ghost(rec.race(), T); assert.ok(p.finished && g.ok);
    assert.ok(Math.abs(g.timeAt(2 * T.len - 0.3) - p.finishTime) < 0.06, `${id} : ${g.timeAt(2 * T.len - 0.3)} / ${p.finishTime}`);
    const l = new Ghost(rec.lap(p.laps[0], p.laps[0] + p.laps[1]), T); assert.ok(l.ok && Math.abs(l.timeAt(T.len - 0.3) - p.laps[1]) < 0.06, `${id} : tour`);
    const m = l.at(p.laps[1] / 2); assert.ok(m.on && T.wallAt(m.x, m.y) < 0);
  }
  assert.equal(decode('n\'importe quoi'), null); assert.equal(decode(null), null); const e = decode(encode([0, 1, 2], [0, 0, 0], [0, 0, 0], 0)); assert.equal(e.n, 3);
});
test('records par circuit, sens, voiture et préparation', () => {
  const p = M.newPro(), o = { track: 'spa', reverse: false, car: 'mono', tuned: false, laps: 3 }; let r = M.putRecord(p, o, { time: 300, best: 98, name: 'Léa' }); assert.ok(r.lap && r.race); r = M.putRecord(p, o, { time: 301, best: 97, name: 'Max' }); assert.ok(r.lap && !r.race); assert.equal(r.lap.by, 'Léa');
  assert.equal(M.recOf(p, o).race[3].n, 'Léa'); assert.equal(M.recOf(p, { ...o, reverse: true }).lap, null); assert.equal(M.recOf(p, { ...o, tuned: true }).lap, null); r = M.putRecord(p, o, { time: null, best: 96, name: 'Max' }); assert.ok(r.lap && !r.race);
  const q = M.sanitizePro(JSON.parse(JSON.stringify(p))); assert.deepEqual(q.rec, p.rec); assert.ok(M.sanitizePro(null).cash > 0); assert.ok(M.sanitizePro({ rec: { 'nulle|n|part|o': {} }, champ: { car: 'x' }, tunes: { mono: { engine: 99 } } }).tunes.mono.engine <= 5);
});
test('contre-la-montre à quatre, en championnat', () => {
  const c = M.newChrono({ car: 'mono', tuned: false, laps: 3, places: ['spa', 'monza'], players: ['A', 'B', '', 'D'] }); assert.equal(c.players[2].name, 'Joueur 3'); assert.equal(c.bots.length, 0);
  [90, 80, null, 85].forEach((t, i) => { c.turn = ordreC(c).indexOf(i); M.putRun(c, { time: t, best: t ? t / 3 : 31 }); }); const t = M.roundTable(c); assert.deepEqual(t.map((e) => e.name), ['B', 'D', 'A', 'Joueur 3']); assert.deepEqual(t.map((e) => e.pts), [25, 18, 15, 0]);
  c.turn = ordreC(c).indexOf(0); M.putRun(c, { time: 95, best: 29 }); assert.equal(c.results[0][0].time, 90); assert.equal(c.results[0][0].best, 29);
  c.round = c.ord = 1; [70, 71, 72, 73].forEach((q, i) => { c.turn = ordreC(c).indexOf(i); M.putRun(c, { time: q, best: q / 3 }); }); assert.deepEqual(M.chronoTable(c).map((e) => [e.name, e.pts]), [['B', 43], ['A', 40], ['D', 30], ['Joueur 3', 15]]); assert.ok(M.sanitizePro({ chrono: c }).chrono);
  const s = M.newChrono({ car: 'mono', laps: 3, places: ['spa', 'monza'], players: ['Moi'], seed: 9 }); assert.equal(s.bots.length, 7); const b = M.botTimes(s, 90); assert.ok(b.every((q) => q.time > 260 && q.time < 330));
});
test('championnat : calendriers, plateau, points, primes', () => {
  assert.equal(M.calPlaces('f1').length, 24); assert.ok(M.calPlaces('court').length >= 16); assert.ok(M.calPlaces('legende').length > 15); for (const q of M.CALENDARS) for (const id of M.calPlaces(q.id, 6)) assert.ok(placeById(id));
  const p = M.newPro(), c = M.newChamp({ cal: 'f1', car: 'mono', places: M.calPlaces('f1', 4), laps: 3, size: 16, me: 'Moi', seed: 5 }); assert.equal(c.field.length, 15); const E = M.pureField(p, { car: 'mono', track: c.places[0], champ: c, seed: 3 }); assert.equal(E.length, 15); assert.equal(new Set(E.map((e) => e.did)).size, 15); assert.ok(E.every((e) => c.field.some((f) => f.id === e.did)));
  const order = ['me', ...c.field.map((f) => f.id)]; for (let i = 0; i < 4; i++) assert.equal(M.champResult(c, order), i === 3); const T = M.champTable(c); assert.ok(T[0].me && T[0].pts === 4 * PTS_GP[0] && T[0].wins === 4); assert.ok(M.sanitizePro({ champ: c }).champ);
  assert.ok(M.prize(1, 12, 20) > M.prize(2, 12, 20)); assert.ok(M.prize(1, 12, 60) > M.prize(1, 12, 5)); const cash = p.cash; assert.ok(M.buyTune(p, 'mono', 'engine')); assert.ok(p.cash < cash && M.tuneOf(p, 'mono').engine === 1); p.cash = 0; assert.ok(!M.buyTune(p, 'mono', 'engine'));
});
test('le fichier de sauvegarde se relit à l\'identique', async () => {
  const p = M.newPro(), c = newCareer({ name: 'Zoé', color: '#d9280f', color2: '#f3efe6', pattern: 'bandes', num: 7 }, 1), o = { track: 'bois', reverse: false, car: 'rs', tuned: false, laps: 3 }; M.putRecord(p, o, { time: 111, best: 36, name: 'Zoé' }); const g = encode([0, 1, 2, 3], [0, 1, 2, 3], [0, 0, 0, 0], 0); await vault.put(M.ghostKey(o, 0), g); await vault.put(M.ghostKey(o, 3), g);
  const s = await exportAll(c, p, { music: 0.4 }), d = readAll(s); assert.equal(d.career.name, 'Zoé'); assert.deepEqual(d.pro.rec, p.rec); assert.equal(Object.keys(d.ghosts).length, 2); assert.equal(d.ghosts[M.ghostKey(o, 3)], g);
  for (const bad of ['', '{', '[]', '{"jeu":"autre"}', 'null', '{"jeu":"Ferraille Royale","format":9}']) assert.equal(readAll(bad), null); const n = readAll('{"jeu":"Ferraille Royale","format":2}'); assert.ok(n && n.career === null && n.pro.cash > 0);
  const q = M.newPro(); q.t = p.t + 5; M.putRecord(q, o, { time: 120, best: 35, name: 'Moi' }); const m = mergePro(p, q); assert.equal(m.rec[M.recKey(o)].race[3].t, 111); assert.equal(m.rec[M.recKey(o)].lap.t, 35);
});
test('démolition : un seul survivant, partout, avec ou sans armes', () => {
  const R = rng(4), go = (id, n, arms) => { const T = buildTrack(placeById(id)), L = M.derbyField(n, R).map((d, i) => { const car = CARS[R.int(1, 4)], up = { engine: 2, tires: 2, armor: 2, gun: arms ? 1 : 0 }; return { did: d.id, name: d.name, color: d.color, car, up, stats: carStats(car, up), skill: d.skill, aggr: d.aggr ?? 0.5, slot: i }; }); const r = new Race(T, L, { mode: 'derby', seed: n, unarmed: !arms, bonus: true }); while (!r.over && r.time < 400) { r.step(H); r.events.length = 0; } assert.ok(r.over, `${id} : pas de fin`); assert.equal(r.cars.filter((c) => !c.dead).length, 1, id); assert.equal(r.order[0].dead, false); assert.ok(r.cars.every((c) => Number.isFinite(c.x) && T.wallAt(c.x, c.y) < 2.5), id); return r.time; };
  for (const a of ARENAS) go(a.id, 8, a.id !== 'cuve'); go('port', 6, false); go('champ', 16, true);
});
test('les seize circuits courts et les lieux sont complets', () => {
  assert.equal(TRACKS.length, 16); assert.equal(new Set(PLACES.map((p) => p.id)).size, PLACES.length); for (const p of PLACES) assert.ok(p.name && p.blurb && p.theme, p.id); assert.equal(placesOf('arene').length, 6);
  for (const t of TRACKS.slice(8)) { const T = buildTrack(t), L = DRIVERS.slice(0, 6).map((d, i) => { const up = { engine: 2, tires: 2 }; return { did: d.id, name: d.name, color: d.color, car: CARS[3], up, stats: carStats(CARS[3], up), skill: d.skill, aggr: 0.2, slot: i }; }), r = new Race(T, L, { mode: 'course', laps: 2, countdown: 0, seed: 3 }); let n = 0; while (!r.over && r.time < 300) { r.step(H); for (const e of r.events) if (e.type === 'reset') n++; r.events.length = 0; } assert.ok(r.cars.every((c) => c.finished), t.id); assert.ok(n < 4, `${t.id} : ${n} remises en piste`); }
  assert.ok(ALL.length >= 22);
});

test('chaque genre de terrain a sa caméra, et football et quilles montrent tout par défaut', async () => {
  const { camCle } = await import('../js/util.js'), { DEFAULTS } = await import('../js/save.js'), { camsDe, CAMS } = await import('../js/ui.js'), { placeById } = await import('../js/data/places.js');
  assert.equal(camCle(placeById('stade')), 'camFoot'); assert.equal(camCle(placeById('bowling')), 'camQuil'); assert.equal(camCle(placeById('tarmac')), 'camera'); assert.equal(camCle({ big: true }), 'camBig');
  for (const k of ['camFoot', 'camQuil']) { assert.equal(DEFAULTS[k], 3); assert.ok(camsDe(k).some((q) => q[0] === 3) && camsDe(k).every((q) => q[0] !== 4)); } for (const k of ['camera', 'camBig']) assert.ok(camsDe(k).every((q) => q[0] !== 3) && camsDe(k).some((q) => q[0] === 4) && camsDe(k).some((q) => q[0] === DEFAULTS[k]));
});

test('caméras : la vue derrière en hauteur s\'ajoute là où l\'autre est au ras de la route, et nulle part en double', async () => {
  const { camsDe, camDe } = await import('../js/ui.js'), ids = (k, b) => camsDe(k, b).map((q) => q[0]);
  assert.deepEqual(ids('camBig'), [0, 1, 2, 4, 5]); assert.deepEqual(ids('camBig', true), [0, 1, 2, 6, 4, 5]); assert.deepEqual(ids('camera', true), [0, 1, 2, 6, 4, 5]); assert.deepEqual(ids('camFoot', true), [3, 0, 1, 2, 6]);
  for (const k of ['camElec', 'camTable', 'camSel']) assert.deepEqual(ids(k, true), ids(k), k); assert.equal(camDe('camBig', { camBig: 6 }), 2); assert.equal(camDe('camBig', { camBig: 6 }, true), 6); assert.equal(camDe('camera', { camera: 1 }), 1);
  for (const k of ['camera', 'camBig', 'camFoot', 'camQuil', 'camDrag', 'camSport', 'camArene', 'camElec', 'camTable', 'camSel']) for (const b of [false, true]) for (let v = 0; v < 7; v++) { const L = ids(k, b), d = camDe(k, { [k]: v }, b); assert.ok(v !== 6 || L.includes(d) || !L.includes(2), `${k} ${b} ${v}`); assert.equal(new Set(L).size, L.length); }
});
