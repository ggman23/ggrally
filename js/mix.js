// Fabrique de parties : un « mélange » décrit tout (lieu, véhicule, but, règles).
// Sert à la poursuite, à l'élimination, à « Surprends-moi », au défi du jour et à la fabrique.
import { clamp, rng, hashStr } from './util.js';
import { ALL, RACERS, FERRAILLE, racerById, fightStats, rivauxDe } from './data/race.js';
import { PLACES, placeById, placesOf } from './data/places.js';
import { DRIVERS } from './data/drivers.js';
import { ARM_IDS, ARMS, powerOf } from './arms.js';
import { field } from './data/race.js';
import { EXOS, exoById } from './data/adresse.js';
import { HEURES, ciel, vivant } from './vie.js';
import { SENS } from './doubles.js';
import { EXTRA, EXTRA_K, A_DEUX } from './extra.js';

// les karts ne roulent qu'entre eux : ils n'entrent dans aucun tirage
const POOLS = RACERS.filter((c) => c.cls !== 'kart'), TOUS = ALL.filter((c) => c.cls !== 'kart'), AVANT = POOLS.filter((c) => !c.recent);
// les engins arrivés après la 5.1 n'entrent dans le défi du jour qu'à partir de cette date
export const ENGINS_NEUFS = '2027-01-17';
const ROAD = ['ferraille', 'dur', 'mini', 'f1', 'legende', 'perdu', 'rue', 'rallye', 'raid', 'glace', 'perso'], ALLC = [...ROAD, 'quartier', 'arene'];
export const GOALS = {
  course: { name: 'Course', desc: 'Premier à l\'arrivée.', cats: ROAD, laps: 1, riv: 1 },
  elim: { name: 'Élimination', desc: 'Le dernier sort, tour après tour, jusqu\'à ce qu\'il n\'en reste qu\'un.', cats: ROAD, riv: 1 },
  jetons: { name: 'Chasse aux jetons', desc: 'Ils sont éparpillés partout. Le premier au compte gagne.', cats: ALLC, riv: 1 },
  temps: { name: 'Contre le sablier', desc: 'Chaque passage rend un peu de temps. De moins en moins.', cats: ROAD, dur: 0 },
  survie: { name: 'Survie', desc: 'Pas d\'arrivée. On compte seulement combien de temps tu tiens.', cats: ALLC, riv: 1 },
  tenir: { name: 'Tenir', desc: 'La police te cherche. Tiens le temps demandé, puis encaisse ou double la mise.', cats: [...ROAD, 'quartier'], dur: 1, cop: 1 },
  semer: { name: 'Semer', desc: 'Disparais de leur vue pendant sept secondes.', cats: ['quartier', ...ROAD], cop: 1 },
  butin: { name: 'Butin', desc: 'Trois sacs, trois planques. Chaque choc fait tomber des billets.', cats: ['quartier', ...ROAD], cop: 1 },
  police: { name: 'Jouer la police', desc: 'À ton tour de tenir la sirène : rattrape les fuyards.', cats: ['quartier', ...ROAD], dur: 1 },
  colis: { name: 'Livraison', desc: 'Des adresses, une horloge. Arrête-toi à chacune avant la fin du temps.', cats: ['quartier', ...ROAD] },
  duel: { name: 'Duel à la distance', desc: 'Un contre un. Prends de l\'avance et sa jauge fond ; s\'il te distance, c\'est la tienne.', cats: ROAD },
  soi: { name: 'Contre soi-même', desc: 'Chaque tour bouclé reste sur la piste : ta propre voiture, bien solide, qui refait ton chemin. Trois vies.', cats: ROAD },
  derby: { name: 'Dernier debout', desc: 'La dernière voiture qui roule gagne.', cats: ['arene', 'ferraille', 'mini', 'perso'], riv: 1 },
};
export const COLIS = { normal: ['Ordinaire', 'Seul le temps compte.'], fragile: ['Fragile', 'Chaque choc abîme le contenu et baisse la prime. En miettes, c\'est perdu.'], illegal: ['Illégal', 'Mieux payé, mais la police voudrait voir ce qu\'il y a dedans.'] };
export const METEO = { sec: 'Sec', pluie: 'Pluie', verglas: 'Verglas', averses: 'Averses', tempete: 'Tempête', brume: 'Brume' };
export const OPP = { meme: 'Même véhicule', cat: 'Même catégorie', tout: 'Tout mélangé' };
export const LVL = ['Tranquille', 'Normal', 'Corsé', 'Féroce'];
// règles à cocher : [nom, explication, buts où elle n'a pas de sens]
export const RULES = {
  bombe: ['La bombe', 'Quelqu\'un l\'a. Touche une autre voiture pour la lui passer.', ['temps', 'police']],
  vmin: ['Rouler ou exploser', 'Sous une certaine vitesse, la mèche brûle.', ['police', 'jetons', 'butin', 'colis']],
  chasseur: ['Ton fantôme te chasse', 'Il refait ton chemin, de plus en plus vite. Ne te retourne pas.', ['police', 'derby', 'butin', 'colis']],
  pieges: ['Il pleut des ennuis', 'Rochers, fûts et flaques d\'huile tombent devant toi.', []],
  turbo: ['Nitro sans fin', 'La réserve ne se vide jamais, pour personne.', []],
  fragile: ['Tôle fine', 'Tout le monde commence avec un tiers de sa carrosserie.', ['police']],
  inverse: ['Volant inversé', 'Gauche, c\'est droite. Et droite, c\'est gauche.', []],
  nuit: ['Nuit', 'Il fait noir, et les phares ne montrent pas tout.', []],
  merite: ['Nitro au mérite', 'Rien ne se recharge tout seul : glisse, aspiration, virage propre et frôlement remplissent la bouteille.', []],
  bonus: ['Bonus au sol', 'Réparations, nitro et munitions à ramasser.', []],
  ...EXTRA,
};
export const ruleOk = (goal, k) => !RULES[k][2].includes(goal);
export const defMix = () => ({ v: 1, place: 'port', rev: false, car: 'mistral', opp: 'cat', n: 7, goal: 'course', laps: 3, dur: 120, tic: 0, lvl: 1, arms: true, arme: 'mine', police: 0, trafic: 0, meteo: 'sec', bombe: false, vmin: false, chasseur: false, pieges: false, turbo: false, fragile: false, inverse: false, nuit: false, merite: false, bonus: true, boost: true, colis: 'normal', heure: 'lieu', piste: 0, sens: 'deux', ...Object.fromEntries(EXTRA_K.map((k) => [k, false])) });

