// Les pistes de karting et les petits circuits électriques. Mêmes règles d'écriture que tracks.js.
export const KARTINGS = [
  { id: 'kart-port', name: 'Karting du Quai 7', theme: 'port', hw: 5.4, shoulder: 2.6, laps: 5, tier: 1, seed: 1301,
    blurb: 'Des palettes, des pneus, et un loueur qui ne rend jamais la monnaie.',
    pts: [[-60, 46], [-20, 47], [22, 46], [58, 42], [68, 24], [50, 12], [22, 16], [-4, 22], [-24, 10], [-12, -8], [18, -10], [50, -14], [66, -32], [48, -48], [14, -46], [-18, -40], [-40, -50], [-66, -44], [-72, -22], [-54, -8], [-48, 12], [-70, 26]] },
  { id: 'kart-bois', name: 'Le Karting des Écureuils', theme: 'forest', look: 'ete', hw: 5.2, shoulder: 2.6, laps: 5, tier: 1, seed: 1311,
    blurb: 'Sous les hêtres, au milieu des noisettes. Les écureuils ont porté plainte.',
    pts: [[-58, 40], [-26, 52], [6, 44], [20, 24], [44, 22], [66, 36], [80, 16], [66, -6], [38, -4], [14, -16], [28, -36], [58, -34], [74, -50], [44, -62], [6, -54], [-22, -60], [-52, -50], [-46, -26], [-16, -18], [-14, 4], [-40, 10], [-66, 2], [-80, 20]] },
  { id: 'kart-plage', name: 'Kart-sur-Mer', theme: 'neon', look: 'soir', tone: { expo: 1.22 }, hw: 5.6, shoulder: 2.6, laps: 5, tier: 2, seed: 1321,
    blurb: 'Le soir, les casques sentent la crème solaire et la gaufre.',
    pts: [[-70, 30], [-34, 36], [0, 28], [32, 38], [66, 34], [84, 14], [70, -8], [40, -4], [24, 10], [2, 4], [4, -18], [32, -28], [66, -30], [76, -50], [44, -58], [8, -50], [-20, -36], [-30, -10], [-52, -6], [-58, -30], [-44, -52], [-72, -58], [-92, -36], [-90, -4], [-90, 20]] },
  { id: 'kart-neige', name: 'La Patinoire du Col', theme: 'snow', hw: 5.6, shoulder: 2.6, laps: 5, tier: 2, seed: 1331,
    blurb: 'Ouvert toute l\'année, par erreur. Prévois des moufles.',
    pts: [[-50, 52], [-12, 56], [24, 48], [40, 26], [66, 16], [82, -6], [66, -28], [36, -22], [14, -2], [-10, 12], [-28, -2], [-14, -24], [12, -36], [34, -54], [8, -66], [-28, -58], [-50, -36], [-58, -8], [-80, 8], [-82, 36]] },
].map((t) => ({ ...t, cat: 'kart' }));

// quatre files côte à côte, posées sur un meuble : tout tient dans un seul regard
const M = 13;
export const ELECS = [
  { id: 'elec-salon', name: 'Le Tapis du salon', theme: 'cuisine', hw: 6.6, shoulder: 1.2, laps: 8, tier: 1, seed: 1401, table: [M, M, M, M], flaque: ['Café renversé', '#3a1f10'],
    blurb: 'Seize rails droits, douze courbes, et un chien qui dort au milieu.',
    pts: [[-60, 34], [-20, 36], [20, 36], [60, 34], [76, 14], [66, -8], [38, -8], [18, 6], [-6, 8], [-18, -8], [-4, -26], [26, -30], [58, -30], [72, -44], [52, -56], [10, -54], [-34, -54], [-66, -48], [-78, -22], [-80, 10]] },
  { id: 'elec-bureau', name: 'Le Bureau du patron', theme: 'bureau', hw: 6.6, shoulder: 1.2, laps: 8, tier: 2, seed: 1411, table: [M, M, M, M], flaque: ['Encre', '#0b1440'],
    blurb: 'Il est en réunion jusqu\'à onze heures. Ça laisse le temps d\'une manche.',
    pts: [[-66, 40], [-30, 44], [-6, 30], [8, 10], [30, 6], [46, 22], [66, 36], [82, 22], [80, -6], [62, -24], [36, -26], [20, -42], [-4, -50], [-26, -38], [-30, -14], [-48, -4], [-70, -12], [-86, 4], [-84, 28]] },
  { id: 'elec-etabli', name: 'Le Coin de l\'établi', theme: 'etabli', hw: 6.6, shoulder: 1.2, laps: 6, tier: 2, seed: 1421, table: [M, M, M, M], flaque: ['Huile', '#120f10'],
    blurb: 'Une longue ligne droite pour se croire fort, un tournevis au bout.',
    pts: [[-84, 44], [-40, 46], [0, 46], [44, 46], [84, 42], [94, 22], [76, 8], [48, 12], [26, 22], [4, 12], [8, -10], [36, -18], [70, -18], [88, -36], [68, -52], [28, -50], [-4, -42], [-26, -24], [-38, 0], [-58, 14], [-78, 2], [-74, -22], [-88, -40], [-108, -22], [-108, 20]] },
].map((t) => ({ ...t, cat: 'elec' }));

// arènes du grand parcours piégé : une course dans les pièges, un plancher qui s'effondre, une plate-forme et son balai
const vide = { bare: true, net: true, stands: 0 };
export const PIEGES = [
  { id: 'piege-ruee', name: 'La Ruée', theme: 'arena', look: 'jour', seed: 1501, blurb: 'Deux cent soixante mètres, et tout ce qui bouge te veut du mal.', arena: { w: 152, h: 17, shape: 'carre', c: 3, ring: 0.5, pad: 190, piege: 'ruee', obst: [], ...vide, bare: false, stands: 8 } },
  { id: 'piege-dalles', name: 'Le Plancher qui s\'en va', theme: 'neon', seed: 1511, blurb: 'Chaque dalle tient une seconde. Ne t\'arrête pas pour lire ça.', tone: { wet: 0, weather: 'none' }, arena: { w: 56, h: 46, shape: 'carre', c: 4, ring: 0.6, pad: 120, piege: 'dalles', obst: [], ...vide, bare: false } },
  { id: 'piege-balai', name: 'Le Grand Balai', theme: 'refinery', look: 'gris', seed: 1521, blurb: 'Une plate-forme, une barre qui tourne, et de moins en moins de place.', tone: { wet: 0, weather: 'none' }, arena: { w: 44, h: 44, shape: 'rond', ring: 0.6, pad: 120, piege: 'balai', obst: [], ...vide, bare: false } },
].map((t) => ({ ...t, cat: 'piege' }));
