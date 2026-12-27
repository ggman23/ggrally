// La filière : du karting à la monoplace, à l'endurance ou au rallye. Sans armes, et à part de la carrière.
// `niv` : les échelons d'une voie, du plus petit championnat au titre mondial.
export const VOIES = {
  kart: { nom: 'Karting', court: 'Karting', t: 'Tout le monde commence là, les genoux contre le volant.', niv: [
    { nom: 'Coupe régionale de karting', court: 'Kart 125', car: 'kart', prime: 400, talent: [0.8, 0.94], tours: 6, lieux: ['kart-port', 'kart-bois', 'kart-plage', 'kart-neige'] },
  ] },
  mono: { nom: 'La monoplace', court: 'Monoplace', t: 'Des roues à l\'air, des dixièmes, et personne pour te plaindre.', titre: 'Champion du monde de monoplace', niv: [
    { nom: 'Monoplace junior', court: 'Junior', car: 'junior', prime: 1200, talent: [0.84, 0.95], tours: 3, lieux: ['magny', 'dijon', 'brands', 'zandvoort', 'imola'] },
    { nom: 'Challenge Turbo', court: 'Turbo', car: 'turbo86', prime: 2600, talent: [0.88, 0.97], tours: 3, lieux: ['spielberg', 'hockenheim', 'ricard', 'budapest', 'suzuka'] },
    { nom: 'Championnat du monde de monoplace', court: 'Formule reine', car: 'mono', prime: 6000, talent: [0.92, 1], tours: 3, lieux: ['silverstone', 'monaco', 'monza', 'interlagos', 'spa', 'suzuka'] },
  ] },
  endu: { nom: 'L\'endurance', court: 'Endurance', t: 'Gagner, oui, mais en rentrant avec la voiture.', titre: 'Champion du monde d\'endurance', niv: [
    { nom: 'Coupe GT', court: 'Coupe GT', car: 'gt9', prime: 1200, talent: [0.84, 0.95], tours: 3, lieux: ['charade', 'laguna', 'watkins', 'dijon', 'bathurst'] },
    { nom: 'Série des mille kilomètres', court: 'Mille kilomètres', car: 'gtv8', prime: 2800, talent: [0.88, 0.97], tours: 4, stands: true, lieux: ['sebring', 'ricard', 'road_atlanta', 'fuji', 'spa'] },
    { nom: 'Championnat du monde d\'endurance', court: 'Hypercar', car: 'hyper', prime: 6400, talent: [0.92, 1], tours: 5, stands: true, lieux: ['daytona', 'sebring', 'spa', 'fuji', 'lemans'] },
  ] },
  rallye: { nom: 'Le rallye', court: 'Rallye', t: 'Une route, un copilote, et des arbres des deux côtés.', titre: 'Champion du monde des rallyes', niv: [
    { nom: 'Trophée Berlinette', court: 'Berlinette', car: 'berlinette', prime: 1200, talent: [0.84, 0.94], tours: 1, lieux: ['vignes', 'lac', 'lacets', 'mille'], spe: true },
    { nom: 'Championnat d\'Europe, groupe B', court: 'Groupe B', car: 'groupeb', prime: 2600, talent: [0.88, 0.97], tours: 1, lieux: ['lacets', 'galles', 'mille', 'suede', 'finlande'], spe: true },
    { nom: 'Championnat du monde des rallyes', court: 'Mondial', car: 'wrc', prime: 6000, talent: [0.92, 1], tours: 1, lieux: ['suede', 'safari', 'vignes', 'galles', 'finlande', 'lac'], spe: true },
  ] },
};
export const APRES = ['mono', 'endu', 'rallye'];
// cinq ou six écuries par voie. `r` : de la mieux armée à la plus modeste, mais l'hiver change un peu les rapports
export const ECURIES = {
  kart: [
    { id: 'quais', nom: 'Kart Club des Quais', col: '#1f6fb2', chef: 'Ghislaine', mot: 'Ici on gagne. Le reste, c\'est du loisir.', r: 0 },
    { id: 'noisette', nom: 'Écurie Noisette', col: '#a5622a', chef: 'Firmin', mot: 'Le châssis est neuf. Enfin, repeint.', r: 1 },
    { id: 'gaufre', nom: 'Gaufre Racing', col: '#e0a92e', chef: 'Marlou', mot: 'Si tu gagnes, la gaufre est offerte.', r: 2 },
    { id: 'tonton', nom: 'L\'équipe à Tonton', col: '#5a8f3c', chef: 'Tonton', mot: 'Le moteur tousse, mais il a du cœur.', r: 4 },
  ],
  mono: [
    { id: 'borgo', nom: 'Scuderia Borgo', col: '#c8201c', chef: 'Ornella Borgo', mot: 'Chez nous, deuxième, c\'est le premier des battus.', r: 0 },
    { id: 'halden', nom: 'Halden Motorsport', col: '#b9c2cb', chef: 'Ulrich Halden', mot: 'Nous avons des chiffres. Ils te concernent.', r: 1 },
    { id: 'verrier', nom: 'Équipe Verrier', col: '#2456c4', chef: 'Sidonie Verrier', mot: 'Je paie mal, mais je te laisse tranquille.', r: 1 },
    { id: 'pelican', nom: 'Pélican Grand Prix', col: '#ef8a1c', chef: 'Baptiste Oye', mot: 'On vise les points. Et le buffet.', r: 2 },
    { id: 'norrland', nom: 'Norrland F-Teknik', col: '#1c9a8a', chef: 'Siv Åkerlund', mot: 'La voiture progresse. Toi aussi, j\'espère.', r: 3 },
    { id: 'poussin', nom: 'Atelier Poussin', col: '#e7c52c', chef: 'Raymonde Poussin', mot: 'On est six, dont ma sœur. Ramène-la entière.', r: 4 },
  ],
  endu: [
    { id: 'verneuil', nom: 'Maison Verneuil', col: '#17324f', chef: 'Aymar de Verneuil', mot: 'Mon grand-père a gagné ici. Tu vois le portrait.', r: 0 },
    { id: 'tachi', nom: 'Tachi Endurance', col: '#d4342a', chef: 'Naomi Tachi', mot: 'Zéro erreur. C\'est simple à retenir.', r: 1 },
    { id: 'blackpine', nom: 'Black Pine Racing', col: '#2f6b3a', chef: 'Dale Whitlock', mot: 'Le café est bon et la voiture est droite.', r: 1 },
    { id: 'corsica', nom: 'Écurie du Maquis', col: '#7a4a9c', chef: 'Pasquale Leca', mot: 'On ne se presse pas. On arrive.', r: 2 },
    { id: 'minuit', nom: 'Garage de Minuit', col: '#23262e', chef: 'Zita', mot: 'On travaille la nuit, ça tombe bien.', r: 3 },
    { id: 'velo', nom: 'Les Anciens du vélo', col: '#e58fb0', chef: 'Marcel et Jeannot', mot: 'Avant, on faisait ça à la pédale.', r: 4 },
  ],
  rallye: [
    { id: 'aurore', nom: 'Usine Aurore', col: '#2a5bd7', chef: 'Colette Aurore', mot: 'L\'usine te regarde. Toute l\'usine.', r: 0 },
    { id: 'kivi', nom: 'Kivi Rallisport', col: '#e8e4da', chef: 'Pentti Kivi', mot: 'Vite. Voilà.', r: 1 },
    { id: 'lancaster', nom: 'Brigg & Fils', col: '#0f6b4f', chef: 'Mrs Brigg', mot: 'Mon fils conduisait très bien. Dans les fossés.', r: 2 },
    { id: 'chataigne', nom: 'La Châtaigneraie', col: '#8a5a2b', chef: 'Augustin', mot: 'Le pont arrière vient d\'un tracteur. Il est increvable.', r: 3 },
    { id: 'postiers', nom: 'Amicale des Postiers', col: '#e9c21b', chef: 'Huguette', mot: 'On connaît toutes les routes. On les a livrées.', r: 4 },
  ],
};
// une seule activité entre deux courses
export const SEMAINE = {
  simu: ['Simulateur', 'Tu arrives en connaissant chaque bosse : trois places de mieux au départ.', 'Trois secondes d\'avance dans la prochaine spéciale : tes notes sont justes.'],
  inge: ['Avec les ingénieurs', 'La voiture progresse un peu, et pour toute la saison.'],
  spon: ['Tournée des sponsors', 'Des sourires, des poignées de main, et un chèque.'],
  press: ['Les journalistes', 'On parle de toi : ta cote monte, même sans courir.'],
};
export const MENTIONS = [[85, 'Tout le monde te veut'], [65, 'Une valeur sûre'], [45, 'On connaît ton nom'], [28, 'Un espoir'], [0, 'Un inconnu avec un casque']];
export const voieDe = (v) => VOIES[v];
export const nivDe = (v, n) => VOIES[v]?.niv[n];
export const ecurieDe = (v, id) => ECURIES[v]?.find((e) => e.id === id);
