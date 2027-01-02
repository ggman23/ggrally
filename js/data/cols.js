// Les grands cols : de vraies routes de montagne, du bas au sommet. Les relevés sont dans js/data/cols/, fabriqués par tools/cols.py.
// som : altitude du sommet ; d : difficulté de 1 à 5 ; sol : revêtement, [nom, début, fin] en part de la montée quand il change.
import alpe from './cols/alpe.js';
import tourmalet from './cols/tourmalet.js';
import ventoux from './cols/ventoux.js';
import galibier from './cols/galibier.js';
import izoard from './cols/izoard.js';
import aubisque from './cols/aubisque.js';
import madeleine from './cols/madeleine.js';
import montvernier from './cols/montvernier.js';
import planche from './cols/planche.js';
import iseran from './cols/iseran.js';
import bonette from './cols/bonette.js';
import peyresourde from './cols/peyresourde.js';
import stelvio from './cols/stelvio.js';
import mortirolo from './cols/mortirolo.js';
import zoncolan from './cols/zoncolan.js';
import gavia from './cols/gavia.js';
import lavaredo from './cols/lavaredo.js';
import finestre from './cols/finestre.js';
import angliru from './cols/angliru.js';
import covadonga from './cols/covadonga.js';
import calobra from './cols/calobra.js';
import veleta from './cols/veleta.js';
import turini from './cols/turini.js';
import bavella from './cols/bavella.js';
import ballon from './cols/ballon.js';
import pikes from './cols/pikes.js';
import glockner from './cols/glockner.js';
import tremola from './cols/tremola.js';
import transfa from './cols/transfa.js';
import trollstigen from './cols/trollstigen.js';
import hafeet from './cols/hafeet.js';
import tianmen from './cols/tianmen.js';
import khardung from './cols/khardung.js';
import caracoles from './cols/caracoles.js';
import irohazaka from './cols/irohazaka.js';
import sani from './cols/sani.js';
import maunakea from './cols/maunakea.js';
import man from './cols/man.js';
import targa from './cols/targa.js';
import ouni from './cols/ouni.js';
import fafe from './cols/fafe.js';
import condor from './cols/condor.js';
import sisteron from './cols/sisteron.js';
import mtdore from './cols/mtdore.js';
import turckheim from './cols/turckheim.js';

