// Le cumul : plusieurs circuits mis bout à bout, courus d'un trait.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCumul, monterCumul, mesureCumul } from '../js/cumul.js';
import { placeById, placesOf, idCumul, partiesC, soucisCumul, setCustom } from '../js/data/places.js';
import { racerById, raceStats } from '../js/data/race.js';
import { Race } from '../js/sim.js';
import { Recorder, Ghost } from '../js/ghost.js';
import { Copilote } from '../js/copilote.js';
import { makeProfile } from '../js/ai.js';
import { newChrono, chronoOffer, sanitizePro, newPro, parDe, putRun, recKey } from '../js/modes.js';
import { Enchainer } from '../js/enchainer.js';
import * as K from '../js/coupe.js';

const H = 1 / 120, ids = (c, a, b) => placesOf(c).map((p) => p.id).slice(a, b), durs = ids('dur');
const pistes = new Map(), piste = (L) => { const id = idCumul(L); if (!pistes.has(id)) pistes.set(id, buildCumul(id)); return pistes.get(id); };
function rouler(T, laps, car = 'mono', skill = 0.9) {
  const C = racerById(car), r = new Race(T, [{ isPlayer: true, did: 'me', name: 'Moi', color: '#f00', car: C, up: {}, stats: raceStats(C, {}, !!T.big), skill, aggr: 0.4, slot: 0 }], { mode: 'chrono', seed: 1, rubber: 0, countdown: 0.01, laps }), c = r.player, R = new Recorder(c), vus = [], N = {}; c.auto = true;
  let saut = 0; for (let k = 0; k < 120 * 3600 && !c.finished; k++) { const x = c.x, y = c.y; r.step(H); R.step(r.time, H); saut = Math.max(saut, Math.hypot(c.x - x, c.y - y) - Math.hypot(c.vx, c.vy) * H); for (const e of r.events) N[e.type] = (N[e.type] || 0) + 1; r.events.length = 0; const s = T.cumul.segs[T.cumul.segOf[c.i]].s; if (c.prog > 3 && vus.at(-1) !== s) vus.push(s); }
  for (let q = 0; q < 60; q++) { r.step(H); R.step(r.time, H); } return { r, c, R, vus, N, saut };
}

test('le nom d\'un cumul : ce qui est permis, ce qui ne l\'est pas', () => {
  const id = idCumul(durs), p = placeById(id); assert.deepEqual(partiesC(id), durs); assert.equal(p.cumul.length, durs.length); assert.match(p.name, /difficiles/); assert.equal(p.big, false); assert.equal(placeById(id), p);
  assert.equal(partiesC('monza'), null); assert.match(placeById(idCumul(['monza', 'spa'])).name, /Cumul de 2/); assert.equal(placeById(idCumul(['monza', 'spa'])).big, true);
  for (const L of [['monza'], ['monza', 'port'], ['monza', 'monza'], ['monza', 'pasuncircuit'], []]) { assert.ok(soucisCumul(L), L.join()); assert.equal(placeById(idCumul(L)), undefined, L.join()); }
  assert.ok(soucisCumul(ids('ferraille', 0, 13))); for (const c of ['arene', 'cote', 'quartier']) for (const q of placesOf(c)) assert.ok(soucisCumul(['port', q.id]), q.id); assert.equal(placeById('cumul:' + idCumul(['port', 'miroir'])), undefined);
});

test('la piste géante est d\'un seul tenant : ni trou, ni cassure, ni marche dans les murs', () => {
  for (const L of [durs, ids('ferraille', 4, 9), ids('mini', 0, 3), ['monaco', 'imola', 'nordschleife'], ids('rallye', 0, 5)]) {
    const T = piste(L), C = T.cumul, som = C.subs.reduce((s, t) => s + t.len, 0); assert.ok(Math.abs(T.len - som) < 1, `${T.len} ${som}`); assert.ok(T.n < 65536);
    for (let i = 0; i < T.n; i++) { const j = (i + 1) % T.n, d = Math.hypot(T.px[j] - T.px[i], T.py[j] - T.py[i]), a = Math.abs(Math.atan2(T.tx[i] * T.ty[j] - T.ty[i] * T.tx[j], T.tx[i] * T.tx[j] + T.ty[i] * T.ty[j])); assert.ok(d < 2.6 && d > 1.2, `${L} ${i} : ${d}`); if (C.segOf[i] !== C.segOf[j]) { assert.ok(a < 0.14, `${L} ${i} : ${a}`); assert.ok(Math.abs(T.hw[i] - T.hw[j]) < 0.25, `largeur ${T.hw[i]} ${T.hw[j]}`); } }
    // au passage, une voiture collée au mur d'un circuit n'entre pas dans celui du suivant
    for (let i = 0; i < T.n; i++) { const j = (i + 1) % T.n; if (C.segOf[i] === C.segOf[j] || T.big) continue; for (const s of [-1, 1]) { const bord = (q) => { for (let o = 2; o < 14; o += 0.1) if (T.murAt(q, T.px[q] - T.ty[q] * o * s, T.py[q] + T.tx[q] * o * s) < 1) return o; return 14; }; assert.ok(Math.abs(bord(i) - bord(j)) < 0.6, `${L} mur ${bord(i)} ${bord(j)}`); } }
    for (const s of [1, T.len * 0.3, T.len - 3]) { const p = T.at(s); assert.ok(Number.isFinite(p.x) && p.i >= 0 && p.i < T.n); assert.ok(T.dirtAt && T.surfaceAt(p.x, p.y, p.i) !== undefined); } const g = T.grid(0); assert.ok(g.i > T.n - 12);
  }
});

