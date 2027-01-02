// Les sports en voiture : terrains, règles affichées, barèmes. Le jeu lui-même est dans sports.js.
import { jusqua } from './joueurs.js';
import { CASSE } from './briques.js';

// --- mini-golf : neuf trous côte à côte, trois par trois. Coordonnées à l'intérieur d'un trou : x de -40 à 40, y de -24 à 24.
// m : murets [x, y, demi-largeur, demi-hauteur], r : piliers [x, y, rayon], s : sable, e : eau [x, y, rayon], h : hélice [x, y, demi-longueur, tours/s], v : chemin conseillé
const G = (nom, par, tee, trou, o = {}) => ({ nom, par, tee, trou, m: [], r: [], s: [], e: [], h: null, v: [], ...o });
const TROUS = [
  G('Tout droit', 2, [-30, 0], [27, 0], { s: [[10, 15, 6], [12, -16, 5]] }),
  G('Le coude', 3, [-28, -12], [28, -12], { m: [[0, -9, 0.9, 15]], v: [[0, 15]] }),
  G('La porte', 2, [-30, 8], [28, -6], { m: [[2, -14.5, 0.9, 9.5], [2, 14.5, 0.9, 9.5]], v: [[2, 0]] }),
  G('La mare', 3, [-30, 0], [30, 0], { e: [[2, -3, 12]], v: [[2, 17]] }),
  G('Le moulin', 3, [-30, 0], [29, 0], { m: [[2, -17.5, 1.6, 6.5], [2, 17.5, 1.6, 6.5]], h: [2, 0, 9.4, 0.2] }),
  G('Le serpent', 4, [-31, -14], [31, 14], { m: [[-12, -6, 0.9, 18], [12, 6, 0.9, 18]], v: [[-12, 18], [12, -18]] }),
  G('Les bacs à sable', 3, [-30, 10], [29, -10], { s: [[-8, 2, 7], [8, -8, 7.5], [6, 13, 6.5], [21, 4, 5]], m: [[-20, -13, 6, 0.9]] }),
  G('La forêt', 3, [-31, 0], [30, 0], { r: [[-10, 7, 3], [-6, -9, 3], [5, 1, 3], [14, 12, 3], [15, -10, 3]] }),
  G('L\'île', 4, [-30, -14], [24, 6], { e: [[24, -8, 7], [35, 6, 6.5], [24, 20, 7], [12, 17.5, 5.5], [12, -5, 5.5]], v: [[2, 6]] }),
];
export const PAS = [84, 52];
export const GOLF = TROUS.map((t, k) => { const cx = ((k % 3) - 1) * PAS[0], cy = (Math.floor(k / 3) - 1) * PAS[1], d = ([x, y, ...q]) => [x + cx, y + cy, ...q]; return { ...t, k, cx, cy, tee: d(t.tee), trou: d(t.trou), m: t.m.map(d), r: t.r.map(d), s: t.s.map(d), e: t.e.map(d), h: t.h && d(t.h), v: t.v.map(d) }; });
const murs = []; for (const s of [-0.5, 0.5]) { murs.push({ x: s * PAS[0], y: 0, w: 1, h: 79 }); murs.push({ x: 0, y: s * PAS[1], w: 127, h: 1 }); }
for (const t of GOLF) { for (const [x, y, w, h] of t.m) murs.push({ x, y, w, h }); for (const [x, y, r] of t.r) murs.push({ x, y, r }); }

// --- billard : une table de cent douze mètres, six poches
export const TABLE = { w: 56, h: 28, r: 1.35, blanche: [-28, 0], pied: 24, P: [[-53.4, -25.4, 3.3], [0, -26.9, 2.9], [53.4, -25.4, 3.3], [-53.4, 25.4, 3.3], [0, 26.9, 2.9], [53.4, 25.4, 3.3]] };
export const BILLES = [['#f2c21a'], ['#1f56c4'], ['#d9280f'], ['#5b2a86'], ['#f07818'], ['#157a3c'], ['#7e1420'], ['#f2c21a', 1], ['#1f56c4', 1], ['#15161a']];

