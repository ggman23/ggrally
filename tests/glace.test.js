// Le trophée sur glace : six vrais circuits, des clous, et du lest pour le podium.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GLACES } from '../js/data/glace.js';
import { buildBig } from '../js/bigtrack.js';
import { racerById, raceStats, rivauxDe, ALL } from '../js/data/race.js';
import * as M from '../js/modes.js';
import { Race } from '../js/sim.js';

test('six circuits fermés, à la bonne longueur, sans se chevaucher', () => {
  assert.equal(GLACES.length, 6);
  for (const d of GLACES) { const T = buildBig(d, {}); assert.ok(Math.abs(T.len / (d.km * 1000) - 1) < 0.08, `${d.id} ${T.len}`); assert.ok(T.len > 550 && T.len < 900); for (let i = 0; i < T.n; i += 3) for (let j = i + 60; j < T.n - 60 + i && j < T.n; j += 3) assert.ok(Math.hypot(T.px[i] - T.px[j], T.py[i] - T.py[j]) > T.hw[i] + T.hw[j] - 0.5, `${d.id} ${i} ${j}`); }
});
test('les clous font la différence sur la glace, et la perdent sur le goudron', () => {
  const T = buildBig(GLACES[0], {}), t = (id) => M.parLap(T, racerById(id)); assert.ok(t('lodgy') < t('yaris') && t('lodgy') < t('gt3r') * 0.9); const L = rivauxDe(racerById('auris')); assert.ok(L.length >= 4 && L.every((c) => c.cls === 'glace')); assert.ok(raceStats(racerById('auris'), {}, true).grip > 0);
});
test('le lest : 60, 40, 20, puis dix de moins à chaque course sans podium', () => {
  const c = M.newChamp({ cal: 'glace', car: 'lodgy', places: M.calPlaces('glace'), laps: 5, size: 8, seed: 4 }), id = c.field.map((d) => d.id), ordre = (...t) => [...t, ...['me', ...id].filter((q) => !t.includes(q))]; assert.equal(c.places.length, 6); assert.ok(M.avecLest(c)); assert.deepEqual(M.lests(c), {});
  M.champResult(c, ordre('me', id[0], id[1])); assert.deepEqual(M.lests(c), { me: 60, [id[0]]: 40, [id[1]]: 20 }); M.champResult(c, ordre(id[2], id[0], id[3])); const L = M.lests(c); assert.equal(L.me, 50); assert.equal(L[id[2]], 60); assert.equal(L[id[0]], 40); assert.equal(L[id[1]], 10); M.champResult(c, ordre(id[2], id[0], id[3])); assert.equal(M.lests(c)[id[1]], undefined);
  const car = racerById('lodgy'), s = raceStats(car, {}, true), [e] = M.lester(c, [{ did: 'me', car, stats: s }]); assert.ok(e.stats.acc < s.acc && e.stats.acc > s.acc * 0.93 && e.stats.grip > s.grip * 0.97); assert.equal(M.avecLest({ cal: 'f1' }), false); assert.deepEqual(M.lester({ cal: 'f1', results: [] }, [{ did: 'me', stats: s }])[0].stats, s);
});
test('une course de glace va au bout, et personne ne reste dans la neige', () => {
  const o = { car: 'lodgy', track: 'g-pas', size: 8, seed: 3 }, T = buildBig(GLACES.find((d) => d.id === 'g-pas'), {}), p = M.newPro(), E = M.pureField(p, o); assert.equal(E.length, 7); assert.ok(E.every((e) => e.car.cls === 'glace'));
  const car = racerById('lodgy'), R = new Race(T, [{ isPlayer: true, did: 'me', name: 'Moi', color: '#f00', color2: '#fff', pattern: 'uni', num: 1, car, up: {}, stats: raceStats(car, {}, true), skill: 0.95, aggr: 0.4 }, ...E].map((e, i) => ({ ...e, slot: i })), { mode: 'course', laps: 2, seed: 2 }); R.player.auto = true;
  for (let i = 0; i < 120 * 200 && !R.racers.every((c) => c.finished); i++) { R.step(1 / 120); R.events.length = 0; } assert.ok(R.racers.filter((c) => c.finished).length >= 7, `${R.racers.filter((c) => c.finished).length} à l'arrivée`); assert.ok(R.player.finishTime > 55 && R.player.finishTime < 110, `${R.player.finishTime}`);
});
test('pas de gendarmes sur la grille, sauf si l\'on en conduit un', () => { for (const id of ['gt9', 'gtv8', 'rs']) assert.ok(rivauxDe(racerById(id)).every((c) => !c.gendarme)); assert.ok(rivauxDe(racerById('a110g')).some((c) => c.id === 'a110g')); assert.equal(ALL.filter((c) => c.gendarme).length, 2); });