const oneOf = (v, L, d) => (L.includes(v) ? v : d), int = (v, a, b, d) => (Number.isFinite(v) ? clamp(Math.round(v), a, b) : d);
export function cleanMix(m) {
  const d = defMix(), o = { ...d }; if (!m || typeof m !== 'object') return d; o.goal = oneOf(m.goal, Object.keys(GOALS), d.goal); const G = GOALS[o.goal]; const p = placeById(m.place); o.place = p && G.cats.includes(p.cat) ? m.place : (placesOf(G.cats[0])[0] || PLACES[0]).id; o.car = racerById(m.car) ? m.car : d.car;
  o.rev = !!m.rev && !['quartier', 'arene'].includes(placeById(o.place).cat); o.opp = oneOf(m.opp, Object.keys(OPP), d.opp); o.n = int(m.n, 0, 11, d.n); o.laps = int(m.laps, 1, 30, d.laps); o.dur = int(m.dur, 30, 900, d.dur); o.tic = int(m.tic, 0, 120, 0); o.lvl = int(m.lvl, 0, 3, 1); o.arms = !!m.arms; o.arme = oneOf(m.arme, [...ARM_IDS, 'hasard', 'pouvoir', 'aucune'], 'mine'); o.police = int(m.police, 0, 5, 0); o.trafic = int(m.trafic, 0, 2, 0); o.meteo = oneOf(m.meteo, Object.keys(METEO), 'sec'); o.heure = oneOf(m.heure, Object.keys(HEURES), 'lieu'); o.piste = int(m.piste, 0, o.goal === 'derby' || ['quartier', 'arene'].includes(placeById(o.place).cat) ? 1 : 2, 0);
  o.sens = o.goal === 'soi' ? oneOf(m.sens, Object.keys(SENS), 'deux') : 'deux'; if (o.goal === 'soi') { o.laps = int(m.laps, 0, 30, 10); o.n = 0; o.arms = false; o.arme = 'aucune'; } o.colis = o.goal === 'colis' ? oneOf(m.colis, Object.keys(COLIS), 'normal') : 'normal'; for (const k in RULES) o[k] = !!m[k] && ruleOk(o.goal, k); o.boost = m.boost !== false; if (!o.boost) o.turbo = o.merite = false; if (o.turbo) o.merite = false; if (o.heure !== 'lieu') o.nuit = false; if (o.goal === 'colis') { o.laps = clamp(o.laps, 1, 9); if (o.colis === 'illegal') o.police = Math.max(1, o.police); } if (o.goal === 'duel') o.n = 1; if (o.goal === 'derby') { o.n = Math.max(1, o.n); o.police = 0; o.trafic = 0; } if (o.goal === 'elim') o.n = Math.max(2, o.n); if (G.cop) { o.police = Math.max(1, o.police); } if (G.cop || o.goal === 'police' || o.goal === 'temps' || o.goal === 'colis') o.n = 0; if (o.goal === 'police') { o.police = 0; o.arms = false; o.arme = 'aucune'; } if (!o.n) for (const k of A_DEUX) o[k] = false; if (o.noir) { o.nuit = false; o.heure = 'lieu'; } if (placeById(o.place).cat === 'arene') { o.trafic = 0; o.police = 0; o.vmin = false; } return o;
}
export const goodMix = (m) => !!m && typeof m === 'object' && !!placeById(m.place) && !!racerById(m.car) && !!GOALS[m.goal];

