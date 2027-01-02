// La cavale : se cacher derrière une maison, la planque, les sacs, les barrages, l'hélicoptère, et ce qui se garde.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race } from '../js/sim.js';
import { rng } from '../js/util.js';
import { racerById, fightStats } from '../js/data/race.js';
import { FORMULES, DELITS, cleCavale } from '../js/data/ville.js';
import { buildVille, chargerVille } from '../js/ville.js';
import { newFiche, cleanVille, joindreVille } from '../js/viree.js';
import { filer, degage, NB_FLICS, CACHE } from '../js/cavale.js';
import { range, pose } from '../js/balade.js';
import { foule } from '../js/voyage.js';

await chargerVille('vaires'); const T = buildVille('vaires'), H = 1 / 120;
function monter(f = 'planque', d = 'vitesse', seed = 3, monde = newFiche()) {
  const c = racerById('mistral'), st = fightStats(c, {}, true), R = rng(seed), E = [{ isPlayer: true, did: 'me', name: 'Moi', car: c, up: {}, stats: st, color: '#d9280f', color2: '#ffffff', num: 9, pattern: 'uni', life: 2, at: { x: monde.x ?? 0, y: monde.y ?? 0, a: monde.a } }]; foule(E, st, R, 10, NB_FLICS);
  const r = new Race(T, E, { mode: 'jeu', unarmed: true, special: false, countdown: 0, seed, rubber: 1, balade: { ville: true, monde, cav: { f, d, seed } } }); return { r, P: r.player, K: r.rules, m: monde };
}
const rouler = (r, s, fin = () => false) => { const V = []; for (let i = 0; i < s * 120; i++) { r.step(H); for (const e of r.events) V.push(e); r.events.length = 0; if (fin(V)) break; } return V; };
const seul = (K) => { for (const c of K.flics) range(c); K.cav.next = 1e9; K.cav.barT = 1e9; K.cav.vu = false; }, aller = (P, i) => pose(P, T, T.px[i], T.py[i], Math.atan2(T.ty[i], T.tx[i]), 0, i);

