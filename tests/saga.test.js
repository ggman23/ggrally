// Les modes à histoire (époques, moments, rallye, embranchements), le carnet de bord et les trophées.
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeById, placesOf } from '../js/data/places.js';
import { racerById, raceStats, field } from '../js/data/race.js';
import { DRIVERS } from '../js/data/drivers.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { Race } from '../js/sim.js';
import { rng } from '../js/util.js';
import { EPOQUES, ANS, cleanEpo, joindreEpo } from '../js/data/epoques.js';
import { MOMENTS, momentById } from '../js/data/moments.js';
import * as Q from '../js/moments.js';
import * as R from '../js/rallye.js';
import { comparer, obstacles, Compte } from '../js/fourches.js';
import { Temoin } from '../js/temoin.js';
import * as C from '../js/carnet.js';
import * as T from '../js/trophees.js';
import { SUCCES, PALIERS_T, PRIMES } from '../js/data/trophees.js';
import { cleanSaga } from '../js/uisaga.js';

const H = 1 / 120, P0 = {}, piste = (id, o = {}) => { const d = placeById(id); return (P0[id + (o.reverse ? '-' : '')] ||= (d.big ? buildBig : buildTrack)(d, o)); }, moi = { isPlayer: true, did: 'me', name: 'Moi', color: '#f00', color2: '#fff', pattern: 'uni', num: 9, skill: 0.92, aggr: 0.4 };
const plateau = (T0, car, n) => { const c = racerById(car), st = raceStats(c, {}, !!T0.big); return [{ ...moi, car: c, up: {}, stats: st, slot: 0 }, ...field(DRIVERS, n - 1, rng(5)).map((d, i) => ({ did: d.id, name: d.name, color: d.color, car: c, up: {}, stats: st, skill: 0.86 + 0.02 * i, slot: i + 1 }))]; };

