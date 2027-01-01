// Les grands cols, côté jeu : réglages, rivaux, feuilles de temps, médailles, primes, carnet des cols et grands tours. Rien ici ne touche à l'écran.
import { clamp, clamp01, rng, hashStr } from './util.js';
import { racerById, fightStats, raceStats, CAISSES } from './data/race.js';
import { COLS, GROUPES, ROUTES, GROUPES_V, sensDe, colById } from './data/cols.js';
import { lireCol, tempsCol, VRAI } from './col.js';
import { PARTIES, VIDES, METEOS, PNEUS, CARBUS, feuille, graineCol } from './grimpe.js';
import { makeProfile } from './ai.js';
import { TOURS, EVEREST } from './data/tours.js';
import { adversaires, PREPA } from './pilotage.js';

export const SENS = { monte: 'Montée', descend: 'Descente' }, NIVEAUX = ['Amateurs', 'Équipiers', 'Leaders'], ADV = { chrono: ['Contre la montre', 'Seul sur la route, neuf temps à battre'], peloton: ['Tous ensemble', 'Sept voitures au départ, et une seule route'] };
// en deux mots, pour le haut de l'écran
export const sensCourt = (j) => { const c = colById(j.place); return c?.route && !c.cote ? (j.sens === 'descend' ? 'À l\'envers' : 'Parcours') : SENS[j.sens]; };
const ADR = [[0.8, 0.88], [0.87, 0.95], [0.93, 1]], FORCE_S = [0.9, 0.97, 1.03], arr = (v) => Math.round(v / 50) * 50, num = (v, a, b, d = 0) => (Number.isFinite(+v) && v !== null && v !== '' ? clamp(+v, a, b) : d), un = (v, L, d) => (L.includes(v) ? v : d), cle0 = (id) => id.slice(2).replace('~neige', '');

// --- réglages ----------------------------------------------------------------------------
export const defCols = () => ({ vue: 'col', g: 'tdf', gv: 'ile', place: 'k-alpe', pc: 'k-alpe', pr: 'k-manmont', sens: 'monte', part: 'final', car: 'wrc', savon: false, caisse: 'cagette', lvl: 1, adv: 'chrono', chute: 'oui', meteo: 'beau', carbu: 1, pneus: 'route', boost: true, tour: 'tdf' });
const conseil = (m) => ({ pluie: 'pluie', neige: 'clous' })[m] || 'route';
export function cleanCols(s) {
  const d = defCols(), o = { ...d, ...(s && typeof s === 'object' ? s : {}) }, c = colById(String(o.place).replace('~neige', '')), car = racerById(o.car);
  const vue = un(o.vue, ['col', 'route', 'tour'], 'col'), pc = COLS.some((q) => q.id === o.pc) ? o.pc : d.pc, pr = ROUTES.some((q) => q.id === o.pr) ? o.pr : d.pr, bon = c && !!c.route === (vue === 'route'), ici = bon ? c.id : vue === 'route' ? pr : pc;
  return { vue, g: GROUPES[o.g] ? o.g : d.g, gv: GROUPES_V[o.gv] ? o.gv : d.gv, place: ici, pc: vue === 'route' ? pc : ici, pr: vue === 'route' ? ici : pr, sens: SENS[o.sens] ? o.sens : 'monte', part: PARTIES[o.part] ? o.part : 'final', car: car && car.cls !== 'caisse' ? o.car : d.car, savon: o.savon === true, caisse: CAISSES.some((q) => q.id === o.caisse) ? o.caisse : d.caisse, lvl: un(+o.lvl, [0, 1, 2], 1), adv: ADV[o.adv] ? o.adv : 'chrono', chute: VIDES[o.chute] ? o.chute : 'oui', meteo: METEOS[o.meteo] ? o.meteo : 'beau', carbu: un(+o.carbu, [0, 1, 2], 1), pneus: PNEUS[o.pneus] ? o.pneus : 'route', boost: o.boost !== false, tour: TOURS[o.tour] ? o.tour : 'tdf' };
}
// en caisse à savon, on ne fait que descendre ; une petite remontée se pousse à pied, pas une vraie (en mètres de jeu)
const REMONTE = new Map(), MAX_POUSSE = 20;
export function remontee(c, part) { const k = c.cle + part; if (!REMONTE.has(k)) { const { E } = lireCol(c), n = E.length; let bas = E[n - 1], mx = 0; for (let i = n - 2; i >= Math.floor(mesures(c, part).de * (n - 1)); i--) { mx = Math.max(mx, E[i] - bas); bas = Math.min(bas, E[i]); } REMONTE.set(k, mx); } return REMONTE.get(k); }
export const savonOk = (s) => remontee(colById(s.place), s.part) < MAX_POUSSE;
export const enSavon = (s) => s.sens === 'descend' && !!s.savon && savonOk(s);
export const partieCol = (s) => ({ jeu: 'cols', place: s.place, sens: s.sens, part: s.part, car: enSavon(s) ? s.caisse : s.car, lvl: s.lvl, adv: s.adv, chute: s.chute, meteo: s.meteo, carbu: s.carbu, pneus: s.pneus, boost: enSavon(s) ? false : s.boost });
export const pneusConseil = conseil;

