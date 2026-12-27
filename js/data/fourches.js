// Routes à embranchements : le parcours se sépare, et chacun choisit. La grande route fait le tour, large et sûre ;
// la petite coupe au plus court, étroite, en terre, et elle garde ses surprises. `pieges` : [genre, place le long (0 à 1), côté].
const F = (id, name, theme, seed, hw, pts, fourches, blurb, x = {}) => ({ id, name, theme, cat: 'fourche', laps: 4, tier: 2, seed, hw, pts, fourches, cuts: fourches.map((f) => ({ pts: f.pts, w: f.w })), blurb, ...x });
export const FOURCHES = [
  F('f-vallees', 'Les Deux Vallées', 'forest', 611, 8.2,
    [[-130, 96], [-60, 98], [10, 96], [80, 98], [146, 88], [182, 54], [186, 8], [176, -30], [196, -66], [186, -104], [146, -120], [104, -112], [74, -128], [56, -166], [14, -184], [-30, -168], [-46, -130], [-80, -112], [-122, -118], [-156, -100], [-170, -64], [-204, -40], [-232, -4], [-222, 40], [-186, 52], [-170, 80]],
    [{ nom: 'Le Bois du Pendu', w: 4.1, dit: 'Deux troncs et un tremplin', pts: [[104, -112], [62, -108], [14, -112], [-36, -106], [-80, -112]], pieges: [['roc', 0.36, 1.9], ['bosse', 0.56, 0], ['roc', 0.74, -2]] },
      { nom: 'Le Chemin du garde', w: 3.9, dit: 'Étroit, une flaque au milieu', pts: [[-170, -64], [-176, -34], [-172, 2], [-178, 36], [-186, 52]], pieges: [['flaque', 0.5, 0.4]] }],
    'Une forêt, deux vallées, et deux raccourcis que le garde a cessé d\'entretenir.'),
  F('f-gue', 'Le Gué aux Loups', 'snow', 622, 8.4,
    [[-120, -92], [-50, -96], [20, -92], [92, -96], [140, -78], [156, -38], [196, -20], [232, 10], [222, 54], [178, 70], [150, 98], [108, 116], [60, 104], [34, 128], [10, 168], [-36, 182], [-78, 160], [-86, 118], [-128, 100], [-166, 70], [-172, 26], [-160, -14], [-176, -56], [-160, -84]],
    [{ nom: 'Le Gué', w: 4.2, dit: 'La rivière est gelée. En principe.', pts: [[156, -38], [164, -4], [158, 34], [160, 66], [150, 98]], pieges: [['flaque', 0.32, -0.8], ['flaque', 0.62, 0.9]] },
      { nom: 'La Combe aux Loups', w: 3.9, dit: 'Congères, un rocher, une bosse', pts: [[60, 104], [24, 96], [-14, 100], [-50, 96], [-86, 118]], pieges: [['bosse', 0.34, 0], ['roc', 0.62, 1.9]] }],
    'Le pont est au bout de la grande route. Le gué est juste là. Les loups regardent.'),
  F('f-mine', 'La Mine Blanche', 'quarry', 633, 8.4,
    [[-140, 120], [-70, 124], [0, 120], [70, 124], [128, 112], [150, 76], [140, 36], [166, 4], [210, -10], [226, -52], [196, -86], [152, -88], [120, -110], [86, -134], [40, -130], [16, -98], [-10, -62], [-52, -50], [-86, -70], [-104, -108], [-144, -126], [-190, -112], [-206, -70], [-188, -34], [-200, 6], [-236, 36], [-240, 78], [-208, 106]],
    [{ nom: 'La Rampe', w: 4, dit: 'Un tremplin, puis il faut tourner', pts: [[140, 36], [128, 2], [134, -36], [132, -70], [152, -88]], entree: 1, pieges: [['bosse', 0.42, 0]] },
      { nom: 'La Galerie éboulée', w: 3.8, dit: 'Trois rochers, un seul chemin', pts: [[40, -130], [2, -132], [-34, -118], [-70, -118], [-104, -108]], pieges: [['roc', 0.3, 1.7], ['roc', 0.5, -1.8], ['roc', 0.7, 1.7]] },
      { nom: 'Le Puits', w: 4, dit: 'Terre meuble et flaque de boue', pts: [[-188, -34], [-186, 2], [-190, 40], [-196, 76], [-208, 106]], pieges: [['flaque', 0.45, 0]] }],
    'Trois fois par tour, un panneau « Danger ». Trois fois par tour, la tentation.'),
  F('f-docks', 'Les Docks croisés', 'refinery', 644, 8,
    [[-110, 84], [-40, 86], [30, 84], [100, 86], [150, 72], [164, 34], [200, 14], [232, -20], [222, -62], [184, -78], [160, -110], [116, -124], [72, -112], [52, -74], [16, -52], [-26, -66], [-44, -104], [-84, -122], [-128, -112], [-150, -76], [-190, -58], [-216, -22], [-204, 22], [-166, 36], [-150, 68]],
    [{ nom: 'Le Quai 9', w: 4, dit: 'Bidons sur les côtés, gasoil au milieu', pts: [[164, 34], [170, 0], [164, -40], [168, -74], [160, -110]], pieges: [['fut', 0.3, -2.2], ['fut', 0.34, 2.2], ['flaque', 0.55, 0.6]] },
      { nom: 'Entre les cuves', w: 3.8, dit: 'La largeur d\'une voiture et demie', pts: [[72, -112], [36, -120], [0, -116], [-40, -122], [-84, -122]], pieges: [['fut', 0.32, 1.9], ['fut', 0.5, -1.9], ['fut', 0.68, 1.9]] },
      { nom: 'La Passerelle', w: 3.7, dit: 'Un tremplin au ras des citernes', pts: [[-150, -76], [-158, -44], [-152, -6], [-160, 26], [-166, 36]], pieges: [['bosse', 0.5, 0]] }],
    'Trois passages entre les cuves. Le règlement de sécurité est affiché, mais à l\'envers.'),
];
