// Le monde miniature : des circuits de voitures-jouets posés sur des meubles.
// `table` : ce qui reste de plateau au-delà de la route, [gauche, haut, droite, bas] en mètres ; près de 1, on roule au bord du vide.
const B = 1.5;
export const TABLES = [
  { id: 'dejeuner', name: 'Le Petit Déjeuner', theme: 'cuisine', laps: 4, tier: 1, seed: 1201, table: [34, B, 36, 34], flaque: ['Café renversé', '#3a1f10'],
    blurb: 'Entre les tasses et les miettes. En haut, il n\'y a plus de table.',
    pts: [[-60, 70], [0, 70], [60, 70], [104, 62], [120, 34], [104, 6], [66, 2], [30, 14], [-4, 4], [-6, -26], [24, -42], [70, -40], [112, -48], [124, -74], [96, -92], [40, -92], [-20, -92], [-80, -92], [-118, -80], [-122, -46], [-96, -28], [-62, -38], [-44, -16], [-58, 14], [-98, 22], [-118, 46], [-100, 68]] },
  { id: 'gouter', name: 'Quatre Heures', theme: 'cuisine', look: 'gouter', laps: 4, tier: 2, seed: 1213, table: [34, 32, B, B], flaque: ['Confiture', '#7c1020'],
    blurb: 'La confiture colle, le bord approche, et le chat attend en bas.',
    pts: [[40, 84], [-30, 84], [-90, 82], [-118, 58], [-104, 30], [-64, 30], [-36, 50], [0, 48], [14, 20], [-10, -4], [-56, -2], [-98, -14], [-116, -46], [-94, -78], [-48, -80], [-20, -54], [18, -36], [48, -60], [84, -84], [124, -76], [134, -36], [134, 10], [134, 50], [112, 80], [80, 84]] },
  { id: 'devoirs', name: 'Les Devoirs', theme: 'bureau', laps: 4, tier: 1, seed: 1229, table: [B, B, 36, 32], flaque: ['Encre', '#0b1440'],
    blurb: 'Le cahier attendra. Deux virages donnent directement sur la moquette.',
    pts: [[-20, 76], [40, 78], [92, 70], [112, 40], [90, 14], [50, 22], [22, 36], [2, 18], [14, -8], [48, -18], [90, -18], [120, -44], [100, -76], [50, -84], [0, -84], [-60, -84], [-110, -80], [-130, -50], [-120, -18], [-84, -12], [-62, -40], [-30, -46], [-20, -16], [-44, 10], [-88, 16], [-128, 34], [-122, 66], [-80, 78]] },
  { id: 'nuitblanche', name: 'Nuit blanche', theme: 'bureau', look: 'lampe', laps: 4, tier: 2, seed: 1237, table: [32, 34, 34, B], flaque: ['Encre', '#0b1440'],
    blurb: 'Une lampe de bureau, un devoir pour demain, et personne pour surveiller.',
    pts: [[60, -78], [0, -78], [-60, -80], [-110, -74], [-126, -44], [-102, -20], [-60, -26], [-24, -40], [10, -30], [14, 2], [-18, 20], [-64, 14], [-108, 22], [-128, 52], [-106, 82], [-50, 84], [10, 84], [66, 84], [116, 80], [134, 52], [114, 28], [74, 38], [48, 20], [62, -6], [104, -10], [130, -32], [118, -66], [92, -78]] },
  { id: 'etabli', name: 'L\'Établi', theme: 'etabli', laps: 4, tier: 2, seed: 1249, table: [34, B, 34, B], ramps: [0.52], flaque: ['Huile', '#120f10'],
    blurb: 'Du papier de verre sous les pneus, des vis partout, et deux bords sur quatre sans garde-corps.',
    pts: [[-40, 64], [20, 64], [80, 64], [126, 56], [140, 28], [118, 6], [78, 12], [44, 30], [10, 16], [16, -12], [56, -24], [104, -26], [138, -46], [128, -76], [84, -82], [30, -82], [-24, -82], [-76, -82], [-124, -76], [-140, -46], [-112, -28], [-70, -38], [-38, -24], [-46, 6], [-88, 8], [-130, 14], [-142, 42], [-116, 62], [-80, 64]] },
  { id: 'copeaux', name: 'Copeaux', theme: 'etabli', look: 'soiratelier', laps: 4, tier: 1, seed: 1259, table: [34, 34, B, 32], flaque: ['Huile', '#120f10'],
    blurb: 'On balaiera demain. À droite, la caisse à outils est restée par terre, elle aussi.',
    pts: [[0, -70], [-50, -70], [-98, -66], [-122, -38], [-104, -10], [-64, -14], [-34, -34], [0, -26], [6, 6], [-24, 28], [-70, 24], [-112, 30], [-130, 58], [-108, 84], [-56, 86], [-10, 70], [30, 52], [62, 66], [102, 84], [134, 66], [136, 20], [136, -30], [118, -62], [84, -56], [66, -24], [40, -30], [36, -62]] },
].map((t) => ({ ...t, cat: 'mini' }));