// une phrase par ingrédient, pour présenter la partie avant de la lancer
export function tell(m) {
  const G = GOALS[m.goal], L = [], min = (s) => (s % 60 ? `${s} s` : `${s / 60} min`); if (m.goal === 'course') L.push(`${m.laps} tour${m.laps > 1 ? 's' : ''}`); if (m.goal === 'colis') { L.push(`${m.laps} adresse${m.laps > 1 ? 's' : ''}`); if (m.colis !== 'normal') L.push(`Colis ${COLIS[m.colis][0].toLowerCase()}`); } if (m.goal === 'elim') L.push(m.tic ? `Un éliminé toutes les ${m.tic} s` : 'Un éliminé par tour'); if (G.dur) L.push(min(m.dur)); if (m.goal === 'soi') L.push(m.laps ? `${m.laps} tours` : 'Sans fin', m.sens === 'deux' ? 'Doubles dans les deux sens' : m.sens === 'face' ? 'Doubles à contresens' : 'Doubles dans ton sens');
  if (G.riv && m.n) L.push(`${m.n} adversaire${m.n > 1 ? 's' : ''}, ${OPP[m.opp].toLowerCase()}`); if (m.police) L.push(`Police, niveau ${m.police}${m.police > 3 ? ', sans pitié' : ''}`); if (m.trafic) L.push(m.trafic > 1 ? 'Heure de pointe' : 'Trafic'); if (m.boost === false) L.push('Sans nitro'); if (m.arms) L.push('Mitrailleuses'); if (m.arme !== 'aucune' && m.arme !== 'mine') L.push(m.arme === 'pouvoir' ? 'Un pouvoir par véhicule' : m.arme === 'hasard' ? 'Armes au hasard' : ARMS[m.arme].name); else if (m.arme === 'mine') L.push('Mines');
  if (m.meteo !== 'sec') L.push(ciel(m.meteo, placeById(m.place))[0] || METEO[m.meteo]); if (m.heure && m.heure !== 'lieu') L.push(HEURES[m.heure]); if (m.piste) L.push(m.piste > 1 ? 'Piste vivante' : 'Piste qui s\'use'); for (const k in RULES) if (m[k] && k !== 'bonus') L.push(RULES[k][0]); return L;
}

