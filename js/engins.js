// Championnats chronométrés où la voiture change : un engin par circuit (c.eng : { circuit: voiture }),
// ou une voiture pour chaque circuit, mais chacune une seule fois (c.gar : les voitures ; c.choix[joueur][manche] : celle qu'on y a mise).
// Aucun rendu ici.
import { rng } from './util.js';
import { ALL, CLASSES, niveau, racerById } from './data/race.js';
import { placeById, partiesC } from './data/places.js';
import { conseillees } from './data/conseils.js';
import { lieuC, qui } from './coupe.js';
import { changerEngin } from './arcade.js';

const plats = (L) => L.flatMap((id) => partiesC(id) || [id]);
// de quoi courir ici sans y passer la journée : sur un grand circuit, les plus lents restent au garage
const courent = (id) => { const big = !!placeById(id)?.big; return ALL.filter((c) => !c.caisse && c.cls !== 'caisse' && (!big || niveau(c) > 0.66)); };
// au hasard, mais jamais deux fois le même genre à la suite, ni deux fois la même voiture tant qu'il en reste
export function auHasard(places, seed) {
  const R = rng(seed), vus = new Set(), K = Object.keys(CLASSES); let der = null; return places.map((id) => { const L = courent(id), G = K.filter((k) => k !== der && L.some((c) => c.cls === k && !vus.has(c.id))), k = R.pick(G.length ? G : K.filter((q) => L.some((c) => c.cls === q))), P = L.filter((c) => c.cls === k), N = P.filter((c) => !vus.has(c.id)), c = R.pick(N.length ? N : P); der = k; vus.add(c.id); return c.id; });
}
// les mieux adaptées : la première du lieu qui ne sert pas encore ailleurs
export function adaptees(places) { const vus = new Set(); return places.map((id) => { const L = conseillees(id), q = L.find((k) => !vus.has(k)) || ALL.find((c) => !vus.has(c.id) && CLASSES[c.cls]?.cat.includes(placeById(id).cat))?.id || L[0] || 'mono'; vus.add(q); return q; }); }
// ce qui est réglé, complété au hasard là où il manque une voiture
export function completer(places, eng = {}) { const H = auHasard(places, 41 + places.length); return Object.fromEntries(places.map((id, i) => [id, racerById(eng[id]) ? eng[id] : H[i]])); }
export function garage(places, gar = []) { const L = [...new Set(gar.filter(racerById))].slice(0, places.length), H = auHasard(places, 97).concat(ALL.map((c) => c.id)); for (const id of H) { if (L.length >= places.length) break; if (!L.includes(id)) L.push(id); } return L; }

// --- pendant la partie ------------------------------------------------------------------------------------
export const reste = (c, i = qui(c)) => (c.gar || []).filter((id) => !(c.choix?.[i] || []).some((q, k) => q === id && k !== c.round));
export const voitureC = (c, i = qui(c), k = c.round) => (c.eng ? c.eng[partiesC(lieuC(c, k))?.[0] || lieuC(c, k)] || c.car : c.gar ? c.choix?.[i]?.[k] || (k === c.round && reste(c, i).length === 1 ? reste(c, i)[0] : null) : c.car);
export const enginsC = (c, k = c.round) => { const L = c.eng && partiesC(lieuC(c, k)); return L ? L.map((id) => c.eng[id] || c.car) : null; };
export function choisir(c, id, i = qui(c)) { if (!reste(c, i).includes(id) || c.results[c.round]?.[i]) return false; ((c.choix ||= [])[i] ||= [])[c.round] = id; return true; }
// ce que les pilotes artificiels mettent où : les plus rapides sur les plus longs, avec d'autant plus d'erreurs qu'ils sont moins bons
export function ordreB(places, gar, skill, seed) {
  const R = rng(seed), long = (id) => { const p = placeById(id); return p?.km || (p?.big ? 5 : 1); }, P = places.map((id, k) => [k, long(id)]).sort((a, b) => b[1] - a[1]), G = gar.slice().sort((a, b) => niveau(racerById(b)) - niveau(racerById(a))), o = []; P.forEach(([k], i) => (o[k] = G[i]));
  for (let n = Math.round((1 - skill) * places.length * 2.4); n > 0; n--) { const a = R.int(0, places.length - 1), b = R.int(0, places.length - 1); [o[a], o[b]] = [o[b], o[a]]; } return o;
}
// relue d'un fichier : des voitures qui existent, et une par circuit
export function engSains(c, auto) { if (c.eng) return typeof c.eng === 'object' && plats(c.places).every((id) => auto(c.eng[id])); if (c.gar) { if (!Array.isArray(c.gar) || c.gar.length !== c.places.length || !c.gar.every(auto)) return false; c.choix = c.players.map((_, i) => (Array.isArray(c.choix?.[i]) ? c.choix[i] : []).map((q) => (c.gar.includes(q) ? q : null))); } return true; }
export const lieuxPlats = plats;

// un cumul où la voiture change à l'entrée de chaque circuit, sans s'arrêter. L : [[voiture, réglages]…]
export class Enfilade {
  constructor(L) { this.L = L; this.k = 0; this.loin = 0; }
  step(r) {
    const C = r.track.cumul, P = r.player, T = r.track; if (!C || P.finished) return; this.loin = Math.max(this.loin, P.prog); const s = this.loin % T.len, i = Math.min(T.n - 1, Math.floor(s / T.ds)), k = C.segs[C.segOf[i]].s; if (k === this.k || (!k && this.loin > T.len * r.laps - 400)) return;
    this.k = k; const [car, st] = this.L[k % this.L.length]; if (car !== P.car) changerEngin(r, P, car, { st });
  }
}
