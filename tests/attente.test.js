// Plusieurs contre-la-montre commencés en même temps : on les quitte, on les retrouve, rien ne s'efface tout seul.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newPro, newChrono, sanitizePro } from '../js/modes.js';
import { newCoupe } from '../js/disciplines.js';
import { ouvrirT } from '../js/coupe.js';
import { mergePro } from '../js/save.js';
import { engagee } from '../js/atelier.js';
import * as A from '../js/attente.js';
import { Tournois } from '../js/tournois.js';

const un = (seed, x = {}) => newChrono({ car: 'wrc', laps: 1, places: ['spa', 'monza', 'suzuka'], players: ['Ana', 'Bob'], seed, ...x }), copie = (o) => JSON.parse(JSON.stringify(o));
const app = (pro) => ({ pro, ui: { m: 'tt' }, ...Tournois });

test('une nouvelle partie met l\'ancienne de côté, et on la reprend où on l\'avait laissée', () => {
  const p = newPro(), a = app(p); p.chrono = un(1); p.chrono.round = 1; a.libererChrono(); p.chrono = un(2, { car: 'gtv8' }); a.libererChrono(); p.chrono = un(3); assert.deepEqual(A.enCoursA(p).map((c) => c.seed), [3, 2, 1]);
  assert.ok(a.reprendrePartie('c1')); assert.equal(p.chrono.seed, 1); assert.equal(p.chrono.round, 1); assert.deepEqual(A.enCoursA(p).map((c) => c.seed).sort(), [1, 2, 3]); assert.equal(a.reprendrePartie('c9'), false); assert.equal(p.chrono.seed, 1);
  assert.ok(engagee(p, 'gtv8'), 'sa voiture ne se vend pas pendant l\'attente'); assert.ok(a.effacerPartie('c2')); assert.ok(!engagee(p, 'gtv8')); assert.deepEqual(A.enCoursA(p).map((c) => c.seed), [1, 3]);
});
test('une partie finie ne prend pas de place', () => { const p = newPro(), a = app(p); p.chrono = un(1); p.chrono.round = 2; p.chrono.results[2] = [{ time: 90 }, { time: 91 }]; a.libererChrono(); assert.equal(p.chrono, null); assert.equal(p.attente.length, 0); });
test('un monument garde son étagère, et ne chasse personne', () => {
  const p = newPro(), a = app(p), m = un(7, { mon: 'trente' }); p.chrono = un(1); a.libererChrono(); p.chrono = m; a.libererChrono(); assert.equal(p.monus.trente, m); assert.deepEqual(A.enCoursA(p).map((c) => c.seed).sort(), [1, 7]);
});
test('les autres épreuves attendent aussi, sans se mêler au chrono', () => {
  const p = newPro(), a = app(p), c = (seed) => newCoupe({ jeu: 'derive', car: 'rs', opts: {}, players: ['Ana', 'Bob'], places: ['spa', 'monza'], seed }); p.chrono = un(1); p.coupe = c(1); a.libererCoupe(); p.coupe = c(2); assert.equal(p.chrono.seed, 1); assert.deepEqual(A.enCoursA(p, 'coupe').map((q) => q.seed), [2, 1]); assert.deepEqual(A.enCoursA(p).map((q) => q.seed), [1]); assert.ok(a.reprendrePartie('j1')); assert.equal(p.coupe.seed, 1); assert.equal(p.chrono.seed, 1);
});
test('la file se relit, sans doublon ni partie abîmée', () => {
  const p = newPro(), a = app(p); for (const k of [1, 2, 3]) { p.chrono = un(k); a.libererChrono(); } const o = copie(p); o.attente.push({ seed: 5 }, null, copie(o.attente[0]), { ...copie(o.attente[0]), seed: 6, places: ['nulle-part'] }); const q = sanitizePro(o); assert.deepEqual(q.attente.map((c) => c.seed).sort(), [1, 2, 3]); assert.deepEqual(sanitizePro({}).attente, []);
});
test('pleine, la file prévient au lieu d\'effacer', () => { const p = newPro(), a = app(p); for (let k = 1; k <= A.MAX_ATT; k++) { p.chrono = un(k); a.libererChrono(); } assert.equal(A.pleine(p), false, 'rien à mettre de côté'); p.chrono = un(99); assert.ok(A.pleine(p)); assert.ok(!A.pleine(p, 'coupe')); });
test('deux appareils réunissent leurs parties, et une partie effacée ne revient pas', () => {
  const p = newPro(), a = app(p); for (const k of [1, 2]) { p.chrono = un(k); a.libererChrono(); } const q = copie(p); app(q).effacerPartie('c1'); q.chrono = un(3); A.mettreDeCote(q); const r = mergePro(copie(q), copie(p)); assert.deepEqual(r.attente.map((c) => c.seed).sort(), [2, 3]); const t = mergePro(copie(p), copie(q)); assert.deepEqual(t.attente.map((c) => c.seed).sort(), [2, 3]);
});
