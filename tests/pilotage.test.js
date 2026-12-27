// Dérapage, accélération, course de côte, nitro au mérite.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race } from '../js/sim.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { placeById } from '../js/data/places.js';
import { COTES } from '../js/data/cotes.js';
import { racerById, fightStats, ALL } from '../js/data/race.js';
import { buildGame, JEUX } from '../js/jeux.js';
import { deriveur, virages, parDerive, PALIERS } from '../js/style.js';
import { Moteur, PARFAIT, FENETRE, LONGUEURS } from '../js/accel.js';
import { tempsCote, engages } from '../js/cote.js';
import { newPro, sanitizePro, mixKey } from '../js/modes.js';
import { defMix, cleanMix, dailyMix, randomMix, buildMix, RULES } from '../js/mix.js';
import { bilanPilotage, tableCote, graineCote, partirCote, histoire, cleanPilotage, adversaires, PILOTAGE, PREPA } from '../js/pilotage.js';

const TR = {}, lieu = (id) => (TR[id] ||= (placeById(id).big ? buildBig : buildTrack)(placeById(id))), H = 1 / 120;
const jouer = (j, { brain = null, max = 240, seed = 5, skill = 0.95, fn = null } = {}) => { const B = buildGame(j, undefined, seed), r = new Race(lieu(B.track), B.E, { ...B.opts, countdown: 0 }), p = r.player, E = {}; p.auto = true; p.skill = skill; if (brain) p.brain = brain; while (!r.rules.done && r.time < max) { r.step(H); for (const e of r.events) (E[e.type] ||= []).push(e); r.events.length = 0; fn?.(r); } return { r, G: r.rules.game, E, p }; };

test('les trois jeux sont déclarés, avec un lieu qui existe', () => { for (const k of PILOTAGE) { assert.ok(JEUX[k]); assert.ok(placeById(JEUX[k].track), k); } });

// --- accélération
test('accélération : bien passer ses vitesses vaut plusieurs dixièmes', () => {
  const c = { car: racerById('mistral'), st: fightStats(racerById('mistral'), PREPA) }, passage = (vise, rpm0, turbo = false) => { const m = new Moteur(c); m.temp = 0.75; m.rpm = rpm0; m.lancer(0.2); let t = 0; while (m.s < 300 && t < 60) { if (m.rpm >= vise && m.creux <= 0) m.passer(); m.avance(H, turbo && m.g >= 2); t += H; } return t; };
  const bon = passage((PARFAIT[0] + PARFAIT[1]) / 2, (FENETRE[0] + FENETRE[1]) / 2), tot = passage(0.7, 0.6), tard = passage(1.045, 0.6), patine = passage(0.95, 1.05), cale = passage(0.95, 0.15);
  assert.ok(bon < tot - 0.15, `trop tôt ${tot} contre ${bon}`); assert.ok(bon < tard - 0.15, `trop tard ${tard}`); assert.ok(bon < patine - 0.1, `patinage ${patine}`); assert.ok(bon < cale - 0.1, `calage ${cale}`); assert.ok(passage(0.95, 0.6, true) < bon - 0.1, 'la nitro fait gagner du temps');
});
test('accélération : essai seul, coupe en trois duels, et tout s\'arrête à la première défaite', () => {
  for (const d of Object.keys(LONGUEURS)) { const { r, G } = jouer({ jeu: 'accel', car: 'mistral', dist: +d, but: 'essai' }, { max: 60 }); assert.ok(r.rules.done?.win); assert.ok(G.res[0].t > 3 && G.res[0].t < 20, `${d} m en ${G.res[0].t}`); }
  let gagnes = 0; for (const [skill, seed] of [[1, 3], [1, 8], [0.66, 4]]) { const { r, G } = jouer({ jeu: 'accel', car: 'orage', dist: 300, but: 'coupe', lvl: skill === 1 ? 0 : 2 }, { skill, seed }); assert.ok(r.rules.done); const L = G.res; assert.ok(L.length >= 1 && L.length <= 3); assert.ok(L.slice(0, -1).every((q) => q.gagne)); assert.equal(r.rules.done.win, L.length === 3 && L[2].gagne); assert.deepEqual(L.map((q) => q.tour), ['quart', 'demi', 'finale'].slice(0, L.length)); if (r.rules.done.win) gagnes++; if (skill < 0.7) assert.ok(!r.rules.done.win, 'un pilote distrait ne gagne pas chez les champions'); }
  assert.ok(gagnes >= 1, 'un bon pilote gagne chez les débutants');
});
test('accélération : partir avant le vert fait perdre la manche', () => {
  const B = buildGame({ jeu: 'accel', car: 'mistral', dist: 300, but: 'coupe', lvl: 1 }, undefined, 6), r = new Race(lieu('piste'), B.E, B.opts), p = r.player, G = r.rules.game; let vu = false; while (!r.rules.done && r.time < 60) { p.ctl.gas = 1; p.ctl.fire = G.st === 'feux'; r.step(H); vu ||= r.events.some((e) => e.type === 'accel' && e.k === 'faux' && e.car === p); r.events.length = 0; }
  assert.ok(vu); assert.equal(r.rules.done.win, false); assert.equal(G.res[0].t, null); assert.equal(G.res.length, 1);
});
test('accélération : chaque engin du jeu arrive au bout', () => { for (const c of ALL.filter((_, i) => i % 6 === 0)) { const { G } = jouer({ jeu: 'accel', car: c.id, dist: 200, but: 'essai' }, { max: 60 }); assert.ok(G.res[0].t < 25, `${c.id} : ${G.res[0].t}`); } });

