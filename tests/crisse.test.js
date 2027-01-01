// Le crissement des pneus : il prévient quand la voiture commence à partir, et change quand elle dérape.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race } from '../js/sim.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { placeById } from '../js/data/places.js';
import { racerById, raceStats } from '../js/data/race.js';
import { crisse, pireCrisse } from '../js/crisse.js';

const LIEUX = {}, lieu = (id) => (LIEUX[id] ||= (placeById(id).big ? buildBig : buildTrack)(placeById(id)));
const course = (id, car, simu, o = {}) => { const T = lieu(id); return new Race(T, [{ slot: 0, isPlayer: true, name: 'x', car: racerById(car), stats: raceStats(racerById(car), {}, !!T.big), skill: 0.95, aggr: 0.5, up: {} }], { mode: 'chrono', laps: 1, seed: 1, rubber: 0, countdown: 0, assist: 0, simu, ...o }); };
// lancée en ligne droite puis braquée : ce que disent les pneus au fil du temps
function braquer(id, car, simu, steer, o) { const r = course(id, car, simu, o), c = r.player; for (let k = 0; k < 12; k++) r.step(1 / 120); const v = c.st.vmax * 0.55; c.vx = Math.cos(c.a) * v; c.vy = Math.sin(c.a) * v; c.vf = v; const L = []; for (let k = 0; k < 84; k++) { Object.assign(c.ctl, { steer, gas: 1, brake: 0, turbo: false }); r.step(1 / 120); r.events.length = 0; L.push({ ...crisse(c, r.wet) }); } return L; }
const max = (L, k) => Math.max(...L.map((e) => e[k]));

test('droit devant, silence ; en tournant fort, la première note ; en travers, le second son', () => {
  for (const [id, car] of [['monza', 'mono'], ['spa', 'gt9'], ['port', 'mistral'], ['port', 'wrc']]) for (const simu of [false, true]) {
    const n = `${car} à ${id}${simu ? ', simulation' : ''}`, droit = braquer(id, car, simu, 0), fond = braquer(id, car, simu, 1); assert.ok(max(droit, 'debut') < 0.05 && max(droit, 'fond') < 0.05, `${n} : tout droit`);
    const i = fond.findIndex((e) => e.debut > 0.3), j = fond.findIndex((e) => e.fond > 0.2); assert.ok(i >= 0 && i < 60, `${n} : les pneus préviennent`); assert.ok(j >= 0 && i <= j, `${n} : puis ils crient (${i}, ${j})`);
  }
  const dose = braquer('monza', 'mono', false, 0.5); assert.ok(max(dose, 'fond') < 0.05, 'bien tenue, elle ne hurle pas');
});
test('ni sous la pluie, ni sur l\'herbe, ni en l\'air', () => {
  assert.ok(max(braquer('monza', 'mono', false, 1, { wet: 1 }), 'fond') < 0.3); const c = { vf: 30, vl: 9, st: { grip: 20 }, surf: 0, car: { cls: 'gt' }, ctl: {} }; assert.ok(crisse(c).fond > 0.9); for (const q of [{ surf: 4 }, { surf: 3 }, { air: true }, { dead: true }, { pit: 1 }, { vf: 3 }]) assert.deepEqual(crisse({ ...c, ...q }), { debut: 0, fond: 0, note: 1 });
  assert.ok(crisse({ ...c, car: { cls: 'camion' } }).note < crisse({ ...c, car: { cls: 'kart' } }).note, 'un camion crie plus grave qu\'un kart'); assert.equal(pireCrisse([{ ...c, vl: 0 }, c]).fond, crisse(c).fond); assert.equal(pireCrisse([]).fond, 0);
});
test('sur un tour entier, on les entend dans les virages seulement', () => {
  for (const [id, car] of [['monza', 'mono'], ['port', 'mistral']]) { const r = course(id, car, false, { assist: 2.5 }), c = r.player; c.auto = true; let n = 0, s = 0; while (!c.finished && r.time < 200) { r.step(1 / 120); r.events.length = 0; n++; if (crisse(c).debut > 0.15) s++; } assert.ok(s / n > 0.03 && s / n < 0.5, `${id} : ${Math.round((100 * s) / n)} %`); }
});
