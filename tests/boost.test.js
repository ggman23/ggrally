// Le boost interdit : personne n'en a, rien ne le rend, et les temps ont leurs propres records.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrack } from '../js/track.js';
import { placeById } from '../js/data/places.js';
import { Race } from '../js/sim.js';
import { racerById, raceStats } from '../js/data/race.js';
import { buildMix, cleanMix, defMix } from '../js/mix.js';
import { cleanMulti, buildMulti } from '../js/plusieurs.js';
import { cleRecord } from '../js/pilotage.js';
import { semer, cleH } from '../js/histoire.js';
import * as M from '../js/modes.js';

const T = buildTrack(placeById('port')), moi = (id = 'mistral') => { const car = racerById(id); return { isPlayer: true, did: 'me', slot: 0, name: 'Moi', car, up: {}, stats: raceStats(car, {}), skill: 0.95, aggr: 0.4, color: '#d9280f', color2: '#fff', num: 1 }; };
const tour = (o) => { const r = new Race(T, [moi()], { mode: 'chrono', laps: 2, seed: 1, rubber: 0, countdown: 0, ...o }); r.player.auto = true; let b = 0; while (!r.player.finished && r.time < 200) { r.step(1 / 120); r.events.length = 0; b += r.player.boosting; assert.ok(!o.sansBoost || r.player.nitro === 0); } return [Math.min(...r.player.laps), b]; };

test('sans boost : la réserve reste vide et le tour est plus long', () => { const [a, na] = tour({}), [b, nb] = tour({ sansBoost: true }); assert.ok(na > 0 && nb === 0); assert.ok(b > a && b < a * 1.05, `${a} ${b}`); });
test('en combat : ni nitro au sol, ni nitro chez les adversaires, même avec un code', () => {
  const m = cleanMix({ ...defMix(), boost: false, n: 3 }), B = buildMix(m, false, moi(), 4), r = new Race(T, B.E, { ...B.opts }); r.triche = { nitro: true }; assert.ok(r.pickups.every((p) => p.kind !== 'nitro')); r.player.auto = true; for (let i = 0; i < 120 * 40; i++) { r.step(1 / 120); r.events.length = 0; for (const c of r.cars) assert.ok(!c.boosting && c.nitro === 0, c.name); }
});
test('les réglages : interdire le boost éteint les règles qui en vivent', () => { const m = cleanMix({ ...defMix(), boost: false, turbo: true, merite: true }); assert.deepEqual([m.boost, m.turbo, m.merite], [false, false, false]); const a = cleanMix({}); assert.equal(a.boost, true); assert.notEqual(M.mixKey(m), M.mixKey({ ...m, boost: true })); assert.ok(!M.mixKey(a).includes('sb')); });
test('à plusieurs : la même règle pour tous', () => { const m = cleanMulti({ jeu: 'course', boost: false }); assert.equal(buildMulti(m, ['A', 'B']).opts.sansBoost, true); assert.equal(cleanMulti({ jeu: 'foot', boost: false }).boost, true); assert.equal(cleanMulti({ jeu: 'course' }).boost, true); });
test('chrono : des records et des fantômes à part, les anciens ne bougent pas', () => {
  const p = M.newPro(), o = { track: 'spa', car: 'mono', laps: 3, tuned: false }, s = { ...o, boost: false }; M.putRecord(p, o, { time: 310, best: 101, name: 'Ana' }); M.putRecord(p, s, { time: 320, best: 104, name: 'Bo' }); assert.equal(M.recOf(p, o).lap.t, 101); assert.equal(M.recOf(p, s).lap.t, 104); assert.notEqual(M.ghostKey(o, 3), M.ghostKey(s, 3)); assert.equal(M.recKey(o), 'spa|n|mono|o'); assert.equal(M.sanitizePro(JSON.parse(JSON.stringify(p))).rec['spa|n|mono|os'].lap.t, 104);
  const c = M.newChrono({ car: 'mono', laps: 3, places: ['spa'], players: ['A', 'B'], boost: false }); assert.equal(M.chronoOffer(c).boost, false); assert.notEqual(M.chronoOffer(M.newChrono({ car: 'mono', laps: 3, places: ['spa'], players: ['A'] })).boost, false); assert.equal(M.freinB(s), 1.015); assert.equal(M.freinB(o), 1);
  const H = semer(p); assert.ok(H[cleH('t', 'spa', 'mono', 's')] && H[cleH('t', 'spa', 'mono', '')]); assert.notEqual(cleRecord({ jeu: 'cote', place: 'a', car: 'b', boost: false }), cleRecord({ jeu: 'cote', place: 'a', car: 'b' }));
});
