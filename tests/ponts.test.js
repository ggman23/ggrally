// Ponts, tunnels et carrefours : géométrie, deux niveaux, adhérence, vue, tracés dessinés, tirages datés.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EXTRA_K } from '../js/extra.js';
import { createHash } from 'node:crypto';
import { HUITS } from '../js/data/ouvrages.js';
import { PLACES, placeById } from '../js/data/places.js';
import { TRACKS } from '../js/data/tracks.js';
import { buildTrack, apercu } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { soucis, TABLIER, ailleurs } from '../js/ouvrages.js';
import { Race } from '../js/sim.js';
import { CARS, carStats } from '../js/data/cars.js';
import { polish, faults, cleanTrack, largeur, plan, crossings, CROISES } from '../js/trace.js';
import { dailyMix, randomMix } from '../js/mix.js';
import { notesOf, dire, fleche } from '../js/copilote.js';
import { Police } from '../js/cops.js';
import { MISSIONS } from '../js/missions.js';

const H = 1 / 120, memo = {}, piste = (id, reverse = false) => (memo[id + reverse] ||= buildTrack(HUITS.find((d) => d.id === id), { reverse }));
const grille = (n, me = false) => Array.from({ length: n }, (_, k) => { const car = CARS[k % 6]; return { car, stats: carStats(car), name: 'P' + k, isPlayer: me && !k, skill: 0.92 - k * 0.02, aggr: 0.3 + k * 0.1, color: '#ffffff', mines: 2 }; });
const poser = (r, c, i, v = 0, a = null) => { const T = r.track; c.i = i; c.x = c.px = T.px[i]; c.y = c.py = T.py[i]; c.a = c.pa = a ?? Math.atan2(T.ty[i], T.tx[i]); c.vx = Math.cos(c.a) * v; c.vy = Math.sin(c.a) * v; c.vf = v; c.w = 0; c.z = 0; c.air = false; c.el = T.elAt ? T.elAt(i, c.x, c.y) : 0; };
const figure = { huit: Array.from({ length: 200 }, (_, i) => { const t = (i / 200) * 6.283; return [Math.sin(t) * 300, Math.sin(2 * t) * 150]; }), trefle: Array.from({ length: 260 }, (_, i) => { const t = (i / 260) * 6.283; return [Math.sin(t) + 2 * Math.sin(2 * t), Math.cos(t) - 2 * Math.cos(2 * t)].map((v) => v * 90); }) };

