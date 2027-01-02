// Le lac salé : la piste, les heures, la préparation, les engins de record et les vrais records.
export const HEURES_SEL = {
  aube: { nom: 'Aube', dit: 'pas un souffle, mais le sel est humide : il accroche moins et il freine', mu: 0.56, roule: 0.03, amb: 0.14, gomme: 0.75, vent: [0.3, 0.3] },
  matin: { nom: 'Matin', dit: 'le sel sèche, le vent se lève à peine', mu: 0.62, roule: 0.024, amb: 0.24, gomme: 1, vent: [1.6, 1.2] },
  midi: { nom: 'Après-midi', dit: 'sel dur et sec, mais le moteur chauffe et les rafales traversent la piste', mu: 0.68, roule: 0.019, amb: 0.36, gomme: 1.18, vent: [3.6, 4.4] },
};
const ciel = (top, mid, low, sun, sunI, sunDir) => ({ env: { top, mid, low, sun, sunI, sunDir } });
export const TONS_SEL = {
  aube: { sun: ['#ffc393', 2.1, [0.88, 0.2, -0.42]], hemi: ['#b9c4e6', '#cdb9b4', 1.15], bg: '#d9c5c4', expo: 1.0, grade: [1.02, 0.99, 1.01], loin: '#8f86a8', ...ciel('#5d7fb4', '#f0c9b2', '#d8cfd2', '#ffd9a8', 14, [0.88, 0.2, -0.42]) },
  matin: { sun: ['#fff0d6', 2.9, [0.55, 0.62, -0.56]], hemi: ['#cfe2f6', '#d8d2c6', 1.2], bg: '#cfdde8', expo: 0.94, grade: [1, 1, 1.02], loin: '#8496b0', ...ciel('#3f78bf', '#cfe0ee', '#dedbd2', '#fff2d8', 13, [0.55, 0.62, -0.56]) },
  midi: { sun: ['#fff6e6', 3.3, [-0.3, 0.86, -0.42]], hemi: ['#dbe8f4', '#e2d9c8', 1.25], bg: '#dfe4e6', expo: 0.9, grade: [1.02, 1, 0.98], loin: '#9fa9b6', ...ciel('#4a86c4', '#e2e9ec', '#e6e0d2', '#fff6e0', 14, [-0.3, 0.86, -0.42]) },
};
// La piste : dix-sept kilomètres de bout droit, le kilomètre mesuré au milieu. 1 unité du jeu = 1,667 m.
export const UNITE = 0.6, KM = 600, MES = KM / 2, LIGNE = 5.6, MOU = 13; // demi-largeur de la bande préparée, puis du sel encore dur
export const ELANS = { 4.5: ['4,5 km', 'dix kilomètres en tout'], 8: ['8 km', 'dix-sept kilomètres en tout : plus d\'élan, plus de chaleur'] };
const DEMI = 8.5 * KM + 260, stade = [[0, 0], [DEMI * 0.5, 0], [DEMI, 0], [DEMI + 260, -120], [DEMI + 260, -420], [DEMI, -540], [0, -540], [-DEMI, -540], [-DEMI - 260, -420], [-DEMI - 260, -120], [-DEMI, 0], [-DEMI * 0.5, 0]];
const lieux = new Map();
export const estSel = (id) => typeof id === 'string' && /^sel(-aube|-midi)?$/.test(id);
export const lieuSel = (h) => (h === 'aube' || h === 'midi' ? `sel-${h}` : 'sel');
export function selById(id) { if (!estSel(id)) return undefined; if (!lieux.has(id)) { const h = id.split('-')[1] || 'matin'; lieux.set(id, { id, name: 'Le lac salé', pays: '', cat: 'sel', theme: 'rsable', big: true, sel: h, hw: 10, seed: 1947, raw: stade, style: 'desert', run: 60, blurb: 'Un lac mort, blanc jusqu\'aux montagnes. Une ligne noire, tout droit.' }); } return lieux.get(id); }

