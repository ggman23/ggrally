// Version 8.9 : revoir tous les passages ensemble, les caméras de télé, et le biathlon poursuite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeById } from '../js/data/places.js';
import { racerById, raceStats } from '../js/data/race.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { buildCumul } from '../js/cumul.js';
import { Race } from '../js/sim.js';
import { Ghost, Recorder } from '../js/ghost.js';
import { Revue, etendue, fantomeCalcule, troncons } from '../js/revue.js';
import { ENSEMBLE, retards } from '../js/poursuite.js';
import { arretsBot } from '../js/revoir.js';
import { postes } from '../js/render/tele.js';
import { pasDeTir, ANNEAU, MINUTE } from '../js/biathlon.js';
import { rng } from '../js/util.js';
import * as M from '../js/modes.js';

const piste = (id, reverse = false) => { const p = placeById(id); return p.cumul ? buildCumul(id, reverse) : (p.big ? buildBig : buildTrack)(p, { reverse }); };
const pilote = (T, car, x = {}) => { const c = racerById(car); return { name: 'A', did: 'me', car: c, stats: raceStats(c, {}, !!T.big), skill: 0.92, aggr: 0.4, ...x }; };
// un vrai passage, filmé comme dans le jeu
const passage = (T, car, skill, laps, o = {}) => { const r = new Race(T, [pilote(T, car, { isPlayer: true, skill })], { laps, mode: 'chrono', countdown: 0, rubber: 0, seed: 4, ...o }); r.player.auto = true; const f = new Recorder(r.player), S = []; for (let n = 0; r.time < 900 && n < 240; ) { r.step(1 / 120); f.step(r.time, 1 / 120); r.events.length = 0; if (r.player.finished) n++; else S.push([r.time, r.player.x, r.player.y, r.player.prog]); } return { str: f.race(), time: r.player.finishTime, S, tirs: r.tirs?.S }; };
const revue = (T, car, L, laps, o = {}) => { const r = new Race(T, L.map((q, i) => pilote(T, car, { name: q.nom, did: `j${i}`, slot: i, skill: 0.9 })), { mode: 'chrono', laps, seed: 1, countdown: 0 }); return [r, new Revue(r, L, { laps, ...o })]; };

