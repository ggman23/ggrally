// Les grandes villes du monde : le centre de chacune, à l'échelle. Les relevés sont dans js/data/villes/, lus à la demande.
import { hashStr } from '../util.js';
import { RUES, TRAJETS, VUES } from './villes/monde.js';

// façades et toits : ce qui fait qu'on reconnaît une ville vue d'en haut
const MODES = {
  pierre: { murs: ['#e9dfc8', '#e3d6ba', '#ddd0b6', '#efe7d6', '#d8cbb0'], toits: ['#7f8a94', '#6f7a85', '#8b959c', '#767f88'], pente: true },
  brique: { murs: ['#9a5b45', '#a9694f', '#87503f', '#b98466', '#c9bda6', '#7d4a3c'], toits: ['#4f555d', '#5d6066', '#6a5148', '#454a51'], pente: true },
  ocre: { murs: ['#e2b98a', '#d9a273', '#e9cfa4', '#d48f68', '#efdcb8', '#cfa585'], toits: ['#a8603f', '#b5714d', '#97553b', '#bb7c55'], pente: true },
  pastel: { murs: ['#f0e6d2', '#f3d9a8', '#e8b9a2', '#cfe0dc', '#f4efe4', '#e9d27f', '#dcc1c0'], toits: ['#b0643f', '#bd744c', '#a2593a', '#c08259'], pente: true },
  baroque: { murs: ['#ead9b0', '#e6c79a', '#d8dcc8', '#eee6d3', '#d9b79c', '#c9cfc4'], toits: ['#9c5a42', '#8a5140', '#7c4a3c', '#6b6f70'], pente: true },
  nord: { murs: ['#d9a45c', '#c9763f', '#e5cf9c', '#b85f45', '#ece2c8', '#a9b0a6'], toits: ['#8d4a38', '#4d5258', '#9c5641', '#5f666b'], pente: true },
  blanc: { murs: ['#f2eee4', '#e9e3d4', '#f5f2ea', '#ddd5c3', '#e8dcc6'], toits: ['#d9d3c6', '#cbc4b5', '#e2dccf'] },
  sable: { murs: ['#cfb48c', '#c2a57c', '#d9c3a0', '#b6976f', '#c9b79a'], toits: ['#c8b08a', '#b79f7b', '#d2bf9f', '#a8957a'] },
  verre: { murs: ['#aab4bb', '#c7ccce', '#8f9ba5', '#d9d6ce', '#b7a998', '#7f8b96', '#c2b8aa'], toits: ['#8d8f90', '#a3a4a2', '#77797b', '#b2b0aa'] },
  gratteciel: { murs: ['#9c6a52', '#b9a58a', '#a8b0b5', '#8b5a47', '#cdbfa6', '#78848f', '#d3cabb'], toits: ['#6f6b67', '#85817a', '#5c5d60', '#98938a'] },
  provence: { murs: ['#ead9b8', '#e2c79a', '#f0e4cc', '#d9b98c', '#e8cdb0', '#dcc3a4'], toits: ['#c07a52', '#b56d48', '#cb8a62', '#bd8260'], pente: true },
  nissart: { murs: ['#e8b45f', '#d9744f', '#f0d9a0', '#e39a6a', '#f2e8d2', '#e6c98c'], toits: ['#bb6b45', '#c67a52', '#ab5f3d', '#c98a63'], pente: true },
  lyonnais: { murs: ['#e6c9a8', '#d9a58a', '#ead9bd', '#dfb98f', '#e9d3c0', '#cfa88c'], toits: ['#a9633f', '#b5714d', '#97553b', '#86807a'], pente: true },
  rose: { murs: ['#c9775a', '#d48a6a', '#b96a50', '#e0b08c', '#c98266', '#dba184'], toits: ['#b5653f', '#a85b3a', '#bf7350', '#9d5638'], pente: true },
  eixample: { murs: ['#e6d3ae', '#d9bb8f', '#e9dcc4', '#cf9f7c', '#dcc7a6', '#c9b79c'], toits: ['#b5764f', '#a8694a', '#c4a184', '#b98d6c'] },
  azulejo: { murs: ['#e9e2d2', '#8fb0c9', '#d9a24f', '#c4573f', '#dfe6ea', '#7fa59a', '#e6c98a'], toits: ['#b5623f', '#c0704a', '#a65738', '#c98059'], pente: true },
  quaker: { murs: ['#a8604a', '#d6c8b0', '#b5735a', '#c9b9a0', '#9fabb0', '#9a5844', '#e0d6c2'], toits: ['#6f6a66', '#8a847c', '#7d8489', '#a59c8f'] },
  californie: { murs: ['#e6dcc6', '#d8cbb2', '#c9b9a0', '#b8bfc2', '#efe8d8', '#a9b4ba'], toits: ['#c9c4b8', '#b9b4a8', '#d6d2c8', '#a5a29a'] },
  victorien: { murs: ['#efe7d3', '#d9cbb2', '#cbd2d0', '#e3d2c6', '#d6d9cc', '#f3efe6', '#cfc0b2', '#e6dcb8', '#c2c8cc', '#e9e2d6'], toits: ['#8f8b84', '#a39e95', '#7b7873', '#b3aea4'] },
  hutong: { murs: ['#8d8a85', '#a29d95', '#b3aca1', '#9a5a4a', '#c9c1b2'], toits: ['#5d6164', '#6c6f70', '#54585b', '#747675'], pente: true },
  palais: { murs: ['#e6e0d2', '#d8d1c0', '#efe9dc', '#c9b9a0', '#b9725a'], toits: ['#9a958a', '#8b877e', '#aaa59a', '#7f7c76'] },
};
// le climat : pas de neige sous les tropiques, et l'hiver au mois de juillet dans l'hémisphère sud
const CLIMAT = { chaud: 'singapourv dakar lecaire rabat mexicov delhi losangeles houston', sud: 'buenosaires canberra', doux: 'paris londres dublin amsterdam bruxelles rome athenes lisbonne madridv tokyo washington marseille lyon toulouse nice nantes monacov barcelonev porto naples dallas' };
// de grandes villes qui ne sont pas des capitales : elles ont leurs propres championnats
export const SECONDES = 'hambourg munich barcelonev porto milan turin naples marseille lyon toulouse nice nantes chicago losangeles sanfrancisco houston philadelphie dallas'.split(' ');
export const climatDe = (id) => Object.keys(CLIMAT).find((k) => CLIMAT[k].split(' ').includes(id)) || 'froid';
// [nom, de, vers, adversaires, force, texte] ; puis les tournées, seul contre la montre
const C = (id, name, pays, region, mode, blurb, depart, garee, courses, tours, x = {}) => ({
  id, name, cp: pays, dep: pays, pays, region, court: name, cat: 'ville', theme: 'commune', big: true, libre: true, ville: true, monde: true, laps: 1, climat: climatDe(id), seed: (hashStr(id) >>> 0) % 99991, style: 'libre', hors: [], marge: 10, blurb, depart, garee, ...MODES[mode], nbRues: RUES[id], vue: VUES[id] || [0, 0, 3600],
  epreuves: [...courses.map(([nom, de, a, lvl, t], i) => ({ id: 'c' + (i + 1), nom, de, via: [a], n: 3, lvl, t })), ...tours.map(([nom, de, via, t], i) => ({ id: 't' + (i + 1), nom, de, via, n: 0, t }))].map((e) => ({ ...e, m: TRAJETS[id]?.[e.id] || 3000 })), ...x });
