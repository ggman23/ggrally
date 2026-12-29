// Championnats et tournois à tour de rôle : ordre de passage, deux classements, tableau, égalités, repêchage.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../js/coupe.js';
import * as M from '../js/modes.js';
import { DISC, DISCS, newCoupe, monterD, mesurerD, repere, mesureD, direD, cleanCoupe, lieuBonD } from '../js/disciplines.js';
import { Race } from '../js/sim.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { placeById } from '../js/data/places.js';
import { rng } from '../js/util.js';

const NOMS = [...'ABCDEFGHIJKLMNOP'], CIRC = ['spa', 'monza', 'monaco'], chrono = (n, { matchs, ...o } = {}) => M.newChrono({ car: 'mono', laps: 1, places: CIRC, players: NOMS.slice(0, n), seed: 5, ...(matchs ? { tours: [CIRC.slice(0, matchs)] } : {}), ...o }), joue = (c, f) => { const i = K.qui(c); K.putRun(c, { time: f(i, c.round), best: null }); return i; }, relu = (c) => JSON.parse(JSON.stringify(c));
test('ordre de passage : tiré au sort, et chacun passe une fois à chaque rang', () => {
  for (const n of [2, 3, 4, 5, 8, 11, 16]) for (const seed of [1, 7, 99]) { const c = chrono(n, { seed }), O = Array.from({ length: n }, (_, k) => K.ordreC(c, k)); for (const o of O) assert.deepEqual([...o].sort((a, b) => a - b), [...Array(n).keys()]); for (let p = 0; p < n; p++) assert.equal(new Set(O.map((o) => o[p])).size, n, `rang ${p} à ${n}`); }
  const vus = new Set(Array.from({ length: 20 }, (_, s) => K.ordreC(chrono(4, { seed: s + 1 }), 0).join(''))); assert.ok(vus.size > 8, 'le sort varie'); const v = chrono(3); delete v.tirage; assert.deepEqual(K.ordreC(v, 2), [0, 1, 2], 'une partie commencée avant garde son ordre');
});
test('deux classements : l\'exemple des 2 min 30 et des 3 min', () => {
  const c = M.newChrono({ car: 'mono', laps: 1, places: ['spa', 'monza'], players: ['A', 'B'], seed: 3 }), T = [[150, 180], [90, 59]]; for (let k = 0; k < 2; k++) { for (let q = 0; q < 2; q++) { joue(c, (i, r) => T[r][i]); assert.equal(K.suite(c, M.mesureC()).quoi, q ? 'manche' : 'passe'); } if (!k) { c.round++; c.ord++; c.turn = 0; } }
  const G = K.chronoTable(c), H = K.cumulTable(c); assert.equal(G[0].pts, G[1].pts); assert.deepEqual(H.map((e) => [e.name, e.time]), [['B', 239], ['A', 240]]); assert.equal(G[0].name, 'B', 'à égalité de points, le cumul départage');
  c.results[1][1] = { time: null, best: null }; const N = K.cumulTable(c); assert.equal(N[0].name, 'A'); assert.equal(N[1].time, 180 + 90 + 60); assert.equal(N[1].nul, 1);
});
// joue un tournoi jusqu'au bout ; `f` : la mesure d'un joueur
function tournoi(c, f, mes = M.mesureC()) { let g = 0; const M_ = []; for (;;) { assert.ok(g++ < 400, 'le tournoi finit'); const lu = relu(c); assert.ok(K.saine(lu)); joue(c, f); const r = K.suite(c, mes); if (r.quoi === 'passe' || r.quoi === 'egal') { M_.push(r.quoi); continue; } M_.push('match'); if (K.prochain(c, mes) === 'fin') return M_; } }
test('tableau : de deux à seize joueurs, toujours une finale', () => {
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8].map(K.effectifs), [[2], [3, 2], [4, 2], [5, 4, 2], [6, 4, 2], [7, 4, 2], [8, 4, 2]]); assert.deepEqual([9, 12, 16].map(K.effectifs), [[9, 8, 4, 2], [12, 8, 4, 2], [16, 8, 4, 2]]);
  for (let n = 2; n <= 16; n++) for (const m of n > 8 ? [1, 2] : [1, 2, 3]) for (const seed of [1, 2, 3]) {
    const c = chrono(n, { matchs: m, seed }); tournoi(c, (i, k) => 60 + i * 0.5 + k); assert.equal(c.tn.v, 0, `le plus rapide gagne à ${n}`); const R = K.rangsT(c); assert.equal(R[0].i, 0); assert.equal(R.filter((e) => e.pos === 1).length, 1); assert.equal(R.filter((e) => e.pos === 2).length, 1); assert.deepEqual(c.tn.T.map(K.effectif), K.effectifs(n));
    for (const T of c.tn.T) { const J = T.M.flatMap((q) => [q.a, q.b]); assert.equal(new Set(J).size, J.length, 'personne ne joue deux fois dans un tour'); } const D = K.tableauT(c); assert.equal(D.at(-1).L.length, 1); D.forEach((C, k) => { assert.ok(C.L.every(Boolean)); assert.equal(C.L.length, 2 ** (D.length - 1 - k)); });
    if (n === 5 || n === 6) { const T = c.tn.T[1], x = T.M.find((q) => q.a === T.rep || q.b === T.rep), av = c.tn.T[0].M.find((q) => q.a === T.rep || q.b === T.rep), adv = x.a === T.rep ? x.b : x.a; assert.notEqual(av.w, T.rep); assert.notEqual(adv, av.w, 'pas de revanche immédiate'); const P = c.tn.T[0].M.map((q) => (q.w === q.a ? q.b : q.a)); assert.equal(T.rep, Math.min(...P), 'le meilleur perdant'); } else c.tn.T.forEach((T, t) => { const Z = K.repsT(T), av = c.tn.T[t - 1]; assert.equal(Z.length, t === 1 && n > 8 ? 8 - Math.ceil(n / 2) : 0); if (Z.length) { const P = av.M.map((q) => (q.w === q.a ? q.b : q.a)).sort((a, b) => a - b); assert.deepEqual([...Z].sort((a, b) => a - b), P.slice(0, Z.length), 'les meilleurs perdants'); for (const z of Z) { const x = T.M.find((q) => q.a === z || q.b === z), w = av.M.find((q) => q.a === z || q.b === z).w; assert.notEqual(x.a === z ? x.b : x.a, w, 'pas de revanche immédiate'); } } });
    assert.equal(c.tn.T[0].ex === null, n % 2 === 0);
  }
});
test('match : circuits gagnés, puis cumul, puis on rejoue', () => {
  const c = chrono(2, { matchs: 2 }), T = [[100, 110], [90, 85]]; let r; for (let q = 0; q < 4; q++) { joue(c, (i, k) => T[k][i]); r = K.suite(c, M.mesureC()); } assert.equal(r.quoi, 'match'); assert.deepEqual([r.e.pa, r.e.pb, r.e.par], [1, 1, 'cumul']); assert.equal(K.matchC(c).w, 0);
  const d = chrono(2, { matchs: 2 }), O = [], U = [[100, 105], [90, 85]]; for (let q = 0; q < 4; q++) { O.push(joue(d, (i, k) => U[k][i])); r = K.suite(d, M.mesureC()); } assert.equal(r.quoi, 'egal'); assert.equal(K.matchC(d).r, 1); assert.equal(d.round, 0); assert.equal(K.qui(d), O[1], 'l\'autre ouvre'); assert.notEqual(O[0], O[2], 'et on alterne d\'un circuit à l\'autre'); assert.ok(!d.results[0][0]);
  const e = chrono(2, { matchs: 3 }); let n = 0; do { joue(e, (i) => 60 + i); n++; r = K.suite(e, M.mesureC()); } while (r.quoi === 'passe'); assert.equal(n, 6, 'les trois circuits se jouent, même à deux à rien'); assert.deepEqual([r.e.pa, r.e.pb], [3, 0]); const z = chrono(2, { matchs: 1 }); joue(z, () => null); K.suite(z); joue(z, () => null); assert.equal(K.suite(z, M.mesureC()).quoi, 'egal');
});
test('tournoi : tous les circuits à chaque match, les mêmes à chaque tour ou une liste par tour', () => {
  const vus = (c) => { const V = {}; let g = 0; for (;;) { assert.ok(g++ < 200); const t = c.tn.t, j = c.tn.j; ((V[t] ||= {})[j] ||= []).push(K.lieuC(c)); joue(c, (i, k) => 60 + i + k); const r = K.suite(c, M.mesureC()); if (r.quoi === 'match' && K.prochain(c, M.mesureC()) === 'fin') return V; } }, deux = (L) => L.flatMap((q) => [q, q]);
  // le cas signalé : huit joueurs, trois circuits
  const V = vus(chrono(8, { matchs: 3 })); assert.deepEqual(Object.values(V).map((T) => Object.keys(T).length), [4, 2, 1]); for (const T of Object.values(V)) for (const L of Object.values(T)) assert.deepEqual(L, deux(CIRC)); assert.equal(Object.values(V).flatMap((T) => Object.values(T)).flat().length, 42);
  const G = [['spa', 'monza', 'monaco'], ['silverstone', 'suzuka', 'spa'], ['imola']].map((L) => L.filter(placeById)), c = chrono(8, { tours: G }); assert.deepEqual(K.toursC(c), G); const W = vus(c); G.forEach((L, t) => { for (const J of Object.values(W[t])) assert.deepEqual(J, deux(L)); });
  assert.deepEqual(K.toursC(chrono(6, { tours: [['spa'], ['monza', 'monaco']] })), [['spa'], ['monza', 'monaco'], ['monza', 'monaco']], 'un tour sans liste reprend celle d\'avant');
});
test('le dernier circuit d\'un compte impair : celui qui mène ouvre', () => {
  for (const seed of [1, 2, 3, 4]) for (const x of [0, 1]) { const c = chrono(2, { matchs: 3, seed }), O = []; let r; do { O.push(joue(c, (i, k) => (k === 2 ? 90 - i : 60 + (i === x ? 0 : 5)))); r = K.suite(c, M.mesureC()); } while (r.quoi === 'passe'); assert.notEqual(O[0], O[2], 'on alterne'); assert.equal(O[4], x, 'le meneur ouvre'); assert.equal(O[5], 1 - x); assert.equal(K.matchC(c).w, x); }
});
test('un tournoi commencé en 5.8.0 se reprend, avec ses circuits d\'alors', () => {
  const c = chrono(8, { tours: [['spa'], ['monza'], ['monaco']] }); joue(c, () => 80); K.suite(c, M.mesureC()); const v = relu(c); delete v.tn.N; v.tn.m = 1; v.places = CIRC.slice(); const k = M.sanitizePro({ chrono: v }).chrono; assert.ok(k); assert.deepEqual(K.toursC(k), [['spa'], ['monza'], ['monaco']]); assert.equal(k.tn.m, undefined);
  const w = relu(chrono(4, { matchs: 2 })); w.tn.m = 2; delete w.tn.N; w.places = CIRC.slice(); assert.deepEqual(K.toursC(M.sanitizePro({ chrono: w }).chrono), [['spa', 'monza'], ['monaco', 'spa']]); const z = relu(chrono(4, { matchs: 2 })); z.tn.N = [2, 9]; assert.equal(M.sanitizePro({ chrono: z }).chrono, null);
});
test('seul contre des pilotes artificiels, et des parties relues', () => {
  for (const seed of [1, 2, 3, 4]) { const c = M.newChrono({ car: 'mono', laps: 2, places: ['spa'], players: ['Moi'], tours: [['spa']], seed }); assert.equal(c.bots.length, 7); c.pars = Array(9).fill(100); const lent = seed % 2; tournoi(c, () => (lent ? 400 : 150)); assert.equal(c.tn.v === 0, !lent); assert.equal(K.rangsT(c).length, 8); }
  const c = chrono(5, { matchs: 2, robots: 3 }); assert.equal(c.bots.length, 3); joue(c, () => 80); K.suite(c, M.mesureC()); assert.ok(M.sanitizePro(relu({ chrono: c })).chrono); const k = relu(c); k.tn.T[0].M[0].a = 99; assert.equal(M.sanitizePro({ chrono: k }).chrono, null); assert.equal(M.sanitizePro({ chrono: { car: 'mono', places: ['spa'], players: [{ name: 'A' }], results: [], round: 0, turn: 0 } }).chrono.bots.length, 0);
});
const pistes = {}, piste = (id) => (pistes[id] ||= (placeById(id).big ? buildBig : buildTrack)(placeById(id), {}));
test('chaque épreuve se lance, se mesure et se dit, en championnat comme en tournoi', () => {
  for (const jeu of DISCS) {
    const D = DISC[jeu], c = newCoupe({ jeu, players: ['Ana', 'Bob'], places: D.depart || ['-'], tours: D.duel ? [['-']] : null, robots: 0, seed: 4 }); assert.ok((D.depart || []).every((q) => lieuBonD(jeu, q)), jeu); const X = monterD(c, { name: 'Ana', color: '#ff0000', color2: '#ffffff', pattern: 'bandes', num: 3 }, 9); assert.equal(X.offre.jeu.names.length, D.duel ? 2 : 1); const r = new Race(piste(X.offre.track), X.E, { ...X.opts, laps: X.offre.laps }); for (let i = 0; i < 240; i++) { r.step(1 / 120); r.events.length = 0; }
    const v = mesurerD(c, r); assert.equal(v.length, D.duel ? 2 : 1); for (const [i] of v) assert.ok(i === 0 || i === 1); r.player.gone = true; for (const [i, x] of mesurerD(c, r)) { assert.equal(x, null); K.putRun(c, { time: x }, i); } assert.ok(cleanCoupe(relu(c)), jeu);
    if (!D.duel) { const [or, bas] = repere(c, r); assert.ok(D.haut ? or > bas : or < bas, `${jeu} ${or} ${bas}`); const q = { ...c, reps: [[or, bas]] }, L = Array.from({ length: 40 }, (_, i) => mesureD(q, 0, { skill: 0.74 + (i % 8) * 0.03 }, rng(i + 1)).time); assert.ok(new Set(L).size > 4, jeu); assert.ok(L.every((x) => x > 0 && Number.isFinite(x)), jeu); assert.match(direD(c, L[0]), /\d/); }
  }
  const c = newCoupe({ jeu: 'derive', players: ['A', 'B', 'C', 'D', 'E'], tours: [['port', 'neon'], ['remparts'], ['port']], seed: 2 }); tournoi(c, (i) => 1000 + i * 10, mesureD); assert.equal(c.tn.v, 4, 'au dérapage, le plus grand gagne'); assert.equal(cleanCoupe(relu(c)), null, 'un tournoi fini ne se reprend pas');
});
test('à seize, chacun marque des points, et les robots complètent le plateau', () => {
  const c = M.newChrono({ car: 'mono', laps: 1, places: CIRC, players: NOMS, seed: 5 }); assert.equal(new Set(c.players.map((p) => p.tint)).size, 16, 'seize couleurs'); for (let q = 0; q < 16; q++) { joue(c, (i) => 60 + i); K.suite(c, M.mesureC()); } const T = K.roundTable(c); assert.equal(T[0].pts, 30); assert.equal(T[15].pts, 1); assert.ok(T.every((e, i) => !i || e.pts < T[i - 1].pts)); assert.ok(M.sanitizePro(relu({ chrono: c })).chrono);
  const d = chrono(3, { matchs: 1, robots: 13 }); assert.equal(d.bots.length, 13); d.pars = Array(9).fill(70); tournoi(d, (i) => 60 + i * 0.1); assert.equal(K.rangsT(d).length, 16); assert.equal(K.tableauT(d)[0].nom, 'Huitième de finale'); assert.equal(K.tableauT(d)[0].L.length, 8);
});
