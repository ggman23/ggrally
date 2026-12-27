// Les traversées : le pays d'un bout à l'autre, de relais en relais. Données seules.
// `R` : les relais dans l'ordre, départ compris (noms de carrefours de la carte)
export const TRAVERSEES = [
  { id: 'est', nom: 'D\'ouest en est', R: ['pizza', 'presse', 'reine', 'convoi', 'levant'], h: 8, prix: 5000, txt: 'De la mer à l\'autre mer. On part avec les mouettes, on arrive avec les chameaux.' },
  { id: 'sud', nom: 'Du phare aux quais', R: ['phare', 'vaccins', 'reine', 'camions', 'anse'], h: 11, prix: 5500, txt: 'Tout le pays de haut en bas : la glace, les circuits, la fonte, et la plage des épaves au bout.' },
  { id: 'nord', nom: 'La côte nord', R: ['ouest', 'champignons', 'vaccins', 'aurore', 'pointe', 'convoi'], h: 7, prix: 7000, txt: 'La mer à gauche pendant tout le voyage. Ne regarde pas la mer.' },
  { id: 'usines', nom: 'La route du fer', R: ['levant', 'veuve', 'camions', 'boulot', 'presse', 'pizza'], h: 18, prix: 6500, txt: 'Le retour de vacances, avec tous ceux qui rentrent aussi. La nuit tombe à mi-chemin.' },
  { id: 'nuit', nom: 'Le dernier ferry', R: ['aurore', 'reine', 'presse', 'quartier', 'jetee'], h: 22, prix: 6000, txt: 'Le bateau part à l\'heure. Il l\'a déjà fait une fois, personne ne s\'en est remis.' },
  { id: 'tour', nom: 'Le tour du pays', R: ['pizza', 'champignons', 'vaccins', 'aurore', 'convoi', 'veuve', 'camions', 'presse', 'pizza'], h: 6, prix: 14000, txt: 'Huit relais, tous les climats, et le même point de départ. Rien ne sert de courir, sauf ici.' },
];
export const NOMS_T = { ouest: 'La Grève', pointe: 'La Pointe', levant: 'Le Levant', boulot: 'Les Hauts Fourneaux', quartier: 'La Vieille Ville', jetee: 'La Jetée' };
export const NIV_T = ['Vacances', 'Pressé', 'En retard'];
export const DEPARTS_T = { prevu: 'À l\'heure prévue', matin: 'Au matin', soir: 'Au soir', nuit: 'De nuit' }, HEURES_T = { matin: 8, soir: 18.5, nuit: 23 };
// ce que rapporte ou coûte chaque chose, en secondes
export const SEC = { frole: 0.6, face: 1, seme: 8, pris: 12, panne: 12, plouf: 8 };
