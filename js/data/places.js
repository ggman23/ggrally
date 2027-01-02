// Tous les lieux du jeu, toutes disciplines confondues.
import { TRACKS, ARENAS, DISTRICTS, GROUNDS } from './tracks.js';
import { CIRCUITS } from './circuits.js';
import { STAGES } from './rally.js';
import { HUITS } from './ouvrages.js';
import { MONDE_DEF } from './monde.js';
import { villeById } from './ville.js';
import { COTES, lieuBlanc } from './cotes.js';
import { COLS, ROUTES, colById } from './cols.js';
import { TABLES } from './tables.js';
import { KARTINGS, ELECS, PIEGES } from './kart.js';
import { lieuDate } from './epoques.js';
import { FOURCHES } from './fourches.js';
import { JOUETS } from './jouets.js';
import { SERRES } from './serres.js';
import { BOUCLES } from './boucles.js';
import { GLACES } from './glace.js';
import { RALLYCROSS } from './rallycross.js';
import { selById } from './sel.js';

export const PLACES = [...TRACKS.map((t) => ({ ...t, cat: t.cat || 'ferraille' })), ...ARENAS, ...CIRCUITS, ...STAGES, ...GLACES, ...DISTRICTS, ...GROUNDS, ...HUITS.map((t) => ({ ...t, cat: 'ferraille', neuf: true })), ...SERRES, ...COTES, ...TABLES, ...KARTINGS, ...ELECS, ...PIEGES, ...FOURCHES, ...RALLYCROSS, ...JOUETS, ...BOUCLES];
const by = Object.fromEntries(PLACES.map((p) => [p.id, p]));
// « lemans~vrai » : le même circuit, mètre pour mètre. Les plus longs sont d'ordinaire raccourcis pour tenir en une partie
const entiers = new Map(), lieuVrai = (id) => { if (typeof id !== 'string' || !id.endsWith('~vrai')) return undefined; if (!entiers.has(id)) { const p = by[id.slice(0, -5)]; entiers.set(id, p?.big && p.sc ? { ...p, id, sc: Math.max(0.62, p.sc), vrai: p.id } : undefined); } return entiers.get(id); };
export const placeById = (id) => by[id] || selById(id) || (id === 'monde' ? MONDE_DEF : villeById(id) || colById(id) || (lieuCumul(id) || lieuVrai(id) || lieuBlanc(id, (k) => by[k]) || lieuDate(id, (k) => by[k]))); // le pays n'est dans aucune liste de circuits

// une route ouverte : on part d'un bout, on arrive à l'autre, et on n'en fait pas le tour
export const ouverte = (p) => !!(p?.col || p?.mont);

// --- cumul : plusieurs circuits mis bout à bout pour n'en faire qu'un seul, énorme. Le lieu s'écrit « cumul:a+b+c »
export const MAX_CUMUL = 12;
const CUMUL = 'cumul:', AVEC = ['ferraille', 'dur', 'mini', 'perso', 'f1', 'legende', 'perdu', 'rallye', 'raid', 'glace'], cumuls = new Map();
export const cumulable = (p) => !!p && AVEC.includes(p.cat) && !p.arena && !p.lacets && !p.fourches;
export const idCumul = (L) => CUMUL + L.join('+');
export const partiesC = (id) => (typeof id === 'string' && id.startsWith(CUMUL) ? id.slice(CUMUL.length).split('+') : null);
// pourquoi ces circuits ne vont pas ensemble ; vide si tout va bien
export function soucisCumul(L, lire = (id) => by[id]) { const P = L.map(lire); return L.length < 2 ? 'Un cumul demande au moins deux circuits.' : L.length > MAX_CUMUL ? `Un cumul va jusqu'à ${MAX_CUMUL} circuits.` : new Set(L).size < L.length ? 'Un circuit y est deux fois.' : !P.every(cumulable) ? 'Un de ces circuits ne peut pas entrer dans un cumul.' : P.some((p) => !p.big !== !P[0].big) ? 'Un cumul ne mélange pas circuits courts et grands circuits.' : ''; }
function lieuCumul(id) {
  if (cumuls.has(id)) return cumuls.get(id); const L = partiesC(id); if (!L || soucisCumul(L)) return undefined; const P = L.map((k) => by[k]), durs = L.length === SERRES.length && P.every((p) => p.cat === 'dur');
  const d = { id, cat: 'cumul', cumul: L, name: durs ? `Les ${L.length} difficiles d'un trait` : `Cumul de ${L.length} circuits`, court: `Cumul : ${P[0].name}, ${P[1].name}${L.length > 2 ? ` et ${L.length - 2} autre${L.length > 3 ? 's' : ''}` : ''}`, blurb: `${P.map((p) => p.name).join(', ')}.`, big: !!P[0].big, theme: P[0].theme, seed: P[0].seed, laps: 3, tier: 1, traits: `${L.length} circuits à la suite` }; cumuls.set(id, d); return d;
}
export const CATS = { ferraille: 'Circuits courts', dur: 'Circuits difficiles', f1: 'Formule 1, saison 2026', legende: 'Circuits de légende', perdu: 'Circuits disparus', rallye: 'Rallye', raid: 'Rallye-raid', glace: 'Circuits de glace', arene: 'Arènes', quartier: 'Quartiers', cote: 'Courses de côte', mini: 'Sur la table', jouet: 'Sol du garage', kart: 'Karting', elec: 'Circuits électriques', piege: 'Parcours piégé', fourche: 'Routes à embranchements', rx: 'Rallycross', rue: 'Dans les rues', col: 'Les grands cols', vraie: 'Vraies routes de course', perso: 'Mes circuits' };
// Circuits dessinés par le joueur : la liste vient de son profil et peut changer à tout moment.
export function setCustom(list) { cumuls.clear(); for (let i = PLACES.length - 1; i >= 0; i--) if (PLACES[i].cat === 'perso') { delete by[PLACES[i].id]; PLACES.splice(i, 1); } for (const d of list) { const p = { ...d, cat: 'perso', laps: d.laps || 4, tier: 1 }; PLACES.push(p); by[p.id] = p; } }
export const placesOf = (cat) => (cat === 'col' ? COLS : cat === 'vraie' ? ROUTES : PLACES.filter((p) => p.cat === cat));