// le profil d'un col : vraie distance, vraie altitude, du bas au sommet
const PROFILS = new Map();
export function profilCol(c) {
  const k = c.cle; if (PROFILS.has(k)) return PROFILS.get(k); const R = lireCol(c), E = R.E, n = E.length, N = c.km > 30 ? 120 : 60, P = []; for (let i = 0; i <= N; i++) { const f = (i / N) * (n - 1), a = Math.min(n - 2, f | 0); P.push([(c.km * i) / N, (E[a] + (E[a + 1] - E[a]) * (f - a) + R.z) / VRAI]); }
  let mx = 0, km0 = 0; for (let i = 0; i < N; i++) { const j = Math.min(N, i + Math.max(1, Math.round((N * 1) / c.km))), p = (P[j][1] - P[i][1]) / ((P[j][0] - P[i][0]) * 10); if (p > mx) { mx = p; km0 = P[i][0]; } } const r = { P, max: mx, ou: km0 }; PROFILS.set(k, r); return r;
}
// longueur et dénivelé, en vrai, de la partie courue
export function mesures(c, part) { const jeu = c.km * 1000 * VRAI, l = part === 'tout' ? jeu : Math.min(jeu, part === 'moitie' ? Math.max(3100, jeu / 2) : 3100), f = 1 - l / jeu, P = profilCol(c).P, q = f * (P.length - 1), a = Math.min(P.length - 2, q | 0), h = P[a][1] + (P[a + 1][1] - P[a][1]) * (q - a); return { km: l / VRAI / 1000, den: c.route && !c.cote ? monte(c, f) : Math.max(0, c.alt[1] - h), de: f }; }
// ce qu'on grimpe en tout, sur une route qui monte et qui descend
function monte(c, f) { const { E } = lireCol(c); let s = 0; for (let i = Math.max(1, Math.round(f * (E.length - 1))); i < E.length; i++) s += Math.max(0, E[i] - E[i - 1]); return s / VRAI; }

// --- rivaux et temps à battre --------------------------------------------------------------
export function rivaux(car, n, lvl, seed) {
  if (!car.caisse) return adversaires(car, n, lvl, seed, true);
  const st = raceStats(car, {}, true), D = adversaires(racerById('deuche'), n, lvl, seed, true), [a, b] = ADR[lvl], Q = rng(seed + 3); return D.map((e, i) => { const c = Q.pick(CAISSES), s = raceStats(c, {}, true), k = FORCE_S[lvl] * (0.97 + (0.05 * i) / n); s.grip = (s.grip * 0.4 + st.grip * 0.6) * k; s.caisse = c.caisse.map((v, q) => (v * 0.4 + car.caisse[q] * 0.6) / (q < 3 ? k : 1 / k)); return { ...e, car: c, stats: s, up: {}, skill: a + ((b - a) * (i + 0.5)) / n }; });
}
// de vrais temps, mesurés sur la vraie route, 19,99 km, chacun avec sa voiture : le premier sert à toutes celles qui n'ont pas le leur
export const REELS = { 'pikes/monte/tout': [{ name: 'Loeb, 2013', car: 'p208', t: 493.878 }, { name: 'Dumas, 2018', car: 'idr', t: 477.148 }, { name: 'Dumas, 2016', car: 'norma', t: 531.445 }],
  // l'île de Man : soixante kilomètres et sept cent vingt mètres. Une voiture, puis les motos
  'man/monte/tout': [{ name: 'Higgins, 2016', car: 'impreza', sur: 'Subaru WRX STI préparée', t: 1055.139 }, { name: 'Hickman, 2023', car: 'rc213v', sur: 'BMW M 1000 RR', moto: 1, t: 996.114 }, { name: 'Minter, 1960', car: 'manx', moto: 1, t: 1344 }],
  // un tour de 72 kilomètres en 1970 ; la route d'aujourd'hui en fait 66 : le temps est ramené à la même longueur
  'targa/monte/tout': [{ name: 'Kinnunen, 1970', car: 'p909', sur: 'Porsche 908/3, au prorata', t: 1855 }],
  'ouni/monte/tout': [{ name: 'Rovanperä, 2025', car: 'yaris', t: 604.9 }],
  'condor/monte/tout': [{ name: 'Paddon, 2016', car: 'polo', sur: 'Hyundai i20 WRC', t: 788 }],
  'sisteron/monte/tout': [{ name: 'Neuville, 2016', car: 'polo', sur: 'Hyundai i20 WRC', t: 1375.4 }],
  'mtdore/monte/tout': [{ name: 'Schatz, 2023', car: 'norma', t: 128.103 }],
  'turckheim/monte/tout': [{ name: 'Schatz', car: 'norma', sur: 'Norma à moteur turbo', t: 143.233 }] };