const C = (cle, D, g, name, pays, theme, d, blurb, x = {}) => ({ id: 'k-' + cle, cle, D, g, name, pays, theme: 'k' + theme, d, blurb, km: D.km, alt: D.alt, cat: 'col', col: true, big: true, laps: 1, surf: 'bitume', run: 'herbe', style: 'col', epoque: 2026, hw: 4.3, sc: 0.62, seed: [...cle].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 9973, ...x });
export const COLS = [
  C('alpe', alpe, 'tdf', 'L\'Alpe d\'Huez', 'Oisans', 'alpes', 3, 'Vingt et un virages numérotés, un nom de vainqueur sur chacun, et la foule jusque sur la route.', { virages: 21, boise: 0.3 }),
  C('tourmalet', tourmalet, 'tdf', 'Le Tourmalet', 'Pyrénées', 'pyrenees', 3, 'Le col le plus souvent franchi par le Tour. Première fois en 1910, sur un chemin de bergers.', { boise: 0.12 }),
  C('ventoux', ventoux, 'tdf', 'Le mont Ventoux', 'Provence', 'provence', 4, 'La forêt d\'abord, puis six kilomètres de cailloux blancs où il n\'y a plus que le vent.', { nom2: 'mont Ventoux', boise: 0.3 }),
  C('galibier', galibier, 'tdf', 'Le Galibier', 'Alpes', 'alpes', 4, 'Un des géants du Tour depuis 1911. Le dernier kilomètre se mérite.', { boise: 0.06 }),
  C('izoard', izoard, 'tdf', 'L\'Izoard', 'Queyras', 'alpes', 3, 'La Casse Déserte : des aiguilles de roche plantées dans un éboulis couleur sable.', { boise: 0.3, lieu: { rock: '#c0a47c', roc: 2150 } }),
  C('aubisque', aubisque, 'tdf', 'L\'Aubisque', 'Pyrénées', 'pyrenees', 3, 'Des bois, des prairies, des vaches sur la route, et le vide juste à côté.', { boise: 0.3 }),
  C('madeleine', madeleine, 'tdf', 'La Madeleine', 'Savoie', 'alpes', 4, 'Presque vingt kilomètres sans une pause, et le mont Blanc en haut.', { boise: 0.35 }),
  C('montvernier', montvernier, 'tdf', 'Les lacets de Montvernier', 'Maurienne', 'alpes', 2, 'Une falaise, et une route pliée en accordéon pour passer dessus.', { court: 'Montvernier', boise: 0.6 }),
  C('planche', planche, 'tdf', 'La Planche des Belles Filles', 'Vosges', 'vosges', 2, 'Courte, raide, toute en forêt. Le Tour s\'y est souvent joué.', { court: 'La Planche', boise: 0.7 }),
  C('iseran', iseran, 'tdf', 'L\'Iseran', 'Savoie', 'alpes', 3, 'Le plus haut col routier des Alpes : 2 764 mètres.', { boise: 0 }),
  C('bonette', bonette, 'tdf', 'La Bonette', 'Mercantour', 'alpes', 5, 'La route goudronnée la plus haute de France, autour d\'une cime de schiste noir.', { boise: 0.2, lieu: { rock: '#77726c', roc: 2300 } }),
  C('peyresourde', peyresourde, 'tdf', 'Peyresourde et Peyragudes', 'Pyrénées', 'pyrenees', 3, 'Le col, puis une piste d\'avion en pente pour finir.', { court: 'Peyresourde', boise: 0.35 }),
  C('stelvio', stelvio, 'giro', 'Le Stelvio', 'Alpes orientales', 'alpes', 5, 'Quarante-huit lacets dessinés en 1825, et un mur de glace en face.', { nom2: 'Passo dello Stelvio', boise: 0.25 }),
  C('mortirolo', mortirolo, 'giro', 'Le Mortirolo', 'Lombardie', 'alpes', 4, 'Une petite route dans les bois qui ne descend jamais sous les dix pour cent.', { hw: 3.9, boise: 0.78 }),
  C('zoncolan', zoncolan, 'giro', 'Le Zoncolan', 'Frioul', 'dolomites', 5, 'Le monstre du Giro : plus de quinze pour cent pendant des kilomètres.', { hw: 3.9, boise: 0.5 }),
  C('gavia', gavia, 'giro', 'Le Gavia', 'Lombardie', 'alpes', 4, 'Étroit, sauvage, avec un passage taillé dans la roche. En 1988, le Giro l\'a passé sous la neige.', { hw: 3.9, boise: 0.5 }),
  C('lavaredo', lavaredo, 'giro', 'Les Trois Cimes de Lavaredo', 'Dolomites', 'dolomites', 4, 'Un lac, un replat, puis le mur, au pied des trois tours de pierre.', { court: 'Trois Cimes', boise: 0.2 }),
  C('finestre', finestre, 'giro', 'Le col des Finestre', 'Piémont', 'alpes', 5, 'Quarante-cinq lacets dans les châtaigniers, puis huit kilomètres de terre.', { court: 'Finestre', hw: 4, sol: ['terre', 0.58, 1], boise: 0.5 }),
  C('angliru', angliru, 'vuelta', 'L\'Angliru', 'Asturies', 'asturies', 5, 'La Cueña les Cabres : plus de vingt pour cent. Certains moteurs y calent.', { hw: 3.9, boise: 0.3 }),
  C('covadonga', covadonga, 'vuelta', 'Les lacs de Covadonga', 'Asturies', 'asturies', 3, 'Des bosses, la mer derrière, et deux lacs tout en haut.', { court: 'Covadonga', boise: 0.15 }),
  C('calobra', calobra, 'vuelta', 'Sa Calobra', 'Majorque', 'corse', 3, 'De la mer au col par une cravate : la route passe sous elle-même.', { nom2: 'Coll dels Reis', boise: 0.35, lieu: { rock: '#cfc8ba', roc: 600 } }),
  C('veleta', veleta, 'vuelta', 'Le Pico Veleta', 'Sierra Nevada', 'provence', 4, 'La route la plus haute d\'Europe. On s\'arrête là où la barrière ferme, à 2 500 mètres.', { boise: 0.25, lieu: { lim: 1950, roc: 2350, rock: '#9a8a7c' } }),
  C('turini', turini, 'rallye', 'Le Turini', 'Monte-Carlo', 'corse', 3, 'La nuit du Turini : le juge de paix du rallye Monte-Carlo.', { boise: 0.6, lieu: { rock: '#9c968a' } }),
  C('bavella', bavella, 'rallye', 'Bavella', 'Corse du Sud', 'corse', 3, 'Le rallye aux dix mille virages, sous des aiguilles de granit rouge.', { boise: 0.45, lieu: { rock: '#c07a58', roc: 1100 } }),
  C('ballon', ballon, 'rallye', 'Le Grand Ballon', 'Alsace', 'vosges', 2, 'La route des Crêtes, chez Sébastien Loeb. Ça roule vite, entre les sapins et les chaumes.', { boise: 0.4 }),
  C('pikes', pikes, 'rallye', 'Pikes Peak', 'Colorado', 'pikes', 5, 'Cent cinquante-six virages jusque dans les nuages. Loeb, en 2013 : 8 min 13 s 878.', { hw: 4.8, boise: 0.82, rude: [0.72, 0.9] }),
  C('glockner', glockner, 'monde', 'Le Grossglockner', 'Autriche', 'alpes', 4, 'La grande route alpine, jusqu\'à l\'Edelweissspitze, face à trente sommets.', { hw: 4.6, boise: 0.35 }),
  C('tremola', tremola, 'monde', 'La Tremola', 'Saint-Gothard, Suisse', 'alpes', 3, 'Vingt-quatre lacets en pavés de granit, posés à la main vers 1830.', { sol: ['pave', 0.5, 0.97], boise: 0.15 }),
  C('transfa', transfa, 'monde', 'La Transfăgărășan', 'Roumanie', 'alpes', 4, 'Une route militaire jetée en travers des Carpates, au milieu des ours.', { boise: 0.5 }),
  C('trollstigen', trollstigen, 'monde', 'L\'échelle des trolls', 'Norvège', 'nord', 2, 'Onze lacets, un mur de mille mètres, et une cascade qui traverse la route.', { boise: 0.4 }),
  C('hafeet', hafeet, 'monde', 'Le djebel Hafeet', 'Émirats arabes unis', 'desert', 3, 'Un ruban noir et lisse, seul au milieu du désert.', { run: 'sable', hw: 5.4 }),
  C('tianmen', tianmen, 'monde', 'La montagne de Tianmen', 'Chine', 'tropique', 4, 'La route du Grand Dragon : quatre-vingt-dix-neuf virages jusqu\'à la porte du ciel.', { boise: 0.95 }),
  C('khardung', khardung, 'monde', 'Khardung La', 'Ladakh, Inde', 'toit', 4, 'Cinq mille trois cent cinquante-neuf mètres. Le moteur y perd plus d\'un tiers de sa force.', { sol: ['terre', 0.72, 0.97], hw: 3.9, sec: true }),
  C('caracoles', caracoles, 'monde', 'Los Caracoles', 'Andes, Chili', 'andes', 3, 'Vingt-neuf épingles empilées dans un éboulis, et pas une glissière.', { court: 'Los Caracoles', hw: 4.6, sec: true }),
  C('irohazaka', irohazaka, 'monde', 'L\'Irohazaka', 'Nikko, Japon', 'japon', 2, 'Quarante-huit virages, un par lettre de l\'alphabet japonais. Le rendez-vous des dérapeurs.', { boise: 0.92 }),
  C('sani', sani, 'monde', 'Le Sani Pass', 'Afrique du Sud, Lesotho', 'andes', 5, 'De la terre, des cailloux, des pentes à vingt pour cent. Et un café tout en haut.', { surf: 'terre', terre: 1, run: 'terre', hw: 3.9, sec: true, boise: 0.05 }),
  C('maunakea', maunakea, 'monde', 'Le Mauna Kea', 'Hawaï', 'volcan', 5, 'Un volcan rouge au-dessus des nuages, avec des télescopes au sommet.', { sol: ['terre', 0.02, 0.62], run: 'terre', sec: true, boise: 0.25 }),
];
const SOM = { ventoux: 1909, zoncolan: 1735, finestre: 2176, gavia: 2621, lavaredo: 2320, mortirolo: 1852, stelvio: 2757, glockner: 2571, transfa: 2042, tremola: 2106, pikes: 4302, khardung: 5359, covadonga: 1108, angliru: 1573, planche: 1035, peyresourde: 1605, veleta: 2500 };
for (const c of COLS) { if (SOM[c.cle]) c.alt = [c.alt[0], SOM[c.cle]]; c.moy = ((c.alt[1] - c.alt[0]) / c.km) / 10; c.court ||= c.name.replace(/^(L[ea]s? |L')/, ''); }
export const GROUPES = { tdf: ['Tour de France', 'Les juges de paix de juillet'], giro: ['Tour d\'Italie', 'Les murs du Giro'], vuelta: ['Tour d\'Espagne', 'Là où la Vuelta se décide'], rallye: ['Rallye et courses de côte', 'Sur les traces de Sébastien Loeb'], monde: ['Le toit du monde', 'Les routes les plus folles de la planète'] };
// --- les vraies routes de course : même relevé, même conduite, mais ce ne sont pas des cols. Elles ont leur écran et leur catégorie.
// alt : point le plus bas et point le plus haut ; coupe : début et fin, en part de la route entière ; sols : tous les morceaux qui ne sont pas du bitume ;
// sauts : là où les voitures décollent ; cote : vrai si elle monte du départ à l'arrivée
const V = (cle, D, g, name, pays, theme, d, blurb, x = {}) => C(cle, D, g, name, pays, theme, d, blurb, { route: true, cat: 'vraie', court: name, ...x });
const ILE = { hw: 4.6, boise: 0.2, lieu: { rock: '#8d8a84', lim: 230, roc: 9e3, nev: 9e3, he: [0.8, 1.06, 0.62], maison: { mur: ['#f2efe6', '#e6e0d2', '#d8d4c8'], bois: 0, toit: ['#4a4d55', '#565b64'] } } }, SIC = { hw: 4.4, boise: 0.12, lieu: { rock: '#c9bfa8', lim: 900, roc: 1300, sec: 0.8, he: [1, 0.94, 0.62] } };
export const ROUTES = [
  V('man', man, 'ile', 'L\'île de Man, le tour', 'Mer d\'Irlande', 'asturies', 5, 'Soixante kilomètres de murets, de maisons et de montagne. Le Tourist Trophy y court depuis 1911.', { ...ILE, court: 'L\'île de Man', alt: [7, 428], sauts: [0.4515, 0.478] }),
  V('manhelen', man, 'ile', 'Île de Man : jusqu\'à Glen Helen', 'Mer d\'Irlande', 'asturies', 3, 'Bray Hill à fond, entre les maisons. Puis Union Mills, Crosby, et la route devient plus étroite.', { ...ILE, court: 'Vers Glen Helen', coupe: [0, 0.255], alt: [18, 126] }),
  V('mankirk', man, 'ile', 'Île de Man : de Kirk Michael à Ramsey', 'Mer d\'Irlande', 'asturies', 3, 'Le saut du pont de Ballaugh, la ligne droite de Sulby, et les bosses jusqu\'à Ramsey.', { ...ILE, court: 'Vers Ramsey', coupe: [0.376, 0.632], alt: [7, 43], sauts: [0.4515, 0.478] }),
  V('manmont', man, 'ile', 'Île de Man : la montagne', 'Mer d\'Irlande', 'asturies', 4, 'De Ramsey au niveau de la mer jusqu\'au Snaefell, puis la descente vers Creg-ny-Baa.', { ...ILE, court: 'La montagne', coupe: [0.628, 1], alt: [7, 428] }),
  V('targa', targa, 'ile', 'La Targa Florio, le tour', 'Sicile', 'corse', 5, 'Des centaines de virages à travers les villages des Madonies. Une course d\'endurance sur route ouverte, jusqu\'en 1977.', { ...SIC, court: 'La Targa Florio', alt: [6, 568] }),
  V('targanord', targa, 'ile', 'Targa Florio : jusqu\'à Caltavuturo', 'Sicile', 'corse', 4, 'Floriopoli, Cerda, et la montée dans les blés.', { ...SIC, court: 'Vers Caltavuturo', coupe: [0, 0.372], alt: [46, 490] }),
  V('targasud', targa, 'ile', 'Targa Florio : de Caltavuturo à Collesano', 'Sicile', 'corse', 4, 'Scillato, puis la vieille route de Collesano, celle qu\'un glissement de terrain a coupée en 2015.', { ...SIC, court: 'Vers Collesano', coupe: [0.368, 0.66], alt: [258, 568] }),
  V('targamer', targa, 'ile', 'Targa Florio : de Collesano à la mer', 'Sicile', 'corse', 4, 'On redescend par Campofelice, et la ligne droite de Buonfornello longe la mer sur six kilomètres.', { ...SIC, court: 'Vers la mer', coupe: [0.655, 1], alt: [6, 500] }),
  V('ouni', ouni, 'speciale', 'Ouninpohja', 'Rallye de Finlande', 'nord', 4, 'La spéciale la plus célèbre du monde. Des bosses les yeux fermés, à cent quarante de moyenne.', { surf: 'terre', terre: 1, run: 'terre', hw: 4.4, boise: 0.72, alt: [116, 192], sols: [['terre', 0, 1]], sauts: [0.07, 0.13, 0.205, 0.262, 0.318, 0.371, 0.43, 0.49, 0.552, 0.618, 0.68, 0.742, 0.81, 0.872, 0.935], lieu: { lim: 9e3, roc: 9e3 } }),
  V('fafe', fafe, 'speciale', 'Fafe', 'Rallye du Portugal', 'asturies', 3, 'La montagne aux pierres rondes, et le saut de la Pedra Sentada devant une foule immense.', { surf: 'terre', terre: 1, run: 'terre', hw: 4, boise: 0.14, alt: [615, 731], sols: [['terre', 0, 0.19], ['terre', 0.395, 0.71], ['terre', 0.728, 1]], sauts: [0.9323], lieu: { rock: '#a8a498', lim: 760, roc: 9e3, sec: 0.5, he: [0.96, 1, 0.62] } }),
  V('condor', condor, 'speciale', 'El Cóndor', 'Rallye d\'Argentine', 'andes', 4, 'Deux mille mètres, le brouillard, les rochers au bord, et les ponts suspendus. On descend jusqu\'à Copina.', { surf: 'terre', terre: 1, run: 'terre', hw: 4, sec: true, boise: 0, alt: [1403, 2150], sols: [['terre', 0, 1]], sauts: [0.21, 0.47], sauvage: true, lieu: { rock: '#a09a8c', roc: 9e3, lim: -1, he: [1, 0.96, 0.6] } }),
  V('sisteron', sisteron, 'speciale', 'Sisteron, Thoard', 'Rallye Monte-Carlo', 'provence', 5, 'Le col de Fontbelle en janvier : du bitume sec au soleil, de la glace à l\'ombre, et un seul choix de pneus.', { court: 'Sisteron', alt: [491, 1304], hw: 3.9, boise: 0.5 }),
  V('mtdore', mtdore, 'cote', 'Le Mont-Dore', 'Course de côte, Auvergne', 'vosges', 3, 'Du Mont-Dore au col de la Croix Saint-Robert. La reine des courses de côte françaises.', { cote: true, hw: 4.3, boise: 0.3, lieu: { rock: '#7f7a74', lim: 1330 } }),
  V('turckheim', turckheim, 'cote', 'Turckheim, les Trois-Épis', 'Course de côte, Alsace', 'vosges', 3, 'Des vignes, puis la forêt, sans un virage facile. On y grimpe depuis 1956.', { cote: true, hw: 4.2, boise: 0.7 }),
];
for (const c of ROUTES) { if (c.coupe) c.km = Math.round(c.km * (c.coupe[1] - c.coupe[0]) * 100) / 100; if (c.sols) c.sol = c.sols[0]; c.moy = ((c.alt[1] - c.alt[0]) / c.km) / 10; }
export const GROUPES_V = { ile: ['Les îles', 'L\'île de Man et la Targa Florio : tout le tour, ou par morceaux'], speciale: ['Spéciales de rallye', 'Celles du championnat du monde, sur leurs vraies routes'], cote: ['Courses de côte', 'Deux manches du championnat de France de la montagne'] };
const by = new Map([...COLS, ...ROUTES].map((c) => [c.id, c]));
// « k-alpe~neige » : la même route, blanche au-dessus d'une certaine altitude. « k-alpe~final », « k-alpe~moitie » : une partie seulement, pour courir et se chronométrer
export const TRONCONS = { final: ['le final', 'Le final'], moitie: ['la moitié', 'La moitié'] }, LONG_FINAL = 5;
// un vrai parcours se court dans le sens de la course ou à l'envers ; un col se monte ou se descend
export const sensDe = (c) => (c?.route && !c.cote ? { monte: 'Dans le sens de la course', descend: 'À l\'envers' } : { monte: 'Montée', descend: 'Descente' });
export const kmPart = (c, part) => (part === 'final' ? Math.min(c.km, LONG_FINAL) : part === 'moitie' ? Math.min(c.km, Math.max(LONG_FINAL, c.km / 2)) : c.km);
export const troncons = (c) => [...(c.km > 6 ? ['final'] : []), ...(c.km > 12 ? ['moitie'] : []), 'tout'];
export const avecPart = (id, part) => { const b = String(id).split('~')[0], c = by.get(b); return c && part !== 'tout' && troncons(c).includes(part) ? `${b}~${part}` : b; };
export function colById(id) {
  if (typeof id !== 'string' || !id.startsWith('k-')) return undefined; if (by.has(id)) return by.get(id); { const [b, q] = id.split('~'), c = by.get(b); if (c && TRONCONS[q] && id === `${b}~${q}`) { if (!troncons(c).includes(q)) return undefined; const d = { ...c, id, base: b, part: q, name: `${c.name}, ${TRONCONS[q][0]}`, court: `${c.court}, ${TRONCONS[q][0]}`, km: Math.round(kmPart(c, q) * 10) / 10 }; by.set(id, d); return d; } } if (!id.endsWith('~neige')) return undefined; const b = colById(id.slice(0, -6)); if (!b) return undefined;
  const d = { ...b, id, blanc: 0.55 }; by.set(id, d); return d;
}