// --- hasard --------------------------------------------------------------------
const TITRES = { colis: ['La Tournée', 'Colis urgent', 'Porte à porte'], duel: ['Face à face', 'Le Duel', 'À perte de vue'], course: ['La Ruée', 'Le Grand écart', 'Tout droit', 'La Bousculade'], elim: ['Chaises musicales', 'Le Tamis', 'Dernier sorti'], jetons: ['La Quête', 'Petite monnaie', 'Les Poches pleines'], temps: ['Le Sablier', 'Pas le temps', 'Bientôt trop tard'], survie: ['Encore un peu', 'La Longue route', 'Tant que ça roule'], soi: ['Moi contre moi', 'Le Dixième homme', 'Déjà vu'], tenir: ['La Cavale', 'Avis de recherche', 'Sirènes'], semer: ['Disparition', 'Personne en vue'], butin: ['Le Casse', 'Trois sacs', 'La Grande livraison'], police: ['Main forte', 'Contrôle des papiers'], derby: ['La Mêlée', 'Fin de série', 'Tôle contre tôle'] };
const SUITES = { bombe: 'à la mèche', vmin: 'sans lever le pied', chasseur: 'devant soi-même', pieges: 'sous les cailloux', turbo: 'au rupteur', fragile: 'en carton', merite: 'au mérite', inverse: 'à l\'envers', nuit: 'de minuit', aimant: 'aux aimants', laisse: 'à la corde', freins: 'sans freins', noir: 'dans le noir', savon: 'sur le savon', tailles: 'en accordéon', rebond: 'à ressorts', echange: 'à chaises', crescendo: 'en fanfare', murs: 'sous tension' }, TEMPS = { verglas: 'sur la glace', pluie: 'sous la pluie', averses: 'entre deux averses', tempete: 'dans la tempête', brume: 'dans la brume' }, INSTANT = { soir: 'du crépuscule', aube: 'du petit matin', cycle: 'd\'un jour entier' };
export function nameMix(m) { const R = rng(hashStr([m.place, m.car, m.goal, m.n, m.laps].join('/')) >>> 1), base = R.pick(TITRES[m.goal]), s = Object.keys(SUITES).find((k) => m[k]), x = SUITES[s] || TEMPS[m.meteo] || INSTANT[m.heure] || (m.piste > 1 ? 'en terrain miné' : ''); return x ? `${base} ${x}` : base; }
export function randomMix(seed, { places = null, cars = null, neufs = true, vif = true, soi = true, ponts = true, merite = true, minis = true, dix = true, recents = true } = {}) {
  const lieux = (c) => placesOf(c).filter((p) => ponts || !p.neuf), POOL = recents ? POOLS : AVANT;
  const R = rng(seed), m = defMix(), W = [['course', 5], ['elim', 4], ['temps', 3], ['survie', 3], ['jetons', 3], ['tenir', 4], ['semer', 2], ['butin', 3], ['police', 3], ['derby', 3], ...(neufs ? [['colis', 3], ['duel', 3]] : []), ...(soi ? [['soi', 3]] : [])]; let t = R() * W.reduce((s, w) => s + w[1], 0); for (const [k, w] of W) { t -= w; if (t <= 0) { m.goal = k; break; } }
  const G = GOALS[m.goal], cats = G.cats.filter((c) => placesOf(c).length && c !== 'perso' && c !== 'dur' && c !== 'rue' && (minis || c !== 'mini') && (recents || (c !== 'glace' && c !== 'perdu'))), w = m.goal === 'tenir' || m.goal === 'semer' || m.goal === 'butin' || m.goal === 'police' || m.goal === 'colis' ? ['quartier', 'quartier', 'ferraille', 'f1'] : ['ferraille', 'ferraille', 'ferraille', ...cats]; m.place = R.pick(lieux(R.pick(w.filter((c) => cats.includes(c))))).id; if (places) m.place = R.pick(places); const big = !!placeById(m.place).big;
  m.car = R.pick(cars || (R() < 0.45 ? FERRAILLE : POOL)).id; if (big && racerById(m.car).vmax < 24 && m.goal !== 'tenir') m.car = R.pick(POOL.filter((c) => c.vmax > 28)).id; m.rev = R() < 0.2; m.opp = R.pick(['meme', 'cat', 'cat', 'tout', 'tout']); m.n = m.goal === 'elim' ? R.int(4, 9) : m.goal === 'derby' ? R.int(5, 11) : R.int(3, 9); m.laps = big ? R.int(1, 2) : R.int(2, 5); const len = placeById(m.place).len || 0; if (big && len > 7000) m.laps = 1; m.dur = R.pick([60, 90, 120, 180]); m.tic = m.goal === 'elim' && (big || R() < 0.4) ? R.pick([15, 20, 30]) : 0; m.lvl = R.pick([1, 1, 2]);
  m.arms = R() < 0.6; m.arme = R() < 0.25 ? 'aucune' : R() < 0.3 ? 'pouvoir' : R() < 0.35 ? 'hasard' : R.pick(ARM_IDS); if (G.cop) m.police = R.int(1, 3); else if (R() < 0.14 && m.goal !== 'derby') m.police = R.int(1, 2); if (R() < 0.3) m.trafic = R.int(1, 2); m.meteo = R.pick(['sec', 'sec', 'sec', 'sec', 'pluie', 'verglas']); if (m.goal === 'colis') { m.laps = R.int(2, 4); m.colis = R.pick(['normal', 'fragile', 'fragile', 'illegal']); }
  const K = R.shuffle(Object.keys(RULES).filter((k) => k !== 'bonus' && (merite || k !== 'merite') && (dix || !RULES[k][3]) && ruleOk(m.goal, k))), n = R.pick([1, 1, 2, 2, 3]); for (let i = 0; i < n; i++) m[K[i]] = true; if (m.chasseur && m.vmin) m.vmin = false; if (m.inverse && R() < 0.5) m.inverse = false; if (m.goal === 'survie' && !m.bombe && !m.vmin && !m.chasseur && !m.police && !m.arms) m[R.pick(['vmin', 'chasseur'])] = true;
  if (vif) { if (R() < 0.4) { m.heure = R.pick(['soir', 'soir', 'aube', 'cycle']); m.nuit = false; } if (m.meteo === 'sec' && R() < 0.4) m.meteo = R.pick(['averses', 'tempete', 'tempete', 'brume']); m.piste = R.pick([0, 0, 1, 2, 2]); } if (m.goal === 'soi') { const Z = rng((seed ^ 0x5a17) >>> 0); m.sens = Z.pick(['deux', 'deux', 'face', 'meme']); m.laps = big ? Z.int(3, 5) : Z.int(5, 10); m.police = m.trafic = 0; m.chasseur = false; } return cleanMix(m);
}
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// les buts de la 3.2 n'entrent dans le défi du jour qu'à partir du 28 décembre, les pistes vivantes de la 3.3
// à partir du 30, les doubles de la 3.4 à partir du 3 janvier, les circuits à ponts de la 3.5 à partir du 5, la nitro au mérite de la 4.2 à partir du 8, les dix règles de la 5.1 à partir du 14 : celui d'hier reste celui d'hier
export const dailyMix = (key = dayKey()) => randomMix(hashStr('defi/' + key) >>> 1, { neufs: key >= '2026-12-28', vif: key >= '2026-12-30', soi: key >= '2027-01-03', ponts: key >= '2027-01-05', merite: key >= '2027-01-08', minis: key >= '2027-01-11', dix: key >= '2027-01-14', recents: key >= ENGINS_NEUFS });