export const reelDe = (cle, car) => { const L = REELS[cle]; return L && (L.find((e) => e.car === car) || racerById(car)?.cls === 'motos' && L.find((e) => e.moto) || L[0]); };
// on ne compare pas le temps d'un pilote à celui d'un engin plus rapide que le sien
const ideal = (T, c) => { const st = fightStats(c, PREPA, true); return tempsCol(T, st, makeProfile(T, st, 1))[0]; }, loyal = (T, c, r) => c.id === r.car || ideal(T, c) > ideal(T, racerById(r.car)) * 0.985;
export const N_CHRONO = 9, N_PELOTON = 7;
export function preparerCol(p, j, T) {
  const t = j.tour && p.cols?.cours, car = racerById(j.car); T.borner(j.part); const seed = t ? (t.seed + t.k * 7919) >>> 0 : graineCol(j, car.caisse ? 1 : 0), E = t ? rivauxTour(t) : rivaux(car, j.adv === 'peloton' ? N_PELOTON : N_CHRONO, j.lvl, seed); j.table = []; j.reel = j.qui = null;
  if (j.adv !== 'peloton') { j.table = feuille(T, E, seed, j.meteo, t ? t.lvl : j.lvl, car.caisse ? raceStats(car, {}, true) : fightStats(car, PREPA, true)); const q = !t && !car.caisse && j.meteo === 'beau' && reelDe(`${cle0(j.place)}/${j.sens}/${j.part}`, car.id), r = q && loyal(T, car, q) && q; if (r) { const m = (r.t * 1.006) / j.table[0].t; if (m > 1) for (const e of j.table) { e.t *= m; e.L = e.L.map((v) => v * m); } const a = j.table[0], k = r.t / a.t; // aucun robot ne passe devant lui
      j.table.push({ name: r.name, color: '#1f4fa8', car: { name: `${r.sur || racerById(r.car).name}, pour de vrai` }, did: null, t: r.t, L: a.L.map((v) => v * k), reel: true }); j.table.sort((x, y) => x.t - y.t); j.reel = r.t; j.qui = r.name; } } return seed;
}
// de quoi lancer la course, pour buildGame
export function buildCol(j, me, seed) {
  const car = racerById(j.car) || racerById('wrc'), cs = !!car.caisse, up = cs ? {} : { ...PREPA }, st = cs ? raceStats(car, {}, true) : fightStats(car, PREPA, true), E = j.adv === 'peloton' && !j.tour ? rivaux(car, N_PELOTON, j.lvl, seed) : [], rules = { goal: 'col', col: { part: j.part, adv: j.adv, chute: j.chute, meteo: j.meteo, carbu: j.carbu, pneus: cs ? 'route' : j.pneus, table: j.table || [] } };
  return { track: j.place + (j.meteo === 'neige' ? '~neige' : ''), reverse: j.sens === 'descend', laps: 1, nuit: j.meteo === 'nuit', E: [{ isPlayer: true, did: 'me', ...me, car, up, stats: st, skill: 0.92, aggr: 0.5, mines: 0, slot: E.length ? 4 : 0 }, ...E.map((e, i) => ({ ...e, slot: i < 4 ? i : i + 1 }))], opts: { mode: 'course', laps: 1, seed, countdown: 3, rubber: E.length ? 0.3 : 0, sansBoost: !cs && j.boost === false, wet: j.meteo === 'pluie' ? 0.75 : 0, bonus: false, rules } };
}
// à l'arrivée du joueur, les autres finissent : pour de vrai si c'est court, sinon à leur allure
export function finirCol(r, dt = 1 / 120, budget = 700) {
  const g = r.rules.game, t0 = performance.now(); for (let i = 0; i < 120 * 60 && r.racers.some((c) => !c.finished && !c.dead) && performance.now() - t0 < budget; i++) { r.step(dt); r.events.length = 0; }
  for (const c of r.racers) if (!c.finished && !c.dead && c !== r.player) { const f = clamp01((c.prog - g.dep) / (g.but - g.dep)); c.finished = true; c.finishTime = r.time + ((1 - f) * r.time) / Math.max(0.1, f); } r.rank?.();
}

