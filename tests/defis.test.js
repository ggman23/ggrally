// Vrais temps, exploits des vraies voitures, et championnats où la voiture change.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../js/vrais.js';
import * as M from '../js/modes.js';
import * as K from '../js/coupe.js';
import { EXPLOITS, exploitDe } from '../js/data/exploits.js';
import { MOMENTS, momentById } from '../js/data/moments.js';
import * as Q from '../js/moments.js';
import { placeById } from '../js/data/places.js';
import { racerById, raceStats, ALL } from '../js/data/race.js';
import { buildBig } from '../js/bigtrack.js';
import { buildTrack } from '../js/track.js';
import { buildCumul } from '../js/cumul.js';
import { Race } from '../js/sim.js';
import { Ghost } from '../js/ghost.js';
import { mergePro } from '../js/save.js';
import { sanitizePro } from '../js/modes.js';

const P = new Map(), piste = (id, rev = false) => { const k = id + rev; if (!P.has(k)) { const d = placeById(id); P.set(k, (d.big ? buildBig : buildTrack)(d, { reverse: rev })); } return P.get(k); };
const moi = (x = {}) => ({ isPlayer: true, did: 'me', name: 'Moi', color: '#f00', color2: '#fff', pattern: 'uni', num: 7, skill: 1, aggr: 0.5, up: {}, slot: 0, ...x }), H = 1 / 120;
const rouler = (r, max) => { r.player.auto = true; for (let i = 0; i < 120 * max && !r.player.finished; i++) { r.step(H); r.events.length = 0; } return r; };

test('chaque vrai temps a sa voiture, son lieu, et un pilote parfait passe juste devant', () => {
  assert.equal(new Set(V.VRAIS.map((v) => v.id)).size, V.VRAIS.length); for (const v of V.VRAIS) { assert.ok(placeById(v.lieu), v.lieu); assert.ok(racerById(v.car), v.car); assert.ok(v.qui && v.an > 1950 && v.quand && v.txt); const T = piste(v.lieu), t = V.idealV(T, V.caler(v, T, raceStats(racerById(v.car), {}, true))); assert.ok(t > v.t * 0.94 && t < v.t * 1.02, `${v.id} : ${t} pour ${v.t}`); }
});
test('les grands circuits raccourcis y sont en entier', () => { assert.ok(piste('lemans~vrai').len > piste('lemans').len * 1.05); assert.ok(piste('nordschleife~vrai').len > piste('nordschleife').len * 1.15); assert.equal(placeById('spa~vrai').sc, 0.62); assert.equal(placeById('port~vrai'), undefined); });
test('en piste, un pilote parfait bat le vrai temps de peu : rien n\'est donné, rien n\'est impossible', () => {
  for (const id of ['monza-04', 'monaco-23', 'imola-24']) { const v = V.vraiById(id), T = piste(v.lieu), car = racerById(v.car), r = rouler(new Race(T, [moi({ car, stats: V.caler(v, T, raceStats(car, {}, true)) })], { mode: 'chrono', seed: 1, rubber: 0, countdown: 0.5, sansBoost: true, laps: 2 }), 400), b = Math.min(...r.player.laps) / v.t; assert.ok(b > 0.965 && b < 0.995, `${id} ${b}`); }
});
test('le fantôme d\'une montée arrive au vrai temps', () => { const v = V.vraiById('tianmen-idr'), T = piste(v.lieu), st = V.caler(v, T, raceStats(racerById(v.car), {}, true)), g = new Ghost(V.fantomeV(v, T, st), T); assert.ok(g.ok); assert.ok(Math.abs(g.timeAt(T.butS) - v.t) < 0.5); });
test('les paliers se paient une fois, dans l\'ordre', () => {
  const p = { cash: 0 }, v = V.vraiById('monza-04'); let o = V.noterV(p, v.id, v.t * 1.2); assert.equal(o.gain, 0); o = V.noterV(p, v.id, v.t * 1.04); assert.deepEqual(o.paliers, [0, 1]); assert.equal(p.cash, 3000); o = V.noterV(p, v.id, v.t * 1.04); assert.equal(o.gain, 0); V.noterV(p, v.id, v.t); assert.equal(p.vrais[v.id].p, 3); V.noterV(p, v.id, v.t - 0.01); assert.equal(p.vrais[v.id].p, 4); assert.equal(p.cash, 22000); assert.equal(V.battus(p), 1);
});
test('les vrais temps se gardent, se nettoient et se réunissent', () => { assert.deepEqual(V.cleanVrais({ 'monza-04': { t: 80, p: 9 }, rien: { t: 3, p: 1 }, 'imola-24': { t: 'x' } }), { 'monza-04': { t: 80, p: 4 } }); const a = sanitizePro({ vrais: { 'monza-04': { t: 82, p: 2 } }, t: 2 }), b = sanitizePro({ vrais: { 'monza-04': { t: 81, p: 3 }, 'imola-24': { t: 99, p: 1 } }, t: 1 }), m = mergePro(a, b); assert.equal(m.vrais['monza-04'].t, 81); assert.equal(m.vrais['monza-04'].p, 3); assert.ok(m.vrais['imola-24']); });
test('un vrai temps a ses propres records', () => { assert.notEqual(M.recKey({ track: 'monza', car: 'f2004', boost: false }), M.recKey({ track: 'monza', car: 'f2004', boost: false, vrai: 'monza-04' })); });

