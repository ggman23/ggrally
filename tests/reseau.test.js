// Une course sur plusieurs téléphones : chacun simule sa voiture, et le réseau, lent ou pressé, ne doit rien fausser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race } from '../js/sim.js';
import { buildTrack } from '../js/track.js';
import { placeById } from '../js/data/places.js';
import { rng } from '../js/util.js';
import * as N from '../js/reseau.js';

const T = buildTrack(placeById('port'));
// n appareils, un réseau qui met `lat` ms (avec de la gigue) ; rend les convois et les courses
function monde(n, { lat = 25, gigue = 15, bots = 2, tours = 1, perte = 0, der = null } = {}) {
  const R = rng(7), J = Array.from({ length: n }, (_, i) => ({ id: i + 1, nom: 'ABCDEFGHIJKLMNOP'[i], col: N.TEINTES_R[i], car: ['mistral', 'gtv8', 'puce', 'rs', 'taureau', 'baronne', 'sept', 'berlinette'][i % 8] })), D = N.cleanDepart(JSON.parse(JSON.stringify(N.depart({ n: 1, reg: { place: 'port', tours, bots, lvl: 1 }, J, seed: 42, der })))); let h = 0; const file = [];
  const A = J.map((j) => { const { E, opts } = N.plateau(D, j.id), r = new Race(T, E, { ...opts, laps: tours }); r.player.auto = true; const c = new N.Convoi(r, D, j.id, () => h); c.partir(1000 + 3600); return { j, r, c }; });
  const envoyer = (de, o) => { const m = JSON.stringify(o); for (const a of A) if (a.j.id !== de && !(o.k === 'e' && R() < perte)) file.push([h + lat + R() * gigue, a, de, m]); };
  const pas = () => { h += 1000 / 60; for (let i = 0; i < file.length; i++) if (file[i][0] <= h) { const [, a, de, m] = file.splice(i--, 1)[0]; a.c.recevoir(JSON.parse(m), de); } if (h > 1000) for (const a of A) { a.c.caler(); a.r.step(1 / 120); a.r.step(1 / 120); a.r.events.length = 0; for (const o of a.c.sortir(1 / 60)) envoyer(a.j.id, o); } };
  return { A, D, pas, get h() { return h; } };
}

test('les réglages et le départ se vérifient à l\'arrivée', () => {
  assert.equal(N.cleanReg({ place: 'cuve', tours: 99, bots: 40 }).place, 'port'); assert.equal(N.cleanReg({ bots: 40 }).bots, 15); assert.equal(N.cleanNom('<img src=x>\n'), 'img src=x');
  const D = N.depart({ n: 3, reg: { bots: 12 }, J: Array.from({ length: 6 }, (_, i) => ({ id: i + 1, nom: '', car: 'xxx' })), seed: 9 }); assert.equal(D.J.length + D.reg.bots, 16, 'seize voitures au plus'); assert.deepEqual([...D.grille].sort((a, b) => a - b), Array.from({ length: 16 }, (_, i) => i)); assert.equal(D.J[2].nom, 'Joueur 3'); assert.equal(D.J[0].car, 'mistral'); assert.ok(N.cleanDepart(D));
  for (const f of [(o) => { o.grille[0] = 9; }, (o) => { o.J = []; }, (o) => { o.J = null; }, (o) => { o.grille = 'x'; }, (o) => { o.J = Array(20).fill({}); }]) { const o = JSON.parse(JSON.stringify(D)); f(o); assert.equal(N.cleanDepart(o), null); } assert.equal(N.cleanDepart(null), null);
  const J = N.teindre([{ col: '#e23a22' }, { col: '#e23a22' }, { col: '#2f7de0' }]); assert.equal(new Set(J.map((j) => j.col)).size, 3);
});

test('tous les appareils construisent le même plateau', () => {
  const { A } = monde(3, { bots: 4 }), S = A.map((a) => a.r.cars.map((c) => [c.name, c.color, c.car.id, c.st.vmax.toFixed(6), c.st.acc.toFixed(6), c.x.toFixed(4)].join('|'))); assert.deepEqual(S[1], S[0]); assert.deepEqual(S[2], S[0]); for (const [i, a] of A.entries()) { assert.equal(a.r.player.id, i); assert.equal(a.r.humains.length, 1); assert.equal(a.c.miens.length, i ? 1 : 5, 'les robots sont chez celui qui reçoit'); }
});

test('la voiture des autres est là où elle est vraiment', () => {
  const M = monde(3, { lat: 30, gigue: 20, perte: 0.1 }), E = []; let saut = 0; const av = new Map(); for (let k = 0; k < 60 * 24; k++) { M.pas(); if (M.h < 9000) continue; for (const a of M.A) for (const b of M.A) if (a !== b && !b.r.player.finished) { const v = a.r.cars[b.r.player.id], w = b.r.player, cle = a.j.id + '/' + b.j.id, o = av.get(cle), n = Math.hypot(v.x, v.y); E.push(Math.hypot(v.x - w.x, v.y - w.y)); if (o) saut = Math.max(saut, Math.hypot(v.x - o[0], v.y - o[1]) - Math.hypot(w.vx, w.vy) / 60); av.set(cle, [v.x, v.y]); } }
  E.sort((x, y) => x - y); const med = E[E.length >> 1], p95 = E[Math.floor(E.length * 0.95)]; assert.ok(E.length > 2000); assert.ok(med < 0.5, `écart médian ${med.toFixed(2)} m`); assert.ok(p95 < 2, `95 % sous ${p95.toFixed(2)} m`); assert.ok(saut < 2.2, `saut maximal ${saut.toFixed(2)} m`);
});

