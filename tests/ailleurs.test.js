// La montagne à l'envers, l'avalanche, la traversée, les jouets, les trajets enregistrés, les saisons et les fêtes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { placeById, placesOf } from '../js/data/places.js';
import { ALL, CAISSES, racerById, raceStats } from '../js/data/race.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { Race } from '../js/sim.js';
import { cleanArcade, cleArcade } from '../js/salle.js';
import { buildGame } from '../js/jeux.js';
import { ARCADE } from '../js/data/arcade.js';
import { polish, crossings } from '../js/trace.js';
import * as J from '../js/trajet.js';
import * as S from '../js/saisons.js';
import * as F from '../js/data/fetes.js';
import * as X from '../js/traversee.js';
import { TRAVERSEES } from '../js/data/traversees.js';
import { buildMonde } from '../js/monde.js';
import { buildMix, cleanMix, defMix, dailyMix, GOALS } from '../js/mix.js';
import { cleanF, mixFete } from '../js/uifete.js';
import { sanitizePro } from '../js/modes.js';

const H = 1 / 120, me = { isPlayer: true, did: 'me', name: 'Moi', color: '#f00', color2: '#fff', pattern: 'uni', num: 1 };
const partie = (j) => { const o = cleanArcade({ ...j }), B = buildGame({ ...o, graine: 7 }, me, 7), d = placeById(B.track), T = (d.big ? buildBig : buildTrack)(d, { reverse: !!B.reverse }); return { o, r: new Race(T, B.E, { seed: 7, countdown: 0.5, ...B.opts, laps: B.laps }) }; };
const rouler = (r, s, fin = () => false) => { r.player.auto = true; for (let i = 0; i < 120 * s && !fin(); i++) { r.step(H); r.events.length = 0; } };
const jour = (m, d) => new Date(2026, m - 1, d, 12);

