// Vrai rallye : six spéciales dans une journée, une seule voiture, et des minutes comptées entre chacune.
// Rien ici ne touche à l'écran. L'état d'un rallye en cours vit dans le profil (`rallye`).
import { rng, clamp, hashStr } from './util.js';
import { racerById, raceStats, ALL } from './data/race.js';
import { placeById } from './data/places.js';
import { adversaires } from './pilotage.js';
import { lapTime } from './ai.js';
import { cleanDg } from './finesse.js';

// ce que donne chaque monte, sol par sol : bitume, terre, neige, glace, boue ; puis le hors-piste et la vitesse de pointe
export const PNEUS = { route: ['Route', 'Rapides sur le bitume sec, perdus ailleurs.', [1.07, 0.95, 0.85, 0.78, 0.84], -0.15, 1.02], mixte: ['Mixtes', 'Bons partout, parfaits nulle part.', [1, 1, 1, 1, 1], 0, 1], crampons: ['Crampons', 'Pour la terre grasse, la neige et la glace. Lents et bruyants sur la route.', [0.92, 1.015, 1.09, 1.16, 1.08], 0.2, 0.965] };
const SOLS = { 8: 1, 9: 1, 10: 2, 11: 3, 12: 4 }, memo = new WeakMap();
// de quoi une spéciale est faite : part de chaque sol
export function sols(T) { let L = memo.get(T); if (L) return L; L = [0, 0, 0, 0, 0]; for (let i = 0; i < T.n; i++) L[SOLS[T.rs[i]] ?? 0] += 1 / T.n; memo.set(T, L); return L; }
const R = (id, nom, txt, S, ciels, prime) => ({ id, nom, txt, S: S.map((q) => (q.endsWith('-') ? [q.slice(0, -1), true] : [q, false])), ciels, prime });
export const RALLYES = [
  R('bois', 'Rallye des Grands Bois', 'De la terre, des sapins, des bosses qu\'on ne voit pas venir.', ['finlande', 'galles', 'safari', 'galles-', 'finlande-', 'safari-'], ['sec', 'sec', 'pluie', 'averses', 'brume'], 9000),
  R('cols', 'Rallye des Cols', 'Du goudron en bas, du verglas en haut, et des pneus à choisir pour les deux.', ['vignes', 'mille', 'lacets', 'mille-', 'vignes-', 'lacets-'], ['sec', 'sec', 'pluie', 'brume'], 10000),
  R('froid', 'Rallye du Grand Froid', 'Neige, glace, et la nuit à quatre heures de l\'après-midi.', ['suede', 'lac', 'lacets', 'lac-', 'suede-', 'lacets-'], ['sec', 'brume', 'sec', 'averses'], 11000),
  R('tour', 'Le Grand Tour', 'Six pays dans la même journée. On ne demande pas comment.', ['vignes', 'galles', 'safari', 'lacets', 'finlande', 'suede'], ['sec', 'averses', 'pluie', 'brume'], 13000),
];
export const rallyeById = (id) => RALLYES.find((r) => r.id === id);
export const NB = 6, DEPARTS = ['8 h 10', '9 h 35', '11 h 50', '14 h 20', '17 h 45', '20 h 30'];
// minutes laissées au mécano après chaque spéciale : au bord de la route, ou au parc
export const PARCS = [['Au bord de la route', 9], ['Parc d\'assistance', 20], ['Au bord de la route', 9], ['Parc d\'assistance', 24], ['Sous un lampadaire', 8]];
export const RETARD = 10; // secondes par minute de retard au contrôle
const TRAVAUX = { pg: ['Train avant gauche', 7], pd: ['Train avant droit', 7], mo: ['Moteur', 14], ai: ['Carrosserie et aileron', 5] }, GOMME = 2;
export { TRAVAUX, GOMME };
export const FORCES_R = ['Amateurs', 'Pros', 'Usine'];
const HEURE = ['aube', 'lieu', 'lieu', 'lieu', 'soir', 'nuit'];

