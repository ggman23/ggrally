// Circuits à ponts, croisements et tunnels. `noeuds` : ce que devient chaque croisement, de gauche à droite ;
// `tunnels` : entrée et sortie de chaque galerie.
export const HUITS = [
  {
    id: 'huit', name: 'Le Huit', theme: 'desert', look: 'soir', laps: 6, tier: 1, seed: 823, hw: 8.6,
    blurb: 'Un huit, une seule intersection, aucune priorité. Le reste se règle entre pare-chocs.',
    pts: [[-138, 14], [-134, 44], [-108, 64], [-74, 56], [-44, 34], [-18, 12], [18, -14], [48, -38], [84, -58], [116, -44], [132, -10], [130, 28], [108, 56], [72, 54], [42, 32], [14, 8], [-20, -20], [-50, -44], [-84, -62], [-118, -50], [-138, -18]],
    noeuds: ['niveau'],
  },
  {
    id: 'viaduc', name: 'Le Viaduc', theme: 'forest', laps: 4, tier: 1, seed: 811,
    blurb: 'Un pont de pierre au-dessus des hêtres, un tunnel dessous. Les trains sont partis, les moteurs sont restés.',
    pts: [[-24, 88], [26, 88], [76, 82], [116, 62], [120, 28], [90, 8], [48, 0], [8, -10], [-34, -22], [-76, -34], [-116, -52], [-150, -36], [-152, 2], [-122, 22], [-84, 16], [-54, -6], [-30, -40], [-6, -72], [34, -90], [82, -88], [122, -74], [156, -48], [164, -8], [160, 34], [152, 76], [120, 104], [78, 118], [20, 122], [-40, 122], [-96, 114], [-122, 92], [-108, 66], [-68, 78]],
    noeuds: ['pont'], tunnels: [[[150, -54], [162, 30]]],
  },
  {
    id: 'echangeur', name: 'L\'Échangeur', theme: 'neon', look: 'nuit', laps: 4, tier: 2, seed: 829, hw: 7.4,
    blurb: 'Une autoroute jamais finie. On passe dessous, on passe dessous encore, puis on passe dessus.',
    pts: [[-36, 86], [14, 86], [64, 84], [112, 78], [142, 52], [136, 20], [106, 0], [66, -12], [26, -24], [-16, -36], [-58, -48], [-100, -60], [-138, -52], [-150, -20], [-128, 4], [-92, 8], [-60, 0], [-34, -22], [-10, -54], [18, -84], [62, -96], [108, -88], [128, -62], [104, -44], [70, -48], [46, -30], [22, 0], [-8, 24], [-50, 36], [-100, 38], [-136, 52], [-128, 80], [-86, 86]],
    noeuds: ['pont', 'pont'],
  },
  {
    id: 'galeries', name: 'Les Galeries', theme: 'snow', laps: 4, tier: 2, seed: 853,
    blurb: 'La montagne est percée de part en part. Dedans, il fait sec ; dehors, il fait froid.',
    pts: [[-30, 78], [20, 80], [68, 74], [104, 52], [98, 18], [62, 2], [24, 10], [-12, 26], [-44, 8], [-34, -24], [4, -34], [48, -34], [92, -36], [132, -26], [160, 2], [186, -20], [180, -60], [146, -82], [100, -86], [52, -82], [8, -84], [-36, -80], [-76, -62], [-96, -28], [-98, 8], [-100, 44], [-76, 70]],
    tunnels: [[[2, -34], [96, -35]], [[60, -83], [-66, -68]]],
  },
  {
    id: 'mine', name: 'La Mine', theme: 'quarry', laps: 4, tier: 2, seed: 859,
    blurb: 'Une galerie de cent mètres, puis un carrefour. Personne n\'a mis de feu tricolore.',
    pts: [[78, 94], [28, 96], [-20, 92], [-68, 96], [-116, 86], [-140, 54], [-126, 20], [-88, 8], [-48, 16], [-8, 28], [32, 24], [68, 10], [106, -8], [142, -30], [150, -66], [116, -92], [66, -96], [10, -96], [-50, -94], [-104, -86], [-130, -58], [-102, -34], [-56, -38], [-10, -46], [30, -36], [48, -6], [52, 30], [76, 56], [118, 52], [152, 62], [146, 88], [116, 94]],
    noeuds: ['niveau'], tunnels: [[[56, -96], [-56, -94]]],
  },
  {
    id: 'noeud', name: 'Le Nœud', theme: 'refinery', look: 'nuit', laps: 4, tier: 3, seed: 877,
    blurb: 'Trois boucles, deux ponts, un carrefour. Même le plan se perd.',
    pts: [[30, -122], [54, -98], [69, -55], [59, -4], [25, 43], [-25, 76], [-78, 87], [-122, 75], [-142, 47], [-132, 12], [-93, -21], [-34, -39], [34, -39], [93, -21], [132, 12], [142, 47], [122, 75], [78, 87], [25, 76], [-25, 43], [-59, -4], [-69, -55], [-54, -98], [-30, -122]],
    noeuds: ['pont', 'niveau', 'pont'],
  },
];