// --- flipper : le haut de la table est vers +x. Segments [x1, y1, x2, y2], bosses [x, y, r], cibles, couloirs.
export const FLIP = {
  w: 62, h: 34, bas: -57, pivot: [-43, 14.6], lame: 11.4, repos: -0.5, leve: 0.52, // angles des batteurs, vers le bas puis vers le haut
  bosses: [[30, -11, 4.2], [30, 11, 4.2], [42, 0, 4.2], [17, 0, 3.4]],
  // couloirs latéraux, puis les deux rebonds en biais au-dessus des batteurs
  segs: [[-43, 14.6, -31, 23.4], [-43, -14.6, -31, -23.4], [-31, 23.4, -16, 23.4], [-31, -23.4, -16, -23.4], [-43, 14.6, -33, 16.4], [-43, -14.6, -33, -16.4], [-20, 18.6, -16, 23.4], [-20, -18.6, -16, -23.4], [-60, 34, -43, 26.5], [-60, -34, -43, -26.5], [48, 13, 56, 13], [48, -13, 56, -13], [48, 4.4, 56, 4.4], [48, -4.4, 56, -4.4]],
  frondes: [[-33, 16.4, -20, 18.6], [-33, -16.4, -20, -18.6]],
  cibles: [[-2, 31.4], [5, 31.4], [12, 31.4], [-2, -31.4], [5, -31.4], [12, -31.4]],
  couloirs: [[52, -8.7], [52, 0], [52, 8.7]],
};
// --- le jeu du froussard : quatre files, et de l'eau au bout
export const QUAI = { bord: 150, files: [-9, -3, 3, 9], departs: [-150, -40, 45] };
// --- boules : ligne de lancer, sol, zone du but
export const BOULES = { petanque: { depart: -51, ligne: -26, mu: 6, effet: 0.16, but: [[2, 32], [-9, 9]] }, curling: { depart: -78, ligne: -50, mu: 2.35, effet: 0.075, maison: [50, 0], R: [4, 8.4, 12.8] } };
export const STAND = { depart: -176, fin: 168, balles: 14, x: [-120, 150] };
export const TIR = { ballon: -22, depart: -47 }; // reculs depuis la ligne de but

export const TERRAINS = [
  { id: 'glace', name: 'La Cuvette gelée', theme: 'snow', look: 'nuit', seed: 409, tone: { asph: '#e6f2fb', wet: 0.45, lamps: 0.7, weather: 'none' }, blurb: 'De la glace, un palet de quatre-vingts kilos et des patins qu\'on n\'a pas.', arena: { sport: 'hockey', w: 66, h: 40, shape: 'carre', c: 22, ring: 0.6, pad: 150, ice: true, net: true, goal: [55, 9], obst: [{ x: 63, y: 26, w: 8, h: 16.4, but: 1 }, { x: 63, y: -26, w: 8, h: 16.4, but: 1 }, { x: -63, y: 26, w: 8, h: 16.4, but: 1 }, { x: -63, y: -26, w: 8, h: 16.4, but: 1 }], stands: 22 } },
  { id: 'boulodrome', name: 'Le Boulodrome', theme: 'arena', look: 'ete', seed: 419, tone: { ground: ['gravel', 'gravel', 'gravel'], night: 0, lamps: 0, wall: 'log', wall2: 'rockwall' }, blurb: 'Du gravier, des platanes, un cochonnet gros comme un tonneau.', arena: { sport: 'petanque', w: 58, h: 17, shape: 'carre', c: 4, ring: 0.6, bare: true, net: true, obst: [], stands: 7 } },
  { id: 'curling', name: 'La Piste de curling', theme: 'snow', look: 'nuit', seed: 421, tone: { asph: '#e9f4fc', wet: 0.5, lamps: 0.6, weather: 'none' }, blurb: 'Une pierre de curling pèse vingt kilos. La tienne a un volant.', arena: { sport: 'curling', w: 84, h: 14.5, shape: 'carre', c: 4, ring: 0.5, pad: 170, ice: true, net: true, obst: [], stands: 9 } },
  { id: 'golf', name: 'Le Golf des Tôles', theme: 'arena', look: 'ete', seed: 431, tone: { ground: ['grass', 'grass', 'grass'], night: 0, lamps: 0, wall: 'log', wall2: 'rockwall' }, blurb: 'Neuf trous, un moulin, une mare. Les clubs sont restés au vestiaire.', arena: { sport: 'golf', w: 126, h: 78, shape: 'carre', c: 3, ring: 0.6, bare: true, net: true, obst: murs, stands: 0 } },
  { id: 'billard', name: 'Le Tapis vert', theme: 'neon', seed: 433, tone: { wet: 0, asph: '#1c6b45', weather: 'none', wall: 'bande', wall2: 'rockwall', lamps: 0, night: 0.35, sun: ['#fff0d2', 2.7, [0.22, 0.94, -0.28]], hemi: ['#cfd8ea', '#4a5a4c', 1.05] }, blurb: 'Cent douze mètres de tapis, six poches où l\'on perdrait un scooter.', arena: { sport: 'billard', w: TABLE.w, h: TABLE.h, shape: 'carre', c: 1, ring: 0.6, pad: 170, net: true, obst: [], stands: 0 } },
  { id: 'flipper', name: 'Le Grand Flipper', theme: 'neon', seed: 439, tone: { wet: 0, asph: '#27224a', weather: 'none', wall: 'caisse', wall2: 'rockwall' }, blurb: 'La bille pèse une tonne et demie, et c\'est toi qui es dedans.', arena: { sport: 'flipper', w: FLIP.w, h: FLIP.h, shape: 'carre', c: 26, ring: 0.5, pad: 170, net: true, obst: [], stands: 0 } },
  { id: 'presse', name: 'La Cour aux épaves', theme: 'neon', seed: 457, tone: { wet: 0, asph: '#2a2d33', weather: 'none', wall: 'caisse', wall2: 'rockwall' }, blurb: 'Des voitures en cubes, empilées à l\'endroit où elles ont fini.', arena: { sport: 'briques', w: CASSE.w, h: CASSE.h, shape: 'carre', c: 1, ring: 0.5, pad: 150, net: true, obst: [], stands: 0 } },
  { id: 'stand', name: 'Le Champ de tir', theme: 'quarry', seed: 443, blurb: 'Des silhouettes en contreplaqué, et trop peu de cartouches pour toutes.', tone: { weather: 'none' }, arena: { sport: 'tir', w: 182, h: 17, shape: 'carre', c: 4, ring: 0.5, pad: 190, net: true, obst: [{ x: -74, y: 5, w: 3, h: 1.6 }, { x: -18, y: -6, w: 3, h: 1.6 }, { x: 40, y: 4, w: 3, h: 1.6 }, { x: 96, y: -4, w: 3, h: 1.6 }], stands: 0 } },
  { id: 'falaise', name: 'Le Bout du quai', theme: 'port', look: 'gris', seed: 449, blurb: 'Trois cents mètres de béton, puis plus rien.', tone: { weather: 'none' }, arena: { sport: 'froussard', w: 190, h: 14, shape: 'carre', c: 2, ring: 0.5, pad: 220, net: true, obst: [], stands: 0 } },
];

