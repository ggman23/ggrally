// Les courses de côte : cinq montagnes inventées. `gen` dessine les lacets, `mont` règle l'altitude.
// lac : [nombre de traversées, demi-largeur, écart entre deux traversées] ; haut : dénivelé en mètres de jeu ; alt : altitudes affichées ; neige : part du dénivelé où elle commence.
const C = (id, name, pays, theme, surf, run, hw, seed, lac, mont, blurb, x = {}) => ({ id, name, pays, cat: 'cote', theme, surf, style: 'rally', run, hw, seed: seed * 13 + 5, lacets: { seed, n: lac[0], l: lac[1], pas: lac[2], onde: lac[3] || 9 }, mont, blurb, terre: 1, big: true, laps: 1, sc: 0.6, ...x });
export const COTES = [
  C('c-vignes', 'La Côte des Vignes', 'Coteaux', 'cvignes', 'bitume', 'herbe', 5, 3, [6, 118, 50, 7], { haut: 62, alt: [210, 540], neige: 9 }, 'Du goudron, des murets, des caves ouvertes. La côte pour apprendre.'),
  C('c-foret', 'Le Raidillon des Bûcherons', 'Forêt du Nord', 'cforet', 'terre', 'herbe', 5, 14, [6, 138, 54, 12], { haut: 78, alt: [380, 860], neige: 9 }, 'De la terre, des sapins, et des grumiers qui ont creusé les cordes.', { mix: [['boue', 0.16, 190]] }),
  C('c-fourches', 'Le Col des Fourches', 'Alpes', 'ccol', 'bitume', 'neige', 4.9, 27, [8, 128, 52, 8], { haut: 128, alt: [1180, 2360], neige: 0.55, arbres: 0.62 }, 'Sec en bas, blanc en haut. Onze épingles et un seul garde-corps.', { mixHaut: ['neige', 0.6] }),
  C('c-volcan', 'Le Volcan', 'Île du Sud', 'cvolcan', 'terre', 'terre', 5.4, 38, [8, 142, 55, 14], { haut: 150, alt: [640, 2680], neige: 9, arbres: 0.4 }, 'Cendre noire et pierre ponce. Ça fume encore un peu, là-haut.', { jumps: 3 }),
  C('c-nuages', 'La Montagne aux Nuages', 'Hautes Terres', 'cnuages', 'bitume', 'terre', 5.4, 52, [10, 148, 56, 13], { haut: 210, alt: [2860, 4300], neige: 0.76, arbres: 0.55 }, 'Départ dans les pins, arrivée dans le ciel. Le moteur manque d\'air, le pilote aussi.', { mix: [['terre', 0.4, 420]], mixHaut: ['terre', 0.82] }),
];
// La même montagne sous la neige (ou sous la cendre, pour le volcan) : « c-foret~blanc ». Sert à l'avalanche.
const BLANCS = new Map();
export function lieuBlanc(id, trouver) {
  if (typeof id !== 'string' || !id.endsWith('~blanc')) return undefined; if (BLANCS.has(id)) return BLANCS.get(id); const p = trouver(id.slice(0, -6)); if (p?.cat !== 'cote') return undefined; const v = p.id === 'c-volcan';
  const d = { ...p, id, jumps: 0, mixHaut: undefined, ...(v ? { nuee: true, hw: p.hw + 0.5 } : { surf: 'neige', run: 'neige', theme: 'cblanc', hw: p.hw + 0.5, mix: [['glace', 0.07, 110]], mont: { ...p.mont, neige: -9 } }) }; BLANCS.set(id, d); return d;
}
export const coteById = (id) => COTES.find((c) => c.id === id);
