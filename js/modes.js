// Courses sans armes : records, contre-la-montre, joueurs à tour de rôle,
// championnats, primes et améliorations. Logique pure, sans affichage.
import { EXTRA_K } from './extra.js';
import { cleanRegl, neutre } from './finesse.js';
import { cleanCent } from './cent.js';
import { cleanVrais } from './vrais.js';
import { ordreB, voitureC, enginsC, engSains } from './engins.js';
export * from './engins.js';
import { cleanMoments } from './moments.js';
import { cleanFetes, cleanChapeau } from './data/fetes.js';
import { cleanRallye, cleanRallyes } from './rallye.js';
import { cleanGrandes, cleanHistG } from './grandes.js';
import { cleanFiliere } from './filiere.js';
import { cleanGendarme } from './gendarme.js';
import { cleanVisite } from './visite.js';
import { cleanDeca, cleanRecD, cleanCap, cleanNous, cleanLigue, newLigue } from './amis.js';
import { cleanEpo } from './data/epoques.js';
import { cleanTro } from './trophees.js';
import { clamp, rng, hashStr } from './util.js';
import { ALL, RACERS, TUNE, TUNE0, CLASSES, racerById, raceStats, rivals, rivauxDe, assorties, field, PTS_GP } from './data/race.js';
import { SECONDES } from './data/capitales.js';
import { placeById, placesOf, partiesC, soucisCumul, ouverte } from './data/places.js';
import { COLS, avecPart } from './data/cols.js';
import { DRIVERS } from './data/drivers.js';
import { lapTime } from './ai.js';
import { GOALS, cleanMix } from './mix.js';
import { cleanTrack } from './trace.js';
import { exoById } from './data/adresse.js';
import { cleanCar, cleanStock, cleanNego, roulante, PLACES_GARAGE } from './atelier.js';
import { cleanSuivi } from './missions.js';
import { newMonde, cleanMonde } from './balade.js';
import { newVille, cleanVille } from './viree.js';
import { cleanCotes } from './pilotage.js';
import { cleanCarnet, defCarnet } from './grandscols.js';
import { cleanSports } from './matchs.js';
import { cleanArcades } from './salle.js';
import { cleanHist, semer } from './histoire.js';
import { cleanVoyage, cleanRecV } from './etapes.js';
import { cleanTraversees } from './traversee.js';
import { cleanRoyales } from './royale.js';
import { cleanCarnetP } from './papier.js';
import { ouvrirT, lieuC, saine, connu } from './coupe.js';
import { REGLES, regleDe, parTirs, tirsBot } from './biathlon.js';
import { cleanCoupe } from './disciplines.js';
import { TEINTES16, NJ } from './data/joueurs.js';
import { brider } from './conduite.js';
import { portesDe, RATEE } from './portes.js';
import { cleanMonus, cleanMonuR } from './monument.js';
import { cleanAttente } from './attente.js';

export { everyone, putRun, roundTable, chronoTable } from './coupe.js';
export const TT_LAPS = [1, 3, 5, 10, 25, 50, 100];
export const PLAYER_TINTS = TEINTES16;
export const COST = [4000, 8000, 14000, 22000, 34000];