// --- carnet des cols --------------------------------------------------------------------------
// r : { « alpe/monte/final » : { t, car, d, m, l } } ; h : mètres grimpés ; x : chutes ; b : la plus profonde ; t : les grands tours ; cours : celui qui est commencé
// la 7.5.1 puis la 7.7 ont durci Pikes Peak : un temps d'avant est gardé, compté pour ce qu'il vaudrait aujourd'hui
const DURCI = { pikes: [1.06, 1.11] };
export const defCarnet = () => ({ r: {}, n: 0, h: 0, x: 0, b: 0, loeb: 0, t: {}, cours: null });
export const cleCol = (j) => `${cle0(j.place)}/${j.sens}/${j.part}${racerById(j.car)?.caisse ? '/s' : ''}`;
export const RANG_M = { chrono: [1, 3, 5], peloton: [1, 2, 3] };
const mieux = (m, l, e) => !e || e.m < 0 || m >= 0 && (l > e.l || l === e.l && m < e.m);
const PRIME = [2600, 1600, 900], LONG = { final: 1, moitie: 1.35, tout: 2 }, FL = [0.7, 1, 1.35];
// g : la montée finie. Rend de quoi remplir l'écran de fin.
export function bilanCol(p, j, r, fini) {
  const C = (p.cols ||= defCarnet()), g = r.rules.game, c = colById(j.place), M = mesures(c, j.part), T = g.classement(), moi = T.find((e) => e.moi), t = fini && !g.perdu && moi?.t ? Math.round(moi.t * 1000) / 1000 : null, sans = T.filter((e) => !e.reel), pos = t ? sans.indexOf(moi) + 1 : 0, out = { fini: !!t, t, pos, table: T, m: t ? RANG_M[j.adv === 'peloton' ? 'peloton' : 'chrono'].findIndex((v) => pos <= v) : -1, prize: 0, chutes: g.chutes, profond: Math.round(g.profond / VRAI), top: g.top, chaud: g.chaud, brule: g.brule, M, win: pos === 1, postes: g.L.slice(), reel: j.reel ? t !== null && t < j.reel : null };
  C.x += g.chutes; C.b = Math.max(C.b, out.profond); if (!t) return out;
  const k = cleCol(j), e = C.r[k], m = out.m; out.old = e ? { ...e } : null; out.rec = !e || t < e.t; C.n++; if (j.sens === 'monte') C.h += Math.round(M.den); if (out.reel && /^Loeb/.test(j.qui)) C.loeb = 1;
  const nv = m >= 0 && mieux(m, j.lvl, e); C.r[k] = { ...(DURCI[cle0(j.place)] ? { v: DURCI[cle0(j.place)].length + 1 } : {}), ...(out.rec ? { t, car: j.car, d: Date.now() } : { t: e.t, car: e.car, d: e.d, ...(e.av ? { av: e.av } : {}) }), m: nv ? m : e?.m ?? -1, l: nv ? j.lvl : e?.l ?? 0 }; out.nv = nv;
  const f = (0.7 + 0.15 * c.d) * LONG[j.part] * FL[j.lvl]; out.prize = arr((m >= 0 ? PRIME[m] * (nv ? 1 : 0.25) : 250) * f) + (out.reel && !p.cols.lp ? 10000 : 0); if (out.reel) C.lp = 1; p.cash += out.prize; return out;
}
// la plus belle médaille d'un col dans un sens, toutes longueurs confondues
export const medailleCol = (p, c, sens) => { let b = null; for (const q of Object.keys(PARTIES)) for (const s of ['', '/s']) { const e = p.cols?.r[`${c.cle}/${sens}/${q}${s}`]; if (e && e.m >= 0 && (!b || e.m < b.m || e.m === b.m && e.l > b.l)) b = e; } return b; };
export const faitsCols = (p, sens) => COLS.filter((c) => Object.keys(PARTIES).some((q) => p.cols?.r[`${c.cle}/${sens}/${q}`] || p.cols?.r[`${c.cle}/${sens}/${q}/s`])).length;
export const orsCols = (p) => COLS.filter((c) => ['monte', 'descend'].some((s) => medailleCol(p, c, s)?.m === 0)).length;

