// Règles, jeux, circuits dessinés, copilote, profil : tout ce que la version 3 ajoute.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race } from '../js/sim.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { PLACES, placeById, setCustom } from '../js/data/places.js';
import { ALL, racerById, raceStats } from '../js/data/race.js';
import { GOALS, RULES, defMix, cleanMix, goodMix, randomMix, dailyMix, buildMix, mixPrize, mixScore, nameMix, tell, ruleOk } from '../js/mix.js';
import { buildGame } from '../js/jeux.js';
import { EXOS } from '../js/data/adresse.js';
import { Adresse, exoPar, exoMedals, pinScore } from '../js/games.js';
import { polish, faults, cleanTrack, largeur, TAILLES } from '../js/trace.js';
import { notesOf, dire, Copilote } from '../js/copilote.js';
import { lapTime } from '../js/ai.js';
import * as M from '../js/modes.js';
import { mergePro } from '../js/save.js';
import * as C from '../js/career.js';

const H = 1 / 120, me = { name: 'Moi', color: '#ff0000', color2: '#ffffff', pattern: 'uni', num: 7 }, cache = {};
const piste = (id, rev = false) => (cache[id + rev] ||= (placeById(id).big ? buildBig : buildTrack)(placeById(id), { reverse: rev }));
const lancer = (o, seed = 3) => { const m = cleanMix({ ...defMix(), ...o }), T = piste(m.place, m.rev), B = buildMix(m, !!placeById(m.place).big, me, seed), r = new Race(T, B.E, B.opts); r.player.auto = true; return [r, m, B]; };
const rouler = (r, s, stop = () => false) => { const ev = {}; for (let i = 0; i < s * 120 && !stop(); i++) { r.step(H); for (const e of r.events) (ev[e.type] ||= []).push(e); r.events.length = 0; } return ev; };
const seul = (id, car) => { const c = racerById(car), T = piste(id), r = new Race(T, [{ isPlayer: true, did: 'me', ...me, car: c, up: {}, stats: raceStats(c, {}, !!T.big), skill: 0.95, aggr: 0.5, slot: 0 }], { mode: 'chrono', laps: 1, seed: 1, countdown: 0 }); r.player.auto = true; rouler(r, 700, () => r.player.finished); return r.player.finished ? r.player.lastLap : Infinity; };

test('tous les engins bouclent un tour, sur route comme sur neige', () => {
  for (const c of ALL) { assert.ok(seul('port', c.id) < 90, `${c.id} au port`); assert.ok(seul('lac', c.id) < 260, `${c.id} sur la glace`); }
});
test('la hiérarchie change avec le sol', () => {
  assert.ok(seul('monza', 'mono') < seul('monza', 'wrc')); assert.ok(seul('dunes', 'raid4') < seul('dunes', 'mono')); assert.ok(seul('lac', 'wrc') < seul('lac', 'gtita')); assert.ok(seul('monza', 'mono') < seul('monza', 'leviathan'));
});
test('le calcul d\'un tour de qualification colle à la conduite', () => {
  for (const [p, c] of [['monza', 'mono'], ['suede', 'wrc'], ['monaco', 'gtita']]) { const s = seul(p, c), t = lapTime(piste(p), raceStats(racerById(c), {}, true), 0.95); assert.ok(Math.abs(s - t) / s < 0.07, `${p} ${c} ${s} ${t}`); }
});