// --- profil « courses » ----------------------------------------------------
export const newPro = () => ({ v: 2, t: 0, cash: 6000, tunes: {}, rec: {}, champ: null, chrono: null, monus: {}, monuR: {}, coupe: null, attente: [], stats: { races: 0, wins: 0, podiums: 0, titles: 0, derby: 0, foot: 0, cavales: 0, pris: 0 }, names: ['Joueur 1', 'Joueur 2'], mixes: [], tracks: [], gone: {}, best: {}, adr: {}, defi: null, cars: [], stock: [], nego: {}, ecole: {}, missions: {}, contrats: {}, recus: {}, passe: false, monde: newMonde(), ville: newVille(), cotes: {}, hist: {}, tables: {}, voyage: null, voyages: {}, deca: null, decas: { ep: {}, tot: {} }, cap: null, nous: null, ligue: newLigue(), filiere: null, gend: null, visite: null, cols: defCarnet() });
const num = (v, d) => (Number.isFinite(v) ? v : d), obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export function sanitizePro(p) {
  const n = newPro(), o = { ...n, ...obj(p) }; o.tracks = (Array.isArray(o.tracks) ? o.tracks : []).map(cleanTrack).filter(Boolean).slice(0, 40); const own = new Set(o.tracks.map((t) => t.id)), seul = (id) => own.has(id) || (!!placeById(id) && !['perso', 'monde'].includes(placeById(id).cat)), lieu = (id) => { const L = partiesC(id); return L ? L.every(seul) && !soucisCumul(L, (q) => o.tracks.find((t) => t.id === q) || placeById(q)) : seul(id); }; o.v = 2; o.t = num(o.t, 0); o.cash = Math.max(0, Math.round(num(o.cash, n.cash))); o.passe = !!o.passe; o.miennes = !!o.miennes; o.stats = { ...n.stats, ...obj(o.stats) }; for (const k in o.stats) o.stats[k] = num(o.stats[k], 0);
  { const vus = new Set(); o.cars = (Array.isArray(o.cars) ? o.cars : []).map(cleanCar).filter((c) => c && !vus.has(c.id) && vus.add(c.id)).slice(0, PLACES_GARAGE + 4); } o.stock = cleanStock(o.stock); o.nego = cleanNego(o.nego); Object.assign(o, cleanSuivi(o));
  // une voiture du garage n'est valable que si elle est dans ce profil et en état de rouler
  const miennes = new Set(o.cars.filter(roulante).map((c) => c.id)), auto = (id) => typeof id === 'string' && (id.startsWith('g-') ? miennes.has(id) : id.startsWith('c-') ? ALL.some((c) => c.plain && c.id === id.slice(2)) : ALL.some((c) => c.id === id));
  const T = {}; for (const [k, u] of Object.entries(obj(o.tunes))) if (ALL.some((c) => c.id === k)) T[k] = Object.fromEntries(Object.keys(TUNE).map((q) => [q, clamp(num(u?.[q], 0) | 0, 0, TUNE[q].max)])); o.tunes = T;
  const R = {}; for (const [k, r] of Object.entries(obj(o.rec))) { const [pl, , car] = k.split('|'); if (!lieu(pl) || !auto(car) || !r || typeof r !== 'object') continue; if (!(p.v >= 2)) { const q = placeById(pl), C = racerById(car); if (C.plain ? q?.big : ['rallye', 'raid'].includes(q?.cat) && (C.off || 0) < 0.6) continue; } const race = {}; for (const [l, e] of Object.entries(obj(r.race))) if (num(e?.t, 0) > 0) race[l] = { t: e.t, n: String(e.n || '').slice(0, 16), d: num(e.d, 0) }; const lap = num(r.lap?.t, 0) > 0 ? { t: r.lap.t, n: String(r.lap.n || '').slice(0, 16), d: num(r.lap.d, 0) } : null; if (lap || Object.keys(race).length) R[k] = { lap, race }; } o.rec = R;
  o.names = (Array.isArray(o.names) ? o.names : n.names).slice(0, NJ).map((s) => String(s).slice(0, 14)); o.champ = goodChamp(o.champ, lieu, auto) ? o.champ : null; o.chrono = goodChrono(o.chrono, lieu, auto) ? o.chrono : null; o.monus = cleanMonus(o.monus, (c) => goodChrono(c, lieu, auto)); o.monuR = cleanMonuR(o.monuR);
  o.mixes = (Array.isArray(o.mixes) ? o.mixes : []).filter((m) => m && m.id && lieu(m.mix?.place) && auto(m.mix?.car) && GOALS[m.mix?.goal]).slice(0, 60).map((m) => ({ id: String(m.id).slice(0, 20), name: String(m.name || 'Formule').slice(0, 40), mix: m.mix, best: score(m.best), n: num(m.n, 0), t: num(m.t, 0) }));
  o.best = Object.fromEntries(Object.entries(obj(o.best)).map(([k, b]) => [k, score(b)]).filter((e) => e[1])); o.adr = Object.fromEntries(Object.entries(obj(o.adr)).filter(([k, a]) => exoById(k.split('|')[0]) && auto(k.split('|')[1]) && num(a?.t, 0) > 0).map(([k, a]) => [k, { t: a.t, pen: num(a.pen, 0), m: num(a.m, -1) }]));
  o.gone = Object.fromEntries(Object.entries(obj(o.gone)).filter((e) => num(e[1], 0) > 0).slice(-80)); o.defi = o.defi && typeof o.defi.key === 'string' ? { key: o.defi.key, best: score(o.defi.best), n: num(o.defi.n, 0), suite: num(o.defi.suite, 0) } : null; o.monde = cleanMonde(o.monde, auto); o.ville = cleanVille(o.ville, auto); o.cotes = cleanCotes(o.cotes); o.cols = cleanCarnet(o.cols); o.coupe = cleanCoupe(o.coupe); o.attente = cleanAttente(o.attente, (c) => goodChrono(c, lieu, auto), cleanCoupe); o.deca = cleanDeca(o.deca); o.decas = cleanRecD(o.decas); o.cap = cleanCap(o.cap); o.filiere = cleanFiliere(o.filiere); o.gend = cleanGendarme(o.gend); o.visite = cleanVisite(o.visite); o.nous = cleanNous(o.nous); o.ligue = cleanLigue(o.ligue); o.sports = cleanSports(o.sports); o.arcade = cleanArcades(o.arcade); o.cent = cleanCent(o.cent, lieu); o.vrais = cleanVrais(o.vrais); o.moments = cleanMoments(o.moments); o.fetes = cleanFetes(o.fetes); o.chapeau = cleanChapeau(o.chapeau, o.fetes); o.rallye = cleanRallye(o.rallye, auto); o.rallyes = cleanRallyes(o.rallyes); o.gr = cleanGrandes(o.gr, auto); o.grH = cleanHistG(o.grH); o.epo = cleanEpo(o.epo); o.tro = cleanTro(o.tro); o.regl = Object.fromEntries(Object.entries(obj(o.regl)).filter(([k, r]) => lieu(k.split('|')[0]) && auto(k.split('|')[1]) && !neutre(cleanRegl(r))).slice(-150).map(([k, r]) => [k, cleanRegl(r)])); o.voyage = cleanVoyage(o.voyage, auto); o.voyages = cleanRecV(o.voyages); o.traversees = cleanTraversees(o.traversees); o.royales = cleanRoyales(o.royales); o.papier = cleanCarnetP(o.papier); o.tables = Object.fromEntries(Object.entries(obj(o.tables)).filter(([k, v]) => placeById(k)?.cat === 'mini' && Number.isInteger(v) && v > 0 && v < 13));
  o.hist = p?.hist && typeof p.hist === 'object' ? cleanHist(p.hist, (q) => (q.g === 'a' ? q.lieu.startsWith('accel-') : q.g === 'x' ? !!exoById(q.lieu) : lieu(q.lieu))) : semer(o); return o;
}
const score = (b) => (b && Number.isFinite(b.v) ? { v: b.v, t: String(b.t || ''), d: num(b.d, 0), ok: !!b.ok, ...(num(b.e, 0) > 0 ? { e: b.e } : {}) } : null);
const goodChamp = (c, lieu, auto) => !!c && auto(c.car) && Array.isArray(c.places) && c.places.length && c.places.every(lieu) && Array.isArray(c.field) && Array.isArray(c.results) && c.round >= 0;
const goodChrono = (c, lieu, auto) => !!c && auto(c.car) && saine(c) && engSains(c, auto) && !(c.tn && c.tn.v !== null) && c.places.every(lieu);