// --- engagés et options de course ------------------------------------------------
export const NPC = { police: { id: 'npc-pat', body: 'police', name: 'Patrouille', len: 4.8, wid: 2.05, npc: true }, lourd: { id: 'npc-bli', body: 'blinde', name: 'Blindé', len: 5.6, wid: 2.5, npc: true } };
const CIVIL = ['clea', 'sept', 'route8', 'deuche', 'fourgon', 'tracteur', 'bus', 'remorque', 'glaces'], TEINTES = ['#c9ccd1', '#2f3a48', '#7a1f1c', '#e8e2d2', '#355d7a', '#4b5a3a', '#b98a2e', '#8f9296'];
const LV = [0.86, 0.94, 1, 1.06];
export function copStats(me, lvl, heavy) { const k = LV[lvl]; return { ...me, vmax: Math.max(me.vmax * (heavy ? 0.95 : 1.05), 26) * (0.94 + 0.06 * k), acc: Math.max(me.acc * 1.1, 9) * k, grip: me.grip * (0.98 + 0.05 * k), brk: (me.brk || 46) * 1.02, mass: heavy ? 3 : clamp(me.mass * 1.05, 1.1, 1.9), hp: heavy ? 320 : 150, gun: 1, gunDmg: 1.1, gunRate: 7, off: Math.max(0.2, me.off || 0) }; }
// une voiture de tous les jours : elle roule sans se presser
export function civil(i, R, big) { const c = racerById(CIVIL[i % CIVIL.length]), s = fightStats(c, {}, big); return { name: c.name, color: c.body === 'bus' ? '#e8a51c' : c.body === 'glaces' ? '#f6d5dd' : R.pick(TEINTES), color2: '#e8e6e0', car: c, up: {}, stats: { ...s, vmax: Math.max(s.vmax, 20), acc: Math.max(s.acc, 12), grip: Math.max(s.grip, 26), hp: s.hp * 0.8 } }; }
export function rivalsFor(m, big, R, me, anciens = false) { const ok = (c) => !anciens || !c.recent;
  const car = racerById(m.car), pool = m.opp === 'meme' ? [car] : m.opp === 'cat' ? rivauxDe(car).filter(ok) : TOUS.filter((c) => (c.cls !== car.cls || c === car) && ok(c)), L = field(DRIVERS, m.n, R), k = LV[m.lvl];
  return L.map((d) => { const c = R.pick(pool), up = { engine: R.int(1, 3), tires: R.int(1, 3), armor: R.int(1, 3), gun: m.arms ? R.int(0, 1 + m.lvl > 3 ? 3 : 1 + m.lvl) : 0 }, s = fightStats(c, up, big), f = m.opp === 'meme' ? 0.2 : m.opp === 'cat' && !car.k ? 0.6 : 0.85; for (const q of ['vmax', 'acc', 'grip', 'brk']) s[q] = ((s[q] || 46) * (1 - f) + (me[q] || 46) * f) * (q === 'vmax' ? 0.6 + 0.4 * k : k) * R.range(0.965, 1.015); s.hp = s.hp * 0.5 + me.hp * 0.5; return { did: d.id, name: d.name, color: d.color, color2: d.helmet[1], pattern: d.helmet[3], num: 11 + R.int(0, 80), car: c, up, stats: s, skill: d.skill, aggr: d.aggr ?? 0.5, arme: m.arme === 'aucune' ? null : m.arme === 'pouvoir' ? powerOf(c) : m.arme === 'hasard' ? R.pick(ARM_IDS) : m.arme, mines: m.arme === 'aucune' ? 0 : m.arme === 'pouvoir' ? 1 : R.int(1, 3) }; });
}
export const FULL = { engine: 2, tires: 2, armor: 2, gun: 2 };
export function buildMix(m, big, meId, seed, anciens = false) {
  const R = rng(seed), G = GOALS[m.goal], car = racerById(m.car), cop = m.goal === 'police', up = { ...FULL, gun: m.arms && !cop ? 2 : 0 }, st = fightStats(car, up, big), pl = placeById(m.place), city = pl.cat === 'quartier', life = m.fragile ? 0.4 : m.goal === 'derby' ? 0.8 : 1.35, ar = m.arme === 'aucune' ? null : m.arme === 'pouvoir' ? powerOf(car) : m.arme === 'hasard' ? R.pick(ARM_IDS) : m.arme;
  let me = { isPlayer: true, did: 'me', ...meId, car, up, stats: st, skill: 0.92, aggr: 0.5, arme: ar, mines: !ar ? 0 : m.arme === 'pouvoir' ? 1 : ARMS[ar].n, life }, E = [];
  if (cop) { me = { ...me, stats: { ...st, vmax: Math.max(st.vmax * 1.03, 24) }, siren: true, name: me.name }; }
  const L = m.n ? rivalsFor(m, big, R, st, anciens).map((e) => ({ ...e, life })) : []; if (m.goal === 'derby') E = R.shuffle([...L, me]); else { E = L.sort((a, b) => b.skill - a.skill); E.splice(Math.round(E.length * 0.6), 0, me); } E = E.map((e, i) => ({ ...e, slot: i }));
  const npc = (kind, o) => E.push({ npc: kind, did: kind + E.length, num: 0, color2: '#f3efe6', pattern: 'uni', skill: 0.95, aggr: 0.8, mines: 0, arme: null, slot: 0, ...o });
  if (m.police) { const n = big ? 6 : 7; for (let i = 0; i < n; i++) { const heavy = i >= n - 2; npc('police', { name: heavy ? 'Blindé' : `Patrouille ${i + 1}`, color: heavy ? '#23262c' : '#f1f2f4', color2: '#17202e', team: 'police', heavy, car: heavy ? NPC.lourd : NPC.police, up: {}, stats: copStats(st, m.lvl, heavy) }); } }
  if (cop) { const pool = ALL.filter((c) => c.vmax > 30 && c.cls !== 'f1' && c.cls !== 'camion' && c.body !== 'police' && !c.gendarme && c.body !== 'moto' && (!anciens || !c.recent)); for (let i = 0; i < 3; i++) { const c = R.pick(pool), k = [0.9, 0.95, 0.985, 1.02][m.lvl] + i * 0.012, d = R.pick(DRIVERS); npc('fuyard', { did: 'fuy' + i, name: d.name, color: d.color, color2: d.helmet[1], pattern: d.helmet[3], car: c, up: {}, stats: { ...st, vmax: st.vmax * k, acc: st.acc * k * 1.05, grip: st.grip * k, mass: clamp(c.mass, 0.8, 1.6), hp: 400 }, skill: 0.95 }); } }
  if (m.trafic) for (let i = 0, n = (city ? 7 : 5) * m.trafic; i < n; i++) npc('trafic', civil(i, R, big));
  const laps = m.goal === 'elim' ? 99 : m.goal === 'course' ? m.laps : 999, jeu = ['tenir', 'semer', 'butin', 'police', 'temps', 'survie', 'jetons', 'colis', 'duel', 'soi'].includes(m.goal);
  const rules = { goal: m.goal === 'derby' ? 'course' : m.goal, dur: m.dur, tic: m.tic, bags: 3, lvl: m.lvl, need: m.n ? 18 : 25, contre: placeById(m.place).cat === 'f1' ? 'non' : '', bombe: m.bombe, vmin: m.vmin, chasseur: m.chasseur, pieges: m.pieges, turbo: m.turbo, meche: 18, colis: m.colis, stops: m.laps, sens: m.sens };
  for (const k of EXTRA_K) if (m[k]) rules[k] = true;
  if (m.police) rules.police = { lvl: m.police, max: m.goal === 'tenir' || m.goal === 'butin' ? 5 : Math.min(m.goal === 'semer' ? 4 : 5, m.police + 1), monte: m.goal === 'tenir' ? 38 - m.lvl * 5 : m.goal === 'survie' ? 40 : 60, nb: city ? 5 + (m.lvl > 1) : 4 + (m.lvl > 1), armed: m.arms && m.lvl > 1, keep: m.goal !== 'semer' };
  return { E, opts: { mode: m.goal === 'derby' ? 'derby' : jeu ? 'jeu' : 'combat', laps, seed, unarmed: !m.arms || cop, special: !!ar && !cop, power: m.arme === 'pouvoir', bonus: m.bonus || undefined, wet: m.meteo === 'pluie' ? 0.75 : 0, glace: m.meteo === 'verglas', merite: m.merite || undefined, sansBoost: m.boost === false || undefined, rules, cashUnit: 60, aide: m.goal === 'duel' || m.goal === 'soi' || undefined, rubber: m.goal === 'duel' ? [0.7, 0.9, 0.8, 0.6][m.lvl] : undefined, heatAt: 110, heat: [0.4, 0.6, 0.85, 1][m.lvl], vie: vivant({ heure: m.heure, ciel: m.meteo, piste: m.piste }, seed, m.vmin ? { train: false } : {}) }, nuit: m.noir ? 'noir' : m.nuit, inverse: m.inverse };
}
// Prime : le but atteint, la difficulté, ce qu'on a tenu. Toujours un petit quelque chose.
export function mixPrize(m, r) {
  const d = r.rules?.done || {}, p = r.player, win = !!d.win, t = Math.min(900, r.time); let k = 0.55 + m.lvl * 0.25 + Object.keys(RULES).reduce((s, q) => s + (m[q] && q !== 'bonus' && q !== 'turbo' ? 0.12 : 0), 0) + (m.meteo === 'sec' ? 0 : 0.1) + (m.piste > 1 ? 0.12 : 0); let v;
  if (m.goal === 'tenir') { const b = r.rules.bank; v = b ? 1500 * (m.dur / 60) * 2 ** (b - 1) * (win ? 1 : 0.15) : t * 5; } else if (m.goal === 'butin') v = (r.rules.loot || 0) * (win ? 1.6 : 0.6); else if (m.goal === 'semer') v = win ? 2200 : 200; else if (m.goal === 'colis') v = r.rules.loot + (win ? 500 + 25 * Math.min(40, r.rules.clock) : 0); else if (m.goal === 'duel') v = win ? 2600 : 400; else if (m.goal === 'soi') { const n = r.rules.soi.n, q = Math.min(3, r.track.len / 900); v = (n * 110 + n * n * 22) * q * (win ? 1.35 : 1) * ({ meme: 0.85, deux: 1, face: 1.15 })[m.sens]; } else if (m.goal === 'police') v = (win ? 1800 : 0) + r.rules.runner.k * 900; else if (m.goal === 'temps') v = t * 15; else if (m.goal === 'survie') v = t * 16; else v = [3600, 2400, 1700, 1200, 900][p.pos - 1] ?? 500; if (GOALS[m.goal].riv && m.n) k *= 0.5 + m.n / 14; return Math.round((v * k) / 50) * 50;
}
// ce qu'on retient comme meilleur résultat : plus grand, c'est mieux
export function mixScore(m, r) { const d = r.rules?.done || {}, p = r.player; if (m.goal === 'survie') return { v: r.time, t: 'temps' }; if (m.goal === 'soi') { const s = r.rules.soi, n = s.n; return { v: n + (d.win ? clamp(1 - (d.t ?? r.time) / (s.max * n + 5), 0, 0.99) : 0), t: 'tours', ...(d.win ? { e: d.t ?? r.time } : {}) }; } if (m.goal === 'tenir') return { v: Math.min(r.time, d.t ?? r.time), t: 'temps' }; if (m.goal === 'temps') return { v: r.rules.passed, t: 'passages' }; if (m.goal === 'butin') return { v: r.rules.loot || 0, t: 'argent' }; if (m.goal === 'police') return { v: r.rules.runner.k, t: 'arrestations' }; if (m.goal === 'colis') return { v: r.rules.loot || 0, t: 'argent' }; if (m.goal === 'semer' || m.goal === 'duel') return { v: d.win ? -d.t : -9999, t: 'temps' }; return { v: -p.pos, t: 'place' }; }
export { EXOS, exoById };
