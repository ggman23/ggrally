// Le rallycross : un tour moitié bitume, moitié terre, et un « tour joker », un détour que chacun doit prendre une fois, et une seule.
// Lohéac, en Bretagne, relevé sur OpenStreetMap. `terre` : les parts du tour qui sont en terre ; `bitume` : où finit le goudron du joker.
export const RALLYCROSS = [
  { id: 'loheac', name: 'Lohéac', pays: 'Ille-et-Vilaine, France', theme: 'forest', cat: 'rx', km: 1.07, laps: 6, tier: 2, seed: 735, hw: 6.3, sec: true, joker: true, terre: [[0.0692, 0.324], [0.4834, 0.8387]],
    pts: [[-64.7, 159.9], [-76.2, 133.9], [-68.4, 107.4], [-45.0, 91.2], [-20.4, 76.6], [3.4, 60.8], [21.5, 38.9], [26.9, 11.2], [22.1, -16.9], [15.1, -44.6], [8.0, -72.3], [1.0, -100.0], [-5.2, -127.9], [11.4, -147.9], [38.4, -141.2], [62.1, -125.3], [79.8, -103.9], [88.2, -76.6], [96.6, -49.3], [104.9, -21.9], [113.3, 5.4], [119.0, 33.3], [115.8, 61.5], [102.1, 86.5], [80.5, 104.5], [53.0, 111.5], [24.5, 109.5], [-0.9, 120.0], [-6.3, 146.9], [7.5, 171.7], [9.6, 199.2], [-11.3, 216.5], [-38.6, 210.7], [-51.9, 185.5]],
    fourches: [{ nom: 'Tour joker', w: 4.4, dit: 'À prendre une fois, ni plus ni moins', bitume: 0.701, pieges: [], pts: [[18.4, -148.5], [31.3, -136.6], [36.8, -118.7], [42.2, -100.8], [47.6, -82.9], [53.1, -65.0], [58.5, -47.1], [64.1, -29.2], [81.1, -24.8], [94.5, -13.3], [99.9, 4.5], [105.0, 22.4], [106.6, 40.6], [103.5, 58.8], [94.9, 75.0], [82.5, 88.6], [66.8, 98.8], [49.5, 105.9], [31.3, 110.0]] }],
    blurb: 'Un kilomètre, moitié goudron, moitié terre. Le rallycross français s\'y retrouve chaque année depuis 1976.' },
];
for (const d of RALLYCROSS) d.cuts = d.fourches.map((f) => ({ pts: f.pts, w: f.w }));