// --- records : un par circuit, sens, voiture, préparation et conduite --------
// deux simulations : la seconde se conduit pareil, mais les fautes abîment la voiture
export const enSimu = (o) => o?.conduite === 'simu' || enDeg(o);
export const enDeg = (o) => o?.conduite === 'simuD';
// ce qui distingue un essai d'un autre, et lui donne ses propres records : s sans boost, m simulation, d simulation et dégâts, p avec des portes, b2il3 biathlon : deux tirs, une minute par faute, trois tours
export const suffK = (o) => `${o.tuned ? 'a' : ''}${o.boost === false ? 's' : ''}${enDeg(o) ? 'd' : enSimu(o) ? 'm' : ''}${o.portes && !o.tir ? 'p' : ''}${o.vrai ? 'v' : ''}${o.engins ? 'e' : ''}${o.tir ? `b${o.tir}${{ minute: 'i', pioche: 'r', anneau: 'c' }[regleDe(o.regle)]}l${o.laps}` : ''}`;
export const optK = (o) => `${o.tuned ? '' : 'o'}${suffK(o)}`;
// une route ouverte se fait d'un trait : pas de tours, pas de portes, rien qui se casse sur la piste
export const route = (id) => ouverte(placeById(id));
export const toursDe = (id, n) => (route(id) ? 1 : n);
export const propre = (o) => (o && route(o.track) ? { ...o, laps: 1, portes: false, qualif: false, piste: 0 } : o?.tir && o.portes ? { ...o, portes: false } : o); // au biathlon, pas de portes
// un essai qui compte d'un bout à l'autre, et pas tour par tour
export const entier = (o) => route(o.track) || !!o.tir;
export const tirOpt = (o) => (o.tir ? { tir: { n: o.tir, regle: regleDe(o.regle) } } : {});
// la même chose en toutes lettres
export const direOpts = (o) => [o.reverse && (o.track && route(o.track) ? 'en descente' : 'sens inverse'), o.portes && !o.tir && 'avec les portes', o.tir && `biathlon, ${o.tir} tirs, ${REGLES[regleDe(o.regle)].court}`, enDeg(o) ? 'simulation et dégâts' : enSimu(o) && 'conduite simulation', o.boost === false && 'sans boost'].filter(Boolean);
export const recKey = (o) => `${o.track}|${o.reverse ? 'i' : 'n'}|${o.car}|${optK(o)}`;
// sans boost, un tour prend 1,5 % de plus : les médailles suivent
export const freinB = (o) => (o?.boost === false ? 1.015 : 1);
export const ghostKey = (o, laps) => `${recKey(o)}|${laps ? 'c' + laps : 't'}`;
export const telKey = (o) => `${recKey(o)}|a`; // analyse du meilleur tour
export const idlKey = (o) => `${recKey(o)}|i`; // tour idéal
export const recOf = (p, o) => p.rec[recKey(o)] || { lap: null, race: {} };
// Inscrit un essai terminé ; renvoie les records battus et les fantômes à écrire.
export function putRecord(p, o, run) {
  const k = recKey(o), r = (p.rec[k] ||= { lap: null, race: {} }), out = { lap: null, race: null }, old = r.race[o.laps], d = Date.now();
  if (run.best && (!r.lap || run.best < r.lap.t - 1e-6)) { out.lap = { old: r.lap?.t ?? null, by: r.lap?.n }; r.lap = { t: run.best, n: run.name, d }; }
  if (run.time && (!old || run.time < old.t - 1e-6)) { out.race = { old: old?.t ?? null, by: old?.n }; r.race[o.laps] = { t: run.time, n: run.name, d }; }
  p.t = d; return out;
}
export const tuneOf = (p, id) => ({ ...TUNE0, ...(p.tunes[id] || {}) });
export const tuneMean = (u) => Object.keys(TUNE).reduce((s, k) => s + (u[k] || 0), 0) / 4;
export const tuneCost = (id, l) => { const c = racerById(id), k = { f1: 1.35, endu: 1.3, montagne: 1.3, gt: 1.1, tourisme: 1, glace: 1, motos: 1, ferraille: 0.6, route: 0.6, petites: 0.5, popu: 0.35 }[c.cls] || 0.9; return Math.round((COST[l] * k) / 100) * 100; };
// les voitures du garage se préparent à l'atelier, pas au niveau d'amélioration
export const perso = (id) => /^[gc]-/.test(id);
export function buyTune(p, id, k) { if (perso(id)) return false; const u = tuneOf(p, id), l = u[k]; if (l >= TUNE[k].max) return false; const c = tuneCost(id, l); if (p.cash < c) return false; p.cash -= c; u[k]++; p.tunes[id] = u; p.t = Date.now(); return true; }