// tout ce qui est tiré au départ : le ciel de chaque spéciale et les neuf autres équipages
export function nouveau(id, car, lvl, seed) {
  const r = rallyeById(id), G = rng(seed), ciel = r.S.map(([p]) => { const c = G.pick(r.ciels); return ['suede', 'lac'].includes(p) && c !== 'brume' ? 'sec' : c; }), E = adversaires(racerById(car), 9, lvl, seed, true);
  return { id, car, lvl, seed, k: 0, ciel, pneus: 'mixte', dg: { pg: 0, pd: 0, mo: 0, ai: 0 }, t: [], pen: 0, L: [], E: E.map((e) => ({ did: e.did, name: e.name, color: e.color, skill: e.skill, vm: e.stats.vmax, ac: e.stats.acc, gr: e.stats.grip, car: e.car.id, t: [], ko: 0 })) };
}
export const speciale = (o, k = o.k) => { const [track, reverse] = rallyeById(o.id).S[k]; return { track, reverse, weather: o.ciel[k], heure: HEURE[k], depart: DEPARTS[k], nom: placeById(track).name + (reverse ? ', à l\'envers' : '') }; };
// voiture chaussée : route, mixtes ou crampons
const MOUILLE = { route: 0.93, mixte: 0.985, crampons: 1 };
export function chausser(st, pneus, T, ciel = 'sec') { const [, , G, o, v] = PNEUS[pneus], P = sols(T), g = P.reduce((s, p, i) => s + p * G[i], 0) * (ciel === 'pluie' ? MOUILLE[pneus] : ciel === 'averses' ? (1 + MOUILLE[pneus]) / 2 : 1); return { ...st, grip: st.grip * g, vmax: st.vmax * v, off: clamp((st.off || 0) + o, 0, 1) }; }
export function statsR(car, pneus, T, ciel) { return chausser(raceStats(racerById(car), {}, true), pneus, T, ciel); }
// les trois montes, de la plus rapide à la plus lente, d'après un pilote d'essai
export const essais = (T, car, ciel) => Object.keys(PNEUS).map((k) => ({ k, t: lapTime(T, statsR(car, k, T, ciel), 0.93) })).sort((a, b) => a.t - b.t);
// ce que met un équipage du départ arrêté à l'arrivée ; `CALE` ramène le calcul à ce qu'on voit rouler
const CALE = { mille: 0.985, lac: 0.995, finlande: 1.02, galles: 1.055, vignes: 1, lacets: 0.975, suede: 1.005, safari: 1.005 }, ELAN = 1.6;
export const tempsRef = (T, st, skill) => lapTime(T, st, skill) * (CALE[T.def.id] ?? 1) + ELAN;
// la part du temps déjà passée au quart, à la moitié et aux trois quarts : une route n'est pas régulière
export function parts(T, st) { const J = [], t = lapTime(T, st, 0.95, J) + ELAN; return [1, 2, 3].map((q) => (J[Math.floor((q * T.n) / 4)] + ELAN) / t); }
const PEPINS = ['Tout droit au carrefour', 'Crevaison', 'Tête-à-queue', 'Boîte bloquée en troisième', 'Une vache sur la route', 'Essuie-glace envolé'];
// la feuille de temps de la spéciale k pour les neuf autres ; toujours la même pour un rallye donné
export function chronos(o, T, k = o.k) {
  const G = rng(hashStr(`${o.seed}/${k}`) >>> 1), eau = { sec: 1, averses: 1.018, pluie: 1.04, brume: 1.006 }[o.ciel[k]] || 1; return o.E.map((e) => {
    const c = racerById(e.car), base = raceStats(c, {}, true), bon = essaisE(T, e, base, o.ciel[k]), ps = clamp(e.skill * G.range(0.965, 1.03), 0.6, 1); let t = tempsRef(T, bon, ps) * eau * G.range(0.994, 1.014), note = ''; if (G.chance(0.055)) { t += G.range(9, 34); note = G.pick(PEPINS); } return { did: e.did, t, note };
  });
}
const essaisE = (T, e, base, ciel) => { let b = null, bt = 1e9; for (const k of Object.keys(PNEUS)) { const s = chausser({ ...base, vmax: e.vm, acc: e.ac, grip: e.gr }, k, T, ciel), t = lapTime(T, s, 0.93); if (t < bt) { bt = t; b = s; } } return b; };

// --- l'assistance --------------------------------------------------------------------
export const minutes = (dg, q) => (dg[q] > 0.04 ? Math.max(1, Math.ceil(TRAVAUX[q][1] * (dg[q] >= 1 ? 1.25 : dg[q]))) : 0);
export const devis = (o, F, pneus) => { const L = Object.keys(TRAVAUX).filter((q) => F.includes(q)), m = L.reduce((s, q) => s + minutes(o.dg, q), 0) + (pneus !== o.pneus ? GOMME : 0), max = PARCS[o.k - 1]?.[1] ?? 0; return { m, max, trop: Math.max(0, m - max), pen: Math.max(0, m - max) * RETARD }; };
// ce que le mécano ferait : le plus grave d'abord, sans jamais pointer en retard
export function conseil(o, pneus) { const F = [], P = Object.keys(TRAVAUX).filter((q) => o.dg[q] > 0.04).sort((a, b) => (o.dg[b] >= 1) - (o.dg[a] >= 1) || o.dg[b] - o.dg[a]); for (const q of P) if (devis(o, [...F, q], pneus).trop === 0) F.push(q); return F; }
export function reparer(o, F, pneus) { const d = devis(o, F, pneus); for (const q of F) if (q in o.dg) o.dg[q] = 0; o.pneus = pneus; if (d.pen) { o.pen += d.pen; o.L.push({ k: o.k, pen: d.pen, m: d.trop }); } return d; }

