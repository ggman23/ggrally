// Les grands cols : tracés, montée, descente, chutes, feuille de temps, carnet, grands tours.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race } from '../js/sim.js';
import { buildBig } from '../js/bigtrack.js';
import { buildGame } from '../js/jeux.js';
import { lireCol, VRAI } from '../js/col.js';
import { feuille } from '../js/grimpe.js';
import * as K from '../js/grandscols.js';
import { newPro, sanitizePro } from '../js/modes.js';
import { mergePro } from '../js/save.js';
import { racerById, CAISSES } from '../js/data/race.js';
import { placeById } from '../js/data/places.js';
import { SUCCES } from '../js/data/trophees.js';

const H = 1 / 120, T = new Map(), piste = (c, rev = false) => { const k = c + rev; if (!T.has(k)) T.set(k, buildBig(placeById(c), { reverse: rev })); return T.get(k); }, MOI = { name: 'Essai', color: '#d9280f' };
const copie = (o) => JSON.parse(JSON.stringify(o));
function courir(x, tours = 400, f = null) {
  const p = newPro(), j = { ...K.partieCol(K.cleanCols({ ...K.defCols(), ...x })), ...(x.jeu || {}) }, P = piste(j.place + (j.meteo === 'neige' ? '~neige' : ''), j.sens === 'descend'), seed = K.preparerCol(p, j, P), B = buildGame(j, MOI, seed), r = new Race(P, B.E, B.opts), ev = []; r.player.auto = true; r.player.skill = 0.97;
  for (let i = 0; i < tours * 120 && !r.player.finished && !r.rules.done; i++) { r.step(H); for (const e of r.events) ev.push(e); r.events.length = 0; if (f?.(r, i * H)) break; } return { p, j, r, g: r.rules.game, ev, P };
}

