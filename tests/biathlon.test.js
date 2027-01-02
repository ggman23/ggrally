// Version 8.8 : le biathlon. Où l'on tire, ce que coûte une cible manquée, qui gagne, et des records à part.
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeById } from '../js/data/places.js';
import { racerById, raceStats } from '../js/data/race.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { Race } from '../js/sim.js';
import { pasDeTir, planTir, tirsBot, parTirs, CIBLES, PIOCHE, MINUTE, ANNEAU, REGLES, POSE, regleDe } from '../js/biathlon.js';
import { nomSerie } from '../js/uiconfort.js';
import { rng } from '../js/util.js';
import * as M from '../js/modes.js';
import * as K from '../js/coupe.js';

const piste = (id, reverse = false) => { const p = placeById(id); return (p.big ? buildBig : buildTrack)(p, { reverse }); };
const pilote = (T, car, x = {}) => { const c = racerById(car); return { isPlayer: true, name: 'A', did: 'me', car: c, stats: raceStats(c, {}, !!T.big), skill: 0.92, ...x }; };
const seul = (T, car, o = {}) => { const r = new Race(T, [pilote(T, car)], { laps: 2, mode: 'chrono', countdown: 0, seed: 4, ...o }); r.player.auto = true; return r; };
const finir = (r, f, fin = () => r.player.finished) => { const E = []; while (!fin() && r.time < 1500) { f?.(r); r.step(1 / 120); E.push(...r.events); r.events.length = 0; } return E; };