// Temps de référence d'un pilote artificiel, tiré du profil de vitesse de la piste.
export const parLap = (T, car, up = TUNE0, skill = 0.95, simu = false) => { const st = raceStats(car, up, !!T.big); return lapTime(T, simu ? brider(st) : st, skill); };
// le même, pour un essai donné : préparation, boost et conduite comprises
export const parDe = (T, o, up) => { const f = (q) => parLap(q, racerById(o.car), up, 0.95, enSimu(o)) * freinB(o), t = o.engins && T.cumul ? T.cumul.subs.reduce((s, q, k) => s + parLap(q, racerById(o.engins[k]), undefined, 0.95, enSimu(o)) * freinB(o), 0) : f(T); if (!o.portes) return t; const P = portesDe(T); return Math.max(f(P.T), t + 0.1 * P.G.length); }; // passer toutes les portes prend forcément un peu plus de temps
// médailles d'un tour : or, argent, bronze
// où chaque voiture du lot en est sur ce circuit : les pilotes artificiels s'y mesurent, et le joueur choisit en connaissance de cause
export function parsGar(c, T, o, k = c.round) { const P = (c.parsG ||= []); if (!P[k]) P[k] = Object.fromEntries(c.gar.map((id) => [id, parDe(T, { ...o, car: id })])); return P[k]; }
// au biathlon, c'est le temps total qui se mesure : la route, les arrêts, et une cible manquée tous les deux tirs
export const parBiat = (par, o, n) => (route(o.track) ? par : par * o.laps + 2.2) + parTirs(n, o.regle);
export const medals = (par) => [par * 0.99, par * 1.03, par * 1.09];
export const medalOf = (t, par) => { const m = medals(par); return t <= m[0] ? 0 : t <= m[1] ? 1 : t <= m[2] ? 2 : -1; };

