// Les quatre rallyes : leurs six spéciales (« - » : à l'envers), les ciels possibles et la prime du premier.
const R = (id, nom, txt, S, ciels, prime) => ({ id, nom, txt, S: S.map((q) => (q.endsWith('-') ? [q.slice(0, -1), true] : [q, false])), ciels, prime });
export const RALLYES = [
  R('bois', 'Rallye des Grands Bois', 'De la terre, des sapins, des bosses qu\'on ne voit pas venir.', ['finlande', 'galles', 'safari', 'galles-', 'finlande-', 'safari-'], ['sec', 'sec', 'pluie', 'averses', 'brume'], 9000),
  R('cols', 'Rallye des Cols', 'Du goudron en bas, du verglas en haut, et des pneus à choisir pour les deux.', ['vignes', 'mille', 'lacets', 'mille-', 'vignes-', 'lacets-'], ['sec', 'sec', 'pluie', 'brume'], 10000),
  R('froid', 'Rallye du Grand Froid', 'Neige, glace, et la nuit à quatre heures de l\'après-midi.', ['suede', 'lac', 'lacets', 'lac-', 'suede-', 'lacets-'], ['sec', 'brume', 'sec', 'averses'], 11000),
  R('tour', 'Le Grand Tour', 'Six pays dans la même journée. On ne demande pas comment.', ['vignes', 'galles', 'safari', 'lacets', 'finlande', 'suede'], ['sec', 'averses', 'pluie', 'brume'], 13000),
];