// --- grands tours : des étapes de cols, un classement au temps, trois maillots ----------------------
export const N_TOUR = 11, HORS = 60;
export const nouveauTour = (id, s, seed) => ({ v: 1, id, car: s.car, lvl: s.lvl, chute: s.chute, boost: s.boost !== false, seed: seed >>> 0, k: 0, moi: [], T: {}, x: 0, d: Date.now() });
export const rivauxTour = (t) => rivaux(racerById(t.car), N_TOUR, t.lvl, t.seed);
// l'étape à courir ; pneus et carburation se choisissent le matin
export function etapeTour(t, s = {}) { const e = TOURS[t.id].E[t.k]; return e && { jeu: 'cols', ...e, car: t.car, lvl: t.lvl, adv: 'chrono', chute: t.chute, boost: t.boost, carbu: s.carbu ?? 1, pneus: s.pneus || conseil(e.meteo), tour: t.id, k: t.k }; }
// hors course : le temps du dernier, et une minute de plus
export function noterEtape(t, table, temps) { const L = table.filter((e) => !e.moi && !e.reel && e.did); for (const e of L) (t.T[e.did] ||= []).push(Math.round(e.t * 1000) / 1000); const mx = Math.max(...L.map((e) => e.t)); t.moi.push(Math.round((temps ?? mx + HORS) * 1000) / 1000); t.k++; return t; }
// quoi : g (tout), monte ou descend
export function general(t, me, quoi = 'g') {
  const V = TOURS[t.id].E.map((e, i) => i).filter((i) => i < t.k && (quoi === 'g' || TOURS[t.id].E[i].sens === quoi)), som = (L) => V.reduce((s, i) => s + (L[i] || 0), 0), R = new Map(rivauxTour(t).map((e) => [e.did, e])), L = Object.entries(t.T).map(([did, q]) => ({ did, name: R.get(did)?.name || did, color: R.get(did)?.color || '#888', car: R.get(did)?.car, t: som(q) })); L.push({ did: 'me', moi: true, name: me.name, color: me.color, t: som(t.moi) }); return V.length ? L.sort((a, b) => a.t - b.t).map((e, i, A) => ({ ...e, pos: i + 1, d: e.t - A[0].t })) : [];
}
export const MAILLOTS = { g: 'Général', monte: 'Grimpeur', descend: 'Descendeur' };
const PRIME_T = [14000, 9000, 6000, 4000, 3000, 2000];
export function finTour(p, t, me) {
  const C = (p.cols ||= defCarnet()), out = { pos: 0, M: [], prize: 0 }; for (const q of Object.keys(MAILLOTS)) { const L = general(t, me, q); if (L[0]?.moi) out.M.push(q); if (q === 'g') out.pos = L.find((e) => e.moi).pos; } const e = C.t[t.id] || { p: 0, l: 0, n: 0, v: 0 }, n = TOURS[t.id].E.length;
  out.prize = arr(((PRIME_T[out.pos - 1] || 1000) + 2000 * out.M.filter((q) => q !== 'g').length) * FL[t.lvl] * (n / 6)); out.rec = !e.p || out.pos < e.p || out.pos === e.p && t.lvl > e.l; C.t[t.id] = { p: out.rec ? out.pos : e.p, l: out.rec ? t.lvl : e.l, n: e.n + 1, v: e.v + (out.pos === 1 ? 1 : 0) }; p.cash += out.prize; C.cours = null; return out;
}

