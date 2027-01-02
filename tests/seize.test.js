// Seize joueurs dans les jeux où l'on se passe le téléphone : la partie va au bout, et chacun a sa ligne au classement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGame } from '../js/jeux.js';
import { placeById } from '../js/data/places.js';
import { buildTrack } from '../js/track.js';
import { Race } from '../js/sim.js';
import { SPORTS } from '../js/data/sports.js';
import { TEINTES } from '../js/matchs.js';
import { TEINTES16, jusqua, PTS_16 } from '../js/data/joueurs.js';
import { TEINTES_R } from '../js/reseau.js';
import { pilote } from './pilotes.js';

const NOMS = 'ABCDEFGHIJKLMNOP'.split('').map((l) => `Nom ${l}`), pistes = {}, H = 1 / 120;
const COURT = { tirs: { frappes: 3 }, petanque: { manches: 2 }, curling: { manches: 2 }, golf: { trous: 3 }, billard: {}, flipper: { billes: 3 }, briques: { balles: 3 }, tir: {}, froussard: { manches: 3 } };
for (const [jeu, o] of Object.entries(COURT)) test(`${jeu} à ${SPORTS[jeu].joueurs.at(-1)}`, () => {
  const n = SPORTS[jeu].joueurs.at(-1), names = NOMS.slice(0, n), b = buildGame({ jeu, car: 'mistral', lvl: 1, names, ...o }, undefined, 5), T = (pistes[b.track] ||= buildTrack(placeById(b.track))), r = new Race(T, b.E, b.opts), g = r.rules.game; assert.equal(n, jeu === 'billard' ? 8 : 16);
  while (!r.rules.done && r.time < 6000) { pilote(r, g); r.step(H); r.events.length = 0; } assert.ok(r.rules.done, `fini en ${Math.round(r.time)} s`); const L = g.table(); assert.equal(L.length, n); assert.deepEqual(L.map((e) => e.name).sort(), names); assert.ok(L.every((e) => Number.isFinite(e.total)));
});
test('seize couleurs distinctes partout, et un barème pour tous', () => {
  for (const L of [TEINTES16, TEINTES, TEINTES_R]) { assert.ok(L.length >= 16); assert.equal(new Set(L.slice(0, 16)).size, 16); } assert.deepEqual(jusqua(4, 2), [2, 3, 4]); assert.equal(PTS_16.length, 16); assert.ok(PTS_16.every((p, i) => p > 0 && (!i || p < PTS_16[i - 1])));
});