// --- dérapage
test('dérapage : glisser rapporte, rouler proprement ne rapporte rien, et les virages sont notés', () => {
  const j = { jeu: 'derive', car: 'mistral', place: 'port', tours: 1, names: ['A'] }, a = jouer(j, { brain: (R, k, dt) => deriveur(R, k, dt, 0.6), max: 90 }), b = jouer(j, { max: 150, brain: (R, c, dt) => { const T = R.track, i = (c.i + Math.round(9 / T.ds)) % T.n, e = Math.atan2(Math.sin(Math.atan2(T.py[i] - c.y, T.px[i] - c.x) - c.a), Math.cos(Math.atan2(T.py[i] - c.y, T.px[i] - c.x) - c.a)); c.ctl.steer = Math.max(-1, Math.min(1, e * 2)); c.ctl.gas = c.vf < 11 ? 0.6 : 0; c.ctl.brake = 0; } });
  assert.ok(a.r.rules.done?.win); assert.ok(a.G.S[0].total > 1500, `glisse : ${a.G.S[0].total}`); assert.ok(b.G.S[0].total < a.G.S[0].total * 0.15, `propre : ${b.G.S[0].total}`); assert.ok(a.G.S[0].Z.filter((v) => v > 0).length >= 3); assert.ok(a.G.V.map((_, i) => a.G.etoiles(i)).some((n) => n > 0)); assert.ok(a.E.derape.some((e) => !e.rate));
});
test('dérapage : un choc fait perdre la glisse en cours, un frôlement seulement du multiplicateur', () => {
  const { G } = jouer({ jeu: 'derive', car: 'mistral', place: 'port', tours: 1, names: ['A'] }, { max: 0.1 }); G.pts = 500; G.m = 3; G.choc(5); assert.equal(G.pts, 500); assert.ok(G.m < 3 && G.m > 2); G.choc(12); assert.equal(G.pts, 0); assert.equal(G.s.chute, 1); assert.equal(G.s.total, 0);
});
test('dérapage : la référence suit le circuit et le nombre de tours', () => { for (const id of ['port', 'neon', 'spa']) { const T = lieu(id), V = virages(T); assert.ok(V.length >= 3, id); assert.ok(Math.abs(parDerive(T, 2) - 2 * parDerive(T, 1)) <= 100); } assert.ok(PALIERS[0] > PALIERS[1] && PALIERS[1] > PALIERS[2]); });
test('dérapage à plusieurs : chacun son tour, depuis la même ligne', () => {
  const { r, G, E } = jouer({ jeu: 'derive', car: 'mistral', place: 'port', tours: 1, names: ['A', 'B'] }, { brain: (R, k, dt) => deriveur(R, k, dt, 0.6), max: 170 }); assert.ok(r.rules.done); assert.deepEqual(E.atoi.map((e) => e.name), ['B']); assert.equal(G.table().length, 2); assert.ok(G.S.every((s) => s.total > 0));
});

