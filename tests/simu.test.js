// Pilotage poussé, réglages, entraîneur, tour idéal et cent temps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeById } from '../js/data/places.js';
import { racerById, raceStats, field } from '../js/data/race.js';
import { DRIVERS } from '../js/data/drivers.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { Race } from '../js/sim.js';
import { rng } from '../js/util.js';
import { FINESSE, cleanFin, cleanRegl, neutre, regler, estimer, conseiller, jugerDepart, VERT } from '../js/finesse.js';
import { assembler, garder, relire, Coach, GhostTel } from '../js/coach.js';
import { Telem, decouper, duree } from '../js/telemetrie.js';
import * as K from '../js/cent.js';

const H = 1 / 120, P0 = {}, piste = (id) => { const d = placeById(id); return (P0[id] ||= (d.big ? buildBig : buildTrack)(d, {})); };
const course = (id, car, n, opts = {}, o = {}) => { const T = piste(id), c = racerById(car), D = field(DRIVERS, n - 1, rng(5)), st = raceStats(c, {}, !!T.big); return new Race(T, [{ isPlayer: true, did: 'me', name: 'Moi', color: '#f00', color2: '#fff', car: c, up: {}, stats: st, skill: 0.92, slot: 0 }, ...D.map((d, i) => ({ did: d.id, name: d.name, color: d.color, car: c, up: {}, stats: st, skill: 0.88 + 0.01 * i, slot: i + 1 }))], { mode: 'course', seed: 4, laps: 2, countdown: 1, ...opts }, o); };

