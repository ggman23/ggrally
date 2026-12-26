// Missions, permis et contrats : données, barèmes, récompenses et sauvegarde.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race } from '../js/sim.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { placeById } from '../js/data/places.js';
import { ALL, racerById } from '../js/data/race.js';
import { PERMIS, LECONS, buildLecon, noter, etatLecon, niveau, obtenu, accessible, recompenses, medailles, medailleDe } from '../js/ecole.js';
import * as S from '../js/missions.js';
import { buildGame } from '../js/jeux.js';
import { buildMix, cleanMix, defMix } from '../js/mix.js';
import { newPro, sanitizePro } from '../js/modes.js';
import { mergePro } from '../js/save.js';
import { brancher, neuve, indice, nomPiece, etat } from '../js/atelier.js';
import { auto } from './pilote.js';

const me = { name: 'Moi', color: '#d9280f', color2: '#f3efe6', pattern: 'bandes', num: 9 }, T = {}, piste = (id) => (T[id] ||= (placeById(id).big ? buildBig : buildTrack)(placeById(id), {}));
const look = { c1: '#d9280f', c2: '#f3efe6', pat: 'bandes', num: 9 }, mixDe = (m, car) => cleanMix({ ...defMix(), ...m, car });
const monter = (m, car = m.cars[0], seed = 7) => { let B, id; if (m.mix) { const x = mixDe(m.mix, car); id = x.place; B = buildMix(x, !!placeById(id).big, me, seed); if (['temps', 'survie'].includes(x.goal)) B.opts.rules.plafond = m.e[2]; } else { B = buildGame({ ...m.jeu, jeu: m.jeu?.jeu || 'lecon', car, names: ['Moi'], mission: m.id }, me, seed); id = B.track; } return new Race(piste(id), B.E, B.opts); };
const rouler = (r, max = 200) => { for (let i = 0; i < 120 * max && !r.rules.done; i++) { r.step(1 / 120); r.events.length = 0; } r.rank(); return r; };

