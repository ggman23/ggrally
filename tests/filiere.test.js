// La filière : offres, saisons, cote, sauvegarde, et des courses qui vont au bout.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../js/filiere.js';
import { placeById } from '../js/data/places.js';
import { racerById } from '../js/data/race.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { Race } from '../js/sim.js';
import { rng } from '../js/util.js';
import { newPro, sanitizePro } from '../js/modes.js';
import { mergePro } from '../js/save.js';

const copie = (o) => JSON.parse(JSON.stringify(o));
// une saison entière, avec un pilote plus ou moins fort que sa voiture
const saison = (S, fort, R) => { const n = S.E.length + 1; while (S.etat === 'saison') { F.faire(S, F.peutFaire(S, 'inge') ? 'inge' : 'press'); const p = Math.max(1, Math.min(n, Math.round(F.attendue(S) - fort + R.range(-2, 2)))), L = R.shuffle(S.E.map((e) => e.id)); L.splice(p - 1, 0, 'me'); F.courue(S, L); } };

test('chaque étage a des lieux, une voiture et des écuries qui existent', () => {
  for (const [v, V] of Object.entries(F.VOIES)) { assert.ok(F.ECURIES[v].length >= 4, v); V.niv.forEach((N, k) => { assert.ok(racerById(N.car), `${v}${k} ${N.car}`); for (const l of N.lieux) assert.ok(placeById(l), `${v}${k} ${l}`); }); }
});
test('on commence en kart, et il y a toujours une offre à signer', () => {
  for (let s = 1; s < 30; s++) { const S = F.nouvelle(s), R = rng(s); assert.equal(S.etat, 'offres'); assert.ok(S.offres.length && S.offres.every((o) => o.voie === 'kart')); for (let an = 0; an < 6; an++) { assert.ok(S.offres.length, `graine ${s}, année ${an}`); const L = S.offres.map((o, i) => i).filter((i) => !S.offres[i].prix); assert.ok(L.length, 'un volant gratuit au moins'); assert.ok(F.signer(S, R.pick(L))); saison(S, R.range(-3, 3), R); assert.equal(S.etat, 'offres'); } assert.equal(S.cv.length, 6); }
});
test('un bon pilote monte, un mauvais reste en bas', () => {
  const monte = (fort) => { const S = F.nouvelle(77), R = rng(5); for (let an = 0; an < 8; an++) { const i = S.offres.map((o, k) => [o.niv + (o.voie === 'kart' ? -1 : 0), k]).sort((a, b) => b[0] - a[0])[0][1]; F.signer(S, i); saison(S, fort, R); } return S; }; const A = monte(4), B = monte(-4);
  assert.ok(Math.max(...A.cv.map((c) => c.niv)) > Math.max(...B.cv.map((c) => c.niv))); assert.ok(A.cote > B.cote);
});
test('abandonner coûte plus cher que finir dernier', () => { const f = (ab) => { const S = F.nouvelle(4); F.signer(S, 0); F.courue(S, [...S.E.map((e) => e.id), 'me'], ab); return S.cote; }; assert.ok(f(true) <= f(false)); });
test('la sauvegarde se relit à l\'identique, et les bêtises sont écartées', () => {
  const S = F.nouvelle(3), R = rng(3); assert.deepEqual(F.cleanFiliere(copie(S)), S); F.signer(S, 0); assert.deepEqual(F.cleanFiliere(copie(S)), S); F.faire(S, 'press'); F.courue(S, ['me', ...S.E.map((e) => e.id)]); assert.deepEqual(F.cleanFiliere(copie(S)), S); saison(S, 2, R); const c = F.cleanFiliere(copie(S)); for (const k of ['an', 'cote', 'argent', 'cv', 'titres', 'haut', 'offres', 'etat']) assert.deepEqual(c[k], S[k], k); assert.deepEqual(F.cleanFiliere(copie(c)), c);
  for (const x of [null, 3, 'x', [], {}, { voie: 'fusée', etat: 'saison' }, { ...copie(S), voie: 'x', etat: 'saison' }]) { const c = F.cleanFiliere(x); if (c) assert.ok(F.VOIES[c.voie]); }
  const P = newPro(), Q = newPro(); P.filiere = { ...copie(S), t: 10 }; Q.filiere = { ...copie(S), t: 20, argent: 777 }; assert.equal(mergePro(P, Q).filiere.argent, 777); assert.equal(mergePro(Q, P).filiere.argent, 777); assert.deepEqual(sanitizePro(copie(P)).filiere, F.cleanFiliere(copie(P.filiere)));
});
test('un volant payant ne se signe pas sans argent', () => { const S = F.nouvelle(6); S.offres[0].prix = 500; assert.equal(F.signer(S, 0), false); assert.equal(S.etat, 'offres'); S.argent = 700; assert.equal(F.signer(S, 0), true); assert.equal(S.argent, 200); });
test('la filière ne touche ni à la carrière ni à l\'argent du garage', () => { const P = newPro(), avant = P.cash; P.filiere = F.nouvelle(9); F.signer(P.filiere, 0); saison(P.filiere, 3, rng(1)); assert.ok(P.filiere.argent > 0); assert.equal(P.cash, avant); });
test('une course de kart de la filière va au bout, à la bonne taille', () => {
  const S = F.nouvelle(11); F.signer(S, 0); const m = F.manche(S), d = placeById(m.track), G = F.grille(S), me = { isPlayer: true, did: 'me', name: 'Moi', color: '#f00', color2: '#fff', pattern: 'uni', num: 9, car: racerById(m.car), up: {}, stats: F.statsMoi(S, !!d.big), skill: 0.92, aggr: 0.4 };
  const E = [...F.engages(S, !!d.big), me].sort((a, b) => G.indexOf(a.did) - G.indexOf(b.did)).map((e, i) => ({ ...e, slot: i })); assert.equal(E.length, S.E.length + 1); assert.equal(new Set(G).size, E.length);
  const r = new Race((d.big ? buildBig : buildTrack)(d, {}), E, { mode: 'course', seed: m.seed, laps: 1, countdown: 0.5, assist: 2.5 }); r.player.auto = true; for (let i = 0; i < 120 * 200 && !r.player.finished; i++) { r.step(1 / 120); r.events.length = 0; } assert.ok(r.player.finished);
});
test('les spéciales de rallye classent tout le monde', () => { for (let niv = 0; niv < F.VOIES.rallye.niv.length; niv++) { const S = F.nouvelle(21); Object.assign(S, { voie: 'rallye', niv, ec: F.ECURIES.rallye[1].id, etat: 'saison', sal: 1, obj: 5, k: 0, res: [] }); S.E = F.plateau(S); const d = placeById(F.manche(S).track), L = F.speciale(S, (d.big ? buildBig : buildTrack)(d, {})).feuille; assert.equal(L.length, S.E.length); assert.ok(L.every((e) => e.t > 20 && e.t < 1500)); const O = F.ordreSpe(S, L, 1); assert.equal(O[0].id, 'me'); assert.equal(F.ordreSpe(S, L, 0).at(-1).id, 'me'); } });
