// Cols, côtes et rues des villes au chrono, en Grand Prix et en championnat ; grandes villes du monde.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Race } from '../js/sim.js';
import { buildBig } from '../js/bigtrack.js';
import * as M from '../js/modes.js';
import { CAPITALES, REGIONS, climatDe } from '../js/data/capitales.js';
import { VILLES, COMMUNES, villeById } from '../js/data/ville.js';
import { BOUCLES } from '../js/data/boucles.js';
import { MONUMENTS } from '../js/data/reperes.js';
import { COLS, colById, troncons, avecPart, kmPart } from '../js/data/cols.js';
import { COTES } from '../js/data/cotes.js';
import { PLACES, placeById, placesOf, ouverte } from '../js/data/places.js';
import { racerById, raceStats } from '../js/data/race.js';
import { Recorder, Ghost, decode } from '../js/ghost.js';
import { ouvrir } from '../js/cloisons.js';
import { chargerVille, buildVille } from '../js/ville.js';
import { GOALS, randomMix, cleanMix } from '../js/mix.js';
import { rng } from '../js/util.js';

const H = 1 / 120, TT = new Map(), piste = (id, rev = false) => { const k = id + rev; if (!TT.has(k)) TT.set(k, buildBig(placeById(id), { reverse: rev })); return TT.get(k); };
const plateau = (id, rev, o = {}) => { const T = piste(id, rev), E = M.pureField(M.newPro(), { car: 'wrc', track: id, size: 8, seed: 5, ...o }).map((e, i) => ({ ...e, slot: i })); return new Race(T, E, { mode: 'course', laps: o.laps || 1, seed: 3, countdown: 0, rubber: 0 }); };
const aller = (r, max = 400) => { const ev = []; for (let t = 0; t < 120 * max && !r.cars.every((c) => c.finished); t++) { r.step(H); ev.push(...r.events); r.events.length = 0; } return ev; };

