// La conduite simulation du contre-la-montre, et les circuits difficiles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race } from '../js/sim.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { placeById, placesOf } from '../js/data/places.js';
import { racerById, raceStats } from '../js/data/race.js';
import { pneu, cleanConduite, CONDUITES } from '../js/conduite.js';
import { SERRES } from '../js/data/serres.js';
import * as M from '../js/modes.js';
import * as X from '../js/telemetrie.js';

const LIEUX = {}, lieu = (id) => (LIEUX[id] ||= (placeById(id).big ? buildBig : buildTrack)(placeById(id)));
const course = (id, car, simu, o = {}) => { const T = lieu(id), r = new Race(T, [{ slot: 0, isPlayer: true, name: 'x', car: racerById(car), stats: raceStats(racerById(car), {}, !!T.big), skill: 0.95, aggr: 0.5, up: {} }], { mode: 'chrono', laps: 2, seed: 1, rubber: 0, countdown: 0, assist: 2.5, simu, ...o }); return r; };
// le pilote artificiel fait deux tours ; rend le second
const tour = (id, car, simu) => { const r = course(id, car, simu), c = r.player; c.auto = true; while (!c.finished && r.time < 500) { r.step(1 / 120); r.events.length = 0; } return c.laps[1] || null; };
// des mains qui font toujours la même chose, et la voiture qu'on regarde
function mains(simu, car, v0, f, n = 240) { const r = course('port', car, simu, { assist: 0 }), c = r.player; for (let k = 0; k < 12; k++) r.step(1 / 120); const ca = Math.cos(c.a), sa = Math.sin(c.a); c.vx = ca * v0; c.vy = sa * v0; c.vf = v0; const L = []; for (let k = 0; k < n; k++) { Object.assign(c.ctl, { steer: 0, gas: 0, brake: 0, turbo: false }, f(k / 120, c)); r.step(1 / 120); r.events.length = 0; L.push({ w: c.w, vf: c.vf, vl: c.vl }); } return L; }

