// La Côte de Fer : le pays se tient, on y roule, et tout ce qu'on y trouve se garde.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMonde, reseau } from '../js/monde.js';
import { Race } from '../js/sim.js';
import { newMonde, cleanMonde, joindreMonde, etatMonde, partRoutes, niveauDe, cleLieu, nomLieu, defiById } from '../js/balade.js';
import { ARETES, NOEUDS, LIEUX, DEFIS, RADARS, SAUTS, GLISSES, GRANGES, SERVICES, NB_NAINS, PRIME_NAIN, PALIERS_NAINS, ROUTES } from '../js/data/monde.js';
import { MISSIONS } from '../js/data/missions.js';
import { PLACES, placeById } from '../js/data/places.js';
import { racerById, fightStats } from '../js/data/race.js';
import { newPro, sanitizePro } from '../js/modes.js';
import { mergePro } from '../js/save.js';
import { civil, copStats, NPC, rivalsFor } from '../js/mix.js';
import { steerTo } from '../js/cops.js';
import { rng } from '../js/util.js';

const T = buildMonde(), H = 1 / 120;
function monter({ car = 'mistral', at = null, monde = newMonde(), seed = 3, heure = 10 } = {}) {
  const c = racerById(car), st = fightStats(c, {}, true), R = rng(seed), E = [{ isPlayer: true, did: 'me', name: 'Moi', car: c, up: {}, stats: st, color: '#d9280f', color2: '#ffffff', num: 9, life: 1.4, at: at || { x: monde.x ?? 0, y: monde.y ?? 0, a: monde.a } }], npc = (k, o) => E.push({ did: k + E.length, num: 0, pattern: 'uni', skill: 0.95, aggr: 0.8, ...o, npc: k, mines: 0, arme: null, slot: 0, at: { x: 0, y: 0, a: 0 } });
  if (at) { monde.x = at.x; monde.y = at.y; } for (let i = 0; i < 9; i++) npc('trafic', civil(i, R, true)); for (let i = 0; i < 3; i++) npc('police', { name: 'P' + i, color: '#fff', color2: '#000', team: 'police', car: NPC.police, stats: copStats(st, 1), up: {} }); for (const e of rivalsFor({ car, opp: 'cat', n: 4, lvl: 1, arms: false, arme: 'aucune' }, true, R, st)) npc('rival', e);
  const r = new Race(T, E, { mode: 'jeu', unarmed: true, special: false, countdown: 0, seed, assist: 2.5, balade: { monde }, vie: { heure: 'cycle', dur: 1440, depart: heure, seed } }); return { r, P: r.player, R: r.rules, m: monde };
}
const rouler = (r, s, fait = () => {}) => { const V = []; for (let i = 0; i < s * 120; i++) { fait(i * H); r.step(H); for (const e of r.events) V.push(e); r.events.length = 0; } return V; };
const poser = (P, x, y, a, v = 0) => { P.x = P.px = x; P.y = P.py = y; P.a = P.pa = a; P.vx = Math.cos(a) * v; P.vy = Math.sin(a) * v; P.vf = v; P.vl = P.w = 0; P.z = P.vz = 0; P.air = false; P.i = T.nearestIdx(x, y); P.el = T.elAt(P.i, x, y); };
const droit = (P) => { P.ctl.gas = 1; P.ctl.brake = 0; P.ctl.steer = 0; };
const guide = (R, P) => { P.auto = true; P.brain = (q, c, dt) => { const L = R.route; if (!L || !R.gps) { c.ctl.gas = 0; c.ctl.brake = 1; return; } let k = L.indexOf(T.nearestIdx(c.x, c.y)); if (k < 0) k = 0; const m = L[Math.min(L.length - 1, k + Math.round((7 + c.vf * 0.36) / 4))]; let vt = c.st.vmax; for (let n = 0; n < 30 && k + n < L.length; n++) { const w = Math.sqrt((c.st.grip * 0.8) / Math.max(0.0015, T.lk[L[k + n]])); vt = Math.min(vt, Math.sqrt(w * w + 36 * Math.max(0, n * 4 - 4))); } steerTo(q, c, dt, T.px[m], T.py[m], vt, { slow: 12 }); }; };