test('un lieu daté : même tracé, autre époque, sans rien ajouter aux listes', () => {
  assert.deepEqual(ANS, [1912, 1936, 1986, 2026]); for (const a of ANS) { const p = placeById(`spa~${a}`); assert.ok(p && p.vieux === 'spa' && p.epoque === a); assert.ok(racerById(EPOQUES[a].car)); assert.ok(!placesOf('f1').includes(p)); } assert.equal(placeById('spa~1950'), undefined); assert.equal(placeById('port~1912'), undefined);
  const a = piste('dijon~1912'), b = piste('dijon'); assert.ok(Math.abs(a.len - b.len) < b.len * 0.02); assert.ok(a.hw[100] < b.hw[100]); assert.notEqual(a.rs[100], b.rs[100]);
  const e = cleanEpo({ spa: { t: { 1912: 200, 1999: 3, 2026: -1 }, p: 99, v: 2.4 }, x: null }); assert.deepEqual(e, { spa: { t: { 1912: 200 }, p: 40, v: 2 } }); assert.equal(joindreEpo(e, { spa: { t: { 1912: 180 }, p: 10, v: 0 } }).spa.t[1912], 180);
});
test('une course de 1912 va au bout', () => { const T0 = piste('dijon~1912'), r = new Race(T0, plateau(T0, 'gp12', 8), { mode: 'course', seed: 3, laps: 1, countdown: 0.5 }); r.player.auto = true; for (let i = 0; i < 120 * 260 && !r.player.finished; i++) { r.step(H); r.events.length = 0; } assert.ok(r.player.finished); assert.ok(r.racers.filter((c) => c.finished || c.prog > T0.len * 0.85).length >= 6); });
test('les moments : tout existe, et chacun reprend la course au bon endroit', () => {
  assert.ok(MOMENTS.length >= 18); assert.equal(new Set(MOMENTS.map((m) => m.id)).size, MOMENTS.length); for (const m of MOMENTS) { assert.ok(placeById(m.lieu) && racerById(m.car), m.id); assert.ok(m.titre && m.txt.length > 60 && Q.dire(m.but) && Q.dire(m.plus), m.id); assert.ok(!/undefined/.test(Q.dire(m.but) + Q.dire(m.plus))); }
  for (const id of ['garde', 'kart']) { const m = momentById(id), r = new Race(piste(m.lieu), Q.engagesM(m, moi, 3), { ...Q.optionsM(m, 3), laps: m.tours }); Q.poser(r, m); assert.equal(r.player.pos, m.av.length + 1, id); assert.equal(r.racers.length, m.av.length + m.ar.length + 1); assert.ok(r.player.vf > 5); for (let i = 0; i < 240; i++) r.step(H); assert.ok(Number.isFinite(r.player.x)); }
});
test('un moment se juge, se paie une fois, et se retient', () => {
  const m = momentById('kart'), r = new Race(piste(m.lieu), Q.engagesM(m, moi, 3), { ...Q.optionsM(m, 3), laps: m.tours }); Q.poser(r, m); const w = new Temoin(r); r.player.auto = true; for (let i = 0; i < 120 * 200 && !r.player.finished; i++) { r.step(H); w.lire(r.events); w.step(H); r.events.length = 0; } const v = Q.juger(m, r, w); assert.equal(v[0], r.player.pos <= 2); assert.ok(!v[1] || v[0]); assert.ok(w.km > 100 && w.t > 5);
  const p = { cash: 0 }; assert.equal(Q.noterM(p, 'kart', [true, false]).gain, 2500); assert.equal(Q.noterM(p, 'kart', [true, true]).gain, 2500); assert.equal(Q.noterM(p, 'kart', [true, true]).gain, 0); assert.equal(p.cash, 5000); assert.deepEqual(Q.cleanMoments({ kart: 3, zut: 1, garde: 9 }), { kart: 3 }); assert.equal(Q.joindreMoments({ kart: 1 }, { kart: 2 }).kart, 3);
});
test('le rallye : six spéciales, un devis juste, un classement qui additionne', () => {
  for (const r of R.RALLYES) { assert.equal(r.S.length, 6, r.id); for (const [id] of r.S) assert.equal(placeById(id).cat, 'rallye', id); }
  const o = R.nouveau('bois', 'wrc', 1, 5); assert.equal(o.E.length, 9); assert.equal(o.ciel.length, 6); assert.deepEqual(o, R.nouveau('bois', 'wrc', 1, 5)); const s = R.speciale(o), T0 = piste(s.track, { reverse: s.reverse }), f = R.finSpeciale(o, T0, 150, { pg: 1, pd: 0, mo: 0.5, ai: 0 }); assert.equal(o.k, 1); assert.ok(f.place >= 1 && f.place <= 10); assert.equal(o.dg.pg, 1);
  const d = R.devis(o, ['pg', 'mo'], 'route'); assert.equal(d.m, R.minutes(o.dg, 'pg') + R.minutes(o.dg, 'mo') + R.GOMME); assert.equal(d.pen, Math.max(0, d.m - 9) * 10); assert.equal(R.devis(o, R.conseil(o, 'mixte'), 'mixte').trop, 0); R.reparer(o, ['pg', 'mo'], 'route'); assert.equal(o.dg.pg, 0); assert.equal(o.pen, d.pen);
  const G = R.general(o), me = G.find((e) => e.moi); assert.equal(me.t, 150 + d.pen); for (let i = 1; i < G.length; i++) assert.ok(G[i].t >= G[i - 1].t); const q = R.cleanRallye(JSON.parse(JSON.stringify(o)), racerById); assert.ok(q && q.k === 1); assert.equal(R.cleanRallye({ ...o, k: 3 }, racerById), null); assert.equal(R.cleanRallye({ id: 'zut' }, racerById), null);
  const ab = R.finSpeciale(o, piste('galles'), null, {}); assert.ok(ab.abandon && ab.mien > 60); const p = { cash: 0, rallye: o }, b = R.cloturer(p, o); assert.ok(b.prize > 0 && p.rallye === null && p.rallyes.bois.n === 1);
});
test('les bons pneus dépendent du sol et du ciel', () => { const b = (id, ciel) => R.essais(piste(id), 'wrc', ciel)[0].k; assert.equal(b('vignes', 'sec'), 'route'); assert.equal(b('suede', 'sec'), 'crampons'); const L = R.essais(piste('vignes'), 'wrc', 'sec'); assert.ok(L[0].t < L[1].t && L[1].t < L[2].t); });
test('les embranchements : une petite route plus courte, prise par certains, comptée pour tous', () => {
  const L = placesOf('fourche'); assert.equal(L.length, 4); for (const p of L) for (const rev of [false, true]) { const T0 = piste(p.id, { reverse: rev }); assert.ok(T0.fourches.length >= 2); for (const F of T0.fourches) { assert.ok(F.len < F.long, F.nom); assert.ok(F.nom && F.dit); const q = comparer(T0, F, raceStats(racerById('puce'), {}, false)); assert.ok(q.court > 2 && q.long > 2 && Math.abs(q.court - q.long) < 6, F.nom); } assert.ok(obstacles(T0).length >= 1); }
  const T0 = piste('f-vallees'), r = new Race(T0, plateau(T0, 'mistral', 8), { mode: 'course', seed: 9, laps: 3, countdown: 0.5 }), k = new Compte(r); r.player.auto = true; for (let i = 0; i < 120 * 200 && !r.player.finished; i++) { r.step(H); k.step(H); r.events.length = 0; } assert.ok(r.player.finished, `${r.player.prog}`); const B = k.bilan(), n = (q) => B.reduce((s, f) => s + f.eux[q].n + f.moi[q].n, 0); assert.ok(n(0) >= 3 && n(1) >= 3, `petites ${n(0)}, grandes ${n(1)}`);
});
test('le carnet : on progresse en roulant, un talent sur deux, pour de bon', () => {
  const c = { name: 'Josette' }, w = { km: 5000, propre: true, t: 90 }, g = C.gagner(c, { mode: 'gp', lieu: 'spa', pos: 1, gagne: true, fini: true, medaille: -1 }, w, 210); assert.ok(g.gain > 100 && c.vie.v === 1 && c.vie.li[0] === 'spa' && c.vie.vm === 210); assert.equal(C.gagner(c, { mode: 'gp', lieu: 'spa', fini: false }, { km: 50 }), null); assert.equal(C.choisir(c, 4, 0), false); c.vie.x = C.PALIERS[9]; assert.equal(C.niveauDe(c), 10); assert.deepEqual(C.aChoisir(c), [0, 1, 2, 3, 4]);
  assert.ok(C.choisir(c, 0, 0)); assert.equal(C.choisir(c, 0, 1), false, 'un choix ne se reprend pas'); assert.equal(C.effets(c).a, 1.03); for (const t of C.TALENTS) { assert.equal(t.c.length, 2); for (const q of t.c) assert.ok(q.nom && q.t); } let tout = 1; for (let i = 1; i < 5; i++) C.choisir(c, i, 0); const e = C.effets(c); for (const k of ['v', 'a', 'g', 'b']) tout *= e[k]; assert.ok(tout < 1.2, 'les talents restent un petit plus');
  const v = C.cleanVie(JSON.parse(JSON.stringify(c.vie))); assert.deepEqual(v.tal, c.vie.tal); assert.ok(!C.cleanVie('zut') || C.cleanVie('zut').x === 0);
});
test('les trophées : tout est lisible, atteignable, et payé une seule fois', () => {
  assert.ok(SUCCES.length > 100); assert.equal(new Set(SUCCES.map((s) => s.id)).size, SUCCES.length); assert.equal(new Set(SUCCES.map((s) => s.nom)).size, SUCCES.length); const p = { cash: 0, cars: [], best: {} }; for (const s of SUCCES) { assert.ok(s.nom && s.d && s.but > 0 && PRIMES[s.r], s.id); assert.ok(T.valeur(s, T.contexte(p)) < s.but, `${s.id} est donné d'avance`); }
  T.compter(p, { mode: 'gp', lieu: 'spa', engin: 'mono', pos: 1, nb: 12, gagne: true, fini: true, course: true, ecart: 4, medaille: -1 }, { km: 12000, propres: 1, sauts: 0, air: 0, glisse: 3, tete: 60, propre: true, t: 100, chocs: 0, touches: 0, marche: 0, boost: 2, pire: 5 }, 300); const L = T.verifierT(p), n = L.filter((e) => e.k === 'succes').length; assert.ok(n >= 3 && p.cash > 0); const cash = p.cash; assert.equal(T.verifierT(p).length, 0); assert.equal(p.cash, cash); assert.equal(T.nbSucces(p), n);
  for (const q of PALIERS_T) { assert.ok(q.n <= SUCCES.length && q.nom); assert.ok(['st', 'jante', 'neon'].includes(q.k[0]), q.k[0]); } assert.equal(T.ouverteT(p, PALIERS_T[5].k[0], PALIERS_T[5].k[1]), false); assert.equal(T.ouverteT(p, 'st', 'etoile'), true);
});
test('trois défis par circuit, toujours les mêmes', () => {
  const L = T.circuitsD(); assert.ok(L.length > 80); for (const q of L) { const d = T.defisDe(q.id); assert.equal(new Set(d).size, 3, q.id); assert.deepEqual(d, T.defisDe(q.id)); } assert.deepEqual(T.defisDe('spa~1912'), T.defisDe('spa')); assert.deepEqual(T.defisDe('monde'), []);
  const p = { cash: 0 }; T.noterDefis(p, { mode: 'gp', lieu: 'spa', fini: true, course: true, pos: 1, gagne: true, inv: true, nb: 8, meteo: 'pluie', ecart: 5, classe: 'route', medaille: 0 }, { propre: true, propres: 2, boost: 0, pire: 8 }); assert.ok(T.etatD(p, 'spa') > 0 && p.cash >= 300); const a = p.cash; T.noterDefis(p, { mode: 'gp', lieu: 'spa', fini: false }, null); assert.equal(p.cash, a);
  const x = T.joindreTro({ c: { km: 5 }, ok: {}, d: { spa: 1 } }, { c: { km: 9 }, ok: {}, d: { spa: 2 } }); assert.equal(x.d.spa, 3); assert.equal(x.c.km, 9); assert.deepEqual(T.cleanTro({ d: { lune: 3, spa: 12 }, ok: { zut: 4 } }).d, {});
});
test('réglages retenus : ce qui est faux revient au départ', () => {
  assert.equal(cleanSaga('epoques', { place: 'port', format: 1950 }).place, 'spa'); assert.equal(cleanSaga('epoques', { format: 1936 }).format, 1936); assert.equal(cleanSaga('moments', { id: 'zut' }).id, 'garde'); assert.equal(cleanSaga('rallye', { id: 'tour', car: 'zut' }).car, 'wrc'); assert.equal(cleanSaga('fourche', { place: 'spa', laps: 77 }).laps, 4); assert.equal(cleanSaga('fourche', null).place, 'f-vallees');
});
