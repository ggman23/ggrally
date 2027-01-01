// Les succès : cent façons de s'occuper, rangées par famille. Chacun dit ce qu'il compte et jusqu'où.
// v(c) lit le cahier (compteurs t), le profil p et la carrière k ; c'est gagné quand la valeur atteint le but.
import { MISSIONS, CONTRATS } from './missions.js';
import { MOMENTS } from './moments.js';
import { EXPLOITS } from './exploits.js';
import { battus } from '../vrais.js';
import { EXOS } from './adresse.js';
import { TABLES } from './tables.js';
import { COTES } from './cotes.js';
import { SPORTS } from './sports.js';
import { ARCADE } from './arcade.js';
import { nbPermis } from '../ecole.js';
import { totalEtoiles } from '../missions.js';
import { etatMonde } from '../balade.js';
import { VOYAGES } from '../etapes.js';
import { RALLYES } from './rallyes.js';
import { niveauDe } from '../carnet.js';
import { rankOf } from '../career.js';
import { placesOf } from './places.js';
import { COLS } from './cols.js';
import { TOURS, EVEREST } from './tours.js';
import { medailleCol, faitsCols } from '../grandscols.js';

export const FAMS = { route: 'Au volant', propre: 'Proprement', gagne: 'Gagner', temps: 'Contre le chrono', sport: 'Sports et arcade', histoire: 'Les grandes histoires', pays: 'Routes et missions', garage: 'Garage et carrière', drole: 'Pour la beauté du geste' };
export const RANGS = ['Bronze', 'Argent', 'Or'], PRIMES = [500, 1500, 5000];
const n = (o) => Object.keys(o || {}).length, somme = (o, f) => Object.values(o || {}).reduce((s, e) => s + (f(e) || 0), 0), lieux = (t, cat) => placesOf(cat).filter((q) => t.lv[q.id]).length, max = (L) => L.reduce((a, b) => Math.max(a, b), 0);
const nbM = (p, L, n) => L.filter((m) => ((p.moments?.[m.id] | 0) & n) === n).length;
const S = (id, f, r, nom, d, but, v, u = '') => ({ id, f, r, nom, d, but, v, u });
export const SUCCES = [
  // au volant
  S('km1', 'route', 0, 'Rodage', 'Rouler 10 km', 10, (c) => c.t.km, 'km'), S('km2', 'route', 0, 'Première vidange', 'Rouler 100 km', 100, (c) => c.t.km, 'km'), S('km3', 'route', 1, 'La courroie tient', 'Rouler 500 km', 500, (c) => c.t.km, 'km'), S('km4', 'route', 2, 'Le compteur fait le tour', 'Rouler 2 000 km', 2000, (c) => c.t.km, 'km'),
  S('n1', 'route', 0, 'Habitué du paddock', 'Finir 25 épreuves', 25, (c) => c.t.fin), S('n2', 'route', 1, 'Toujours là', 'Finir 150 épreuves', 150, (c) => c.t.fin), S('n3', 'route', 2, 'Tu dors quand ?', 'Finir 500 épreuves', 500, (c) => c.t.fin),
  S('v1', 'route', 0, 'Ça décoiffe', 'Atteindre 250 km/h', 250, (c) => c.t.vm, 'km/h'), S('v2', 'route', 1, 'Le bitume fond', 'Atteindre 330 km/h', 330, (c) => c.t.vm, 'km/h'), S('v3', 'route', 2, 'Le mur du son est là-bas', 'Atteindre 380 km/h', 380, (c) => c.t.vm, 'km/h'),
  S('en1', 'route', 0, 'On essaie tout', 'Finir une épreuve avec 10 engins différents', 10, (c) => n(c.t.en)), S('en2', 'route', 1, 'Collectionneur', 'Finir une épreuve avec 30 engins différents', 30, (c) => n(c.t.en)), S('en3', 'route', 2, 'Tout ce qui roule', 'Finir une épreuve avec 50 engins différents', 50, (c) => n(c.t.en)),
  S('li1', 'route', 0, 'Voir du pays', 'Finir une épreuve dans 15 lieux', 15, (c) => n(c.t.li)), S('li2', 'route', 1, 'La carte se remplit', 'Finir une épreuve dans 45 lieux', 45, (c) => n(c.t.li)), S('li3', 'route', 2, 'Plus rien à découvrir', 'Finir une épreuve dans 90 lieux', 90, (c) => n(c.t.li)),
  // proprement
  S('pr1', 'propre', 0, 'Sans une rayure', 'Finir une course sans rien toucher', 1, (c) => c.t.prop), S('pr2', 'propre', 1, 'Le constat est vierge', 'Finir 20 courses sans rien toucher', 20, (c) => c.t.prop), S('pr3', 'propre', 2, 'L\'assureur t\'écrit des lettres d\'amour', 'Finir 80 courses sans rien toucher', 80, (c) => c.t.prop),
  S('vp1', 'propre', 0, 'Gagner poliment', 'Gagner sans toucher personne', 1, (c) => c.t.vprop), S('vp2', 'propre', 2, 'Gants blancs', 'Gagner 25 fois sans toucher personne', 25, (c) => c.t.vprop),
  S('sb1', 'propre', 0, 'À la loyale', 'Gagner sans toucher au boost', 1, (c) => c.t.vsb), S('sb2', 'propre', 1, 'Le bouton est neuf', 'Gagner 15 fois sans toucher au boost', 15, (c) => c.t.vsb),
  S('tp1', 'propre', 0, 'Tour d\'école', 'Boucler 50 tours propres', 50, (c) => c.t.tp), S('tp2', 'propre', 1, 'Métronome', 'Boucler 300 tours propres', 300, (c) => c.t.tp),
  // gagner
  S('vi1', 'gagne', 0, 'Le premier bouquet', 'Gagner une épreuve', 1, (c) => c.t.vic), S('vi2', 'gagne', 0, 'On te connaît', 'Gagner 15 épreuves', 15, (c) => c.t.vic), S('vi3', 'gagne', 1, 'On te craint', 'Gagner 75 épreuves', 75, (c) => c.t.vic), S('vi4', 'gagne', 2, 'On t\'évite', 'Gagner 250 épreuves', 250, (c) => c.t.vic),
  S('po1', 'gagne', 0, 'Abonné au podium', 'Monter 30 fois sur le podium', 30, (c) => c.t.pod), S('f1a', 'gagne', 0, 'Le grand cirque', 'Gagner sur 5 circuits de Formule 1', 5, (c) => lieux(c.t, 'f1')), S('f1b', 'gagne', 2, 'Vingt-quatre drapeaux', 'Gagner sur les 24 circuits de Formule 1', 24, (c) => lieux(c.t, 'f1')),
  S('le1', 'gagne', 1, 'Entrer dans la légende', 'Gagner sur 10 circuits de légende', 10, (c) => lieux(c.t, 'legende')), S('ra1', 'gagne', 1, 'Toutes les terres', 'Gagner sur 6 spéciales de rallye', 6, (c) => lieux(c.t, 'rallye')),
  S('nu1', 'gagne', 0, 'Oiseau de nuit', 'Gagner 3 fois de nuit', 3, (c) => c.t.nuit), S('pl1', 'gagne', 0, 'Pilote de pluie', 'Gagner 3 fois sous la pluie', 3, (c) => c.t.pluie), S('pl2', 'gagne', 1, 'Né sous l\'orage', 'Gagner une épreuve sous l\'orage', 1, (c) => c.t.orage),
  S('in1', 'gagne', 0, 'À contre-courant', 'Gagner 5 fois sur un circuit à l\'envers', 5, (c) => c.t.inv), S('re1', 'gagne', 1, 'Bon dernier, premier', 'Gagner après avoir roulé dernier', 1, (c) => c.t.ret), S('re2', 'gagne', 2, 'La remontée, c\'est une spécialité', 'Gagner 15 fois après avoir roulé dernier', 15, (c) => c.t.ret),
  S('te1', 'gagne', 1, 'Vue dégagée', 'Rouler une heure en tête', 60, (c) => c.t.tete / 60, 'min'), S('ch1', 'gagne', 1, 'Champion', 'Gagner un championnat', 1, (c) => c.p.stats.titles), S('ch2', 'gagne', 2, 'Encore champion', 'Gagner 8 championnats', 8, (c) => c.p.stats.titles),
  // contre le chrono
  S('or1', 'temps', 0, 'Le goût de l\'or', 'Décrocher une médaille d\'or', 1, (c) => c.t.or), S('or2', 'temps', 1, 'Dix onces', 'Décrocher 10 médailles d\'or', 10, (c) => c.t.or), S('or3', 'temps', 2, 'Fort Knox', 'Décrocher 40 médailles d\'or', 40, (c) => c.t.or),
  S('ce1', 'temps', 0, 'Dans les cinquante', 'Entrer dans les 50 premiers d\'une échelle des cent temps', 1, (c) => Object.values(c.p.cent || {}).filter((e) => e.r <= 50).length), S('ce2', 'temps', 1, 'Dans les dix', 'Entrer dans les 10 premiers des cent temps', 1, (c) => Object.values(c.p.cent || {}).filter((e) => e.r <= 10).length), S('ce3', 'temps', 2, 'Cent de moins', 'Prendre la tête des cent temps', 1, (c) => Object.values(c.p.cent || {}).filter((e) => e.r === 1).length),
  S('ad1', 'temps', 0, 'Au millimètre', 'Réussir 5 parcours d\'adresse', 5, (c) => new Set(Object.entries(c.p.adr).filter(([, e]) => e.m >= 0).map(([k]) => k.split('|')[0])).size), S('ad2', 'temps', 2, 'Les cônes te saluent', 'Avoir l\'or sur tous les parcours d\'adresse', EXOS.length, (c) => new Set(Object.entries(c.p.adr).filter(([, e]) => e.m === 0).map(([k]) => k.split('|')[0])).size),
  S('co1', 'temps', 0, 'Le roi de la montagne', 'Gagner une course de côte', 1, (c) => Object.values(c.p.cotes || {}).filter((e) => e.v).length), S('co2', 'temps', 2, 'Tous les sommets', 'Gagner chaque course de côte', COTES.length, (c) => Object.values(c.p.cotes || {}).filter((e) => e.v).length), S('ac1', 'temps', 0, 'Feu vert', 'Gagner une soirée d\'accélération', 1, (c) => c.t.mo.accel || 0),
  S('gc1', 'temps', 0, 'Le premier col', 'Arriver en haut d\'un grand col', 1, (c) => faitsCols(c.p, 'monte')), S('gc2', 'temps', 1, 'Un Everest', 'Grimper 8 849 mètres de dénivelé dans les grands cols', EVEREST, (c) => c.p.cols?.h || 0, 'm'), S('gc3', 'temps', 1, 'Descendeur', 'Décrocher l\'or dans 8 descentes de grands cols', 8, (c) => COLS.filter((q) => medailleCol(c.p, q, 'descend')?.m === 0).length),
  S('gc4', 'temps', 2, 'Plus vite que Loeb', 'Monter tout Pikes Peak en moins de 8 min 13 s 878', 1, (c) => c.p.cols?.loeb || 0), S('gc5', 'histoire', 1, 'Le maillot sur les épaules', 'Gagner un grand tour', 1, (c) => somme(c.p.cols?.t, (e) => (e.v ? 1 : 0))), S('gc6', 'histoire', 2, 'Tous les maillots', 'Gagner les cinq grands tours', n(TOURS), (c) => somme(c.p.cols?.t, (e) => (e.v ? 1 : 0))),
  // sports et arcade
  S('fo1', 'sport', 0, 'Buteur', 'Gagner 3 matchs de football', 3, (c) => c.p.stats.foot), S('fo2', 'sport', 1, 'Ballon de tôle', 'Gagner 20 matchs de football', 20, (c) => c.p.stats.foot),
  S('sp1', 'sport', 0, 'Touche-à-tout', 'Gagner dans 3 sports', 3, (c) => n(Object.fromEntries(Object.entries(c.p.sports || {}).filter(([, e]) => e.v)))), S('sp2', 'sport', 1, 'Omnisports', 'Gagner dans 6 sports', 6, (c) => n(Object.fromEntries(Object.entries(c.p.sports || {}).filter(([, e]) => e.v)))), S('sp3', 'sport', 2, 'Jeux olympiques de la ferraille', 'Gagner dans tous les sports', n(SPORTS), (c) => n(Object.fromEntries(Object.entries(c.p.sports || {}).filter(([, e]) => e.v)))),
  S('ar1', 'sport', 0, 'Une pièce dans la fente', 'Gagner dans 3 jeux d\'arcade', 3, (c) => n(Object.fromEntries(Object.entries(c.p.arcade || {}).filter(([, e]) => e.v)))), S('ar2', 'sport', 2, 'La salle entière', 'Gagner dans tous les jeux d\'arcade', n(ARCADE), (c) => n(Object.fromEntries(Object.entries(c.p.arcade || {}).filter(([, e]) => e.v)))),
  S('po2', 'sport', 0, 'Dans le rétro', 'Échapper à la police', 1, (c) => c.p.stats.cavales), S('po3', 'sport', 1, 'Avis de recherche', 'Échapper 15 fois à la police', 15, (c) => c.p.stats.cavales), S('de1', 'sport', 0, 'Dernier debout', 'Gagner une démolition', 1, (c) => c.p.stats.derby), S('de2', 'sport', 1, 'Compression', 'Gagner 12 démolitions', 12, (c) => c.p.stats.derby),
  S('mi1', 'sport', 1, 'Chef de table', 'Gagner sur 4 tables du monde miniature', 4, (c) => Object.values(c.p.tables || {}).filter((v) => v === 1).length), S('mi2', 'sport', 2, 'Le ménage est fait', 'Gagner sur toutes les tables', TABLES.length, (c) => Object.values(c.p.tables || {}).filter((v) => v === 1).length),
  // les grandes histoires
  S('mo1', 'histoire', 0, 'J\'y étais', 'Réussir 3 moments de légende', 3, (c) => nbM(c.p, MOMENTS, 1)), S('mo2', 'histoire', 1, 'Mémoire vivante', 'Réussir 10 moments de légende', 10, (c) => nbM(c.p, MOMENTS, 1)), S('mo3', 'histoire', 2, 'La légende, c\'est toi', 'Réussir tous les moments, exploits compris', MOMENTS.length, (c) => nbM(c.p, MOMENTS, 3)),
  S('ex1', 'histoire', 0, 'Une page d\'histoire', 'Refaire l\'exploit d\'une vraie voiture', 1, (c) => nbM(c.p, EXPLOITS, 1)), S('ex2', 'histoire', 1, 'Le musée roulant', 'Réussir le défi de 15 vraies voitures', 15, (c) => nbM(c.p, EXPLOITS, 1)), S('ex3', 'histoire', 2, 'Conservateur en chef', 'Réussir le défi de toutes les vraies voitures', EXPLOITS.length, (c) => nbM(c.p, EXPLOITS, 1)),
  S('vr1', 'histoire', 1, 'Plus vite qu\'en vrai', 'Battre un vrai temps', 1, (c) => battus(c.p)), S('vr2', 'histoire', 2, 'Le chronomètre a tort', 'Battre 10 vrais temps', 10, (c) => battus(c.p)),
  S('rl1', 'histoire', 0, 'Six sur six', 'Aller au bout d\'un vrai rallye', 1, (c) => somme(c.p.rallyes, (e) => e.n)), S('rl2', 'histoire', 1, 'Rallye gagné', 'Gagner un vrai rallye', 1, (c) => somme(c.p.rallyes, (e) => (e.v ? 1 : 0))), S('rl3', 'histoire', 2, 'Le grand chelem', 'Gagner chacun des rallyes', RALLYES.length, (c) => somme(c.p.rallyes, (e) => (e.v ? 1 : 0))),
  S('ep1', 'histoire', 0, 'Un tour en 1912', 'Boucler un tour en 1912', 1, (c) => somme(c.p.epo, (e) => (e.t[1912] ? 1 : 0))), S('ep2', 'histoire', 1, 'Cent quatorze ans d\'avance', 'Gagner une série des quatre époques', 1, (c) => somme(c.p.epo, (e) => e.v)), S('ep3', 'histoire', 2, 'Voyageur du temps', 'Rouler les quatre époques sur 8 circuits', 8, (c) => Object.values(c.p.epo || {}).filter((e) => n(e.t) === 4).length),
  S('fk1', 'histoire', 1, 'La bonne route', 'Gagner sur chaque circuit à embranchements', placesOf('fourche').length, (c) => lieux(c.t, 'fourche')), S('en4', 'histoire', 1, 'Vingt-quatre heures', 'Gagner une endurance', 1, (c) => c.t.mo.endu || 0),
  // routes et missions
  S('ms1', 'pays', 0, 'Livreur à la demande', 'Gagner 10 étoiles de missions', 10, (c) => totalEtoiles(c.p)), S('ms2', 'pays', 1, 'On t\'appelle avant les secours', 'Gagner 40 étoiles de missions', 40, (c) => totalEtoiles(c.p)), S('ms3', 'pays', 2, 'Plus une mission', 'Gagner toutes les étoiles de missions', MISSIONS.length * 3, (c) => totalEtoiles(c.p)),
  S('pe1', 'pays', 0, 'Reçu', 'Obtenir un permis', 1, (c) => nbPermis(c.p)), S('pe2', 'pays', 1, 'Le portefeuille déborde', 'Obtenir les cinq premiers permis', 5, (c) => nbPermis(c.p)), S('ct1', 'pays', 1, 'Parole tenue', 'Honorer 3 contrats', 3, (c) => Object.values(c.p.contrats).filter((e) => e.f).length), S('ct2', 'pays', 2, 'Tous les contrats', 'Honorer tous les contrats', CONTRATS.length, (c) => Object.values(c.p.contrats).filter((e) => e.f).length),
  S('cf1', 'pays', 0, 'Touriste', 'Explorer 15\u00a0% de la Côte de Fer', 15, (c) => etatMonde(c.p.monde).tout * 100, '%'), S('cf2', 'pays', 1, 'Du coin', 'Explorer 50\u00a0% de la Côte de Fer', 50, (c) => etatMonde(c.p.monde).tout * 100, '%'), S('cf3', 'pays', 2, 'La côte te doit une route', 'Explorer toute la Côte de Fer', 100, (c) => etatMonde(c.p.monde).tout * 100, '%'),
  S('vo1', 'pays', 1, 'Carte postale', 'Gagner un grand voyage', 1, (c) => Object.values(c.p.voyages).filter((e) => e.v).length), S('vo2', 'pays', 2, 'Tampons pleins', 'Gagner tous les grands voyages', VOYAGES.length, (c) => Object.values(c.p.voyages).filter((e) => e.v).length),
  // garage et carrière
  S('ga1', 'garage', 0, 'Les clés sur le tableau', 'Posséder une voiture', 1, (c) => c.p.cars.length), S('ga2', 'garage', 1, 'Il faut pousser les murs', 'Posséder 6 voitures', 6, (c) => c.p.cars.length), S('ni1', 'garage', 0, 'Elle démarre au regard', 'Mener une de tes voitures au niveau 4', 4, (c) => max(c.p.cars.map(niveauDe)), 'niveau'), S('ni2', 'garage', 2, 'Vieille complice', 'Mener une de tes voitures au niveau 10', 10, (c) => max(c.p.cars.map(niveauDe)), 'niveau'),
  S('ca1', 'garage', 0, 'Dans le métier', 'Gagner 5 courses en carrière', 5, (c) => c.k?.stats?.wins || 0), S('ca2', 'garage', 1, 'Premier au classement', 'Prendre la tête du classement en carrière', 1, (c) => (c.k && (rankOf(c.k) === 1 || c.k.champion) ? 1 : 0)), S('ca3', 'garage', 2, 'Le champion est tombé', 'Battre le champion en carrière', 1, (c) => c.k?.champion || 0),
  S('de3', 'garage', 0, 'À ma façon', 'Garder une formule de la fabrique', 1, (c) => c.p.mixes.length), S('at1', 'garage', 0, 'Architecte', 'Dessiner un circuit', 1, (c) => c.p.tracks.length), S('dj1', 'garage', 1, 'Une semaine sans faute', 'Réussir le défi du jour 7 jours de suite', 7, (c) => Math.max(c.p.defi?.suite || 0, c.t.suite || 0), 'jours'),
  S('dc1', 'garage', 0, 'Trois sur trois', 'Réussir les trois défis d\'un circuit', 1, (c) => Object.values(c.d).filter((v) => v === 7).length), S('dc2', 'garage', 1, 'Dix circuits, trente défis', 'Réussir les trois défis de 10 circuits', 10, (c) => Object.values(c.d).filter((v) => v === 7).length), S('dc3', 'garage', 2, 'Le tour complet', 'Réussir les trois défis de 40 circuits', 40, (c) => Object.values(c.d).filter((v) => v === 7).length),
  // pour la beauté du geste
  S('tr1', 'drole', 0, 'Priorité à la moisson', 'Gagner avec la moissonneuse', 1, (c) => c.t.ev.moisson || 0), S('tr2', 'drole', 0, 'Terminus', 'Gagner avec le bus', 1, (c) => c.t.ev.bus || 0), S('tr3', 'drole', 0, 'Dans son bain', 'Gagner avec la baignoire', 1, (c) => c.t.ev.baignoire || 0), S('tr4', 'drole', 1, 'Vingt-neuf chevaux de gloire', 'Gagner 3 fois avec la Deux-Pattes', 3, (c) => c.t.ev.deuche || 0), S('tr5', 'drole', 0, 'Deux boules vanille', 'Gagner avec le camion de glaces', 1, (c) => c.t.ev.glaces || 0),
  S('sa1', 'drole', 0, 'Décollage', 'Faire 25 sauts', 25, (c) => c.t.sauts), S('sa2', 'drole', 1, 'Permis de voler', 'Passer 3 minutes en l\'air', 180, (c) => c.t.air, 's'), S('gl1', 'drole', 0, 'De travers, c\'est tout droit', 'Rouler 5 minutes en glisse', 5, (c) => c.t.gl / 60, 'min'), S('gl2', 'drole', 1, 'Tu tournes à quel moment ?', 'Rouler une heure en glisse', 60, (c) => c.t.gl / 60, 'min'),
  S('ch3', 'drole', 0, 'Carrossier ravi', 'Taper 30 fois en une seule course', 30, (c) => c.t.maxch), S('de4', 'drole', 0, 'La lanterne rouge', 'Finir dernier 5 fois', 5, (c) => c.t.der), S('ma1', 'drole', 0, 'Mieux vaut reculer', 'Rouler 15 secondes en marche arrière dans une course, et la finir', 15, (c) => c.t.maxar, 's'), S('ph1', 'drole', 1, 'À la photo', 'Gagner avec moins d\'un dixième d\'avance', 1, (c) => c.t.photo),
];
export const succesById = (id) => SUCCES.find((s) => s.id === id);
// ce que rapporte le nombre de succès : de quoi décorer la voiture
export const PALIERS_T = [
  { n: 10, nom: 'Autocollant Laurier', k: ['st', 'laurier'] }, { n: 20, nom: 'Jantes Cuivre', k: ['jante', '#c9764a'] }, { n: 35, nom: 'Autocollant Coupe', k: ['st', 'coupe'] }, { n: 50, nom: 'Néon Ultraviolet', k: ['neon', '#7a1aff'] }, { n: 70, nom: 'Jantes Titane bleui', k: ['jante', '#6f7fb8'] }, { n: 90, nom: 'Autocollant Cent', k: ['st', 'cent'] },
];
