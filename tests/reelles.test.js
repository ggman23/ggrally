// Les vraies voitures : fiches, catégories, livrées, conseils par course, adversaires à leur mesure.
import test from 'node:test';
import assert from 'node:assert/strict';
import { REELLES } from '../js/data/reelles.js';
import { ALL, RACERS, CLASSES, racerById, raceStats, niveau, rivauxDe, rivals, habit, field } from '../js/data/race.js';
import { conseillees, TOUTES_CONSEILLEES } from '../js/data/conseils.js';
import { PLACES, placeById } from '../js/data/places.js';
import { COLS, ROUTES } from '../js/data/cols.js';
import { DRIVERS } from '../js/data/drivers.js';
import { BODY_R, LIVREES } from '../js/render/reelles.js';
import { powerOf } from '../js/arms.js';
import { pureField, newPro } from '../js/modes.js';
import { buildBig } from '../js/bigtrack.js';
import { Race } from '../js/sim.js';
import { buildGame } from '../js/jeux.js';
import * as K from '../js/grandscols.js';

const V = REELLES.map((r) => racerById(r.id));
test('quatre-vingt-douze voitures, une fiche complète et une livrée chacune', () => {
  assert.equal(V.length, 92); assert.equal(new Set(ALL.map((c) => c.id)).size, ALL.length, 'aucun doublon');
  for (const c of V) { assert.ok(c.name && c.blurb && CLASSES[c.cls], c.id); assert.ok(c.an >= 1950 && c.an <= 2026 && c.ch > 25 && c.kg > (c.cls === 'motos' ? 110 : 380), c.id); assert.match(c.maker, /^\d{4}, [\d\s\u202f]+ ch, [\d\s\u202f]+ kg$/); const s = raceStats(c, {}, true); for (const k of ['vmax', 'acc', 'grip', 'brk', 'df', 'mass']) assert.ok(isFinite(s[k]) && s[k] >= 0, `${c.id} ${k}`); assert.equal(c.liv.length, 4); assert.match(c.liv[0], /^#[0-9a-f]{6}$/); assert.match(c.liv[1], /^#[0-9a-f]{6}$/); assert.notEqual(powerOf(c), undefined); }
});
test('chaque discipline a de quoi faire', () => { const n = (k) => V.filter((c) => c.cls === k).length; assert.ok(n('montagne') >= 9 && n('rallye') >= 14 && n('raid') >= 7 && n('endu') >= 7 && n('f1') >= 5 && n('gt') >= 3 && n('tourisme') >= 6 && n('petites') >= 4 && n('popu') >= 4 && n('motos') >= 8 && n('glace') >= 6); });
test('les livrées existent et les silhouettes aussi', () => {
  const P = ['uni', 'bandes', 'eclair', 'fleche', 'croix', 'cible', 'x', 'damier', 'flammes', 'bicolore', 'scoubi']; for (const c of V) assert.ok(LIVREES.includes(c.liv[2]) || P.includes(c.liv[2]), `${c.id} ${c.liv[2]}`);
  for (const [k, B] of Object.entries(BODY_R)) { assert.ok(B.sh.length >= 4 && B.wr > 0.2 && B.E, k); assert.ok(V.some((c) => c.body === k), `silhouette sans voiture : ${k}`); }
});
test('pour chaque course sans armes, des voitures conseillées qui existent', () => {
  for (const id of TOUTES_CONSEILLEES) assert.ok(racerById(id), id);
  for (const p of PLACES) if (['f1', 'legende', 'rallye', 'raid', 'glace', 'cote', 'perdu', 'rue'].includes(p.cat)) { const L = conseillees(p.id); assert.ok(L.length >= 5, p.id); assert.equal(new Set(L).size, L.length, p.id); }
  for (const c of [...COLS, ...ROUTES]) { const L = conseillees(c.id); assert.ok(L.length >= 5 && new Set(L).size === L.length, c.id); }
  assert.equal(conseillees('k-pikes')[0], 'p208'); assert.equal(conseillees('k-pikes~final')[0], 'p208'); assert.equal(conseillees('k-alpe~neige')[0], 'mini'); assert.deepEqual(conseillees('port'), []); assert.deepEqual(conseillees(null), []); assert.deepEqual(conseillees('nulle-part'), []);
});
test('les adversaires roulent dans des voitures du même niveau, et chacun a la sienne', () => {
  for (const id of ['p208', 'mini', 'l72', 'kamaz', 'gto', 'wrc', 'rb19']) { const c = racerById(id), L = rivauxDe(c); assert.ok(L.length >= 2 && L.every((q) => q.cls === c.cls), id); const e = Math.max(...L.map((q) => Math.abs(niveau(q) / niveau(c) - 1))); assert.ok(e < 0.24, `${id} : écart ${e.toFixed(2)}`); }
  for (const mixed of [false, true]) { const E = pureField(newPro(), { car: 'stratos', track: 'finlande', size: 12, mixed, seed: 5 }); assert.equal(E.length, 11); const vus = new Set(); for (const e of E) if (e.car.liv && e.color === e.car.liv[0] && e.num === e.car.liv[3]) { assert.ok(!vus.has(e.car.id), 'une seule livrée d\'usine par voiture'); vus.add(e.car.id); } assert.ok(vus.size >= 2); }
  const d = { color: '#000000', color2: '#ffffff', num: 3 }, pris = new Set(); assert.equal(habit(racerById('c4'), d, pris).num, 1); assert.equal(habit(racerById('c4'), d, pris), d); assert.equal(habit(racerById('wrc'), d, pris), d);
});
test('l\'altitude coupe le souffle des moteurs, pas celui des électriques', () => { assert.equal(racerById('idr').air, 0); assert.ok(racerById('p208').air < 1 && racerById('norma').air > 1); });
test('à Pikes Peak, les voitures de là-haut montent plus vite qu\'une voiture de rallye', () => {
  const T = buildBig(placeById('k-pikes'), {}), t = (car) => { const j = K.partieCol(K.cleanCols({ place: 'k-pikes', part: 'tout', lvl: 1, car })); K.preparerCol(newPro(), j, T); return j.table.find((e) => !e.reel).t; }, ref = t('wrc'); for (const id of conseillees('k-pikes')) assert.ok(t(id) < ref * 0.97, id);
});
test('une voiture de chaque catégorie finit sa montée', () => {
  const T = buildBig(placeById('k-montvernier'), {}), H = 1 / 60; for (const car of ['p208', 'norma', 'stratos', 'kamaz', 'p917', 'l72']) { const j = K.partieCol(K.cleanCols({ place: 'k-montvernier', part: 'final', adv: 'peloton', car })); K.preparerCol(newPro(), j, T); const B = buildGame(j, { name: 'Essai', color: '#d9280f' }, 3), r = new Race(T, B.E, B.opts); r.player.auto = true; r.player.skill = 0.95; for (let t = 0; t < 200 && !r.player.finished && !r.rules.done; t += H) { r.step(H); r.events.length = 0; } assert.ok(r.player.finished, car); }
});
