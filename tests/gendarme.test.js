// La gendarmerie : enquêtes solubles, services jouables à tous les grades, sauvegarde.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/gendarme.js';
import { placeById } from '../js/data/places.js';
import { racerById } from '../js/data/race.js';
import { buildTrack } from '../js/track.js';
import { Race } from '../js/sim.js';
import { Lecon } from '../js/lecon.js';
import { rng } from '../js/util.js';
import { newPro, sanitizePro } from '../js/modes.js';
import { mergePro } from '../js/save.js';

const copie = (o) => JSON.parse(JSON.stringify(o)), T = {}, piste = (id) => (T[id] ||= buildTrack(placeById(id), {})), moi = { name: 'Moi', color: '#d42810', color2: '#fff', pattern: 'uni', num: 7 };
// enquête menée avec logique : on écarte ce que les témoins excluent, on accuse quand il ne reste qu'un nom ou plus de temps
const carriere = (p, seed, max = 400) => { const S = G.nouvelle(seed), R = rng(seed * 7 + 1), H = []; let n = 0; while (G.grade(S) < G.GRADES.length - 1 && n++ < max) { const A = S.aff, P = G.possibles(A); assert.ok(P.includes(A.qui), 'le coupable n\'est jamais innocenté'); if (P.length === 1 || !A.jobs.length) { const c = P[Math.floor(R() * P.length)]; A.out = [0, 1, 2, 3, 4, 5].filter((i) => i !== c); assert.ok(G.accuser(S)); const o = G.finArret(S, R() < p + 0.1); if (o.fin) H.push(o.cas); } else G.finService(S, Math.floor(R() * A.jobs.length), R() < p); assert.deepEqual(G.cleanGendarme(copie(S)), S); } return { S, n, H }; };