export const REGIONS = [['grandes', 'Villes de France'], ['europe', 'Europe'], ['ameriques', 'Amériques'], ['asie', 'Asie et Océanie'], ['afrique', 'Afrique']];
export const CAPITALES = [
  C('paris', 'Paris', 'France', 'grandes', 'pierre', 'De l\'Étoile à Notre-Dame, les deux rives de la Seine', 'Place de la Concorde', 'Garée place de la Concorde', [
    ['La plus belle avenue du monde', 'Musée du Louvre', 'Arc de Triomphe', 1, 'Le Louvre derrière, l\'Étoile devant, et les Champs-Élysées entre les deux.'],
    ['Rive gauche', 'Tour Eiffel', 'Cathédrale Notre-Dame de Paris', 2, 'De la dame de fer à Notre-Dame, sans regarder les vitrines.']], [
    ['Le tour des monuments', 'Place de la Concorde', ['Arc de Triomphe', 'Tour Eiffel', 'Église du Dôme', 'Cathédrale Notre-Dame de Paris', 'Centre Georges Pompidou', 'Musée du Louvre', 'Église de la Madeleine'], 'Sept monuments, et aucun temps pour les photos.'],
    ['Les ponts de la Seine', 'Pont d\'Iéna', ['Place de l\'Alma', 'Pont Alexandre III', 'Pont Neuf', 'Pont Notre-Dame', 'Hôtel de ville'], 'Au fil de l\'eau, de la tour Eiffel à l\'Hôtel de Ville.']]),
  C('londres', 'Londres', 'Royaume-Uni', 'europe', 'brique', 'De Buckingham à Tower Bridge, la Tamise au milieu', 'Trafalgar Square', 'Garée à Trafalgar Square', [
    ['La relève de la garde', 'Cathédrale Saint-Paul', 'Palais de Buckingham', 1, 'Elle a lieu à onze heures précises.'],
    ['Traverser la Tamise', 'Big Ben', 'Tower Bridge', 2, 'Deux tours célèbres, un fleuve, et des bus à deux étages.']], [
    ['Le tour des monuments', 'Trafalgar Square', ['Palais de Buckingham', 'Abbaye de Westminster', 'London Eye', 'Tate Modern', 'Tower Bridge', 'Tour de Londres', 'Cathédrale Saint-Paul'], 'De la reine des places à la cathédrale, par les deux rives.'],
    ['Dernier rappel', 'Royal Opera House', ['Théâtre Old Vic', 'Théâtre du Globe', 'Trafalgar Square'], 'Trois scènes, et le rideau se lève dans dix minutes.']]),
  C('newyork', 'New York', 'États-Unis', 'ameriques', 'gratteciel', 'Manhattan, de Central Park au Flatiron', 'Times Square', 'Garée à Times Square', [
    ['Taxi !', 'New York Penn Station', 'Grand Central Terminal', 1, 'D\'une gare à l\'autre, et le client a déjà payé.'],
    ['La Cinquième Avenue', 'Columbus Circle', 'Flatiron Building', 2, 'Du parc au fer à repasser, tout droit ou presque.']], [
    ['Le tour des gratte-ciel', 'Times Square', ['Rockefeller Center', 'Chrysler Building', 'Siège des Nations unies', 'Empire State Building', 'Flatiron Building', 'Madison Square Garden'], 'La tête en l\'air, mais les mains sur le volant.'],
    ['Les lumières de Broadway', 'Columbus Circle', ['MoMA', 'Radio City Music Hall', 'Times Square', 'Bryant Park', 'Madison Square Park'], 'Cinq enseignes, et des feux partout.']]),
  C('amsterdam', 'Amsterdam', 'Pays-Bas', 'europe', 'brique', 'Les canaux, les ponts et les maisons penchées', 'Dam', 'Garée sur le Dam', [
    ['Le train de huit heures', 'Van Gogh Museum', 'Amsterdam-Central', 1, 'Toute la vieille ville à traverser, pont après pont.'],
    ['Le quai aux fleurs', 'Maison Anne Frank', 'Zuiderkerk', 2, 'Une rue, un pont, une rue, un pont.']], [
    ['Le tour des canaux', 'Dam', ['Westerkerk', 'Musée des canaux', 'Museumplein', 'Rembrandtplein', 'Rembrandthuis', 'NEMO Science Museum', 'Amsterdam-Central'], 'L\'eau d\'un côté, les vélos de l\'autre.']]),
  C('rome', 'Rome', 'Italie', 'europe', 'ocre', 'Du Colisée au Vatican, les deux rives du Tibre', 'Colisée', 'Garée devant le Colisée', [
    ['Tous les chemins y mènent', 'Arc de Constantin', 'Place Saint-Pierre', 1, 'De l\'empereur au pape, en passant le Tibre.'],
    ['Vacances romaines', 'Fontaine de Trevi', 'Château Saint-Ange', 2, 'Des pavés, des scooters et des ruelles.']], [
    ['Le tour des monuments', 'Colisée', ['Théâtre de Marcellus', 'Panthéon', 'Château Saint-Ange', 'Place Saint-Pierre', 'Fontaine de Trevi', 'Palais du Quirinal', 'Basilique Sainte Marie Majeure'], 'Deux mille ans d\'histoire en un quart d\'heure.']]),
  C('berlin', 'Berlin', 'Allemagne', 'europe', 'nord', 'De la colonne de la Victoire à la tour de la télévision', 'Porte de Brandebourg', 'Garée à la porte de Brandebourg', [
    ['Unter den Linden', 'Porte de Brandebourg', 'Tour de la télévision', 1, 'Sous les tilleuls, droit vers la tour.'],
    ['L\'express de minuit', 'Topographie de la terreur', 'Gare centrale de Berlin', 2, 'Il part à l\'heure, évidemment.']], [
    ['Le tour des monuments', 'Porte de Brandebourg', ['Palais du Reichstag', 'Château de Bellevue', 'Topographie de la terreur', 'Dôme français', 'Église Saint-Nicolas', 'Tour de la télévision', 'Cathédrale de Berlin'], 'D\'est en ouest, et plus rien ne barre la route.']]),
  C('madridv', 'Madrid', 'Espagne', 'europe', 'ocre', 'Le Palais royal, la Gran Vía et le Retiro', 'Puerta del Sol', 'Garée à la Puerta del Sol', [
    ['La Gran Vía', 'Palais royal', 'Puerta de Alcalá', 1, 'Du palais à la porte, par la plus grande avenue.'],
    ['La gare d\'Atocha', 'Temple de Debod', 'Atocha (Histórica)', 2, 'Les bagages sont déjà à bord.']], [
    ['Le tour des monuments', 'Puerta del Sol', ['Plaza Mayor', 'Palais royal', 'Temple de Debod', 'Bibliothèque nationale d\'Espagne', 'Puerta de Alcalá', 'Museo del Prado', 'Fuente de Neptuno'], 'Sept étapes avant la sieste.']]),
  C('lisbonne', 'Lisbonne', 'Portugal', 'europe', 'pastel', 'La Baixa, l\'Alfama et le Tage', 'Place du Commerce', 'Garée place du Commerce', [
    ['La ligne 28', 'Place des Restauradores', 'Cathédrale Sainte-Marie Majeure', 1, 'Plus vite que le vieux tramway jaune.'],
    ['Avant la fermeture', 'Jardim Botânico de Lisboa', 'Museu do Dinheiro', 2, 'Du jardin jusqu\'au Tage.']], [
    ['Le tour des monuments', 'Place du Commerce', ['Cathédrale Sainte-Marie Majeure', 'Panteão Nacional', 'Castelo de São Jorge', 'Praça Dom Pedro IV', 'Place des Restauradores', 'Miradouro de São Pedro de Alcântara'], 'Six belvédères et monuments, des ruelles entre chaque.']]),
  C('bruxelles', 'Bruxelles', 'Belgique', 'europe', 'brique', 'La Grand-Place, le Palais et le Cinquantenaire', 'Palais Royal', 'Garée devant le Palais royal', [
    ['Une frite, vite', 'Autoworld', 'Bourse', 1, 'Du musée de l\'automobile au cœur de la ville.'],
    ['Le gamin qui pisse', 'Centre Belge de la Bande Dessinée', 'Manneken-Pis', 2, 'Il ne bouge pas, mais les autres, si.']], [
    ['Le tour des monuments', 'Palais Royal', ['Palais de justice', 'Manneken-Pis', 'Bourse', 'Centre Belge de la Bande Dessinée', 'Colonne du Congrès', 'Autoworld'], 'De la bande dessinée à l\'Europe.']]),
  C('vienne', 'Vienne', 'Autriche', 'europe', 'pierre', 'Le Ring, la Hofburg et la grande roue', 'Wiener Staatsoper', 'Garée devant l\'Opéra', [
    ['Le troisième homme', 'Hofburg', 'Riesenrad', 1, 'Rendez-vous en haut de la grande roue.'],
    ['La valse du Ring', 'Votivkirche', 'Karlskirche', 2, 'À trois temps, mais pied au plancher.']], [
    ['Le tour du Ring', 'Wiener Staatsoper', ['Musée des Beaux Arts', 'Parlament', 'Hôtel de Ville', 'Votivkirche', 'Hundertwasserhaus', 'Unteres Belvedere', 'Karlskirche'], 'Sept façades, un seul boulevard.']]),
  C('prague', 'Prague', 'Tchéquie', 'europe', 'baroque', 'La vieille ville, la Vltava et le Château', 'Musée national', 'Garée devant le Musée national', [
    ['La Moldau', 'Gare centrale de Prague', 'Jardins Wallenstein', 1, 'Il y a un fleuve entre les deux.'],
    ['L\'heure de l\'horloge', 'Palais Žofín', 'Prašná brána', 2, 'Les apôtres sortent dans deux minutes.']], [
    ['Le tour des monuments', 'Musée national', ['Prašná brána', 'Horloge Astronomique', 'Jardins Wallenstein', 'Mur Lennon', 'Palais Žofín', 'Opéra d’État de Prague'], 'Cent clochers, six arrêts.']]),
  C('athenes', 'Athènes', 'Grèce', 'europe', 'blanc', 'Les rues au pied de l\'Acropole', 'Place Sýntagma', 'Garée place Syntagma', [
    ['Le marathon, la fin', 'Musée byzantin et chrétien', 'Porte d\'Hadrien', 1, 'Les quarante premiers kilomètres sont déjà faits.'],
    ['Au pied de l\'Acropole', 'Héphaïstéion', 'Musée de l\'Acropole d\'Athènes', 2, 'Autour du rocher, et le Parthénon regarde.']], [
    ['Les travaux d\'Hercule', 'Place Sýntagma', ['Porte d\'Hadrien', 'Musée de l\'Acropole d\'Athènes', 'Odéon d\'Hérode Atticus', 'Musée archéologique du Céramique', 'Bibliothèque d\'Hadrien', 'Parlement héllenique'], 'Six travaux seulement : on est pressé.']]),
  C('budapestv', 'Budapest', 'Hongrie', 'europe', 'baroque', 'Buda, Pest, et le Danube entre les deux', 'Basilique Saint-Étienne de Pest', 'Garée devant la basilique', [
    ['De Pest à Buda', 'Opéra d\'État hongrois', 'Palais de Budavár', 1, 'Un seul détail : le Danube.'],
    ['L\'avenue Andrássy', 'Basilique Saint-Étienne de Pest', 'Place des Héros', 2, 'Toute droite, et les héros attendent au bout.']], [
    ['Le tour des monuments', 'Basilique Saint-Étienne de Pest', ['Parlement hongrois', 'Pont des chaînes', 'Bastion des Pêcheurs', 'Synagogue de la Rue de Dohàny', 'Opéra d\'État hongrois', 'Maison de la terreur', 'Place des Héros'], 'Les deux villes en une seule course.']]),
  C('copenhague', 'Copenhague', 'Danemark', 'europe', 'nord', 'Le port, les canaux et les châteaux', 'Hôtel de ville de Copenhague', 'Garée devant l\'hôtel de ville', [
    ['Cap sur l\'Opéra', 'Gare centrale de Copenhague', 'Église de Notre-Sauveur', 1, 'Par-dessus le port, vers le clocher en tire-bouchon.'],
    ['Les deux châteaux', 'Château de Christiansborg', 'Château de Rosenborg', 2, 'Le roi a oublié sa couronne.']], [
    ['Le tour du port', 'Hôtel de ville de Copenhague', ['Musée national du Danemark', 'Château de Christiansborg', 'Église de Notre-Sauveur', 'Église de marbre', 'Gefionspringvandet', 'Château de Rosenborg'], 'Six étapes, et du vent à chaque coin de rue.']]),
  C('stockholm', 'Stockholm', 'Suède', 'europe', 'nord', 'Des îles, des ponts et la vieille ville', 'Palais royal de Stockholm', 'Garée devant le Palais royal', [
    ['Le prix Nobel', 'Musée de l\'Armée', 'Hôtel de ville de Stockholm', 1, 'Le banquet est servi, et le smoking te serre.'],
    ['D\'île en île', 'Palais royal de Stockholm', 'Musée Vasa', 2, 'Le plus grand navire du roi n\'attend plus personne.']], [
    ['Le tour des îles', 'Palais royal de Stockholm', ['Palais de la Noblesse', 'Hôtel de ville de Stockholm', 'Kulturhuset', 'Musée nordique', 'Musée de l\'Armée', 'Nationalmuseum'], 'De l\'eau partout, et toujours un pont.']]),
  C('dublin', 'Dublin', 'Irlande', 'europe', 'brique', 'La Liffey, les ponts et les portes de couleur', 'O\'Connell Bridge', 'Garée près d\'O\'Connell Bridge', [
    ['Une dernière pinte', 'Merrion Square Park', 'Temple Bar', 1, 'Le pub ferme, et tes amis t\'attendent.'],
    ['Les deux cathédrales', 'Garden Of Remembrance', 'Saint Patrick\'s Cathedral', 2, 'De l\'autre côté de la Liffey, sous la pluie ou presque.']], [
    ['Le tour des monuments', 'O\'Connell Bridge', ['Spire of Dublin', 'Christ Church Cathedral', 'Saint Patrick\'s Cathedral', 'Château de Dublin', 'St Stephen\'s Green', 'National Library of Ireland', 'Samuel Beckett Bridge'], 'Sept étapes, et quatre saisons dans la même heure.']]),
  C('varsovie', 'Varsovie', 'Pologne', 'europe', 'baroque', 'Le palais de la Culture, la Voie royale et la vieille ville', 'Palais de la Culture et de la Science', 'Garée au pied du palais de la Culture', [
    ['La Voie royale', 'Diète de la République de Pologne', 'Palais royal', 1, 'La route des rois, à une allure de course.'],
    ['Un prélude de Chopin', 'Palais de la Culture et de la Science', 'Musée Frédéric Chopin', 2, 'Court, rapide, et sans fausse note.']], [
    ['Le tour des monuments', 'Palais de la Culture et de la Science', ['Église de Tous-les-Saints', 'Tombe du soldat inconnu', 'Palais royal', 'Palais Présidentiel', 'Monument Nicolas Copernic', 'Musée national de Varsovie'], 'Une ville entière relevée pierre par pierre.']]),
  C('washington', 'Washington', 'États-Unis', 'ameriques', 'palais', 'Le Mall, du Capitole au Lincoln Memorial', 'Maison Blanche', 'Garée derrière la Maison Blanche', [
    ['Monsieur le Président', 'Lincoln Memorial', 'Maison Blanche', 1, 'Il a horreur qu\'on soit en retard.'],
    ['L\'avenue de Pennsylvanie', 'Maison Blanche', 'United States Capitol', 2, 'Du Président au Congrès, sans passer par les escaliers.']], [
    ['Le tour du Mall', 'United States Capitol', ['Musée national de l\'air et de l\'espace', 'Musée du mémorial de l\'Holocauste des États-Unis', 'Lincoln Memorial', 'Maison Blanche', 'Archives nationales des États-Unis', 'Cour suprême des États-Unis'], 'Toutes les façades blanches, une par une.']]),
  C('ottawa', 'Ottawa', 'Canada', 'ameriques', 'brique', 'La colline du Parlement et le canal Rideau', 'Mémorial commémoratif de guerre du Canada', 'Garée près du Parlement', [
    ['La question au Parlement', 'Musée canadien de la nature', 'Colline du Parlement', 1, 'La séance commence, et le dossier est dans le coffre.'],
    ['Par le canal', 'Hôtel de ville d\'Ottawa', 'Basilique-Cathédrale Notre-Dame-d’Ottawa', 2, 'En hiver, on irait en patins.']], [
    ['Le tour des monuments', 'Mémorial commémoratif de guerre du Canada', ['Basilique-Cathédrale Notre-Dame-d’Ottawa', 'Monnaie royale canadienne', 'Hôtel de ville d\'Ottawa', 'Musée canadien de la nature', 'Bibliothèque et Archives Canada'], 'Cinq étapes, dans les deux langues.']]),
  C('mexicov', 'Mexico', 'Mexique', 'ameriques', 'pastel', 'Le Zócalo, l\'Alameda et le paseo de la Reforma', 'Place de la Constitution', 'Garée sur le Zócalo', [
    ['Lucha libre', 'Casa de los Azulejos', 'Arena México', 1, 'Les catcheurs montent sur le ring dans cinq minutes.'],
    ['Le paseo de la Reforma', 'Alameda Central', 'Fuente de la Diana Cazadora', 2, 'Large, rapide, et l\'ange au bout.']], [
    ['Le tour du centre', 'Place de la Constitution', ['Palacio Nacional', 'Casa de los Azulejos', 'Alameda Central', 'Jardin del Arte', 'Fuente de la Diana Cazadora', 'Arena México'], 'Du palais au ring, en six étapes.']]),
  C('buenosaires', 'Buenos Aires', 'Argentine', 'ameriques', 'pierre', 'L\'avenue du 9 Juillet, Mayo et Puerto Madero', 'Teatro Colón', 'Garée devant le théâtre Colón', [
    ['Un dernier tango', 'Congrès de la nation argentine', 'Puente de la Mujer', 1, 'Toute l\'avenue de Mayo, puis l\'ancien port.'],
    ['La plus large avenue', 'Édifice Kavanagh', 'Congrès de la nation argentine', 2, 'Quatorze voies, et il en faudrait une de plus.']], [
    ['Le tour du centre', 'Teatro Colón', ['Congrès de la nation argentine', 'Pirámide de Mayo', 'Puente de la Mujer', 'Édifice Kavanagh', 'Opera Allianz'], 'Cinq étapes, et un maté à l\'arrivée.']]),
  C('tokyo', 'Tokyo', 'Japon', 'asie', 'verre', 'Le Palais impérial, Ginza et la tour rouge', 'Tokyo', 'Garée devant la gare centrale', [
    ['Ginza la nuit', 'Palais impérial', 'Temple Tsukiji Hongan', 1, 'Des enseignes partout, et le marché au bout.'],
    ['La tour rouge', 'Tokyo', 'Tour de Tokyo', 2, 'Elle ressemble à une autre, mais en orange.']], [
    ['Le tour des monuments', 'Tokyo', ['Porte Sakurada', 'Tour de Tokyo', 'Temple Zōjō', 'Jardins de Hama-rikyū', 'Temple Tsukiji Hongan', 'Yūrakuchō'], 'Six étapes, à la minute près.']]),
  C('seoul', 'Séoul', 'Corée du Sud', 'asie', 'verre', 'Les palais, les portes et les gratte-ciel', 'Gwanghwamun Square', 'Garée sur Gwanghwamun', [
    ['Le grand marché', 'Gyeongbokgung Palace', 'Namdaemun Market', 1, 'Du palais aux étals, avant la fermeture.'],
    ['Le dernier KTX', 'Jongmyo Shrine', 'Seoul Station', 2, 'Trois cents à l\'heure, mais il faut d\'abord le rattraper.']], [
    ['Le tour des palais', 'Gwanghwamun Square', ['Gyeonghuigung Palace', 'Deoksugung Palace', 'Seoul Station', 'Namdaemun Market', 'Myeongdong Cathedral', 'Jongmyo Shrine', 'Changgyeonggung (Palace)'], 'Sept étapes entre les tours de verre.']]),
  C('pekin', 'Pékin', 'Chine', 'asie', 'hutong', 'Autour de la Cité interdite', 'Place Tienanmen', 'Garée près de la place', [
    ['Le tour de la Cité', 'Centre national des arts du spectacle', 'Jingshan Park', 1, 'Les douves à droite, les hutongs à gauche.'],
    ['Wangfujing', 'Zhengyangmen', 'Église Saint-Joseph', 2, 'De la vieille porte à l\'avenue des magasins.']], [
    ['Le grand tour', 'Place Tienanmen', ['Musée National de Chine', 'Église Saint-Joseph', 'Gate of Divine Prowess', 'Parc Běihǎi', 'Centre national des arts du spectacle', 'Zhengyangmen'], 'Neuf mille pièces au milieu, et pas une où se garer.']]),
  C('delhi', 'New Delhi', 'Inde', 'asie', 'sable', 'Les avenues de la porte de l\'Inde à Connaught Place', 'Porte de l\'Inde', 'Garée près de la porte de l\'Inde', [
    ['La voie royale', 'Porte de l\'Inde', 'Rashtrapati Bhavan', 1, 'Trois kilomètres tout droit, comme à la parade.'],
    ['L\'observatoire', 'National Museum', 'Jantar Mantar', 2, 'Le soleil indique l\'heure, et tu es en retard.']], [
    ['Le tour des avenues', 'Porte de l\'Inde', ['National Museum', 'Lakshmi Narayan Temple', 'Gurudwara Bangla Sahib Sikh Temple', 'Jantar Mantar', 'Agrasen ki Baoli'], 'Des ronds-points à n\'en plus finir.']]),
  C('singapourv', 'Singapour', 'Singapour', 'asie', 'verre', 'Marina Bay, le Merlion et les jardins', 'National Gallery Singapore', 'Garée devant la National Gallery', [
    ['Le tour de la baie', 'Fountain of Wealth', 'Merlion', 1, 'On y court aussi la nuit, paraît-il.'],
    ['Chinatown', 'National Museum of Singapore', 'Buddha Tooth Relic Temple', 2, 'Entre les tours et les vieilles boutiques.']], [
    ['Le tour des monuments', 'National Gallery Singapore', ['Merlion', 'Thian Hock Keng', 'Buddha Tooth Relic Temple', 'National Museum of Singapore', 'Fountain of Wealth'], 'Cinq étapes, et trente degrés à l\'ombre.']]),
  C('canberra', 'Canberra', 'Australie', 'asie', 'palais', 'Le Parlement, le lac et les avenues en étoile', 'Canberra Museum and Gallery', 'Garée devant le musée', [
    ['De l\'autre côté du lac', 'Canberra Theatre', 'Parliament House', 1, 'Un grand pont, un grand rond, et le drapeau au bout.'],
    ['Attention aux kangourous', 'Street Theatre', 'Commonwealth Park', 2, 'Ils traversent sans regarder.']], [
    ['Le tour du lac', 'Canberra Museum and Gallery', ['Street Theatre', 'Parliament House', 'Reconciliation Place', 'Commonwealth Park', 'Glebe Park'], 'Une capitale dessinée au compas.']]),
  C('lecaire', 'Le Caire', 'Égypte', 'afrique', 'sable', 'Le Nil, Tahrir et la Citadelle', 'El Tahrir Square', 'Garée place Tahrir', [
    ['Le rendez-vous de la Citadelle', 'Musée égyptien', 'Mosque of Muhammad Ali', 1, 'De la place Tahrir à la colline de Saladin.'],
    ['Les ruelles d\'Al-Azhar', 'Abdin Palace', 'Mosquée Al-Azhar', 2, 'Ici, le klaxon est une langue.']], [
    ['Le tour des minarets', 'El Tahrir Square', ['Abdin Palace', 'Museum of Islamic Art', 'Mosquée Al-Azhar', 'Sultan Hassan Mosque', 'Mosque of Ahmed Ibn Tulun', 'Cairo Tower'], 'Mille minarets, six arrêts.']]),
  C('rabat', 'Rabat', 'Maroc', 'afrique', 'blanc', 'La tour Hassan, la médina et l\'océan', 'Gare Rabat Ville', 'Garée devant la gare', [
    ['La tour Hassan', 'Chellah', 'Tour Hassan', 1, 'Des ruines antiques au minaret inachevé.'],
    ['Le train de Casablanca', 'Musée des Oudayas', 'Gare Rabat Ville', 2, 'De la casbah à la gare, le long des remparts.']], [
    ['Le tour des remparts', 'Gare Rabat Ville', ['Musée Mohammed VI d\'art moderne et contemporain', 'Tour Hassan', 'Musée des Oudayas', 'Bab El Had', 'Bibliothèque Nationale du Royaume du Maroc', 'Chellah'], 'Six étapes, l\'océan d\'un côté, le fleuve de l\'autre.']]),
  C('dakar', 'Dakar', 'Sénégal', 'afrique', 'blanc', 'Le Plateau, la Médina et la corniche', 'Gare de Dakar', 'Garée devant la gare', [
    ['L\'arrivée du rallye', 'Stade Iba Mar Diop', 'Gare de Dakar', 1, 'Le désert est derrière toi. Il ne reste que la ville.'],
    ['Le Plateau', 'Théâtre National Daniel Sorano', 'Cathédrale du Souvenir africain', 2, 'Les derniers mètres se jouent en ville.']], [
    ['Le tour de la presqu\'île', 'Gare de Dakar', ['Place de l’Indépendance', 'Cathédrale du Souvenir africain', 'Théâtre National Daniel Sorano', 'Marché malien', 'Stade Iba Mar Diop'], 'L\'Atlantique des deux côtés.']]),
  C('marseille', 'Marseille', 'France', 'grandes', 'provence', 'Du Vieux-Port au Vélodrome, sous la Bonne Mère', 'Vieux-Port', 'Garée sur le Vieux-Port', [
    ['Coup d\'envoi', 'Vieux-Port', 'CEPAC Vélodrome', 1, 'Le match commence dans un quart d\'heure, et c\'est toi qui as les billets.'],
    ['La Bonne Mère', 'Marseille Saint-Charles', 'Basilique Notre-Dame de la Garde', 2, 'De la gare à la basilique. Elle veille sur les marins, pas sur les freins.']], [
    ['Le tour des monuments', 'Vieux-Port', ['Cathédrale de la Major', 'Porte d\'Aix', 'Palais Longchamp', 'Place Castellane', 'Basilique Notre-Dame de la Garde', 'Palais du Pharo'], 'Six étapes, et personne ne te laissera t\'insérer.'],
    ['La navette de la Chandeleur', 'Palais Longchamp', ['Église Saint-Vincent-de-Paul-Les Réformés', 'Opéra de Marseille', 'Abbaye Saint-Victor'], 'Des biscuits en forme de barque, à livrer sans miettes.']]),
  C('lyon', 'Lyon', 'France', 'grandes', 'lyonnais', 'La presqu\'île, les deux fleuves, et Fourvière en face', 'Place Bellecour', 'Garée place Bellecour', [
    ['Le dernier TGV', 'Lyon Perrache', 'Lyon Part-Dieu', 1, 'D\'une gare à l\'autre, le Rhône au milieu.'],
    ['Traboules interdites', 'Place des Terreaux', 'Cathédrale Saint-Jean', 2, 'Les raccourcis sont pour les piétons. Toi, tu fais le tour.']], [
    ['Le tour des monuments', 'Place Bellecour', ['Opéra de Lyon', 'Parc de la Tête d\'Or', 'Tour Part-Dieu', 'Lyon Perrache', 'Cathédrale Saint-Jean', 'Basilique Notre-Dame de Fourvière'], 'Un fleuve, un parc, un crayon, une basilique.'],
    ['La tournée du bouchon', 'Place des Terreaux', ['Église Saint-Nizier', 'Place des Célestins', 'Place Bellecour', 'Église Saint-Georges'], 'Quatre bonnes adresses, et des quenelles qui refroidissent.']]),
  C('toulouse', 'Toulouse', 'France', 'grandes', 'rose', 'La Ville rose, du Capitole à la Garonne', 'Place du Capitole', 'Garée place du Capitole', [
    ['Le goûter au Capitole', 'Toulouse-Matabiau', 'Place du Capitole', 1, 'De la gare à la grande place, tout en brique.'],
    ['Jour de match', 'Basilique Saint-Sernin', 'Stadium de Toulouse', 2, 'Toute la ville à descendre, jusqu\'à l\'île du Ramier.']], [
    ['Le tour des monuments', 'Place du Capitole', ['Basilique Saint-Sernin', 'Médiathèque José Cabanis', 'Cathédrale Saint-Étienne', 'Jardin Royal', 'Pont Neuf', 'Dôme de la Grave'], 'Rose le matin, rouge à midi, mauve le soir.'],
    ['Au fil de la Garonne', 'Espace EDF Bazacle', ['Basilique Notre-Dame de la Daurade', 'Église Notre-Dame de la Dalbade', 'Prairie des Filtres', 'Stadium de Toulouse'], 'Le long des quais, sans se pencher pour regarder l\'eau.']]),
  C('nice', 'Nice', 'France', 'grandes', 'nissart', 'La baie des Anges, la vieille ville et le port', 'Place Masséna', 'Garée place Masséna', [
    ['La promenade des Anglais', 'Port Lympia', 'Musée des Beaux Arts', 1, 'La mer à gauche, les palaces à droite, et le soleil dans les yeux.'],
    ['Le train de la côte', 'Nice Riquier', 'Cathédrale orthodoxe russe de Saint-Nicolas', 2, 'Du port aux bulbes, en passant derrière la gare.']], [
    ['Le tour des monuments', 'Place Masséna', ['Hôtel Negresco', 'Cathédrale orthodoxe russe de Saint-Nicolas', 'Nice-Ville', 'Musée Marc Chagall', 'La Tête carrée', 'Port Lympia', 'Opéra de Nice'], 'Sept étapes, et pas le temps de se baigner.'],
    ['La bataille de fleurs', 'Hôtel Negresco', ['Jardin Albert 1er', 'Cours Saleya', 'Port Lympia'], 'Du mimosa plein la banquette arrière.']]),
  C('nantes', 'Nantes', 'France', 'grandes', 'pierre', 'Le château des ducs, et un éléphant sur son île', 'Château des Ducs de Bretagne', 'Garée devant le château', [
    ['Le petit-beurre', 'Nantes', 'Théâtre Graslin', 1, 'De la gare au théâtre, par les anciens cours d\'eau.'],
    ['La promenade de l\'éléphant', 'Château des Ducs de Bretagne', 'Grand Éléphant', 2, 'Il fait douze mètres de haut, et il ne marche pas vite. Toi, si.']], [
    ['La ligne verte', 'Château des Ducs de Bretagne', ['Cathédrale Saint-Pierre-et-Saint-Paul', 'Tour Bretagne', 'Place Royale', 'Théâtre Graslin', 'Grand Éléphant', 'Maison des Syndicats', 'Tour LU'], 'Une ligne peinte au sol relie tous les lieux à voir. On a retiré les piétons.'],
    ['Le tour des places', 'Place Viarme', ['Hôtel de ville de Nantes', 'Place Saint-Pierre', 'Place Royale', 'Place Canclaux'], 'Quatre places, et autant de ronds-points.']]),
  C('monacov', 'Monaco', 'Monaco', 'europe', 'pastel', 'Deux kilomètres carrés, un casino, un palais et un port', 'Casino de Monte Carlo', 'Garée devant le casino', [
    ['Rien ne va plus', 'Palais princier de Monaco', 'Casino de Monte Carlo', 1, 'Du Rocher au casino. Les jeux sont faits quand tu arrives.'],
    ['Une épingle à la fois', 'Chapelle Sainte-Dévote', 'Plage Larvotto', 2, 'Les rues du Grand Prix, mais avec les bus.']], [
    ['Le tour de la principauté', 'Casino de Monte Carlo', ['Plage Larvotto', 'Chapelle Sainte-Dévote', 'Place d\'Armes', 'Palais princier de Monaco', 'Stade Louis-II', 'Jardin Exotique'], 'Un pays entier en six étapes.'],
    ['La tournée du facteur', 'Monaco - Monte Carlo', ['Église Saint-Charles', 'Opéra de Monaco', 'Église Saint-Martin'], 'Trois lettres, et tous les virages en épingle.']]),
  C('moscou', 'Moscou', 'Russie', 'europe', 'baroque', 'Le Kremlin, la place Rouge et les bulbes de Saint-Basile', 'Théâtre Bolchoï', 'Garée devant le Bolchoï', [
    ['La troïka', 'Place Pouchkine', 'Cathédrale du Christ-Sauveur', 1, 'Trois chevaux suffisaient. Toi, tu en as trois cents.'],
    ['Le lac des cygnes', 'Galerie Tretiakov', 'Théâtre Bolchoï', 2, 'Deux ponts, des murailles rouges, et le rideau à sept heures.']], [
    ['Le tour des coupoles', 'Théâtre Bolchoï', ['Cathédrale Saint-Basile-le-Bienheureux', 'Galerie Tretiakov', 'Cathédrale du Christ-Sauveur', 'Bibliothèque d\'État de Russie', 'Place Pouchkine'], 'Le Kremlin au centre, et toi tout autour.']]),
  C('oslo', 'Oslo', 'Norvège', 'europe', 'nord', 'Le palais royal, l\'opéra blanc et le fjord', 'Théâtre national', 'Garée devant le théâtre national', [
    ['Le prix de la paix', 'Gare centrale d\'Oslo', 'Palais royal', 1, 'De la gare au palais, sans klaxonner : on vient pour la paix.'],
    ['Le cri', 'Stade Bislett', 'Musée Munch', 2, 'Pose tes mains sur tes joues, puis sur le volant.']], [
    ['Le tour des monuments', 'Théâtre national', ['Palais royal', 'Hôtel de ville d\'Oslo', 'Forteresse d\'Akershus', 'Opéra d\'Oslo', 'Musée Munch', 'Cathédrale d\'Oslo'], 'Six étapes, et le fjord au bout de chaque rue.'],
    ['Le tram bleu', 'Nasjonalbiblioteket', ['Stade Bislett', 'Gamle Aker kirke', 'Olaf Ryes plass', 'Gare centrale d\'Oslo'], 'Il passe toutes les dix minutes. Essaie de faire mieux.']]),
  C('hambourg', 'Hambourg', 'Allemagne', 'europe', 'brique', 'Le port, les entrepôts de brique et l\'Elbphilharmonie', 'Rathaus', 'Garée devant l\'hôtel de ville', [
    ['Le concert de huit heures', 'Gare centrale de Hambourg', 'Elbphilharmonie', 1, 'La salle est posée sur un vieil entrepôt. L\'orchestre s\'accorde.'],
    ['Les poissons du dimanche', 'Schmidts TIVOLI', 'Chilehaus', 2, 'De Saint-Pauli à la proue de brique, et le poisson voyage à l\'arrière.']], [
    ['Le tour des clochers', 'Rathaus', ['Hauptkirche St. Petri', 'Église Saint-Jacques', 'Église Saint-Nicolas', 'Elbphilharmonie', 'Hauptkirche St. Michaelis', 'Landungsbrücken'], 'Cinq clochers pour se repérer, et un tunnel sous l\'Elbe.'],
    ['Le tour du port', 'Landungsbrücken', ['Miniatur Wunderland', 'Deutsches Zollmuseum', 'Dialoghaus Hamburg', 'Chilehaus'], 'Des ponts, des canaux, et de la brique partout.']]),
  C('munich', 'Munich', 'Allemagne', 'europe', 'baroque', 'Marienplatz, les deux bulbes et le jardin anglais', 'Odeonsplatz', 'Garée sur l\'Odeonsplatz', [
    ['O\'zapft is !', 'Siegestor', 'Bavaria', 1, 'Le premier fût est en perce, et la statue t\'attend.'],
    ['L\'ange de la paix', 'Munich Gare Centrale', 'Friedensengel', 2, 'Tout droit jusqu\'à la rivière, puis ça monte.']], [
    ['Le tour des monuments', 'Odeonsplatz', ['Siegestor', 'Königsplatz', 'Bavaria', 'Cathédrale Notre-Dame de Munich', 'Deutsches Museum', 'Friedensengel'], 'Six étapes, et un bretzel à l\'arrivée.'],
    ['La tournée des chopes', 'Munich Gare Centrale', ['Karlsplatz (Stachus)', 'Neues Rathaus', 'Bier- und Oktoberfestmuseum', 'Haus der Kunst'], 'Les chopes sont à l\'arrière. Vides, rassure-toi.']]),
  C('barcelonev', 'Barcelone', 'Espagne', 'europe', 'eixample', 'La Sagrada Família, les Ramblas et les pâtés de maisons aux coins coupés', 'Place de Catalogne', 'Garée place de Catalogne', [
    ['Gaudí de haut en bas', 'Basilique de la Sagrada Família', 'Monument a Colom', 1, 'Des flèches à la mer, tout en ligne droite.'],
    ['Le marché à l\'aube', 'Tour Glòries', 'Marché de Sant Josep - La Boqueria', 2, 'Les glaçons fondent, et le poisson s\'impatiente.']], [
    ['Le tour de Gaudí', 'Place de Catalogne', ['Casa Batlló', 'La Pedrera', 'Casa Vicens', 'Basilique de la Sagrada Família', 'Arc de Triomphe', 'Palau Güell'], 'Pas un angle droit dans ses façades, mais plein sur la route.'],
    ['De la gare à la plage', 'Font de la Plaça d\'Espanya', ['Monument a Colom', 'Estació de França', 'Parc de la Citadelle', 'La Monumental'], 'La serviette est déjà sur le siège.']]),
  C('porto', 'Porto', 'Portugal', 'europe', 'azulejo', 'Les azulejos, les caves, et le grand pont d\'acier', 'Hôtel de ville de Porto', 'Garée devant l\'hôtel de ville', [
    ['Un tonneau à livrer', 'Jardim do Morro', 'Casa da Música', 1, 'Des caves au concert. On roule doucement, ou on boit vite.'],
    ['Les carreaux bleus', 'Capela das Almas', 'Palácio da Bolsa', 2, 'De la chapelle à la Bourse, par des rues qui descendent sur la vraie carte.']], [
    ['Le tour des monuments', 'Hôtel de ville de Porto', ['Torre dos Clérigos', 'Jardins do Palácio de Cristal', 'Casa da Música', 'Igreja de São Francisco', 'Sé do Porto', 'Gare de São Bento'], 'Six étapes, et des carreaux partout.']]),
  C('milan', 'Milan', 'Italie', 'europe', 'ocre', 'Le Duomo, la Scala, et les tours de Porta Nuova', 'Dôme de Milan', 'Garée près du Duomo', [
    ['Le défilé commence', 'Milano Centrale', 'Dôme de Milan', 1, 'Les mannequins sont prêts, les robes sont dans ton coffre.'],
    ['Le but du derby', 'Basilica di San Lorenzo Maggiore', 'Arena Civica Gianni Brera', 2, 'Le vieux stade napoléonien, de l\'autre côté du château.']], [
    ['Le tour des monuments', 'Dôme de Milan', ['Basilica di San Lorenzo Maggiore', 'Basilique Saint-Ambroise', 'Château des Sforza', 'Arco della Pace', 'Tour Unicredit', 'Tour Pirelli', 'La Scala de Milan'], 'Du marbre, de la brique, du verre, et un espresso.'],
    ['La Cène à emporter', 'Milano Cadorna', ['Chiesa di Santa Maria delle Grazie', 'Musée du Duomo de Milan', 'Musée de l\'unification'], 'Trois musées, et rien sur les sièges.']]),
  C('turin', 'Turin', 'Italie', 'europe', 'baroque', 'La Mole Antonelliana, les arcades et le Pô', 'Piazza San Carlo', 'Garée piazza San Carlo', [
    ['L\'or se joue à l\'italienne', 'Torino Porta Nuova', 'Mole Antonelliana', 1, 'Trois petites voitures auraient suffi. Une seule part.'],
    ['Le tour du Pô', 'Turin-Porta Susa', 'Gran Madre di Dio', 2, 'Toute la ville en ligne droite, et le fleuve au bout.']], [
    ['Le tour des monuments', 'Piazza San Carlo', ['Palazzo Madama', 'Porta Palatina', 'Mole Antonelliana', 'Gran Madre di Dio', 'Parco del Valentino', 'Torino Porta Nuova'], 'Des rues droites comme des i, et des rails au milieu.'],
    ['La pause gianduja', 'Piazza della Repubblica', ['Palazzo di Città', 'Piazza Carignano', 'Piazza Carlo Emanuele II', 'Ponte Umberto I'], 'Quatre chocolatiers, et le coffre qui embaume.']]),
  C('naples', 'Naples', 'Italie', 'europe', 'ocre', 'Le port, les châteaux et les ruelles', 'Piazza Garibaldi', 'Garée piazza Garibaldi', [
    ['La pizza de minuit', 'Stazione di Napoli Centrale', 'Place du Plébiscite', 1, 'Elle est née ici. Elle se mange chaude.'],
    ['Le front de mer', 'Cattedrale di Santa Maria Assunta', 'Castel dell\'Ovo', 2, 'Des ruelles, puis la mer d\'un coup.']], [
    ['Le tour des châteaux', 'Piazza Garibaldi', ['Musée archéologique national de Naples', 'Château Sant\'Elmo', 'Castel dell\'Ovo', 'Castel Nuovo'], 'Trois châteaux, un musée, et mille scooters.'],
    ['La tournée du linge', 'Piazza Dante', ['Basilica di Santa Chiara', 'Cattedrale di Santa Maria Assunta', 'Piazza Nicola Amore'], 'Il sèche au-dessus de la rue. Ne l\'accroche pas.']]),
  C('chicago', 'Chicago', 'États-Unis', 'ameriques', 'gratteciel', 'Le Loop, les ponts sur la rivière et le lac Michigan', 'Millennium Park', 'Garée devant Millennium Park', [
    ['Les frères de la mission', 'Chicago Union Station', 'Chicago City Hall', 1, 'Cent six miles jusqu\'au bout, le plein est fait, il fait nuit.'],
    ['Le Magnificent Mile', 'Buckingham Fountain', '875 North Michigan Avenue', 2, 'Tout Michigan Avenue, du jet d\'eau à la tour noire.']], [
    ['Le tour des gratte-ciel', 'Millennium Park', ['Willis Tower', 'Merchandise Mart', 'Marina City', 'Chicago Water Tower', 'Navy Pier', 'Art Institute of Chicago'], 'La tête en l\'air, et le lac au bout.'],
    ['La tournée du blues', 'LaSalle Street Station', ['Harold Washington Library Center', 'Chicago Theatre', 'Holy Name Cathedral'], 'Trois salles, une seule guitare, et des lunettes noires.']]),
  C('losangeles', 'Los Angeles', 'États-Unis', 'ameriques', 'californie', 'Downtown : les tours, Chinatown, Little Tokyo et les échangeurs', 'Los Angeles City Hall', 'Garée devant l\'hôtel de ville', [
    ['Course-poursuite', 'Los Angeles Union Station', 'Crypto.com Arena', 1, 'Trois chaînes la filment en direct. Souris.'],
    ['Le film de la semaine', 'Alpine Park', 'Pershing Square', 2, 'De Chinatown à la place aux palmiers, en une seule prise.']], [
    ['Le tour de Downtown', 'Los Angeles City Hall', ['Los Angeles Union Station', 'Cathedral of Our Lady of the Angels', 'Walt Disney Concert Hall', 'U.S. Bank Tower', 'Crypto.com Arena', 'Bradbury Building'], 'Six décors que tu as déjà vus au cinéma.'],
    ['Le camion à tacos', 'Little Tokyo', ['Plaza de Los Ángeles', 'Alpine Park', 'Vista Hermosa Park'], 'Il change de quartier à chaque service.']]),
  C('sanfrancisco', 'San Francisco', 'États-Unis', 'ameriques', 'victorien', 'Le Golden Gate d\'un bout à l\'autre, et les rues les plus raides d\'Amérique', 'Palace of Fine Arts', 'Garée devant le Palace of Fine Arts', [
    ['D\'une rive à l\'autre', 'Palace of Fine Arts', 'Belvédère de Vista Point', 1, 'Le Golden Gate en entier : 2,7 kilomètres de tablier, et la baie dessous.'],
    ['Les bosses de Russian Hill', 'Coit Tower', 'Pont du Golden Gate', 2, 'À chaque carrefour la rue redescend. Ta voiture, pas tout de suite.'],
    ['Huit virages en épingle', 'Union Square', 'Lombard Street', 3, 'Nob Hill, Russian Hill, et la rue fleurie pour finir.']], [
    ['Carte postale', 'Ferry Building', ['Oracle Park', 'San Francisco City Hall', 'Painted Ladies', 'Grace Cathedral', 'Lombard Street', 'Palace of Fine Arts', 'Belvédère de Vista Point'], 'Tout San Francisco, et le pont pour la fin.'],
    ['Le pain au levain', 'Fisherman\'s Wharf', ['Saints Peter and Paul Church', 'Coit Tower', 'Portsmouth Square', 'Dragon Gate', 'Union Square'], 'Il sort du four au port, il se mange chaud sur les collines.']]),
  C('houston', 'Houston', 'États-Unis', 'ameriques', 'verre', 'Les tours du pétrole, le stade et le bayou', 'Houston City Hall', 'Garée devant l\'hôtel de ville', [
    ['On a un problème', 'Market Square Park', 'Toyota Center', 1, 'Rien de grave : il faut juste y être avant le coup d\'envoi.'],
    ['Le pétrole coule', 'Shell Energy Stadium', 'Eleanor Tinsley Park', 2, 'D\'un bout à l\'autre, entre les tours de verre.']], [
    ['Le tour de Downtown', 'Houston City Hall', ['JPMorgan Chase Tower', 'Daikin Park', 'Discovery Green', 'Toyota Center', 'Co-Cathedral of the Sacred Heart', 'Eleanor Tinsley Park'], 'Six étapes, et la climatisation à fond.'],
    ['Le long du bayou', 'Eleanor Tinsley Park', ['Statue de George H. W. Bush', 'Wortham Theatre Center', 'Market Square Park', 'Annunciation Catholic Church'], 'L\'eau à gauche, les autoroutes au-dessus.']]),
  C('philadelphie', 'Philadelphie', 'États-Unis', 'ameriques', 'quaker', 'La cloche fêlée, la mairie géante et les marches du musée', 'Philadelphia City Hall', 'Garée devant la mairie', [
    ['Les marches du champion', 'Independence Hall', 'Philadelphia Museum of Art', 1, 'Il les montait en courant, tous les matins. Toi, gare-toi en bas.'],
    ['Liberté, je roule ton nom', 'Philadelphia 30th Street Station', 'Cloche de la Liberté', 2, 'Elle s\'est fêlée, mais elle sonne encore l\'arrivée.']], [
    ['Le tour de l\'Indépendance', 'Philadelphia City Hall', ['Philadelphia Museum of Art', 'Cathedral of Saints Peter and Paul', 'National Constitution Center', 'Christ Church Philadelphia', 'Independence Hall', 'Rittenhouse Square'], 'Un pays fondé en six arrêts.'],
    ['Le sandwich au fromage', 'Rittenhouse Square', ['Saint Peter\'s Church', 'Elfreth\'s Alley', 'Jefferson Station'], 'Il coule un peu. Prends les virages à plat.']]),
  C('dallas', 'Dallas', 'États-Unis', 'ameriques', 'verre', 'La boule de Reunion Tower et les tours de Downtown', 'Dallas City Hall', 'Garée devant l\'hôtel de ville', [
    ['Ton univers impitoyable', 'Dallas City Hall', 'American Airlines Center', 1, 'La famille t\'attend dans la loge, et elle n\'aime pas attendre.'],
    ['Le ranch est loin', 'Perot Museum', 'Pioneer Park', 2, 'Quarante bœufs de bronze t\'attendent au pied des tours.']], [
    ['Le tour de Downtown', 'Dallas City Hall', ['Reunion Tower', 'Dealey Plaza', 'American Airlines Center', 'Perot Museum', 'Meyerson Symphony Center', 'Bank of America Plaza'], 'Six étapes, et un chapeau trop grand pour l\'habitacle.'],
    ['L\'œil géant', 'Dallas Union Station', ['Mémorial John F. Kennedy', 'Giant Eye', 'First Presbyterian Church of Dallas'], 'Il fait neuf mètres, et il te regarde passer.']]),
];
