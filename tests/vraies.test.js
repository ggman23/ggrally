// Les vraies routes de course, les circuits disparus et le rallycross.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { ACTIONS, image } from '../js/data/accueil.js';
import { ROUTES, GROUPES_V, COLS, sensDe } from '../js/data/cols.js';
import { PLACES, placesOf, placeById } from '../js/data/places.js';
import { buildBig } from '../js/bigtrack.js';
import { buildTrack } from '../js/track.js';
import { PENALITE, tourJoker, veutJoker, classer } from '../js/rallycross.js';
import { Compte } from '../js/fourches.js';
import { Race } from '../js/sim.js';
import { racerById, raceStats } from '../js/data/race.js';
import * as K from '../js/grandscols.js';

test('quatorze routes, rangées, et rien qui se confonde avec un col', () => {
  assert.equal(ROUTES.length, 14); const ids = new Set(COLS.map((c) => c.id)); for (const c of ROUTES) { assert.ok(GROUPES_V[c.g] && !ids.has(c.id) && c.km > 3 && c.blurb, c.id); assert.ok(placeById(c.id)); }
  assert.equal(sensDe(ROUTES.find((c) => c.id === 'k-man')).descend, 'À l\'envers'); assert.equal(sensDe(ROUTES.find((c) => c.id === 'k-mtdore')).descend, 'Descente');
});
test('les routes se construisent, à leur altitude, et les morceaux mis bout à bout font le tour', () => {
  for (const id of ['k-mankirk', 'k-fafe', 'k-mtdore', 'k-turckheim', 'k-ouni']) { const c = ROUTES.find((q) => q.id === id), T = buildBig(placeById(id), {}); assert.ok(T.n > 200 && T.mont, id); assert.ok(Math.abs(T.len / (c.km * 1000 * 0.62) - 1) < 0.12, `${id} ${Math.round(T.len)} m`); for (const k of ['px', 'py', 'el']) assert.ok(T[k].every(Number.isFinite), `${id} ${k}`); }
  const km = (id) => ROUTES.find((c) => c.id === id).km; assert.ok(Math.abs(km('k-targanord') + km('k-targasud') + km('k-targamer') - km('k-targa')) < 2);
});
test('à Fafe, du goudron au milieu de la terre', () => { const T = buildBig(placeById('k-fafe'), {}), j = K.partieCol(K.cleanCols({ vue: 'route', place: 'k-fafe', part: 'tout', car: 'yaris' })); K.preparerCol({ rec: {}, cols: {} }, j, T); assert.ok(j.table.length >= 5 && j.table.every((e) => e.reel || e.t > 60)); });
test('les circuits disparus ont leur longueur d\'époque', () => {
  const L = placesOf('perdu'); assert.equal(L.length, 7); for (const p of L) { const T = buildBig(p, {}); assert.ok(Math.abs(T.len / (p.km * 1000 * (p.sc ?? 1)) - 1) < 0.02 || Math.abs(T.len / (p.km * 1000) - 1) < 0.02, `${p.id} ${Math.round(T.len)}`); assert.ok(p.blurb && p.pays, p.id); }
});
const course = (car, laps, n, seed) => { const T = buildTrack(placeById('loheac')), st = raceStats(racerById(car), {}, false); return new Race(T, Array.from({ length: n }, (_, i) => ({ isPlayer: i === 0, did: 'd' + i, name: 'P' + i, color: '#f00', color2: '#fff', pattern: 'uni', num: i + 1, skill: 0.9 + i * 0.015, aggr: 0.5, car: racerById(car), up: {}, stats: st, slot: i })), { mode: 'pure', seed, laps, rubber: 0, countdown: 0.5, sansBoost: true }); };
test('Lohéac : deux sols, une frontière nette, et le joker est plus long', () => {
  const T = buildTrack(placeById('loheac')); assert.ok(T.len > 900 && T.len < 1100); let g = 0, t = 0; for (let i = 0; i < T.n; i++) (T.rs[i] ? t++ : g++); assert.ok(g / T.n > 0.3 && t / T.n > 0.4, `${g} ${t}`);
  let b = 0; for (let i = 0; i < T.n; i++) b += T.rs[i] !== T.rs[(i + 1) % T.n]; assert.equal(b, 4); assert.equal(T.cuts.length, 1);
});
test('chacun prend son joker une fois, et l\'oublier coûte trente secondes', () => {
  const r = course('p208rx', 4, 5, 11), z = new Compte(r); r.joker = true; r.player.auto = true; for (let i = 0; i < 120 * 260 && r.cars.some((c) => !c.finished && !c.dead); i++) { r.step(1 / 120); z.step(1 / 120); r.events.length = 0; }
  assert.ok(r.cars.every((c) => c.finished), 'tout le monde arrive'); assert.deepEqual(r.cars.map((c) => c.jokers), [1, 1, 1, 1, 1]); const L = classer(r); assert.ok(L.every((e) => !e.pen)); const p = L[0].c, avant = L[0].t; p.jokers = 0; const M = classer(r), e = M.find((q) => q.c === p); assert.equal(e.pen, PENALITE); assert.ok(Math.abs(e.t - avant - PENALITE) < 1e-6 && M[0].c !== p);
  for (const c of r.cars) { const j = tourJoker(r, c); assert.ok(j >= 0 && j <= 2); } assert.equal(veutJoker({ ...r, joker: false }, r.cars[0]), false);
});
test('dans les autres modes, personne ne prend le joker', () => { const T = buildTrack(placeById('loheac')); const r = course('polo', 2, 4, 5), z = new Compte(r); r.player.auto = true; for (let i = 0; i < 120 * 120 && r.cars.some((c) => !c.finished); i++) { r.step(1 / 120); z.step(1 / 120); r.events.length = 0; } assert.ok(r.cars.every((c) => c.finished && !c.jokers)); assert.ok(T && PLACES.length > 100); });
test('chaque tuile de l\'accueil a son image', () => { const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8'); for (const a of ACTIONS) { const k = image(a); assert.ok(new RegExp(`v-${k}::before\\{background-image:url\\(\\.\\./img/v/[\\w-]+\\.webp`).test(css), `pas d'image pour ${a}`); } for (const [, n] of css.matchAll(/img\/v\/([\w-]+)\.webp/g)) assert.ok(existsSync(new URL(`../img/v/${n}.webp`, import.meta.url)), n); });
