// Les sports : une partie entière de chacun, jouée par un joueur de bois, puis les règles qui comptent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGame } from '../js/jeux.js';
import { placeById } from '../js/data/places.js';
import { buildTrack } from '../js/track.js';
import { Race } from '../js/sim.js';
import { SPORTS, GOLF, TABLE, QUAI, TERRAINS, medGolf } from '../js/data/sports.js';
import { cleanSport, bilanSport, cleanSports, estSport } from '../js/matchs.js';
import { pilote } from './pilotes.js';
import { MURS, CASSE, LOTS_B } from '../js/data/briques.js';

const pistes = {}, H = 1 / 120;
const lancer = (o, seed = 1) => { const b = buildGame({ car: 'mistral', lvl: 1, names: ['Moi'], ...o }, undefined, seed), T = (pistes[b.track] ||= buildTrack(placeById(b.track))), r = new Race(T, b.E, b.opts); return { r, g: r.rules.game, b }; };
const jouer = (r, g, max = 1500, voir) => { const ev = {}; while (!r.rules.done && r.time < max) { pilote(r, g); r.step(H); for (const e of r.events) ev[e.type] = (ev[e.type] || 0) + 1; r.events.length = 0; voir?.(); for (const c of r.cars) if (!Number.isFinite(c.x + c.y + c.vx + c.vy + c.a)) throw new Error('position perdue'); } return ev; };
const pas = (r, s, f) => { for (let i = 0; i < s * 120; i++) { f?.(); r.step(H); } };

