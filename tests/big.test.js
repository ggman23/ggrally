// Grands circuits, rallye, désert : géométrie saine, course bouclée, écarts et arrêts cohérents.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUITS } from '../js/data/circuits.js';
import { STAGES } from '../js/data/rally.js';
import { DRIVERS } from '../js/data/drivers.js';
import { racerById, rivals, field, CLASSES, ALL } from '../js/data/race.js';
import { buildBig } from '../js/bigtrack.js';
import { Race } from '../js/sim.js';
import { rng } from '../js/util.js';

const run = (T, car, n, laps, o = {}) => {
  const r = new Race(T, rivals(field(DRIVERS, n, rng(3)), racerById(car), { seed: 5 }), { mode: 'course', laps, countdown: 0, ...o }), ev = {};
  while (!r.over && r.time < 2400) { r.step(1 / 120); for (const e of r.events) ev[e.type] = (ev[e.type] || 0) + 1; r.events.length = 0; }
  return [r, ev];
};
test('les 54 circuits réels ont la bonne longueur et des murs praticables', () => {
  assert.equal(CIRCUITS.filter((c) => c.cat === 'f1').length, 24);
  for (const d of CIRCUITS) { const T = buildBig(d), km = T.len / d.sc / 1000; assert.ok(Math.abs(km / d.km - 1) < 0.045, `${d.id} : ${km.toFixed(2)} km`); for (let i = 0; i < T.n; i++) for (const s of [0, 1]) assert.ok(T.wall[s][i] - T.hw[i] > 0.6 && Number.isFinite(T.line[i]), d.id); assert.ok(T.pit.room >= 5.6); assert.equal(!!T.cross, ['suzuka', 'monza10'].includes(d.id), d.id); }
});
for (const [ids, car] of [['monza,monaco,suzuka,bakou,macao', 'mono'], ['spa,bathurst,indianapolis', 'gt9'], ['charade,ricard', 'clea'], ['brands', 'tracteur'], [STAGES.filter((s) => s.cat === 'rallye').map((s) => s.id).join(), 'wrc'], [STAGES.filter((s) => s.cat === 'raid').map((s) => s.id).join(), 'raid4']])
  test(`${car} : ${ids}`, () => {
    for (const id of ids.split(',')) for (const reverse of id === 'monaco' ? [false, true] : [false]) {
      const T = buildBig([...CIRCUITS, ...STAGES].find((c) => c.id === id), { reverse }), [r, ev] = run(T, car, 8, 1);
      assert.ok(r.over && r.cars.every((c) => c.finished && !c.dead), `${id} : tout le monde arrive`); assert.ok((ev.reset || 0) < 3, `${id} : ${ev.reset} remises en piste`);
      const [a, b] = r.order; assert.ok(Math.abs(r.gap(a, b) - (b.finishTime - a.finishTime)) < 1.2, `${id} : écart ${r.gap(a, b)} / ${b.finishTime - a.finishTime}`);
    }
  });
test('endurance : pluie, pneus, carburant et arrêts', () => {
  const T = buildBig(CIRCUITS.find((c) => c.id === 'ricard'));
  for (const weather of ['sec', 'variable', 'pluie']) { const [r, ev] = run(T, 'hyper', 8, 8, { endurance: { weather, seed: 4 } }); assert.ok(r.cars.every((c) => c.finished), weather); assert.ok(r.cars.every((c) => c.pits >= 1 && c.pits <= 6), weather + ' ' + r.cars.map((c) => c.pits)); assert.equal(ev.pitstop, ev.pitout); if (weather === 'pluie') assert.ok(r.cars.every((c) => c.tyre === 'pluie' || c.tyre === 'inter')); }
});
test('chaque véhicule roule', () => { const T = buildBig(CIRCUITS.find((c) => c.id === 'dijon')); for (const c of ALL) { const [r] = run(T, c.id, 2, 1); assert.ok(r.cars.every((q) => q.finished), c.id); } for (const k in CLASSES) assert.ok(ALL.some((c) => c.cls === k), k); });
