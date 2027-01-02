// Les épreuves qui se jouent en championnat ou en tournoi, en plus du contre-la-montre : comment les lancer, les mesurer, les dire.
// Rien ici ne touche à l'écran. Les règles des coupes vivent dans coupe.js.
import { racerById, fightStats } from './data/race.js';
import { placeById } from './data/places.js';
import { COTES, coteById } from './data/cotes.js';
import { EXOS, exoById } from './data/adresse.js';
import { exoPar, exoMedals } from './games.js';
import { SPORTS, medGolf } from './data/sports.js';
import { LONGUEURS } from './accel.js';
import { buildGame } from './jeux.js';
import { PREPA, tableCote } from './pilotage.js';
import { PLAYER_TINTS, pilotesC } from './modes.js';
import { ouvrirT, saine, connu, lieuC, passants, matchC } from './coupe.js';
import { rng, clamp, fmtTime } from './util.js';
import { colById, rivaux } from './grandscols.js';
import { feuille } from './grimpe.js';

const S = (k, o) => ({ nom: SPORTS[k].nom, opts: { ...SPORTS[k].opts }, def: { ...SPORTS[k].def }, ...o }), virg = (v, n) => v.toFixed(n).replace('.', ',');
// haut : le plus grand gagne. lieu : ce qui change d'une manche à l'autre. duel : les deux adversaires jouent la même partie, l'un contre l'autre.
export const DISC = {
  derive: { nom: 'Dérapage', car: 'route8', haut: true, u: 'point', lieu: 'place', depart: ['port', 'neon', 'remparts'], opts: { tours: ['Tours notés', [[1, '1'], [2, '2'], [3, '3']]] }, def: { tours: 1 }, total: 'Points de glisse', dit: 'Le plus de points en travers.' },
  cote: { nom: 'Course de côte', car: 'groupeb', prec: 100, pen: 60, lieu: 'place', depart: COTES.slice(0, 3).map((c) => c.id), opts: { boost: ['Nitro', [[true, 'Autorisée'], [false, 'Interdite']]] }, def: { boost: true }, total: 'Temps cumulé', dit: 'Une montée chacun, contre la montre.' },
  cols: { nom: 'Grands cols', car: 'wrc', prec: 100, pen: 60, lieu: 'place', depart: ['k-alpe', 'k-stelvio', 'k-angliru'], opts: { sens: ['Sens', [['monte', 'Montée'], ['descend', 'Descente']]], part: ['Longueur', [['final', 'Le final'], ['moitie', 'La moitié'], ['tout', 'Tout le col']]], chute: ['Ravins', [['oui', 'On peut tomber'], ['non', 'Murets partout']]], boost: ['Nitro', [[true, 'Autorisée'], [false, 'Interdite']]] }, def: { sens: 'monte', part: 'final', chute: 'oui', boost: true }, total: 'Temps cumulé', dit: 'Une montée ou une descente chacun, sur les vraies routes du Tour.' },
  accel: { nom: 'Accélération', car: 'gt9', prec: 1000, pen: 10, opts: { dist: ['Distance', Object.entries(LONGUEURS).map(([d, n]) => [+d, n])], auto: ['Boîte de vitesses', [[false, 'À la main'], [true, 'Automatique']]] }, def: { dist: 300, auto: false }, total: 'Temps cumulé', dit: 'Un départ, une ligne droite. Un faux départ, et le passage est perdu.' },
  adresse: { nom: 'Parcours d\'adresse', car: 'berlinette', prec: 100, pen: 30, lieu: 'exo', depart: ['slalom', 'freinage', 'demitour'], opts: {}, def: {}, total: 'Temps cumulé', dit: 'Un cône couché coûte deux secondes.' },
  quilles: { nom: 'Bowling', car: 'taureau', haut: true, u: 'point', opts: { carreaux: ['Partie', [[3, '3 carreaux'], [5, '5 carreaux'], [10, '10 carreaux']]] }, def: { carreaux: 3 }, total: 'Total des quilles', dit: 'Le plus de quilles couchées.' },
  golf: S('golf', { car: 'golfette', prec: 1, pen: 10, u: 'coup', def: { trous: 3 }, total: 'Total des coups', dit: 'Le moins de coups.' }),
  tir: S('tir', { car: 'mistral', haut: true, u: 'point', total: 'Total des points', dit: 'Trois passages, quatorze balles à chaque fois.' }),
  flipper: S('flipper', { car: 'mistral', haut: true, u: 'point', total: 'Total des points', dit: 'La bille, c\'est toi.' }),
  briques: S('briques', { car: 'mistral', haut: true, u: 'point', total: 'Total des points', dit: 'Le mur d\'épaves, et le pare-chocs pour raquette.' }),
  tirs: S('tirs', { car: 'puce', haut: true, u: 'but', duel: true, dit: 'L\'un tire, l\'autre garde, puis on échange.' }),
  petanque: S('petanque', { car: 'mistral', haut: true, u: 'point', duel: true, dit: 'Tête à tête, au plus près du cochonnet.' }),
  curling: S('curling', { car: 'mistral', haut: true, u: 'point', duel: true, dit: 'Tête à tête, au plus près du centre.' }),
  billard: S('billard', { car: 'mistral', haut: true, u: 'point', duel: true, opts: {}, def: { contre: 'robot' }, dit: 'Une bille, un point. La noire en vaut deux.' }),
  froussard: S('froussard', { car: 'mistral', haut: true, u: 'point', duel: true, dit: 'Le dernier à freiner, sans finir à l\'eau.' }),
};
export const DISCS = Object.keys(DISC), RONDES = [1, 2, 3, 4, 5, 6, 8];
const nomme = { place: (id) => (coteById(id) || placeById(id))?.name, exo: (id) => exoById(id)?.name };
export const lieuBonD = (jeu, id) => { const D = DISC[jeu]; if (!D.lieu) return true; if (D.lieu === 'exo') return !!exoById(id); if (jeu === 'cote') return !!coteById(id); if (jeu === 'cols') return !!colById(id) && !id.includes('~'); const p = placeById(id); return !!p && !p.arena && !p.montagne && !['cote', 'kart', 'elec', 'arene'].includes(p.cat); };
export const nomLieu = (c, k = c.round) => { const D = DISC[c.jeu.jeu], id = lieuC(c, k); return D.lieu ? nomme[D.lieu](id) || D.nom : `Manche ${k + 1}`; };
export function cleanOpts(jeu, o) { const D = DISC[jeu], r = {}; for (const [k, [, L]] of Object.entries(D.opts)) r[k] = L.some(([v]) => v === o?.[k]) ? o[k] : D.def[k] ?? L[0][0]; return { ...D.def, ...r }; }

