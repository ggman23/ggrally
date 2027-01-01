// San Francisco : le Golden Gate se traverse en entier dans les deux sens, et les rues montent et redescendent pour de vrai.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chargerVille, buildVille } from '../js/ville.js';
import { Race } from '../js/sim.js';
import { newFiche } from '../js/viree.js';
import { buildBig } from '../js/bigtrack.js';
import * as M from '../js/modes.js';
import { placeById } from '../js/data/places.js';
import { MONUMENTS } from '../js/data/reperes.js';
import { racerById, fightStats } from '../js/data/race.js';

await chargerVille('sanfrancisco'); const T = buildVille('sanfrancisco'), H = 1 / 120, nom = (i) => T.noms[T.A[T.ed[i]].nom], GG = 'Golden Gate Bridge', lieu = (n) => T.repere.find((l) => l.nom === n);
const monter = () => { const c = racerById('mistral'), r = new Race(T, [{ isPlayer: true, did: 'me', name: 'Moi', car: c, up: {}, stats: fightStats(c, {}, true), color: '#d9280f', color2: '#fff', num: 9, pattern: 'uni', life: 1.4, at: { x: 0, y: 0 } }], { mode: 'jeu', unarmed: true, special: false, countdown: 0, seed: 7, rubber: 1, balade: { ville: true, monde: newFiche(), n: 0 } }); return { r, P: r.player }; };
const poser = (P, i, s = 1) => { P.x = P.px = T.px[i]; P.y = P.py = T.py[i]; P.i = i; P.el = T.zs[i]; P.a = Math.atan2(T.ty[i] * s, T.tx[i] * s); P.vx = P.vy = P.vf = P.w = 0; };
const auBout = (s, y) => { let b = -1, d = 1e9; for (let i = 0; i < T.n; i++) if (nom(i) === GG && T.ty[i] * s > 0 && Math.abs(T.py[i] - y) < d) { d = Math.abs(T.py[i] - y); b = i; } return b; };
// suit la rue devant la voiture, à la vitesse demandée ; `ecart` : à quelle distance de l'axe
const suivre = (P, v, ecart = 0) => { const i = P.i, c = T.tx[i] * Math.cos(P.a) + T.ty[i] * Math.sin(P.a) > 0 ? 1 : -1, o = T.offsetAt(i, P.x, P.y) * c; let w = Math.atan2(T.ty[i] * c, T.tx[i] * c) - P.a - (o - ecart) * 0.05; while (w > Math.PI) w -= 2 * Math.PI; while (w < -Math.PI) w += 2 * Math.PI; P.ctl.steer = Math.max(-1, Math.min(1, w * 2.5)); P.ctl.gas = P.vf < v ? 1 : 0; P.ctl.brake = P.vf > v + 3 ? 1 : 0; };

