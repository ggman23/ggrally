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
  hutong: { murs: ['#8d8a85', '#a29d95', '#b3aca1', '#9a5a4a', '#c9c1b2'], toits: ['#5d6164', '#6c6f70', '#54585b', '#747675'], pente: true },
  palais: { murs: ['#e6e0d2', '#d8d1c0', '#efe9dc', '#c9b9a0', '#b9725a'], toits: ['#9a958a', '#8b877e', '#aaa59a', '#7f7c76'] },
};
// le climat : pas de neige sous les tropiques, et l'hiver au mois de juillet dans l'hémisphère sud
const CLIMAT = { chaud: 'singapourv dakar lecaire rabat mexicov delhi', sud: 'buenosaires canberra', doux: 'paris londres dublin amsterdam bruxelles rome athenes lisbonne madridv tokyo washington' };
export const climatDe = (id) => Object.keys(CLIMAT).find((k) => CLIMAT[k].split(' ').includes(id)) || 'froid';
// [nom, de, vers, adversaires, force, texte] ; puis les tournées, seul contre la montre
const C = (id, name, pays, region, mode, blurb, depart, garee, courses, tours, x = {}) => ({
  id, name, cp: pays, dep: pays, pays, region, court: name, cat: 'ville', theme: 'commune', big: true, libre: true, ville: true, monde: true, laps: 1, climat: climatDe(id), seed: (hashStr(id) >>> 0) % 99991, style: 'libre', hors: [], marge: 10, blurb, depart, garee, ...MODES[mode], nbRues: RUES[id], vue: VUES[id] || [0, 0, 3600],
  epreuves: [...courses.map(([nom, de, a, lvl, t], i) => ({ id: 'c' + (i + 1), nom, de, via: [a], n: 3, lvl, t })), ...tours.map(([nom, de, via, t], i) => ({ id: 't' + (i + 1), nom, de, via, n: 0, t }))].map((e) => ({ ...e, m: TRAJETS[id]?.[e.id] || 3000 })), ...x });
export const REGIONS = [['europe', 'Europe'], ['ameriques', 'Amériques'], ['asie', 'Asie et Océanie'], ['afrique', 'Afrique']];
export const CAPITALES = [
  C('paris', 'Paris', 'France', 'europe', 'pierre', 'De l\'Étoile à Notre-Dame, les deux rives de la Seine', 'Place de la Concorde', 'Garée place de la Concorde', [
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
];
