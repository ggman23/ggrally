// Casse-briques : la table, les murs à démolir, ce qui en tombe. Le haut de la table est vers +x, la voiture glisse le long de y.
export const CASSE = { w: 19.5, h: 22, bas: -21, voiture: -15.2, barre: -13.6, demi: 3.3, r: 0.78, col: 11, lx: 2.3, ly: 4, x0: 16.2, v0: 20, vmax: 38 };
// a à f : tôle, un choc ; M : blindée, deux chocs ; B : béton, rien à faire ; X : bidons, tout saute autour ; $ : caisse, il en tombe toujours quelque chose
export const TOLES = { a: '#e0452c', b: '#ef8f22', c: '#f0c62a', d: '#4fae55', e: '#2f86d8', f: '#8c5ad0' };
export const PTS_B = { M: 120, X: 100, $: 100 };
// g : dix-sept mètres de mur, rangée par rangée, du haut vers le bas. roule : la vitesse de chaque rangée sur son tapis. presse : secondes entre deux crans vers le bas
export const MURS = [
  { nom: 'La casse', g: ['aaaaaaaaaaa', 'bbbb$bb$bbb', 'ccccccccccc', 'ddddddddddd'] },
  { nom: 'Le parking', g: ['ee.ee.ee.ee', 'ff.ff.ff.ff', 'aa.$a.a$.aa', 'bb.bb.bb.bb', 'cc.cc.cc.cc'] },
  { nom: 'Les bidons', g: ['aaaaaaaaaaa', 'ccXccc$cXcc', 'ddddddddddd', 'eeeeeXeeeee', 'ff$fffffffff'.slice(0, 11)] },
  { nom: 'La décapotable', g: ['....eeee...', '...e..ee...', '.aaaaaaaaa.', 'aaaaa$aaaaa', 'aaMaaaaaMaa', '..M.....M..'] },
  { nom: 'Les tapis roulants', g: ['bbbbb..bbbb', '...........', 'ddd$dd..ddd', '...........', 'ff..fffX.ff'], roule: [2.4, 0, -3.4, 0, 4.4] },
  { nom: 'Le damier', g: ['M.a.M.a.M.a', '.b.b.$.b.b.', 'c.M.c.M.c.M', '.d.d.X.d.d.', 'M.e.M.e.M.e', '.f.$.f.f.f.'] },
  { nom: 'Le coffre-fort', g: ['aaaaaaaaaaa', 'aBBBB.BBBBa', 'aB$c$c$c$Ba', 'aBcXc$cXcBa', 'aBBBB.BBBBa', 'aaaaaaaaaaa'] },
  { nom: 'La presse', g: ['MMMMMMMMMMM', 'aaaXaaaXaaa', 'bbbbb$bbbbb', 'cc$cccccccc'], presse: 15 },
  { nom: 'La tour', g: ['.B.ddddd.B.', '..ddX$Xdd..', 'B.ddMMMdd.B', '..eeeXeee..', '.B.ee$ee.B.', '....fff....'] },
  { nom: 'L\'usine', g: ['MaMaMaMaMaM', 'BB..BB..BB.', 'XcccXcccXcc', '..BB..BB..B', 'e$eeMee$eeM', 'ffffffffff.'], roule: [0, 1.8, -2.2, -1.8, 2.6, 0], presse: 24 },
];
// ce qui tombe. mal : mieux vaut l'éviter. d : durée en secondes
export const LOTS_B = {
  large: { nom: 'Pare-chocs large', c: '#35c46a', d: 20, n: 5 }, trio: { nom: 'Trois balles', c: '#2f8ff0', n: 4 }, tir: { nom: 'Mitrailleuses', c: '#e8432c', d: 9, n: 4 }, lent: { nom: 'Ralenti', c: '#8b6cf0', d: 12, n: 3 }, filet: { nom: 'Filet de sécurité', c: '#1fc8c8', n: 2 }, vie: { nom: 'Balle en plus', c: '#ff5fb0', n: 1 }, or: { nom: '500 points', c: '#ffc21a', n: 3 },
  court: { nom: 'Pare-chocs plié', c: '#4a4d55', d: 12, n: 3, mal: true }, vite: { nom: 'Emballement', c: '#2a2c33', d: 12, n: 3, mal: true },
};
export const SIGNES = { large: 'LARGE', trio: '× 3', tir: 'TIR', lent: 'LENT', filet: 'FILET', vie: '+ 1', or: '500', court: 'COURT', vite: 'VITE' };