test('un pilote traverse tous les circuits dans l\'ordre, à chaque tour, sans heurt au passage', () => {
  for (const [L, laps, car] of [[durs, 3, 'mono'], [ids('ferraille', 4, 9), 2, 'mono'], [['monaco', 'imola', 'nordschleife'], 1, 'mono'], [ids('rallye', 0, 5), 1, 'wrc']]) {
    const T = piste(L), { c, R, vus, N, saut } = rouler(T, laps, car), n = L.length; assert.ok(c.finished, L.join()); assert.equal(c.laps.length, laps); assert.ok(saut < 0.35, `saut de ${saut}`); assert.ok(!N.reset && !N.egare, JSON.stringify(N));
    assert.deepEqual(vus.slice(0, n * laps), Array.from({ length: n * laps }, (_, i) => i % n)); const par = parDe(T, { car }); assert.ok(Math.abs(Math.min(...c.laps) / par - 1) < 0.16, `${c.laps} ${par}`);
    // le fantôme redonne les temps au passage de la ligne
    const G = new Ghost(R.race(), T); assert.ok(G.ok); let t = 0; for (let l = 0; l < laps; l++) { t += c.laps[l]; assert.ok(Math.abs((G.timeAt(T.len * (l + 1)) ?? 1e9) - t) < 0.2, `tour ${l + 1}`); }
  }
});

test('la piste montée par étapes est la même, et chaque circuit s\'annonce', async () => {
  const L = ['port', 'cassetete'], vus = [], T = await monterCumul(idCumul(L), (k, n, nom) => { vus.push([k, n, nom]); }), U = buildCumul(idCumul(L)); assert.deepEqual(vus, L.map((q, k) => [k, 2, placeById(q).name])); assert.equal(T.n, U.n); assert.deepEqual([...T.px.slice(0, 40)], [...U.px.slice(0, 40)]);
});

test('la voiture se replace et le copilote parle, sur n\'importe quel circuit du cumul', () => {
  const T = buildCumul(idCumul(['port', 'escargot', 'noeud'])), C = racerById('mono'), r = new Race(T, [{ isPlayer: true, did: 'me', name: 'Moi', color: '#f00', car: C, up: {}, stats: raceStats(C, {}, false), skill: 0.9, aggr: 0.4, slot: 0 }], { mode: 'chrono', seed: 1, rubber: 0, countdown: 0, laps: 2 }), c = r.player; c.auto = true; const cop = new Copilote(r), dit = new Set();
  for (let k = 0; k < 120 * 200 && !c.finished; k++) { r.step(H); r.events.length = 0; if (k % 6 === 0) { const q = cop.read(); if (q) dit.add(T.cumul.segOf[c.i]); } if (k % 3000 === 2999) { const s = c.i; r.reset(c); assert.ok(Math.abs(c.i - s) < 40 || Math.abs(c.i - s) > T.n - 40); assert.ok(Math.abs(T.offsetAt(c.i, c.x, c.y)) < T.hw[c.i]); } } assert.ok(c.finished); assert.ok(dit.size >= 3); assert.ok(T.carnet.every((q, i, A) => !i || q.s >= A[i - 1].s)); assert.ok(makeProfile(T, c.st, 0.95).every(Number.isFinite));
});

