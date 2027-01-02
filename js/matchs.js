// Sports : qui joue, avec quelle voiture, et ce que la partie rapporte. Rien ici ne touche à l'écran.
import { rng, clamp } from './util.js';
import { FERRAILLE, racerById, fightStats, rivauxDe } from './data/race.js';
import { DRIVERS } from './data/drivers.js';
import { TEINTES16 } from './data/joueurs.js';
import { CASSE } from './data/briques.js';
import { SPORTS, QUAI, BOULES, STAND, medGolf } from './data/sports.js';

const UP = { engine: 2, tires: 2, armor: 2, gun: 0 }, arr = (v) => Math.round(v / 50) * 50;
export const TEINTES = ['#ffc21a', '#dd3d28', '#2f7de0', '#2fa86a', ...TEINTES16.slice(4)];
export const estSport = (id) => !!SPORTS[id] && id !== 'hockey';
// réglages complets et sûrs, quoi qu'on ait enregistré
export function cleanSport(j) {
  const S = SPORTS[j?.jeu]; if (!S) return null; const o = { jeu: j.jeu, car: racerById(j.car) ? j.car : 'mistral', lvl: clamp(Math.round(j.lvl ?? 1), 0, 2), names: (Array.isArray(j.names) && j.names.length ? j.names : ['Moi']).slice(0, S.joueurs?.at(-1) || 2).map((n, i) => String(n || `Joueur ${i + 1}`).slice(0, 14)) };
  for (const [k, [, L]] of Object.entries(S.opts || {})) o[k] = L.some(([v]) => v === j[k]) ? j[k] : S.def[k]; return o;
}
// le robot joue avec une voiture du même genre que la tienne
function rival(car, R, x = {}) { const P = car.cls === 'ferraille' ? FERRAILLE : rivauxDe(car).filter((c) => c.len < 9), c = R.pick(P.length ? P : [car]), d = R.pick(DRIVERS), s = fightStats(c, UP), ref = fightStats(car, UP); for (const q of ['vmax', 'acc', 'grip', 'mass']) s[q] = s[q] * 0.25 + ref[q] * 0.75; if (ref.brk) s.brk = ref.brk; return { did: d.id, name: d.name, color: '#dd3d28', color2: '#f3efe6', pattern: d.helmet[3], num: 11 + R.int(0, 80), car: c, up: { ...UP }, stats: s, skill: 0.9, aggr: 0.5, mines: 0, ...x }; }
export function buildSport(j0, me, seed = 1) {
  const j = cleanSport(j0), S = SPORTS[j.jeu], R = rng(seed), car = racerById(j.car), base = { isPlayer: true, did: 'me', ...me, car, up: { ...UP }, stats: fightStats(car, UP), skill: 0.92, aggr: 0.5, mines: 0, slot: 0 }, solo = j.names.length < 2, at = (x, y = 0, a = 0) => ({ at: { x, y, a } });
  let E; const p = { sport: j.jeu, names: j.names, lvl: j.lvl };
  if (j.jeu === 'tirs') { E = [{ ...base, ...at(8) }, rival(car, R, at(53, 0, -Math.PI / 2))]; p.tirs = j.tirs; }
  else if (BOULES[j.jeu]) { const N = solo ? 2 : j.names.length, k = [0, 0, 3, 2, 2, 2, 2][N] || 1, adv = rival(car, R); E = []; for (let c = 0; c < N; c++) for (let i = 0; i < k; i++) { const bot = solo && c; E.push(bot ? { ...adv, color: TEINTES[c], camp: c, ...at(BOULES[j.jeu].depart), slot: E.length } : { ...base, name: j.names[c] || base.name, camp: c, color: TEINTES[c], color2: '#f3efe6', robe: undefined, num: c ? c + 1 : base.num, ...at(BOULES[j.jeu].depart), slot: E.length }); } p.manches = j.manches; }
  else if (j.jeu === 'froussard') { E = [{ ...base, ...at(QUAI.departs[0], QUAI.files[1]) }]; if (solo) for (const y of [0, 2, 3]) { const d = rival(car, R, at(QUAI.departs[0], QUAI.files[y])); E.push({ ...d, color: DRIVERS.find((q) => q.id === d.did)?.color || '#dd3d28', slot: E.length }); } p.manches = j.manches; }
  else { E = [{ ...base, ...(j.jeu === 'briques' ? at(CASSE.voiture, 0, Math.PI / 2) : at(j.jeu === 'tir' ? STAND.depart : -20)) }]; if (j.jeu === 'billard') { p.contre = j.contre; if (j.contre === 'robot' && solo) p.adv = { name: R.pick(DRIVERS).name }; } for (const k of ['trous', 'billes', 'balles']) if (j[k]) p[k] = j[k]; }
  const noms = new Set(); for (const e of E) if (!e.isPlayer && e.camp === undefined) { while (noms.has(e.name)) { const d = R.pick(DRIVERS); e.name = d.name; e.did = d.id; e.color = d.color; } noms.add(e.name); }
  return { track: S.track, E, opts: { mode: 'jeu', soft: true, unarmed: true, seed, laps: 1, countdown: 0.6, rules: { goal: 'sport', sport: p } } };
}

