// Les circuits de la Côte de Fer. `pts` : points de passage [x, y, demi-largeur?] ;
// la route est une courbe fermée lissée. `cuts` : raccourcis en terre.
import { TERRAINS } from './sports.js';
export const TRACKS = [
  {
    id: 'port', name: 'Port-Rouille', theme: 'port', laps: 4, tier: 1, seed: 11,
    blurb: 'Grues, conteneurs et flaques de gasoil. On démarre toujours ici.',
    pts: [[-90, 62], [-30, 64], [30, 62], [84, 60], [112, 40], [108, 10], [80, -4], [50, 6], [24, 18], [-4, 6], [0, -22], [32, -36], [72, -40], [92, -62], [70, -84], [20, -84], [-40, -82], [-92, -78], [-118, -54], [-104, -26], [-72, -16], [-58, 8], [-84, 26], [-116, 36], [-116, 56]],
    cuts: [{ pts: [[-66, -14], [-34, -2], [-10, 4]], w: 4.2 }],
  },
  {
    id: 'carriere', name: 'La Carrière Blanche', theme: 'quarry', laps: 4, tier: 1, seed: 23,
    blurb: 'Craie, éboulis et tremplins. Un pneu fatigué ne finit pas ici.',
    pts: [[-60, 78], [0, 80], [56, 74], [98, 58], [116, 24], [96, -4], [62, -8], [44, 16], [18, 34], [-14, 24], [-18, -8], [8, -30], [48, -44], [84, -58], [76, -88], [30, -94], [-20, -84], [-54, -60], [-60, -26], [-66, 4], [-100, 10], [-126, 34], [-112, 66]],
    cuts: [{ pts: [[58, -8], [36, -16], [12, -28]], w: 4 }],
    ramps: [0.045, 0.61],
  },
  {
    id: 'bois', name: 'Bois-Brûlé', theme: 'forest', laps: 4, tier: 1, seed: 37,
    blurb: 'La scierie, ses grumes, ses virages aveugles sous les hêtres roux.',
    pts: [[-70, 70], [-20, 78], [24, 64], [52, 40], [88, 46], [122, 34], [126, 0], [98, -22], [60, -14], [28, 4], [-2, 28], [-34, 32], [-50, 8], [-30, -18], [6, -34], [46, -52], [58, -84], [22, -100], [-22, -88], [-54, -62], [-88, -44], [-118, -18], [-120, 24], [-104, 56]],
    cuts: [{ pts: [[-46, -4], [-64, -28], [-76, -48]], w: 4 }],
  },
  {
    id: 'neon', name: 'Néon-Plage', theme: 'neon', laps: 4, tier: 2, seed: 41,
    blurb: 'La station balnéaire ne dort jamais. La pluie non plus.',
    pts: [[-80, 70], [-20, 70], [40, 70], [92, 68], [116, 44], [100, 18], [62, 20], [30, 34], [-2, 24], [-6, -6], [22, -20], [62, -16], [100, -28], [112, -60], [88, -84], [40, -82], [10, -62], [-24, -54], [-56, -72], [-96, -80], [-124, -58], [-118, -24], [-84, -12], [-60, 8], [-74, 30], [-106, 38], [-112, 58]],
    cuts: [{ pts: [[-56, 2], [-34, -2], [-10, 2]], w: 4.4 }],
  },
  {
    id: 'epaves', name: 'Le Cimetière des Ailes', theme: 'desert', laps: 4, tier: 2, seed: 53,
    blurb: 'Des avions de ligne désossés dans le sel. Ça file droit, et vite.',
    pts: [[-100, 66], [-40, 74], [30, 72], [100, 72], [134, 48], [126, 12], [86, 6], [46, 18], [10, 32], [-24, 14], [-10, -16], [36, -22], [92, -24], [128, -46], [112, -80], [60, -88], [0, -76], [-50, -92], [-104, -88], [-134, -60], [-118, -24], [-76, -18], [-66, 14], [-98, 26], [-128, 42]],
    cuts: [{ pts: [[76, 8], [70, -8], [66, -22]], w: 4.4 }],
    ramps: [0.09, 0.47],
  },
  {
    id: 'col', name: 'Col du Gypaète', theme: 'snow', laps: 4, tier: 2, seed: 67,
    blurb: 'Deux mille mètres, de la glace à l\'ombre et le vide pour public.',
    pts: [[-60, 84], [-10, 74], [30, 84], [76, 76], [96, 48], [66, 28], [28, 36], [-10, 32], [-22, 4], [8, -10], [50, -4], [90, -8], [118, -34], [98, -62], [58, -56], [24, -44], [-8, -58], [2, -90], [-32, -104], [-70, -88], [-72, -54], [-54, -28], [-70, 0], [-104, 14], [-116, 48], [-96, 76]],
    cuts: [{ pts: [[-56, -20], [-36, -8], [-16, -6]], w: 4 }],
  },
  {
    id: 'raffinerie', name: 'Raffinerie 9', theme: 'refinery', laps: 5, tier: 3, seed: 79,
    blurb: 'Torchères, pipelines et nappes d\'huile. Personne n\'a la clé du robinet.',
    pts: [[-90, 72], [-30, 72], [26, 74], [52, 52], [84, 40], [120, 50], [136, 24], [116, -6], [74, -2], [40, 12], [6, 32], [-28, 26], [-34, -4], [-4, -22], [40, -26], [84, -34], [112, -58], [84, -86], [34, -78], [-8, -60], [-48, -72], [-92, -88], [-126, -66], [-114, -34], [-76, -24], [-68, 6], [-96, 26], [-122, 44], [-116, 66]],
    cuts: [{ pts: [[56, 4], [58, -12], [56, -28]], w: 4.2 }],
  },
  {
    id: 'bastion', name: 'Le Bastion', theme: 'arena', laps: 5, tier: 3, seed: 97,
    blurb: 'La vieille citadelle transformée en arène. Le public veut de la tôle.',
    pts: [[-70, 64], [-10, 66], [50, 64], [92, 54], [108, 22], [88, -4], [50, -2], [26, 22], [-10, 30], [-40, 14], [-32, -16], [6, -22], [46, -34], [88, -44], [98, -74], [60, -90], [10, -82], [-36, -88], [-84, -80], [-108, -50], [-88, -22], [-82, 8], [-106, 32], [-100, 58]],
    cuts: [{ pts: [[-84, -10], [-62, -8], [-40, -4]], w: 4.4 }],
    ramps: [0.05],
  },
  {
    id: 'quais', name: 'Quais de Nuit', theme: 'port', look: 'nuit', laps: 4, tier: 1, seed: 740,
    blurb: 'Les mêmes grues, mais personne ne regarde. Ou presque.',
    pts: [[50, 3], [-9, -5], [-27, 18], [6, 34], [48, 44], [30, 82], [-19, 69], [-58, 50], [-86, 26], [-118, 13], [-163, 5], [-150, -35], [-125, -69], [-109, -104], [-78, -104], [-77, -61], [-93, -31], [-65, 1], [-46, -44], [-32, -69], [4, -51], [40, -34], [125, -23], [166, -20], [162, 28], [118, 12], [69, 6]],
  },
  {
    id: 'etang', name: 'Étang aux Tôles', theme: 'forest', look: 'ete', laps: 4, tier: 1, seed: 670,
    blurb: 'Le long de l\'eau, sous les hêtres verts. Le fond est plein de capots.',
    pts: [[-45, -4], [-63, 9], [-107, 27], [-115, -6], [-77, -30], [-38, -55], [5, -87], [100, -90], [99, -55], [114, -8], [119, 27], [72, 38], [35, 42], [-8, 74], [-27, 31], [20, 9], [56, -6], [58, -55], [12, -50]],
  },
  {
    id: 'taille', name: 'Front de Taille', theme: 'quarry', look: 'soir', laps: 4, tier: 1, seed: 687,
    blurb: 'On tire les mines à six heures. Le départ est à cinq heures et demie.',
    pts: [[38, -65], [73, -39], [84, 13], [80, 46], [41, 75], [-2, 53], [36, 15], [48, -13], [-9, -44], [-6, 4], [-44, 39], [-74, 39], [-141, 45], [-182, 17], [-151, -25], [-139, -69], [-137, -95], [-106, -98], [-97, -41], [-113, -1], [-68, 4], [-60, -41], [-50, -80], [-15, -91]],
  },
  {
    id: 'miroir', name: 'Le Miroir', theme: 'desert', look: 'soir', laps: 4, tier: 2, seed: 535,
    blurb: 'Du sel à perte de vue et un soleil rasant en pleine visière.',
    pts: [[-32, -67], [13, -73], [62, -65], [110, -74], [113, -40], [58, -26], [21, -31], [22, 13], [59, 21], [101, 20], [118, 57], [68, 55], [33, 54], [-15, 54], [-26, 11], [-32, -25], [-70, -14], [-64, 32], [-51, 78], [-97, 106], [-104, 65], [-115, 26], [-110, -25], [-67, -57]],
  },
  {
    id: 'jetee', name: 'La Jetée', theme: 'neon', look: 'soir', tone: { expo: 1.22 }, laps: 4, tier: 2, seed: 784,
    blurb: 'Avant que les enseignes s\'allument, la plage appartient aux moteurs.',
    pts: [[-98, -1], [-158, -2], [-172, 29], [-138, 41], [-84, 52], [-47, 44], [4, 56], [35, 71], [82, 89], [121, 85], [140, 50], [170, 14], [166, -25], [122, -29], [102, 46], [62, 26], [80, -4], [73, -51], [39, -60], [4, -68], [-39, -67], [-48, -34], [4, -32], [28, -14], [7, 20], [-28, 3], [-70, 0]],
  },
  {
    id: 'refuge', name: 'Refuge des Treize', theme: 'snow', look: 'nuit', tone: { lamps: 0.45 }, laps: 4, tier: 2, seed: 119,
    blurb: 'La dameuse passe à minuit. Vous aussi.',
    pts: [[53, 41], [15, 66], [-12, 99], [-60, 111], [-69, 72], [-127, 3], [-99, -12], [-67, 23], [-32, 62], [-5, 31], [-36, -5], [-57, -22], [-28, -74], [29, -14], [78, -31], [7, -86], [55, -104], [98, -62], [116, -43], [122, -6], [95, 16]],
  },
  {
    id: 'fourneaux', name: 'Hauts-Fourneaux', theme: 'refinery', look: 'gris', laps: 5, tier: 3, seed: 652,
    blurb: 'Pluie fine, acier chaud et cadences impossibles.',
    pts: [[-16, 67], [47, 63], [47, 24], [80, -21], [112, 3], [151, -1], [154, -27], [116, -50], [83, -56], [42, -59], [25, -13], [2, 21], [-30, 22], [1, -53], [-46, -64], [-49, -22], [-69, 20], [-108, -1], [-85, -42], [-87, -73], [-132, -76], [-139, -41], [-155, -8], [-156, 22], [-126, 32], [-85, 58], [-44, 66]],
  },
  {
    id: 'remparts', name: 'Les Remparts', theme: 'arena', look: 'jour', laps: 5, tier: 3, seed: 415,
    blurb: 'La vieille ville a sorti les tribunes. Les murs, eux, n\'ont pas bougé.',
    pts: [[-31, -63], [-1, -61], [48, -58], [62, -23], [91, 17], [81, 59], [53, 57], [50, 24], [21, -21], [-37, -18], [3, 62], [-37, 64], [-54, 21], [-91, -15], [-116, -2], [-99, 43], [-77, 88], [-137, 99], [-134, 61], [-158, 20], [-168, -16], [-141, -32], [-87, -58], [-53, -63]],
  },
];
// Arènes de démolition : une enceinte (w, h : demi-dimensions), des obstacles, pas de piste.
export const ARENAS = [
  { id: 'cuve', name: 'La Cuve', theme: 'refinery', seed: 211, blurb: 'Le fond d\'un réservoir vidé la veille. Un pilier, aucune cachette.', arena: { w: 52, h: 52, ring: 0.6, pad: 38, obst: [{ x: 0, y: 0, r: 8 }], stands: 0 } },
  { id: 'colisee', name: 'Le Colisée', theme: 'arena', tone: { expo: 1.38 }, seed: 223, blurb: 'Des tribunes tout autour. Ils ne sont pas venus voir une course.', arena: { w: 68, h: 50, ring: 0.68, obst: [{ x: -26, y: 0, r: 6.5 }, { x: 26, y: 0, r: 6.5 }], roads: [[-46, 0, 46, 0, 5], [0, -34, 0, 34, 5]], stands: 22 } },
  { id: 'patinoire', name: 'La Patinoire', theme: 'snow', look: 'nuit', tone: { asph: '#d3e6f5', wet: 0.6, lamps: 0.5 }, seed: 227, blurb: 'De la glace vive d\'un bord à l\'autre. Freiner est une opinion.', arena: { w: 58, h: 44, shape: 'carre', c: 26, ring: 0.62, pad: 99, ice: true, obst: [{ x: 0, y: 0, r: 6 }], stands: 16 } },
  { id: 'quai13', name: 'Quai 13', theme: 'port', look: 'gris', seed: 229, blurb: 'Des piles de conteneurs, des angles morts et la mer pour seule issue.', arena: { w: 66, h: 50, shape: 'carre', c: 10, ring: 0.74, pad: 99, obst: [{ x: -26, y: -14, w: 12, h: 7 }, { x: 26, y: 14, w: 12, h: 7 }, { x: 24, y: -20, w: 7, h: 6 }, { x: -24, y: 20, w: 7, h: 6 }], stands: 5 } },
  { id: 'fosse', name: 'La Fosse', theme: 'quarry', look: 'soir', seed: 233, blurb: 'Un trou dans la craie. On y descend à plusieurs, on en remonte seul.', arena: { w: 50, h: 42, ring: 0.64, bare: true, obst: [{ x: -8, y: 6, r: 6 }, { x: 14, y: -10, r: 5.5 }], stands: 0 } },
  { id: 'champ', name: 'Le Champ de Foire', theme: 'neon', seed: 239, blurb: 'Quatre manèges, seize épaves et la pluie qui fait briller le tout.', arena: { w: 72, h: 60, shape: 'carre', c: 22, ring: 0.8, pad: 24, roads: [[-60, -46, 60, 46, 5], [-60, 46, 60, -46, 5]], obst: [{ x: 0, y: 0, r: 9 }, { x: -36, y: 0, r: 7 }, { x: 36, y: 0, r: 7 }, { x: 0, y: 34, r: 6 }, { x: 0, y: -34, r: 6 }], stands: 12 } },
].map((a) => ({ ...a, cat: 'arene', laps: 1, tier: 0 }));
// Quartiers : rues à angle droit, pâtés de maisons et une ronde pour le trafic. `xs`, `ys` : axes des rues.
const quartier = (w, h, xs, ys, hw, { gone = [], place = [], loop }) => {
  const obst = [], roads = []; for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
    const k = i + ',' + j; if (gone.includes(k)) continue; const right = gone.includes(`${i + 1},${j}`) && gone.includes(`>${i},${j}`) ? 2 : 1, down = gone.includes(`v${i},${j}`) ? 2 : 1, x0 = xs[i] + hw, x1 = xs[i + right] - hw, y0 = ys[j] + hw, y1 = ys[j + down] - hw;
    if (place.includes(k)) obst.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: 6, rond: true }); else obst.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: (x1 - x0) / 2, h: (y1 - y0) / 2, bloc: true }); }
  for (const x of xs) roads.push([x, ys[0], x, ys[ys.length - 1], hw - 1.2]); for (const y of ys) roads.push([xs[0], y, xs[xs.length - 1], y, hw - 1.2]);
  const P = loop.map(([i, j]) => [xs[i], ys[j]]), L = []; P.forEach((p, q) => { const a = P[(q + P.length - 1) % P.length], b = P[(q + 1) % P.length], u = (z, d) => { const l = Math.hypot(z[0] - p[0], z[1] - p[1]); return [p[0] + ((z[0] - p[0]) / l) * d, p[1] + ((z[1] - p[1]) / l) * d]; }, turn = Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1; if (turn) { const m = u(a, 3.4), n = u(b, 3.4); L.push(u(a, 11), [(m[0] + n[0]) / 2, (m[1] + n[1]) / 2], u(b, 11)); } else L.push(p); const l = Math.hypot(b[0] - p[0], b[1] - p[1]), c = Math.max(1, Math.round((l - 22) / 16)); for (let k = 1; k < c; k++) { const d = 11 + ((l - 22) * k) / c; L.push(u(b, d)); } });
  return { w, h, shape: 'carre', c: 12, ring: 0.7, obst, roads, loop: L, stands: 0 };
};
export const DISTRICTS = [
  { id: 'vieuxport', name: 'Le Vieux-Port, la nuit', theme: 'neon', seed: 307, hw: 6.4, blurb: 'Casino, frites et rues à angle droit. On s\'y perd facilement, et c\'est bien l\'idée.', arena: quartier(150, 112, [-142, -84, -20, 34, 90, 142], [-104, -52, 4, 52, 104], 7.4, { place: ['2,1'], gone: ['v0,1', '0,2', '3,2', '>2,2'], loop: [[1, 0], [3, 0], [3, 2], [4, 2], [4, 4], [1, 4], [1, 1]] }) },
  { id: 'docks', name: 'Les Docks', theme: 'port', seed: 311, hw: 6.8, blurb: 'Des entrepôts, des conteneurs, de longues allées. Rapide, si on connaît la sortie.', arena: quartier(158, 104, [-150, -92, -30, 40, 96, 150], [-96, -44, 12, 96], 8, { place: ['1,2'], gone: ['3,0', '>2,0'], loop: [[0, 0], [2, 0], [2, 1], [4, 1], [4, 3], [0, 3]] }) },
  { id: 'vieilleville', name: 'La Vieille Ville', theme: 'arena', look: 'soir', seed: 317, hw: 5.8, blurb: 'Des pavés, des tuiles, des ruelles. La police connaît le quartier. Toi aussi.', arena: quartier(136, 108, [-129, -84, -40, 2, 46, 88, 129], [-101, -60, -18, 26, 64, 101], 6.8, { place: ['2,2', '4,1'], gone: ['v1,0', '1,1', '4,3', '>3,3'], loop: [[0, 0], [3, 0], [3, 2], [6, 2], [6, 5], [2, 5], [2, 3], [0, 3]] }) },
].map((a) => ({ ...a, cat: 'quartier', laps: 1, tier: 0 }));
// Terrains de jeu : ouverts seulement depuis les jeux d'adresse.
export const GROUNDS = [
  { id: 'tarmac', name: 'Le Tarmac', theme: 'desert', seed: 331, blurb: 'Une piste d\'aviation, des cônes et personne à blesser.', tone: { asph: '#8d8a86' }, arena: { w: 112, h: 66, shape: 'carre', c: 14, ring: 0.6, pad: 170, obst: [], stands: 0 } },
  { id: 'stade', name: 'Stade de la Tôle', theme: 'arena', look: 'ete', seed: 337, tone: { ground: ['grass', 'grass', 'grass'], night: 0, lamps: 0 }, blurb: 'Un ballon de trois mètres cinquante et pas d\'arbitre.', arena: { w: 66, h: 42, shape: 'carre', c: 10, ring: 0.6, bare: true, goal: [55, 10.5], pitch: true, obst: [{ x: 63, y: 27.5, w: 8, h: 16, but: 1 }, { x: 63, y: -27.5, w: 8, h: 16, but: 1 }, { x: -63, y: 27.5, w: 8, h: 16, but: 1 }, { x: -63, y: -27.5, w: 8, h: 16, but: 1 }], stands: 24 } },
  { id: 'bowling', name: 'Le Bowling', theme: 'neon', seed: 347, blurb: 'Une seule piste, dix quilles de trois mètres, une ligne à ne pas franchir.', tone: { wet: 0, asph: '#c08a55', weather: 'none' }, arena: { w: 78, h: 9.5, shape: 'carre', c: 3, ring: 0.5, pad: 170, obst: [], lane: { ball: -34, foul: -12, pins: 48, gut: 6.6 }, stands: 0 } },
  { id: 'piste', name: 'La Ligne', theme: 'neon', seed: 353, blurb: 'Un bout droit, un feu, deux couloirs. Personne n\'est venu pour les virages.', tone: { wet: 0, weather: 'none' }, arena: { w: 330, h: 15, shape: 'carre', c: 3, ring: 0.5, pad: 380, obst: [], drag: { depart: -196, couloir: 4.1 }, stands: 0 } },
  ...TERRAINS,
].map((a) => ({ ...a, cat: 'jeu', laps: 1, tier: 0 }));
export const trackById = (id) => TRACKS.find((t) => t.id === id);
