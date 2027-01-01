// Les modes d'arcade : ce qu'ils racontent, ce qu'on peut y régler. Le jeu lui-même est dans arcade.js.
const N = (...L) => L.map((n) => [n, n]), OUI = [[true, 'Oui'], [false, 'Non']];
export const FORCES = ['Tranquilles', 'Appliqués', 'Féroces'];
// cats : lieux possibles ; cars : « kart » pour les engins de la fiche, « monstre » pour les trois bêtes, sinon tous
// med : barème or, argent, bronze ; `moins` : le plus petit chiffre gagne
export const ARCADE = {
  karts: {
    nom: 'Karts', court: 'Karts', go: 'Démarrer', cats: ['kart', 'ferraille', 'dur', 'mini', 'perso'], place: 'kart-port', car: 'kart', cars: 'kart', cam: true,
    intro: 'Neuf karts, des caisses en travers de la piste, et dedans une chance sur dix d\'avoir ce qu\'il te faut. Plus tu es loin derrière, plus la caisse est généreuse.',
    opts: { format: ['Format', [['course', 'Une course'], ['coupe', 'Coupe de quatre']]], tours: ['Tours', N(3, 5, 8)], n: ['Adversaires', N(5, 8, 11)], objets: ['Caisses à objets', OUI] }, def: { format: 'course', tours: 3, n: 8, objets: true },
    garde: 'Les objets partent avec le bouton des mines, ou la touche X.',
  },
  peinture: {
    nom: 'Peinture au sol', court: 'Peinture', go: 'Tremper les roues', cats: ['arene', 'quartier'], place: 'cuve', cam: true,
    intro: 'Chaque voiture laisse sa couleur derrière elle, et repasse sur celle des autres. Au coup de sifflet, on mesure.',
    opts: { camp: ['Équipes', [['solo', 'Chacun pour soi'], ['deux', 'Deux équipes']]], n: ['Voitures', N(4, 6, 8)], duree: ['Durée', [[60, '1 min'], [90, '1 min 30'], [150, '2 min 30']]] }, def: { camp: 'solo', n: 6, duree: 90 },
    garde: 'Le rouleau élargit la trace, le pot éclabousse tout autour.',
  },
  zones: {
    nom: 'Tenir la zone', court: 'Zone', go: 'Prendre la place', cats: ['arene', 'quartier'], place: 'colisee', cam: true,
    intro: 'Un cercle de lumière quelque part. Seul dedans, tu prends tous les points ; à plusieurs, on se les partage. Et il ne reste jamais longtemps au même endroit.',
    opts: { camp: ['Équipes', [['solo', 'Chacun pour soi'], ['deux', 'Deux équipes']]], n: ['Voitures', N(4, 6, 8)], but: ['Points à atteindre', N(40, 60, 100)] }, def: { camp: 'solo', n: 6, but: 60 },
    garde: 'L\'onde de choc vide un cercle d\'un seul coup. Elle se recharge toute seule.',
  },
  drapeau: {
    nom: 'Le drapeau', court: 'Drapeau', go: 'À l\'attaque', cats: ['arene', 'quartier'], place: 'colisee', cam: true,
    intro: 'Deux bases, deux drapeaux. Va chercher celui d\'en face, ramène-le chez toi. Celui qui le porte roule moins vite, et un bon choc le lui fait lâcher.',
    opts: { n: ['Voitures par équipe', N(2, 3, 4)], but: ['Drapeaux à rapporter', N(2, 3, 5)] }, def: { n: 3, but: 3 },
    garde: 'Ton drapeau traîne par terre ? Roule dessus, il rentre à la maison.',
  },
  radars: {
    nom: 'Radars', court: 'Radars', go: 'Écraser la pédale', cats: ['ferraille', 'f1', 'legende', 'perdu', 'mini', 'perso'], place: 'monza', car: 'gtv8', cam: true,
    intro: 'Des radars tout autour du circuit, en bout de ligne droite comme au milieu des virages. On additionne tes vitesses : le total décide, pas l\'ordre d\'arrivée.',
    opts: { tours: ['Tours', N(1, 2, 3, 5)], n: ['Adversaires', N(5, 7, 11)] }, def: { tours: 2, n: 7 },
    garde: 'Garde de la nitro pour les radars : elle ne sert à rien entre deux.',
  },
  relais: {
    nom: 'Un engin par tour', court: 'Relais', go: 'En piste', cats: ['ferraille', 'dur', 'f1', 'legende', 'perdu', 'perso'], place: 'port', cars: 'aucun', cam: true,
    intro: 'La ligne d\'arrivée change ta voiture. Une moto, puis un camion, puis une monoplace : tout le monde a la même liste, personne n\'a le temps de s\'habituer.',
    opts: { tours: ['Engins', N(3, 4, 6)], n: ['Adversaires', N(5, 7, 9)], liste: ['Tirage', [['neuf', 'Nouveau à chaque fois'], ['meme', 'Toujours le même']]] }, def: { tours: 4, n: 7, liste: 'neuf' },
    garde: 'Regarde en haut de l\'écran : le prochain engin y est annoncé.',
  },
  elec: {
    nom: 'Circuit électrique', court: 'Circuit électrique', go: 'Brancher la prise', cats: ['elec'], place: 'elec-salon', cars: 'aucun',
    intro: 'Quatre voitures sur leurs rails, posées sur un meuble. Un seul bouton : le courant. Trop vite dans un virage, et tu ramasses la tienne par terre.',
    opts: { tours: ['Tours', N(3, 5, 8)], n: ['Adversaires', N(1, 2, 3)] }, def: { tours: 5, n: 3 },
    garde: 'L\'arrière chasse avant de décrocher : c\'est le moment de lâcher. À plusieurs, va dans « Même écran ».',
  },
  piege: {
    nom: 'Grand parcours piégé', court: 'Parcours piégé', go: 'Entrer dans l\'arène', cats: null, place: 'piege-ruee', cam: true,
    intro: 'Seize voitures, trois manches, une seule survivante. D\'abord une course au milieu de tout ce qui cogne, puis un plancher qui s\'effondre, puis le grand balai.',
    opts: {}, def: {}, manches: ['La Ruée', 'Le Plancher qui s\'en va', 'Le Grand Balai'],
    garde: 'Huit places après la première manche, quatre après la deuxième, une seule à la fin.',
  },
  monstre: {
    nom: 'À toi le monstre', court: 'Monstre', go: 'Réveiller la bête', cats: ['ferraille', 'perso'], place: 'port', car: 'boss-broyeur', cars: 'monstre', cam: true,
    intro: 'Pour une fois, c\'est toi la chose qui fait peur. Boucle tes tours avec toute la meute aux trousses, et laisse le moins de monde possible debout.',
    opts: { tours: ['Tours', N(3, 4, 6)], n: ['Meute', N(5, 7, 9)] }, def: { tours: 4, n: 7 },
    garde: 'Le bouton des mines sert ton pouvoir : fûts, rochers ou missiles. Ton point faible, c\'est l\'arrière.',
  },
  descente: {
    nom: 'Descente en caisse à savon', court: 'Descente', go: 'Lâcher les cales', cats: ['cote'], place: 'c-vignes', car: 'cagette', cars: 'caisse', cam: true,
    intro: 'Nos montagnes, à l\'envers, et sans moteur. Couché, tu files ; assis, tu tournes. Tout le métier est de savoir quand se relever.',
    opts: { n: ['Adversaires', N(3, 5, 7)], pied: ['Coups de pied par terre', OUI] }, def: { n: 5, pied: true },
    garde: 'L\'accélérateur te couche dans la caisse. Lâche-le un peu avant l\'épingle.',
  },
  avalanche: {
    nom: 'L\'avalanche', court: 'Avalanche', go: 'Sauter dans la pente', cats: ['cote'], place: 'c-fourches', car: 'motoneige', cam: true,
    intro: 'La même montagne sous la neige, et la moitié de la pente qui se décroche derrière toi. Elle va presque aussi vite que ton engin. Presque.',
    opts: { n: ['Autres skieurs du dimanche', [[0, 'Personne'], [3, '3'], [5, '5']]] }, def: { n: 3 },
    garde: 'Une erreur se rattrape, deux non. Et regarde ce qui roule en travers de la route.',
  },
  jouet: {
    nom: 'Ta voiture en jouet', court: 'Jouets', go: 'Poser par terre', cats: ['jouet'], place: 'j-carton', car: 'mistral', cam: true,
    intro: 'Le même garage, la même voiture, mais elle tient dans la main. La vraie dort au fond, contre le mur, et regarde passer les roues avant.',
    opts: { tours: ['Tours', N(3, 4, 6)], n: ['Adversaires', N(5, 7, 9)], ressort: ['Moteur', [[true, 'À ressort'], [false, 'Ordinaire']]], aspi: ['Aspirateur-robot', [[true, 'Il fait sa ronde'], [false, 'Rangé']]], boost: ['Boost', [[true, 'Autorisé'], [false, 'Interdit']]] }, def: { tours: 4, n: 7, ressort: true, aspi: true, boost: true },
    garde: 'Le ressort se détend en roulant. Passe sur les clés dorées pour le remonter, même si elles sont loin de la corde.',
  },
  trois: {
    nom: 'Les trois monstres', court: 'Trois monstres', go: 'Affronter le premier', cats: null, place: 'port', car: 'mistral', cars: 'ferraille', cam: true,
    intro: 'Le Broyeur, Mille-Tonnes et Goliath, l\'un après l\'autre, avec une seule voiture. Entre deux, personne ne redresse ta tôle.',
    opts: { prepa: ['Ta voiture', [['serie', 'Préparée'], ['usine', 'Poussée à fond']]] }, def: { prepa: 'usine' },
    garde: 'Quelques caisses de réparation traînent encore sur les circuits. Ne les rate pas.',
  },
};
export const ARC_IDS = Object.keys(ARCADE);