// --- bilan : médaille, record, prime ---------------------------------------------------
export const PRIMES = [2500, 1500, 800];
// barème d'une partie jouée seul, ou rien si elle se joue contre quelqu'un
export function bareme(j) { const S = SPORTS[j.jeu]; if (j.jeu === 'golf') return medGolf(j.trous); if (j.jeu === 'billard') return j.contre === 'seul' ? S.med : null; if (j.jeu === 'flipper' || j.jeu === 'briques') return (j.billes || j.balles) === 3 ? S.med : S.med.map((v) => v * 1.7); return S.med || null; }
export const cleRecord = (j) => `s/${j.jeu}/${j.trous || j.billes || j.balles || (j.jeu === 'billard' ? 'seul' : 1)}`;
export function bilanSport(pro, j, g, fini) {
  const S = SPORTS[j.jeu], T = g.table(), solo = j.names.length < 2, out = { table: T, fini, solo, m: -1 }, st = ((pro.sports ||= {})[j.jeu] ||= { n: 0, v: 0 }); if (!fini) return out; st.n++; const moi = T.find((e) => e.moi), M = solo ? bareme(j) : null; out.moi = moi;
  if (M) { const k = cleRecord(j), v = moi.total, bon = (a, b) => (S.moins ? a < b : a > b), old = pro.best[k]?.v; out.old = old; out.med = M; out.m = M.findIndex((q) => (S.moins ? v <= q : v >= q)); if (old === undefined || bon(v, old)) { const was = old === undefined ? -1 : M.findIndex((q) => (S.moins ? old <= q : old >= q)); out.rec = old !== undefined; pro.best[k] = { v, t: 'points', d: Date.now(), ok: true }; if (out.m >= 0 && (was < 0 || out.m < was)) out.prize = PRIMES[out.m] - (was >= 0 ? PRIMES[was] : 0); } out.win = out.m === 0; }
  else if (solo) { const nul = T[0].total === T[1].total; out.nul = nul; out.win = !nul && T[0].moi; out.pos = T.indexOf(moi) + 1; out.prize = arr((out.win ? 1700 : nul ? 700 : out.pos === 2 && T.length > 2 ? 800 : 400) * (0.7 + 0.3 * j.lvl)); if (out.win) st.v++; }
  if (out.prize) pro.cash += out.prize; return out;
}
export function cleanSports(o) { const r = {}; if (o && typeof o === 'object') for (const k in SPORTS) { const h = o[k]; if (h && typeof h === 'object') r[k] = { n: clamp(Math.round(+h.n || 0), 0, 1e6), v: clamp(Math.round(+h.v || 0), 0, 1e6) }; } return r; }
