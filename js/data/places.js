// Tous les lieux du jeu, toutes disciplines confondues.
import { TRACKS, ARENAS } from './tracks.js';
import { CIRCUITS } from './circuits.js';
import { STAGES } from './rally.js';

export const PLACES = [...TRACKS.map((t) => ({ ...t, cat: t.cat || 'ferraille' })), ...ARENAS, ...CIRCUITS, ...STAGES];
const by = Object.fromEntries(PLACES.map((p) => [p.id, p]));
export const placeById = (id) => by[id];
export const CATS = { ferraille: 'Circuits courts', f1: 'Formule 1, saison 2026', legende: 'Circuits de légende', rallye: 'Rallye', raid: 'Rallye-raid', arene: 'Arènes' };
export const placesOf = (cat) => PLACES.filter((p) => p.cat === cat);