// --- ce qu'il y a dans les caisses : [poids en tête, au milieu, en queue de peloton], nombre d'emplois
export const OBJETS = {
  huile: { nom: 'Huile', w: [3, 1, 0.2], n: 1, dit: 'une flaque derrière toi' },
  mine: { nom: 'Mine', w: [2.6, 1, 0.2], n: 1, dit: 'posée derrière toi' },
  bulle: { nom: 'Bulle', w: [2.4, 1, 0.4], n: 1, dit: 'arrête le prochain coup' },
  pneu: { nom: 'Pneu fou', w: [1, 2, 0.8], n: 1, dit: 'part devant et rebondit' },
  onde: { nom: 'Onde', w: [0.8, 1, 0.5], n: 1, dit: 'écarte tout le monde' },
  turbo: { nom: 'Turbo', w: [0.5, 2, 1.2], n: 1, dit: 'un grand coup de pied' },
  missile: { nom: 'Missile', w: [0, 2, 1.4], n: 1, dit: 'suit celui de devant' },
  turbo3: { nom: 'Trois turbos', w: [0, 0.7, 2.2], n: 3, dit: 'à placer où tu veux' },
  orage: { nom: 'Orage', w: [0, 0.12, 1.1], n: 1, dit: 'rétrécit tous les autres' },
  fusee: { nom: 'Remorqueur', w: [0, 0.1, 1.7], n: 1, dit: 'te ramène au milieu du peloton' },
};
export const PTS_COUPE = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1, 0, 0];
export const COUPE = ['kart-port', 'kart-bois', 'kart-plage', 'kart-neige'];
// couleurs des camps, du sol peint et des files du circuit électrique
export const CAMPS = ['#ffb300', '#1fa2ff', '#ff3b5c', '#2fc46b', '#a55cff', '#ff7a1a', '#19d3c5', '#e8e4d8'];
export const EQUIPES = [['#1f8fff', 'Bleus'], ['#ff4a2e', 'Rouges']];
export const FILES = ['#e23a22', '#2f7de0', '#f2b21a', '#2fa35a'];