// --- course de côte
test('côtes : ça monte du départ au sommet, sans jamais croiser la route', () => { for (const d of COTES) { const T = lieu(d.id); assert.ok(!T.cross, d.id); const f = T.mont.fin; assert.ok(T.el[f] > d.mont.haut * 0.97, `${d.id} : ${T.el[f]}`); let m = 0; for (let i = 0; i < f; i++) m = Math.max(m, T.pente[i]); assert.ok(m < 0.14, `${d.id} pente ${m}`); assert.ok(Math.abs(T.mont.metres(T.el[f]) - d.mont.alt[1]) < 60); } });
test('côtes : les temps annoncés sont ceux qu\'on peut faire', () => {
  for (const id of ['c-vignes', 'c-foret']) { const T = lieu(id), { r, G, p, E } = jouer({ jeu: 'cote', car: 'mistral', place: id, essai: true, names: ['A'] }, { max: 170 }); assert.ok(r.rules.done?.win, id); const [t, L] = tempsCote(T, p.st, 0.95); assert.ok(Math.abs(G.runs[0].t / t - 1) < 0.07, `${id} : ${G.runs[0].t} contre ${t}`); assert.equal(E.poste.length, 3); assert.equal(L.length, 3); }
});
test('côtes : neuf engagés classés, une édition par montée, et pas de deuxième chance', () => {
  const p = newPro(), j = { jeu: 'cote', car: 'mistral', place: 'c-vignes', lvl: 1, names: ['A'], essai: false }, T = lieu('c-vignes'), s1 = graineCote(p, j), t1 = tableCote(T, racerById('mistral'), j, s1); assert.equal(t1.length, 9); assert.ok(t1.every((q, i) => !i || q.t >= t1[i - 1].t)); assert.ok(t1.every((q) => q.L.length === 3 && q.L[2] < q.t)); assert.deepEqual(tableCote(T, racerById('mistral'), j, s1).map((q) => q.t), t1.map((q) => q.t));
  partirCote(p, j); assert.equal(histoire(p, 'c-vignes').n, 1); assert.notEqual(graineCote(p, j), s1); const B = buildGame({ ...j, table: t1 }, undefined, 3), r = new Race(T, B.E, { ...B.opts, countdown: 0 }); r.player.auto = true; r.player.skill = 1; while (!r.rules.done && r.time < 170) { r.step(H); r.events.length = 0; }
  const cash = p.cash, o = bilanPilotage(p, j, r.rules.game, true); assert.ok(o.pos >= 1 && o.pos <= 10); assert.equal(o.table.length, 10); assert.ok(o.prize > 0 && p.cash === cash + o.prize); assert.equal(histoire(p, 'c-vignes').m, o.pos); assert.ok(p.best['cote/c-vignes/mistral'].v < 0);
  const B2 = buildGame({ ...j, table: t1 }, undefined, 3), r2 = new Race(T, B2.E, { ...B2.opts, countdown: 0 }); for (let i = 0; i < 240; i++) r2.step(H); r2.rules.game.abandon(); assert.ok(r2.rules.done && !r2.rules.done.win); const o2 = bilanPilotage(p, j, r2.rules.game, true); assert.equal(o2.t, null); assert.equal(o2.prize, 0); assert.equal(o2.pos, 10);
});
test('côtes : l\'écart entre débutants et champions se sent', () => { const T = lieu('c-vignes'), c = racerById('mistral'), q = (lvl) => tableCote(T, c, { lvl }, 77); assert.ok(q(0)[0].t > q(2)[0].t + 1.5); assert.ok(q(0)[0].t < q(2)[0].t * 1.35); });
test('des adversaires de la même famille, sans doublon', () => { for (const id of ['mistral', 'mono', 'bus']) { const L = adversaires(racerById(id), 9, 1, 12, true); assert.equal(new Set(L.map((e) => e.did)).size, 9); assert.ok(L.every((e) => e.car.cls === racerById(id).cls && e.stats.vmax > 5)); } });