test('les permis : 34 leçons complètes, un barème qui a un sens', () => {
  assert.equal(PERMIS.length, 7); assert.equal(LECONS.length, 34); assert.equal(new Set(LECONS.map((l) => l.id)).size, 34);
  for (const q of PERMIS) { assert.ok(racerById(q.car), q.id); assert.notEqual(nomPiece(...q.piece), 'Rien', q.id); assert.ok(q.prof && q.mot && q.court); }
  for (const l of LECONS) { assert.ok(l.nom && l.dit && l.but && racerById(l.car) && placeById(l.place || l.mix.place), l.id); const [a, b, c] = medailles(l); assert.ok(a > l.ref && b > a && c > b, l.id); if (l.mix) assert.equal(mixDe(l.mix, l.car).place, l.mix.place, l.id); }
});
for (const q of PERMIS) test(`le moniteur tient ses temps : ${q.nom}`, () => {
  for (const l of q.lecons) { if (l.mix) continue; let r, g, best = 1e9; for (const seed of [1, 2, 3, 4, 5]) { const B = buildLecon(l, me, seed), x = rouler(auto(new Race(piste(B.track), B.E, B.opts)), l.ref * 2.5 + 15); if (!r || (x.rules.done?.win && x.rules.game.total < best)) { r = x; g = x.rules.game; if (x.rules.done?.win) best = g.total; } if (medailleDe(l, best) === 0) break; } const sec = l.exo ? g.pen * 2 : g.pen; assert.ok(r.rules.done?.win, `${l.id} : ${r.rules.done?.title}`); assert.ok(medailleDe(l, g.total) >= 0 && medailleDe(l, g.total) <= 1, `${l.id} : ${g.total.toFixed(1)} s pour ${l.ref}, ${sec} s de fautes`); const t = g.total; for (let i = 0; i < 240; i++) r.step(1 / 120); assert.equal(g.total, t, `${l.id} : le chrono s'arrête à l'arrivée`); }
});
test('passer un permis : temps gardé, récompenses données une seule fois', () => {
  const p = newPro(), q = PERMIS[0]; assert.equal(niveau(p, q.id), -1); assert.equal(accessible(p, 'super'), false); for (const l of q.lecons) noter(p, l.id, medailles(l)[2] - 0.1, 0); assert.ok(obtenu(p, q.id)); assert.equal(niveau(p, q.id), 2);
  const c0 = p.cash; assert.equal(recompenses(p, q.id, look).length, 1); assert.equal(p.cash, c0 + 6000); assert.equal(recompenses(p, q.id, look).length, 0);
  assert.equal(noter(p, 'v1', 99).rec, false); assert.equal(etatLecon(p, 'v1'), 2); for (const l of q.lecons) noter(p, l.id, medailles(l)[0] - 0.1, 0); const R = recompenses(p, q.id, look); assert.equal(R.length, 2); assert.equal(p.stock.length, 1); assert.equal(p.cars.length, 1); assert.equal(p.cars[0].m, q.car); assert.ok(etat(p.cars[0]) > 0.9);
  for (const k of PERMIS.slice(1, 6)) for (const l of k.lecons) noter(p, l.id, medailles(l)[2] - 0.1); assert.ok(accessible(p, 'super'));
});
test('la carte : 48 missions jouables, chacune avec trois étoiles lisibles', () => {
  assert.equal(S.MISSIONS.length, 48); assert.equal(new Set(S.MISSIONS.map((m) => m.id)).size, 48); for (const r of S.REGIONS) assert.equal(S.MISSIONS.filter((m) => m.r === r.id).length, r.id === 'ile' ? 1 : r.id === 'plaine' ? 7 : 8);
  for (const m of S.MISSIONS) {
    assert.equal(m.e.length, 3, m.id); for (const e of m.e) assert.ok(S.critere(e, m).length > 4, m.id); for (const c of m.cars) { assert.ok(ALL.some((k) => k.id === c), `${m.id} ${c}`); if (m.max) assert.ok(indice(racerById(c)) <= m.max + 25, `${m.id} : ${c} ${indice(racerById(c))} > ${m.max}`); }
    if (m.mix) assert.equal(mixDe(m.mix, m.cars[0]).place, m.mix.place, m.id); const r = auto(monter(m)); for (let i = 0; i < 360; i++) r.step(1 / 120); assert.ok(!r.rules.done || r.rules.done.win, m.id); assert.ok(r.cars.every((c) => Number.isFinite(c.x + c.y)), m.id);
  }
});
test('étoiles, primes et régions', () => {
  const p = newPro(), m = S.missionById('presse'), faux = (n) => ({ r: { player: { hp: 1, hpMax: 1, pos: 1 }, time: 99, rules: { passed: n, heurts: 0, done: { t: 99 } } }, win: true }); let g = S.noterMission(p, m, faux(4)); assert.equal(g.neuf, 0); assert.equal(g.prime, 0);
  g = S.noterMission(p, m, faux(8)); assert.equal(g.neuf, 3); assert.ok(Math.abs(g.prime - m.prime * 0.7) <= 50); g = S.noterMission(p, m, faux(11)); assert.equal(g.neuf, 4); assert.equal(S.noterMission(p, m, faux(20)).prime, 0); assert.equal(S.etoiles(p, 'presse'), 7);
  assert.equal(S.ouverte(p, 'port'), true); assert.equal(S.ouverte(p, 'plaine'), false); const port = S.MISSIONS.filter((k) => k.r === 'port'); assert.equal(S.dispo(p, port.at(-1)), false); port.slice(0, 3).forEach((k) => (p.missions[k.id] = 7)); assert.ok(S.dispo(p, port.at(-1)) && S.ouverte(p, 'plaine') && S.ouverte(p, 'foret')); assert.equal(S.ouverte(p, 'ile'), false);
  const total = S.MISSIONS.length * 3; assert.ok(S.REGIONS.filter((r) => r.permis && r.permis !== 'super').every((r) => r.etoiles <= total / 2)); for (const l of PERMIS.find((k) => k.id === 'neige').lecons) noter(p, l.id, medailles(l)[2] - 0.1); assert.ok(S.ouverte(p, 'cimes'));
});
test('une mission se joue de bout en bout, au volant du pilote automatique', () => {
  for (const [id, min] of [['pizza', 2], ['descente', 3], ['pigeons', 1], ['caid', 1], ['aufeu', 3]]) { const m = S.missionById(id), r = rouler(auto(monter(m)), 180), d = r.rules.done, p = newPro(), g = S.noterMission(p, m, { r, win: !!d?.win, out: { done: !!d?.win, t: r.rules.game?.total }, l: m.lecon }); assert.ok(S.bits(S.etoiles(p, id)) >= min, `${id} : ${g.ok}`); assert.ok(g.prime > 0, id); }
});
test('ta voiture vient en mission si elle respecte la limite', () => {
  const p = newPro(); p.cars.push(neuve('clea', look), neuve('mono', look)); brancher(p, null); const L = S.engins(S.missionById('pizza')); assert.ok(L.includes(p.cars[0].id)); assert.ok(!L.includes(p.cars[1].id)); assert.deepEqual(S.engins(S.missionById('papy')), ['bolide36']); const r = monter(S.missionById('pizza'), p.cars[0].id); assert.equal(r.player.car.id, p.cars[0].id);
  const f = S.fait({ mode: 'mix', but: 'colis', lieu: 'vieilleville', car: p.cars[0].id }); assert.equal(f.perso, 1); assert.equal(f.car, 'clea'); assert.equal(f.cat, 'quartier'); brancher(newPro(), null);
});
test('les contrats : ouverts, avancés et payés par n\'importe quel mode', () => {
  for (const c of S.CONTRATS) { assert.ok(c.buts.length && c.prime && (c.don.car ? racerById(c.don.car) : nomPiece(...c.don.piece) !== 'Rien'), c.id); for (const [, k] of [c.cle, ...c.buts]) if (k?.lieu) for (const q of [k.lieu].flat()) assert.ok(placeById(q), `${c.id} ${q}`); }
  const p = newPro(), fait = (x) => S.avancer(p, S.fait(x), look); assert.deepEqual(fait({ mode: 'endu', lieu: 'lemans', car: 'hyper', pos: 1, gagne: true, fini: true }), []);
  let L = fait({ mode: 'gp', lieu: 'finlande', car: 'wrc', pos: 1, gagne: true, fini: true }); assert.deepEqual(L.map((e) => [e.k, e.c.id]), [['ouvert', 'sarthe']]); assert.equal(fait({ mode: 'endu', lieu: 'lemans', car: 'hyper', pos: 6, fini: true }).length, 0);
  const c0 = p.cash; L = fait({ mode: 'endu', lieu: 'lemans', car: 'hyper', pos: 5, fini: true }); assert.equal(L[0].k, 'fini'); assert.equal(p.cash, c0 + 12000); assert.equal(p.stock.length, 1); assert.equal(fait({ mode: 'endu', lieu: 'lemans', car: 'hyper', pos: 1, gagne: true, fini: true }).length, 0);
  L = fait({ mode: 'mix', but: 'duel', lieu: 'neon', car: 'orage', pos: 1, gagne: true, fini: true }); assert.equal(L[0].k, 'ouvert'); for (let i = 1; i <= 4; i++) { L = fait({ mode: 'mix', but: 'duel', lieu: 'neon', car: 'orage', pos: 1, gagne: true, fini: true, mission: true }); assert.equal(L[0].k, i < 4 ? 'avance' : 'fini'); }
  assert.equal(S.contrat(p, 'monde').ouvert, false); for (const q of PERMIS) for (const l of q.lecons) noter(p, l.id, medailles(l)[1] - 0.1); assert.deepEqual(S.verifier(p).map((e) => e.c.id), ['monde']); assert.equal(fait({ mode: 'mix', but: 'duel', lieu: 'monaco', car: 'mono', pos: 1, gagne: true, fini: true })[0].k, 'avance');
  assert.equal(fait({ mode: 'gp', lieu: 'monza', car: 'mono', pos: 1, gagne: true, fini: true, abandon: true }).length, 0);
});
test('sauvegarde : l\'ancienne se complète, deux appareils se rejoignent', () => {
  const vieux = newPro(); for (const k of ['ecole', 'missions', 'contrats', 'recus']) delete vieux[k]; const v = sanitizePro(JSON.parse(JSON.stringify(vieux))); assert.deepEqual([v.ecole, v.missions, v.contrats, v.recus], [{}, {}, {}, {}]);
  const a = newPro(), b = newPro(); a.t = 5; b.t = 9; a.ecole.v1 = { t: 12, pen: 0 }; b.ecole.v1 = { t: 14, pen: 2 }; a.missions.pizza = 1; b.missions.pizza = 6; b.missions.casino = 3; a.recus['ville/p'] = 1; a.contrats.duelliste = { o: 3, n: [3], f: 0 }; b.contrats.duelliste = { o: 2, n: [1], f: 0 };
  const m = mergePro(a, b); assert.equal(m.ecole.v1.t, 12); assert.equal(m.missions.pizza, 7); assert.equal(m.missions.casino, 3); assert.equal(m.recus['ville/p'], 1); assert.deepEqual(m.contrats.duelliste, { o: 2, n: [3], f: 0 });
  const s = sanitizePro({ ...m, missions: { pizza: 99, rien: 3 }, ecole: { v1: { t: -4 }, zz: { t: 5 }, c1: { t: 9.5 } }, contrats: { duelliste: { o: 1, n: ['x', 9] }, faux: { o: 1 } }, recus: { 'ville/p': 1, '../x': 1 } }); assert.deepEqual(s.missions, { pizza: 3 }); assert.deepEqual(Object.keys(s.ecole), ['c1']); assert.deepEqual(s.contrats, { duelliste: { o: 1, n: [0], f: 0 } }); assert.deepEqual(Object.keys(s.recus), ['ville/p']);
});
