// Jeux de voitures sans course : football, quilles, parcours d'adresse.
import { lieuSel, UNITE } from './data/sel.js';
import { prepaDe } from './record.js';
import { rng } from './util.js';
import { ALL, FERRAILLE, racerById, fightStats, rivauxDe } from './data/race.js';
import { DRIVERS } from './data/drivers.js';
import { placeById } from './data/places.js';
import { EXOS, exoById, fitExo } from './data/adresse.js';
import { buildLecon, leconById } from './ecole.js';
import { missionById } from './data/missions.js';
import { adversaires } from './pilotage.js';
import { buildSport, estSport } from './matchs.js';
import { SPORTS } from './data/sports.js';
import { ARCADE } from './data/arcade.js';
import { buildArcade, estArcade } from './salle.js';
import { buildCol } from './grandscols.js';

export const JEUX = {
  foot: { name: 'Football', track: 'stade', desc: 'Un ballon de trois mètres cinquante, deux buts, pas d\'arbitre.' },
  quilles: { name: 'Bowling', track: 'bowling', desc: 'La boule devant ton capot, dix quilles au bout, une ligne à ne pas franchir.' },
  adresse: { name: 'Parcours d\'adresse', track: 'tarmac', desc: 'Des portes, des cônes, un chrono.' },
  derive: { name: 'Concours de dérapage', track: 'port', desc: 'Des points tant que ça glisse, zéro si ça cogne.' },
  accel: { name: 'Course d\'accélération', track: 'piste', desc: 'Une ligne droite, un feu, des vitesses à passer à la main.' },
  ...Object.fromEntries(Object.entries(SPORTS).map(([k, s]) => [k, { name: s.nom, track: s.track, desc: s.intro }])),
  ...Object.fromEntries(Object.entries(ARCADE).map(([k, s]) => [k, { name: s.nom, track: s.place, desc: s.intro }])),
  cols: { name: 'Grands cols', track: 'k-alpe', desc: 'Les vraies routes de montagne, en montée ou en descente.' },
  record: { name: 'Record de vitesse', track: 'sel', desc: 'Un lac salé, dix kilomètres tout droit, une voiture à préparer.' },
  cote: { name: 'Course de côte', track: 'c-vignes', desc: 'Du bas en haut de la montagne, une seule fois.' },
};
const UP = { engine: 2, tires: 2, armor: 2, gun: 0 }, FORCE = [0.86, 0.95, 1.02], BLEU = '#2f7de0', ROUGE = '#dd3d28';
export const MATCH = ['Débonnaire', 'Sérieux', 'Teigneux'];
// une épreuve de conduite vient d'un permis ou d'une mission
export const epreuve = (j) => (j.mission ? missionById(j.mission).lecon : leconById(j.lecon));
export function buildGame(j, me = { name: 'Moi', color: '#ffc21a', color2: '#17181b', pattern: 'bandes', num: 7 }, seed = 1) {
  if (j.jeu === 'lecon') return buildLecon(epreuve(j), me, seed, { car: j.car });
  if (estArcade(j.jeu)) return buildArcade(j, me, seed); if (j.jeu === 'cols') return buildCol(j, me, seed); if (estSport(j.jeu)) return buildSport(j, me, seed); const glace = j.jeu === 'hockey';
  const R = rng(seed), car = racerById(j.car) || racerById('mistral'), base = { isPlayer: true, did: 'me', ...me, car, up: { ...UP }, stats: fightStats(car, UP), skill: 0.92, aggr: 0.5, mines: 0, slot: 0 }, opts = { mode: 'jeu', soft: true, unarmed: true, seed, laps: 1 };
  if (j.jeu === 'adresse') { const e = exoById(j.exo) || EXOS[0], f = fitExo(e, car); return { track: 'tarmac', E: [{ ...base, at: { x: f.start[0], y: f.start[1], a: f.start[2] } }], opts: { ...opts, rules: { goal: 'adresse', adresse: { exo: e } } } }; }
  if (j.jeu === 'quilles') return { track: 'bowling', E: [{ ...base, at: { x: -66, y: 0, a: 0 } }], opts: { ...opts, countdown: 1.2, rules: { goal: 'quilles', quilles: { names: j.names, carreaux: j.carreaux || 5 } } } };
  if (j.jeu === 'derive' || j.jeu === 'cote') { const p = placeById(j.place), big = !!p.big; return { track: j.place, E: [{ ...base, stats: fightStats(car, UP, big) }], opts: { ...opts, aide: true, countdown: 3, sansBoost: j.jeu === 'cote' && j.boost === false, rules: j.jeu === 'derive' ? { goal: 'derive', derive: { tours: j.tours || 2, names: j.names } } : { goal: 'cote', cote: { names: j.names, essai: !!j.essai, table: j.table || [] } } } }; }
  if (j.jeu === 'accel') { const L = j.but === 'essai' ? [] : adversaires(car, 3, j.lvl ?? 1, seed); return { track: 'piste', E: [{ ...base, at: { x: -205, y: 4.1, a: 0 } }, ...L.map((e, i) => ({ ...e, at: { x: -205, y: -4.1 - i * 0.01, a: 0 } }))], opts: { ...opts, countdown: 0, rules: { goal: 'accel', accel: { dist: j.dist || 300, but: j.but || 'coupe', auto: !!j.auto } } } }; }
  if (j.jeu === 'record') { const p = prepaDe(car, j.prepa), x = -(p.elan * 1000 + 500) * UNITE; return { track: lieuSel(p.heure), E: [{ ...base, stats: fightStats(car, UP, true), at: { x, y: 0, a: 0 } }], opts: { ...opts, countdown: 0, rules: { goal: 'record', record: { prepa: p } } } }; }
  const n = Math.min(3, Math.max(1, j.n || 1)), D = R.shuffle(DRIVERS), k = FORCE[j.lvl ?? 1], pool = j.mixte ? ALL.filter((c) => c.len < 8 && c.vmax > 20) : car.cls === 'ferraille' ? FERRAILLE : rivauxDe(car), E = [], ref = base.stats;
  for (const t of [0, 1]) for (let i = 0; i < n; i++) {
    const sd = t ? 1 : -1, at = { x: sd * (24 + (i % 2) * 12), y: (i - (n - 1) / 2) * 14, a: t ? Math.PI : 0 }, x = { team: t ? 'rouge' : 'bleu', color: t ? ROUGE : BLEU, color2: '#f3efe6', at, slot: E.length };
    if (!t && !i) { E.push({ ...base, ...x }); continue; } const d = D.pop(), c = R.pick(pool), s = fightStats(c, UP); for (const q of ['vmax', 'acc', 'grip']) s[q] = (s[q] * 0.35 + ref[q] * 0.65) * (t ? k : 0.97); s.mass = s.mass * 0.4 + ref.mass * 0.6;
    E.push({ did: d.id, name: d.name, pattern: d.helmet[3], num: 11 + R.int(0, 80), car: c, up: { ...UP }, stats: s, skill: t ? 0.8 + 0.08 * (j.lvl ?? 1) : 0.88, aggr: 0.5, mines: 0, ...x });
  }
  return { track: glace ? 'glace' : 'stade', E, opts: { ...opts, rules: { goal: 'foot', foot: { duree: j.duree || 180, buts: j.buts || 5 } } } };
}
