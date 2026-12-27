// Ta voiture en jouet : des circuits tracés à même le sol du garage, sous le nez de la vraie.
// `table` : la place qui reste jusqu'aux murs, [gauche, nord, droite, sud] ; `auto` : où dort la vraie voiture, [x, y, angle].
const N = [44, 84, 44, 40], HUILE = ['Huile', '#120f10'];
export const JOUETS = [
  { id: 'j-carton', name: 'Sous le pare-chocs', theme: 'garage', laps: 4, tier: 1, seed: 1601, table: N, auto: [6, -126, 0], flaque: HUILE,
    blurb: 'Quatre cartons aplatis, un rouleau de scotch, et le mécano parti déjeuner.',
    pts: [[-70, -70], [-20, -72], [40, -72], [92, -70], [118, -48], [104, -22], [66, -18], [36, -34], [6, -26], [6, 4], [40, 16], [84, 10], [116, 24], [114, 56], [78, 70], [30, 66], [-6, 46], [-40, 40], [-62, 58], [-98, 66], [-122, 44], [-112, 14], [-76, 8], [-46, -4], [-52, -30], [-88, -32], [-116, -46], [-104, -68]] },
  { id: 'j-orange', name: 'La Piste orange', theme: 'garage', look: 'porteouverte', laps: 4, tier: 1, seed: 1611, table: N, auto: [-8, -126, Math.PI], ramps: [0.08], flaque: HUILE,
    blurb: 'Du plastique qui s\'emboîte, un tremplin, et la porte du garage ouverte sur le soir.',
    pts: [[-90, 72], [-30, 74], [30, 74], [90, 72], [122, 54], [124, 22], [98, 4], [62, 10], [34, 28], [2, 24], [-4, -4], [24, -22], [64, -26], [104, -34], [118, -60], [90, -76], [40, -76], [-10, -74], [-40, -56], [-44, -24], [-64, 0], [-98, -2], [-112, -26], [-138, -20], [-142, 14], [-126, 50]] },
  { id: 'j-vidange', name: 'Jour de vidange', theme: 'garage', look: 'vidange', laps: 4, tier: 2, seed: 1621, table: N, auto: [20, -128, 0.05], flaque: HUILE, flaques: 8,
    blurb: 'On a étalé le journal de la veille. L\'huile, elle, est tombée à côté.',
    pts: [[0, 70], [50, 72], [100, 66], [122, 40], [108, 12], [70, 8], [44, 26], [14, 18], [16, -12], [50, -26], [92, -22], [122, -42], [110, -70], [62, -78], [10, -78], [-40, -76], [-90, -78], [-124, -60], [-122, -28], [-90, -16], [-54, -34], [-22, -24], [-24, 8], [-58, 18], [-96, 14], [-126, 36], [-112, 66], [-56, 72]] },
  { id: 'j-nuit', name: 'Extinction des feux', theme: 'garage', look: 'baladeuse', laps: 4, tier: 2, seed: 1631, table: N, auto: [-20, -126, Math.PI], flaque: HUILE,
    blurb: 'Tout le monde dort, sauf trois baladeuses et huit voitures de sept centimètres.',
    pts: [[60, -72], [0, -74], [-60, -74], [-112, -66], [-130, -36], [-110, -8], [-70, -6], [-36, -26], [0, -32], [30, -18], [24, 12], [-8, 26], [-50, 24], [-96, 28], [-126, 50], [-108, 76], [-60, 80], [-4, 72], [44, 56], [84, 66], [122, 70], [138, 42], [118, 14], [82, 6], [80, -22], [112, -38], [120, -62], [96, -74]] },
].map((t) => ({ ...t, cat: 'jouet' }));
export const TAILLE_VRAIE = 142; // longueur de la vraie voiture, vue par un jouet
