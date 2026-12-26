// La Côte de Fer en vrai : le pays de la carte des missions, à parcourir au volant.
// Tout est donné en unités de carte (1000 × 600) ; une unité vaut ECH mètres.
import { MISSIONS } from './missions.js';

export const ECH = 4;
// contour de la terre ferme et de l'île, repris de la carte dessinée (courbes de Bézier)
export const COTE = 'M58 96C96 62 176 48 246 60C330 74 372 62 430 66C500 72 560 74 640 72C722 68 796 78 846 128C902 176 962 226 962 312C964 398 962 470 912 512C858 546 806 520 764 548C690 590 560 578 470 584C404 588 372 566 344 540C314 520 322 498 292 520C252 566 172 580 116 550C66 520 58 470 74 424C86 392 70 372 58 340C40 288 34 246 46 196C52 156 38 124 58 96Z';
export const COTE_ILE = 'M584 40C590 14 622 2 652 4C688 6 704 26 696 44C684 62 602 64 584 40Z';
// centre et rayons de chaque région : les bords se mélangent
export const COINS = { foret: [198, 196, 168, 122], cimes: [618, 158, 206, 100], plaine: [545, 350, 158, 88], desert: [862, 386, 116, 150], usines: [562, 516, 218, 66], port: [198, 474, 134, 92], ile: [640, 32, 62, 36] };

// carrefours : les missions, plus quelques nœuds de liaison
export const NOEUDS = {
  ...Object.fromEntries(MISSIONS.map((m) => [m.id, [m.x, m.id === 'phare' ? 28 : m.y]])),
  ouest: [112, 334], cap: [330, 92], falaise: [432, 98], digue: [640, 94], corniche: [784, 124], pointe: [862, 184], epi: [926, 254], levant: [932, 420], anse: [858, 506], marais: [762, 520], quaisud: [668, 562], vigie: [458, 566],
  greve: [82, 214], embarcadere: [640, 52], calanque: [604, 34], ressac: [680, 36], pont: [360, 398], bretelle: [716, 372], jetee: [112, 512], fournil: [352, 470],
};
// types de route : largeur (demi), revêtement, sinuosité, limite de vitesse affichée
export const ROUTES = {
  n: { hw: 7, sol: 'bitume', amp: 7, lim: 160, nom: 'nationale' }, r: { hw: 5.8, sol: 'bitume', amp: 7, lim: 130, nom: 'route' }, v: { hw: 5.4, sol: 'bitume', amp: 2.5, lim: 90, nom: 'rue' },
  t: { hw: 4.8, sol: 'terre', amp: 13, lim: 110, nom: 'piste forestière' }, g: { hw: 5.2, sol: 'neige', amp: 12, lim: 100, nom: 'route enneigée' }, s: { hw: 6.6, sol: 'sable', amp: 12, lim: 150, nom: 'piste de sable' },
};
const L = (t, s) => s.split(' ').map((q) => [...q.split('>'), t]);
export const ARETES = [
  ...L('v', 'casino>pizza pizza>papiers papiers>monnaie monnaie>quartier quartier>caid pizza>quartier monnaie>avis avis>caid casino>sortie sortie>quartier pizza>jetee jetee>papiers'),
  ...L('n', 'presse>motard motard>papy papy>reine presse>cent cent>gants gants>papy gants>photo photo>bretelle bretelle>ramassage bretelle>reine'),
  ...L('n', 'caid>pont pont>presse garde>presse reine>contrebande caid>fournil fournil>boulot avis>fournil pont>cent'),
  ...L('t', 'oeufs>champignons champignons>soimeme soimeme>garde oeufs>descente descente>loup descente>tortillard tortillard>soimeme descente>bucherons bucherons>garde oeufs>greve greve>loup'),
  ...L('g', 'vaccins>patins patins>deneigeuse deneigeuse>eboulis eboulis>aurore vaccins>yeti yeti>deneigeuse yeti>blizzard blizzard>aurore vaccins>galerie galerie>deneigeuse'),
  ...L('r', 'garde>vaccins yeti>reine champignons>cap cap>falaise falaise>vaccins falaise>patins patins>digue digue>eboulis eboulis>corniche corniche>pointe pointe>epi pointe>pigeons aurore>pigeons epi>convoi'),
  ...L('r', 'moisson>boulot boulot>nitro nitro>camions camions>aufeu aufeu>contremaitre nitro>train train>aufeu camions>plan plan>contremaitre gants>camions photo>plan contremaitre>veuve moisson>vigie vigie>nitro aufeu>quaisud quaisud>marais marais>contremaitre marais>anse'),
  ...L('s', 'contrebande>pigeons pigeons>convoi convoi>mirage mirage>erg erg>veuve contrebande>mirage contrebande>mur mur>convoi mirage>ramassage ramassage>veuve convoi>levant levant>erg anse>erg anse>levant'),
  ...L('r', 'loup>ouest ouest>casino digue>embarcadere embarcadere>calanque calanque>phare phare>ressac ressac>embarcadere'),
];