test('les cols : de vraies routes, du bas vers le sommet, à l\'échelle annoncée', () => {
  assert.ok(K.COLS.length >= 37); for (const id of ['alpe', 'tourmalet', 'ventoux', 'stelvio', 'angliru', 'pikes', 'zoncolan', 'galibier']) assert.ok(K.colById('k-' + id), id);
  for (const c of K.COLS) { const R = lireCol(c), E = R.E, n = E.length; assert.ok(K.GROUPES[c.g] && c.km > 1 && c.alt[1] > c.alt[0] && c.d >= 1 && c.d <= 5 && c.blurb && c.pays, c.id); let L = 0; for (let i = 1; i < R.P.length; i++) L += Math.hypot(R.P[i][0] - R.P[i - 1][0], R.P[i][1] - R.P[i - 1][1]); assert.ok(Math.abs(L / VRAI / 1000 / c.km - 1) < 0.06, `${c.id} ${L / VRAI} ${c.km}`); assert.ok(Math.abs((E[n - 1] - E[0]) / VRAI - (c.alt[1] - c.alt[0])) < 25, c.id); const q = K.profilCol(c); assert.ok(q.max > 4 && q.max < 30, `${c.id} ${q.max}`); }
  const c = K.colById('k-alpe'), a = K.mesures(c, 'final'), b = K.mesures(c, 'moitie'), d = K.mesures(c, 'tout'); assert.ok(a.km < b.km && b.km < d.km && a.den < b.den && Math.abs(d.den - (c.alt[1] - c.alt[0])) < 2);
});
test('monter : le robot arrive, le moteur s\'essouffle, et la feuille de temps est juste', () => {
  const { r, g, p, j, ev, P } = courir({ place: 'k-montvernier', part: 'tout', lvl: 0 }); assert.ok(r.player.finished && g.fini > 30); assert.equal(g.chutes, 0); const L = j.table.filter((e) => !e.reel); assert.equal(L.length, K.N_CHRONO); assert.ok(L.every((e, i) => e.t > 20 && (!i || e.t >= L[i - 1].t))); assert.ok(g.fini > L[0].t * 0.85 && g.fini < L[8].t * 1.25, `${g.fini} ${L[0].t} ${L[8].t}`); assert.ok(ev.some((e) => e.type === 'sommet') && ev.filter((e) => e.type === 'poste').length >= 3); assert.ok(P.mont.metres(r.player.el) > K.colById('k-montvernier').alt[1] - 40, `${P.mont.metres(r.player.el)}`);
  const o = p.cash, b = K.bilanCol(p, j, r, true); assert.ok(b.fini && b.rec && b.m >= 0 && Math.abs(b.t - g.fini) < 0.001 && b.prize > 0 && p.cash === o + b.prize); assert.ok(p.cols.h > 200 && p.cols.n === 1 && p.cols.r['montvernier/monte/tout'].t > 0); const b2 = K.bilanCol(p, j, r, true); assert.ok(!b2.rec && b2.prize < b.prize);
});
test('descendre va plus vite que monter, à armes égales', () => {
  for (const [id, car] of [['k-montvernier', 'wrc'], ['k-alpe', 'deuche']]) { const f = (s) => { const P = piste(id, s === 'descend'); P.borner('final'); return feuille(P, K.rivaux(racerById(car), 3, 1, 5), 5)[0].t; }, a = f('monte'), b = f('descend'); assert.ok(a > 20 && b > 20 && b < a * (car === 'deuche' ? 0.9 : 1.02), `${id} ${a} ${b}`); }
});
test('le vide : on tombe, on perd du temps et de la tôle, puis on repart ; sans filet, c\'est fini ; muré, on ne tombe pas', () => {
  const jeter = (chute) => { let i0 = -1; return courir({ place: 'k-calobra', sens: 'descend', part: 'final', chute }, 40, (r, t) => { const c = r.player; if (t > 4 && i0 < 0) { const P = r.track; for (let k = 20; k < 400 && i0 < 0; k++) for (const s of [1, -1]) { const i = c.i + k; if (i0 < 0 && Math.abs(P.k[i]) < 0.01) { const o = P.at(i * P.ds, s * (P.hw[i] + 1.5)), h = P.mont.alt(o.x + P.nx?.[i] * 0 || o.x, o.y); const q = P.at(i * P.ds, s * (P.hw[i] + 16)); if (P.mont.alt(q.x, q.y) < P.el[i] - 6) { i0 = i; r.player.auto = false; const a = P.at(i * P.ds, s * (P.hw[i] - 2)); const d = [q.x - a.x, q.y - a.y], m = Math.hypot(...d); c.x = a.x; c.y = a.y; c.i = i; c.a = Math.atan2(d[1], d[0]); c.vx = (d[0] / m) * 30; c.vy = (d[1] / m) * 30; c.el = P.el[i]; } } } } if (i0 >= 0 && t > 20) return true; return false; }); };
  const a = jeter('oui'), b = jeter('filet'), c = jeter('non'); assert.ok(a.g.chutes >= 1 && a.g.profond > 3, `chutes ${a.g.chutes} ${a.g.profond}`); assert.ok(a.ev.some((e) => e.type === 'ravin') && a.ev.some((e) => e.type === 'reset')); assert.ok(a.r.player.hp < a.r.player.hpMax); assert.ok(!a.g.perdu && b.g.perdu && b.r.rules.done); assert.equal(c.g.chutes, 0);
  const q = K.bilanCol(b.p, b.j, b.r, false); assert.ok(!q.fini && q.m === -1 && q.prize === 0 && b.p.cols.x >= 1 && !Object.keys(b.p.cols.r).length);
});
test('caisse à savon : elle descend toute seule, et ne monte jamais', () => {
  const s = K.cleanCols({ place: 'k-montvernier', sens: 'monte', savon: true, caisse: CAISSES[1].id, car: 'gt3' }); assert.ok(!K.enSavon(s) && !racerById(K.partieCol(s).car).caisse); const { r, g, j } = courir({ place: 'k-montvernier', sens: 'descend', part: 'tout', savon: true }); assert.ok(racerById(j.car).caisse && j.boost === false); assert.ok(r.player.finished && g.top * 3.6 > 50, `${g.fini} ${g.top * 3.6}`); assert.ok(g.fini < j.table.at(-1).t * 1.4 && g.fini > j.table[0].t * 0.8, `${g.fini} ${j.table[0].t} ${j.table.at(-1).t}`); assert.equal(K.cleCol(j), 'montvernier/descend/tout/s');
  // une petite remontée se pousse à pied ; une grande, et la caisse n'est pas proposée
  const z = courir({ place: 'k-izoard', sens: 'descend', part: 'final', savon: true }); assert.ok(z.r.player.finished && racerById(z.j.car).caisse, `${z.r.player.prog}`); assert.ok(!K.enSavon(K.cleanCols({ place: 'k-irohazaka', sens: 'descend', savon: true })));
});
test('en peloton : tout le monde finit, et la place fait la médaille', () => {
  const { r, j, p } = courir({ place: 'k-montvernier', part: 'tout', adv: 'peloton' }); assert.equal(r.racers.length, K.N_PELOTON + 1); assert.ok(r.player.finished); K.finirCol(r, H, 60); const b = K.bilanCol(p, j, r, true); assert.equal(b.table.length, 8); assert.ok(b.table.every((e) => e.t > 0) && b.pos >= 1 && b.pos <= 8); assert.equal(b.m, [1, 2, 3].findIndex((v) => b.pos <= v)); assert.ok(b.table.every((e, i, A) => !i || e.t >= A[i - 1].t));
});
test('neige, pluie et nuit se préparent, et Loeb attend à Pikes Peak', () => {
  for (const m of ['neige', 'pluie', 'nuit']) { const j = K.partieCol(K.cleanCols({ place: 'k-montvernier', meteo: m, part: 'tout' })), P = piste(j.place + (m === 'neige' ? '~neige' : '')); K.preparerCol(newPro(), j, P); const B = buildGame(j, MOI, 3); assert.equal(B.nuit, m === 'nuit'); assert.equal(B.track.endsWith('~neige'), m === 'neige'); assert.equal(B.opts.wet > 0, m === 'pluie'); }
  const j = K.partieCol(K.cleanCols({ place: 'k-pikes', part: 'tout', lvl: 2 })); K.preparerCol(newPro(), j, piste('k-pikes')); const e = j.table.find((q) => q.reel); assert.equal(e.t, 493.878); assert.equal(j.table[0], e, 'même les meilleurs robots restent derrière'); assert.ok(j.table[1].t < 560, 'et pas à des minutes');
  for (const [car, t] of [['p208', 493.878], ['idr', 477.148], ['norma', 531.445]]) { const q = K.partieCol(K.cleanCols({ place: 'k-pikes', part: 'tout', lvl: 2, car })); K.preparerCol(newPro(), q, piste('k-pikes')); assert.equal(q.table[0].t, t, car); assert.ok(q.table[0].reel && q.table[1].t < t * 1.03, `${car} : les meilleurs robots le talonnent`); }
});
test('plus le niveau monte, plus la feuille des temps est rapide', () => {
  for (const place of ['k-alpe', 'k-stelvio', 'k-montvernier', 'k-pikes']) for (const sens of ['monte', 'descend']) { const N = [0, 1, 2].map((lvl) => { const j = K.partieCol(K.cleanCols({ place, sens, part: 'tout', lvl })); K.preparerCol(newPro(), j, piste(place, sens === 'descend')); return j.table.filter((e) => !e.reel).map((e) => e.t); }); for (const k of [0, 1]) { assert.ok(N[k + 1][0] < N[k][0] * 0.985, `${place} ${sens} : le premier, niveau ${k + 1}`); assert.ok(N[k + 1][4] < N[k][4] * 1.01, `${place} ${sens} : le milieu, niveau ${k + 1}`); } }
});
test('Loeb ne se mesure qu\'à des voitures comparables, et un vieux temps de Pikes Peak est compté au tarif d\'aujourd\'hui', () => {
  for (const [car, oui] of [['wrc', 1], ['groupeb', 1], ['rs', 1], ['gt9', 1], ['p208', 1], ['s1pp', 1], ['mono', 0], ['hyper', 0]]) { const j = K.partieCol(K.cleanCols({ place: 'k-pikes', part: 'tout', car })); K.preparerCol(newPro(), j, piste('k-pikes')); assert.equal(j.table.some((e) => e.reel), !!oui, car); if (oui) assert.ok(j.table[0].reel, car); }
  const c = K.cleanCarnet({ r: { 'pikes/monte/tout': { t: 483.57, car: 'wrc', d: 5, m: 0, l: 1 }, 'alpe/monte/tout': { t: 300, car: 'wrc', d: 5, m: 0, l: 1 } } }), e = c.r['pikes/monte/tout']; assert.equal(e.av, 483.57); assert.ok(e.t > 560 && e.t < 575 && e.m === 0 && e.v === 3); assert.equal(c.r['alpe/monte/tout'].t, 300); assert.deepEqual(K.cleanCarnet(copie(c)), c, 'une seule fois'); { const d = K.cleanCarnet({ r: { 'pikes/monte/tout': { t: 512.6, av: 483.57, v: 2, car: 'wrc', d: 5, m: 0, l: 1 } } }).r['pikes/monte/tout']; assert.ok(Math.abs(d.t - e.t) < 0.1 && d.av === 483.57 && d.v === 3, 'un temps déjà repris en 7.5.1 ne l\'est que du reste'); } assert.deepEqual(K.joindreCarnet(copie(c), copie(c)), c);
});
test('grand tour : les mêmes rivaux, un cumul, des maillots, une sauvegarde qui tient', () => {
  for (const [k, t] of Object.entries(K.TOURS)) { assert.ok(t.nom && t.maillot && t.E.length >= 5, k); for (const e of t.E) assert.ok(K.colById(e.place) && K.PARTIES[e.part] && K.METEOS[e.meteo] && K.SENS[e.sens], `${k} ${e.place}`); assert.ok(t.E.some((e) => e.sens === 'monte') && t.E.some((e) => e.sens === 'descend')); }
  const p = newPro(), t = (p.cols.cours = K.nouveauTour('tdf', K.cleanCols({ lvl: 1 }), 77)), R = K.rivauxTour(t), n = K.TOURS.tdf.E.length; assert.equal(R.length, K.N_TOUR); assert.equal(new Set(R.map((e) => e.did)).size, K.N_TOUR); assert.deepEqual(K.general(t, MOI), []);
  for (let k = 0; k < n; k++) { const j = K.etapeTour(t, { carbu: 2 }); assert.ok(j.tour === 'tdf' && j.k === k && j.carbu === 2); const tab = R.map((e, i) => ({ did: e.did, t: 100 + i + (k % 3) })); K.noterEtape(t, tab, k === 2 ? null : 99); if (k < n - 1) { const q = sanitizePro(copie(p)); assert.deepEqual(q.cols.cours, t, `étape ${k}`); } }
  assert.equal(t.moi[2], 100 + K.N_TOUR - 1 + 2 + K.HORS); const G = K.general(t, MOI); assert.equal(G.length, K.N_TOUR + 1); assert.ok(G.every((e, i) => e.pos === i + 1 && (!i || e.t >= G[i - 1].t))); assert.ok(Math.abs(G.find((e) => e.moi).t - t.moi.reduce((a, b) => a + b)) < 1e-6); const f = K.finTour(p, t, MOI); assert.ok(f.M.includes('descend') && !f.M.includes('monte') && f.pos > 1 && p.cols.cours === null && p.cols.t.tdf.p === f.pos && p.cols.t.tdf.v === 0 && f.prize > 0);
});
test('carnet : rien de bancal ne passe, et deux appareils gardent le meilleur', () => {
  assert.deepEqual(K.cleanCarnet(null), K.defCarnet()); const s = K.cleanCarnet({ r: { 'alpe/monte/final': { t: 120, car: 'wrc', m: 9, l: 7 }, 'zzz/monte/final': { t: 1, car: 'wrc' }, 'alpe/haut/final': { t: 1, car: 'wrc' }, 'ventoux/descend/tout': { t: -2, car: 'wrc' } }, h: 'x', t: { tdf: { p: 2 }, nul: { p: 1 } }, cours: { id: 'tdf', car: 'wrc', moi: [1], T: {}, k: 3 } }); assert.deepEqual(Object.keys(s.r), ['alpe/monte/final']); assert.ok(s.r['alpe/monte/final'].m === -1 && s.h === 0 && s.cours === null && Object.keys(s.t).join() === 'tdf');
  const a = newPro(), b = newPro(); a.cols.r['alpe/monte/final'] = { t: 120, car: 'wrc', d: 1, m: 2, l: 2 }; b.cols.r['alpe/monte/final'] = { t: 130, car: 'gt3', d: 2, m: 0, l: 1 }; b.cols.h = 900; const m = mergePro(a, b); assert.deepEqual(m.cols.r['alpe/monte/final'], { t: 120, car: 'wrc', d: 1, m: 2, l: 2 }); assert.equal(m.cols.h, 900); assert.equal(K.cleanCols({ place: 'port', sens: 'x', lvl: 8, carbu: '2', car: 'cagette' }).place, 'k-alpe');
  const c = { p: newPro() }; for (const q of SUCCES.filter((e) => e.id.startsWith('gc'))) assert.equal(q.v(c), 0, q.id);
});
