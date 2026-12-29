// Tous les lieux du jeu, toutes disciplines confondues.
import { TRACKS, ARENAS, DISTRICTS, GROUNDS } from './tracks.js';
import { CIRCUITS } from './circuits.js';
import { STAGES } from './rally.js';
import { HUITS } from './ouvrages.js';
import { MONDE_DEF } from './monde.js';
import { COTES, lieuBlanc } from './cotes.js';
import { TABLES } from './tables.js';
import { KARTINGS, ELECS, PIEGES } from './kart.js';
import { lieuDate } from './epoques.js';
import { FOURCHES } from './fourches.js';
import { JOUETS } from './jouets.js';
import { SERRES } from './serres.js';

export const PLACES = [...TRACKS.map((t) => ({ ...t, cat: t.cat || 'ferraille' })), ...ARENAS, ...CIRCUITS, ...STAGES, ...DISTRICTS, ...GROUNDS, ...HUITS.map((t) => ({ ...t, cat: 'ferraille', neuf: true })), ...SERRES, ...COTES, ...TABLES, ...KARTINGS, ...ELECS, ...PIEGES, ...FOURCHES, ...JOUETS];
const by = Object.fromEntries(PLACES.map((p) => [p.id, p]));
export const placeById = (id) => by[id] || (id === 'monde' ? MONDE_DEF : (lieuBlanc(id, (k) => by[k]) || lieuDate(id, (k) => by[k]))); // le pays n'est dans aucune liste de circuits
export const CATS = { ferraille: 'Circuits courts', dur: 'Circuits difficiles', f1: 'Formule 1, saison 2026', legende: 'Circuits de légende', rallye: 'Rallye', raid: 'Rallye-raid', arene: 'Arènes', quartier: 'Quartiers', cote: 'Courses de côte', mini: 'Sur la table', jouet: 'Sol du garage', kart: 'Karting', elec: 'Circuits électriques', piege: 'Parcours piégé', fourche: 'Routes à embranchements', perso: 'Mes circuits' };
// Circuits dessinés par le joueur : la liste vient de son profil et peut changer à tout moment.
export function setCustom(list) { for (let i = PLACES.length - 1; i >= 0; i--) if (PLACES[i].cat === 'perso') { delete by[PLACES[i].id]; PLACES.splice(i, 1); } for (const d of list) { const p = { ...d, cat: 'perso', laps: d.laps || 4, tier: 1 }; PLACES.push(p); by[p.id] = p; } }
export const placesOf = (cat) => PLACES.filter((p) => p.cat === cat);
