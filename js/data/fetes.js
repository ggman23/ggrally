// Les courses de fête : deux par fête, jouables toute l'année. Des règles de la fabrique, dans l'air du jour dit.
export const COURSES_FETE = [
  { id: 'citrouilles', fete: 'halloween', nom: 'La nuit des citrouilles', t: 'Le dernier sort à chaque passage. Et la brume ne se lève pas.', mix: { place: 'bois', goal: 'elim', n: 7, nuit: true, meteo: 'brume', arme: 'mine' } },
  { id: 'fantome', fete: 'halloween', nom: 'Le revenant', t: 'Ton propre fantôme refait ton chemin, de plus en plus vite. Dans un cimetière d\'avions, sans un lampadaire.', mix: { place: 'epaves', goal: 'course', laps: 5, n: 5, nuit: true, noir: true, chasseur: true, arms: false, arme: 'aucune' } },
  { id: 'tournee', fete: 'noel', nom: 'La tournée', t: 'Six cadeaux fragiles, six adresses, et une vieille ville pleine de neige.', mix: { place: 'vieilleville', goal: 'colis', laps: 6, n: 0, colis: 'fragile', heure: 'soir', trafic: 1, arms: false, arme: 'aucune' } },
  { id: 'glissade', fete: 'noel', nom: 'La glissade', t: 'Du verglas sous les remparts. Celui qui freine tôt a déjà gagné.', mix: { place: 'remparts', goal: 'course', laps: 4, n: 7, nuit: true, meteo: 'verglas', arms: false, arme: 'aucune' } },
  { id: 'envers', fete: 'avril', nom: 'Tout à l\'envers', t: 'La gauche est à droite, et le moindre contact renvoie à l\'autre bout de la piste.', mix: { place: 'port', goal: 'course', laps: 4, n: 7, inverse: true, rebond: true, arms: false, arme: 'aucune' } },
  { id: 'tailles', fete: 'avril', nom: 'Grands et petits', t: 'Toutes les quinze secondes, chacun rétrécit ou grossit. Toutes les dix-huit, deux voitures échangent leur place.', mix: { place: 'huit', goal: 'course', laps: 5, n: 7, tailles: true, echange: true, arms: false, arme: 'aucune' } },
  { id: 'bouquet', fete: 'artifice', nom: 'Le bouquet final', t: 'Le turbo ne se vide jamais, et tout le monde va de plus en plus vite.', mix: { place: 'neon', goal: 'course', laps: 5, n: 7, nuit: true, turbo: true, crescendo: true, arms: false, arme: 'aucune' } },
  { id: 'bal', fete: 'artifice', nom: 'Le bal', t: 'Auto-tamponneuses sous les fusées. La dernière voiture qui roule ouvre la danse.', mix: { place: 'champ', goal: 'derby', n: 9, nuit: true, rebond: true, arms: false, arme: 'aucune' } },
];
export const QUAND = { halloween: 'du 24 octobre au 2 novembre', noel: 'du 16 décembre au 2 janvier', avril: 'le 1er avril', artifice: 'le 31 décembre, le 1er janvier, les 13 et 14 juillet' };
export const CHAPEAUX = { halloween: 'Chapeau de sorcière', noel: 'Bonnet rouge', avril: 'Poisson', artifice: 'Drapeau à damier' };
export const SAISON_FETE = { halloween: 'automne', noel: 'hiver', avril: 'printemps', artifice: 'ete' };
export const courseFete = (id) => COURSES_FETE.find((c) => c.id === id);
export const cleanFetes = (o) => Object.fromEntries(COURSES_FETE.filter((c) => o && typeof o === 'object' && o[c.id] === 1).map((c) => [c.id, 1]));
// un chapeau se gagne en remportant les deux courses de sa fête
export const chapeauGagne = (F, fete) => COURSES_FETE.filter((c) => c.fete === fete).every((c) => F?.[c.id]);
export const cleanChapeau = (v, F) => (CHAPEAUX[v] && chapeauGagne(F, v) ? v : '');