test('la durée annoncée avant de partir est de l\'ordre de la vraie', () => {
  for (const [L, car] of [[durs, 'mono'], [ids('ferraille', 4, 9), 'mono'], [['monaco', 'imola', 'nordschleife'], 'mono'], [ids('rallye', 0, 5), 'wrc']]) { const T = piste(L), st = raceStats(racerById(car), {}, !!T.big), q = mesureCumul(L, st), par = parDe(T, { car }); assert.ok(Math.abs(q.km - T.len / 1000) < 0.05); assert.ok(q.t / par > 0.75 && q.t / par < 1.5, `${L} ${q.t} ${par}`); }
});

test('en championnat, une seule manche : le temps total fait le classement', () => {
  const id = idCumul(['port', 'miroir']), c = newChrono({ car: 'mono', laps: 3, places: [id], players: ['A', 'B', 'C', 'D'], seed: 5 }); assert.equal(chronoOffer(c).track, id); let q; for (const t of [300, 290.5, 310, 295]) { putRun(c, { time: t, best: t / 3.1 }); q = K.suite(c, () => null); } assert.equal(q.quoi, 'manche'); const R = K.roundTable(c); assert.equal(R[0].time, 290.5); assert.deepEqual(R.map((e) => e.pos), [1, 2, 3, 4]);
  // la partie en cours et les records survivent à une relecture, un cumul boiteux non
  const p = newPro(); p.chrono = c; c.turn = 0; p.rec[recKey({ track: id, car: 'mono' })] = { lap: { t: 90, n: 'A', d: 1 }, race: { 3: { t: 290.5, n: 'B', d: 1 } } }; const o = sanitizePro(structuredClone(p)); assert.equal(o.chrono.places[0], id); assert.equal(Object.keys(o.rec).length, 1); const f = structuredClone(p); f.chrono.places = [idCumul(['port', 'monza'])]; assert.equal(sanitizePro(f).chrono, null);
});

test('un circuit dessiné entre dans un cumul, et disparaît avec lui', () => {
  const d = { ...structuredClone(placeById('miroir')), id: 'p-essai', cat: 'perso', name: 'Le mien' }; setCustom([d]); const id = idCumul(['port', 'p-essai']); assert.ok(placeById(id)); assert.ok(buildCumul(id).n > 400); setCustom([]); assert.equal(placeById(id), undefined);
});

test('place et avance en direct : juste pour les fantômes, robots connus d\'avance, et le bilan par circuit tombe juste', () => {
  const L = ['port', 'miroir', 'cassetete'], T = buildCumul(idCumul(L)), A = rouler(T, 2), c = newChrono({ car: 'mono', laps: 2, places: [idCumul(L)], players: ['A', 'B'], robots: 2, seed: 9 }), par = parDe(T, { car: 'mono' }), mesure = (q, k, b, R) => ({ time: par * 2 * R.range(1, 1.1), best: par });
  const i = K.qui(c); putRun(c, { time: A.c.finishTime, best: Math.min(...A.c.laps) }); assert.equal(K.suite(c, mesure).quoi, 'passe'); const B = rouler(T, 2, 'mono', 0.75), app = { ...Enchainer, race: B.r, mesure: () => mesure, tt: null }, G = new Ghost(A.R.race(), T), tt = { par, lines: [{ i, ghost: G }] }; app.tt = tt; app.armRivaux(tt, c); assert.equal(tt.riv.length, 3);
  const e = app.rangC(), attendu = 1 + tt.riv.filter((q) => q.time < B.c.finishTime).length; assert.equal(e.pos, attendu); assert.equal(e.n, 4); putRun(c, { time: B.c.finishTime, best: 1 }); K.suite(c, mesure); for (const q of tt.riv) assert.equal(q.time, K.roundTable(c).find((z) => z.i === q.i).time, q.name); // les robots font bien le temps annoncé en piste
  for (const q of tt.riv) { let av = -1; for (let s = 5; s < T.len * 2; s += 50) { const t = q.at(s); assert.ok(t >= av - 0.01, `${q.name} ${s}`); av = t; } assert.ok(Math.abs(q.at(T.len * 2) - q.time) < 1e-6); }
  const b = app.bilanCumul(B.R.race()); assert.deepEqual(b.L.map((q) => q.nom), L.map((q) => placeById(q).name)); assert.ok(Math.abs(b.L.reduce((s, q) => s + q.t, 0) - B.c.finishTime) < 0.05); const rap = Math.min(...tt.riv.map((q) => q.time)); assert.ok(Math.abs(b.L.reduce((s, q) => s + q.d, 0) - (B.c.finishTime - rap)) < 0.1);
});