// --- contre-la-montre à plusieurs, simple ou en championnat ------------------
// { car, tuned, laps, reverse, places[], round, turn, players[{name,tint}], results[round][player] = {time,best}, solo }
export function newChrono({ car, tuned, laps, places, players, seed = 1, boost = true, robots = null, tours = null, conduite = 'arcade', reverse = false, portes = false, tir = 0, regle = 'minute', mon = null, eng = null, gar = null }) {
  const L = players.map((n, i) => ({ name: String(n).trim().slice(0, 14) || `Joueur ${i + 1}`, tint: PLAYER_TINTS[i % NJ] })), R = rng(seed), nb = robots ?? (L.length === 1 && (places.length > 1 || tours) ? 7 : 0);
  // seul, on se mesure à sept pilotes dont les temps sont calculés ; à plusieurs, ils complètent le plateau si on le demande
  const c = { ...(mon ? { mon, rep: 0 } : {}), car, tuned: !!tuned, ...(boost ? {} : { boost: false }), ...(enSimu({ conduite }) ? { conduite } : {}), ...(reverse ? { reverse: true } : {}), ...(portes && !tir ? { portes: true } : {}), ...(tir ? { tir, regle: regleDe(regle) } : {}), laps, places: (places || []).slice(), round: 0, turn: 0, ord: 0, tirage: 1, players: L, bots: pilotesC(R, nb), results: [], seed, t: Date.now() }; if (eng) c.eng = { ...eng }; else if (gar && !tours) { c.gar = gar.slice(); c.choix = L.map(() => []); c.bots.forEach((b, i) => (b.g = ordreB(c.places, gar, b.skill, seed + i * 31))); } return tours ? ouvrirT(c, tours) : c;
}
export const pilotesC = (R, n) => R.shuffle(DRIVERS).slice(0, n).map((d) => ({ name: d.name, id: d.id, skill: d.skill }));
export const chronoOffer = (c) => ({ kind: 'chrono', track: lieuC(c), reverse: !!c.reverse, laps: toursDe(lieuC(c), c.laps), car: voitureC(c) || c.car, ...(enginsC(c) ? { engins: enginsC(c) } : {}), tuned: c.tuned, boost: c.boost, conduite: c.conduite, portes: !!c.portes && !c.tir && !route(lieuC(c)), ...(c.tir ? { tir: c.tir, regle: c.regle } : {}) });
// temps calculés des pilotes artificiels. `pars` : le temps de référence d'un tour sur chaque circuit, connu dès que quelqu'un y a roulé
const tirC = (c, k = c.round) => (c.tir ? { n: connu(c, c.nbt, k) || c.tir, regle: regleDe(c.regle) } : null);
const tempsBot = (b, par, laps, pace, R, np = 0, elan = 2.2, tir = null) => { const f = (1.075 - 0.075 * clamp((b.skill - 0.74) / 0.23, 0, 1)) * R.range(0.99, 1.022) / pace, best = par * f; const e = { time: best * laps * R.range(1.004, 1.012) + elan, best }; if (tir) { const q = tirsBot(b.skill, tir.n, tir.regle, R); e.time = e.best = e.time + q.t; e.fau = q.f; } if (!np) return e; const q = 0.012 + 0.085 * (1 - clamp((b.skill - 0.74) / 0.23, 0, 1)); let r = 0; for (let i = 0; i < np * laps; i++) if (R() < q) r++; return { ...e, time: e.time + r * RATEE, rat: r }; }; // eux aussi ratent des portes, surtout les moins bons
export function botTimes(c, par, pace = 1) { const R = rng(c.seed * 131 + c.round * 977); const r = route(lieuC(c)); return c.bots.map((b) => tempsBot(b, par, r ? 1 : c.laps, pace, R, 0, r ? 0 : 2.2, tirC(c))); }
export const mesureC = (pace = 1) => (c, k, b, R) => { const r = route(lieuC(c, k)); return tempsBot(b, (c.gar && c.parsG?.[k]?.[b.g?.[k]]) || connu(c, c.pars, k) || 90, r ? 1 : c.laps, pace, R, c.portes && !c.tir && !r ? connu(c, c.nbp, k) || 8 : 0, r ? 0 : 2.2, tirC(c, k)); };