test('la revue : chacun repasse là où il était, et les écarts sont ceux des chronos', () => {
  for (const [id, car, laps, rev] of [['port', 'mono', 2, false], ['neon', 'clea', 1, true], ['c-vignes', 'clea', 1, false]]) {
    const T = piste(id, rev), A = passage(T, car, 0.95, laps), B = passage(T, car, 0.84, laps), [r, R] = revue(T, car, [{ nom: 'A', ...A }, { nom: 'B', ...B }], laps);
    assert.ok(R.P.every((p) => Math.abs(p.raw - p.time) < 0.005), `${id} : le chrono officiel`); let pire = 0; while (!R.fini) { r.step(1 / 30); for (const [i, q] of [[0, A], [1, B]]) { const e = q.S[Math.round(R.t * 120) - 1]; if (e && e[0] > 1) pire = Math.max(pire, Math.hypot(r.cars[i].x - e[1], r.cars[i].y - e[2])); } }
    assert.ok(pire < 5.5, `${id} : ${pire.toFixed(2)} m`); const w = A.time < B.time ? 0 : 1; assert.equal(R.L[0].i, w, id); assert.ok(Math.abs(R.L[1].d - Math.abs(A.time - B.time)) < 0.02, id); assert.ok(r.cars.every((c) => Number.isFinite(c.x + c.y + c.a + c.vf + c.i)));
    const t = R.table(null); for (const i of [0, 1]) assert.ok(Math.abs(t.reduce((s, q) => s + q.D[i], 0) - R.P[i].time) < 0.02, `${id} : la somme des virages`); assert.ok(Math.abs(R.pertes(1, 0, null).reduce((s, q) => s + q.d, 0) - (B.time - A.time)) < 0.02);
  }
});
test('on se déplace dans la revue, et tout le monde repart ensemble à chaque virage', () => {
  const T = piste('port'), A = passage(T, 'clea', 0.95, 1), B = passage(T, 'clea', 0.8, 1), [r, R] = revue(T, 'clea', [{ nom: 'A', ...A }, { nom: 'B', ...B }], 1, { suivi: 0 }); R.allerA(R.S[3].de + 1); r.step(1 / 60); assert.equal(R.j, 3); const loin = Math.abs(R.P[0].s - R.P[1].s);
  R.recaler(true); R.allerA(R.S[3].de + 1); r.step(1 / 60); assert.ok(Math.abs(R.P[0].s - R.P[1].s) < 4 && loin > 4); R.recaler(false); R.aller(1e9); r.step(1 / 60); assert.ok(R.fini); R.aller(0); assert.ok(!R.fini && R.t === 0);
  R.joue = false; r.step(0.1); assert.equal(R.t, 0); R.joue = true; R.vit = 4; r.step(0.1); assert.ok(Math.abs(R.t - 0.4) < 1e-6);
});
test('les tronçons couvrent tout le parcours, sans trou ni recouvrement', () => {
  for (const [id, laps, rev] of [['port', 3], ['monza', 2], ['c-vignes', 1], ['c-vignes', 1, true], ['k-turini', 1], ['k-turini', 1, true], ['cumul:port+neon', 1], ['r-tokyo', 1], ['cuve', 2]]) {
    const T = piste(id, rev), S = troncons(T, laps, raceStats(racerById('clea'), {}, !!T.big)), [a, b] = etendue(T, laps), z = a > b ? a - T.len : a; assert.ok(Math.abs(S[0].de - z) < 1e-6 && Math.abs(S.at(-1).a - b) < 1e-6, id); S.forEach((q, i) => { assert.ok(q.a > q.de && q.nom, id); if (i) assert.ok(Math.abs(q.de - S[i - 1].a) < 1e-6, `${id} ${i}`); }); assert.ok(S.length / laps >= 2 && S.length / laps <= 17, `${id} ${S.length}`);
  }
});
test('la course inventée d\'un pilote artificiel dure exactement son temps, arrêts compris, et garde un rythme plausible', () => {
  for (const [id, laps, rev] of [['port', 2], ['c-vignes', 1], ['c-vignes', 1, true], ['r-tokyo', 1]]) {
    const T = piste(id, rev), v = passage(T, 'clea', 0.9, laps), st = raceStats(racerById('clea'), {}, !!T.big), [, b] = etendue(T, laps), g = new Ghost(fantomeCalcule(T, st, laps, v.time, { seed: 3, skill: 0.9 }), T), q = new Ghost(v.str, T); assert.ok(Math.abs(g.timeAt(b) - v.time) < 0.06, id);
    const S = troncons(T, laps, st).filter((s) => s.a - s.de > 90); for (const s of S) { const d = (G) => (G.timeAt(s.a) ?? 0) - (G.timeAt(s.de) ?? 0), x = d(q), y = d(g); assert.ok(x < 6 || Math.abs(y / x - 1) < 0.16, `${id} ${s.nom} : ${x.toFixed(1)} / ${y.toFixed(1)}`); }
  }
  const T = piste('port'), S = pasDeTir(T, 3, 2), A = arretsBot(S, 3, 'anneau', rng(2)); assert.ok(Math.abs(A.reduce((s, a) => s + a[1], 0) - 26 - 3 * ANNEAU) < 1e-9 && A.length === 2); assert.ok(arretsBot(S, 2, 'minute', rng(2)).reduce((s, a) => s + a[1], 0) === 26 + 2 * MINUTE);
  const g = new Ghost(fantomeCalcule(T, raceStats(racerById('clea'), {}, false), 3, 200, { arrets: A }), T); assert.ok(Math.abs(g.timeAt(T.len * 3) - 200) < 0.06); const arret = g.timeAt(S[0].s + 3) - g.timeAt(S[0].s - 3); assert.ok(arret > A.find((a) => a[0] === S[0].s)[1] - 0.5, `${arret}`);
});
test('un cumul se revoit circuit par circuit', () => {
  const T = piste('cumul:port+neon'), A = passage(T, 'clea', 0.95, 1), B = passage(T, 'clea', 0.85, 1), [r, R] = revue(T, 'clea', [{ nom: 'A', ...A }, { nom: 'B', ...B }], 1); assert.equal(new Set(R.S.map((q) => q.nom)).size, 2); while (!R.fini) r.step(1 / 20); assert.ok(Math.abs(R.L[1].d - Math.abs(B.time - A.time)) < 0.02);
});
test('les caméras de télé : au bord de la piste, jamais dessus, au-dessus du sol', () => {
  for (const id of ['port', 'monza', 'c-vignes', 'r-tokyo', 'k-turini']) { const T = piste(id), L = postes(T); assert.ok(L.length >= 4, id); for (const p of L) { assert.ok(Number.isFinite(p.x + p.y + p.h), id); if (p.air) continue; const i = T.nearestIdx(p.x, p.y), d = Math.hypot(p.x - T.px[i], p.y - T.py[i]); assert.ok(d > T.hw[i] * 0.8, `${id} : sur la piste, ${d.toFixed(1)}`); if (T.el) assert.ok(p.h > T.el[i] - 1, `${id} : sous la route`); } }
});
test('la poursuite : chacun part avec son retard, et le premier à l\'arrivée gagne', () => {
  for (const [id, rev] of [['port', false], ['c-vignes', false], ['c-vignes', true]]) {
    const T = piste(id, rev), [ligne] = etendue(T, 2), E = [0, 1, 2, 3, 4].map((i) => pilote(T, 'clea', { name: `P${i}`, did: `d${i}`, slot: i, skill: 0.9 - i * 0.02, isPlayer: i === 3 })), R = { d0: 0, d1: 2.5, d2: 2.6, d3: 9, d4: ENSEMBLE }, r = new Race(T, E, { laps: 2, mode: 'course', countdown: 0, seed: 3, tir: { n: 2, regle: 'anneau' }, pours: R }); r.player.auto = true;
    const parti = {}, E2 = []; while (!r.over && r.time < 900) { r.step(1 / 120); E2.push(...r.events.map((e) => e.type)); r.events.length = 0; for (const c of r.cars) { if (!r.pours.attend(c)) parti[c.did] ??= [r.time, c.prog]; else assert.ok(c.prog < ligne && !c.dead, `${id} ${c.did} ${c.prog} ${ligne}`); } if (r.time < 5) assert.equal(r.cars.find((c) => c.did === 'd4').pos, 5); }
    for (const k in R) assert.ok(Math.abs(parti[k][0] - R[k]) < 0.05, `${id} ${k}`); assert.ok(parti.d3[1] > ligne - 15, `${id} : avancé en tête de file, ${parti.d3[1]}`); assert.equal(E2.filter((t) => t === 'beep').length, 3); assert.ok(E2.includes('go'));
    const O = r.order; for (let i = 1; i < 5; i++) assert.ok(O[i].finishTime >= O[i - 1].finishTime); assert.ok(r.cars.every((c) => c.finished && c.tir.L.length === r.tirs.n && !c.pena));
  }
});
test('les retards de la poursuite viennent de l\'arrivée, et une minute au plus', () => {
  const c = (did, t, finished = true) => ({ did, finishTime: t, finished }); assert.deepEqual(retards([c('a', 100), c('b', 112.34), c('c', 190), c('d', 0, false)]), { a: 0, b: 12.3, c: ENSEMBLE, d: ENSEMBLE });
  // la même graine rend les mêmes adversaires : on repart bien contre ceux du premier biathlon
  const p = { rec: {}, tunes: {}, stats: {} }, o = { car: 'clea', track: 'port', size: 8, seed: 1234 }, L = () => M.pureField(p, o).map((e) => `${e.did} ${e.car.id} ${e.skill.toFixed(4)}`); assert.deepEqual(L(), L());
});