test('les données se tiennent', () => {
  for (const id of Object.keys(G.PARC)) assert.ok(racerById(id), id); assert.equal(new Set(G.GENS.map((g) => g[0])).size, G.GENS.length); assert.equal(new Set(G.AFFAIRES.map((a) => a.id)).size, G.AFFAIRES.length); for (const [, v] of Object.entries(G.TRAITS.lieu.v)) assert.ok(placeById(v[1]), v[1]);
  let x = -1; for (const [, q] of G.GRADES) { assert.ok(q > x); x = q; }
});
test('on finit colonel, plus vite si on est bon', () => { const a = carriere(0.85, 2), b = carriere(0.35, 2); assert.equal(G.grade(a.S), G.GRADES.length - 1); assert.equal(G.grade(b.S), G.GRADES.length - 1); assert.ok(a.n < b.n); assert.ok(a.H.filter((h) => h === 'resolue').length > b.H.length * 0.3); });
test('six suspects différents, et des témoins qui suffisent quand on réussit tout', () => { let seul = 0; for (let s = 1; s <= 40; s++) { const S = G.nouvelle(s), A = S.aff; assert.equal(new Set(A.sus.map((q) => q.g)).size, 6); while (S.aff.jobs.length && G.possibles(A).length > 1) G.finService(S, 0, true); if (G.possibles(A).length === 1) seul++; } assert.ok(seul >= 32, `${seul} affaires sur 40 résolues par les seuls indices`); });
test('on n\'accuse qu\'une fois, et seulement s\'il reste un nom', () => { const S = G.nouvelle(8); assert.equal(G.accuser(S), false); for (let i = 0; i < 5; i++) G.ecarter(S, i); assert.deepEqual(G.restants(S.aff), [5]); assert.equal(G.accuser(S), true); assert.equal(G.accuser(S), false); G.ecarter(S, 0); assert.equal(S.aff.out.length, 5); });
test('le magasin ne fait pas crédit', () => { const S = G.nouvelle(8); assert.equal(G.acheter(S, 'mat', 'radio'), false); S.dot = 6; assert.equal(G.acheter(S, 'mat', 'radio'), true); assert.equal(S.dot, 0); assert.equal(G.acheter(S, 'mat', 'radio'), false); assert.equal(G.prendre(S, 'moto'), false); S.dot = 4; assert.ok(G.acheter(S, 'parc', 'moto')); assert.ok(G.prendre(S, 'moto')); assert.equal(G.acheter(S, 'mat', 'canon'), false); });
test('sauvegarde : bêtises écartées, la partie la plus récente gagne', () => { for (const x of [null, 3, [], {}, { aff: 3 }, { xp: -5, parc: ['fusée'], car: 'fusée' }]) { const c = G.cleanGendarme(x); if (c) { assert.ok(c.xp >= 0); assert.ok(c.parc.includes(c.car)); assert.ok(c.aff); } } const S = G.nouvelle(5), P = newPro(), Q = newPro(); P.gend = { ...copie(S), t: 10, xp: 5 }; Q.gend = { ...copie(S), t: 20, xp: 95 }; assert.equal(mergePro(P, Q).gend.xp, 95); assert.equal(mergePro(Q, P).gend.xp, 95); assert.equal(sanitizePro(copie(Q)).gend.xp, 95); });
test('chaque service se lance et tourne, à chaque grade, avec tout le matériel et sans rien', () => {
  const vus = new Set(); for (const xp of [0, 500, 1200, 2200]) for (const tout of [false, true]) { const S = G.nouvelle(5 + xp); S.xp = xp; if (tout) { for (const m of Object.keys(G.MATERIEL)) S.mat[m] = true; S.parc = Object.keys(G.PARC); S.car = 'gtv8'; } const types = new Set(); for (let k = 0; k < 24 && types.size < G.ouverts(S).length; k++) { S.aff.jour = k % 6; S.aff.rate = k; G.journee(S); for (const j of S.aff.jobs) { if (types.has(j.type)) continue; types.add(j.type); vus.add(j.type); const B = G.monter(S, j, moi), r = new Race(piste(j.place), B.E, { ...B.opts, countdown: 0.2 }); r.player.auto = true; for (let i = 0; i < 240; i++) { r.step(1 / 120); r.events.length = 0; } assert.ok(Number.isFinite(r.player.x), `${j.type} ${xp}`); assert.ok(r.time > 1); } } assert.equal(types.size, G.ouverts(S).length); }
  assert.deepEqual([...vus].sort(), Object.keys(G.SERVICES).filter((s) => s !== 'arret').sort());
});
test('une filature réussie et une arrestation montée pour chaque suspect', () => {
  const S = G.nouvelle(5); let j; for (let k = 0; !j; k++) { S.aff.rate = k; G.journee(S); j = S.aff.jobs.find((q) => q.type === 'filature'); } const B = G.monter(S, j, moi), r = new Race(piste(j.place), B.E, B.opts); r.player.auto = true; r.player.brain = Lecon.auto(r.rules); for (let i = 0; i < 120 * 150 && !r.rules.done; i++) { r.step(1 / 120); r.events.length = 0; } assert.ok(r.rules.done?.win);
  for (let i = 0; i < 6; i++) { S.aff.acc = i; const q = G.job(S, 'arret'), C = G.monter(S, q, moi), z = new Race(piste(q.place), C.E, C.opts); assert.ok(z.rules.runner.cur, `suspect ${i}`); }
});
test('un fuyard serré jusqu\'au bout est arrêté : la jauge ne retombe plus au dernier moment', () => { const S = G.nouvelle(5); S.aff.acc = 0; const j = G.job(S, 'arret'), B = G.monter(S, j, moi), r = new Race(piste(j.place), B.E, { ...B.opts, countdown: 0.1 }); r.player.auto = true; for (let i = 0; i < 60; i++) r.step(1 / 120); const o = r.rules.runner.cur; o.arrest = 1; r.events.length = 0; for (let i = 0; i < 4; i++) r.step(1 / 120); assert.ok(r.rules.done?.win || o.pris || r.rules.runner.cur !== o || r.rules.runner.k > 0); });