test('chaque but se joue et se termine', () => {
  const lieu = { tenir: 'vieuxport', semer: 'docks', butin: 'vieuxport', police: 'port', derby: 'cuve' };
  for (const goal of Object.keys(GOALS)) { const [r, m] = lancer({ goal, place: lieu[goal] || 'port', car: goal === 'police' ? 'patrouille' : 'mistral', n: 5, laps: 1, dur: 60, police: GOALS[goal].cop ? 3 : 0, tic: 15 }); const ev = rouler(r, goal === 'temps' ? 460 : 260, () => r.rules.done); if (r.rules.ask) r.rules.end(true, 'x'); assert.ok(goal === 'butin' || goal === 'semer' || goal === 'survie' || goal === 'jetons' || r.rules.done, `${goal} sans fin`); assert.ok(Number.isFinite(mixPrize(m, r)) && Number.isFinite(mixScore(m, r).v), goal); assert.ok(r.rules.hud().every((c) => typeof c.t === 'string'), goal); assert.ok(ev, goal); }
});
test('l\'élimination sort les derniers un par un', () => { const [r] = lancer({ goal: 'elim', place: 'port', n: 5, tic: 15 }); const ev = rouler(r, 140, () => r.rules.done); assert.ok((ev.elimine || []).length >= 2); });
test('tenir : au bout du temps, on encaisse ou on double', () => {
  const [r, m] = lancer({ goal: 'tenir', place: 'vieuxport', dur: 60, police: 1 }); r.playerDmg = 0; r.player.hp = r.player.hpMax = 1e6; for (let i = 0; i < 120 * 70 && !r.rules.ask; i++) { r.step(H); r.events.length = 0; r.rules.police.arrest = 0; } assert.ok(r.rules.ask); const a = mixPrize(m, { ...r, player: r.player, time: r.time, rules: { ...r.rules, done: { win: true }, bank: r.rules.bank } }); r.rules.more(); assert.ok(!r.rules.ask && r.rules.o.dur === 120); assert.ok(a > 0); r.rules.end(true, 'Encaissé'); assert.ok(r.rules.done.win);
});
test('formules au hasard : valides, nommées, stables', () => {
  for (let s = 0; s < 400; s++) { const m = randomMix(s * 104729); assert.ok(goodMix(m), JSON.stringify(m)); assert.deepEqual(cleanMix(m), m); assert.ok(nameMix(m).length <= 40); assert.ok(tell(m).every((t) => t && !/undefined/.test(t))); for (const k in RULES) if (m[k] && k !== 'bonus') assert.ok(ruleOk(m.goal, k), `${m.goal} ${k}`); }
  assert.deepEqual(dailyMix('2026-12-26'), dailyMix('2026-12-26')); assert.notDeepEqual(dailyMix('2026-12-26'), dailyMix('2026-12-27'));
});
test('formules au hasard : elles roulent sans casse', () => { for (let s = 1; s < 26; s++) { const [r, m] = lancer(randomMix(s * 7919), s); rouler(r, 25, () => r.rules.done); for (const c of r.cars) assert.ok(Number.isFinite(c.x + c.y + c.hp), JSON.stringify(m)); } });

test('football : on marque et le match finit', () => { const B = buildGame({ jeu: 'foot', car: 'mistral', n: 2, duree: 120, buts: 3, lvl: 1 }, me, 5), r = new Race(piste('stade'), B.E, B.opts); r.player.auto = true; const ev = rouler(r, 400, () => r.rules.done); assert.ok(r.rules.done); assert.ok(ev.but?.length >= 1); });
test('quilles : marque du bowling et partie complète', () => {
  assert.equal(pinScore([10, 10, 10, 10, 10, 10, 10], 5).total, 150); assert.equal(pinScore([5, 5, 5, 0], 2).total, 20);
  const B = buildGame({ jeu: 'quilles', car: 'taureau', names: ['A', 'B'], carreaux: 3 }, me, 5), r = new Race(piste('bowling'), B.E, B.opts); r.player.auto = true; r.player.brain = (q, c) => { const b = q.rules.game.ball; c.ctl.steer = Math.max(-1, Math.min(1, ((b.y - c.y) * 0.12 - Math.sin(c.a)) * 4)); c.ctl.gas = c.x < -15 ? 1 : 0; c.ctl.brake = c.ctl.gas ? 0 : 1; }; rouler(r, 300, () => r.rules.done); assert.ok(r.rules.done); assert.equal(r.rules.game.table().length, 2);
});
test('quilles : une boule de travers part dans la rigole', () => { const B = buildGame({ jeu: 'quilles', car: 'taureau', names: ['A'], carreaux: 3 }, me, 5), r = new Race(piste('bowling'), B.E, B.opts); r.player.auto = true; r.player.brain = () => {}; rouler(r, 3); const b = r.rules.game.ball; b.vx = 26; b.vy = 11; const ev = rouler(r, 12); assert.ok(ev.rigole?.length); assert.equal(r.rules.game.rolls[0][0], 0); });
test('adresse : les dix parcours passent avec une voiture, un bus et une moto', () => { for (const car of ['mistral', 'bus', 'moto']) for (const e of EXOS) { const B = buildGame({ jeu: 'adresse', car, exo: e.id }, me, 1), r = new Race(piste('tarmac'), B.E, B.opts); r.player.auto = true; r.player.brain = Adresse.auto(r.rules); rouler(r, 90, () => r.rules.done); assert.ok(r.rules.done?.win, `${car} ${e.id}`); const [o, a, z] = exoMedals(exoPar(e, r.player.st, r.player.car)); assert.ok(o < a && a < z && o > 3); } });

