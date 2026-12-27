// Garage : pièces, occasions, marchandage, ferrailleur, peinture, sauvegarde. Tout ce que la version 3.1 ajoute.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../js/atelier.js';
import * as M from '../js/modes.js';
import * as C from '../js/career.js';
import { mergePro } from '../js/save.js';
import { ALL, racerById, garageCars, raceStats, fightStats } from '../js/data/race.js';
import { MOTEURS, RAYON } from '../js/data/pieces.js';
import { cleanMix, defMix, buildMix } from '../js/mix.js';
import { placeById } from '../js/data/places.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { Race } from '../js/sim.js';

const riche = (cash = 9e6) => ({ ...M.newPro(), cash }), J0 = 20450, JOURS = Array.from({ length: 140 }, (_, i) => J0 + i), proche = (a, b, e = 0.005) => Math.abs(a / b - 1) < e, copie = (o) => JSON.parse(JSON.stringify(o));
const piste = {}, tour = (car, id = 'port') => { const T = (piste[id] ||= (placeById(id).big ? buildBig : buildTrack)(placeById(id), {})), r = new Race(T, [{ isPlayer: true, did: 'me', name: 'Moi', color: '#ff0000', color2: '#ffffff', pattern: 'uni', num: 7, car, up: {}, stats: raceStats(car, {}, !!T.big), skill: 0.95, aggr: 0.5, slot: 0 }], { mode: 'chrono', laps: 1, seed: 1, countdown: 0 }); r.player.auto = true; for (let i = 0; i < 400 * 120 && !r.player.finished; i++) { r.step(1 / 120); r.events.length = 0; } return r.player.finished ? r.time : 1e9; };

