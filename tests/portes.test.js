// Version 6.1 : les portes, la simulation avec dégâts, les circuits à l'envers partout, et le retour haptique.
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeById, placesOf, idCumul } from '../js/data/places.js';
import { racerById, raceStats } from '../js/data/race.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { buildCumul } from '../js/cumul.js';
import { Race } from '../js/sim.js';
import { portesDe, RATEE } from '../js/portes.js';
import { effets, etatU } from '../js/usure.js';
import { Moniteur } from '../js/telemetrie.js';
import { CONDUITES, cleanConduite } from '../js/conduite.js';
import { nomSerie } from '../js/uiconfort.js';
import { Confort } from '../js/confort.js';
import * as M from '../js/modes.js';
import * as K from '../js/coupe.js';

const piste = (id, reverse = false) => { const p = placeById(id); return (p.big ? buildBig : buildTrack)(p, { reverse }); };
const course = (T, car, o = {}) => { const c = racerById(car), r = new Race(T, [{ isPlayer: true, name: 'A', car: c, stats: raceStats(c, {}, !!T.big) }], { laps: 1, pure: true, solo: true, countdown: 0, seed: 4, ...o }); r.player.auto = true; return r; };
const finir = (r, f) => { const E = []; while (!r.player.finished && r.time < 600) { f?.(r); r.step(1 / 120); E.push(...r.events); r.events.length = 0; } return E; };
const memes = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));