// --- profil et réglages
test('le profil garde les côtes et les records, et refuse ce qui n\'a pas de sens', () => {
  const p = sanitizePro(JSON.parse(JSON.stringify({ ...newPro(), cotes: { 'c-vignes': { n: 3, m: 2, v: 0 }, 'c-zut': { n: 9 }, 'c-volcan': 'non', 'c-foret': { n: -4, m: 'x', v: 2 } }, best: { 'accel/300/mistral': { v: -8.4, t: 'chrono', d: 5, ok: true } } }))); assert.deepEqual(p.cotes, { 'c-vignes': { n: 3, m: 2, v: 0 }, 'c-foret': { n: 0, m: 0, v: 2 } }); assert.equal(p.best['accel/300/mistral'].v, -8.4); assert.deepEqual(sanitizePro({}).cotes, {});
  assert.equal(cleanPilotage('derive', { place: 'c-vignes' }).place, 'port'); assert.equal(cleanPilotage('cote', { place: 'port' }).place, 'c-vignes'); assert.equal(cleanPilotage('accel', { dist: 999, car: 'zzz' }).dist, 300);
});

// --- nitro au mérite
test('nitro au mérite : rien ne se recharge seul, le pilotage remplit la bouteille', () => {
  const E = [{ isPlayer: true, did: 'me', name: 'A', car: racerById('mistral'), up: {}, stats: fightStats(racerById('mistral'), PREPA), skill: 0.95, aggr: 0.3, slot: 0 }], r = new Race(lieu('port'), E, { mode: 'combat', laps: 9, seed: 4, countdown: 0, merite: true }), p = r.player; assert.ok(!r.pickups.some((q) => q.kind === 'nitro')); p.nitro = 0; for (let i = 0; i < 120; i++) { r.step(H); p.ctl.gas = 0; } assert.ok(p.nitro < 1, 'à l\'arrêt, rien');
  p.auto = true; const G = {}; for (let i = 0; i < 120 * 60; i++) { r.step(H); for (const e of r.events) if (e.type === 'style' && e.car === p) G[e.k] = (G[e.k] || 0) + e.n; r.events.length = 0; } assert.ok(G.virage > 0, JSON.stringify(G));
});
test('nitro au mérite : une règle de la fabrique, sans toucher aux anciens records ni aux défis datés', () => {
  assert.ok(RULES.merite); const m = cleanMix({ ...defMix(), merite: true }); assert.equal(m.merite, true); assert.equal(cleanMix({ ...m, turbo: true }).merite, false); assert.notEqual(mixKey(m), mixKey(defMix())); assert.ok(!mixKey(defMix()).includes('merite')); assert.equal(buildMix(m, false, undefined, 3).opts.merite, true);
  for (let d = 27; d <= 31; d++) assert.equal(dailyMix(`2026-12-${d}`).merite, false); let n = 0; for (let i = 0; i < 200; i++) n += randomMix(i).merite; assert.ok(n > 5, 'elle sort parfois au hasard');
});
