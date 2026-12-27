// Les grands décors : le monde miniature et le grand voyage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TABLES } from '../js/data/tables.js';
import { placeById, placesOf } from '../js/data/places.js';
import { buildTrack } from '../js/track.js';
import { Race } from '../js/sim.js';
import { buildMonde } from '../js/monde.js';
import { racerById, fightStats } from '../js/data/race.js';
import { NOEUDS } from '../js/data/monde.js';
import { cleanMix, defMix, dailyMix, buildMix, copStats, civil, NPC } from '../js/mix.js';
import { newPro, sanitizePro } from '../js/modes.js';
import { mergePro } from '../js/save.js';
import { newMonde } from '../js/balade.js';
import { defMini, cleanMini } from '../js/uidecors.js';
import { pilote } from '../js/grandvoyage.js';
import { rng } from '../js/util.js';
import * as E from '../js/etapes.js';

const H = 1 / 120, T = buildMonde(), W = Object.fromEntries(TABLES.map((t) => [t.id, buildTrack(t)]));
// --- monde miniature -----------------------------------------------------------------
const table = (id, o = {}) => { const m = cleanMix({ ...defMini(), place: id, ...o }), { E: L, ro } = monterMix(m); const r = new Race(W[id], L, ro); r.assist = 0; return r; };
function monterMix(m) { const b = buildMix(m, false, { name: 'Moi', color: '#d9280f' }, 7); return { E: b.E || b.entrants, ro: b.ro || b.opts || b.race }; }
const pousser = (r, c, i, cote) => { const Tr = r.track, p = { x: Tr.px[i] - Tr.ty[i] * cote * (Tr.hw[i] - 1), y: Tr.py[i] + Tr.tx[i] * cote * (Tr.hw[i] - 1) }, a = Math.atan2(Tr.tx[i] * cote, -Tr.ty[i] * cote); Object.assign(c, { x: p.x, y: p.y, px: p.x, py: p.y, a, vx: Math.cos(a) * 18, vy: Math.sin(a) * 18, vf: 18, vl: 0, i }); };

test('les six tables sont valides, et chacune a des bords sans barrière', () => {
  assert.equal(TABLES.length, 6); assert.equal(placesOf('mini').length, 6); for (const t of TABLES) { const K = W[t.id]; assert.ok(K.table && K.vide, t.id); assert.ok(K.len > 250 && K.len < 1300, `${t.id} ${K.len}`); assert.ok(placeById(t.id).blurb.length > 15); assert.equal(new Set(TABLES.map((q) => q.name)).size, 6); }
});
test('on tombe de la table, avec ou sans piste vivante, et on y remonte', () => {
  for (const vie of [undefined, { seed: 1, piste: 1 }]) {
    const r = table('dejeuner'), q = vie ? new Race(W.dejeuner, r.cars.map((c) => ({ ...c, st: undefined, stats: c.st })), { mode: 'combat', vie, seed: 3 }) : r; q.countdown = 0; q.pickups = []; const P = q.player; let tombe = 0; for (let i = 0; i < W.dejeuner.n && !tombe; i += 6) for (const s of [1, -1]) { P.hp = P.hpMax; pousser(q, P, i, s); for (const c of q.cars) if (c !== P) { c.x = c.px = 1e4; c.out = true; } const v = P.hp; for (let k = 0; k < 400; k++) { P.ctl.gas = 1; q.step(H); if (q.events.some((e) => e.type === 'verse')) tombe++; q.events.length = 0; if (tombe && !P.chu && k > 260) break; } if (tombe) { assert.ok(P.hp < v, 'une chute doit coûter'); assert.ok(Math.hypot(P.x - W.dejeuner.px[P.i], P.y - W.dejeuner.py[P.i]) < W.dejeuner.hw[P.i] + 2, 'pas remonté sur la piste'); break; } } assert.ok(tombe, vie ? 'jamais tombé (piste vivante)' : 'jamais tombé'); }
});
test('réglages du monde miniature : toujours une table et un but qui s\'y joue', () => {
  assert.equal(cleanMini(null).place, 'dejeuner'); assert.equal(cleanMini({ place: 'spa' }).place, 'dejeuner'); assert.equal(cleanMini({ goal: 'police' }).goal, 'course'); const m = cleanMini({ place: 'etabli', goal: 'derby', n: 7 }); assert.equal(m.place, 'etabli'); assert.equal(m.goal, 'derby'); assert.equal(m.n, 7);
});
test('les tables gagnées se gardent, et deux appareils retiennent la meilleure place', () => {
  const a = newPro(), b = newPro(); a.t = 5; b.t = 9; a.tables = { dejeuner: 1, etabli: 4 }; b.tables = { dejeuner: 3, copeaux: 2 }; assert.deepEqual(mergePro(a, b).tables, { dejeuner: 1, etabli: 4, copeaux: 2 }); assert.deepEqual(sanitizePro({ ...newPro(), tables: { dejeuner: 0, spa: 1, gouter: 2, x: 'a' } }).tables, { gouter: 2 });
});
test('le défi du jour des dates passées n\'a pas bougé : pas de table avant la version qui les apporte', () => {
  let n = 0; for (let k = 0; k < 120; k++) { const d = new Date(Date.UTC(2026, 7, 1 + k)).toISOString().slice(0, 10), m = dailyMix(d); if (placeById((m.mix || m).place)?.cat === 'mini') n++; } assert.equal(n, 0);
});

