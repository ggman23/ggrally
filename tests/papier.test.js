// La course sur papier : la feuille, ce qui est permis, le tracé parfait, les robots, le carnet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { feuille, genreCoup, dedans, noeud, coupe, portee, resoudre, depart, parfait, partie, cleanPapier, bilanPapier, cleanCarnetP, joindreP, relireP, coupsDe, medPapier, Papier, cleP, VM } from '../js/papier.js';
import { FAM_P, ficheP } from '../js/data/papier.js';
import { placeById } from '../js/data/places.js';
import { PLAYER_TINTS, sanitizePro } from '../js/modes.js';
import { mergePro } from '../js/save.js';

const jusquauBout = (g, f = () => g.robot()) => { for (let i = 0; i < 20000 && !g.fin; i++) { assert.ok(g.choix().some((c) => c.t !== 'non'), 'toujours quelque chose à jouer'); g.jouer(f(g)); for (const j of g.J) if (j.fini === null) assert.ok(noeud(g.F, j.x, j.y) >= 0, 'sur un croisement de la piste'); } assert.ok(g.fin); };
test('les fiches disent vrai : le format et le tracé parfait', () => {
  const T = Object.values(FAM_P).flatMap(([, L]) => L); assert.ok(T.length > 150); for (const [id] of T) assert.ok(placeById(id), id); for (let i = 0; i < T.length; i += 9) { const [id, n, p] = T[i], F = feuille(id); assert.ok(F, id); assert.equal(F.page, p, id); assert.equal(parfait(F, 1), n, id); }
  for (const id of ['suzuka', 'billard', 'rien']) assert.ok(feuille(id) === null, `${id} ne tient pas sur une feuille`);
});
test('un trait ne sort pas de la piste et ne recule pas par-dessus la ligne', () => {
  const F = feuille('port'), { x, y, tx, ty } = F.ligne, D = depart(F, 8, 1); assert.equal(D.length, 8); assert.equal(new Set(D.map((d) => d.slice(0, 2).join())).size, 8); for (const [u, v] of D) { assert.ok(dedans(F, u, v)); assert.ok((u - x) * tx + (v - y) * ty >= 0, 'devant la ligne'); }
  const [u, v] = D[0], r = [-Math.round(tx * 4), -Math.round(ty * 4)]; assert.ok(coupe(F, u, v, ...r) < 0); assert.equal(genreCoup(F, u, v, ...r), 0); const p = portee(F, u, v, -Math.round(ty * 9), Math.round(tx * 9)); assert.ok(p < 1 && p > 0);
});
test('le tracé parfait est jouable, et personne ne fait mieux', () => {
  for (const [id, tours] of [['port', 1], ['monza', 2]]) { const F = feuille(id), g = new Papier(F, { J: [{ name: 'x', tint: '#fff' }], tours, lvl: 2 }), n = parfait(F, tours); jusquauBout(g, () => g.choix().reduce((a, c) => (c.n < a.n ? c : a))); assert.equal(coupsDe(g.J[0]), n); assert.equal(g.J[0].tours, tours); assert.equal(g.J[0].sorties, 0); }
  assert.ok(resoudre(feuille('port'), 2).length > 0);
});
test('sortir de la piste : on repart arrêté, après un ou deux tours', () => {
  const g = partie(cleanPapier({ lieu: 'port', robots: 0, joueurs: 2 }), ['A', 'B'], PLAYER_TINTS, 1), j = g.j, { tx, ty } = g.F.ligne, dx = Math.round(-ty), dy = Math.round(tx); let r, n = 0; while (r !== 'sortie' && n++ < 60) { if (g.j !== j) { const c = g.choix().find((q) => !q.vx && !q.vy); r = null; g.jouer(c || g.robot()); continue; } const c = g.choix().find((q) => q.ax === dx && q.ay === dy); r = g.jouer(c.t === 'pris' ? g.choix().find((q) => q.t === 'mur') : c); }
  assert.equal(r, 'sortie'); assert.equal(j.vx + j.vy, 0); assert.equal(j.sorties, 1); assert.ok(j.P.some((p) => p[2] === 1)); assert.ok(noeud(g.F, j.x, j.y) >= 0); assert.ok(g.j !== j, 'à l\'autre');
});
test('l\'encre tient l\'élan, et le circuit reste faisable', () => {
  const F = feuille('port', { encre: true, seed: 5 }); assert.ok(F.taches.length > 3); assert.ok(parfait(F, 1) < 90); const i = F.encre.indexOf(1), g = new Papier(F, { J: [{ name: 'x', tint: '#fff' }] }); [g.j.x, g.j.y] = F.N[i]; g.j.vx = 1; const L = g.choix().filter((c) => c.t !== 'non'); assert.equal(L.length, 1); assert.deepEqual([L[0].ax, L[0].ay], [0, 0]);
});
test('les robots vont au bout, et le premier de la classe compte mieux que le distrait', () => {
  const moy = (lvl) => { let s = 0, n = 0; for (const seed of [1, 2, 3]) { const g = partie(cleanPapier({ lieu: 'port', robots: 5, joueurs: 1, lvl }), ['x'], PLAYER_TINTS, seed); jusquauBout(g); for (const j of g.J) { s += coupsDe(j); n++; } } return s / n; }; const M = [0, 1, 2].map(moy); assert.ok(M[0] > M[1] + 4 && M[1] > M[2] + 4, M.join()); assert.ok(M[2] < 70);
});
test('seize autour de la feuille : chacun sa place, chacun son tour', () => {
  const s = cleanPapier({ lieu: 'monza', robots: 5, joueurs: 16 }), g = partie(s, Array.from({ length: 16 }, (_, i) => `J${i}`), PLAYER_TINTS, 3); assert.equal(g.J.length, 16); jusquauBout(g); const C = g.classement(); for (let i = 1; i < 16; i++) assert.ok(C[i - 1].fini <= C[i].fini);
});
test('bilan : médaille seul, place contre des robots, rien entre amis', () => {
  const pro = { cash: 0 }, s = cleanPapier({ lieu: 'port', robots: 0 }), jouer = (lvl, o = {}) => { const q = cleanPapier({ ...s, lvl, ...o }), g = partie(q, Array.from({ length: q.joueurs }, (_, i) => `J${i}`), PLAYER_TINTS, 2); jusquauBout(g); return bilanPapier(pro, q, g); }; const a = jouer(2); assert.ok(a.solo && a.m >= 0 && a.prime > 0); assert.equal(pro.papier[cleP(s)], a.v); const c = pro.cash, b = jouer(0); assert.ok(!b.prime && !b.rec); assert.equal(pro.cash, c); const r = jouer(1, { robots: 3 }); assert.ok(r.pos >= 1 && r.prime > 0); const d = pro.cash, e = jouer(1, { joueurs: 3 }); assert.ok(e.amis && !e.prime); assert.equal(pro.cash, d); assert.deepEqual(medPapier(62), [65, 70, 79]);
});
test('réglages, carnet et partie en plan : tout se relit, même abîmé', () => {
  assert.deepEqual(cleanPapier({ lieu: 'zz', joueurs: 99, robots: 4, lvl: 9, tours: 8 }), { lieu: 'port', joueurs: 16, robots: 2, lvl: 1, tours: 1, encre: false, conseils: true }); assert.ok(ficheP('port')); assert.deepEqual(cleanCarnetP({ 'q/port/1': 64, 'q/port/9': 3, x: 1, c: { n: 'a', v: 2 } }), { 'q/port/1': 64, c: { n: 0, v: 2 } }); assert.deepEqual(joindreP({ 'q/port/1': 64, c: { n: 3, v: 1 } }, { 'q/port/1': 62, c: { n: 2, v: 2 } }), { 'q/port/1': 62, c: { n: 3, v: 2 } });
  const P = sanitizePro({ papier: { 'q/port/1': 64 } }); assert.equal(P.papier['q/port/1'], 64); assert.equal(mergePro(P, sanitizePro({ papier: { 'q/port/1': 63 } })).papier['q/port/1'], 63);
  const s = cleanPapier({ lieu: 'port', joueurs: 2, robots: 1 }), g = partie(s, ['A', 'B'], PLAYER_TINTS, 4); for (let i = 0; i < 31; i++) g.jouer(g.robot()); const d = JSON.parse(JSON.stringify({ s, seed: 4, g: g.garder() })), q = relireP(d, PLAYER_TINTS); assert.ok(q); assert.equal(q.g.manche, g.manche); assert.equal(q.g.j.name, g.j.name); assert.deepEqual(q.g.J.map((j) => [j.x, j.y, j.vx, j.vy]), g.J.map((j) => [j.x, j.y, j.vx, j.vy])); jusquauBout(q.g);
  for (const mal of [null, {}, { s }, { s, g: { J: [] } }, { ...d, g: { ...d.g, J: [{ ...d.g.J[0], x: 'a' }] } }, { ...d, g: { ...d.g, J: [{ ...d.g.J[0], vx: VM + 5 }] } }]) assert.ok(relireP(mal, PLAYER_TINTS) === null);
});
