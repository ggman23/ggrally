// École de pilotage : prépare une leçon, juge le résultat, tient les permis à jour.
// Sans DOM ni rendu. Le profil garde `ecole` (meilleur temps par leçon) et `recus` (récompenses déjà données).
import { racerById, raceStats, fightStats } from './data/race.js';
import { placeById } from './data/places.js';
import { PERMIS, LECONS, leconById, permisById } from './data/permis.js';
import { medailles } from './lecon.js';
import { money } from './util.js';
import { neuve, uid, PLACES_GARAGE, PLACES_STOCK } from './atelier.js';

export { PERMIS, LECONS, leconById, permisById, medailles };
const TEINTE = ['#e8e2d2', '#3f6f9f', '#c9962b', '#7a1f1c', '#4b5a3a'];
const muet = (r, c) => { c.ctl.gas = c.ctl.steer = 0; c.ctl.brake = c.vf > 0.3 ? 1 : 0; };
// Engagés et options d'une épreuve sur circuit ou entre des cônes : { track, E, opts, nuit }.
export function buildLecon(l, me, seed = 1, { car: id = l.car } = {}) {
  const car = racerById(id) || racerById(l.car), big = !!placeById(l.place).big, arme = !!l.cibles, up = arme ? { engine: 2, tires: 2, armor: 2, gun: 2 } : {}, st = arme || l.exo ? fightStats(car, l.exo ? { engine: 1, tires: 1 } : up, big) : raceStats(car, {}, big);
  const moi = { isPlayer: true, did: 'me', ...me, car, up, stats: st, skill: 0.95, aggr: 0.3, mines: 0, slot: 0 }, opts = { mode: 'jeu', soft: !arme, unarmed: !arme, special: false, seed, laps: 1, rubber: 0, countdown: 3, wet: l.wet || 0, glace: !!l.glace }, E = [moi], autre = (npc, i, c, v, o) => { const s = fightStats(c, {}, big); E.push({ npc, did: npc + i, name: c.name, color: TEINTE[i % TEINTE.length], color2: '#e8e6e0', pattern: 'uni', num: 0, car: c, up: {}, stats: { ...s, vmax: v || 1, acc: Math.max(s.acc, 12), grip: Math.max(s.grip, 24) }, skill: 0.9, aggr: 0, mines: 0, ...o }); };
  if (l.exo) { const [x, y, a] = l.exo.start; moi.at = { x, y, a }; if (l.trafic) for (let i = 0; i < l.trafic; i++) { const c = racerById(['clea', 'sept', 'deuche', 'route8', 'fourgon'][i % 5]); autre('trafic', i, c, 20); } return { track: l.place, E, nuit: l.nuit, opts: { ...opts, rules: { goal: 'adresse', adresse: { exo: { ...l.exo, id: l.id } } } } }; }
  moi.s0 = l.de; (l.eleves || []).forEach(([s, c, v, o], i) => autre('eleve', i, racerById(c), v, { s0: s, o0: o }));
  (l.cibles || []).forEach(([s, o, v], i) => autre('cible', i, racerById(['clea', 'sept', 'route8', 'fourgon', 'clea'][i % 5]), v, { s0: s, o0: o, life: 0.55, ...(v ? {} : { brain: muet }) }));
  return { track: l.place, E, nuit: l.nuit, opts: { ...opts, aide: !placeById(l.place).arena, rules: { goal: 'lecon', lecon: l } } };
}

// --- résultats ------------------------------------------------------------------
export const medailleDe = (l, t) => { if (t === null || t === undefined) return -1; return medailles(l).findIndex((q) => t <= q); };
export const etatLecon = (p, id) => { const e = p.ecole[id]; return e ? medailleDe(leconById(id), e.t) : -1; };
// range le temps s'il est meilleur ; rend l'ancienne et la nouvelle médaille
export function noter(p, id, t, pen = 0) { const l = leconById(id), old = p.ecole[id], avant = etatLecon(p, id), m = medailleDe(l, t), rec = !old || t < old.t; if (rec) p.ecole[id] = { t: Math.round(t * 1000) / 1000, pen }; p.t = Date.now(); return { avant, m, rec, old: old || null }; }
// 0 : tout en or, 1 : argent partout, 2 : obtenu, -1 : pas encore
export function niveau(p, id) { const L = permisById(id).lecons.map((l) => etatLecon(p, l.id)); return L.some((m) => m < 0) ? -1 : Math.max(...L); }
export const obtenu = (p, id) => niveau(p, id) >= 0;
export const nbPermis = (p) => PERMIS.filter((q) => !q.requis && obtenu(p, q.id)).length;
export const accessible = (p, id) => { const q = permisById(id); return !q.requis || nbPermis(p) >= q.requis; };
export const PRIME_LECON = [900, 600, 400], PRIME_PERMIS = [0, 0, 6000];
// donne une voiture ou une pièce ; faute de place, sa valeur en primes
export function offrir(p, don, look) {
  if (don.car) { if (p.cars.length < PLACES_GARAGE) { const c = neuve(don.car, look); p.cars.push(c); return { txt: `${c.name}, dans ton garage`, car: c.id }; } p.cash += 9000; return { txt: `Garage plein : ${money(9000)} à la place de la voiture` }; }
  if (don.piece) { const [s, k] = don.piece; if (p.stock.length < PLACES_STOCK) { p.stock.unshift({ id: uid('q'), s, k, u: 1 }); return { piece: don.piece }; } p.cash += 2500; return { txt: `Réserve pleine : ${money(2500)} à la place de la pièce` }; }
  if (don.prime) { p.cash += don.prime; return { prime: don.prime }; } return {};
}
// Récompenses d'un permis, chacune une seule fois : obtenu, tout en argent, tout en or.
export function recompenses(p, id, look) {
  const q = permisById(id), n = niveau(p, id), R = [], une = (k, titre, don) => { const c = `${id}/${k}`; if (p.recus[c]) return; p.recus[c] = Date.now(); R.push({ titre, ...offrir(p, don, look) }); }; if (n < 0) return R;
  une('p', `${q.nom} obtenu`, { prime: q.requis ? 20000 : 6000 }); if (n <= 1) une('a', `${q.court} : tout en argent`, { piece: q.piece }); if (n === 0) une('o', `${q.court} : tout en or`, { car: q.car }); if (R.length) p.t = Date.now(); return R;
}