// --- grand voyage ----------------------------------------------------------------------
const courir = (V, { soin = 0.93, max = 220, sabote = null } = {}) => {
  const e = E.monter(T, V), c = racerById(V.car), st = E.statsV(V), R = rng(e.seed), at = { x: 0, y: 0, a: 0 }, L = [{ isPlayer: true, did: 'me', name: 'Moi', color: '#f00', car: c, up: {}, stats: st, skill: 0.92, aggr: 0.4, arme: null, mines: 0, slot: 0, life: 1.4, health: V.vie, at }], npc = (k, o) => L.push({ did: k + L.length, num: 0, skill: 0.95, aggr: 0.8, ...o, npc: k, mines: 0, arme: null, slot: 0, at });
  for (let i = 0; i < 9; i++) npc('trafic', civil(i, R, true)); for (let i = 0; i < 3; i++) npc('police', { name: 'P', color: '#fff', team: 'police', car: NPC.police, stats: copStats(st, 1), up: {} }); for (const x of e.X) { const rc = racerById(V.R[x.i].car); npc('rival', { did: V.R[x.i].did, name: 'R', color: '#0f0', car: rc, up: {}, life: 1.4, stats: { ...fightStats(rc, {}, true), ...x.st, hp: st.hp } }); }
  const r = new Race(T, L, { mode: 'jeu', unarmed: true, special: false, countdown: 3.6, seed: e.seed, rubber: 1, cashUnit: 70, balade: { monde: newMonde(), etape: e }, vie: { heure: 'cycle', dur: 1440, depart: V.h, seed: e.seed } }), P = r.player, B = r.rules, evts = []; P.itin = B.course.itin; P.soin = soin; let run = null;
  for (let k = 0; k < max * 120 && !run; k++) { if (r.countdown <= 0) { B.courir(P, H); if (P.nitro < 20) P.ctl.turbo = false; sabote?.(r, B, P); } r.step(H); for (const q of r.events.splice(0)) { evts.push(q); if (q.type === 'etape') run = q.run; } } return { run, r, B, P, evts };
};
test('voyages : chaque route existe, passe par ses carrefours et finit au bon endroit', () => {
  assert.deepEqual(E.VOYAGES.map((v) => v.E.length), [4, 8, 12]); for (const v of E.VOYAGES) { let de = v.de; assert.ok(E.RELAIS[de]); assert.equal(v.E[v.E.length - 1].a, v.de, `${v.nom} doit revenir au départ`); assert.equal(v.prix.length, 5);
    for (const e of v.E) { assert.ok(E.RELAIS[e.a], e.a); assert.equal(e.R.length, 2); assert.notEqual(e.R[0].nom, e.R[1].nom); for (const r of e.R) { assert.equal(r.P[0], de); assert.equal(r.P[r.P.length - 1], e.a); assert.equal(new Set(r.P).size, r.P.length, `${r.P} repasse au même endroit`); const c = E.chemin(T, r.P), f = c.L[c.L.length - 1]; assert.ok(c.len > 800 && c.len < 3000, `${de}>${e.a} ${c.len | 0} m`); assert.ok(Math.hypot(T.px[f] - T.nx[T.noeud[e.a]], T.py[f] - T.ny[T.noeud[e.a]]) < 12); for (let q = 1; q < c.L.length; q++) assert.ok(Math.hypot(T.px[c.L[q]] - T.px[c.L[q - 1]], T.py[c.L[q]] - T.py[c.L[q - 1]]) < 16, `trou dans ${r.P}`); assert.ok(c.V.length >= 1); let k = -1; for (const p of c.V) { assert.ok(p.q > k); k = p.q; } } de = e.a; } }
  assert.throws(() => E.chemin(T, ['pizza', 'phare']));
});
test('les deux routes d\'une étape se valent assez pour hésiter, et la plus lente rapporte', () => {
  for (const v of E.VOYAGES) { const V = E.partir(v.id, 'mistral', 1, 5); v.E.forEach((e, k) => { V.k = k; const Q = E.routesDe(T, V), m = Q.map((q) => q.m); assert.ok(Math.max(...m) / Math.min(...m) < 1.45, `${v.id} ${k} ${m}`); assert.ok(!(Q[0].detour && Q[1].detour)); const l = m[0] > m[1] ? 0 : 1; if (m[l] - m[1 - l] > 5) assert.ok(Q[l].detour >= 200, `${v.id} ${k} sans prime`); for (const q of Q) assert.ok(Math.abs(q.d.sols.reduce((a, b) => a + b[1], 0) - 1) < 0.1); }); }
});
test('les pneus comptent : crampons au désert, route sur la nationale', () => {
  const V = E.partir('grand', 'mistral', 1, 5), t = (k, r, p) => { V.k = k; V.pneus = p; return E.routesDe(T, V)[r].t; }; assert.ok(t(4, 0, 'crampons') < t(4, 0, 'mixte') && t(4, 0, 'mixte') < t(4, 0, 'route')); assert.ok(t(5, 0, 'route') < t(5, 0, 'mixte') && t(5, 0, 'mixte') < t(5, 0, 'crampons'));
});
test('une étape entière : on part à cinq, on arrive, et tout est compté', () => {
  const V = E.partir('viree', 'mistral', 1, 7); V.pneus = 'crampons'; V.ren = { id: 'gamins', oui: false, x: 0 }; const { run, B, P, evts } = courir(V); assert.ok(run, 'pas d\'arrivée'); assert.equal(run.X.length, 4); assert.ok(run.t > 50 && run.t < 130, `${run.t}`); for (const x of run.X) assert.ok(x.t > 45 && x.t < 260, `rival ${x.i} : ${x.t}`); assert.ok(evts.some((e) => e.type === 'pickup' && e.car === P), 'rien ramassé'); assert.equal(B.course.clos, true);
  const avant = V.argent, o = E.arriver(T, V, run); assert.equal(V.k, 1); assert.equal(V.en, false); assert.equal(V.ren, null); assert.ok(o.pos >= 1 && o.pos <= 5); assert.equal(o.T.length, 5); assert.equal(o.G.length, 5); assert.equal(V.argent, avant + o.prime + o.sous + o.detour); assert.ok(Math.abs(V.t - run.t) < 1e-9); assert.ok(V.R.every((r) => r.t > 45)); assert.equal(V.res.length, 1); assert.ok(Math.abs(V.vie - run.vie) < 1e-9); assert.ok(V.h > 8);
});
test('manquer un carrefour oblige à revenir', () => {
  const V = E.partir('viree', 'mistral', 1, 3); V.k = 1; V.ren = { id: 'gamins', oui: false, x: 0 }; const { B, P, r } = courir(V, { max: 6 }), c = B.course; assert.ok(c.V.length > 1); const L = c.L, k = c.V[0].q + 30, i = L[k]; Object.assign(P, { x: T.px[i], y: T.py[i], vx: 0, vy: 0, vf: 0, i, q: k }); for (let q = 0; q < 60; q++) { P.ctl.gas = 0; r.step(H); } assert.equal(c.vk, 0); assert.equal(c.rate, true); assert.ok(c.reste > c.len - c.cum[c.V[0].q], 'il faut compter le retour'); assert.ok(B.hud().some((h) => h.warn));
  const f = c.V[c.V.length - 1]; Object.assign(P, { x: f.x, y: f.y, i: T.nearestIdx(f.x, f.y) }); for (let q = 0; q < 30; q++) r.step(H); assert.ok(!c.clos, 'arrivée refusée sans le passage obligé');
});
test('panne et baignade : on repart, mais le chrono tourne', () => {
  const V = E.partir('viree', 'mistral', 1, 4); V.ren = { id: 'gamins', oui: false, x: 0 }; const { r, B, P } = courir(V, { max: 8 }); P.hp = 0.5; r.damage(P, 50, null, 'mur', P.x, P.y); assert.ok(!P.dead); assert.equal(B.peine, E.PEINES.panne); assert.ok(Math.abs(P.hp / P.hpMax - 0.35) < 0.01); assert.equal(B.bilan().panne, 1); assert.ok(B.bilan().t >= E.PEINES.panne); const hp = P.hp; P.trou = 0.01; for (let q = 0; q < 10; q++) r.step(H); assert.equal(B.peine, E.PEINES.panne + E.PEINES.plouf); assert.ok(P.hp <= hp + 1e-6 && P.hp > 0);
});
test('rencontres : toutes se tirent, se tiennent et paient ce qu\'elles annoncent', () => {
  const vus = new Set(); for (let s = 0; s < 160; s++) { const V = E.partir('grand', 'mistral', 1, s * 91 + 3); V.k = s % 8; V.argent = 3000; V.vie = 0.6; V.nitro = 0.4; const q = E.rencontrer(T, V); vus.add(q.id); assert.equal(E.rencontrer(T, V), q); const t = E.texteR(V, q); for (const k of ['qui', 'dit', 'offre']) assert.ok(typeof t[k] === 'string' && t[k].length > 5 && !/undefined|NaN/.test(t[k]), `${q.id} ${k}`); const a = V.argent; assert.notEqual(E.repondre(V, true), null); assert.equal(E.repondre(V, true), null, 'une seule réponse'); assert.ok(V.argent <= a); assert.ok(V.argent >= 0); }
  assert.deepEqual([...vus].sort(), Object.keys(E.RENCONTRES).sort()); const V = E.partir('boucle', 'mistral', 1, 11), L = []; for (let k = 0; k < 12; k++) { V.k = k; V.ren = null; V.argent = 3000; L.push(E.rencontrer(T, V).id); } assert.ok(new Set(L).size >= 11, 'trop de redites'); const pari = E.partir('viree', 'mistral', 1, 2); pari.argent = 100; pari.ren = { id: 'pari', oui: null, x: 0 }; assert.equal(E.repondre(pari, true), null); assert.equal(pari.ren.oui, null);
});
test('atelier du relais : on paie, on ne dépasse pas, et la bourse reste positive', () => {
  const V = E.partir('viree', 'mistral', 1, 1); V.vie = 0.5; V.nitro = 0.2; V.argent = 500; assert.equal(E.reparer(V), 50 * E.REPARE); assert.ok(E.acheter(V, 'vie', 'un')); assert.ok(Math.abs(V.vie - 0.75) < 1e-9); assert.equal(V.argent, 500 - 25 * E.REPARE); assert.ok(E.acheter(V, 'vie', 'tout')); assert.ok(V.argent < E.REPARE && V.argent >= 0); assert.ok(!E.acheter(V, 'vie', 'tout')); assert.ok(!E.acheter(V, 'nitro')); assert.ok(!E.acheter(V, 'piece', 'engine')); V.argent = 1e5; assert.ok(E.acheter(V, 'nitro')); assert.equal(V.nitro, 1); assert.ok(!E.acheter(V, 'nitro')); for (let k = 0; k < E.MAX_V; k++) assert.ok(E.acheter(V, 'piece', 'engine')); assert.ok(!E.acheter(V, 'piece', 'engine')); assert.ok(!E.acheter(V, 'piece', 'aile')); const s0 = E.statsV({ ...V, up: { engine: 0, tires: 0, armor: 0, nitro: 0 } }), s1 = E.statsV(V); assert.ok(s1.vmax > s0.vmax);
});
test('au bout du voyage : podium, prime, bourse et records', () => {
  const V = E.partir('viree', 'mistral', 1, 1); V.k = 4; V.t = 300; V.argent = 2500; V.R.forEach((r, i) => (r.t = 310 + i * 9)); const R = {}, o = E.solder(V, R); assert.equal(o.pos, 1); assert.equal(o.total, 6000 + 2500); assert.deepEqual(R.viree, { n: 1, v: 1, m: 1, t: 300 }); V.t = 330; const q = E.solder(V, R); assert.equal(q.pos, 4); assert.equal(q.record, false); assert.deepEqual(R.viree, { n: 2, v: 1, m: 1, t: 300 });
});
test('le voyage en cours survit à la sauvegarde, et le n\'importe quoi est écarté', () => {
  const V = E.partir('grand', 'mistral', 2, 99); V.k = 3; V.res = [0, 1, 0].map((route) => ({ route, t: 80, pos: 2, prime: 500 })); E.rencontrer(T, V); V.sab = 2; const p = sanitizePro(JSON.parse(JSON.stringify({ ...newPro(), voyage: V, voyages: { viree: { n: 2, v: 1, m: 1, t: 280 }, faux: { n: 3 } } }))); assert.deepEqual(p.voyage, V); assert.deepEqual(p.voyages, { viree: { n: 2, v: 1, m: 1, t: 280 } }); for (const x of [null, 3, {}, { id: 'grand' }, { ...V, id: 'mars' }, { ...V, R: [] }, { ...V, car: 'nimporte' }]) assert.equal(sanitizePro({ ...newPro(), voyage: x }).voyage, null);
  const s = sanitizePro({ ...newPro(), voyage: { ...V, k: 99, vie: 7, argent: -5, pneus: 'lune', route: 8, t: NaN } }).voyage; assert.equal(s.k, 8); assert.equal(s.vie, 1); assert.equal(s.argent, 0); assert.equal(s.pneus, 'mixte'); assert.equal(s.route, 1); assert.equal(s.t, 0); const a = newPro(), b = newPro(); a.t = 9; b.t = 5; a.voyages = { viree: { n: 1, v: 0, m: 3, t: 300 } }; b.voyages = { viree: { n: 2, v: 1, m: 1, t: 290 }, grand: { n: 1, v: 0, m: 4, t: 700 } }; a.voyage = V; const m = mergePro(a, b); assert.deepEqual(m.voyages, { viree: { n: 2, v: 1, m: 1, t: 290 }, grand: { n: 1, v: 0, m: 4, t: 700 } }); assert.equal(m.voyage.k, 3); assert.equal(newPro().voyage, null);
});
test('les rivaux : toujours deux au moins sur ta route, un nom et une voiture valables', () => {
  for (let s = 0; s < 40; s++) { const V = E.partir(E.VOYAGES[s % 3].id, ['mistral', 'wrc', 'gtita', 'deuche', 'mono', 'bus'][s % 6], s % 3, s * 7 + 1); V.k = s % E.voyageById(V.id).E.length; V.route = s % 2; assert.equal(new Set(V.R.map((r) => r.did)).size, 4); for (const r of V.R) { assert.equal(pilote(r.did).id, r.did); assert.ok(racerById(r.car)); } const L = E.choixRivaux(T, V); assert.ok(L.filter((q) => q === V.route).length >= 2); assert.deepEqual(L, E.choixRivaux(T, V)); const m = E.monter(T, V); assert.equal(m.X.length, 4); for (const x of m.X) assert.ok(x.t > 20 && Number.isFinite(x.st.vmax)); }
});