// --- préparation : chaque choix donne et reprend
export const PREPA_SEL = {
  heure: ['Heure', Object.entries(HEURES_SEL).map(([k, h]) => [k, h.nom, h.dit])],
  elan: ['Élan', Object.entries(ELANS).map(([k, e]) => [+k, e[0], e[1]]).sort((a, b) => a[0] - b[0])],
  pont: ['Rapport de pont', [['court', 'Court', 'pousse tôt, mais le moteur bute vite'], ['serie', 'De série', ''], ['long', 'Long', ''], ['tres', 'Très long', ''], ['geant', 'Géant', 'pour un moteur qui a de quoi le tirer']]],
  aero: ['Carrosserie', [['serie', 'D\'origine', 'garde ses appuis, donc sa motricité'], ['carene', 'Carénée', 'roues couvertes, ailerons démontés : elle file, mais s\'allège et prend le vent'], ['quille', 'Queue longue et dérive', 'un peu moins fine, mais elle tient son cap toute seule']]],
  lest: ['Lest', [[0, 'Aucun', 'légère : elle prend vite sa vitesse, elle patine aussi'], [150, '150 kg', ''], [300, '300 kg', 'elle plante ses roues dans le sel, et roule plus lourd']]],
  pneus: ['Pneus', [['etroits', 'Étroits', 'mordent mieux et fendent l\'air, mais chauffent vite'], ['larges', 'Larges', 'endurants, un peu de traînée']]],
  jus: ['Carburant', [['essence', 'Essence', ''], ['methanol', 'Méthanol', 'un peu plus de puissance, et un moteur bien plus frais'], ['nitro', 'Nitrométhane', 'un quart de puissance en plus, et la fièvre qui va avec']]],
  radia: ['Entrée d\'air', [['ouverte', 'Ouverte', 'refroidit, et freine'], ['moitie', 'À moitié', ''], ['fermee', 'Fermée', 'plus rien ne dépasse : le moteur a une minute devant lui']]],
};
export const PONTS = { court: 0.93, serie: 1.04, long: 1.15, tres: 1.28, geant: 1.44 };
export const AEROS = { serie: [1, 1, 1, 1], carene: [0.83, 0.35, 1.2, 0.95], quille: [0.9, 0.5, 0.62, 1.7] }; // traînée, appui, prise au vent, stabilité
export const PNEUS = { etroits: [0.965, 1.05, 1.3], larges: [1.02, 0.97, 0.8] }; // traînée, accroche, échauffement
export const JUS = { essence: [1, 1], methanol: [1.05, 0.78], nitro: [1.24, 1.3] }; // puissance, chaleur
export const RADIAS = { ouverte: [1.05, 1.36], moitie: [1, 1], fermee: [0.955, 0.7] }; // traînée, refroidissement
export const DEF_PREPA = { heure: 'matin', elan: 4.5, pont: 'long', aero: 'serie', lest: 0, pneus: 'larges', jus: 'essence', radia: 'moitie' };
export function cleanPrepa(s = {}) { const o = {}; for (const [k, [, L]] of Object.entries(PREPA_SEL)) { const v = k === 'elan' || k === 'lest' ? +s[k] : s[k]; o[k] = L.some((q) => q[0] === v) ? v : DEF_PREPA[k]; } return o; }

// --- deux engins qui n'ont jamais servi qu'à ça ; ils ne roulent que sur le sel
const E = (id, name, maker, ch, kg, len, wid, cda, kmh, an, blurb, x) => ({ id, cls: 'epoque', body: 'fuselage', name, maker, vmax: kmh / 6, acc: 9, grip: 24, brk: 30, df: 0, mass: kg / 1200, len, wid, off: 0.3, blurb, kmh: 6, hp: 100, price: 0, race: true, ch, kg, an, cda, seul: 'record', ...x });
export const ENGINS_SEL = [
  E('etoile', 'Étoile Filante', 'Renault, 1956', 270, 950, 4.8, 1.9, 0.43, 309, 1956, 'Une turbine d\'hélicoptère, deux dérives, 308,9 km/h sur le sel en septembre 1956.', { liv: ['#1f5fae', '#eef1f4', 'bandes', 1], turbine: true }),
  E('goldenrod', 'Goldenrod', 'Les frères Summers, 1965', 2400, 3630, 9.75, 1.22, 0.252, 659, 1965, 'Quatre V8 à la file dans un crayon doré : 658,6 km/h en novembre 1965.', { liv: ['#d6941a', '#f6e7bd', 'uni', 4], quatre: true }),
];
export const enginSel = (id) => ENGINS_SEL.find((c) => c.id === id);

// --- les vrais, pour savoir à qui on se mesure : km/h sur un kilomètre ou un mile lancé, moyenne des deux sens
export const VRAIS_RECORDS = [
  [105.9, 'La Jamais Contente', 1899, 'Camille Jenatzy, en électrique'], [296.3, 'Indian Scout carénée', 1967, 'Burt Munro, à moto'], [308.9, 'Renault Étoile Filante', 1956, 'Jean Hébert, à turbine'], [397.5, 'Honda RA106', 2006, 'Alan van der Merwe, en Formule 1'],
  [484.6, 'Blue Bird', 1935, 'Malcolm Campbell'], [634.4, 'Railton Mobil Special', 1947, 'John Cobb'], [648.7, 'Bluebird CN7', 1964, 'Donald Campbell'], [658.7, 'Goldenrod', 1965, 'Bob Summers'],
];