// J : [{ name, tint }]. `tours` : les circuits de chaque tour d'un tournoi ; rien pour un championnat
export function newCoupe({ jeu, car, opts, players, places = [], tours = null, robots = 0, seed = 1 }) {
  const D = DISC[jeu], R = rng(seed), L = players.map((n, i) => ({ name: String(n).trim().slice(0, 14) || `Joueur ${i + 1}`, tint: PLAYER_TINTS[i % 16] }));
  const c = { v: 1, jeu: { jeu, car: racerById(car) ? car : D.car, ...cleanOpts(jeu, opts) }, ...(D.haut ? { haut: true } : {}), ...(D.duel ? { duel: true } : {}), prec: D.prec || 1, pen: D.pen || 0, places: places.slice(), round: 0, turn: 0, ord: 0, tirage: 1, players: L, bots: D.duel ? [] : pilotesC(R, robots), results: [], seed, t: Date.now() }; return tours ? ouvrirT(c, tours) : c;
}
// de quoi lancer le passage : { offre, E, opts }. En duel, les deux noms partent ensemble
export function monterD(c, me, seed) {
  const D = DISC[c.jeu.jeu], noms = c.duel ? duellistes(c).map((i) => c.players[i].name) : [me.name], j = { ...c.jeu, names: noms, ...(D.lieu ? { [D.lieu]: lieuC(c) } : {}), ...(c.jeu.jeu === 'accel' ? { but: 'essai' } : {}), ...(c.jeu.jeu === 'cote' ? { essai: true, table: [] } : {}), ...(c.jeu.jeu === 'cols' ? { lvl: 1, adv: 'chrono', meteo: 'beau', carbu: 1, pneus: 'route', table: [] } : {}) }, B = buildGame(j, me, seed);
  return { offre: { kind: 'jeu', track: B.track, reverse: !!B.reverse, laps: B.laps || 1, jeu: j, nuit: B.nuit, x: {} }, E: B.E, opts: B.opts };
}
export function duellistes(c) { const M = matchC(c), a = passants(c)[0]; return [a, M.a === a ? M.b : M.a]; }
// ce que le passage a donné : [[joueur, mesure ou rien]…]
export function mesurerD(c, r) {
  const g = r.rules?.game, d = r.rules?.done, k = c.jeu.jeu, i = passants(c)[c.turn]; if (c.duel) { const P = duellistes(c), T = d && !r.player.gone ? g.table() : null; return P.map((q, n) => [q, T ? T.find((e) => e.i === n)?.total ?? null : null]); } if (r.player.gone) return [[i, null]];
  return [[i, k === 'accel' ? g.meilleur || null : k === 'cote' ? g.runs[0]?.t || null : k === 'cols' ? (g.perdu ? null : g.fini) : k === 'adresse' ? (d?.win ? g.total : null) : d ? g.table()[0].total : null]];
}
// ce qui serait très bien, et ce qui serait faible, ici et avec cet engin : de quoi faire jouer les pilotes artificiels
export function repere(c, r) {
  const j = c.jeu, car = racerById(j.car), g = r.rules.game, elan = (q, d) => { const s = fightStats(racerById(q), PREPA); let v = 0, x = 0, t = 0; while (x < d && t < 60) { v += s.acc * Math.max(0.05, 1 - v / s.vmax) * 0.02; x += v * 0.02; t += 0.02; } return t; };
  switch (j.jeu) {
    case 'derive': return [g.par, g.par * 0.2]; case 'cote': { const T = tableCote(r.track, car, { place: lieuC(c), lvl: 1 }, c.seed + c.round).map((e) => e.t); return [Math.min(...T), Math.max(...T) * 1.08]; }
    case 'cols': { const T = feuille(r.track, rivaux(car, 9, 1, c.seed + c.round), c.seed + c.round, 'beau', 1, r.player.st).map((e) => e.t); return [Math.min(...T), Math.max(...T) * 1.08]; }
    case 'accel': { const t = (7.7 * elan(j.car, j.dist)) / elan('gt9', 300); return [t, t * 1.3]; } case 'adresse': { const M = exoMedals(exoPar(exoById(lieuC(c)), r.player.st, r.player.car)); return [M[0], M[2] * 1.35]; }
    case 'quilles': return [13 * j.carreaux, 4 * j.carreaux]; case 'golf': { const M = medGolf(j.trous); return [M[0], M[2] + j.trous]; } case 'tir': return [3200, 900]; case 'briques': return [SPORTS.briques.med[1] * (j.balles === 5 ? 1.7 : 1), 2500]; default: return [SPORTS.flipper.med[0] * (j.billes === 5 ? 1.7 : 1), 1500];
  }
}
export const mesureD = (c, k, b, R) => { const [or, bas] = connu(c, c.reps, k) || [c.haut ? 100 : 60, c.haut ? 20 : 90], q = clamp(0.25 + ((b.skill - 0.74) / 0.23) * 0.5 + R.range(-0.2, 0.26), 0, 1.1), v = bas + (or - bas) * q, p = c.prec; return { time: p === 1 ? Math.max(c.haut ? 0 : 1, c.jeu.jeu === 'quilles' || c.jeu.jeu === 'golf' ? Math.round(v) : Math.round(v / 10) * 10) : Math.floor(v * p) / p, best: null }; };
export function direD(c, v) { if (v === null || v === undefined) return 'Rien'; const u = DISC[c.jeu.jeu].u; return u ? `${Math.round(v).toLocaleString('fr-FR')} ${u}${Math.abs(v) > 1 ? 's' : ''}` : c.prec === 1000 ? `${virg(v, 3)} s` : fmtTime(v); }
export function cleanCoupe(c) { if (!c || !DISC[c.jeu?.jeu] || !racerById(c.jeu.car) || !saine(c) || !!DISC[c.jeu.jeu].duel !== !!c.duel || c.duel && !c.tn || c.tn && c.tn.v !== null || !c.places.every((p) => lieuBonD(c.jeu.jeu, p))) return null; c.jeu = { jeu: c.jeu.jeu, car: c.jeu.car, ...cleanOpts(c.jeu.jeu, c.jeu) }; return c; }
export { EXOS, COTES };