// --- championnats de course pure ---------------------------------------------
const ids = (cat) => placesOf(cat).map((p) => p.id);
// un circuit par ville, le premier, pour les villes qui conviennent
const rueDe = (ok) => { const vus = new Set(); return placesOf('rue').filter((p) => ok(p) && !vus.has(p.cite) && vus.add(p.cite)).map((p) => p.id); };
const ruesDe = (villes) => villes.split(' ').map((v) => placesOf('rue').find((p) => p.cite === v).id); // dans cet ordre
export const CALENDARS = [
  { id: 'f1', name: 'Saison 2026', cat: ['f1'], cls: ['f1', 'gt', 'endu', 'route', 'camion'], desc: 'Les vingt-quatre Grands Prix de l\'année, dans l\'ordre du calendrier.' },
  { id: 'legende', name: 'Trophée des légendes', cat: ['legende'], cls: ['endu', 'gt', 'f1', 'route', 'camion'], desc: 'Le Mans, la Boucle Nord, les vieux monstres et ceux qu\'on a oubliés.' },
  { id: 'perdu', name: 'Trophée des disparus', cat: ['perdu'], cls: ['f1', 'endu', 'gt', 'motos', 'route'], desc: 'Sept circuits qu\'on ne reverra pas : Reims, Rouen, le vieux Spa, Le Mans sans ses chicanes, Montjuïc et les deux Monza d\'autrefois.' },
  { id: 'rallye', name: 'Coupe des spéciales', cat: ['rallye'], cls: ['rallye', 'raid', 'route'], desc: 'Terre, neige, glace et boue.' },
  { id: 'glace', name: 'Trophée sur glace', cat: ['glace'], cls: ['glace', 'rallye', 'petites', 'popu'], lest: true, desc: 'Six vraies stations, de Val Thorens à Super-Besse. Le vainqueur emporte 60 kg de lest à la course suivante, le deuxième 40, le troisième 20.' },
  { id: 'raid', name: 'Grand Raid', cat: ['raid'], cls: ['raid', 'rallye'], desc: 'Dunes, plateaux de pierre et nuit du désert.' },
  { id: 'court', name: 'Coupe des courts', cat: ['ferraille'], cls: ['ferraille', 'route', 'rallye', 'gt'], desc: 'Les circuits de la Côte de Fer, sans une seule balle.' },
  { id: 'dur', name: 'Coupe des difficiles', cat: ['dur'], cls: ['ferraille', 'route', 'rallye', 'gt', 'f1'], desc: 'Huit circuits étroits, tout en angles droits, épingles et chicanes.' },
  { id: 'capitales', name: 'Grands Prix des capitales', cat: ['rue'], L: () => rueDe((p) => p.region !== 'france' && !SECONDES.includes(p.cite)), cls: ['f1', 'gt', 'route', 'endu'], desc: 'Une course dans les rues de trente-trois villes du monde, de Paris à Tokyo et de Moscou à Oslo.' },
  { id: 'tricolore', name: 'Le tour de France des villes', cat: ['rue'], L: () => ruesDe('paris nantes toulouse marseille nice lyon'), cls: ['route', 'gt', 'f1', 'rallye'], desc: 'Paris, Nantes, Toulouse, Marseille, Nice et Lyon : six villes, six étapes, aucun vélo.' },
  { id: 'dolce', name: 'La route du Sud', cat: ['rue'], L: () => ruesDe('lisbonne porto madridv barcelonev monacov turin milan rome naples athenes'), cls: ['gt', 'route', 'f1', 'rallye'], desc: 'De Lisbonne à Athènes en passant par Madrid, Monaco, Milan et Naples. Il fait chaud, et on klaxonne.' },
  { id: 'coasttocoast', name: 'D\'un océan à l\'autre', cat: ['rue'], L: () => ruesDe('newyork washington philadelphie chicago dallas houston losangeles sanfrancisco'), cls: ['route', 'gt', 'camion', 'endu'], desc: 'New York, Washington, Philadelphie, Chicago, Dallas, Houston, Los Angeles et San Francisco : les gratte-ciel pour seuls gradins.' },
  { id: 'communes', name: 'Le tour de chez nous', cat: ['rue'], L: () => placesOf('rue').filter((p) => p.region === 'france').map((p) => p.id), cls: ['route', 'gt', 'rallye', 'ferraille'], desc: 'Vaires, Le Mans, Saint-Jean-de-Monts et les autres : neuf communes, neuf circuits entre les maisons.' },
  { id: 'cols', name: 'Trophée des grands cols', cat: ['col'], L: () => COLS.map((c) => avecPart(c.id, 'final')), cls: ['montagne', 'rallye', 'route', 'gt'], desc: 'Les derniers kilomètres des cols les plus célèbres. Une seule montée à chaque fois, au milieu des autres.' },
  { id: 'cotes', name: 'Coupe de la montagne', cat: ['cote'], cls: ['montagne', 'rallye', 'route', 'gt'], desc: 'Les cinq courses de côte du jeu, toutes ensemble au départ.' },
  { id: 'libre', name: 'Sur mesure', cat: [], cls: Object.keys(CLASSES), desc: 'Tu choisis les circuits, dans l\'ordre que tu veux.' },
];
export const calPlaces = (id, n) => { const c = CALENDARS.find((q) => q.id === id), L = c.L ? c.L() : c.cat.flatMap(ids); if (!n || n >= L.length) return L; return Array.from({ length: n }, (_, i) => L[Math.floor((i * L.length) / n)]); };
export function newChamp({ cal = 'libre', car, places, laps, size = 12, diff = 1, me, seed = 1, reverse = false }) {
  const R = rng(seed), F = field(DRIVERS, Math.min(15, size - 1), R); return { cal, car, places: places.slice(), ...(reverse ? { reverse: true } : {}), laps, diff, seed, round: 0, k0: racerById(car)?.k || null, me: me || 'Pilote', field: F.map((d) => ({ id: d.id, name: d.name, color: d.color })), results: [], t: Date.now() };
}
export const raceLaps = (place, base) => route(place) ? 1 : Math.max(1, placeById(place).big ? base : Math.round(base * 1.6));
export function champTable(c) { const P = { me: { id: 'me', name: c.me, pts: 0, wins: 0, me: true } }; for (const d of c.field) P[d.id] = { ...d, pts: 0, wins: 0 }; for (const r of c.results) r.order.forEach((id, i) => { if (!P[id]) return; P[id].pts += PTS_GP[i] || 0; if (!i) P[id].wins++; }); return Object.values(P).sort((a, b) => b.pts - a.pts || b.wins - a.wins || (a.me ? -1 : b.me ? 1 : 0)).map((e, i) => ({ ...e, pos: i + 1 })); }
// le lest : un podium charge la voiture pour la suite (60, 40 ou 20 kg), une course sans podium en retire dix
export const LEST = [60, 40, 20];
export const avecLest = (c) => !!CALENDARS.find((q) => q.id === c?.cal)?.lest;
export const lests = (c) => { const L = {}; if (!avecLest(c)) return L; for (const r of c.results) r.order.forEach((id, i) => { const w = i < 3 ? Math.max(L[id] || 0, LEST[i]) : Math.max(0, (L[id] || 0) - 10); if (w) L[id] = w; else delete L[id]; }); return L; };
export function lester(c, E) { const L = lests(c); for (const e of E) { const w = L[e.did]; if (!w) continue; const m = e.car.kg || (e.car.mass || 1) * 1200, k = m / (m + w); e.stats = { ...e.stats, acc: e.stats.acc * k, brk: e.stats.brk * Math.sqrt(k), grip: e.stats.grip * k ** 0.35 }; e.lest = w; } return E; }
export function champResult(c, order) { c.results.push({ place: c.places[c.round], order: order.slice() }); c.round++; c.t = Date.now(); return c.round >= c.places.length; }

