// Les monuments : la liste, le découpage en étapes, le total, la pause entre deux soirs et les records.
import test from 'node:test';
import assert from 'node:assert/strict';
import { monuments, monumentDe, etapesM, lieuxM, compteM } from '../js/data/monuments.js';
import { placeById, placesOf, soucisCumul, setCustom } from '../js/data/places.js';
import { inscrireM, passages, ecartRec, enCoursM, rangerM, sortirM, cleMonu } from '../js/monument.js';
import { everyone } from '../js/coupe.js';
import * as M from '../js/modes.js';
import { fmtLong } from '../js/util.js';

const nb = (c) => placesOf(c).length, lancer = (id, o = {}) => M.newChrono({ car: 'mono', laps: 1, places: lieuxM(monumentDe(id)), players: ['Ana'], mon: id, seed: 5, ...o });
// tout le monde fait son étape
const rouler = (c, t) => { (c.results[c.round] = everyone(c).map((_, i) => ({ time: t + i, best: t + i }))); };
test('trente, cinquante, et un monument par famille', () => {
  const n = (id) => monumentDe(id).L.length; assert.equal(n('trente'), 30); assert.equal(n('cinquante'), 50); assert.equal(n('f1'), nb('f1')); assert.equal(n('legendes'), nb('legende')); assert.equal(n('courts'), nb('ferraille')); assert.equal(n('durs'), nb('dur')); assert.equal(n('terre'), nb('rallye') + nb('raid')); assert.equal(n('table'), nb('mini')); assert.equal(n('tout'), 96);
  for (const m of monuments()) { assert.equal(new Set(m.L).size, m.L.length, m.id); assert.ok(m.L.every((id) => placeById(id)), m.id); const E = etapesM(m); assert.deepEqual(E.flat().sort(), m.L.slice().sort()); for (const L of E) { assert.ok(L.length > 1 && L.length < 7); assert.equal(soucisCumul(L), ''); } assert.ok(lieuxM(m).every((id) => placeById(id)?.cumul)); }
  assert.deepEqual(new Set(monumentDe('cinquante').L), new Set([...placesOf('f1'), ...placesOf('legende')].map((p) => p.id).concat('mille', 'vignes'))); const P = lieuxM(monumentDe('tout')); assert.deepEqual(compteM(P, 0), { avant: 0, tous: 96 }); assert.equal(compteM(P, P.length).avant, 96); assert.equal(monumentDe('miens'), null);
});
test('mes circuits font un monument dès qu\'il y en a deux', () => { const d = placeById('port'); setCustom([{ id: 'p-a', name: 'A', pts: d.pts, theme: 'port', hw: d.hw, seed: 1 }, { id: 'p-b', name: 'B', pts: d.pts, theme: 'port', hw: d.hw, seed: 2 }]); assert.deepEqual(monumentDe('miens').L, ['p-a', 'p-b']); setCustom([]); });
test('le total fait foi, le record garde chaque passage', () => {
  const p = M.newPro(), c = lancer('f1'), n = c.places.length; assert.equal(n, 5); assert.equal(c.laps, 1); for (let k = 0; k < n; k++) { rouler(c, 100 + k); if (k < n - 1) c.round++; } assert.deepEqual(passages(c, 0), [100, 201, 303, 406, 510]);
  const r = inscrireM(p, c); assert.ok(r.neuf); assert.equal(r.t, 510); assert.equal(inscrireM(p, c).neuf, false, 'revoir l\'écran ne change rien'); const d = lancer('f1', { seed: 9 }); rouler(d, 97); assert.equal(ecartRec(p, d), -3); d.round++; rouler(d, 105); assert.equal(ecartRec(p, d), 1); assert.notEqual(cleMonu({ ...d, reverse: true }), cleMonu(d)); assert.equal(ecartRec(p, { ...d, conduite: 'simu' }), null);
  const q = M.sanitizePro(JSON.parse(JSON.stringify(p))); assert.deepEqual(q.monuR, p.monuR); const e = lancer('f1'); rouler(e, 90); e.results[1] = [{ time: null }]; e.round = n - 1; for (let k = 2; k < n; k++) e.results[k] = [{ time: 50 }]; assert.equal(inscrireM(p, e), null, 'une étape pas finie : pas de record');
  assert.equal(fmtLong(4351.2), '1 h 12:31.20'); assert.equal(fmtLong(3605), '1 h 00:05.00'); assert.equal(fmtLong(510), '8:30.00');
});
test('plusieurs soirs : un monument attend, même si on joue à autre chose', () => {
  const p = M.newPro(), c = (p.chrono = lancer('trente')); rouler(c, 300); c.round++; assert.ok(rangerM(p)); assert.equal(p.chrono, null); assert.equal(enCoursM(p, 'trente'), c); p.chrono = lancer('courts', { car: 'mistral' }); const q = M.sanitizePro(JSON.parse(JSON.stringify(p))); assert.equal(q.monus.trente.round, 1); assert.equal(q.chrono.mon, 'courts');
  assert.ok(sortirM(q, 'trente')); assert.equal(q.chrono.mon, 'trente'); assert.equal(q.chrono.results[0][0].time, 300); assert.equal(q.monus.courts.mon, 'courts'); assert.equal(q.monus.trente, undefined); assert.equal(sortirM(q, 'f1'), false); p.chrono = M.newChrono({ car: 'mono', laps: 3, places: ['spa'], players: ['Ana'] }); assert.equal(rangerM(p), false, 'un chrono ordinaire ne se range pas');
  q.chrono.round = q.chrono.places.length - 1; rouler(q.chrono, 300); assert.equal(rangerM(q), false, 'fini : rien à garder'); const mauvais = JSON.parse(JSON.stringify(q)); mauvais.monus.courts.places = ['nulle-part']; assert.deepEqual(M.sanitizePro(mauvais).monus, {});
});
