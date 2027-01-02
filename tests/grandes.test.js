// Les grandes épreuves (Tour de France auto, saisons d'époque, grand raid) et les deux catégories en endurance.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/grandes.js';
import { GRANDES, grandesDe, grandeById } from '../js/data/grandes.js';
import { placeById } from '../js/data/places.js';
import { racerById, raceStats } from '../js/data/race.js';
import { buildBig } from '../js/bigtrack.js';
import { sanitizePro } from '../js/modes.js';
import { CATP, catDe, avecQui, deuxCat, plateauCat, grilleCat, plusVite } from '../js/plateaux.js';

const REF = { tauto: 'gt40', s1970: 'p917', s1986: 'p205', s1988: 'mp44', raid10: 'zx' }, voiture = (g) => REF[g.id] || REF[g.m];
test('huit épreuves, et chaque étape a un lieu', () => {
  assert.deepEqual(['tauto', 'saison', 'raid10'].map((m) => grandesDe(m).length), [4, 3, 1]); assert.equal(new Set(GRANDES.map((g) => g.id)).size, GRANDES.length);
  for (const g of GRANDES) for (const e of g.E) { assert.ok(placeById(e.lieu), `${g.id} ${e.lieu}`); assert.ok('ct'.includes(e.t)); if (g.court) for (const i of g.court) assert.ok(g.E[i]); }
});
test('une saison ne fait rouler que les voitures de son année', () => {
  for (const g of grandesDe('saison')) { const o = G.nouvelle(g.id, { car: voiture(g), lvl: 2 }, 41), ok = new Set(Object.keys(g.autos)); assert.equal(o.E.length, g.n); for (const e of o.E) assert.ok(ok.has(e.car), `${g.id} ${e.car}`); for (const [id, n] of Object.entries(g.autos)) assert.ok(racerById(id) && o.E.filter((e) => e.car === id).length <= n, id); assert.ok(g.vrai && g.E.every((e) => e.fait), g.id); }
});
const jouer = (id, car, rang, court = true) => {
  const o = G.nouvelle(id, { car, lvl: 1, court }, 7), cache = new Map(), g = grandeById(id);
  while (!G.fini(o)) {
    const e = G.etape(o), d = placeById(e.lieu); let R; if (!d.cite) { if (!cache.has(e.lieu)) cache.set(e.lieu, buildBig(d, {})); R = G.chronos(o, cache.get(e.lieu)); } else R = o.E.map((x, i) => ({ did: x.did, t: 100 + i, note: '' }));
    const V = R.filter((x) => x.t).map((x) => x.t).sort((a, b) => a - b); assert.ok(V.length > 2 && V.every((t) => t > 20 && t < 3000), `${id} ${e.lieu} ${V[0]}`); R.push({ did: 'moi', t: rang === 0 ? V[0] - 1 : V[Math.min(V.length - 1, rang)] + 0.01 });
    if (g.deg && o.k && o.serv !== o.k) G.reparerG(o, G.conseilG(o)); G.finEtape(o, R, { pg: 0.4, pd: 0, mo: 0.2, ai: 0.1 });
  } return o;
};
test('gagner toutes les étapes donne l\'épreuve, et la sauvegarde la rend pareille', () => {
  for (const [id, car] of [['tour-pistes', 'gt40'], ['s1970', 'p917'], ['s1986', 'p205'], ['raid-dix', 'zx']]) {
    const o = jouer(id, car, 0), L = G.general(o); assert.ok(L[0].moi, id); assert.equal(o.t.length, G.etapes(o).length);
    const pro = sanitizePro({ gr: { [o.m]: JSON.parse(JSON.stringify(o)) } }); assert.deepEqual(pro.gr[o.m].t, o.t, id); assert.equal(pro.gr[o.m].E.length, o.E.length); const f = G.cloturer(pro, pro.gr[o.m]); assert.equal(f.pos, 1); assert.ok(f.prize > 0);
    if (o.m === 'saison') { const M = G.marques(o); assert.ok(M.length > 1, 'un classement des marques'); }
  }
});
test('au général, le temps d\'un abandon coûte une minute de plus que le dernier', () => {
  const o = G.nouvelle('tour-pistes', { car: 'gt40' }, 3), R = o.E.map((e, i) => ({ did: e.did, t: 200 + i })); R.push({ did: 'moi', t: null }); const f = G.finEtape(o, R, null); assert.ok(f.abandon); assert.equal(o.t[0], 200 + o.E.length - 1 + 60);
});
test('une étape longue et sans mécano : au bivouac on ne répare que ce que la nuit permet', () => {
  const o = G.nouvelle('raid-dix', { car: 'zx', lvl: 1 }, 9); G.finEtape(o, [...o.E.map((e, i) => ({ did: e.did, t: 300 + i })), { did: 'moi', t: 290 }], { pg: 1, pd: 1, mo: 1, ai: 1 });
  const tout = ['pg', 'pd', 'mo', 'ai'], d = G.devisG(o, tout); assert.ok(d.h > d.max && d.pen > 0); const F = G.conseilG(o); assert.ok(F.length && G.devisG(o, F).trop === 0); const n = o.pieces.mo; G.reparerG(o, ['mo']); assert.equal(o.dg.mo, 0); assert.equal(o.pieces.mo, n - 1); o.dg.mo = 1; o.pieces.mo = 0; G.reparerG(o, ['mo']); assert.ok(o.dg.mo > 0 && o.dg.mo < G.GROS, 'du fil de fer');
});
test('une sauvegarde abîmée ne casse rien', () => {
  for (const x of [null, 3, {}, { id: 'rien' }, { id: 's1970', car: 'inconnue', E: 4, t: 'a', k: 99 }, { id: 'raid-dix', car: 'zx', k: 3, t: [1], E: [] }]) assert.doesNotThrow(() => sanitizePro({ gr: { tauto: x, saison: x, raid10: x }, grH: x }));
});

test('deux catégories : chacun avec les siens, et l\'écart reste vrai', () => {
  for (const [k, c] of Object.entries(CATP)) { const L = c.L(); assert.ok(L.length > 2, k); for (const q of L) assert.ok(catDe(q.id), q.id); }
  assert.equal(catDe('polo'), null); assert.deepEqual(avecQui('polo'), []);
  const pro = sanitizePro({});
  for (const [car, cats, track] of [['hyper', 'gt', 'lemans'], ['gt3r', 'hyper', 'lemans'], ['p917', 'p3', 'spa14'], ['a155', 'gt', 'monza']]) {
    const o = { car, cats, track, size: 12, seed: 5 }; assert.ok(deuxCat(o), car); const L = plateauCat(pro, o), me = { isPlayer: true, skill: 1, car: racerById(car), stats: raceStats(racerById(car), {}, true) }, Q = grilleCat(L, me, o);
    assert.equal(Q.length, 12); assert.deepEqual(Q.map((e) => e.slot), Q.map((_, i) => i)); assert.equal(Q.filter((e) => e.cat === cats).length, 6); const moy = (k) => { const V = L.filter((e) => e.cat === k).map((e) => e.stats.vmax); return V.reduce((a, b) => a + b, 0) / V.length; };
    const vite = plusVite(catDe(car), cats) ? catDe(car) : cats, lent = vite === cats ? catDe(car) : cats; assert.ok(moy(vite) > moy(lent), `${vite} devant ${lent}`); assert.equal(Q[0].cat, vite); assert.equal(grilleCat(L, me, { ...o, inverse: true })[0].cat, lent);
  }
});