test('les portes : toujours les mêmes, sur la route, loin de la ligne, et souvent hors de la trajectoire', () => {
  let hors = 0, total = 0;
  for (const id of ['port', 'neon', 'copeaux', 'equerre', 'spa', 'finlande']) for (const rev of [false, true]) {
    const T = piste(id, rev), { G } = portesDe(T); assert.ok(G.length >= 4, `${id} : ${G.length}`); memes(G, portesDe(piste(id, rev)).G);
    G.forEach((g, k) => { assert.ok(Math.abs(g.o) + g.w / 2 <= T.hw[g.i] + 0.01, `${id} ${k} sort de la route`); assert.ok(g.s >= 40 && g.s <= T.len - 55); if (k) assert.ok(g.s - G[k - 1].s >= 39, `${id} ${k} trop près`); total++; if (Math.abs(g.o - T.line[g.i]) > 1) hors++; });
  }
  assert.ok(hors / total > 0.6, `${hors}/${total}`); assert.notEqual(JSON.stringify(portesDe(piste('port')).G), JSON.stringify(portesDe(piste('port', true)).G));
});
test('une porte ratée ajoute trois secondes, tout de suite, et le temps du tour la compte', () => {
  const r = course(piste('port'), 'clea', { portes: true }), n = r.portes.G.length; r.line = Float32Array.from(r.line, (_, i) => -Math.sign(portesDe(r.track).G.reduce((a, g) => (Math.abs(g.i - i) < Math.abs(a.i - i) ? g : a)).o || 1) * 3); let av = 0; const sauts = [];
  const E = finir(r, (q) => { if (q.time - av > 2.9) sauts.push(q.time - av); av = q.time; }).filter((e) => e.type === 'pte'); assert.equal(E.length, n); const rat = E.filter((e) => !e.ok).length; assert.ok(rat >= 2); assert.equal(r.portes.ratees, rat); assert.equal(sauts.length, rat); for (const s of sauts) assert.ok(Math.abs(s - RATEE) < 0.02); assert.ok(Math.abs(r.player.laps[0] - r.player.finishTime) < 1e-6);
});
test('sans l\'option, rien ne change : ni portes, ni dégâts', () => {
  const r = course(piste('port'), 'clea', { simu: true }); assert.ok(!r.portes && !r.usure); finir(r); assert.ok(!r.marks.length && !r.player.us && !r.player.fk); const d = course(piste('port'), 'clea', { simu: true, usure: true }); finir(d); assert.equal(d.player.finishTime, r.player.finishTime); // un tour propre : les deux simulations donnent le même temps
});
test('le moniteur passe toutes les portes, et raterait à y perdre', () => {
  for (const [id, car, rev, simu] of [['neon', 'clea', false, true], ['escalier', 'clea', true, false], ['monza', 'mono', false, false]]) { const T = piste(id, rev), c = racerById(car), f = (p) => { const m = new Moniteur(T, { car: c, name: 'M', stats: raceStats(c, {}, !!T.big) }, undefined, false, simu, p); m.avance(); return m; }, a = f(true), b = f(false); assert.equal(a.r.portes.ratees, 0, id); const g = a.r.portes.G.length, x = a.r.player.laps[1] - b.r.player.laps[1]; assert.ok(x > -0.5 && x < g * RATEE * 0.4, `${id} : ${x.toFixed(2)} s pour ${g} portes`); }
});
test('dégâts : un choc touche le moteur, une sortie use les pneus, et la voiture ralentit sans jamais s\'arrêter', () => {
  const T = piste('bastion'), t = (mo, pn) => { const r = course(T, 'clea', { simu: true, usure: true }); r.usure.user(r.player, 'mo', mo); r.usure.user(r.player, 'pn', pn); finir(r); return r.player.finishTime; }, a = t(0, 0), b = t(0.5, 0), c = t(0, 0.5), d = t(1, 1); assert.ok(b > a + 0.3 && c > a + 0.3 && d > b && d > c && d < a * 1.5, [a, b, c, d].join(' '));
  for (const [mo, pn] of [[0, 0], [1, 1], [0.4, 0.7]]) for (const e of effets(mo, pn)) assert.ok(e > 0.5 && e <= 1);
  const r = course(T, 'clea', { simu: true, usure: true }), p = r.player; r.emit('scrape', { car: p, v: 1 }); assert.equal(etatU(p).mo, 1); r.emit('scrape', { car: p, v: 14 }); r.emit('scrape', { car: p, v: 14 }); const e = etatU(p); assert.ok(e.mo < 0.85 && e.mo > 0.6); assert.equal(p.us.chocs, 1); assert.ok(p.hp < p.hpMax && p.hp > 0); for (let i = 0; i < 60; i++) r.usure.user(p, 'mo', 0.5); assert.ok(etatU(p).mo >= 0 && p.hp > 0);
  const s = course(piste('spa'), 'mono', { simu: true, usure: true }), q = s.player, L = s.line; const E = finir(s, (z) => { z.line = z.time > 3 && z.time < 7 ? Float32Array.from(z.track.hw, (h) => h + 3.5) : L; if (z.time > 14) q.finished = true; }); assert.ok(etatU(q).pn < 1); assert.ok(E.some((x) => x.type === 'usure' && x.k === 'pn'));
});
test('trois conduites, chacune ses records, et les portes aussi', () => {
  assert.deepEqual(Object.keys(CONDUITES), ['arcade', 'simu', 'simuD']); assert.equal(cleanConduite('simuD'), 'simuD'); assert.equal(cleanConduite('x'), 'arcade');
  const o = (x) => M.optK({ tuned: false, boost: true, ...x }); assert.equal(o({}), 'o'); assert.equal(o({ conduite: 'simu' }), 'om'); assert.equal(o({ tuned: true, boost: false }), 'as'); assert.equal(new Set([o({}), o({ portes: true }), o({ conduite: 'simu' }), o({ conduite: 'simuD' }), o({ conduite: 'simuD', portes: true }), o({ conduite: 'simu', portes: true })]).size, 6); assert.ok(M.enSimu({ conduite: 'simuD' }) && M.enDeg({ conduite: 'simuD' }) && !M.enDeg({ conduite: 'simu' }));
  assert.match(nomSerie(`c|port~i|clea|3${M.suffK({ conduite: 'simuD', portes: true, boost: true })}`), /3 tours, Cléa, simulation et dégâts, avec les portes, sens inverse/); assert.deepEqual(M.direOpts({ reverse: true, portes: true, conduite: 'simuD', boost: false }), ['sens inverse', 'avec les portes', 'simulation et dégâts', 'sans boost']); assert.deepEqual(M.direOpts({ boost: true }), []);
  const T = piste('port'), c = { car: 'clea', tuned: false }; assert.ok(M.parDe(T, { ...c, portes: true }) > M.parDe(T, c));
});
test('une partie à plusieurs garde le sens, les portes et la conduite ; les pilotes artificiels ratent aussi des portes', () => {
  const c = M.newChrono({ car: 'clea', laps: 3, places: ['port', 'neon'], players: ['A', 'B'], robots: 14, conduite: 'simuD', reverse: true, portes: true, seed: 9 }), o = M.chronoOffer(M.sanitizePro({ chrono: JSON.parse(JSON.stringify(c)) }).chrono); assert.deepEqual([o.reverse, o.portes, o.conduite], [true, true, 'simuD']);
  const sans = M.chronoOffer(M.newChrono({ car: 'clea', laps: 3, places: ['port'], players: ['A'], seed: 9 })); assert.ok(!sans.reverse && !sans.portes && !sans.conduite);
  for (const f of [c, M.newChrono({ car: 'clea', laps: 3, places: ['port', 'neon'], players: ['A', 'B'], robots: 14, seed: 9 })]) { f.pars = [30]; f.nbp = [8]; K.putRun(f, { time: 95, best: 31, rat: 2 }); K.suite(f, M.mesureC(1)); K.putRun(f, { time: 99, best: 31, rat: 0 }); K.suite(f, M.mesureC(1)); }
  const R = K.roundTable(c), B = R.filter((e) => e.bot), n = B.reduce((a, e) => a + e.rat, 0); assert.equal(R.find((e) => e.i === K.ordreC(c)[0]).rat, 2); assert.ok(n > 0 && n < 14 * 24 * 0.2, `${n} portes ratées`);
});
test('un cumul à l\'envers : chaque circuit pris dans l\'autre sens, et la voiture en fait le tour', () => {
  const id = idCumul(['port', 'neon']), T = buildCumul(id, true), N = buildCumul(id); assert.ok(T.reverse && !N.reverse); assert.ok(Math.abs(T.len - N.len) < N.len * 0.05); assert.ok(T.cumul.subs.every((s) => s.reverse)); const r = course(T, 'clea', { portes: true }); assert.ok(r.portes.G.length >= 10); finir(r); assert.ok(r.player.finished && r.player.finishTime < 140); assert.ok(r.portes.ratees <= r.portes.total * 0.2, `${r.portes.ratees}`);
  const c = M.newChamp({ cal: 'f1', car: 'mono', places: ['spa'], laps: 2, me: 'A', reverse: true }); assert.equal(c.reverse, true); assert.equal(M.newChamp({ car: 'mono', places: ['spa'], laps: 2, me: 'A' }).reverse, undefined);
});
test('tous les circuits courts ont leurs portes, dans les deux sens', () => { for (const k of ['ferraille', 'dur', 'mini']) for (const p of placesOf(k)) for (const rev of [false, true]) { const G = portesDe(piste(p.id, rev)).G; assert.ok(G.length >= 3, `${p.id} ${rev} : ${G.length}`); } });
test('retour haptique : un tic sous le doigt, et plus rien quand il est coupé', () => {
  const dits = [], app = Object.assign(Object.create(null), { opts: { haptique: true, tact: true, vibrate: 'tout' }, input: { isTouch: true, secouer: () => false }, mode: 'menu' }); for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(Confort))) Object.defineProperty(app, k, d);
  const av = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { vibrate: (m) => dits.push(m) } });
  try { app.toucherBouton(); assert.equal(dits.length, 1); assert.ok(dits[0][0] <= 15); app.opts.tact = false; app.toucherBouton(); assert.equal(dits.length, 1); app.opts.tact = true; app.input.isTouch = false; app.toucherBouton(); assert.equal(dits.length, 1); app.input.isTouch = true; app.opts.haptique = false; app.toucherBouton(); app.trembler([[200, 1]]); assert.equal(dits.length, 1); } finally { if (av) Object.defineProperty(globalThis, 'navigator', av); else delete globalThis.navigator; }
});