test('un exploit pour chaque vraie voiture, et rien qui manque', () => {
  const R = ALL.filter((c) => c.liv); for (const c of R) assert.ok(exploitDe(c.id), c.id); assert.equal(EXPLOITS.length, R.length); assert.equal(new Set([...EXPLOITS, ...MOMENTS].map((m) => m.id)).size, EXPLOITS.length + MOMENTS.length);
  for (const m of EXPLOITS) { assert.equal(momentById(m.id), m); assert.ok(placeById(m.lieu), m.lieu); assert.ok(m.titre && m.txt && m.fait, m.id); for (const e of m.eux || []) assert.ok(racerById(e), e); assert.ok(!m.eux || m.eux.length === m.av.length + m.ar.length, `${m.id} : ${m.eux?.length} voitures`); if (m.but.temps) assert.ok(m.plus.temps < m.but.temps, m.id); assert.ok(Q.dire(m.but).length > 4); }
});
test('un exploit en montagne part bien sur la route, avec les bonnes voitures', () => {
  for (const id of ['x-p909', 'x-mini', 'x-gt40']) { const m = momentById(id), r = new Race(piste(m.lieu, !!m.rev), Q.engagesM(m, moi(), 3), { ...Q.optionsM(m, 3), laps: m.tours }); Q.poser(r, m); assert.equal(r.player.pos, m.av.length + 1, id); assert.equal(r.player.car.id, m.car); const E = r.racers.filter((c) => c !== r.player).map((c) => c.car.id).sort(); assert.deepEqual(E, m.eux.slice().sort(), id); if (r.ligne) assert.ok(r.player.prog >= r.track.mont.dep * r.track.ds - 1, id); }
});
test('un chrono à tenir se juge au temps', () => { const m = momentById('x-osella'), r = rouler(Q.poser(new Race(piste(m.lieu), Q.engagesM(m, moi({ skill: 0.97 }), 3), { ...Q.optionsM(m, 3), laps: 1 }), m), 120); assert.ok(r.player.finished); const t = r.player.finishTime; assert.deepEqual(Q.juger({ ...m, but: { temps: t + 1 }, plus: { temps: t - 1 } }, r, {}), [true, false]); assert.match(Q.dire({ temps: 115 }), /1:55/); });