test('une planque et trois sacs, tous atteignables, jamais au même endroit', () => {
  for (const [f, d] of [['planque', 'vitesse'], ['casse', 'bijoux']]) for (let s = 1; s < 9; s++) { const { K, P, r } = monter(f, d, s), L = f === 'casse' ? [...K.cav.sacs, K.cachette()] : [K.cav.but]; assert.equal(L.length, f === 'casse' ? 4 : 1); assert.equal(new Set(L.map((q) => q.i)).size, L.length); for (const q of L) { const C = T.champ(T.px[q.i], T.py[q.i], q.i), I = T.itineraire(C, T.nearestIdx(P.x, P.y)); assert.equal(I[I.length - 1], q.i, q.nom); assert.ok(q.nom); } assert.ok(T.reste(T.champ(P.x, P.y), L[L.length - 1].i) > 500, 'la planque est loin'); assert.equal(r.marks.filter((m) => m.kind === 'planque').length, 1); }
});
test('une maison cache, la rue non', () => {
  const b = T.batis.find((q) => q.h > 4 && !q.porche && q.x1 - q.x0 > 12 && q.y1 - q.y0 > 12 && T.dansBati(q.x, q.y)); assert.ok(!degage(T, b.x0 - 8, b.y, b.x1 + 8, b.y)); const e = T.A.filter((q) => q.len > 80 && !q.pont).sort((p, q) => Math.max(...T.lk.slice(p.o, p.o + p.n)) - Math.max(...T.lk.slice(q.o, q.o + q.n)))[0]; assert.ok(degage(T, T.px[e.o], T.py[e.o], T.px[e.o + e.n - 1], T.py[e.o + e.n - 1]));
});
test('la planque reste fermée tant qu\'on est vu, puis elle paie', () => {
  const { r, K, P, m } = monter('planque', 'vitesse'); rouler(r, 0.2); const b = K.cav.but; seul(K); aller(P, b.i); const f = K.flics[0], e = T.A[T.ed[b.i]], j = b.i + 5 < e.o + e.n ? b.i + 5 : b.i - 5; aller(f, j); K.cav.vt = 0; let V = rouler(r, 1); assert.ok(K.cav, 'vu, et pourtant la porte s\'ouvre'); assert.ok(K.cav.vu); assert.ok(V.some((q) => q.type === 'cavale' && q.k === 'vu')); assert.ok(!K.ouverte);
  seul(K); aller(P, b.i); K.cav.zone = { x: P.x, y: P.y, r: 70 }; K.cav.cache = CACHE - 0.5; V = rouler(r, 2, (L) => L.some((q) => q.type === 'bilan')); const B = V.find((q) => q.type === 'bilan'); assert.ok(B?.win); assert.equal(B.cav.k, 'planque'); assert.ok(B.prime >= 1000); assert.ok(m.rec[cleCavale('planque', 'vitesse')].t > 0); assert.equal(K.cav, null); assert.equal(K.stars, 0); assert.ok(!r.marks.length); rouler(r, 4); assert.ok(K.flics.every((c) => c.out), 'la police rentre');
});
test('hors de vue, ils cherchent dans le cercle, puis perdent la trace ; quelqu\'un finit par téléphoner', () => {
  const { r, K, P, m } = monter('tenir', 'vitesse'); rouler(r, 0.2); K.cav.parti = true; seul(K); P.brain = (q, k) => { k.ctl.gas = 0; k.ctl.brake = 1; }; P.auto = true; let V = rouler(r, 12, (L) => L.some((q) => q.type === 'seme')); assert.ok(V.some((q) => q.type === 'seme')); assert.equal(m.semes, 1); assert.ok(K.cav.calme); K.cav.next = 1e9; V = rouler(r, 42, (L) => L.some((q) => q.k === 'tuyau')); assert.ok(V.find((q) => q.k === 'tuyau')); assert.ok(!K.cav.calme);
});
test('chaque sac ajoute une étoile, et le dernier mène à la planque', () => {
  const { r, K, P } = monter('casse', 'bijoux'); rouler(r, 0.2); let n = K.cav.lvl; for (let k = 0; k < 3; k++) { seul(K); assert.equal(K.cav.pris, k); aller(P, K.cav.but.i); const V = rouler(r, 0.1); assert.ok(V.some((q) => q.type === 'cavale' && q.k === 'sac' && q.n === k + 1)); n = Math.min(4, n + 1); assert.equal(K.cav.lvl, n); } assert.ok(K.cav.but.planque);
});
test('à l\'arrêt avec une patrouille collée, c\'est fini ; à l\'eau ou en épave aussi', () => {
  { const { r, K, P, m } = monter('planque', 'bijoux'); rouler(r, 0.2); seul(K); P.auto = true; P.brain = (q, k) => { k.ctl.gas = k.ctl.brake = k.ctl.steer = 0; }; const f = K.flics[0]; pose(f, T, P.x + 4, P.y, P.a, 0); const V = rouler(r, 12, (L) => L.some((q) => q.type === 'bilan')), B = V.find((q) => q.type === 'bilan'); assert.equal(B?.cav.k, 'pris'); assert.equal(B.prime, 0); assert.ok(B.cav.perdu > 0); assert.equal(m.pris, 1); assert.ok(!m.rec[cleCavale('planque', 'bijoux')]); }
  { const { r, K, P } = monter(); rouler(r, 0.2); P.hp = 0.01; r.hurt ? r.hurt(P, 5) : 0; K.sauver(P); const B = r.events.find((q) => q.type === 'bilan'); assert.equal(B.cav.k, 'epave'); assert.ok(P.hp > 1 && !P.dead); }
  { const { r, K } = monter(); rouler(r, 0.2); K.remorquer('plouf'); assert.equal(r.events.find((q) => q.type === 'bilan').cav.k, 'eau'); }
});
test('trois étoiles : des barrages avec un passage ; quatre : une herse ; cinq : l\'hélicoptère', () => {
  const { r, K, P } = monter('tenir', 'ennemi', 5); P.hpMax *= 90; P.hp = P.hpMax; P.auto = true; let C = null, ou = null; P.brain = (q, k, dt) => { if (!ou || Math.hypot(T.px[ou] - P.x, T.py[ou] - P.y) < 40) { const i = K.coin(250, 500); if (i >= 0) { ou = i; C = T.champ(T.px[i], T.py[i], i); } } if (C) filer(r, P, C, dt); if (K.cav) K.cav.arret = 0; }; let bar = 0, herse = 0, heli = 0; const V = rouler(r, 130, () => { if (K.cav.bar) { bar++; for (const c of K.cav.bar.C) if (c.barre) assert.ok(Math.abs(c.vf) < 12); } if (K.cav.herses.length) herse++; if (r.heli) { heli++; assert.ok(Number.isFinite(r.heli.x)); } return bar && herse && heli > 300; }); assert.ok(bar && herse && heli, `${bar} ${herse} ${heli}`); assert.ok(V.some((q) => q.type === 'barrage')); assert.equal(K.cav.lvl, 5);
  seul(K); r.marks = []; const h = { kind: 'herse', x: P.x, y: P.y, a: 0, w: 2, t: 5, i: P.i, el: P.el }; K.cav.herses = [h]; P.flat = 0; r.step(H); assert.ok(P.flat > 0, 'la herse crève les pneus');
});
test('les records se gardent, « Tiens bon » dans l\'autre sens', () => {
  const V = (t) => cleanVille({ car: 'mistral', ici: 'vaires', v: { vaires: { rec: { [cleCavale('tenir', 'ennemi')]: { t, car: 'mistral', n: 1, pos: 1 }, [cleCavale('planque', 'bijoux')]: { t, car: 'mistral', n: 1, pos: 1 }, 'cav/rien/vitesse': { t } } } } }), a = V(50), b = V(80); assert.equal(Object.keys(a.v.vaires.rec).length, 2); const j = joindreVille(a, b).v.vaires.rec; assert.equal(j[cleCavale('tenir', 'ennemi')].t, 80); assert.equal(j[cleCavale('planque', 'bijoux')].t, 50);
  const m = newFiche(), un = (t) => { const { K } = monter('tenir', 'vitesse', 2, m); K.cav.t = t; K.cav.butin = 900; K.finir(false, 'pris'); return K.r.events.find((q) => q.type === 'bilan'); }; assert.ok(un(40).premiere); assert.ok(un(70).record); assert.ok(!un(60).record); assert.equal(m.rec[cleCavale('tenir', 'vitesse')].t, 70); assert.equal(un(10).prime, 450); assert.equal(FORMULES.length * DELITS.length, 9);
});
test('une fois la cavale finie, la ville redevient normale : rues, police ordinaire, communes voisines', () => {
  const { r, K, P } = monter(); rouler(r, 0.2); K.abandonner(); rouler(r, 1); assert.ok(K.flics.every((c) => c.out)); K.alerter(1); rouler(r, 6); assert.ok(K.police); assert.ok(K.flics.some((c) => !c.out)); assert.ok(P.hp > 0); assert.ok(Array.isArray(K.hud()));
});
