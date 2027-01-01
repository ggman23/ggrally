// Vaires-sur-Marne : ce qu'on y fait. Le relevé lui-même est dans js/data/vaires.js.
// Les adresses sont désignées par leur nom dans le relevé (voir `lieux`).
export const VILLE_DEF = { id: 'vaires', name: 'Vaires-sur-Marne', cat: 'ville', theme: 'ville', big: true, libre: true, ville: true, laps: 1, seed: 77360, style: 'libre', blurb: 'La vraie ville, rue par rue.' };
export const CREDIT = '© les contributeurs d\'OpenStreetMap (licence ODbL), hauteurs IGN BD TOPO (Licence Ouverte)';
// n : adversaires ; via : les adresses, dans l'ordre ; m : longueur en mètres, par les rues
export const EPREUVES = [
  { id: 'jeux', nom: 'La route des Jeux', de: 'Gare de Vaires - Torcy', via: ['Stade Nautique Olympique - Eaux Calmes - Paris 2024'], n: 3, lvl: 1, m: 2209, t: 'De la gare au bassin olympique.' },
  { id: 'traverse', nom: 'D\'est en ouest', de: 'COSEC Lucien Destaing', via: ['École maternelle Nicole Paris'], n: 3, lvl: 0, m: 1933, t: 'Tout le bourg dans le sens de la largeur.' },
  { id: 'nordsud', nom: 'Du bois à la Marne', de: 'École élémentaire Bois de Vaires', via: ['Stade Roger Sauvage'], n: 3, lvl: 1, m: 1892, t: 'Des écoles du nord jusqu\'au bord de l\'eau.' },
  { id: 'vague', nom: 'Les eaux vives', de: 'Mairie de Vaires-sur-Marne', via: ['Stade Nautique Olympique - Eaux Vives - Paris 2024'], n: 3, lvl: 2, m: 1405, t: 'Les autres connaissent le raccourci.' },
  { id: 'ecoles', nom: 'La tournée des écoles', de: 'Collège René Goscinny', via: ['École maternelle Parc de l\'Aulnay', 'École élémentaire Parc de l\'Aulnay', 'École maternelle Marie Jorand', 'École élémentaire Paul Bert', 'École élémentaire Bois de Vaires', 'École élémentaire Les Pêcheurs', 'École maternelle Nicole Paris'], n: 0, m: 4907, t: 'Huit écoles, et la cloche a déjà sonné.' },
  { id: 'facteur', nom: 'La tournée du facteur', de: 'La Poste', via: ['Square Louis XIII', 'Église Sainte-Jeanne-d\'Arc', 'Police municipale', 'Place de la Libération', 'Piscine intercommunale', 'Parc de l\'Aulnay', 'Espace Loisirs', 'Place du Vieux Vaires'], n: 0, m: 4901, t: 'Huit plis urgents, dans l\'ordre du sac.' },
  { id: 'dimanche', nom: 'Le grand tour', de: 'Mairie de Vaires-sur-Marne', via: ['Centre socio-culturel', 'Parc des Pêcheurs', 'Base de loisirs de l\'Île de Vaires', 'Stade Nautique Olympique - Eaux Calmes - Paris 2024', 'La Pointe de l’écluse', 'Gare de Vaires - Torcy'], n: 0, m: 10016, t: 'Six adresses, toute la commune, les deux rives de la Marne.' },
];
export const epreuveById = (id) => EPREUVES.find((e) => e.id === id);
// « Trouve la rue » : deux façons de chercher, et le nombre de rues
export const NIVEAUX = [['boussole', 'Avec la boussole', 'La direction et la distance à vol d\'oiseau.'], ['memoire', 'De mémoire', 'Le nom de la rue, et rien d\'autre.']];
export const NOMBRES = [3, 5, 10];
export const PEINE_AIDE = 30, PRIME_RUE = 150; // secondes ajoutées quand on demande le chemin, argent par rue découverte
