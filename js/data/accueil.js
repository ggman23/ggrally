// Ce que montre l'accueil : quatre grandes portes, puis des familles qui rangent les modes qui se ressemblent.
// `a` : l'action du bouton ; `t` : une ligne pour dire à quoi ça ressemble ; `v` : l'image de la tuile.
export const FAMILLES = [
  { id: 'arcade', nom: 'Arcade', t: 'Karts, sirènes, monstres et tôle froissée', modes: [
    { a: 'm-karts', nom: 'Karts', t: 'Des caisses à objets, et des toupies' }, { a: 'm-elec', nom: 'Circuit électrique', t: 'Un rail, un bouton' }, { a: 'm-piege', nom: 'Grand parcours piégé', t: 'Seize au départ, une seule à la fin' }, { a: 'm-peinture', nom: 'Peinture au sol', t: 'Ta couleur partout' },
    { a: 'm-zones', nom: 'Tenir la zone', t: 'Un cercle, et tout le monde dedans' }, { a: 'm-drapeau', nom: 'Le drapeau', t: 'Va le chercher, rentre vite' }, { a: 'm-radars', nom: 'Radars', t: 'La vitesse compte, pas la place' }, { a: 'm-relais', nom: 'Un engin par tour', t: 'La ligne change ta voiture' },
    { a: 'm-monstre', nom: 'À toi le monstre', t: 'Toute la meute à tes trousses' }, { a: 'm-trois', nom: 'Les trois monstres', t: 'À la suite, sans réparer' }, { a: 'm-avalanche', nom: 'L\'avalanche', t: 'La moitié de la pente derrière toi' },
    { a: 'm-pour', nom: 'Poursuite', t: 'La police aux trousses' }, { a: 'm-libre', nom: 'Combat libre', t: 'Tous les engins, partout' }, { a: 'm-elim', nom: 'Élimination', t: 'Le dernier sort' }, { a: 'm-derby', nom: 'Démolition', t: 'Le dernier qui roule' },
    { a: 'd-mini', nom: 'Monde miniature', t: 'Des jouets sur la table' }, { a: 'm-froussard', nom: 'Le froussard', t: 'Freiner le dernier, au bord du quai' }, { a: 'm-soi', nom: 'Contre soi-même', t: 'Tes anciens tours arrivent en face' }, { a: 'm-derive', nom: 'Dérapage', t: 'Des points tant que ça glisse' }] },
  { id: 'simu', nom: 'Simulation', t: 'Grands Prix, chronos, stands et montagnes', modes: [
    { a: 'm-gp', nom: 'Grand Prix', t: 'Avec ou sans qualifications' }, { a: 'm-champ', nom: 'Championnat', t: 'Une saison entière' }, { a: 'm-tt', nom: 'Chrono', t: 'Fantômes et records' }, { a: 'm-cent', nom: 'Cent temps à battre', t: 'Une échelle par circuit, un nom à la fois' }, { a: 'm-endu', nom: 'Endurance', t: 'Pneus, essence, stands' },
    { a: 'm-epoques', nom: 'À travers les époques', t: 'Le même circuit en 1912, 1936, 1986 et aujourd\'hui' }, { a: 'm-moments', nom: 'Moments de légende', t: 'Reprendre une course au moment où tout se joue' }, { a: 'm-rallye', nom: 'Vrai rallye', t: 'Six spéciales, et un mécano pressé' }, { a: 'm-fourche', nom: 'Court ou long ?', t: 'La route se sépare, tu choisis' },
    { a: 'm-cote', nom: 'Course de côte', t: 'Une montagne, une seule montée' }, { a: 'm-descente', nom: 'Caisse à savon', t: 'La montagne à l\'envers, sans moteur' }, { a: 'm-accel', nom: 'Accélération', t: 'Dix secondes, tout droit' }, { a: 'm-adresse', nom: 'Adresse', t: 'Des portes, des cônes, un chrono' }] },
  { id: 'sports', nom: 'Sports', t: 'Foot, hockey, pétanque, golf, billard…', modes: [
    { a: 'm-foot', nom: 'Football', t: 'Un ballon de trois mètres cinquante' }, { a: 'm-hockey', nom: 'Hockey sur glace', t: 'Le palet ne s\'arrête jamais' }, { a: 'm-tirs', nom: 'Tirs au but', t: 'Cinq frappes chacun' }, { a: 'm-quilles', nom: 'Bowling', t: 'Dix quilles, une ligne à ne pas franchir' },
    { a: 'm-petanque', nom: 'Pétanque', t: 'La boule, c\'est ta voiture' }, { a: 'm-curling', nom: 'Curling', t: 'Cent mètres de glace jusqu\'à la maison' }, { a: 'm-golf', nom: 'Mini-golf', t: 'Neuf trous, un moulin, une mare' }, { a: 'm-billard', nom: 'Billard', t: 'Ta voiture tient la queue' },
    { a: 'm-flipper', nom: 'Flipper', t: 'La bille, c\'est toi' }, { a: 'm-tir', nom: 'Stand de tir', t: 'Quatorze balles, pas une de plus' }] },
  { id: 'multi', nom: 'À plusieurs', t: 'Même écran, ou le téléphone qui tourne', modes: [
    { a: 'm-multi', nom: 'Même écran', t: '2 à 4, écran partagé ou commun' }, { a: 'd-rail', nom: 'Circuit électrique', t: 'Quatre boutons sur un téléphone' }, { a: 'm-tt', nom: 'Chrono à tour de rôle', t: 'Jusqu\'à huit, un nom et un temps chacun' }, { a: 'm-quilles', nom: 'Bowling', t: 'Jusqu\'à quatre' }, { a: 'm-golf', nom: 'Mini-golf', t: 'Le moins de coups gagne' },
    { a: 'm-petanque', nom: 'Pétanque', t: 'Deux, trois ou quatre équipes' }, { a: 'm-tirs', nom: 'Tirs au but', t: 'Un tireur, un gardien' }, { a: 'm-derive', nom: 'Dérapage', t: 'Le même virage pour tous' }, { a: 'm-froussard', nom: 'Le froussard', t: 'Qui freine en dernier ?' }] },
  { id: 'aventure', nom: 'Aventure', t: 'Un pays, des voyages, des missions', modes: [
    { a: 'monde', nom: 'La Côte de Fer', t: 'Tout le pays, sans barrières' }, { a: 'd-voyage', nom: 'Grand voyage', t: 'D\'une ville à l\'autre' }, { a: 'm-traversee', nom: 'La grande traversée', t: 'D\'un bout à l\'autre, contre la montre et les gendarmes' }, { a: 'missions', nom: 'Missions et permis', t: 'Une carte, une école, des contrats' }, { a: 'trophees', nom: 'Trophées', t: 'Cent seize succès, trois défis par circuit' }, { a: 'defi', nom: 'Défi du jour', t: 'Un nouveau chaque jour' }] },
  { id: 'inventer', nom: 'Inventer', t: 'Tes règles, tes circuits, ou le hasard', modes: [
    { a: 'surprise', nom: 'Surprends-moi', t: 'Le hasard choisit tout' }, { a: 'm-fab', nom: 'Fabrique', t: 'Tes propres règles' }, { a: 'formules', nom: 'Mes formules', t: 'Celles que tu as gardées' }, { a: 'atelier', nom: 'Mes circuits', t: 'Dessine le tien' }] },
];
export const familleDe = (a) => FAMILLES.find((f) => f.modes.some((m) => m.a === a));
export const modeDe = (a) => { for (const f of FAMILLES) { const m = f.modes.find((q) => q.a === a); if (m) return m; } return null; };
// les actions de l'accueil, une seule fois chacune
export const ACTIONS = [...new Set(FAMILLES.flatMap((f) => f.modes.map((m) => m.a)))];
export const image = (a) => a.replace(/^[md]-/, '');
