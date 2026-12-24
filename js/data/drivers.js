// Les pilotes de la Ferraille Royale. `helmet` : base, motif, visière, dessin.
export const DRIVERS = [
  { id: 'josy', name: 'Josy Turbine', pts: 176, skill: 0.97, aggr: 0.55, color: '#f2b705', helmet: ['#f2b705', '#1c1c1c', '#35c8ff', 'fleche'], line: 'Je freine quand je m\'ennuie.' },
  { id: 'grutier', name: 'Le Grutier', pts: 158, skill: 0.93, aggr: 0.8, color: '#e8590c', helmet: ['#e8590c', '#fff3d6', '#222', 'bandes'], line: 'Tout ce qui roule finit au crochet.' },
  { id: 'nadja', name: 'Nadja Volt', pts: 141, skill: 0.95, aggr: 0.5, color: '#19c3b2', helmet: ['#19c3b2', '#101820', '#ffd23f', 'eclair'], line: 'Tu as senti ce courant d\'air ? C\'était moi.' },
  { id: 'gazole', name: 'Tonton Gazole', pts: 124, skill: 0.88, aggr: 0.75, color: '#7a5c3e', helmet: ['#8b6b46', '#e9d8b4', '#3a2a1a', 'damier'], line: 'De mon temps on mourait au volant, et poliment.' },
  { id: 'magneto', name: 'Miss Magnéto', pts: 109, skill: 0.92, aggr: 0.6, color: '#d6336c', helmet: ['#d6336c', '#ffffff', '#5b0f2e', 'cible'], line: 'Tes boulons viennent déjà vers moi.' },
  { id: 'cric', name: 'Docteur Cric', pts: 95, skill: 0.89, aggr: 0.45, color: '#f1f3f5', helmet: ['#f1f3f5', '#e03131', '#74c0fc', 'croix'], line: 'Je soulève. Je n\'ai jamais dit que je reposais.' },
  { id: 'chicane', name: 'Bruno Chicane', pts: 82, skill: 0.9, aggr: 0.35, color: '#1c7ed6', helmet: ['#1c7ed6', '#ffffff', '#111', 'bandes'], line: 'À gauche. À droite. Et tu es derrière.' },
  { id: 'carter', name: 'Père Carter', pts: 70, skill: 0.84, aggr: 0.7, color: '#343a40', helmet: ['#343a40', '#c9a227', '#a61e4d', 'croix'], line: 'Confesse ton chrono, mon enfant.' },
  { id: 'zaza', name: 'Zaza Klaxon', pts: 59, skill: 0.86, aggr: 0.5, color: '#ae3ec9', helmet: ['#ae3ec9', '#ffe066', '#2b0a36', 'cible'], line: 'Pouêt.' },
  { id: 'igor', name: 'Igor Pot-de-Fer', pts: 49, skill: 0.8, aggr: 0.95, color: '#5c677d', helmet: ['#5c677d', '#adb5bd', '#c92a2a', 'rivets'], line: 'Contourner ? Pour quoi faire ?' },
  { id: 'rustine', name: 'La Rustine', pts: 40, skill: 0.82, aggr: 0.4, color: '#66a80f', helmet: ['#66a80f', '#f4fce3', '#1b2e05', 'damier'], line: 'Ça tiendra. Ça a toujours tenu.' },
  { id: 'solene', name: 'Solène Dérapage', pts: 31, skill: 0.85, aggr: 0.3, color: '#ff8787', helmet: ['#ff8787', '#364fc7', '#111', 'fleche'], line: 'Le travers, c\'est tout droit, vu de côté.' },
  { id: 'marteau', name: 'Marteau', pts: 23, skill: 0.75, aggr: 0.9, color: '#c92a2a', helmet: ['#c92a2a', '#212529', '#ffd43b', 'rivets'], line: 'Toc toc.' },
  { id: 'boulon', name: 'P\'tit Boulon', pts: 15, skill: 0.78, aggr: 0.35, color: '#74b816', helmet: ['#fcc419', '#2b8a3e', '#0b7285', 'eclair'], line: 'Maman a dit : avant vingt heures.' },
  { id: 'bitume', name: 'Kiki Bitume', pts: 8, skill: 0.74, aggr: 0.5, color: '#495057', helmet: ['#495057', '#ff922b', '#e9ecef', 'fleche'], line: 'J\'ai le permis. Enfin, un permis.' },
];
export const BOSS = { id: 'boss', name: 'Maître Fourrière', skill: 1.0, aggr: 1, color: '#e6e8ea', helmet: ['#101214', '#ffb000', '#ff3b1f', 'rivets'], line: 'Véhicule gênant. Enlèvement immédiat.' };
export const PLAYER_COLORS = ['#d9280f', '#ff7a00', '#ffc814', '#3aa655', '#0fa3b1', '#1f5fd6', '#7b3fe4', '#e84393', '#f3efe6', '#23272b'];
export const HELMET_PATTERNS = ['bandes', 'fleche', 'eclair', 'damier', 'cible', 'croix', 'rivets'];