// --- ce qu'on trouve au bord de la route : [genre, arête, position 0…1, côté, contenu]
// genre « circuit » : on y roule sur les circuits du jeu ; « service » : les autres écrans
const C = (a, t, c, id) => ({ k: 'circuit', a, t, c, id }), V = (a, t, c, id) => ({ k: 'service', a, t, c, id });
export const LIEUX = [
  C('monnaie>avis', 0.5, 1, 'port'), C('papiers>monnaie', 0.5, 1, 'quais'), C('avis>caid', 0.5, -1, 'neon'), C('casino>pizza', 0.5, 1, 'monaco'), C('pizza>jetee', 0.55, 1, 'jetee'), C('caid>fournil', 0.45, 1, 'docks'), C('ouest>casino', 0.45, 1, 'vieuxport'),
  C('presse>motard', 0.5, -1, 'monza'), C('motard>papy', 0.5, 1, 'spa'), C('gants>papy', 0.5, -1, 'silverstone'), C('presse>cent', 0.5, 1, 'lemans'), C('papy>reine', 0.45, 1, 'suzuka'), C('gants>photo', 0.5, -1, 'nordschleife'), C('photo>bretelle', 0.4, 1, 'daytona'), C('cent>gants', 0.45, 1, 'brands'), C('bretelle>reine', 0.5, 1, 'imola'),
  C('champignons>soimeme', 0.5, 1, 'bois'), C('oeufs>descente', 0.5, -1, 'finlande'), C('soimeme>garde', 0.5, -1, 'galles'), C('descente>bucherons', 0.5, 1, 'vignes'), C('tortillard>soimeme', 0.5, -1, 'viaduc'), C('greve>loup', 0.5, 1, 'etang'),
  C('vaccins>patins', 0.5, -1, 'col'), C('deneigeuse>eboulis', 0.5, 1, 'suede'), C('yeti>blizzard', 0.5, -1, 'lac'), C('eboulis>aurore', 0.5, 1, 'galeries'), C('vaccins>yeti', 0.5, 1, 'lacets'), C('galerie>deneigeuse', 0.5, 1, 'patinoire'),
  C('boulot>nitro', 0.5, 1, 'fourneaux'), C('camions>aufeu', 0.5, 1, 'raffinerie'), C('nitro>train', 0.5, 1, 'epaves'), C('plan>contremaitre', 0.5, -1, 'noeud'), C('moisson>boulot', 0.5, 1, 'cuve'), C('contremaitre>veuve', 0.4, 1, 'echangeur'),
  C('contrebande>pigeons', 0.5, -1, 'dunes'), C('mirage>erg', 0.5, 1, 'oued'), C('erg>veuve', 0.5, -1, 'bastion'), C('mur>convoi', 0.5, -1, 'safari'), C('convoi>levant', 0.5, 1, 'sakhir'), C('ramassage>veuve', 0.5, 1, 'fosse'), C('contrebande>mirage', 0.55, -1, 'champ'),
  V('sortie>quartier', 0.5, -1, 'garage'), V('pont>presse', 0.45, 1, 'occasions'), V('fournil>boulot', 0.6, -1, 'ferrailleur'), V('garde>presse', 0.5, 1, 'ecole'), V('quartier>caid', 0.5, 1, 'stade'), V('pizza>quartier', 0.45, -1, 'bowling'), V('pont>cent', 0.5, -1, 'adresse'), V('gants>camions', 0.5, 1, 'atelier'), V('pointe>pigeons', 0.5, 1, 'garage'), V('falaise>vaccins', 0.5, 1, 'garage'),
];
export const SERVICES = { garage: ['Mon garage', 'Tes voitures, tes pièces, ta peinture'], occasions: ['Le Parc à bonnes affaires', 'Des occasions, plus ou moins sincères'], ferrailleur: ['Chez le ferrailleur', 'Des pièces qui ont vécu'], ecole: ['L\'école de pilotage', 'Six permis, trente leçons'], stade: ['Le stade', 'Du football, en voiture'], bowling: ['Dix sur Dix', 'Des quilles à la fosse'], adresse: ['Le plateau d\'adresse', 'Des cônes et un chronomètre'], atelier: ['Le bureau de dessin', 'Trace ton propre circuit'] };