test('six circuits à ouvrages, sains dans les deux sens', () => {
  const attendu = { huit: [0, 1, 0], viaduc: [1, 0, 1], echangeur: [2, 0, 0], galeries: [0, 0, 2], mine: [0, 1, 1], noeud: [2, 1, 0] }; assert.equal(HUITS.length, 6);
  for (const d of HUITS) for (const rev of [false, true]) { const T = piste(d.id, rev), O = T.ouv; assert.deepEqual([O.ponts.length, O.niveaux.length, O.tunnels.length], attendu[d.id], d.id); assert.deepEqual(soucis(T), [], `${d.id} ${rev}`); assert.ok(placeById(d.id).neuf); for (const q of O.ponts) { assert.ok(Math.abs(T.el[q.h] - TABLIER) < 0.05, `${d.id} : le tablier est à ${T.el[q.h]}`); assert.ok(T.el[q.b] < 0.01); } let p = 0; if (T.el) for (let i = 0; i < T.n; i++) p = Math.max(p, Math.abs(T.el[(i + 1) % T.n] - T.el[i]) / T.ds); assert.ok(p < 0.26, `${d.id} : pente ${p}`); }
  assert.ok(!TRACKS.some((t) => HUITS.some((h) => h.id === t.id)), 'la carrière garde ses circuits');
});
test('le même pont passe au-dessus dans les deux sens', () => {
  for (const id of ['viaduc', 'echangeur', 'noeud']) { const A = piste(id), B = piste(id, true); for (const q of A.ouv.ponts) { const s = B.ouv.ponts.find((k) => Math.hypot(k.x - q.x, k.y - q.y) < 4); assert.ok(s, id); assert.ok(Math.abs(A.tx[q.h] * B.tx[s.h] + A.ty[q.h] * B.ty[s.h]) > 0.98, `${id} : l'autre route est montée`); } }
});
test('deux voitures sur deux niveaux ne se touchent pas ; au carrefour, si', () => {
  const jouer = (id, q) => { const T = piste(id), r = new Race(T, grille(2), { laps: 3, countdown: 0, unarmed: true }), [a, b] = r.cars; for (const c of [a, b]) c.brain = (_, k) => { k.ctl.gas = 0; k.ctl.brake = 0; k.ctl.steer = 0; }; poser(r, a, q[0], 12); poser(r, b, q[1], 12); const hp = [a.hp, b.hp]; let bump = 0; for (let i = 0; i < 40; i++) { r.step(H); for (const e of r.events.splice(0)) if (e.type === 'bump') bump++; } return { a, b, bump, hp }; };
  for (const id of ['viaduc', 'echangeur', 'noeud']) for (const q of piste(id).ouv.ponts) { const { a, b, bump } = jouer(id, [q.h, q.b]); assert.equal(bump, 0, id); assert.ok(ailleurs(a, b)); assert.ok(a.el > 4 && b.el < 0.5, `${a.el} ${b.el}`); assert.ok(Math.abs(Math.hypot(a.vx, a.vy) - 12) < 3 && Math.abs(Math.hypot(b.vx, b.vy) - 12) < 3, 'personne ne s\'arrête'); }
  for (const id of ['huit', 'mine', 'noeud']) for (const q of piste(id).ouv.niveaux) assert.ok(jouer(id, [q.i, q.j]).bump > 0, id);
});
test('les balles et le souffle restent à leur étage', () => {
  const T = piste('viaduc'), q = T.ouv.ponts[0], r = new Race(T, grille(2), { laps: 3, countdown: 0 }), [a, b] = r.cars; for (const c of [a, b]) c.brain = () => {}; poser(r, a, q.h); poser(r, b, q.b); assert.ok(!r.blast(b, a.x, a.y, 8, 10, a, a.el)); assert.ok(r.blast(a, a.x + 1, a.y, 8, 10, b, a.el) > 0);
});
test('des courses complètes : tout le monde trouve son chemin', () => {
  for (const [id, rev] of [['huit', false], ['viaduc', true], ['echangeur', false], ['noeud', true]]) { const r = new Race(piste(id, rev), grille(5), { laps: 2, seed: 7 }), N = {}; for (let i = 0; i < 120 * 240 && !r.over; i++) { r.step(H); for (const e of r.events.splice(0)) N[e.type] = (N[e.type] || 0) + 1; } const L = r.cars.filter((c) => c.finished || c.dead); assert.ok(L.length >= 4, `${id} : ${L.length} arrivés`); assert.ok((N.reset || 0) <= 3, `${id} : ${N.reset} remises en piste`); for (const c of r.cars) assert.ok(Number.isFinite(c.x + c.y + c.el), id); }
});
test('prendre la mauvaise branche au carrefour : prévenu, puis remis en piste', () => {
  const T = piste('huit'), q = T.ouv.niveaux[0], r = new Race(T, grille(1, true), { laps: 3, countdown: 0, unarmed: true }), c = r.player; c.brain = (_, k) => { k.ctl.gas = 0.5; k.ctl.brake = 0; k.ctl.steer = 0; }; c.auto = true; const i = q.i, a = Math.atan2(T.ty[q.j], T.tx[q.j]); poser(r, c, i, 16, a); const vu = []; for (let k = 0; k < 120 * 6; k++) { r.step(H); for (const e of r.events.splice(0)) if (e.type === 'egare' || e.type === 'reset') vu.push(e.type); } assert.deepEqual(vu.slice(0, 2), ['egare', 'reset']); assert.ok(c.lap <= 1, 'la coupe ne donne pas de tour');
});
test('sous un tunnel, la route est sèche et la police ne voit rien', () => {
  const T = piste('galeries'), t = T.ouv.tunnels[0], mi = (t.a + (t.m >> 1)) % T.n, dehors = (t.a + T.n - 40) % T.n; assert.equal(T.abri[mi], 1); assert.equal(T.abri[dehors], 0);
  const r = new Race(T, grille(2), { laps: 3, countdown: 0, glace: true, unarmed: true }), [c, o] = r.cars; for (const k of [c, o]) k.brain = (_, q) => { q.ctl.gas = q.ctl.brake = q.ctl.steer = 0; };
  const glisse = (i) => { poser(r, o, (i + (T.n >> 1)) % T.n); poser(r, c, i, 16); c.a += 0.5; for (let k = 0; k < 24; k++) { r.step(H); r.events.length = 0; } return Math.abs(-Math.sin(c.a) * c.vx + Math.cos(c.a) * c.vy); }; assert.ok(glisse(mi) < glisse(dehors) * 0.8, `dedans ${glisse(mi)}, dehors ${glisse(dehors)}`);
  const P = new Police(r, { prey: c }), voit = (i, j) => { poser(r, o, i); poser(r, c, j); return P.voit(o, Math.hypot(o.x - c.x, o.y - c.y)); }, loin = Math.round(24 / T.ds); assert.ok(voit(mi, mi + loin), 'dans le même tunnel, on se voit'); assert.ok(!voit((t.a + T.n - loin) % T.n, t.a + 6), 'de dehors, on ne voit pas dedans'); assert.ok(voit((t.a + T.n - 4) % T.n, t.a + 2), 'sauf en collant au pare-chocs');
});
test('Monaco a son tunnel, dans les deux sens', () => {
  const A = buildBig(placeById('monaco'), {}), B = buildBig(placeById('monaco'), { reverse: true }), milieu = (T) => { const t = T.ouv.tunnels[0], i = (t.a + (t.m >> 1)) % T.n; return [T.px[i], T.py[i], t.m * T.ds]; }, a = milieu(A), b = milieu(B); assert.equal(A.ouv.tunnels.length, 1); assert.ok(a[2] > 200 && a[2] < 330, `${a[2]} m`); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 12);
});
test('un circuit dessiné peut se croiser : pont, autre pont, passage à niveau, tunnels', () => {
  const P = polish(figure.huit, 'court'), hw = largeur('court', 'normal'); assert.equal(crossings(P).length, 1); assert.deepEqual(faults(P, 'court', hw), []); const N = plan(P, { hw }).O.noeuds[0], dessus = [];
  for (const [croix, type] of [[[], 'pont'], [[[N.x, N.y, 1]], 'pont'], [[[N.x + 5, N.y, 2]], 'niveau']]) { const t = cleanTrack(JSON.parse(JSON.stringify({ id: 'p-huit', nom: 'Essai', raw: P, taille: 'court', route: 'normal', galeries: 1, croix }))); assert.equal(t.galeries, 1); assert.equal((t.croix || []).length, croix.length); for (const reverse of [false, true]) { const T = buildTrack(t, { reverse }); assert.deepEqual(soucis(T), []); assert.equal(T.ouv.noeuds[0].type, type); assert.equal(T.ouv.tunnels.length, 1); if (type === 'pont' && !reverse) { const q = T.ouv.ponts[0]; dessus.push([T.tx[q.h], T.ty[q.h]]); } } }
  assert.ok(Math.abs(dessus[0][0] * dessus[1][0] + dessus[0][1] * dessus[1][1]) < 0.75, 'toucher le croisement échange les routes');
  const F = polish(figure.trefle, 'court'); assert.equal(crossings(F).length, CROISES); assert.deepEqual(faults(F, 'court', hw), []); assert.ok(faults(polish(figure.trefle, 'moyen'), 'moyen', largeur('moyen', 'normal')).length, 'un grand circuit ne se croise qu\'une fois');
  const vieux = cleanTrack({ id: 'p-vieux', raw: Array.from({ length: 80 }, (_, i) => [Math.cos(i / 12.73) * 160, Math.sin(i / 12.73) * 90]), taille: 'court', route: 'normal', sauts: 1 }); assert.ok(vieux && !vieux.noeuds?.length && !vieux.tunnels?.length, 'un ancien tracé ne change pas'); assert.equal(buildTrack(vieux).ouv ?? null, null);
});
test('vignettes et copilote connaissent les ouvrages', () => {
  for (const d of HUITS) { const v = apercu(d), T = piste(d.id); assert.equal(v.ponts.length, T.ouv.ponts.length); assert.equal(v.tunnels.length, T.ouv.tunnels.length); for (const L of [...v.ponts, ...v.tunnels]) assert.ok(L.length > 8 && L.every((p) => p.every(Number.isFinite))); }
  assert.equal(apercu(placeById('port')), null); const mots = new Set(HUITS.flatMap((d) => notesOf(piste(d.id)).filter((n) => n.mot).map((n) => { assert.match(fleche(n), /<svg/); return dire(n); }))); assert.deepEqual([...mots].sort(), ['croisement', 'pont', 'tunnel']);
});
test('les défis du jour déjà donnés ne changent pas ; les nouveaux circuits entrent le 5 janvier', () => {
  const h = createHash('md5'); for (let d = Date.UTC(2026, 11, 20); d < Date.UTC(2027, 0, 5); d += 864e5) { const m = dailyMix(new Date(d).toISOString().slice(0, 10)); assert.ok(!placeById(m.place).neuf); const { merite, boost, ...v } = m; assert.equal(merite, false); assert.equal(boost, true); for (const k of EXTRA_K) { assert.equal(v[k], false, k); delete v[k]; } h.update(JSON.stringify(v)); } assert.equal(h.digest('hex'), 'efc7fd7c584d9cc295d02837f69c8178');
  let n = 0; for (let k = 0; k < 400; k++) if (placeById(dailyMix(`2027-${String(1 + (k % 12)).padStart(2, '0')}-${String(6 + (k % 20)).padStart(2, '0')}`).place).neuf) n++; assert.ok(n > 0); let m = 0; for (let s = 1; s < 500; s++) { if (placeById(randomMix(s).place).neuf) m++; assert.ok(!placeById(randomMix(s, { ponts: false }).place).neuf); } assert.ok(m > 20, `${m} tirages`);
});
test('une mission sur chaque ouvrage', () => { for (const id of ['huit', 'viaduc', 'echangeur', 'galeries', 'noeud']) assert.ok(MISSIONS.some((m) => m.mix?.place === id), id); assert.equal(PLACES.filter((p) => p.neuf).length, 6); });