test('une voiture montée d\'origine roule exactement comme celle du catalogue', () => {
  for (const c of A.EN_VENTE) { const d = A.deriver(A.neuve(c.id)), a = raceStats(c, {}, true), b = raceStats(d, {}, true), f = fightStats(c, {}, false), g = fightStats(d, {}, false); for (const k of ['vmax', 'acc', 'grip', 'brk']) assert.ok(proche(a[k], b[k]), `${c.id} ${k}`); assert.ok(proche(f.hp, g.hp), `${c.id} solidité`); assert.equal(A.neuf(c.id) > A.chassis(c.id), true); }
});
test('chaque pièce a un effet sensible, dans le sens annoncé', () => {
  const v = (p) => { const c = A.neuve('taureau'); Object.assign(c.p, p); const d = A.deriver(c); return { ...raceStats(d, {}, true), hp: fightStats(d, {}, true).hp }; }, o = v({});
  assert.ok(v({ moteur: ['orage', 1] }).vmax > o.vmax && v({ moteur: ['clea', 1] }).vmax < o.vmax); assert.ok(v({ roues: ['slick', 1] }).grip > o.grip * 1.03); assert.ok(v({ blinde: ['char', 1] }).hp > o.hp * 1.3); assert.ok(v({ blinde: ['char', 1] }).acc < o.acc);
  assert.ok(v({ aile: ['aileron', 1] }).df > o.df); assert.ok(v({ freins: [Object.keys(RAYON.freins).at(-1), 1] }).brk > o.brk * 1.05); assert.ok(v({ moteur: ['taureau', 0.2] }).acc < o.acc * 0.92, 'un moteur fatigué tire moins');
});
test('des montages absurdes bouclent quand même un tour', () => {
  for (const [m, p] of [['clea', { moteur: ['mono', 1] }], ['mono', { moteur: ['tondeuse', 1], roues: ['ballon', 1] }], ['leviathan', { moteur: ['reacteur', 1] }], ['bus', { moteur: ['reacteur', 0.1], blinde: ['char', 1] }], ['deuche', { roues: ['crampons', 0.1], freins: ['serie', 0.05] }]]) { const c = A.neuve(m); Object.assign(c.p, p); const t = tour(A.deriver(c)); assert.ok(t < 200, `${m} ${JSON.stringify(p)} : ${t}`); }
});
test('châssis nu : ne roule qu\'une fois moteur et roues montés', () => {
  const p = riche(), c = A.commander(p, 'clea', true); assert.equal(A.roulante(c), false); A.brancher(p, null); assert.equal(racerById(c.id), undefined);
  assert.ok(A.monterNeuf(p, c.id, 'moteur', 'rs')); assert.ok(A.monterNeuf(p, c.id, 'roues', 'serie')); assert.equal(A.roulante(c), true); A.brancher(p, null); assert.equal(racerById(c.id).son, 'rs'); assert.ok(garageCars().some((q) => q.id === c.id));
});
test('l\'argent : rien ne se vend plus cher que son prix d\'achat', () => {
  assert.equal(A.commander(riche(), 'kart'), null, 'un kart ne s\'achète pas'); for (const m of A.EN_VENTE) { const p = riche(), a = p.cash, c = A.commander(p, m.id); A.vendre(p, c.id); assert.ok(p.cash < a, `${m.id} neuve`); const n = A.commander(p, m.id, true); A.demonter(p, n.id); assert.ok(p.cash < a); }
  for (const s of ['moteur', ...Object.keys(RAYON)]) for (const k of Object.keys(s === 'moteur' ? MOTEURS : RAYON[s])) if (A.prixPiece(s, k)) { const p = riche(), a = p.cash, c = A.commander(p, 'taureau'); A.monterNeuf(p, c.id, s, k); assert.ok(A.vendre(copie(p), c.id) < A.prixPiece(s, k) + A.neuf('taureau')); A.demonter(p, c.id); for (const q of [...p.stock]) { assert.ok(A.vendrePiece(p, q.id) < A.prixPiece(q.s, q.k), `${q.s} ${q.k}`); } assert.ok(p.cash < a, `${s} ${k}`); }
  // acheter, démonter et tout revendre une occasion ne rapporte pas : il faut la retaper
  let gain = 0, n = 0; for (const j of JOURS) { const a = A.annonces(j)[0], p = riche(), d = p.cash, c = A.acheter(p, a); A.demonter(p, c.id); for (const q of [...p.stock]) A.vendrePiece(p, q.id); gain += p.cash - d; n++; assert.ok(p.cash < d, `démontage ${a.id} : ${p.cash - d}`); } assert.ok(gain / n < 0);
  for (let j = J0; j < J0 + 280; j += 7) for (const q of A.casse(j).Q) { const p = riche(), d = p.cash; assert.ok(A.acheterPiece(p, q)); A.vendrePiece(p, p.stock[0].id); assert.ok(p.cash < d, q.id); }
});
test('retaper une épave rapporte un peu, sans devenir une planche à billets', () => {
  const L = []; for (let j = J0; j < J0 + 700; j += 7) for (const e of A.casse(j).E) { if (!A.roulante(e.car)) continue; const p = riche(), d = p.cash, c = A.acheter(p, e); A.retaper(p, c.id, 'tout'); A.vendre(p, c.id); L.push((p.cash - d) / e.prix); }
  const moy = L.reduce((a, b) => a + b, 0) / L.length; assert.ok(L.length > 40); assert.ok(moy > -0.1 && moy < 0.6, `gain moyen ${moy.toFixed(2)}`); assert.ok(Math.max(...L) < 1.2, `${Math.max(...L)}`);
});
test('sans l\'argent, rien ne bouge', () => {
  const p = riche(100), avant = copie({ c: p.cars, s: p.stock, cash: p.cash }), a = A.annonces(J0)[0]; assert.equal(A.commander(p, 'clea'), null); assert.equal(A.acheter(p, a), null); assert.equal(A.estVendue(p, a.id), false); assert.equal(A.acheterPiece(p, A.casse(J0).Q.find((q) => q.prix > 100)), false); assert.deepEqual({ c: p.cars, s: p.stock, cash: p.cash }, avant);
});
test('annonces : sept par jour, les mêmes toute la journée, renouvelées chaque semaine', () => {
  const a = A.annonces(J0); assert.equal(a.length, 7); assert.deepEqual(copie(a), copie(A.annonces(J0))); const l = JOURS.find((j) => A.semaineDe(j) !== A.semaineDe(j - 1)); assert.notDeepEqual(A.annonces(l).slice(1).map((x) => x.id), A.annonces(l - 1).slice(1).map((x) => x.id)); assert.equal(new Date(l * 864e5).getUTCDay(), 1, 'le lundi'); assert.notEqual(A.annonces(l)[0].id, A.annonces(l + 1)[0].id);
  for (const j of JOURS) for (const x of A.annonces(j)) { assert.ok(x.prix >= 300 && x.prix < 260000, `${x.id} ${x.prix}`); assert.ok(A.roulante(x.car)); assert.ok(A.cleanCar(x.car)); assert.ok(racerById(x.car.m)); }
  assert.ok(Math.min(...A.annonces(J0).map((x) => x.prix)) < 12000, 'il y a toujours une petite affaire');
});
test('vices cachés : l\'annonce ment, le contrôle le montre, le prix reste celui de l\'annonce', () => {
  let n = 0; for (const j of JOURS) for (const a of A.annonces(j)) { if (!a.vices.length) { for (const [s, q] of Object.entries(a.car.p)) assert.equal(a.dit[s], q[1]); continue; } n++; const s = a.vices[0]; assert.ok(a.dit[s] - a.car.p[s][1] > 0.35); const p = riche(5e6), v = p.cash; assert.equal(A.vuDe(p, a), false); assert.ok(A.controler(p, a)); assert.equal(p.cash, v - A.prixControle(a)); assert.ok(A.vuDe(p, a)); assert.equal(A.controler(p, a), false, 'payé une seule fois'); const c = A.acheter(p, a); assert.equal(c.p[s][1], a.car.p[s][1]); }
  assert.ok(n > 20, `${n}`); assert.equal(JOURS.some((j) => A.annonces(j).some((a) => a.v === 'mamie' && a.vices.length)), false);
});
test('marchandage : ni don, ni hausse, et un vendeur vexé s\'en va', () => {
  let baisse = 0, parti = 0; for (const j of JOURS) for (const a of A.annonces(j)) {
    const p = riche(), V = A.VENDEURS[a.v]; let prix = a.prix, r; for (let i = 0; i < 12 && A.peutOffrir(p, a); i++) { r = A.offrir(p, a, prix * 0.88); const q = A.prixDe(p, a); assert.ok(q <= prix, 'le prix ne remonte pas'); assert.ok(q >= a.prix * V.sol * 0.96, `${a.v} brade`); prix = q; } assert.equal(A.peutOffrir(p, a), false, 'la discussion a une fin'); if (prix < a.prix) baisse++;
    const f = A.offrir(p, a, 1); assert.equal(f.prix, prix); const p2 = riche(); for (let i = 0; i < 12 && A.peutOffrir(p2, a); i++) r = A.offrir(p2, a, 10); if (p2.nego[a.id].fin === 'parti') { parti++; assert.equal(A.acheter(p2, a), null); }
  } assert.ok(baisse > 500, `${baisse}`); assert.ok(parti > 700, `${parti}`);
  const p = riche(), a = A.annonces(J0)[0]; A.offrir(p, a, a.prix); const v = p.cash; assert.ok(A.acheter(p, a)); assert.equal(p.cash, v - A.prixDe(p, a)); assert.equal(A.acheter(p, a), null, 'une seule fois');
});
test('vente : records, formules et réglages ne gardent pas une voiture partie', () => {
  const p = riche(), c = A.commander(p, 'clea'), id = c.id; A.brancher(p, null); M.putRecord(p, { track: 'port', car: id, laps: 3, tuned: false }, { best: 30, time: 95, name: 'Moi' }); M.putRecord(p, { track: 'port', car: 'clea', laps: 3, tuned: false }, { best: 31, time: 96, name: 'Moi' });
  p.mixes = [{ id: 'x', name: 'x', mix: cleanMix({ ...defMix(), car: id }), best: null, n: 0, t: 0 }]; assert.equal(p.mixes[0].mix.car, id); p.champ = { car: id }; assert.equal(A.engagee(p, id), true); assert.equal(A.vendre(p, id), 0); p.champ = null; assert.ok(A.vendre(p, id) > 0); assert.equal(p.mixes[0].mix.car, 'clea'); assert.deepEqual(Object.keys(p.rec), ['port|n|clea|o']); assert.ok(p.gone[id]); A.brancher(p, null); assert.equal(racerById(id), undefined);
});
test('places comptées : douze voitures, quarante pièces', () => {
  const p = riche(); for (let i = 0; i < 20; i++) A.commander(p, 'deuche'); assert.equal(p.cars.length, A.PLACES_GARAGE); const v = p.cash; assert.equal(A.commander(p, 'deuche'), null); assert.equal(p.cash, v); for (let i = 0; i < 60; i++) A.monterNeuf(p, p.cars[0].id, 'moteur', i % 2 ? 'clea' : 'rs'); assert.ok(p.stock.length <= A.PLACES_STOCK);
});
test('une sauvegarde abîmée est nettoyée, une saine revient identique', () => {
  const p = riche(5e5), c = A.commander(p, 'taureau', false, { c1: '#112233', c2: '#ffffff', pat: 'flammes', num: 0, jante: '#d8b24a', neon: '#29e0ff', plaque: 'jeje 01!', st: [{ k: 'crane', z: 'flancs', c: '#ffffff', t: 9, d: -9 }, { k: 'inconnu', z: 'toit' }] }); assert.equal(c.look.plaque, 'JEJE 01'); assert.equal(c.look.num, 0); assert.equal(c.look.st.length, 1); assert.equal(c.look.st[0].t, 1.6); A.monterNeuf(p, c.id, 'aile', 'aileron');
  const s = M.sanitizePro(copie(p)); assert.deepEqual(s.cars, copie(p.cars)); assert.equal(s.cash, p.cash);
  const x = M.sanitizePro({ ...copie(p), cars: [null, 3, { id: 'g-a', m: 'inconnue' }, { id: 'x', m: 'clea' }, { id: 'g-b', m: 'clea', p: { moteur: ['zzz', 1], roues: 'non' }, tole: 'NaN', look: 5, name: 12 }, { id: 'g-b', m: 'rs' }], stock: [{ s: 'moteur', k: 'rs', u: 7 }, { s: 'x' }, null], nego: { j1: { n: 2 }, ['w' + A.semaineDe(A.jourDe()) + '-1']: { n: 99, fin: 'zut', vendu: 1 }, zzz: 4 }, champ: { car: 'g-b', places: ['monza'], field: [], results: [], round: 0 } });
  assert.deepEqual(x.cars.map((q) => q.id), ['g-b']); assert.equal(A.roulante(x.cars[0]), false); assert.equal(x.champ, null, 'pas de championnat avec une voiture sur cales'); assert.equal(x.stock.length, 1); assert.equal(x.stock[0].u, 1); assert.equal(Object.keys(x.nego).length, 1);
  const vieux = copie(M.newPro()); delete vieux.cars; delete vieux.stock; delete vieux.nego; const v = M.sanitizePro(vieux); assert.deepEqual([v.cars, v.stock, v.nego], [[], [], {}]);
});
test('deux appareils : les garages se réunissent, une voiture vendue ne revient pas', () => {
  const p = riche(), a = A.commander(p, 'clea'), b = A.commander(p, 'rs'), q = copie(p); A.vendre(p, a.id); const n = A.commander(q, 'orage'); q.cars.find((c) => c.id === b.id).name = 'Vieille'; const m = mergePro(p, q).cars.map((c) => c.id); assert.equal(m.includes(a.id), false); assert.ok(m.includes(b.id) && m.includes(n.id)); assert.equal(new Set(m).size, m.length);
});
test('de la carrière vers les primes, jamais l\'inverse', () => {
  const p = riche(1000), c = { cash: 5000 }; assert.equal(A.virer(c, p, 2000), 2000); assert.deepEqual([c.cash, p.cash], [3000, 3000]); assert.equal(A.virer(c, p, 99999), 3000); assert.equal(A.virer(c, p, 50), 0); assert.equal(A.virer(c, p, -500), 0); assert.equal(A.virer(null, p, 10), 0); assert.deepEqual([c.cash, p.cash], [0, 6000]);
});
test('la voiture de carrière sert ailleurs, sa peinture ne change rien à la course', () => {
  const c = C.newCareer({ name: 'Moi', color: '#112233', color2: '#ffffff', pattern: 'uni', num: 4 }), p = riche(); const a = copie(C.mySetup(c)); c.look = C.decor(A.cleanLook({ jante: '#d8b24a', neon: '#29e0ff', plaque: 'ABC' })); const b = copie(C.mySetup(c)); delete a.look; delete b.look; assert.deepEqual(a, b); assert.equal(C.sanitize(copie(c)).look.plaque, 'ABC'); A.brancher(p, c); const r = racerById('c-' + c.car); assert.ok(r.carriere); assert.equal(r.look.plaque, 'ABC'); const v0 = raceStats(r, {}, true).acc; c.up.engine = 3; A.brancher(p, c); assert.ok(raceStats(racerById('c-' + c.car), {}, true).acc > v0);
});
test('championnat au garage : le peloton suit la voiture, et une pièce de plus se sent', () => {
  const p = riche(), c = A.commander(p, 'clea'); A.brancher(p, null); const o = { track: 'monza', car: c.id, laps: 3, size: 8, mixed: false, seed: 5 }, L = M.pureField(p, { ...o, kind: 'gp' }), moi = raceStats(racerById(c.id), {}, true), m = L.reduce((s, e) => s + e.stats.acc, 0) / L.length; assert.ok(m / moi.acc > 0.7 && m / moi.acc < 1.35, `${m / moi.acc}`);
});
test('une voiture du garage se range dans n\'importe quelle partie armée', () => {
  const p = riche(), c = A.commander(p, 'deuche'); A.monterNeuf(p, c.id, 'moteur', 'rs'); A.brancher(p, null); const m = cleanMix({ ...defMix(), car: c.id }); assert.equal(m.car, c.id); const B = buildMix(m, !!placeById(m.place).big, { name: 'Moi', color: '#f00000', color2: '#ffffff', pattern: 'uni', num: 7 }, 3); assert.equal(B.E.find((e) => e.isPlayer).car.id, c.id); assert.equal(cleanMix({ ...defMix(), car: 'g-partie' }).car === 'g-partie', false);
});