const ADV = [['robot', 'Contre un robot'], ['seul', 'Seul']], NS = jusqua();
// vs : le robot joue quand on est seul ; med : barème or, argent, bronze (mieux = plus, ou moins si `moins`)
export const SPORTS = {
  hockey: { nom: 'Hockey sur glace', court: 'Hockey', track: 'glace', go: 'Engagement', foot: true, intro: 'Le football, sur une patinoire, avec un palet qui ne s\'arrête jamais. Freine tôt : la glace, elle, ne freine pas.' },
  tirs: { nom: 'Tirs au but', court: 'Tirs au but', track: 'stade', go: 'Au point de penalty', vs: true, joueurs: NS, intro: 'Cinq frappes chacun. Prends ton élan, vise un coin, et pas deux touches. Puis change de côté : au tour de l\'autre de tirer, à toi de garder le but.', opts: { tirs: ['Frappes', [[3, '3'], [5, '5'], [8, '8']]] }, def: { tirs: 5 }, garde: 'En gardien : accélère pour monter, freine pour descendre. Gauche et droite marchent aussi.' },
  petanque: { nom: 'Pétanque', court: 'Pétanque', track: 'boulodrome', go: 'Entrer dans le rond', vs: true, joueurs: NS, intro: 'La boule, c\'est ta voiture. Prends ton élan, lâche tout à la ligne, et finis plus près du cochonnet que les autres. Chasser une voiture bien placée est très bien vu.', opts: { manches: ['Mènes', [[2, 'Deux'], [3, 'Trois'], [5, 'Cinq']]] }, def: { manches: 3 }, garde: 'Après la ligne, le moteur est coupé. Le volant donne juste un peu d\'effet.' },
  curling: { nom: 'Curling', court: 'Curling', track: 'curling', go: 'Lancer la pierre', vs: true, joueurs: NS, intro: 'Cent mètres de glace jusqu\'à la maison. Trop fort, tu traverses ; trop doux, tu bouches la piste. Les voitures les plus proches du centre marquent.', opts: { manches: ['Manches', [[2, 'Deux'], [3, 'Trois'], [5, 'Cinq']]] }, def: { manches: 3 }, garde: 'Une fois lancé, garde l\'accélérateur pour balayer : la glace fond, la voiture glisse plus loin.' },
  golf: { nom: 'Mini-golf', court: 'Mini-golf', track: 'golf', go: 'Au premier trou', joueurs: NS, intro: 'Neuf trous, une balle, le moins de coups possible, et ta voiture en guise de club. Gauche et droite pour viser, garde l\'accélérateur pour doser, lâche pour frapper.', opts: { trous: ['Parcours', [[3, '3 trous'], [6, '6 trous'], [9, '9 trous']]] }, def: { trous: 9 }, moins: true, unite: 'coup', garde: 'Le sable freine, l\'eau coûte un coup, dix coups au maximum par trou. Le frein annule une frappe mal dosée.' },
  billard: { nom: 'Billard', court: 'Billard', track: 'billard', go: 'Casser', vs: true, seul: true, joueurs: jusqua(8), intro: 'Ta voiture est la queue. Gauche et droite pour viser, garde l\'accélérateur pour doser, lâche pour frapper la blanche. Une bille rentrée, un point et tu rejoues ; la noire en vaut deux.', opts: { contre: ['Partie', ADV] }, def: { contre: 'robot' }, moins: true, unite: 'coup', med: [16, 22, 32], garde: 'La ligne claire montre où ira la blanche, puis la bille touchée. Blanche dans une poche : un point de moins.' },
  flipper: { nom: 'Flipper', court: 'Flipper', track: 'flipper', go: 'Lancer la bille', joueurs: NS, intro: 'La bille, c\'est toi. Gauche et droite lèvent les batteurs et te poussent un peu de côté. L\'accélérateur retient ta chute, sans plus.', opts: { billes: ['Billes', [[3, 'Trois'], [5, 'Cinq']]] }, def: { billes: 3 }, unite: 'point', med: [20000, 10000, 4000], garde: 'Couche les six cibles des côtés pour monter le multiplicateur. Les trois couloirs du haut le montent aussi.' },
  briques: { nom: 'Casse-briques', court: 'Casse-briques', track: 'presse', go: 'Lancer la balle', joueurs: NS, intro: 'Ta voiture sert de raquette. Renvoie la balle avec le pare-chocs, démolis le mur d\'épaves, attrape ce qui en tombe. Dix murs, puis on recommence avec de la tôle plus épaisse.', opts: { balles: ['Balles', [[3, 'Trois'], [5, 'Cinq']]], doigt: ['Sur téléphone', [['glisse', 'Au doigt'], ['boutons', 'Aux boutons']]] }, def: { balles: 3, doigt: 'glisse' }, unite: 'point', med: [24000, 12000, 5000], garde: 'Au doigt : glisse n\'importe où sur l\'écran, la voiture suit. Aux boutons : gauche, droite, et l\'accélérateur pour filer plus vite.' },
  tir: { nom: 'Stand de tir', court: 'Tir', track: 'stand', go: 'Charger', joueurs: NS, intro: 'Trois passages, quatorze balles par passage. Les rouges valent cent points, les dorées bougent et valent trois cents. Les bleues sont des passants : moins deux cents.', opts: {}, def: {}, unite: 'point', med: [3300, 2400, 1400], garde: 'Chaque balle gardée en fin de passage vaut dix points.' },
  froussard: { nom: 'Le jeu du froussard', court: 'Froussard', track: 'falaise', go: 'Mettre les gaz', vs: true, joueurs: NS, intro: 'Un quai, de l\'eau au bout. Fonce, freine le plus tard possible, et arrête-toi avant le vide. Le plus près du bord marque cinq points ; à moins d\'un mètre, deux de plus.', opts: { manches: ['Manches', [[3, 'Trois'], [5, 'Cinq']]] }, def: { manches: 3 }, garde: 'Un arrêt, et c\'est fini : pas question d\'avancer tout doucement ensuite. Le sol change à chaque manche.' },
};
export const FORCES_S = ['Du dimanche', 'Habitué', 'Champion'];
export const parGolf = (n) => GOLF.slice(0, n).reduce((a, t) => a + t.par, 0);
export const medGolf = (n) => [parGolf(n) - Math.round(n / 4), parGolf(n) + Math.round(n / 3), parGolf(n) + n];