// --- sauvegarde ---------------------------------------------------------------------------------
const CLE = /^([a-z]+)\/(monte|descend)\/(final|moitie|tout)(\/s)?$/;
function cleanTour(t) {
  if (!t || typeof t !== 'object' || !TOURS[t.id] || !racerById(t.car) || !Array.isArray(t.moi) || !t.T || typeof t.T !== 'object') return null; const n = TOURS[t.id].E.length, k = num(t.k, 0, n, -1), bon = (L) => Array.isArray(L) && L.length === k && L.every((v) => Number.isFinite(v) && v > 0); if (!Number.isInteger(k) || k >= n || !bon(t.moi) || !Object.values(t.T).every(bon) || k && Object.keys(t.T).length !== N_TOUR) return null;
  return { v: 1, id: t.id, car: t.car, lvl: un(t.lvl, [0, 1, 2], 1), chute: VIDES[t.chute] ? t.chute : 'oui', boost: t.boost !== false, seed: num(t.seed, 0, 2 ** 32, 1) >>> 0, k, moi: t.moi.slice(), T: Object.fromEntries(Object.entries(t.T).map(([a, L]) => [a, L.slice()])), x: num(t.x, 0, 1e4), d: num(t.d, 0, 1e14) };
}
export function cleanCarnet(o) {
  const d = defCarnet(); if (!o || typeof o !== 'object') return d; for (const [k, e] of Object.entries(o.r && typeof o.r === 'object' ? o.r : {})) { const q = CLE.exec(k); if (!q || !colById('k-' + q[1]) || !e || !(e.t > 0) || !racerById(e.car)) continue; const D = DURCI[q[1]], f = D?.slice(num(e.v, 1, 9, 1) - 1).reduce((a, b) => a * b, 1), vieux = f > 1; d.r[k] = { t: vieux ? Math.round(e.t * f * 1000) / 1000 : +e.t, car: e.car, d: num(e.d, 0, 1e14), m: un(e.m, [-1, 0, 1, 2], -1), l: un(e.l, [0, 1, 2], 0), ...(f ? { v: D.length + 1 } : {}), ...(vieux ? { av: e.av > 0 ? +e.av : +e.t } : f && e.av > 0 ? { av: +e.av } : {}) }; }
  for (const k of ['n', 'h', 'x', 'b']) d[k] = Math.round(num(o[k], 0, 1e9)); d.loeb = o.loeb ? 1 : 0; if (o.lp) d.lp = 1; for (const [k, e] of Object.entries(o.t && typeof o.t === 'object' ? o.t : {})) if (TOURS[k] && e) d.t[k] = { p: Math.round(num(e.p, 0, 99)), l: un(e.l, [0, 1, 2], 0), n: Math.round(num(e.n, 0, 1e6)), v: Math.round(num(e.v, 0, 1e6)) }; d.cours = cleanTour(o.cours); return d;
}
// deux appareils : le meilleur temps et la plus belle médaille de chacun ; le tour commencé vient du plus récent
export function joindreCarnet(n, o) {
  const a = cleanCarnet(n), b = cleanCarnet(o); for (const [k, e] of Object.entries(b.r)) { const q = a.r[k]; if (!q) { a.r[k] = e; continue; } const t = e.t < q.t ? e : q, m = mieux(e.m, e.l, q) && e.m >= 0 ? e : q; a.r[k] = { ...t, m: m.m, l: m.l }; }
  for (const k of ['n', 'h', 'x', 'b', 'loeb']) a[k] = Math.max(a[k], b[k]); if (b.lp) a.lp = 1; for (const [k, e] of Object.entries(b.t)) { const q = a.t[k]; a.t[k] = !q ? e : { ...(e.p && (!q.p || e.p < q.p || e.p === q.p && e.l > q.l) ? { p: e.p, l: e.l } : { p: q.p, l: q.l }), n: Math.max(e.n, q.n), v: Math.max(e.v, q.v) }; } return a;
}
export { TOURS, EVEREST, ROUTES, GROUPES_V, sensDe, COLS, GROUPES, PARTIES, VIDES, METEOS, PNEUS, CARBUS, colById, hashStr };