for (const jeu of Object.keys(SPORTS).filter(estSport)) test(`${jeu} : une partie va au bout, seul puis à trois`, () => {
  for (const [names, seed] of [[['Moi'], 3], [['Ana', 'Bo', 'Cy'], 4]]) {
    const { r, g } = lancer({ jeu, names, contre: 'robot', trous: names.length > 1 ? 3 : 9 }, seed); jouer(r, g); assert.ok(r.rules.done, `fini en ${Math.round(r.time)} s`); assert.ok(r.time < 1200); assert.ok(r.player.finished, 'l\'écran de fin attend cette voiture'); const T = g.table(); assert.ok(T.length >= names.length); if (names.length > 1) assert.deepEqual(T.map((e) => e.name).sort(), names); for (const e of T) assert.ok(Number.isFinite(e.total) && typeof e.sub === 'string'); assert.ok(g.hud().t && g.hud().sub);
    const pro = { cash: 0, best: {}, sports: {} }, j = cleanSport({ jeu, names, contre: 'robot' }), b = bilanSport(pro, j, g, true); assert.ok(b.table.length && pro.sports[jeu].n === 1); if (names.length > 1) assert.equal(pro.cash, 0, 'rien à gagner entre amis');
  }
});
test('hockey : le palet glisse, reste au sol, et le match se joue', () => {
  const { r, g, b } = lancer({ jeu: 'hockey', n: 2, duree: 60, buts: 3 }, 2); assert.equal(b.track, 'glace'); assert.equal(g.ball.kind, 'palet'); r.player.auto = true; let z = 0; jouer(r, g, 400, () => { if (g.hold <= 0) z = Math.max(z, g.ball.z); }); assert.ok(z < 0.6, `hauteur ${z}`); assert.ok(r.rules.done);
});
test('golf : chaque trou se joue, la balle ne traverse rien', () => {
  const T = buildTrack(placeById('golf')); for (const t of GOLF) { assert.ok(T.wallAt(...t.tee) < -3, `${t.nom} : départ dégagé`); assert.ok(T.wallAt(...t.trou) < -3, `${t.nom} : trou dégagé`); for (const [x, y] of t.v) assert.ok(T.wallAt(x, y) < -2.5, `${t.nom} : passage dégagé`); for (const e of t.e) assert.ok(Math.hypot(t.trou[0] - e[0], t.trou[1] - e[1]) > e[2] + 1.5 && Math.hypot(t.tee[0] - e[0], t.tee[1] - e[1]) > e[2] + 5, `${t.nom} : eau à distance`); }
  const { r, g } = lancer({ jeu: 'golf' }); jouer(r, g, 1500, () => { if (!g.b.gone) assert.ok(Math.abs(g.b.x - g.T.cx) < 42 && Math.abs(g.b.y - g.T.cy) < 26, `balle hors du trou ${g.k + 1}`); }); assert.ok(g.table()[0].total <= medGolf(9)[2] + 8);
});
test('golf : la jauge monte, redescend, s\'annule au frein et frappe quand on lâche', () => {
  const { r, g } = lancer({ jeu: 'golf' }), k = r.player.ctl; pas(r, 1); assert.equal(g.st, 'vise'); const a0 = g.ang; pas(r, 0.6, () => { k.steer = 1; }); assert.ok(g.ang > a0 + 0.1); k.steer = 0; pas(r, 0.6, () => { k.gas = 1; }); assert.ok(g.p > 0.4 && g.arme); k.brake = 1; pas(r, 0.05); assert.equal(g.arme, false); assert.equal(g.coups, 0); k.gas = k.brake = 0; pas(r, 0.1); pas(r, 1.6, () => { k.gas = 1; }); assert.ok(g.p < 0.95 && g.sens < 0, 'la jauge redescend'); k.gas = 0; pas(r, 0.8); assert.equal(g.coups, 1); assert.ok(Math.hypot(g.b.vx, g.b.vy) > 3 || g.b.x !== g.T.tee[0]);
});
test('billard : la blanche rentrée coûte un point, les billes restent sur la table', () => {
  const { r, g } = lancer({ jeu: 'billard', contre: 'seul' }); pas(r, 1); const b = g.b; g.ang = Math.atan2(TABLE.P[0][1] - b.y, TABLE.P[0][0] - b.x); g.foncer(45); pas(r, 9); assert.equal(g.S[0], -1); assert.equal(b.gone, false); assert.equal(b.x, TABLE.blanche[0]);
  const m = lancer({ jeu: 'billard', contre: 'robot' }, 5); jouer(m.r, m.g, 900, () => { for (const q of m.g.L) if (!q.gone) assert.ok(Math.abs(q.x) < TABLE.w + 0.5 && Math.abs(q.y) < TABLE.h + 0.5); });
});
test('billard : le robot se trompe, et de moins en moins', () => {
  const taux = [0, 1, 2].map((lvl) => { let c = 0, n = 0; for (const s of [1, 2, 3, 4, 5, 6]) { const { r, g } = lancer({ jeu: 'billard', contre: 'robot', lvl }, s); g.who = 1; g.tour(true); jouer(r, g, 700); c += g.F[1]; n += Math.max(0, g.S[1]); } return n / c; }); assert.ok(taux[2] > taux[0], taux.map((v) => v.toFixed(2)).join());
});
test('pétanque et curling : le moteur est coupé après la ligne, le plus proche marque', () => {
  for (const jeu of ['petanque', 'curling']) { const { r, g } = lancer({ jeu, manches: 2 }, 6); let vu = 0; jouer(r, g, 900, () => { if (g.st === 'roule' && !g.act.auto) { g.act.ctl.gas = jeu === 'petanque' ? 1 : 0; vu++; } if (g.st === 'bilan') { const L = g.ordre(), M = g.marque(); if (M) assert.equal(L[0].c.camp, M.k); } }); assert.ok(vu > 50); assert.equal(g.H[0].length, g.m); }
});
test('froussard : tomber à l\'eau ne marque rien, ramper ne sert à rien', () => {
  const { r, g } = lancer({ jeu: 'froussard' }, 2), P = r.player; while (g.st !== 'compte' && r.time < 40) { P.ctl.gas = 1; P.ctl.brake = 0; r.step(H); } const j = g.J.find((e) => e.moi); assert.equal(j.D[0], null); pas(r, 2); assert.equal(j.pts, 0); assert.ok(P.x > QUAI.bord);
  const q = lancer({ jeu: 'froussard' }, 3), Q = q.r.player; while (q.g.st !== 'compte' && q.r.time < 60) { const loin = Q.x < -60; Q.ctl.gas = loin ? 1 : 0; Q.ctl.brake = !loin && Q.vf > 0.4 ? 1 : 0; q.r.step(H); } assert.ok(q.g.J.find((e) => e.moi).D[0] > 100);
});
test('flipper : la bille ne sort jamais de la table et finit par tomber', () => {
  const { r, g } = lancer({ jeu: 'flipper' }, 3), c = r.player; while (!r.rules.done && r.time < 900) { r.step(H); assert.ok(Math.abs(c.x) < 80 && Math.abs(c.y) < 35, `${c.x} ${c.y}`); } assert.ok(r.rules.done, 'même sans toucher aux batteurs'); assert.equal(g.B[0], 3);
});
test('casse-briques : rien ne traverse, les lots tombent, un mur rasé en amène un autre', () => {
  for (const m of MURS) { assert.ok(m.g.length <= 7, m.nom); for (const l of m.g) { assert.equal(l.length, CASSE.col, m.nom); assert.match(l, /^[a-fMBX$.]+$/); } }
  const { r, g } = lancer({ jeu: 'briques' }, 4), P = r.player; pas(r, 1); assert.equal(g.st, 'colle'); g.glisser(6); pas(r, 0.4); assert.ok(Math.abs(P.y - 6) < 0.3, 'la voiture suit le doigt'); assert.ok(Math.abs(g.balles[0].y - P.y) < 0.1, 'et la balle la voiture'); P.ctl.fire = true; pas(r, 0.1); P.ctl.fire = false; assert.equal(g.st, 'joue');
  for (const k of Object.keys(LOTS_B)) { const v = g.j.vies, n = g.balles.length; g.prendre({ g: k, x: -12, y: P.y }); if (k === 'trio') assert.equal(g.balles.length, n + 2); if (k === 'vie') assert.equal(g.j.vies, v + 1); } assert.ok(g.filet && g.effets.tir && !g.effets.large && !g.effets.lent, 'le dernier pris l\'emporte');
  const X = g.L.find((b) => b.g === '$'); g.toucher(X); assert.ok(g.lots.length > 0 && !X.on); g.glisser(99); pas(r, 0.5); assert.ok(P.y + g.demi <= CASSE.h + 0.01); const mur = g.j.mur, L = g.L.filter((b) => b.on && b.g !== 'B'); for (const b of L) if (b.on) { b.v = 1; g.toucher(b); } assert.equal(g.st, 'mur'); pas(r, 2); assert.equal(g.j.mur, mur + 1); assert.equal(g.st, 'colle');
});
test('casse-briques : le béton tient, les bidons soufflent, la presse descend sans écraser la balle', () => {
  const { r, g } = lancer({ jeu: 'briques' }, 6); g.j.mur = 7; g.murer(g.j); g.dep(); const x0 = Math.min(...g.L.map((b) => b.x)); let n = 0; while (g.j.cran < 2 && r.time < 90) { const b = g.balles[0]; if (b) g.but = b.y; r.player.ctl.fire = true; r.step(H); for (const q of g.balles) assert.ok(q.x < CASSE.w - 1.2 - g.j.cran * CASSE.lx + 0.1); if (++n % 120 === 0) g.j.vies = 3; } assert.ok(g.j.cran >= 2); assert.ok(Math.min(...g.L.map((b) => b.x)) < x0 - 4);
  const q = lancer({ jeu: 'briques' }, 2).g; q.j.mur = 6; q.murer(q.j); const B = q.L.find((b) => b.g === 'B'); q.toucher(B); q.toucher(B, true); assert.ok(B.on); const X = q.L.find((b) => b.g === 'X'), v = q.L.filter((b) => b.on).length; q.toucher(X); assert.ok(q.L.filter((b) => b.on).length < v - 2);
});
test('stand de tir : un passant coûte cher, une balle gardée rapporte', () => {
  const { r, g } = lancer({ jeu: 'tir' }); pas(r, 1); const civ = g.cibles.find((q) => q.g === 'civil'), or = g.cibles.find((q) => q.g === 'or'); g.toucher(civ); assert.equal(g.S[0], -200); g.toucher(or); assert.equal(g.S[0], 100); r.player.x = 170; pas(r, 0.1); assert.equal(g.S[0], 240);
});
test('réglages et souvenirs abîmés : tout se remet d\'aplomb', () => {
  assert.equal(cleanSport({ jeu: 'nimporte' }), null); const j = cleanSport({ jeu: 'golf', car: 'xx', trous: 77, lvl: 9, names: [] }); assert.deepEqual([j.car, j.trous, j.lvl, j.names.length], ['mistral', 9, 2, 1]); assert.deepEqual(cleanSports({ golf: { n: 'a', v: -4 }, tricot: { n: 1 } }), { golf: { n: 0, v: 0 } }); for (const t of TERRAINS) assert.ok(placeById(t.id)?.arena.sport);
});
test('un record se bat dans le bon sens, la médaille ne se paie qu\'une fois', () => {
  const pro = { cash: 0, best: {}, sports: {} }, j = cleanSport({ jeu: 'golf' }), g = (n) => ({ table: () => [{ name: 'Moi', moi: true, total: n, sub: '' }] }); const a = bilanSport(pro, j, g(40), true); assert.equal(a.m, -1); const b = bilanSport(pro, j, g(28), true); assert.ok(b.rec && b.m === 1 && b.prize === 1500); const c = bilanSport(pro, j, g(28), true); assert.ok(!c.prize); const d = bilanSport(pro, j, g(24), true); assert.equal(d.prize, 1000); assert.equal(bilanSport(pro, j, g(35), true).old, 24);
});