test('tout le monde part ensemble et lit le même classement', () => {
  const M = monde(4, { bots: 3, tours: 1 }); let g = 0; const go = M.A.map(() => 0); while (g++ < 60 * 90 && !M.A.every((a) => a.r.cars.every((c) => c.finished))) { M.pas(); M.A.forEach((a, i) => { if (!go[i] && a.r.countdown <= 0) go[i] = M.h; }); }
  assert.ok(Math.max(...go) - Math.min(...go) < 20, 'même départ'); const L = M.A.map((a) => a.c.table().map((e) => `${e.pos} ${e.nom} ${e.t}`)); assert.equal(L[0].length, 7); assert.ok(M.A[0].c.table().every((e) => e.t > 10)); for (const l of L.slice(1)) assert.deepEqual(l, L[0]); assert.ok(M.A.every((a) => a.r.over));
  const t = N.cleanTable(JSON.parse(JSON.stringify(M.A[0].c.table()))); assert.deepEqual(t.map((e) => e.nom), M.A[0].c.table().map((e) => e.nom)); const der = M.A[0].c.table().map((e) => e.i), D2 = N.depart({ n: 2, reg: { ...M.D.reg }, J: M.D.J, der, seed: 5 }); assert.equal(D2.grille[der[6]], 0, 'le dernier part devant');
});

test('on ne parle que pour sa voiture, et un départ ne bloque personne', () => {
  const M = monde(3, { bots: 1 }); for (let k = 0; k < 60 * 8; k++) M.pas(); const [a, b] = M.A, x = a.r.cars[1].x; a.c.recevoir({ k: 'e', c: [[1, M.h + 50, 0, 0, 0, 0, 0, 0, 0, 9999, 0]] }, 3); assert.equal(a.c.P.get(1).e.p < 9999, true); assert.equal(a.r.cars[1].x, x); assert.equal(a.c.recevoir({ k: 'fin', i: 1, t: 1 }, 3), null); assert.equal(a.c.recevoir({ k: 'fin', i: 0, t: 1 }, 2), null, 'ni pour la mienne');
  for (const o of [{ k: 'e' }, { k: 'e', c: [null, [1], ['a', 'b']] }, { k: 'e', c: [[1, NaN, 0, 0, 0, 0, 0, 0, 0, 0, 0]] }, { k: 'fin', i: 99 }, {}]) a.c.recevoir(o, 2);
  const c = a.c.quitter(2); assert.equal(c.name, 'B'); assert.ok(c.out); assert.equal(a.c.quitter(2), null); assert.equal(a.c.table().at(-1).nom, 'B'); assert.ok(a.c.table().at(-1).parti); assert.equal(a.c.tousFini, false); void b;
});

test('un appareil muet : sa voiture s\'arrête au lieu de filer tout droit', () => {
  const M = monde(2, { bots: 0 }); for (let k = 0; k < 60 * 12; k++) M.pas(); const a = M.A[0], v = a.r.cars[1]; M.A.pop(); const x = v.x, y = v.y; for (let k = 0; k < 60 * 3; k++) M.pas(); assert.ok(Math.hypot(v.x - x, v.y - y) < 40); assert.equal(v.vx, 0);
});

test('à seize : les positions restent justes, avec deux fois moins de messages chacun', () => {
  const M = monde(16, { bots: 0, lat: 40, gigue: 25 }), E = []; assert.equal(M.D.J.length, 16); assert.equal(new Set(M.D.J.map((j) => j.col)).size, 16); for (let k = 0; k < 60 * 13; k++) { M.pas(); if (M.h > 8000 && k % 6 === 0) for (const a of M.A.slice(0, 3)) for (const b of M.A) if (a !== b) { const v = a.r.cars[b.r.player.id], w = b.r.player; E.push(Math.hypot(v.x - w.x, v.y - w.y)); } }
  E.sort((x, y) => x - y); assert.ok(E.length > 1000); assert.ok(E[E.length >> 1] < 0.8, `écart médian ${E[E.length >> 1].toFixed(2)} m`); assert.ok(E[Math.floor(E.length * 0.95)] < 3.5, `95 % sous ${E[Math.floor(E.length * 0.95)].toFixed(2)} m`);
  const c = M.A[0].c; let n = 0; for (let k = 0; k < 120; k++) n += c.sortir(1 / 60).filter((o) => o.k === 'e').length; assert.ok(n > 24 && n < 36, `${n} messages en deux secondes`);
});