// --- courses d'un point à un autre contre des gens du pays
const D = (id, nom, de, a, qui, x = {}) => ({ id, nom, de, a, qui, ...x });
export const DEFIS = [
  D('poisson', 'Le poisson du matin', 'papiers', 'presse', 'Il est frais maintenant. La route est longue.', { n: 2, lvl: 0 }), D('laitier', 'La tournée du laitier', 'loup', 'champignons', 'Le lait devient du beurre, à cette vitesse. On a déjà des commandes.', { n: 2, lvl: 0 }),
  D('scierie', 'La planche savonnée', 'champignons', 'bucherons', 'Rien que de la terre. Rien que des arbres. Rien que des regrets.', { n: 3, lvl: 1 }), D('panorama', 'La route panoramique', 'cap', 'pointe', 'Tout au nord, la mer à gauche. Ne regarde pas la mer.', { n: 3, lvl: 1 }),
  D('chrono13', 'L\'heure de pointe', 'cent', 'contrebande', 'Tout le monde rentre chez soi. Toi, tu rentres chez les autres.', { n: 3, lvl: 1 }), D('fonte', 'La coulée continue', 'moisson', 'contremaitre', 'Le métal est chaud, les pneus aussi.', { n: 3, lvl: 1 }),
  D('sommet', 'Le tour des sommets', 'vaccins', 'aurore', 'On ne dit plus « il neige », on dit « il fait lundi ».', { n: 3, lvl: 1 }), D('mirages', 'La course au mirage', 'pigeons', 'erg', 'Il y a une ligne d\'arrivée. Enfin, je crois.', { n: 3, lvl: 1 }),
  D('sud', 'Plein sud', 'avis', 'anse', 'Toute la côte sud, d\'une traite. Les mouettes ont parié.', { n: 3, lvl: 2 }), D('ventre', 'Le ventre du pays', 'casino', 'reine', 'De la mer aux circuits, par la nationale. Les radars ont hâte.', { n: 3, lvl: 1 }),
  D('nordsud', 'Du froid au chaud', 'patins', 'veuve', 'Pars en moufles, arrive en chemise.', { n: 4, lvl: 2 }), D('phare', 'Dernier phare avant la mer', 'garde', 'phare', 'Le premier arrivé allume. Les autres éteignent.', { n: 4, lvl: 2 }),
  D('traversee', 'La Traversée', 'casino', 'levant', 'D\'un bout à l\'autre du pays. On n\'a jamais retrouvé le chronomètre du troisième.', { n: 4, lvl: 2 }), D('retour', 'Le retour du marché', 'convoi', 'quartier', 'Même route, autre sens, moins de légumes.', { n: 4, lvl: 2 }),
];
// --- radars : [arête, position, seuils des étoiles en km/h, gendarmes en embuscade]
export const RADARS = [
  ['pont>presse', 0.62, [150, 195, 250], 1], ['motard>papy', 0.3, [150, 200, 260], 0], ['reine>contrebande', 0.5, [155, 205, 265], 1], ['garde>presse', 0.25, [150, 195, 250], 0], ['fournil>boulot', 0.35, [145, 185, 240], 1], ['boulot>nitro', 0.2, [130, 170, 220], 0],
  ['quaisud>marais', 0.5, [145, 185, 240], 1], ['champignons>cap', 0.5, [135, 175, 225], 0], ['digue>eboulis', 0.5, [130, 170, 215], 1], ['pointe>epi', 0.5, [140, 180, 230], 0], ['pizza>papiers', 0.5, [100, 135, 175], 1], ['monnaie>quartier', 0.5, [100, 135, 175], 0],
  ['contrebande>mur', 0.5, [120, 155, 195], 0], ['levant>erg', 0.5, [125, 160, 200], 1], ['soimeme>garde', 0.3, [105, 135, 170], 0], ['descente>loup', 0.5, [100, 130, 165], 0], ['yeti>deneigeuse', 0.5, [95, 125, 160], 0], ['vaccins>galerie', 0.5, [95, 125, 160], 0], ['bretelle>ramassage', 0.5, [150, 195, 250], 1], ['cent>gants', 0.75, [145, 190, 245], 0],
].map((r, i) => ({ id: 'r' + i, a: r[0], t: r[1], e: r[2], flic: !!r[3] }));
// --- tremplins : [arête, position, sens 1 ou -1, longueurs des étoiles en mètres, nom]
export const SAUTS = [
  ['oeufs>greve', 0.5, 1, [12, 19, 26], 'Le saut de l\'œuf'], ['champignons>soimeme', 0.2, 1, [12, 19, 26], 'La taupinière'], ['descente>tortillard', 0.5, -1, [12, 19, 26], 'Le quai du tortillard'], ['garde>presse', 0.78, 1, [16, 25, 34], 'Le dos de la nationale'],
  ['deneigeuse>eboulis', 0.22, 1, [12, 18, 25], 'La congère'], ['blizzard>aurore', 0.5, -1, [12, 18, 25], 'Le tremplin du yéti'], ['convoi>mirage', 0.5, 1, [14, 22, 30], 'La bosse du chameau'], ['mirage>erg', 0.2, 1, [14, 22, 30], 'La crête de l\'erg'], ['anse>erg', 0.5, 1, [14, 22, 30], 'La dune du bout'],
  ['moisson>vigie', 0.5, 1, [15, 24, 32], 'Le wagon plat'], ['camions>plan', 0.45, 1, [15, 24, 32], 'Le tas de fonte'], ['papiers>monnaie', 0.2, 1, [13, 20, 28], 'La cale sèche'], ['cent>gants', 0.2, 1, [16, 25, 34], 'Le pas de géant'], ['corniche>pointe', 0.5, 1, [15, 24, 32], 'Le grand large'],
].map((s, i) => ({ id: 's' + i, a: s[0], t: s[1], sens: s[2], e: s[3], nom: s[4] }));
// --- zones de glisse : [arête, début, fin, points des étoiles, nom]
export const GLISSES = [
  ['descente>loup', 0.12, 0.88, [900, 2000, 3600], 'Les lacets du loup'], ['tortillard>soimeme', 0.12, 0.9, [800, 1800, 3200], 'La courbe du dernier wagon'], ['patins>deneigeuse', 0.12, 0.88, [900, 2000, 3600], 'La patinoire en pente'], ['blizzard>aurore', 0.08, 0.42, [600, 1400, 2600], 'Le virage du blizzard'],
  ['contrebande>mur', 0.12, 0.44, [600, 1400, 2600], 'Le grand travers'], ['erg>veuve', 0.12, 0.42, [700, 1500, 2800], 'La vague de sable'], ['camions>aufeu', 0.1, 0.42, [600, 1400, 2600], 'Le tournant de la fonte'], ['cap>falaise', 0.15, 0.85, [900, 2000, 3600], 'La corniche du cap'],
].map((g, i) => ({ id: 'g' + i, a: g[0], t0: g[1], t1: g[2], e: g[3], nom: g[4] }));
// --- voitures oubliées dans une grange : [arête, position, côté, distance, engin, mot]
export const GRANGES = [
  ['oeufs>champignons', 0.5, -1, 62, 'deuche', 'Sous la paille, une vieille dame. Elle démarre au troisième juron.'], ['fournil>boulot', 0.25, 1, 70, 'fourgon', 'Il a livré du pain pendant trente ans. Il en reste.'], ['pointe>epi', 0.35, -1, 60, 'traction', 'Noire, longue, silencieuse. Quelqu\'un l\'a cachée là exprès.'],
  ['yeti>reine', 0.5, 1, 66, 'berlinette', 'Bleue sous la poussière. Le moteur est encore tiède, c\'est inquiétant.'], ['marais>anse', 0.5, -1, 64, 'torpedo', 'Le propriétaire est parti chercher de l\'essence en 1931.'], ['garde>vaccins', 0.6, -1, 72, 'route8', 'Huit cylindres, deux portes, aucune explication.'],
].map((g, i) => ({ id: 'v' + i, a: g[0], t: g[1], c: g[2], d: g[3], car: g[4], mot: g[5] }));
export const NB_NAINS = 60;                 // les nains de jardin de Nonna Rosa
export const PRIME_NAIN = 150, PALIERS_NAINS = { 10: 2500, 25: 6000, 40: 10000, 60: 25000 };
export const VILLES = [['Port-Ferraille', 'pizza', 'quartier'], ['Saint-Bitume', 'presse', 'papy'], ['Fonte-les-Forges', 'boulot', 'camions']];
// le pays, vu comme un lieu où l'on roule
export const MONDE_DEF = { id: 'monde', name: 'La Côte de Fer', cat: 'monde', theme: 'monde', big: true, libre: true, laps: 1, seed: 4711, style: 'libre', blurb: 'Tout le pays, d\'une seule traite. Les routes sont ouvertes.' };