test('le pneu : il tient de mieux en mieux, puis il glisse', () => {
  assert.equal(pneu(0), 0); assert.ok(pneu(0.5) > 0.5 && pneu(0.5) < 1); assert.ok(Math.abs(pneu(1) - 1) < 1e-9); assert.ok(pneu(2) < 0.95 && pneu(6) > 0.65); assert.equal(pneu(-0.7), -pneu(0.7)); assert.deepEqual(Object.keys(CONDUITES), ['arcade', 'simu', 'simuD']); assert.equal(cleanConduite('zzz'), 'arcade');
});
test('la même main ne donne pas la même voiture', () => {
  // braqué à fond, l'avant lâche : à la même vitesse, on tourne moins qu'en dosant
  const fond = mains(true, 'gt9', 22, () => ({ steer: 1, gas: 0.35 }), 60), dose = mains(true, 'gt9', 22, () => ({ steer: 0.5, gas: 0.35 }), 60), vir = (L) => L.slice(20).reduce((a, e) => a + Math.abs(e.w), 0); assert.ok(vir(fond) < vir(dose) * 1.12, `à fond ${vir(fond).toFixed(1)}, dosé ${vir(dose).toFixed(1)}`);
  // l'arcade remet la voiture droite, la simulation non
  const a = mains(false, 'mistral', 24, (t) => ({ steer: t < 0.4 ? 1 : 0, gas: 1 }), 120), s = mains(true, 'mistral', 24, (t) => ({ steer: t < 0.4 ? 1 : 0, gas: 1 }), 120); assert.notEqual(a[60].w.toFixed(3), s[60].w.toFixed(3)); for (const L of [fond, dose, a, s]) assert.ok(L.every((e) => Number.isFinite(e.w + e.vf + e.vl)));
  const arret = mains(true, 'mono', 30, () => ({ brake: 1 }), 480); assert.ok(Math.abs(arret.at(-1).vl) < 0.5, 'freiner droit reste droit'); const cale = mains(true, 'kart', 0, () => ({ gas: 1, steer: 1 }), 720); assert.ok(cale.slice(-120).every((e) => e.vf > 1.5), 'roues braquées contre un mur, on avance quand même');
});
test('nez au mur : la voiture se dégage seule, et la faute coûte plus qu\'en arcade', () => {
  const T = lieu('port'), choc = (car, simu, ang, v0) => { const r = course('port', car, simu), c = r.player, i = 60, th = Math.atan2(T.ty[i], T.tx[i]) + ang / 57.3; c.i = i; c.a = th; c.x = T.px[i]; c.y = T.py[i]; let d = 0; while (T.wallAt(c.x, c.y) < -c.len / 2 - 0.1 && d++ < 400) { c.x += Math.cos(th) * 0.1; c.y += Math.sin(th) * 0.1; } c.vx = Math.cos(th) * v0; c.vy = Math.sin(th) * v0; for (let k = 0; k < 120 * 8; k++) { Object.assign(c.ctl, { steer: 0, gas: 1, brake: 0, turbo: false }); r.step(1 / 120); r.events.length = 0; if (v0 && k === 40) return Math.hypot(c.vx, c.vy); if (!v0 && Math.hypot(c.vx, c.vy) > 7) return k / 120; } return 99; };
  for (const car of ['mistral', 'wrc', 'mono', 'kart']) for (const ang of [90, 60, -75]) assert.ok(choc(car, true, ang, 0) < 2, `${car} à ${ang}° : ${choc(car, true, ang, 0).toFixed(1)} s`); assert.ok(choc('mistral', true, 25, 28) < choc('mistral', false, 25, 28) * 0.85, 'le mur ne sert plus de guide');
});
test('tous les engins finissent un tour en simulation, à une allure comparable', () => {
  for (const [id, L] of Object.entries({ port: ['mistral', 'mono', 'wrc', 'kart', 'clea', 'tracteur'], neon: ['gt9', 'hyper', 'taureau'], col: ['wrc', 'mistral'], monaco: ['mono'] })) for (const car of L) { const a = tour(id, car, false), s = tour(id, car, true); assert.ok(s, `${car} à ${id}`); assert.ok(s > a * 0.86 && s < a * 1.2, `${car} à ${id} : ${s.toFixed(1)} contre ${a.toFixed(1)}`); }
});
test('sans la simulation, rien ne change', () => { const r = course('port', 'mistral', undefined); assert.equal(r.simu, false); assert.equal(r.player.sm, undefined); });
test('huit circuits difficiles : étroits, valides, et roulables', () => {
  assert.equal(SERRES.length, 8); assert.equal(placesOf('dur').length, 8);
  for (const d of SERRES) {
    const T = lieu(d.id), n = T.n; assert.ok(d.traits && d.blurb && d.name, d.id); assert.ok(T.len > 400 && T.len < 1300, `${d.id} : ${T.len}`); assert.ok(Math.max(...T.hw) < 6.2 && Math.min(...T.hw) > 3.8, `${d.id} : largeur`);
    // deux portions éloignées sur le tour ne se touchent pas
    let min = 1e9; for (let i = 0; i < n; i += 3) for (let j = i + 3; j < n; j += 3) { const ec = Math.min(j - i, n - j + i) * T.ds; if (ec < 40) continue; min = Math.min(min, Math.hypot(T.px[i] - T.px[j], T.py[i] - T.py[j]) - T.hw[i] - T.hw[j]); } assert.ok(min > 1, `${d.id} : ${min.toFixed(1)} m entre deux lignes`);
    // beaucoup de virages serrés
    let deg = 0; for (let i = 0; i < n; i++) if (Math.abs(T.k[i]) > 1 / 22) deg += Math.abs(T.k[i]) * T.ds * 57.3; assert.ok(deg > 700, `${d.id} : ${Math.round(deg)} degrés de virages serrés`);
    for (const car of ['mistral', 'wrc']) for (const simu of [false, true]) assert.ok(tour(d.id, car, simu) > 8, `${car} à ${d.id}`);
  }
});
test('un plateau complet passe partout sans bouchon', () => {
  for (const id of ['equerre', 'cassetete']) { const T = lieu(id), E = M.pureField(M.newPro(), { car: 'mistral', track: id, size: 8, seed: 3 }).map((e, i) => ({ ...e, slot: i })), r = new Race(T, E, { mode: 'course', laps: 2, seed: 3, countdown: 0 }); while (r.time < 200 && !r.cars.every((c) => c.finished)) { r.step(1 / 120); r.events.length = 0; } assert.ok(r.cars.every((c) => c.finished), `${id} : ${r.cars.filter((c) => c.finished).length} à l'arrivée`); }
});
test('records, références et parties : chaque conduite a les siens', () => {
  const o = { track: 'equerre', car: 'mistral', laps: 3 }, s = { ...o, conduite: 'simu' }; assert.equal(M.recKey(o), 'equerre|n|mistral|o', 'les anciens records restent en place'); assert.notEqual(M.recKey(o), M.recKey(s)); assert.notEqual(M.telKey(o), M.telKey(s)); assert.equal(M.recKey({ ...s, conduite: 'arcade' }), M.recKey(o));
  const T = lieu('equerre'); assert.ok(M.parDe(T, s) > M.parDe(T, o) * 1.02, 'les médailles suivent'); const p = M.newPro(); M.putRecord(p, s, { best: 35, time: 110, name: 'A' }); assert.equal(M.recOf(p, o).lap, null); assert.equal(M.recOf(p, s).lap.t, 35); assert.equal(M.recOf(M.sanitizePro(JSON.parse(JSON.stringify(p))), s).lap.t, 35);
  const c = M.newChrono({ car: 'mistral', laps: 2, places: ['equerre'], players: ['A', 'B'], conduite: 'simu' }), k = M.sanitizePro({ chrono: JSON.parse(JSON.stringify(c)) }).chrono; assert.equal(M.chronoOffer(k).conduite, 'simu'); assert.equal(M.chronoOffer(M.newChrono({ car: 'mistral', laps: 2, places: ['equerre'], players: ['A'] })).conduite, undefined);
  const moi = { isPlayer: true, name: 'm', car: racerById('mistral'), stats: raceStats(racerById('mistral'), {}, false), up: {} }, m = new X.Moniteur(T, moi, undefined, false, true); m.avance(); assert.ok(m.ok); assert.ok(m.r.simu); assert.ok(m.tour().time > 10);
});
