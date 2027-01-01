// Les monuments : des dizaines de circuits à la suite. Un téléphone ne tient pas trente décors en mémoire,
// alors on roule par étapes : quelques circuits d'un trait, puis une pause. Le chrono, lui, s'additionne du premier au dernier.
import { placesOf, placeById, cumulable, idCumul } from './places.js';

// le tour du monde, de proche en proche
const MONDE = 'lemans silverstone brands zandvoort spa nordschleife hockenheim spielberg budapest vignes dijon magny charade ricard mille monaco monza imola mugello barcelone madrid portimao kyalami istanbul bakou sakhir lusail yas jeddah sepang singapour macao shanghai suzuka fuji melbourne bathurst laguna vegas austin mexico interlagos miami sebring daytona road_atlanta indianapolis roadamerica watkins montreal'.split(' ');
const TRENTE = 'lemans silverstone zandvoort spa nordschleife hockenheim spielberg budapest dijon monaco monza imola barcelone portimao kyalami istanbul bakou yas sepang singapour suzuka fuji melbourne bathurst laguna austin interlagos daytona indianapolis montreal'.split(' ');
const de = (...C) => C.flatMap((c) => placesOf(c).filter(cumulable).map((p) => p.id));
const LISTE = [
  { id: 'trente', nom: 'Le monument', dit: 'Trente circuits, le tour du monde en une fois. Il part du Mans et finit à Montréal.', L: () => TRENTE },
  { id: 'cinquante', nom: 'Le grand monument', dit: 'Cinquante circuits : toute la Formule 1, toutes les légendes, et deux routes de montagne.', L: () => MONDE },
  { id: 'f1', nom: 'Toute la Formule 1', dit: 'La saison 2026 entière, dans l\'ordre du calendrier.', L: () => de('f1') },
  { id: 'legendes', nom: 'Toutes les légendes', dit: 'Du Mans à l\'Amérique, en passant par la Boucle Nord.', L: () => de('legende') },
  { id: 'perdus', nom: 'Tous les disparus', dit: 'Reims, Rouen, le vieux Spa, Montjuïc et Monza : des routes où l\'on ne court plus.', L: () => de('perdu') },
  { id: 'courts', nom: 'Tous les circuits courts', dit: 'Ceux de la Côte de Fer, ponts et carrefours compris.', L: () => de('ferraille') },
  { id: 'durs', nom: 'Tous les difficiles', dit: 'Étroits, tout en angles droits et en chicanes. Court, mais sans repos.', L: () => de('dur') },
  { id: 'terre', nom: 'Terre, neige et sable', dit: 'Les huit spéciales de rallye, puis les quatre étapes du désert.', L: () => de('rallye', 'raid') },
  { id: 'table', nom: 'Toutes les miniatures', dit: 'Du petit déjeuner à l\'établi, en voiture de poche.', L: () => de('mini') },
  { id: 'miens', nom: 'Tous mes circuits', dit: 'Ceux que tu as dessinés, à la suite.', L: () => de('perso') },
  { id: 'tout', nom: 'Absolument tout', dit: 'Les courts, les difficiles, les miniatures, puis tous les grands. Prévois plusieurs soirs.', L: () => de('ferraille', 'dur', 'mini', 'f1', 'legende', 'rallye', 'raid') },
];
// ceux qu'on peut lancer : il faut au moins deux circuits
export const monuments = () => LISTE.map((m) => ({ ...m, L: m.L() })).filter((m) => m.L.length > 1);
export const monumentDe = (id) => monuments().find((m) => m.id === id) || null;
export const nomMonument = (id) => LISTE.find((m) => m.id === id)?.nom || 'Monument';

// Les étapes : cinq grands circuits d'un trait, ou six petits. Grands et petits ne se mélangent pas, et aucune étape n'a qu'un circuit.
const PAR = { grand: 5, petit: 6 };
export function etapesM(m) {
  const E = []; for (const big of [false, true]) { const L = m.L.filter((id) => !!placeById(id).big === big); if (!L.length) continue; const n = Math.ceil(L.length / (big ? PAR.grand : PAR.petit)); for (let k = 0, a = 0; k < n; k++) { const nb = Math.floor(L.length / n) + (k < L.length % n ? 1 : 0); E.push(L.slice(a, a + nb)); a += nb; } }
  return E;
}
export const lieuxM = (m) => etapesM(m).map((L) => (L.length > 1 ? idCumul(L) : L[0]));
// combien de circuits avant cette étape, et en tout
export const compteM = (places, k) => { const N = places.map((id) => placeById(id)?.cumul?.length || 1), s = (L) => L.reduce((a, b) => a + b, 0); return { avant: s(N.slice(0, k)), tous: s(N) }; };