// --- le classement -----------------------------------------------------------------------
export const ABANDON = 60; // une spéciale non finie : le plus mauvais temps, et une minute
export function finSpeciale(o, T, t, dg) {
  const C = chronos(o, T), pire = Math.max(...C.map((c) => c.t)), mien = t ?? pire + ABANDON; for (const e of o.E) { const c = C.find((q) => q.did === e.did); e.t.push(c.t); e.note = c.note; } o.t.push(mien); o.dg = cleanDg(dg); o.ab = (o.ab || 0) + (t ? 0 : 1); o.k++; return { place: 1 + C.filter((c) => c.t < mien).length, C, mien, abandon: !t };
}
const som = (L) => L.reduce((a, b) => a + b, 0);
export function general(o) { const L = [{ moi: true, t: som(o.t) + o.pen, S: o.t, pen: o.pen }, ...o.E.map((e) => ({ did: e.did, name: e.name, color: e.color, car: e.car, note: e.note, t: som(e.t), S: e.t }))].sort((a, b) => a.t - b.t); return L.map((e, i) => ({ ...e, pos: i + 1, d: e.t - L[0].t })); }
export const surSpeciale = (o, k) => [{ moi: true, t: o.t[k] }, ...o.E.map((e) => ({ did: e.did, name: e.name, color: e.color, car: e.car, t: e.t[k] }))].sort((a, b) => a.t - b.t);
const PART = [1, 0.62, 0.42, 0.28, 0.2, 0.14];
export function cloturer(p, o) { const G = general(o), pos = G.findIndex((e) => e.moi) + 1, r = rallyeById(o.id), prize = Math.round((r.prime * (PART[pos - 1] || 0.08) * (0.7 + 0.3 * o.lvl)) / 50) * 50, h = ((p.rallyes ||= {})[o.id] ||= { n: 0, m: 0, v: 0 }); h.n++; if (!h.m || pos < h.m) h.m = pos; if (pos === 1) h.v++; p.cash += prize; p.rallye = null; return { G, pos, prize, h }; }

// --- sauvegarde ------------------------------------------------------------------------------
const f0 = (v, d = 0) => (Number.isFinite(v) ? v : d);
export function cleanRallye(o, auto) {
  if (!o || typeof o !== 'object' || !rallyeById(o.id) || !auto(o.car) || !Array.isArray(o.t) || !Array.isArray(o.E) || !Array.isArray(o.ciel) || o.ciel.length !== NB) return null; const k = f0(o.k, -1); if (!Number.isInteger(k) || k < 0 || k > NB || o.t.length !== k || o.t.some((t) => !(t > 0)) || !o.E.length || o.E.some((e) => !e || typeof e.did !== 'string' || !Array.isArray(e.t) || e.t.length !== k || e.t.some((t) => !(t > 0)) || !ALL.some((c) => c.id === e.car) || ![e.skill, e.vm, e.ac, e.gr].every((v) => v > 0))) return null;
  return { ...o, lvl: clamp(f0(o.lvl, 1) | 0, 0, 2), seed: f0(o.seed, 1), pen: Math.max(0, f0(o.pen)), ab: Math.max(0, f0(o.ab) | 0), pneus: PNEUS[o.pneus] ? o.pneus : 'mixte', dg: cleanDg(o.dg), L: Array.isArray(o.L) ? o.L.slice(0, 12) : [], ciel: o.ciel.map((c) => (['sec', 'pluie', 'averses', 'brume'].includes(c) ? c : 'sec')) };
}
export const cleanRallyes = (o) => Object.fromEntries(RALLYES.map((r) => [r.id, o?.[r.id]]).filter(([, h]) => h && typeof h === 'object').map(([k, h]) => [k, { n: Math.max(0, f0(h.n) | 0), m: clamp(f0(h.m) | 0, 0, 10), v: Math.max(0, f0(h.v) | 0) }]));
export const joindreRallyes = (a = {}, b = {}) => { const o = { ...b }; for (const [k, e] of Object.entries(a)) { const q = o[k]; o[k] = q ? { n: Math.max(q.n, e.n), m: Math.min(q.m || 99, e.m || 99) % 99, v: Math.max(q.v, e.v) } : e; } return o; };
