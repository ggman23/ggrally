// Le record de vitesse : un lac salé, une voiture préparée, deux passages.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGame } from '../js/jeux.js';
import { buildBig } from '../js/bigtrack.js';
import { placeById } from '../js/data/places.js';
import { racerById, ALL } from '../js/data/race.js';
import { Race } from '../js/sim.js';
import { PREPA_SEL, cleanPrepa, DEF_PREPA, VRAIS_RECORDS, ENGINS_SEL, lieuSel } from '../js/data/sel.js';
import { meilleure, ideal, prepaDe, choixSel, rangVrai, medailleSel, fiche } from '../js/record.js';

const partie = (car, prepa, seed = 3) => { const g = buildGame({ jeu: 'record', car, prepa }, undefined, seed); return new Race(buildBig(placeById(g.track)), g.E, { ...g.opts }); };
const aller = (r, max = 700) => { for (let i = 0; i < 120 * max && !r.rules.done; i++) { r.step(1 / 120); r.events.length = 0; } return r.rules.done; };
test('les trois heures ont leur lac, et une préparation abîmée revient aux réglages de série', () => {
  for (const h of ['aube', 'matin', 'midi']) assert.ok(buildBig(placeById(lieuSel(h)))); for (const x of [undefined, {}, { pont: 'rien', elan: 'a', lest: -4, heure: 7 }]) assert.deepEqual(cleanPrepa(x), DEF_PREPA); assert.equal(cleanPrepa({ elan: '8' }).elan, 8);
});
test('bien préparée, la voiture passe deux fois, et la moyenne approche du possible', () => {
  for (const car of ['clea', 'f499']) { const m = meilleure(racerById(car), 4.5), r = partie(car, m.p); r.player.auto = true; const f = aller(r), g = r.rules.game; assert.ok(f.win, `${car} ${f.title}`); assert.equal(g.passes.length, 2); assert.ok(g.moyenne > m.v * 0.95 && g.moyenne < m.v * 1.02, `${car} ${g.moyenne} ${m.v}`); }
});
test('les médailles sont dans l\'ordre, et la préparation compte', () => {
  for (const car of ['clea', 'mp44', 'goldenrod', 'etoile']) { const { v, M } = meilleure(racerById(car), 8); assert.ok(M[0] > M[1] && M[1] > M[2] && M[0] <= v, car); assert.equal(medailleSel(racerById(car), 8, v + 1), 0); assert.equal(medailleSel(racerById(car), 8, M[2] - 1), -1); }
  const c = racerById('f499'), court = ideal(c, prepaDe(c, { ...DEF_PREPA, pont: 'court' })), m = meilleure(c, 4.5); assert.ok((court.v ?? court) < m.v * 0.97);
});
test('les deux engins faits pour ça approchent leur vrai record', () => {
  for (const [id, kmh, d] of [['etoile', 307, 25], ['goldenrod', 658, 25]]) { const v = meilleure(racerById(id), 8).v; assert.ok(Math.abs(v - kmh) < d, `${id} ${v}`); }
  assert.ok(ENGINS_SEL.every((c) => !ALL.includes(c)), 'ils ne courent pas ailleurs');
});
test('tout à fond sans rien doser, une voiture puissante part en tête-à-queue', () => { const r = partie('mp44', { ...DEF_PREPA }), c = r.player.ctl; for (let i = 0; i < 120 * 200 && !r.rules.done; i++) { c.gas = 1; r.step(1 / 120); r.events.length = 0; } assert.ok(r.rules.done && !r.rules.done.win); assert.match(r.rules.done.title, /Tête|Passé|Hors/); });
test('sans tenir la ligne, on passe à côté du portique', () => { const r = partie('clea', { ...DEF_PREPA, heure: 'midi' }), c = r.player.ctl; for (let i = 0; i < 120 * 300 && !r.rules.done; i++) { c.gas = 1; c.steer = 0; r.step(1 / 120); r.events.length = 0; } assert.ok(r.rules.done && !r.rules.done.win); assert.match(r.rules.done.title, /Passé|Hors|Tête/); });
test('ne rien faire du tout ne bloque pas la partie', () => { const r = partie('clea', {}); aller(r, 90); assert.ok(r.rules.done ? !r.rules.done.win : r.rules.game.st === 'elan' || r.rules.game.st === 'place'); });
test('l\'échelle des vrais records monte, et on sait où l\'on est', () => { for (let i = 1; i < VRAIS_RECORDS.length; i++) assert.ok(VRAIS_RECORDS[i][0] > VRAIS_RECORDS[i - 1][0]); assert.equal(rangVrai(50).battu, null); assert.equal(rangVrai(300).battu[1], 'Indian Scout carénée'); assert.equal(rangVrai(900).suivant, null); });
test('une électrique n\'a ni carburant ni pot, et toutes les voitures ont une fiche', () => { assert.equal(choixSel(racerById('idr'), 'jus').length, 1); for (const c of ALL) { const f = fiche(c); for (const [k, v] of Object.entries(f)) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${c.id} ${k}`); assert.ok(Object.keys(PREPA_SEL).every((k) => choixSel(c, k).length), c.id); } });
