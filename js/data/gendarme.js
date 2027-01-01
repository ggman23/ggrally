// La carrière de gendarme : grades, services, matériel, affaires et suspects.
export const GRADES = [['Gendarme adjoint', 0], ['Gendarme', 90], ['Maréchal des logis-chef', 230], ['Adjudant', 430], ['Major', 700], ['Lieutenant', 1050], ['Capitaine', 1500], ['Colonel', 2100]];
// `g` : grade à partir duquel le service est confié
export const SERVICES = {
  patrouille: { nom: 'Interception', g: 0, t: 'Rattraper ceux qui n\'ont pas voulu s\'arrêter. Cogne-les, ou reste collé à eux : la jauge monte, et ils se rangent.' },
  radar: { nom: 'Contrôle de vitesse', g: 0, t: 'Place un véhicule dans l\'axe de ton capot une seconde, le radar fait le reste. Contrôler quelqu\'un en règle fait perdre du temps.' },
  urgence: { nom: 'Transport d\'urgence', g: 1, t: 'Une glacière, un hôpital, puis un autre. Vite, mais sans la secouer.' },
  escorte: { nom: 'Escorte', g: 2, t: 'Le blindé roule, tu restes près de lui. Pousse dehors tous ceux qui veulent lui parler.' },
  filature: { nom: 'Filature', g: 0, t: 'Ni trop près, ni trop loin. Si tu te fais voir, c\'est fini.' },
  arret: { nom: 'Arrestation', g: 0, t: 'Tu sais qui c\'est. Maintenant, il faut l\'attraper.' },
};
// le garage de la brigade : prix en points de dotation
export const PARC = {
  patrouille: [0, 'Celle de tout le monde. Le siège a pris la forme de quelqu\'un d\'autre.'],
  moto: [4, 'Rien ne lui échappe. Mais elle ne bouscule personne.'],
  rs: [4, 'Petite, vive, et le blason tient presque sur la porte.'],
  electrique: [6, 'Personne ne l\'entend : en filature, on te repère deux fois moins vite.'],
  wrxg: [7, 'Bleue d\'origine. Sur route mouillée, c\'est la seule qui reste calme.'],
  gt9: [9, 'Saisie à un trafiquant. Il demande de ses nouvelles.'],
  a110g: [10, 'La plus légère du parc. Le carnet de contraventions compte déjà comme une option.'],
  gtv8: [12, 'Pour l\'autoroute, et pour le plaisir du colonel.'],
};
export const MATERIEL = {
  gyro: ['Deux-tons', 3, 'La circulation s\'écarte : deux fois moins de monde sur ta route.'],
  jumelles: ['Jumelles radar', 2, 'Le radar porte plus loin, et mesure plus vite.'],
  pare: ['Pare-buffle', 4, 'Chaque choc compte moitié plus, pendant une arrestation comme pendant une escorte.'],
  radio: ['Radio de brigade', 6, 'Un collègue te rejoint sur les interceptions et les arrestations.'],
  grappin: ['Grappin', 7, 'Quatre tirs, à la place des mines. Il ramène un fuyard vers toi.'],
  prepa: ['Préparation moteur', 6, 'Quatre pour cent de mieux partout, sur tous tes véhicules.'],
  helico: ['Hélicoptère', 10, 'Trente secondes de plus à chaque interception, et le fuyard ne sort jamais de la carte.'],
};
// --- les enquêtes : quatre traits, et un seul suspect qui les a tous
export const TRAITS = {
  engin: { nom: 'Le véhicule', v: { petite: ['Petite voiture', 'clea'], sport: ['Grosse sportive', 'gtv8'], fourgon: ['Fourgon', 'fourgon'], tt: ['Tout-terrain', 'raid4'] } },
  coul: { nom: 'La couleur', v: { rouge: ['Rouge', '#c3271b'], bleu: ['Bleu', '#2a62c9'], vert: ['Vert', '#3c8a3f'], jaune: ['Jaune', '#e6b91e'] } },
  lieu: { nom: 'L\'adresse', v: { port: ['Le port', 'port'], ville: ['Les remparts', 'remparts'], bois: ['Les bois', 'bois'], col: ['La montagne', 'col'] } },
  signe: { nom: 'Les traces', v: { farine: ['Farine'], poils: ['Poils de chien'], huile: ['Huile de vidange'], sable: ['Sable'] } },
};
// ce qu'en dit le témoin : oui, puis non
export const DITS = {
  engin: { petite: ['Une petite voiture, garée de travers.', 'C\'était plus gros qu\'une petite voiture.'], sport: ['Une grosse sportive. On l\'a entendue jusqu\'à la mairie.', 'Rien d\'une sportive, ça faisait un bruit normal.'], fourgon: ['Un fourgon, les portes ouvertes à l\'arrière.', 'Pas un fourgon, il serait resté coincé sous le porche.'], tt: ['Un tout-terrain, avec des pneus comme ça.', 'Les traces sont trop fines pour un tout-terrain.'] },
  coul: { rouge: ['Rouge. J\'en suis certaine, je suis peintre.', 'Pas rouge, ça, je m\'en souviendrais.'], bleu: ['Il restait un éclat de peinture bleue sur la borne.', 'Pas bleu, le bleu me calme et là j\'ai eu peur.'], vert: ['Verte, ou alors c\'était la haie. Non : verte.', 'Sûrement pas vert.'], jaune: ['Jaune ! Qui vole en jaune ?', 'Pas jaune, on l\'aurait vu d\'ici.'] },
  lieu: { port: ['Un ticket de la criée, tombé près de la porte.', 'Personne au port ne connaît cette voiture.'], ville: ['Un jeton de parking, celui des remparts.', 'Le gardien des remparts n\'a vu sortir personne.'], bois: ['Une feuille de hêtre dans la serrure. Donc les bois.', 'Rien ne vient des bois, là-dedans.'], col: ['Du sel de déneigement sur le tapis. Il descend du col.', 'Le col était fermé ce soir-là.'] },
  signe: { farine: ['De la farine sur la poignée.', 'Pas une trace de farine.'], poils: ['Des poils de chien. Beaucoup de chien.', 'Aucun chien n\'est passé par là.'], huile: ['Une tache d\'huile de vidange, bien ronde.', 'Le sol est propre, pas une goutte d\'huile.'], sable: ['Du sable, dans un village sans plage.', 'Pas un grain de sable.'] },
};
// nom, réputation, puis coiffure et signe distinctif du portrait
export const GENS = [
  ['odette', 'Odette Clapet', 'fait le pain, et des histoires', 3, 0], ['fernand', 'Fernand Joint', 'répare tout, rend rarement', 4, 1], ['maelle', 'Maëlle Bielle', 'livre des fleurs à cent trente', 1, 0], ['gaston', 'Gaston Durite', 'dit qu\'il dormait', 2, 3],
  ['colombe', 'Colombe Essieu', 'élève huit chiens', 3, 2], ['igor', 'Igor Vilebrequin', 'vend du sable au détail', 0, 3], ['paulette', 'Paulette Gicleur', 'tient la buvette du stade', 1, 2], ['blaise', 'Blaise Culasse', 'collectionne les plaques', 2, 1],
  ['sana', 'Sana Radiateur', 'connaît tout le monde', 3, 0], ['yvon', 'Yvon Carter', 'pêche la nuit, sans canne', 4, 3], ['rosine', 'Rosine Segment', 'a gagné trois lotos de suite', 1, 2], ['tito', 'Tito Rotule', 'joue du tuba', 5, 1],
  ['helga', 'Helga Soupape', 'fabrique des saucisses', 5, 0], ['marius', 'Marius Pignon', 'jure sur la tête de sa chèvre', 0, 1], ['lila', 'Lila Bougie', 'fait du théâtre, très fort', 3, 0], ['anselme', 'Anselme Goupille', 'a un alibi pour chaque jour', 2, 2],
];
export const AFFAIRES = [
  { id: 'cloche', nom: 'La cloche de Saint-Barnabé', t: 'Ce matin, l\'église a sonné huit heures avec une casserole. La cloche pèse quatre cents kilos, et personne n\'a rien entendu.', fin: 'La cloche était suspendue dans un garage, pour appeler les enfants à table.' },
  { id: 'gaufre', nom: 'La recette de la gaufre', t: 'Le cahier de la grand-mère Marlou a disparu du coffre. Depuis, une odeur suspecte flotte sur la côte, tous les dimanches.', fin: 'Le cahier est rendu. Il manque la page des quantités, et tout le monde a pris deux kilos.' },
  { id: 'feux', nom: 'Les feux rouges', t: 'Onze carrefours sans un seul feu. Curieusement, ça roule mieux. Le maire tient quand même à les revoir.', fin: 'Ils éclairaient une salle des fêtes clandestine. Très réussie, d\'après les témoins.' },
  { id: 'coupe', nom: 'La coupe de l\'amicale', t: 'Le trophée de pétanque a été remplacé par un seau. Il a fallu trois jours pour s\'en apercevoir.', fin: 'La coupe servait d\'abreuvoir. Le chien va bien.' },
  { id: 'statue', nom: 'Le cheval du général', t: 'Sur la place, il reste le général, assis sur rien. Il a l\'air surpris.', fin: 'Le cheval attendait sous une bâche. Il n\'a opposé aucune résistance.' },
  { id: 'peage', nom: 'Le péage fantôme', t: 'Une barrière, une cabane, deux francs par voiture. L\'ennui, c\'est que ce péage n\'existe pas.', fin: 'Quarante mille francs en pièces, dans des bottes. Il a fallu une remorque.' },
  { id: 'phare', nom: 'La lampe du phare', t: 'Le phare clignote, mais à l\'intérieur d\'un poulailler de la région. Les œufs, eux, sont énormes.', fin: 'La lampe a retrouvé son phare. Les poules font la grasse matinée.' },
  { id: 'manege', nom: 'Le manège de la foire', t: 'Dix-huit chevaux de bois, un carrosse et un cochon. Partis en une nuit, avec la musique.', fin: 'Il tournait au fond d\'une grange, à moitié prix. Le cochon est classé.' },
];
export const JOURS = 6; // une enquête a six services pour aboutir