test('les options de pilotage : tout est éteint par défaut, et rien d\'inconnu ne passe', () => {
  assert.deepEqual(cleanFin(null), { depart: false, pression: false, degats: false, reglages: false }); assert.equal(cleanFin({ depart: true, zut: true }).depart, true); assert.equal('zut' in cleanFin({ zut: true }), false); assert.equal(cleanFin({ depart: 'oui' }).depart, false);
  for (const k of Object.keys(FINESSE)) assert.equal(FINESSE[k].length, 2); const r = course('port', 'mistral', 4); assert.ok(!r.fin, 'sans option, la course ne sait rien de tout cela');
});
test('le départ est jugé au dixième', () => {
  assert.equal(jugerDepart(VERT.tot - 0.1), 'patine'); assert.equal(jugerDepart(-0.2), 'tot'); assert.equal(jugerDepart(0), 'parfait'); assert.equal(jugerDepart(0.3), 'bien'); assert.equal(jugerDepart(0.8), 'normal');
  const loin = (quand) => { const r = course('port', 'mistral', 2, { fin: { depart: true } }), p = r.player; let dit = null; for (let i = 0; i < 120 * 4; i++) { const t = r.countdown > 0 ? -r.countdown : r.time; p.ctl.gas = t >= quand ? 1 : 0; p.ctl.brake = 0; r.step(H); for (const e of r.events) if (e.type === 'depart' && e.car === p) dit = e.q; r.events.length = 0; } return [dit, p.prog]; };
  const [a, da] = loin(0.05), [b, db] = loin(-0.9), [c, dc] = loin(0.7); assert.equal(a, 'parfait'); assert.equal(b, 'patine'); assert.equal(c, 'normal'); assert.ok(da > dc && dc > db - 3, `parfait ${da.toFixed(1)}, normal ${dc.toFixed(1)}, patinage ${db.toFixed(1)}`); assert.ok(da - db > 4);
});
test('un choc abîme le côté touché, et une pièce cassée se sent', () => {
  const r = course('port', 'mistral', 3, { fin: { degats: true } }), p = r.player; assert.deepEqual(p.dg, { pg: 0, pd: 0, mo: 0, ai: 0 }); const ca = Math.cos(p.a), sa = Math.sin(p.a); r.fin.touche(p, p.x - sa * p.wid * 0.5, p.y + ca * p.wid * 0.5, 1); assert.ok(p.dg.pd > 0.5 && p.dg.pg === 0, JSON.stringify(p.dg));
  r.fin.user(p, 'pd', 1); r.fin.user(p, 'mo', 1); r.fin.etat(p, H); assert.ok(p.tire > 0 && p.fk[0] < 0.9 && p.fk[1] < 0.75 && p.fk[2] < 0.9); r.fin.reparer(p); assert.equal(Object.values(p.dg).filter((v) => v > 0).length, 1); r.fin.reparer(p, true); assert.deepEqual(p.dg, { pg: 0, pd: 0, mo: 0, ai: 0 });
});
test('une pièce qui casse et une panne de la grande carte ne portent pas le même nom', async () => {
  const { readFileSync } = await import('node:fs'), lire = (f) => readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8'), a = lire('audio.js'), L = [...a.slice(a.indexOf('switch (e.type)')).matchAll(/case '(\w+)':/g)].map((m) => m[1]); assert.ok(L.length > 40); assert.deepEqual(L.filter((k, i) => L.indexOf(k) !== i), []);
  assert.match(lire('finesse.js'), /emit\('piece'/); assert.match(lire('balade.js'), /emit\('panne'/); for (const f of ['simu.js', 'render/raceview.js']) assert.ok(/case 'piece'/.test(lire(f)) && !/case 'panne'/.test(lire(f)), f);
});
test('un rival collé finit par craquer', () => {
  const r = course('port', 'mistral', 2, { fin: { pression: true } }), p = r.player, c = r.racers.find((q) => q !== p); let craque = 0, nerveux = 0; for (let i = 0; i < 120 * 50 && !craque; i++) { r.step(H); const T = r.track, q = T.at(c.prog - 6, T.line[c.i]); if (r.time > 3) Object.assign(p, { x: q.x, y: q.y, a: q.a, i: q.i, prog: c.prog - 6, vx: c.vx, vy: c.vy, vf: c.vf }); for (const e of r.events) { if (e.type === 'craque' && e.car === c) craque++; if (e.type === 'nerveux' && e.car === c) nerveux++; } r.events.length = 0; } assert.ok(nerveux && craque, `${nerveux} ${craque}`);
});
test('les trois réglages : des compromis, et un conseil qui fait gagner un peu', () => {
  assert.deepEqual(cleanRegl([9, -9, 'x']), [2, -2, 0]); assert.deepEqual(cleanRegl(null), [0, 0, 0]); assert.ok(neutre([0, 0, 0]) && !neutre([0, 1, 0]));
  const st = raceStats(racerById('mono'), {}, true), long = regler(st, [0, 0, 2]), court = regler(st, [0, 0, -2]); assert.ok(long.vmax > court.vmax && long.acc < court.acc); assert.ok(regler(st, [-2, 0, 0]).grip > st.grip);
  for (const id of ['monza', 'monaco']) { const T = piste(id), t0 = estimer(T, st, [0, 0, 0]), c = conseiller(T, st); assert.ok(c.t <= t0 && c.t > t0 * 0.97, `${id} : ${t0.toFixed(2)} → ${c.t.toFixed(2)}`); } assert.notDeepEqual(conseiller(piste('monza'), st).r, conseiller(piste('monaco'), st).r);
});
// deux tours de pilotes différents, relevés par le jeu lui-même
function tour(id, car, skill, seed = 1) { const T = piste(id), c = racerById(car), st = raceStats(c, {}, !!T.big), r = new Race(T, [{ isPlayer: true, did: 'me', name: 'Moi', color: '#f00', color2: '#fff', car: c, up: {}, stats: st, skill, slot: 0 }], { mode: 'chrono', seed, laps: 2, countdown: 0 }), m = new Telem(r); r.player.auto = true; for (let i = 0; i < 120 * 300 && m.tours.length < 2; i++) { r.step(H); m.step(H); r.events.length = 0; } return m.tours[1]; }
test('le tour idéal prend le meilleur de chaque morceau', () => {
  const T = piste('port'), a = tour('port', 'mistral', 0.86), b = tour('port', 'mistral', 0.97, 2), Q = decouper(T, b); const s1 = assembler(null, a, Q), s2 = assembler(s1.x, b, Q), s3 = assembler(s2.x, a, Q); assert.equal(s1.x.time, a.time); assert.ok(s2.x.time <= Math.min(a.time, b.time) + 1e-6, `${s2.x.time} contre ${a.time} et ${b.time}`); assert.equal(s3.pris.length, 0);
  const som = Q.reduce((s, q) => s + Math.min(duree(a, q), duree(b, q)), 0); assert.ok(Math.abs(som - s2.x.time) < 0.05, `${som} ${s2.x.time}`); for (let i = 1; i < s2.x.t.length; i++) assert.ok(s2.x.t[i] >= s2.x.t[i - 1], 'le temps ne recule pas');
  const q = relire(garder(s2.x), T); assert.ok(q && Math.abs(q.time - s2.x.time) < 0.02); assert.equal(relire('n\'importe quoi', T), null); const g = new GhostTel(s2.x, T, 1.1); assert.ok(Math.abs(g.end - s2.x.time * 1.1) < 1e-6 && Number.isFinite(g.at(5).x));
});
test('l\'entraîneur ne parle que de ce qui coûte', () => { const T = piste('brands'), lent = tour('brands', 'gt9', 0.72), vite = tour('brands', 'gt9', 0.98, 2), Q = decouper(T, vite), C = new Coach(T, { kmh: 4.6 }), mot = C.bilan(lent, vite, Q); assert.ok(C.L.length >= 1 && C.L.length <= 4, mot); for (const e of C.L) assert.ok(e.txt && e.dt > 0.08 && !/undefined|NaN/.test(e.txt + e.ou), e.txt); const D = new Coach(T, { kmh: 4.6 }); assert.match(D.bilan(vite, vite, Q), /Rien à redire/); assert.equal(D.L.length, 0); });
test('cent temps : une échelle régulière, des primes payées une fois', () => {
  const N = K.noms('spa'); assert.equal(N.length >= 100, true); let av = 0; for (let r = 1; r <= 100; r++) { const t = K.temps(r, 100); assert.ok(t > av); av = t; } assert.equal(K.rang(K.temps(100, 100) + 1, 100), 101); assert.equal(K.rang(90, 100), 1); assert.equal(K.cible(1), null);
  const p = { cash: 0 }, a = K.inscrire(p, 'spa', K.temps(40, 100) - 0.001, 100, 'mono'); assert.ok(a.mieux && a.r === 40 && a.paliers.length === 2 && a.gain === 4500, JSON.stringify(a)); const b = K.inscrire(p, 'spa', K.temps(60, 100), 100, 'mono'); assert.ok(!b.mieux && b.gain === 0); const c = K.inscrire(p, 'spa', 1, 100, 'mono'); assert.equal(c.r, 1); assert.equal(c.gain, 78000); assert.equal(K.inscrire(p, 'spa', 0.9, 100, 'mono').gain, 0);
  const q = K.cleanCent(JSON.parse(JSON.stringify(p.cent)), placeById); assert.equal(q.spa.r, 1); assert.deepEqual(K.cleanCent({ spa: { r: 0 }, lune: { r: 3 } }, placeById), {}); assert.equal(K.joindreCent({ spa: { r: 4 } }, { spa: { r: 9 } }).spa.r, 4);
});