test('un circuit dessiné devient une piste où l\'on boucle un tour', () => {
  const ov = Array.from({ length: 60 }, (_, i) => { const a = (i / 60) * Math.PI * 2; return [300 + 220 * Math.cos(a) + 30 * Math.sin(3 * a), 200 + 120 * Math.sin(a)]; });
  for (const taille of Object.keys(TAILLES)) { const P = polish(ov, taille); assert.deepEqual(faults(P, taille, largeur(taille, 'normal')), []); const p = M.newPro(), t = M.keepTrack(p, { name: 'Essai', taille, route: 'normal', decor: 'neige', sauts: 0, seed: 5, raw: P }); assert.ok(t && t.id.startsWith('p')); setCustom(p.tracks); assert.ok(placeById(t.id)); assert.ok(seul(t.id, 'wrc') < 400, taille); assert.ok(cleanTrack(JSON.parse(JSON.stringify(t)))); M.forget(p, 'tracks', t.id); setCustom(p.tracks); assert.ok(!placeById(t.id)); }
  assert.equal(cleanTrack({ id: 'p-1', raw: [[0, 0]] }), null); const plat = [...Array.from({ length: 40 }, (_, i) => [i * 8, 0]), ...Array.from({ length: 40 }, (_, i) => [320 - i * 8, 4])]; assert.ok(faults(polish(plat, 'court'), 'court', 6).length); assert.ok(faults(polish([[0, 0], [9, 9]]), 'court', 6).length);
});
test('copilote : des notes sur chaque circuit, annoncées dans l\'ordre', () => {
  for (const p of PLACES) { if (['arene', 'quartier', 'jeu', 'perso', 'piege'].includes(p.cat)) continue; const N = notesOf(piste(p.id)); assert.ok(N.length >= 2 || ['indianapolis', 'anneau'].includes(p.id), p.id); for (const n of N) { assert.ok(n.saut || n.mot || (n.sev >= 1 && n.sev <= 5 && Math.abs(n.d) === 1), p.id); assert.ok(!/undefined/.test(dire(n))); } delete cache[p.id + false]; }
  const c = racerById('wrc'), T = piste('finlande'), r = new Race(T, [{ isPlayer: true, did: 'me', ...me, car: c, up: {}, stats: raceStats(c, {}, true), skill: 0.95, slot: 0 }], { mode: 'chrono', laps: 1, countdown: 0 }), k = new Copilote(r); r.player.auto = true; let n = 0; for (let i = 0; i < 120 * 60; i++) { r.step(H); r.events.length = 0; if (i % 20 === 0 && k.read()?.say) n++; } assert.ok(n > 6 && n < 60, `${n} annonces en une minute`);
});

test('profil : formules, records, circuits, fusion entre appareils', () => {
  const p = M.newPro(), m = randomMix(4242), a = M.keepMix(p, m, 'La bonne'); assert.equal(p.mixes.length, 1); assert.equal(M.keepMix(p, m, 'Encore').id, a.id); assert.equal(p.mixes.length, 1); assert.deepEqual(M.findMix(p, m).mix, m);
  const autre = M.sanitizePro(JSON.parse(JSON.stringify(p))); M.keepMix(autre, randomMix(99), 'Ailleurs'); let f = mergePro(p, autre); assert.equal(f.mixes.length, 2); M.forget(p, 'mixes', a.id); p.t = Date.now() + 5; f = mergePro(p, autre); assert.ok(!f.mixes.some((q) => q.id === a.id), 'une formule supprimée ne revient pas');
  assert.ok(M.putBest(null, { v: 3, t: 'passages' }, true)); assert.equal(M.putBest({ v: 5, t: 'passages', ok: true }, { v: 3, t: 'passages' }, true), null);
  const vieux = M.sanitizePro({ v: 1, rec: { 'monza|n|mistral|o': { lap: { t: 90 }, race: {} }, 'monza|n|mono|o': { lap: { t: 80 }, race: {} }, 'dunes|n|mono|o': { lap: { t: 110 }, race: {} }, 'port|n|mistral|o': { lap: { t: 25 }, race: {} } } }); assert.deepEqual(Object.keys(vieux.rec).sort(), ['monza|n|mono|o', 'port|n|mistral|o']);
});
test('carrière : l\'arme choisie se charge, s\'use et se garde', () => {
  const c = C.newCareer({ name: 'x' }); c.cash = 99999; assert.ok(C.buyItem(c, 'missile')); assert.equal(c.items.arme, 'missile'); assert.equal(C.charges(c), 3); const s = C.mySetup(c); assert.equal(s.arme, 'missile'); assert.equal(s.mines, 3); assert.ok(C.chooseArm(c, 'mine')); assert.equal(C.mySetup(c).mines, 0); const o = C.sanitize(JSON.parse(JSON.stringify(c))); assert.equal(o.items.armes.missile, 3); assert.equal(C.sanitize({ ...o, items: { arme: 'laser', armes: 4, mines: 99 } }).items.arme, 'mine');
});