// Primes : selon la place, la longueur et le nombre d'adversaires.
export function prize(pos, n, km, endu) { const f = [1, 0.74, 0.58, 0.47, 0.39, 0.32, 0.26, 0.21, 0.17, 0.13][pos - 1] ?? 0.1; return Math.round((5200 * f * (0.55 + 0.45 * Math.min(1.4, n / 12)) * clamp(0.55 + km / 26, 0.7, 5) * (endu ? 1.25 : 1)) / 100) * 100; }
// Préparation des adversaires, au niveau du joueur et du championnat.
export function rivalLevel(p, car, champ) { const m = tuneMean(tuneOf(p, car)); return champ ? clamp(Math.max(0.4 + champ.round * 0.34, m - 0.3), 0, 4.8) : m; }
export function pureField(p, o) { // o : { car, track, size, mixed, champ, seed, me }
  const car = racerById(o.car), big = !!placeById(o.track).big, R = rng(o.seed || 1), L = o.champ ? o.champ.field.map((f) => [...DRIVERS, ...field(DRIVERS, 99, R)].find((d) => d.id === f.id)).filter(Boolean) : field(DRIVERS, Math.min(15, (o.size || 12) - 1), R);
  const cat = placeById(o.track).cat, ici = RACERS.filter((c) => CLASSES[c.cls].cat.includes(cat)), mix = o.mixed ? assorties(car, ici.length > 5 ? ici : RACERS.filter((c) => c.vmax > 28 && c.cls !== 'kart'), 9, 0.14) : rivauxDe(car), lv = rivalLevel(p, o.car, o.champ), one = car.cls === 'ferraille' ? null : mix;
  const E = rivals(L, car, { lv, pace: o.pace || 1, seed: o.seed || 1, mixed: one, big });
  // face à une voiture du garage, le plateau se cale sur elle. En championnat il part de son niveau du premier jour
  // et progresse à chaque manche : ce qu'on monte entre deux courses compte.
  if (car.k) { const now = raceStats(car, {}, big), g = o.champ ? clamp(0.4 + o.champ.round * 0.34, 0, 4.8) : 0, r0 = o.champ?.k0 ? raceStats({ ...car, k: o.champ.k0 }, { engine: g, tires: g, brakes: g, boost: 0 }, big) : now, kk = one ? (o.mixed ? 0.5 : 0.92) : 1; for (const e of E) { const s0 = raceStats(e.car, e.up, big); for (const q of ['vmax', 'acc', 'grip', 'brk', 'df']) { const ref = o.champ ? Math.max(r0[q], now[q] * 0.975) : now[q]; e.stats[q] += (ref * (e.stats[q] / s0[q] || 1) - e.stats[q]) * kk; } } return E; }
  // en catégorie ouverte ou mélangée, les écarts de matériel sont compensés à moitié pour garder du suspense
  if (one) { const ref = raceStats(car, tuneOf(p, o.car), big); for (const e of E) { const k = o.mixed ? 0.25 : 0.7; for (const q of ['vmax', 'acc', 'grip', 'brk', 'df']) e.stats[q] += (ref[q] * (e.stats[q] / raceStats(e.car, e.up, big)[q] || 1) - e.stats[q]) * k; } }
  return E;
}
export const derbyField = (n, R) => field(DRIVERS, n, R);
export const seedOf = (...a) => hashStr(a.join('/')) >>> 1;