test('les pas de tir : toujours les mêmes, espacés, loin de la ligne et plutôt en ligne droite', () => {
  for (const [id, laps, n] of [['port', 3, 2], ['monza', 2, 4], ['suzuka', 1, 2], ['neon', 1, 4], ['remparts', 5, 4]]) {
    const T = piste(id), S = pasDeTir(T, laps, n), D = T.len * laps; assert.deepEqual(S, pasDeTir(piste(id), laps, n)); assert.equal(S.length, n, id);
    S.forEach((g, k) => { assert.ok(g.s > 40 && g.s < D - 30, `${id} ${g.s}`); if (k) assert.ok(g.s - S[k - 1].s > 70, id); assert.equal(g.pose, k % 2 ? 'debout' : 'couche'); const d = Math.abs(g.s - T.len * Math.round(g.s / T.len)); assert.ok(d > 30, `${id} : sur la ligne`); assert.ok(Math.abs(T.k[g.i]) < 0.03, `${id} : en plein virage`); });
  }
  assert.equal(pasDeTir(piste('cuve'), 1, 4).length, 1); // trop court pour plus d'un arrêt
});
test('un pilote artificiel tire comme les règles le veulent', () => {
  const R = rng(5); let bon = 0, faible = 0; for (let k = 0; k < 400; k++) {
    const q = planTir(0.9, k % 2 ? 'debout' : 'couche', 'pioche', R), m = q.L.filter((e) => !e.pioche); assert.equal(m.length, CIBLES); assert.ok(q.u <= PIOCHE && q.L.length === CIBLES + q.u); assert.equal(q.f, CIBLES - q.L.filter((e) => e.ok).length); assert.ok(!q.f || q.u === PIOCHE);
    const s = planTir(0.9, 'couche', 'minute', R); assert.ok(s.L.length === CIBLES && !s.u); bon += planTir(0.97, 'couche', 'minute', R).f; faible += planTir(0.74, 'couche', 'minute', R).f;
  } assert.ok(bon < faible * 0.6, `${bon} contre ${faible}`); const a = tirsBot(0.8, 4, 'minute', rng(3)); assert.ok(a.t > 40 + a.f * MINUTE && a.t < 90 + a.f * MINUTE); assert.ok(parTirs(4, 'minute') > parTirs(4, 'anneau') && parTirs(2, 'pioche') > 20);
});
test('au chrono, la voiture s\'arrête au bord, tire, repart, et chaque faute ajoute une minute', () => {
  const T = piste('port'), sans = seul(T, 'clea'); finir(sans); const r = seul(T, 'clea', { tir: { n: 2, regle: 'minute' } }); let arret = 0, dehors = 0, av = 0; const sauts = [];
  const E = finir(r, (q) => { const c = q.player; if (c.guide) { if (c.vf === 0) arret += 1 / 120; if (Math.abs(T.offsetAt(c.i, c.x, c.y)) > T.hw[c.i]) dehors++; } if (q.time - av > 30) sauts.push(q.time - av); av = q.time; }).filter((e) => e.type === 'tir');
  const p = r.player; assert.equal(E.filter((e) => e.k === 'arrive').length, 2); assert.equal(E.filter((e) => e.k === 'coup').length, 10); assert.equal(E.filter((e) => e.k === 'part').length, 2); assert.equal(p.tir.L.length, 2); assert.equal(dehors, 0); assert.ok(arret > 12 && arret < 50, `${arret}`);
  assert.equal(p.tir.f, E.filter((e) => e.k === 'coup' && !e.ok).length); assert.equal(Math.round(sauts.reduce((a, b) => a + b, 0) / MINUTE), p.tir.f); const ecart = r.time - sans.time - p.tir.f * MINUTE; assert.ok(ecart > 18 && ecart < 55, `${ecart}`);
  assert.equal(p.laps.length, 1); assert.equal(p.laps[0], p.finishTime); assert.ok(!p.guide && p.prog >= 2 * T.len); // un seul temps, du départ à l'arrivée
});
test('l\'anneau et la pioche prennent du vrai temps, sans rien ajouter au chrono', () => {
  for (const regle of ['anneau', 'pioche']) { const r = seul(piste('port'), 'clea', { tir: { n: 2, regle } }); let av = 0, max = 0; const t0 = [], E = finir(r, (q) => { max = Math.max(max, q.time - av); av = q.time; for (const e of q.events) t0.push(e); }).filter((e) => e.type === 'tir'); assert.ok(max < 0.02); const f = r.player.tir.f; assert.equal(E.filter((e) => e.k === 'tour').length, f); assert.equal(E.filter((e) => e.k === 'coup').length, 10 + r.player.tir.u); }
});
// un joueur qui tire quand la mire est sur la cible, ou exprès à côté
const main = (r, vise, tirs) => { const q = r.player.tir.q; if (r.player.guide && q.ph === 'place') r.player.auto = false; else if (!r.player.guide) r.player.auto = true; if (!r.player.guide || q.ph !== 'tir' || q.pret > 0 || !q.F) return; const d = Math.hypot(q.x, q.y), P = POSE[q.pose]; if (vise(d, P.r)) { r.tirs.main.feu = true; tirs.push(1); } };
test('le joueur : on touche quand la mire est dessus, on rate à côté, et la pioche rattrape', () => {
  let L = [], r = seul(piste('port'), 'clea', { tir: { n: 2, regle: 'minute' } }); finir(r, (q) => main(q, (d, R) => d < R * 0.7, L)); assert.equal(r.player.tir.f, 0); assert.equal(L.length, 10);
  L = []; r = seul(piste('port'), 'clea', { tir: { n: 2, regle: 'minute' } }); const t0 = r.time; finir(r, (q) => main(q, (d, R) => d > R + 0.4, L)); assert.equal(r.player.tir.f, 10); assert.ok(r.time - t0 > 600);
  // deux ratées, puis tout dedans : deux balles de pioche, pas de faute
  L = []; r = seul(piste('port'), 'clea', { tir: { n: 2, regle: 'pioche' } }); finir(r, (q) => main(q, (d, R) => (L.length < 2 ? d > R + 0.4 : d < R * 0.7), L)); assert.equal(r.player.tir.f, 0); assert.equal(r.player.tir.u, 2); assert.equal(L.length, 12);
});
test('retenir son souffle calme la visée, trop longtemps la dérègle, et le cœur compte', () => {
  const mesure = (tient, fc) => { const r = seul(piste('port'), 'clea', { tir: { n: 2, regle: 'minute' } }); let s = 0, n = 0, t = 0; while (t < 6 && r.time < 200) { const q = r.player.tir.q; if (r.player.guide && q.ph === 'place') { r.player.auto = false; r.player.tir.fc = fc; } if (r.player.guide && q.ph === 'tir' && !(q.pret > 0)) { t += 1 / 120; r.tirs.main.tient = tient(t); if (t > 0.9) { s += Math.hypot(q.x - q.bx, q.y - q.by); n++; } } r.step(1 / 120); r.events.length = 0; if (t > 2.4 && tient(1)) break; } return s / n; };
  const libre = mesure(() => false, 110), souffle = mesure(() => true, 110), fort = mesure(() => false, 172); assert.ok(souffle < libre * 0.6, `${souffle} ${libre}`); assert.ok(fort > libre * 1.25, `${fort} ${libre}`);
});
test('en course : tout le monde s\'arrête, court toute la distance, et le temps avec les fautes décide', () => {
  const T = piste('port'), c = racerById('clea'), G = Array.from({ length: 8 }, (_, i) => pilote(T, 'clea', { isPlayer: i === 4, name: 'P' + i, did: 'p' + i, slot: i, skill: 0.78 + i * 0.02, aggr: 0.4, car: c })), r = new Race(T, G, { laps: 2, mode: 'course', countdown: 0, seed: 7, tir: { n: 2, regle: 'minute' } }); r.player.auto = true; finir(r, null, () => r.over);
  for (const q of r.racers) { assert.ok(q.finished && q.lap === 2 && q.tir.L.length === 2, q.name); assert.ok(Math.abs(q.pena - q.tir.f * MINUTE) < 1e-9); } const t = r.order.map((q) => q.finishTime); assert.deepEqual(t, t.slice().sort((a, b) => a - b)); assert.ok(r.racers.some((q) => q.tir.f) && r.tirs.ecart(r.order[0], r.order[1]) >= 0);
  // une course écourtée : chacun reçoit un temps, et personne n'abandonne
  const s = new Race(T, G, { laps: 2, mode: 'course', countdown: 0, seed: 7, tir: { n: 2, regle: 'anneau' } }); s.player.auto = true; finir(s, null, () => s.time > 30); s.tirs.finir(); for (const q of s.racers) assert.ok(q.finished && q.finishTime > 60 && q.finishTime < 400 && q.tir.L.length === 2, `${q.name} ${q.finishTime}`);
});
test('sur une route ouverte aussi, en montant comme en descendant', () => { for (const rev of [false, true]) { const r = seul(piste('c-vignes', rev), 'clea', { laps: 1, tir: { n: 2, regle: 'anneau' } }); finir(r); assert.ok(r.player.finished && r.player.tir.L.length === 2); for (const g of r.tirs.S) assert.ok(g.s > r.ligne.dep && g.s < r.ligne.but); } });
test('sans l\'option, rien ne change', () => { const r = seul(piste('port'), 'clea', { laps: 1 }); finir(r); assert.ok(!r.tirs && !r.player.tir && !r.marks.length); });
test('des records à part, selon les tirs, la règle et la distance', () => {
  const o = (x) => M.optK({ tuned: false, boost: true, laps: 3, ...x }); const V = [o({}), o({ tir: 2, regle: 'minute' }), o({ tir: 4, regle: 'minute' }), o({ tir: 2, regle: 'pioche' }), o({ tir: 2, regle: 'anneau' }), o({ tir: 2, regle: 'minute', laps: 1 }), o({ portes: true })]; assert.equal(new Set(V).size, V.length); assert.equal(o({ tir: 2, portes: true }), o({ tir: 2 })); assert.equal(regleDe('n\'importe quoi'), 'minute');
  for (const [k, q] of Object.entries(REGLES)) assert.ok(nomSerie(`c|port|clea|3${M.suffK({ boost: true, laps: 3, tir: 4, regle: k })}`).includes(`biathlon, 4 tirs, ${q.court}`)); assert.ok(M.direOpts({ track: 'port', tir: 2, regle: 'pioche', portes: true }).join().includes('biathlon, 2 tirs, avec la pioche')); assert.ok(!M.direOpts({ track: 'port', tir: 2, portes: true }).join().includes('portes'));
  const T = piste('port'), p = M.parDe(T, { track: 'port', car: 'clea', laps: 3 }); assert.ok(M.parBiat(p, { track: 'port', laps: 3, regle: 'minute' }, 2) > 3 * p + 80);
});
test('à plusieurs, chacun son tour : la partie garde le biathlon, et les pilotes artificiels tirent aussi', () => {
  const c = M.newChrono({ car: 'clea', laps: 3, places: ['port', 'neon'], players: ['A', 'B'], robots: 14, tir: 4, regle: 'pioche', portes: true, seed: 9 }); assert.equal(c.tir, 4); assert.equal(c.regle, 'pioche'); assert.ok(!c.portes); const o = M.chronoOffer(c); assert.equal(o.tir, 4); assert.equal(o.regle, 'pioche'); assert.ok(!o.portes);
  c.pars = [30]; c.nbt = [4]; K.putRun(c, { time: 200, best: 200, fau: 3 }); K.robots(c, M.mesureC()); const L = K.roundTable(c), b = L.filter((e) => e.bot); assert.equal(L.find((e) => e.time === 200).fau, 3); assert.ok(b.every((e) => e.time > 90 + 30) && b.some((e) => e.fau >= 0)); assert.ok(K.saine(JSON.parse(JSON.stringify(c))));
  const s = M.newChrono({ car: 'clea', laps: 3, places: ['port'], players: ['A'], seed: 9 }); assert.ok(!('tir' in s) && !('tir' in M.chronoOffer(s)));
});