test('dix engins de plus, avec leur pouvoir et leurs quatre roues', () => {
  for (const id of ['patrouille', 'aeroglisseur', 'motoneige', 'dameuse', 'quad', 'agricole', 'tuktuk', 'golfette', 'fenwick', 'tondeuse']) { const c = racerById(id); assert.ok(c && c.name && c.blurb, id); const s = raceStats(c, {}, false); assert.ok(s.vmax > 12 && s.grip > 10 && s.brk > 10, id); }
  assert.equal(new Set(ALL.map((c) => c.id)).size, ALL.length); assert.equal(CAISSES.length, 5); for (const c of CAISSES) assert.ok(!ALL.includes(c), `${c.id} ne sert qu'à la descente`);
});
test('la caisse à savon descend sans moteur jusqu\'en bas', () => {
  const { r } = partie({ jeu: 'descente', place: 'c-vignes', car: 'cagette', n: 3, lvl: 1 }), P = r.player; assert.ok(P.st.caisse); rouler(r, 200, () => P.finished); assert.ok(P.finished, `au bout de ${r.time.toFixed(0)} s, reste ${(r.track.len - P.prog).toFixed(0)} m`); assert.ok(r.racers.every((c) => c.st.caisse));
});
test('l\'avalanche avale celui qui traîne, et laisse passer celui qui conduit', () => {
  const lent = partie({ jeu: 'avalanche', n: 0, lvl: 1 }).r; for (let i = 0; i < 120 * 60 && !lent.player.dead; i++) { lent.step(H); lent.events.length = 0; } assert.ok(lent.player.dead, 'à l\'arrêt, on est enseveli');
  const { r } = partie({ jeu: 'avalanche', n: 0, lvl: 0 }), P = r.player; rouler(r, 260, () => P.finished || P.dead); assert.ok(P.finished && !P.dead, `pris à ${(100 * P.prog / r.track.len).toFixed(0)} %`); assert.ok(r.rules.game.final > 0);
});
test('un jouet à ressort ralentit sans clé, et repart avec', () => {
  const { r, o } = partie({ jeu: 'jouet', place: 'j-carton', n: 5, lvl: 1 }), P = r.player, G = r.rules.game; rouler(r, 12); assert.ok(P.ressort < 1); assert.ok(r.pickups.some((p) => p.kind === 'cle')); P.ressort = 0; G.step(H); assert.ok(P.kx[0] < 0.8, 'à plat, il se traîne'); const cle = r.pickups.find((p) => p.kind === 'cle'); G.take(cle, P); assert.ok(P.ressort > 0.5); G.step(H); assert.ok(P.kx[0] > 0.9);
  assert.equal(placesOf('jouet').length, 4); assert.notEqual(cleArcade(o), cleArcade({ ...o, ressort: false }), 'des records à part');
});
test('les traversées mènent d\'un relais à l\'autre, et les records se rangent', () => {
  const T = buildMonde(); for (const t of TRAVERSEES) { const E = X.etapesT(T, t.id); assert.equal(E.length, t.R.length - 1, t.id); assert.ok(E.every((e) => e.len > 200 && e.L.length > 10), t.id); for (const n of t.R) assert.ok(X.nomRelais(n) && X.nomRelais(n) !== n, n); }
  const st = raceStats(racerById('mistral'), {}, false), rapide = X.refT(T, 'est', { ...st, vmax: st.vmax * 1.4, acc: st.acc * 1.4, grip: st.grip * 1.3 }), normal = X.refT(T, 'est', st); assert.ok(rapide.reduce((a, b) => a + b) < normal.reduce((a, b) => a + b), 'une voiture rapide a moins de temps');
  const R = {}, run = { id: 'est', lvl: 1, ok: true, t: 200, av: 5, m: 1, froles: 3 }; assert.ok(X.noterT(R, run).record); assert.ok(!X.noterT(R, { ...run, t: 220 }).record); assert.equal(R['est/1'].t, 200); assert.equal(R['est/1'].n, 2); assert.deepEqual(X.cleanTraversees({ 'x/1': { n: 1 }, 'est/9': { n: 1 } }), {}); assert.deepEqual(Object.keys(X.cleanTraversees(R)), ['est/1']);
});
const gpx = (P) => `<?xml version="1.0"?><gpx><trk><name>La boucle &amp; retour</name><trkseg>${P.map(([a, b]) => `<trkpt lat="${a}" lon="${b}"><ele>10</ele></trkpt>`).join('')}</trkseg></trk></gpx>`;
const rond = (n = 90, k = 0.02) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283, q = 1 + 0.35 * Math.sin(3 * a); return [48 + k * q * Math.sin(a), 2 + k * 1.5 * q * Math.cos(a)]; });
test('un trajet enregistré devient un circuit valable', () => {
  for (const [nom, P] of [['boucle', rond()], ['aller simple', Array.from({ length: 80 }, (_, i) => [48 + i * 0.0006, 2 + 0.004 * Math.sin(i / 7)])], ['huit', Array.from({ length: 120 }, (_, i) => { const a = (i / 120) * 6.283; return [48 + 0.012 * Math.sin(2 * a), 2 + 0.03 * Math.sin(a)]; })]]) {
    const t = J.lireTrajet(gpx(P)); assert.ok(!t.err, nom); assert.equal(t.nom, 'La boucle & retour'); assert.ok(t.m > 1000, nom); const c = J.versCircuit(t, { long: J.parDefaut(t.m), route: 'normal', sens: 1 }); assert.ok(!c.faute, `${nom} : ${c.faute}`); assert.equal(crossings(c.P).length, 0, nom);
  }
  assert.ok(J.lireTrajet('').err && J.lireTrajet('bonjour').err && J.lireTrajet(gpx([[48, 2], [48.0001, 2]])).err); for (const e of [J.lireTrajet('').err, J.lireTrajet('bonjour').err]) assert.ok(J.ERREURS[e]);
  const L = J.lireTrajet(rond().map((p) => p.join(', ')).join('\n')), G = J.lireTrajet(JSON.stringify({ type: 'LineString', coordinates: rond().map(([a, b]) => [b, a]) })); assert.ok(!L.err && !G.err); assert.ok(Math.abs(L.m - G.m) < G.m * 0.03, 'les deux formats disent la même chose'); void polish;
  assert.ok(!JSON.stringify(J.versCircuit(L, { long: 3000, route: 'normal', sens: 1 }).P).includes('48.0'), 'aucune position ne reste');
});
test('le calendrier des saisons et des fêtes', () => {
  assert.deepEqual([1, 4, 7, 10, 12].map((m) => S.saisonDe(jour(m, 15))), ['hiver', 'printemps', 'ete', 'automne', 'hiver']);
  for (const [m, d, f] of [[10, 31, 'halloween'], [11, 3, null], [12, 25, 'noel'], [12, 31, 'artifice'], [1, 1, 'artifice'], [1, 2, 'noel'], [4, 1, 'avril'], [4, 2, null], [7, 14, 'artifice'], [8, 15, null]]) assert.equal(S.feteDe(jour(m, d)), f, `${d}/${m}`);
  assert.deepEqual(S.airDuTemps({}, jour(12, 24)), { saison: 'hiver', fete: 'noel' }); assert.deepEqual(S.airDuTemps({ saison: 'non', fete: 'non' }, jour(12, 24)), { saison: null, fete: null }); assert.deepEqual(S.airDuTemps({ fete: 'halloween' }, jour(6, 1)), { saison: 'automne', fete: 'halloween' }); assert.deepEqual(S.airDuTemps({}, jour(6, 1), { fete: 'noel', saison: 'hiver' }), { saison: 'hiver', fete: 'noel' });
  assert.equal(S.saisonIci(placeById('tenere'), 'hiver'), null, 'pas de neige au désert'); assert.equal(S.saisonIci(placeById('spa'), 'hiver'), 'hiver'); assert.equal(S.cleanSaison('x'), 'date'); assert.equal(S.cleanFete('x'), 'date');
});
test('huit courses de fête, toutes jouables, et des chapeaux qui se gagnent', () => {
  assert.equal(F.COURSES_FETE.length, 8); for (const k of Object.keys(S.FETES)) assert.equal(F.COURSES_FETE.filter((c) => c.fete === k).length, 2, k);
  for (const c of F.COURSES_FETE) { const m = mixFete({ id: c.id, car: 'mistral', lvl: 1, boost: true }); assert.ok(GOALS[m.goal].cats.includes(placeById(m.place).cat), c.id); for (const [k, v] of Object.entries(c.mix)) assert.deepEqual(m[k], v, `${c.id} : la règle ${k} est refusée par la fabrique`); const d = placeById(m.place), B = buildMix(m, !!d.big, me, 5), r = new Race((d.big ? buildBig : buildTrack)(d), B.E, { seed: 5, ...B.opts }); rouler(r, 12); assert.ok(r.time > 5 && r.player, c.id); }
  const g = {}; assert.ok(!F.chapeauGagne(g, 'noel')); g.tournee = 1; assert.ok(!F.chapeauGagne(g, 'noel')); g.glissade = 1; assert.ok(F.chapeauGagne(g, 'noel')); assert.equal(F.cleanChapeau('noel', g), 'noel'); assert.equal(F.cleanChapeau('avril', g), ''); const p = sanitizePro({ fetes: { ...g, faux: 1 }, chapeau: 'noel' }); assert.deepEqual(p.fetes, g); assert.equal(p.chapeau, 'noel'); assert.equal(cleanF({ id: 'x', car: 'zz', lvl: 9 }).lvl, 1);
});
test('le défi du jour d\'avant les nouveaux engins ne change pas', () => { const a = dailyMix('2026-11-05'), b = dailyMix('2026-11-05'); assert.deepEqual(a, b); assert.ok(!racerById(a.car).recent); for (let d = 1; d < 29; d++) assert.ok(!racerById(dailyMix(`2026-12-${String(d).padStart(2, '0')}`).car).recent); void cleanMix; void defMix; });