// --- formules gardées, circuits dessinés, résultats à battre --------------------
const uid = (k) => k + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
export const mixKey = (m) => ['goal', 'place', 'rev', 'car', 'laps', 'dur', 'tic', 'n', 'lvl', 'opp', 'police', 'trafic', 'arms', 'arme', 'meteo', 'bombe', 'vmin', 'chasseur', 'pieges', 'turbo', 'fragile', 'inverse', 'nuit', 'bonus'].map((k) => m[k]).join('/') + (m.goal === 'colis' ? `/${m.colis}` : '') + (m.boost === false ? '/sb' : '') + (m.goal === 'soi' ? `/${m.sens}` : '') + (m.merite ? '/merite' : '') + EXTRA_K.map((k) => (m[k] ? `/${k}` : '')).join('') + ((m.heure && m.heure !== 'lieu') || m.piste ? `/${m.heure}/${m.piste}` : '');
export const findMix = (p, m) => p.mixes.find((q) => mixKey(cleanMix(q.mix)) === mixKey(m));
export function keepMix(p, m, name, best = null) { const old = findMix(p, m); if (old) { old.name = name || old.name; p.t = Date.now(); return old; } const e = { id: uid('m'), name: String(name || 'Formule').trim().slice(0, 40) || 'Formule', mix: { ...m }, best, n: 0, t: Date.now() }; p.mixes.unshift(e); if (p.mixes.length > 60) p.mixes.pop(); p.t = e.t; return e; }
export function forget(p, list, id) { p[list] = p[list].filter((q) => q.id !== id); p.gone[id] = Date.now(); p.t = Date.now(); }
export function keepTrack(p, def) { const t = cleanTrack({ ...def, id: def.id || uid('p-'), t: Date.now() }); if (!t) return null; const i = p.tracks.findIndex((q) => q.id === t.id); if (i >= 0) p.tracks[i] = t; else p.tracks.unshift(t); p.t = Date.now(); return t; }
// Inscrit un résultat ; vrai s'il bat le précédent.
export function putBest(old, s, ok) { return !old || (ok && !old.ok) || (ok === old.ok && s.v > old.v + 1e-6) ? { v: s.v, t: s.t, d: Date.now(), ok, ...(s.e ? { e: s.e } : {}) } : null; }
export function putExo(p, exo, car, t, pen, m) { const k = `${exo}|${car}`, o = p.adr[k]; if (o && o.t <= t) return false; p.adr[k] = { t, pen, m: Math.max(m, -1) }; p.t = Date.now(); return true; }

// --- qualifications ---------------------------------------------------------------
// Tour lancé d'une voiture donnée, d'après le profil de vitesse de la piste.
export const lapOf = lapTime;
export function qualiTimes(T, E, seed, wet = 0) { const R = rng(seed + 77), k = 1 - 0.17 * wet, c = T.big ? 1 : 0.945; return E.filter((e) => !e.isPlayer).map((e) => ({ did: e.did, name: e.name, color: e.color, car: e.car, time: lapOf(T, wet ? { ...e.stats, grip: e.stats.grip * k, brk: (e.stats.brk || 46) * k } : e.stats, clamp(e.skill, 0.8, 1)) * c * R.range(1.002, 1.022) })).sort((a, b) => a.time - b.time); }
