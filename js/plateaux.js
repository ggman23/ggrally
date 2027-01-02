// Plusieurs catégories en piste : deux plateaux ensemble, chacun son classement. La plus rapide double, l'autre se fait doubler.
import { racerById, raceStats, rivals, field, ALL } from './data/race.js';
import { DRIVERS } from './data/drivers.js';
import { placeById } from './data/places.js';
import { rivalLevel } from './modes.js';
import { rng, clamp } from './util.js';

const tri = (...ids) => ids.map(racerById).filter(Boolean);
// dans l'ordre, de la plus rapide à la plus lente ; `un` : ce que dit la radio
export const CATP = {
  s5: { nom: 'Sport cinq litres', court: 'Sport 5 l', un: 'Une cinq litres', L: () => tri('p917', 'f512', 't70', 'gt40') },
  grc: { nom: 'Groupe C', court: 'Groupe C', un: 'Une Groupe C', L: () => tri('p956', 'p962', 'm787', 'p905', 'groupec') },
  hyper: { nom: 'Hypercars', court: 'Hypercar', un: 'Une hypercar', L: () => tri('hyper', 'f499', 'r18') },
  p3: { nom: 'Prototypes trois litres', court: 'Proto 3 l', un: 'Un prototype', L: () => tri('t333', 'ms650', 'p9083') },
  gt: { nom: 'GT', court: 'GT', un: 'Une GT', L: () => tri('gt3r', 'gt9', 'gtita', 'gtv8', 'f1gtr', 'gto') },
  tour: { nom: 'Tourisme', court: 'Tourisme', un: 'Une voiture de tourisme', L: () => tri('a155', 'm190', 'rs500', 'p406', 'm3', 'v850') },
};
const ORDRE = Object.keys(CATP), AVEC = { s5: ['p3'], p3: ['s5'], grc: ['gt'], hyper: ['gt'], gt: ['hyper', 'grc', 'tour'], tour: ['gt'] };
export const catDe = (car) => { const c = typeof car === 'string' ? racerById(car) : car; return c ? ORDRE.find((k) => CATP[k].L().some((q) => q.id === c.id)) || null : null; };
export const avecQui = (car) => AVEC[catDe(car)] || [];
export const deuxCat = (o) => !!o.cats && avecQui(o.car).includes(o.cats);
export const plusVite = (a, b) => ORDRE.indexOf(a) < ORDRE.indexOf(b);

// Le plateau complet, sans le joueur : sa catégorie calée sur sa voiture, l'autre sur la voiture du milieu de la sienne. L'écart entre les deux reste le vrai.
export function plateauCat(p, o) {
  const car = racerById(o.car), big = !!placeById(o.track).big, moi = catDe(car), R = rng(o.seed || 1), n = clamp(o.size || 12, 6, 16), nA = Math.ceil(n / 2) - 1, D = field(DRIVERS, n - 1, R), lv = rivalLevel(p, o.car);
  const faire = (cat, L, ref, k, seed) => { const C = CATP[cat].L().filter((c) => c === car || !c.an || Math.abs(c.an - (ref.an || 2010)) < 30), proches = C.length > 4 ? C.filter((c) => c !== car).sort((a, b) => Math.abs(a.vmax - ref.vmax) - Math.abs(b.vmax - ref.vmax)).slice(0, 4).concat(C.includes(car) ? [car] : []) : C, st = raceStats(ref, {}, big); return rivals(L, ref, { lv, seed, mixed: proches, big }).map((e) => { const s0 = raceStats(e.car, {}, big); for (const q of ['vmax', 'acc', 'grip', 'brk', 'df']) e.stats[q] += st[q] * (e.stats[q] / s0[q] || 1) * k - e.stats[q] * k; return { ...e, cat }; }); };
  const autre = CATP[o.cats].L(), mil = autre.slice().sort((a, b) => a.vmax - b.vmax)[autre.length >> 1];
  return [...faire(moi, D.slice(0, nA), car, 0.7, o.seed || 1), ...faire(o.cats, D.slice(nA), mil, 0.5, (o.seed || 1) + 7)];
}
// La grille : par catégorie, le joueur au milieu de la sienne. `inverse` : les plus lentes partent devant.
export function grilleCat(L, me, o) {
  const moi = catDe(o.car), A = L.filter((e) => e.cat === moi).sort((a, b) => b.skill - a.skill), B = L.filter((e) => e.cat === o.cats).sort((a, b) => b.skill - a.skill); A.splice(Math.round(A.length * 0.55), 0, { ...me, cat: moi });
  const devant = plusVite(moi, o.cats) !== !!o.inverse; return (devant ? [...A, ...B] : [...B, ...A]).map((e, i) => ({ ...e, slot: i }));
}
// Les voitures d'une catégorie dans l'ordre de la course, et la place d'une voiture dans la sienne.
export const ordreCat = (r, cat) => r.order.filter((c) => c.cat === cat);
export const placeCat = (r, c) => { let n = 1; for (const q of r.order) { if (q === c) return n; if (q.cat === c.cat) n++; } return n; };
// Une voiture d'une catégorie plus rapide revient sur `p` : moins d'une seconde derrière, et elle gagne du terrain.
export function quiArrive(r, p) {
  let best = null, d0 = 1e9; for (const c of r.cars) { if (c === p || c.dead || c.finished || !c.cat || c.cat === p.cat || !plusVite(c.cat, p.cat) || c.pit) continue; const L = r.track.len, d = (((p.prog - c.prog) % L) + L) % L; if (d > 1 && d < Math.max(14, c.vf * 1.3) && c.vf > p.vf - 1 && d < d0) { d0 = d; best = c; } } return best;
}