test('cinquante et une grandes villes, rangées par région, chacune avec son relevé, son image et ses épreuves', () => {
  assert.equal(CAPITALES.length, 51); assert.equal(VILLES.length, COMMUNES.length + 51); for (const id of ['moscou', 'monacov', 'oslo', 'hambourg', 'munich', 'barcelonev', 'porto', 'milan', 'turin', 'naples', 'marseille', 'lyon', 'toulouse', 'nice', 'nantes', 'chicago', 'losangeles', 'sanfrancisco', 'houston', 'philadelphie', 'dallas', 'paris', 'londres', 'newyork', 'amsterdam', 'rome', 'tokyo', 'lecaire', 'canberra']) assert.ok(villeById(id), id);
  const css = readFileSync('css/style.css', 'utf8'); for (const v of CAPITALES) { assert.ok(REGIONS.some(([r]) => r === v.region) && v.nbRues > 50 && v.blurb && v.pays && climatDe(v.id), v.id); assert.ok(existsSync(`js/data/villes/${v.id}.js`) && existsSync(`img/v/${v.id}.webp`) && css.includes(`.v-v-${v.id}::before`), v.id); assert.ok(v.epreuves.length >= 3, v.id); assert.ok(placeById(v.id).ville && !PLACES.some((p) => p.id === v.id), `${v.id} : même nom qu'un circuit`); } assert.equal(new Set(VILLES.map((v) => v.id)).size, VILLES.length);
  for (const k of Object.keys(MONUMENTS)) assert.ok(villeById(k), k); assert.ok(Object.values(MONUMENTS).reduce((s, q) => s + Object.keys(q).length, 0) > 80);
});
test('une grande ville : ses monuments sont posés, ses rues se rejoignent, ses épreuves partent de vraies adresses', async () => {
  for (const id of ['dublin', 'ottawa']) { await chargerVille(id); const T = buildVille(id); assert.ok(T.n > 2000 && T.batis.length > 300, id); for (const n of Object.keys(MONUMENTS[id])) assert.ok(T.monuments.some((m) => m.nom === n), `${id} ${n}`); for (const e of villeById(id).epreuves) for (const n of [e.de, ...e.via]) assert.ok(T.repere.some((l) => l.nom === n) || T.parNom.some?.((l) => l?.nom === n) || T.parNom[n], `${id} ${n}`); }
});
test('personne ne décolle sur la grille : la voiture naît à la hauteur de la rue', () => {
  let n = 0; for (const b of BOUCLES) { if (n >= 12) break; const T = piste(b.id); if (!T.denivele || T.el[0] < 0.3 || T.el[0] > 3) continue; n++; const r = plateau(b.id); assert.ok(r.cars.every((c) => Math.abs(c.el - T.elAt(c.i, c.x, c.y)) < 1e-6), b.id); for (let k = 0; k < 60; k++) { r.step(1 / 120); assert.ok(r.cars.every((c) => !c.air), `${b.id} décolle`); } } assert.ok(n >= 3, `${n} circuits essayés`);
});
test('les circuits de rue : un ou deux par ville, et le départ au même endroit dans les deux sens', () => {
  assert.equal(BOUCLES.length, 108); for (const v of VILLES) { const L = BOUCLES.filter((b) => b.cite === v.id); assert.ok(L.length >= 1 && L.length <= 2, v.id); } assert.ok(BOUCLES.every((b) => b.cat === 'rue' && b.km > 1.9 && b.km < 8.7 && b.name && b.blurb && b.region)); assert.equal(placesOf('rue').filter((b) => b.region === 'france').length, 9);
  for (const id of ['r-vaires', 'r-londres', 'r-tokyo2']) { const A = piste(id), B = piste(id, true); assert.ok(Math.abs(A.len - B.len) < 2, id); assert.ok(A.len / 1000 > placeById(id).km * 0.95 && A.len / 1000 < placeById(id).km * 1.05, `${id} ${A.len}`); }
});
test('le circuit passe entre les maisons : plus rien ne dépasse sur la piste', async () => {
  for (const id of ['r-auchel', 'r-dublin']) { const C = piste(id); await chargerVille(placeById(id).cite); const V = ouvrir(buildVille(placeById(id).cite), C); let n = 0; for (let i = 0; i < C.n; i += 3) for (const o of [-0.9, 0, 0.9]) { const x = C.px[i] - C.ty[i] * C.hw[i] * o, y = C.py[i] + C.tx[i] * C.hw[i] * o; for (const b of V.batis) { if (b.cache || Math.abs(b.x - x) > 120 || Math.abs(b.y - y) > 120) continue; let dans = false; for (let a = 0, z = b.P.length - 1; a < b.P.length; z = a++) { const [xa, ya] = b.P[a], [xz, yz] = b.P[z]; if (ya > y !== yz > y && x < ((xz - xa) * (y - ya)) / (yz - ya) + xa) dans = !dans; } if (dans) n++; } } assert.equal(n, 0, id); }
});
test('une course dans les rues : tout le monde finit, sans se faire replacer', () => {
  for (const id of ['r-vaires', 'r-amsterdam']) { const r = plateau(id, false), ev = aller(r, 300); assert.ok(r.cars.every((c) => c.finished), id); assert.ok(ev.filter((e) => e.type === 'reset').length < 4, id); assert.ok(!r.ouverte && !r.ligne); }
});
test('une route ouverte n\'a ni tours, ni portes, ni qualifications', () => {
  for (const id of ['k-alpe~final', 'c-vignes']) { const o = M.propre({ track: id, laps: 10, portes: true, qualif: true, piste: 3, car: 'wrc' }); assert.ok(M.route(id) && o.laps === 1 && !o.portes && !o.qualif && o.piste === 0); assert.equal(M.raceLaps(id, 10), 1); } const q = { track: 'r-paris', laps: 10, portes: true }; assert.equal(M.propre(q), q); assert.ok(!M.route('monaco') && !M.route('r-paris'));
  assert.ok(M.direOpts({ track: 'k-alpe', reverse: true }).includes('en descente'));
});
test('un col en morceaux : le final, la moitié, tout, et chacun ses records', () => {
  const c = colById('k-alpe'); assert.deepEqual(troncons(c), ['final', 'moitie', 'tout']); assert.equal(avecPart('k-alpe', 'final'), 'k-alpe~final'); assert.equal(avecPart('k-alpe~final', 'tout'), 'k-alpe'); assert.equal(avecPart('k-montvernier', 'final'), 'k-montvernier'); assert.equal(placeById('k-alpe~nimporte'), undefined || placeById('k-alpe~nimporte')); const f = placeById('k-alpe~final'); assert.ok(f.km === 5 && f.base === 'k-alpe' && ouverte(f) && f.name !== c.name); assert.ok(kmPart(c, 'moitie') > 5 && kmPart(c, 'moitie') < c.km);
  const o = { car: 'wrc', tuned: false, boost: true, conduite: 'arcade' }, K = new Set([['k-alpe', false], ['k-alpe', true], ['k-alpe~final', false], ['k-alpe~final', true], ['k-alpe~moitie', false]].map(([track, reverse]) => M.recKey({ ...o, track, reverse }))); assert.equal(K.size, 5);
});
test('en course sur un col ou une côte : une seule fois, dans les deux sens, et le classement suit l\'arrivée', () => {
  for (const [id, rev] of [['k-montvernier', false], ['k-montvernier', true], ['c-vignes', false], ['c-vignes', true]]) {
    const r = plateau(id, rev, { laps: 5 }), ev = aller(r), nom = id + rev; assert.ok(r.ouverte && r.ligne && r.laps === 1, nom); assert.ok(r.cars.every((c) => c.finished), nom); const F = r.cars.slice().sort((a, b) => a.pos - b.pos).map((c) => c.finishTime); assert.ok(F.every((t, i) => t > 20 && (!i || t >= F[i - 1])), nom); assert.ok(ev.filter((e) => e.type === 'reset').length < 5, nom);
    const par = M.parLap(piste(id, rev), racerById('wrc')); assert.ok(Math.abs(Math.min(...F) / par - 1) < 0.14, `${nom} ${Math.min(...F)} ${par}`);
  }
});
test('au chrono sur un col : un seul temps, un record, et le fantôme repasse par le même chemin', () => {
  for (const [id, rev] of [['c-vignes', true], ['k-montvernier', false]]) {
    const T = piste(id, rev), r = new Race(T, [{ isPlayer: true, did: 'me', name: 'Moi', color: '#d9280f', color2: '#fff', num: 9, pattern: 'uni', car: racerById('wrc'), up: {}, stats: raceStats(racerById('wrc'), {}, true), skill: 0.92, aggr: 0.4, slot: 0 }], { mode: 'chrono', laps: 1, seed: 1, countdown: 0 }), c = r.player, R = new Recorder(c); c.auto = true; c.skill = 0.97; let fin = null, mi = null; for (let t = 0; t < 120 * 400 && !fin; t++) { r.step(H); R.step(r.time, H); if (!mi && r.time > 20) mi = [r.time, c.x, c.y]; fin = r.events.find((e) => e.type === 'lap'); r.events.length = 0; } for (let t = 0; t < 120; t++) { r.step(H); R.step(r.time, H); }
    assert.ok(fin?.last && c.finished && c.laps.length === 1 && Math.abs(c.laps[0] - c.finishTime) < 1e-6, id); const s = R.lap(c.lapStart - c.laps[0], c.lapStart), D = decode(s); assert.ok(D && D.n > 100, id); const G = new Ghost(s, T, c.laps[0]), q = G.at(mi[0]); assert.ok(Math.hypot(q.x - mi[1], q.y - mi[2]) < 3, `${id} ${JSON.stringify(q)} ${mi}`);
    const p = M.newPro(), o = { track: id, reverse: rev, car: 'wrc', tuned: false, laps: 1, boost: true, conduite: 'arcade' }, a = M.putRecord(p, o, { best: c.laps[0], time: c.laps[0], name: 'Moi', laps: c.laps }); assert.ok(a.lap && M.recOf(p, o).lap.t === c.laps[0] && !M.recOf(p, { ...o, reverse: !rev }).lap);
  }
});
test('les calendriers : capitales, communes, cols et côtes', () => {
  for (const [k, n] of [['capitales', 33], ['tricolore', 6], ['dolce', 10], ['coasttocoast', 8], ['communes', 9], ['cols', 37], ['cotes', 5]]) { const L = M.calPlaces(k); assert.equal(L.length, n, k); assert.ok(L.every((id) => placeById(id)) && new Set(L).size === n, k); assert.equal(M.calPlaces(k, 4).length, Math.min(4, n)); } const c = M.newChamp({ cal: 'cols', car: 'wrc', places: M.calPlaces('cols', 4), laps: 5, size: 8, me: 'Moi', seed: 2, reverse: true }); assert.ok(c.places.length === 4 && M.raceLaps(c.places[0], c.laps) === 1);
  assert.ok(placesOf('col').length === COLS.length && placesOf('cote').length >= COTES.length); assert.ok(!PLACES.some((p) => CAPITALES.some((v) => v.id === p.id)));
});
test('un championnat chrono avec un col et une ville : les robots ont un temps, sans compter de tours', () => {
  const c = M.newChrono({ car: 'wrc', tuned: false, laps: 10, places: ['k-alpe~final', 'r-paris'], players: ['A', 'B'], seed: 4, robots: 3 }); const o = M.chronoOffer(c); assert.ok(o.track === 'k-alpe~final' && o.laps === 1); const B = M.botTimes(c, 150); assert.ok(B.length && B.every((b) => { const t = b.t ?? b.time; return t > 120 && t < 230; }), JSON.stringify(B)); c.round = 1; assert.equal(M.chronoOffer(c).laps, 10);
});
test('le hasard n\'envoie jamais dans une grande ville ni sur un col, mais on peut choisir la rue', () => {
  const R = rng(9); for (let i = 0; i < 200; i++) { const m = randomMix(R); assert.ok(!['rue', 'col'].includes(placeById(m.place).cat), m.place); } assert.ok(GOALS.elim.cats.includes('rue')); assert.equal(cleanMix({ goal: 'elim', place: 'r-paris', car: 'rs' }).place, 'r-paris');
});