test('le réseau de routes relie tout, hors de l\'eau', () => {
  assert.equal(T.A.length, ARETES.length); for (const m of MISSIONS) assert.ok(NOEUDS[m.id], `${m.id} n'est pas au bord d'une route`);
  const vus = new Set([0]), file = [0]; while (file.length) { const n = file.pop(); for (const [e, z] of T.par[n]) { const o = z ? e.a : e.b; if (!vus.has(o)) { vus.add(o); file.push(o); } } } assert.equal(vus.size, Object.keys(NOEUDS).length, 'un carrefour isolé');
  const R = reseau(); let bas = 1e9, pente = 0; const g = [0, 0]; for (let i = 0; i < T.n; i += 3) { const e = T.A[T.ed[i]]; bas = Math.min(bas, T.terre(T.px[i], T.py[i])); T.sol(T.px[i], T.py[i], g); pente = Math.max(pente, Math.hypot(...g)); assert.ok(ROUTES[e.t]); } assert.ok(pente < 0.35, `pente ${pente}`); assert.ok(R.A.every((e) => e.n > 6)); assert.ok(bas > -40);
});
test('chaque lieu a sa place, son nom et son genre', () => {
  assert.equal(T.lieux.length, MISSIONS.length + LIEUX.length + DEFIS.length); const C = T.lieux.map(cleLieu); assert.equal(new Set(C).size, C.length); for (const l of T.lieux) { assert.ok(nomLieu(l), JSON.stringify(l)); assert.ok(T.terre(l.x, l.y) > 0, `${nomLieu(l)} est dans l'eau`); assert.ok(T.bord(l.x, l.y) > 1, `${nomLieu(l)} est au milieu de la route`); }
  for (const l of LIEUX) if (l.k === 'circuit') assert.ok(placeById(l.id) && placeById(l.id).cat !== 'perso', l.id); else assert.ok(SERVICES[l.id]);
  for (let i = 0; i < T.lieux.length; i++) for (let j = 0; j < i; j++) { const a = T.lieux[i], b = T.lieux[j]; assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r, `${nomLieu(a)} et ${nomLieu(b)} se chevauchent`); }
  assert.equal(T.nains.length, NB_NAINS); for (const n of T.nains) assert.ok(T.terre(n.x, n.y) > 2 && T.bord(n.x, n.y) > 1); for (const g of T.granges) assert.ok(racerById(g.car));
});
test('le pays ne se glisse dans aucune liste de circuits', () => { assert.ok(placeById('monde').libre); assert.ok(!PLACES.some((p) => p.id === 'monde')); });
test('l\'itinéraire mène partout, par le plus court', () => {
  const N = Object.keys(NOEUDS); for (let k = 0; k < N.length; k++) { const de = N[k], a = N[(k * 29 + 31) % N.length]; if (de === a) continue; const x = T.nx[T.noeud[a]], y = T.ny[T.noeud[a]], C = T.champ(x, y), i = T.nearestIdx(T.nx[T.noeud[de]], T.ny[T.noeud[de]]), L = T.itineraire(C, i, 9000); let s = 0; for (let q = 1; q < L.length; q++) s += Math.hypot(T.px[L[q]] - T.px[L[q - 1]], T.py[L[q]] - T.py[L[q - 1]]); const f = L[L.length - 1]; assert.ok(Math.hypot(T.px[f] - x, T.py[f] - y) < 14, `${de} vers ${a}`); assert.ok(Math.abs(s - T.reste(C, i)) < 14, `${de} vers ${a} : ${s} ${T.reste(C, i)}`); } assert.ok(N.length > 60);
});
test('on part de la ville, on suit le guidage, on arrive', () => {
  const { r, P, R, m } = monter(); assert.ok(Math.hypot(P.x - T.nx[T.noeud.pizza], P.y - T.ny[T.noeud.pizza]) < 12); R.viser({ x: T.nx[T.noeud.cent], y: T.ny[T.noeud.cent], nom: 'Loin', r: 14 }); guide(R, P); let V = []; for (let k = 0; k < 14 && R.gps; k++) V = V.concat(rouler(r, 10)); const n = (t) => V.filter((e) => e.type === t).length;
  assert.equal(n('arrive'), 1); assert.ok(n('decouvert') > 3); assert.ok(n('region') >= 2); assert.ok(m.km > 0.8); assert.ok(partRoutes(m) > 0.015); assert.ok(m.lieux.length === n('decouvert')); assert.ok(R.trafic.some((c) => !c.out)); for (const c of r.cars) assert.ok(Number.isFinite(c.x + c.y + c.a + c.el));
});
test('un nain se ramasse une fois, et compte', () => {
  const m = newMonde(), n = T.nains[7], { r, P, R } = monter({ monde: m, at: { x: n.x - 8, y: n.y, a: 0 } }); poser(P, n.x - 6, n.y, 0, 12); const V = rouler(r, 1.2, () => droit(P)); assert.equal(V.filter((e) => e.type === 'nain').length, 1); assert.deepEqual(m.nains, [n.n]); assert.equal(R.gain, PRIME_NAIN); poser(P, n.x - 6, n.y, 0, 12); assert.equal(rouler(r, 1.2, () => droit(P)).filter((e) => e.type === 'nain').length, 0); assert.equal(PALIERS_NAINS[NB_NAINS], 25000);
});
test('radar : les étoiles paient une fois, le record se garde', () => {
  const q = T.radars.find((x) => !x.flic), m = newMonde(), { r, P, R } = monter({ monde: m, at: { x: q.x, y: q.y, a: q.a } }); const pass = (v) => { poser(P, q.x - Math.cos(q.a) * 22, q.y - Math.sin(q.a) * 22, q.a, v); R.t += 10; for (const c of R.trafic) c.out = true; return rouler(r, 1.6, () => { droit(P); for (const c of R.trafic) c.out = true; }).find((e) => e.type === 'flash'); }; const a = pass(30); assert.ok(a && a.k > 100); assert.equal(m.radars[q.id], a.k); assert.equal(R.gain || 0, niveauDe(q.e, a.k) * 400); const g = R.gain || 0, b = pass(20); assert.ok(b && !b.rec && !b.prix); assert.equal(R.gain || 0, g); assert.equal(m.radars[q.id], a.k);
});
test('tremplin : la longueur du saut est mesurée', () => {
  const s = T.sauts[0], m = newMonde(), { r, P, R } = monter({ monde: m, at: { x: s.x, y: s.y, a: s.a } }); poser(P, s.x - Math.cos(s.a) * 24, s.y - Math.sin(s.a) * 24, s.a, 32); const e = rouler(r, 2.5, () => { droit(P); for (const c of R.trafic) c.out = true; }).find((x) => x.type === 'envol'); assert.ok(e, 'pas de saut'); assert.ok(e.d > 12 && e.d < 90, `${e.d}`); assert.ok(m.sauts[s.id] > 0);
});
test('gendarmes : le contrôle coûte, la fuite rapporte', () => {
  { const { r, P, R, m } = monter(); rouler(r, 1); R.alerter(2); const V = rouler(r, 45, () => { P.ctl.gas = 0; P.ctl.brake = 1; }); const a = V.find((e) => e.type === 'amende'); assert.ok(a && a.prix > 0, 'jamais contrôlé'); assert.equal(m.pris, 1); rouler(r, 6); assert.equal(R.police, null); }
  { const { r, R, m } = monter(); R.alerter(1); r.cars.filter((c) => c.npc === 'police').forEach((c) => { c.out = true; }); R.police.next = 99; const V = rouler(r, 9); assert.ok(V.some((e) => e.type === 'seme')); assert.equal(m.semes, 1); assert.ok(R.gain >= 500); }
});
test('à l\'eau : la dépanneuse ramène sur la route', () => { const { r, P } = monter(); poser(P, 2600, 2385, Math.PI / 2, 20); const V = rouler(r, 1.2, () => droit(P)); P.ctl.gas = 0; V.push(...rouler(r, 5, () => { P.ctl.gas = 0; P.ctl.brake = 1; })); assert.ok(V.some((e) => e.type === 'plouf')); assert.ok(V.some((e) => e.type === 'depanne')); assert.ok(T.terre(P.x, P.y) > 0); assert.ok(!P.dead); });
test('en panne, la voiture ne finit pas à la casse', () => { const { r, P } = monter(); P.hp = 1; r.damage?.(P, 500, null); const V = rouler(r, 1); assert.ok(!P.dead); assert.ok(P.hp > 0); assert.ok(V !== null); });
test('grange : la voiture oubliée se trouve une fois', () => { const g = T.granges[0], m = newMonde(), { r, P } = monter({ monde: m, at: { x: g.x, y: g.y, a: 0 } }); poser(P, g.x, g.y, 0, 0); const V = rouler(r, 1.5, () => { P.ctl.gas = 0; }); assert.equal(V.filter((e) => e.type === 'grange').length, 1); assert.deepEqual(m.granges, [g.id]); });
test('courses : on les court, on les gagne, la prime tombe', () => {
  for (const f of DEFIS) { assert.ok(NOEUDS[f.de] && NOEUDS[f.a] && f.de !== f.a, f.id); assert.ok(f.n >= 2 && f.n <= 4); } const { r, P, R, m } = monter(); R.lancerDefi('laitier'); guide(R, P); assert.ok(r.countdown > 3); let V = []; for (let k = 0; k < 14 && R.course; k++) V = V.concat(rouler(r, 10)); const v = V.find((e) => e.type === 'verdict'); assert.ok(v, 'pas d\'arrivée'); assert.ok(v.pos >= 1 && v.pos <= v.n); assert.ok(v.prime > 0); assert.equal(m.defis.laitier.n, 1); assert.equal(!!m.defis.laitier.w, v.win); assert.equal(R.gps, null); { R.lancerDefi('poisson'); rouler(r, 1); R.abandonner(); assert.equal(R.course, null); assert.ok(defiById('poisson')); }
});
test('le profil garde le pays, nettoie le reste, et deux appareils s\'additionnent', () => {
  assert.deepEqual(cleanMonde(null), newMonde()); assert.deepEqual(cleanMonde(JSON.parse(JSON.stringify(newMonde()))), newMonde()); const s = cleanMonde({ car: 'nimporte', x: 'a', y: 3, h: 31, km: -4, nains: [1, 1, 99, 'x'], radars: { r0: 200, zz: 9 }, lieux: ['m:pizza', 'c:port', 'faux'], granges: ['v0', 'v99'], vu: 'zz', defis: { laitier: { n: 2, w: 1, t: 50 }, rien: {} } }, (id) => !!racerById(id)); assert.equal(s.car, 'mistral'); assert.equal(s.x, null); assert.equal(s.h, 7); assert.equal(s.km, 0); assert.deepEqual(s.nains, [1]); assert.deepEqual(s.radars, { r0: 200 }); assert.deepEqual(s.lieux, ['m:pizza', 'c:port']); assert.deepEqual(s.granges, ['v0']); assert.deepEqual(Object.keys(s.defis), ['laitier']); assert.equal(s.vu, '');
  const vieux = sanitizePro({ ...newPro(), monde: undefined }); assert.deepEqual(vieux.monde, newMonde()); assert.ok(!sanitizePro({ ...newPro(), rec: { 'monde|0|mono': { race: { 1: { t: 3 } } } } }).rec['monde|0|mono']);
  const a = newPro(), b = newPro(); a.t = 5; b.t = 9; a.monde.nains = [1, 2]; b.monde.nains = [2, 3]; a.monde.radars = { r1: 180 }; b.monde.radars = { r1: 150, r2: 90 }; a.monde.vu = 'f0' + '00'.repeat(ARETES.length - 1); b.monde.vu = '0f' + '00'.repeat(ARETES.length - 1); b.monde.x = 100; b.monde.y = 200; const m = mergePro(a, b).monde; assert.deepEqual([...m.nains].sort(), [1, 2, 3]); assert.deepEqual(m.radars, { r1: 180, r2: 90 }); assert.equal(m.vu.slice(0, 2), 'ff'); assert.equal(m.x, 100); assert.ok(joindreMonde(a.monde, b.monde).nains.length === 3);
  const e = etatMonde(m); assert.equal(e.L.length, 8); assert.ok(e.tout > 0 && e.tout < 0.05); assert.equal(RADARS.length * 3, e.L[3][3]); assert.equal(SAUTS.length * 3, e.L[4][3]); assert.equal(GLISSES.length * 3, e.L[5][3]); assert.equal(GRANGES.length, e.L[7][3]);
});