test('une voiture, une seule fois : chacun épuise son lot', () => {
  const L = ['brands', 'monaco', 'lemans'], G = ['rb19', 'kamaz', 'mini'], c = M.newChrono({ car: 'mono', laps: 1, places: L, players: ['A', 'B'], robots: 3, seed: 4, gar: G }); for (const b of c.bots) assert.deepEqual(b.g.slice().sort(), G.slice().sort());
  assert.equal(M.voitureC(c), null); assert.equal(M.choisir(c, 'f2004'), false); const i = K.qui(c); assert.ok(M.choisir(c, 'kamaz')); assert.equal(M.chronoOffer(c).car, 'kamaz'); K.putRun(c, { time: 60, best: 60 }); assert.equal(M.choisir(c, 'mini', i), false, 'engagée'); c.round = 1; c.turn = 0; assert.ok(!M.reste(c, i).includes('kamaz')); assert.equal(M.reste(c, i).length, 2); M.choisir(c, 'mini', i); c.round = 2; assert.equal(M.voitureC(c, i), 'rb19', 'la dernière s\'impose');
  const P = M.parsGar(c, piste('lemans'), { track: 'lemans', car: 'mono' }); assert.ok(P.rb19 < P.kamaz); const e = sanitizePro({ chrono: JSON.parse(JSON.stringify({ ...c, round: 2 })) }); assert.ok(e.chrono?.gar); assert.equal(sanitizePro({ chrono: { ...JSON.parse(JSON.stringify(c)), gar: ['rb19'] } }).chrono, null);
});
test('les bons pilotes artificiels mettent la plus rapide sur le plus long', () => { assert.equal(M.ordreB(['brands', 'nordschleife', 'monaco'], ['mini', 'rb19', 'p917'], 1, 3)[1], 'rb19'); });
test('un engin par circuit, même bout à bout', () => {
  const L = ['brands', 'dijon'], eng = { brands: 'rb19', dijon: 'kamaz' }, c = M.newChrono({ car: 'mono', laps: 1, places: L, players: ['A'], seed: 2, eng }); assert.equal(M.chronoOffer(c).car, 'rb19'); c.round = 1; assert.equal(M.chronoOffer(c).car, 'kamaz'); assert.equal(M.chronoOffer(c).engins, undefined);
  const id = 'cumul:brands+dijon', d = M.newChrono({ car: 'mono', laps: 1, places: [id], players: ['A', 'B'], seed: 2, eng }), o = M.chronoOffer(d); assert.deepEqual(o.engins, ['rb19', 'kamaz']); assert.ok(sanitizePro({ chrono: JSON.parse(JSON.stringify(d)) }).chrono?.eng);
  const T = buildCumul(id), par = M.parDe(T, o); assert.ok(par > M.parDe(T, { track: id, car: 'rb19' }) && par < M.parDe(T, { track: id, car: 'kamaz' })); const E = o.engins.map((k) => [racerById(k), raceStats(racerById(k), {}, true)]), r = new Race(T, [moi({ car: E[0][0], stats: E[0][1] })], { mode: 'chrono', seed: 1, rubber: 0, countdown: 0.5, laps: 1, enfile: new M.Enfilade(E) }); r.player.auto = true; let n = 0; for (let i = 0; i < 120 * 400 && !r.player.finished; i++) { r.step(H); n += r.events.filter((e) => e.type === 'engin').length; r.events.length = 0; } assert.ok(r.player.finished); assert.equal(n, 1); assert.equal(r.player.car.id, 'kamaz');
});
test('le hasard varie les genres, et complète ce qui manque', () => { const L = ['spa', 'monza', 'brands', 'finlande', 'monaco'], A = M.auHasard(L, 7); assert.equal(new Set(A).size, 5); for (let i = 1; i < 5; i++) assert.notEqual(racerById(A[i]).cls, racerById(A[i - 1]).cls); assert.equal(M.garage(L, ['mini', 'mini', 'rien']).length, 5); assert.equal(M.completer(L, { spa: 'mini' }).spa, 'mini'); assert.equal(new Set(M.adaptees(L)).size, 5); });