for (const [sens, d, y0, y1] of [['vers le nord', -1, -240, -2960], ['vers le sud', 1, -2975, -290]]) test(`le Golden Gate se traverse en entier ${sens}`, () => {
  const { r, P } = monter(), i0 = auBout(d, y0); assert.ok(i0 >= 0); poser(P, i0); let haut = 0, t = 0, fin = false; for (; t < 130 && !fin; t += H) { suivre(P, 32); r.step(H); r.events.length = 0; if (!P.air) assert.ok(Math.abs(P.el - T.zs[P.i]) < 1.5, `à ${P.y | 0}, ${P.el.toFixed(1)} pour ${T.zs[P.i].toFixed(1)}`); haut = Math.max(haut, P.el); fin = d < 0 ? P.y < y1 : P.y > y1; }
  assert.ok(fin, `arrêt en ${P.x | 0}, ${P.y | 0}`); assert.ok(haut > 77 && haut < 82, `${haut}`); assert.equal(P.dead, false); assert.ok(P.hp >= P.hpMax * 0.98, `${P.hp} sur ${P.hpMax}`);
});
test('personne ne tombe du pont : le garde-corps tient, des deux côtés', () => {
  for (const d of [-1, 1]) for (const s of [-1, 1]) { const { r, P } = monter(); poser(P, auBout(d, -1500)); for (let t = 0; t < 7; t += H) { P.ctl.gas = 1; P.ctl.steer = t > 2.5 ? s * 0.5 : 0; r.step(H); r.events.length = 0; assert.ok(P.el > 70, `tombé en ${P.x | 0}, ${P.y | 0} à ${P.el}`); } }
});
test('sous le pont on est bien dessous, et Fort Point se visite', () => {
  const F = lieu('Fort Point'), i = T.acces(F); assert.ok(Math.hypot(T.px[i] - F.x, T.py[i] - F.y) < 160); assert.ok(T.zs[i] < 20, `${T.zs[i]}`); const V = lieu('Belvédère de Vista Point'), j = T.acces(V); assert.ok(Math.hypot(T.px[j] - V.x, T.py[j] - V.y) < 90); assert.ok(T.zs[j] > 50);
});
test('les collines ont leur hauteur et leurs pentes', () => {
  const h = (n) => T.sol(lieu(n).x, lieu(n).y); for (const [n, a, b] of [['Coit Tower', 65, 92], ['Grace Cathedral', 75, 105], ['Union Square', 8, 30], ['Ferry Building', 0, 8], ['Alamo', 0, 0]]) if (b) assert.ok(h(n) > a && h(n) < b, `${n} : ${h(n).toFixed(0)} m`);
  const raide = (rue) => { let m = 0; for (const e of T.A) if (T.noms[e.nom] === rue && !e.pont) for (let q = 5; q < e.n; q++) m = Math.max(m, Math.abs(T.zs[e.o + q] - T.zs[e.o + q - 5]) / (5 * e.ds)); return m; }; for (const [rue, a] of [['Filbert Street', 0.24], ['Lombard Street', 0.15], ['Hyde Street', 0.15], ['Jones Street', 0.2]]) assert.ok(raide(rue) > a, `${rue} : ${(raide(rue) * 100).toFixed(0)} %`);
});
test('les deux circuits : le pont dans les deux sens, et Lombard Street ; tout le monde finit', () => {
  for (const [id, haut, pente] of [['r-sanfrancisco2', 70, 0.06], ['r-sanfrancisco', 70, 0.15]]) {
    const C = buildBig(placeById(id)), z = (i) => C.el[i], hi = Math.max(...C.el), lo = Math.min(...C.el); assert.ok(hi - lo > 45 && hi > haut, `${id} ${lo} ${hi}`); let m = 0; for (let i = 6; i < C.n; i++) m = Math.max(m, Math.abs(z(i) - z(i - 6)) / (6 * C.len / C.n)); assert.ok(m > pente && m < 0.24, `${id} ${m}`);
    if (id === 'r-sanfrancisco2') { const P = T.monuments.filter((q) => /^pylône/.test(q.nom)); assert.equal(P.length, 2); for (const p of P) { let n = 0; for (let i = 0; i < C.n; i++) { const j = (i + 1) % C.n, a = (C.px[i] - p.x) * p.ux + (C.py[i] - p.y) * p.uy, b = (C.px[j] - p.x) * p.ux + (C.py[j] - p.y) * p.uy; if (a * b <= 0 && a !== b && Math.hypot(C.px[i] - p.x, C.py[i] - p.y) < 14) n++; } assert.equal(n, 2, p.nom); } }
    const E = M.pureField(M.newPro(), { car: 'wrc', track: id, size: 6, seed: 5 }).map((e, i) => ({ ...e, slot: i })), r = new Race(C, E, { mode: 'course', laps: 1, seed: 3, countdown: 0, rubber: 0 }); let remis = 0; for (let t = 0; t < 120 * 400 && !r.cars.every((c) => c.finished); t++) { r.step(1 / 120); remis += r.events.filter((e) => e.type === 'reset').length; r.events.length = 0; } assert.ok(r.cars.every((c) => c.finished), id); assert.ok(remis < 3, `${id} ${remis}`);
  }
});
test('aucun monument n\'est posé en travers d\'une rue', () => {
  for (const m of T.monuments) for (const [a, b, c, d = c] of MONUMENTS.sanfrancisco[m.nom].pieds || []) for (let i = 0; i < T.n; i++) { const x = T.px[i] - m.x, y = T.py[i] - m.y; if (Math.abs(x) < 90 && Math.abs(y) < 90 && Math.abs(x * m.ux + y * m.uy - a) < c && Math.abs(y * m.ux - x * m.uy - b) < d) assert.fail(`${m.nom} sur ${nom(i)}`); }
});
