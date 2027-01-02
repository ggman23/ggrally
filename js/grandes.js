// Les grandes épreuves, sans rien qui touche à l'écran : engagés, temps des autres, classement, bivouac, sauvegarde.
// L'état d'une épreuve en cours vit dans le profil : `gr.tauto`, `gr.saison`, `gr.raid10`. Une seule par genre, et on peut s'arrêter après n'importe quelle étape.
import { rng, clamp, hashStr } from './util.js';
import { GRANDES, GENRES, BAREMES, grandesDe, grandeById } from './data/grandes.js';
import { racerById, raceStats, field, ALL, habit, FERRAILLE, rivauxDe } from './data/race.js';
import { DRIVERS } from './data/drivers.js';
import { placeById } from './data/places.js';
import { tempsLigne, arriveeDe, departDe } from './ligne.js';
import { lapTime, makeProfile } from './ai.js';
import { cleanDg } from './finesse.js';
export { TRAVAUX as TR } from './rallye.js'; // réexporté, jamais lu ici : rallye.js et ce fichier s'attendent l'un l'autre au chargement
export { GRANDES, GENRES, BAREMES, grandesDe, grandeById };

const CLES = Object.keys(GENRES), NIV_K = [0.95, 0.98, 1], NIV_T = [0.955, 0.99, 1.015], // la force des autres, en peloton puis contre la montre
  ELAN = 1.6, ABANDON = { tauto: 60, saison: 60, raid10: 120 };
export const NIVEAUX = ['Amateurs', 'Pros', 'Usine'];
export const etapes = (o) => { const g = grandeById(o.id); return o.court && g.court ? g.court.map((i) => g.E[i]) : g.E; };
export const etape = (o, k = o.k) => etapes(o)[k];
export const nomEtape = (e) => { const n = e.nom || placeById(e.lieu).court || placeById(e.lieu).name; return n[0].toUpperCase() + n.slice(1); };
export const fini = (o) => o.k >= etapes(o).length;

// Les engagés. Une saison : les vraies voitures de l'année, dans leurs proportions, et la moitié de leur écart. Ailleurs : des voitures du même monde que la tienne.
function engages(g, car, lvl, seed) {
  const G = rng(seed), D = field(DRIVERS, g.n, G), moi = racerById(car), ref = raceStats(moi, {}, true), part = g.autos ? 0.5 : 0.3, pris = new Set([car]); let L;
  if (g.autos) { L = []; for (const [id, n] of Object.entries(g.autos)) for (let i = 0; i < n - (id === car ? 1 : 0); i++) L.push(racerById(id)); while (L.length < g.n) L.push(racerById(G.pick(Object.keys(g.autos)))); for (let i = L.length - 1; i > 0; i--) { const j = G.int(0, i); [L[i], L[j]] = [L[j], L[i]]; } pris.clear(); }
  else { const P = moi.cls === 'ferraille' ? FERRAILLE : rivauxDe(moi); L = D.map(() => G.pick(P.length ? P : [moi])); }
  return D.map((d, i) => { const c = L[i], s = raceStats(c, {}, true), k = G.range(0.99, 1.008); for (const q of ['vmax', 'acc', 'grip']) s[q] = (ref[q] + (s[q] - ref[q]) * part) * k; return { did: d.id, name: d.name, ...habit(c, { color: d.color, color2: d.helmet[1], pattern: d.helmet[3], num: 11 + G.int(0, 80) }, pris), car: c, stats: s, skill: 0.86 + 0.11 * clamp((i + G()) / g.n, 0, 1) }; });
}
export function nouvelle(id, { car, lvl = 1, court = false, boost = true }, seed) {
  const g = grandeById(id), G = rng(seed ^ 0x51ab), E = engages(g, car, lvl, seed), o = { m: g.m, id, car, lvl, court: !!(court && g.court), boost: boost !== false, seed, k: 0, t: [], p: [], pen: 0 };
  o.ciel = etapes(o).map((e) => e.ciel || G.pick(g.ciels)); if (g.deg) Object.assign(o, { dg: cleanDg({}), pieces: { ...PIECES } });
  o.E = E.map((e) => ({ did: e.did, name: e.name, color: e.color, color2: e.color2, pattern: e.pattern, num: e.num, car: e.car.id, skill: e.skill, vm: e.stats.vmax, ac: e.stats.acc, gr: e.stats.grip, t: [], p: [], ...(g.deg ? { dg: 0, hs: null } : {}) })); return o;
}
const stE = (e, k) => ({ ...raceStats(racerById(e.car), {}, true), vmax: e.vm * k, acc: e.ac * k, grip: e.gr * k });
// un plateau pour une course en peloton
export const plateau = (o) => o.E.map((e) => ({ did: e.did, name: e.name, color: e.color, color2: e.color2, pattern: e.pattern, num: e.num, car: racerById(e.car), up: {}, stats: stE(e, NIV_K[o.lvl]), skill: e.skill, aggr: 0.4 }));
// assez de tours pour durer : deux minutes et demie d'ordinaire, davantage pour le grand rendez-vous
export const tours = (o, T, e = etape(o)) => (e.t === 'c' ? clamp(Math.round((e.vise || 160) / lapTime(T, raceStats(racerById(o.car), {}, true), 0.95)), e.endu ? 3 : 1, 12) : 1);
// la grille : l'ordre de la course d'avant, et le milieu la première fois
export function grille(o) { if (!o.k) return 0.5; const G = general(o); return clamp((G.findIndex((e) => e.moi)) / Math.max(1, G.length - 1), 0, 1); }

// --- contre la montre : ce que mettent les autres ---------------------------------------
const NITRO = 0.985; // ce que le boost fait gagner à tout le monde
// `CALE` ramène le calcul à ce qu'on voit rouler, sol par sol
const CALE = { dunes: 1.018, plateau: 1.012, oued: 1.002, tenere: 1.009, safari: 1.022, suede: 1.005, vignes: 1, galles: 1.02, rue: 1.015, 'k-bavella': 0.97, 'k-ouni': 1.025, 'k-condor': 0.965, 'k-ventoux': 1.022, 'k-tourmalet': 1.012 };
const NEIGE = 0.885; // les pneus cloutés, en haut du Turini
const cale = (T) => (T.mont && T.def.blanc ? NEIGE : 1) * (CALE[T.def.cat === 'rue' ? 'rue' : T.mont ? T.def.id.split('~')[0] : T.def.id] ?? 1);
export const tempsSeul = (T, st, skill) => (T.mont ? tempsLigne(T, st, skill) * cale(T) : lapTime(T, st, skill) * cale(T) + ELAN);
const EAU = { sec: 1, averses: 1.02, pluie: 1.045, brume: 1.006, tempete: 1.03 };
const PEPINS = ['Tout droit au carrefour', 'Crevaison', 'Tête-à-queue', 'Boîte bloquée en troisième', 'Erreur de parcours', 'Une vache sur la route'], PANNES = ['Ensablé jusqu\'aux portières', 'Deux crevaisons', 'Radiateur percé', 'Perdu derrière une dune', 'Amortisseur cassé', 'Arrêté pour dépanner un ami'];
export function chronos(o, T, k = o.k) {
  const g = grandeById(o.id), G = rng(hashStr(`${o.seed}/${k}`) >>> 1), eau = T.mont ? 1 : EAU[o.ciel[k]] || 1; return o.E.map((e) => {
    const n = G.range(0.965, 1.03), v = G.range(0.994, 1.014), q = G(), w = G(), x = G.pick(g.deg ? PANNES : PEPINS); if (e.hs !== undefined && e.hs !== null) return { did: e.did, t: null, note: '' };
    let t = tempsSeul(T, stE(e, NIV_T[o.lvl]), clamp(e.skill * n, 0.6, 1)) * eau * v * (o.boost ? NITRO : 1) * (1 + 0.06 * (e.dg || 0)), note = ''; if (q < (g.deg ? 0.1 : 0.05)) { t += 9 + w * (g.deg ? 62 : 24); note = x; } return { did: e.did, t, note };
  });
}
// la part du temps déjà passée au quart, à la moitié et aux trois quarts : une route n'est pas régulière
export function parts(T, st) {
  if (!T.mont) { const J = [], t = lapTime(T, st, 0.95, J) + ELAN; return [1, 2, 3].map((q) => (J[Math.floor((q * T.n) / 4)] + ELAN) / t); }
  const V = makeProfile(T, st, 0.95), a = departDe(T), L = arriveeDe(T) - a, J = [0]; for (let m = 0; m < L; m += T.ds) J.push(J[J.length - 1] + T.ds / Math.max(3, V[Math.floor((a + m) / T.ds) % T.n])); const t = J[J.length - 1]; return [1, 2, 3].map((q) => (J[Math.floor((q * (J.length - 1)) / 4)] + ELAN) / (t + ELAN));
}
export const postes = (T) => { const a = T.mont ? departDe(T) : 0, L = T.mont ? arriveeDe(T) - a : T.len; return [0.25, 0.5, 0.75].map((f) => a + f * L); };
export const estGrande = (m) => CLES.includes(m);

// --- le bivouac du grand raid : des heures et des pièces, comptées toutes les deux --------------
export const PIECES = { pg: 2, pd: 2, mo: 1, ai: 2 }, GROS = 0.5, BRICOLE = 0.3, FATIGUE = 0.16;
const HEURES = { pg: 3, pd: 3, mo: 6, ai: 2 }, RETARD = 20; // secondes par heure prise sur le départ du lendemain
export const heuresDe = (dg, q) => (dg[q] > 0.04 ? Math.max(0.5, Math.ceil(HEURES[q] * (dg[q] >= 1 ? 1.25 : dg[q]) * 2) / 2) : 0);
export const neuve = (o, q) => o.dg[q] >= GROS && o.pieces[q] > 0; // une pièce neuve, ou du fil de fer
export const nuit = (o) => etape(o, o.k - 1)?.bivouac ?? 0;
export function devisG(o, F) { const h = F.reduce((s, q) => s + heuresDe(o.dg, q), 0), max = nuit(o), trop = Math.max(0, h - max); return { h, max, trop, pen: Math.round(trop * RETARD) }; }
export function conseilG(o) { const F = []; for (const q of Object.keys(HEURES).filter((k) => o.dg[k] > 0.04).sort((a, b) => o.dg[b] - o.dg[a])) if (!devisG(o, [...F, q]).trop) F.push(q); return F; }
export function reparerG(o, F) { const d = devisG(o, F); for (const q of F) { if (!(q in HEURES)) continue; if (o.dg[q] < GROS) o.dg[q] = 0; else if (o.pieces[q] > 0) { o.pieces[q]--; o.dg[q] = 0; } else o.dg[q] = BRICOLE; } o.pen += d.pen; o.serv = o.k; return d; }

// --- l'arrivée -----------------------------------------------------------------------------
// d'une course en peloton : un temps pour chacun, même pour ceux qu'on n'a pas attendus
export function arrivee(r) { const D = r.track.len * r.laps, L = r.order.map((c) => ({ c, did: c.isPlayer ? 'moi' : c.did, t: c.finished ? c.finishTime : c.gone || c.dead ? null : r.time + (D - c.prog) / Math.max(8, (c.prog / Math.max(20, r.time)) || 8) })); const f = L.filter((e) => e.t); f.sort((a, b) => a.t - b.t); return f; }
// R : les temps de tout le monde ([{ did, t, note }], `moi` compris) ; un temps absent est un abandon
export function finEtape(o, R, dg) {
  const g = grandeById(o.id), T = new Map(R.map((e) => [e.did, e])), pire = Math.max(60, ...R.map((e) => e.t || 0)), plus = ABANDON[o.m], moi = T.get('moi')?.t ?? null, bar = BAREMES[g.bareme] || [], ordre = R.filter((e) => e.t).sort((a, b) => a.t - b.t), pts = (d) => bar[ordre.findIndex((e) => e.did === d)] || 0, G = rng(hashStr(`${o.seed}/nuit/${o.k}`) >>> 1);
  o.t.push(moi ?? pire + plus); o.p.push(moi ? pts('moi') : 0); o.ab = (o.ab || 0) + (moi ? 0 : 1);
  for (const e of o.E) {
    const c = T.get(e.did), la = e.hs === undefined || e.hs === null; e.note = c?.note || ''; e.t.push(la ? c?.t ?? pire + plus : 0); e.p.push(c?.t ? pts(e.did) : 0); if (!g.deg) continue;
    const [u, v, w] = [G(), G(), G()]; if (!la) continue; e.dg = clamp(e.dg + 0.03 + 0.1 * u + (c?.note ? 0.3 : 0), 0, 1.2); if (o.k > 0 && (e.dg >= 1 || v < 0.016 + 0.05 * e.dg * e.dg)) { e.hs = o.k; e.note = w < 0.5 ? 'Moteur cassé, abandon' : 'Abandon au bivouac'; } else e.dg = Math.max(0, e.dg - 0.03 * (etape(o).bivouac || 0));
  }
  if (g.deg) { const d = cleanDg(dg), f = [G(), G(), G(), G()]; ['pg', 'pd', 'mo', 'ai'].forEach((q, i) => (d[q] = clamp(d[q] + FATIGUE * f[i], 0, 1))); o.dg = d; }
  const place = moi ? 1 + ordre.findIndex((e) => e.did === 'moi') : ordre.length + 1; o.k++; return { place, n: ordre.length, mien: o.t[o.k - 1], pts: o.p[o.k - 1], abandon: !moi };
}
const som = (L) => L.reduce((a, b) => a + b, 0);
export function general(o) {
  const pts = !!grandeById(o.id).bareme, L = [{ moi: true, car: o.car, t: som(o.t) + o.pen, p: som(o.p), pen: o.pen }, ...o.E.map((e) => ({ did: e.did, name: e.name, color: e.color, car: e.car, note: e.note, t: som(e.t), p: som(e.p), hs: e.hs ?? null }))];
  L.sort(pts ? (a, b) => b.p - a.p || a.t - b.t : (a, b) => (a.hs !== null && a.hs !== undefined ? 1e6 - a.hs * 1e3 : 0) - (b.hs !== null && b.hs !== undefined ? 1e6 - b.hs * 1e3 : 0) || a.t - b.t); return L.map((e, i) => ({ ...e, pos: i + 1, d: pts ? L[0].p - e.p : e.t - L[0].t }));
}
export function surEtape(o, k) { const B = !!grandeById(o.id).bareme; return [{ moi: true, car: o.car, t: o.t[k], p: o.p[k] }, ...o.E.filter((e) => !(e.hs !== null && e.hs !== undefined && e.hs < k)).map((e) => ({ did: e.did, name: e.name, color: e.color, car: e.car, t: e.t[k], p: e.p[k], note: k === o.k - 1 ? e.note : '' }))].sort((a, b) => a.t - b.t).map((e, i, L) => ({ ...e, pos: i + 1, d: e.t - L[0].t, pts: B ? e.p : undefined })); }
// le championnat des marques : à chaque course, seule la mieux classée de chaque modèle rapporte
export function marques(o) { const M = new Map(); for (let k = 0; k < o.k; k++) { const best = new Map(); for (const e of surEtape(o, k)) best.set(e.car, Math.max(best.get(e.car) || 0, e.p || 0)); for (const [c, p] of best) M.set(c, (M.get(c) || 0) + p); } return [...M].map(([car, p]) => ({ car, p, moi: car === o.car })).sort((a, b) => b.p - a.p); }
const PART = [1, 0.62, 0.42, 0.28, 0.2, 0.14];
export const primeDe = (g, lvl, court) => Math.round((g.prime * (0.7 + 0.3 * lvl) * (court && g.court ? g.court.length / g.E.length : 1)) / 100) * 100;
export function cloturer(p, o) { const G = general(o), pos = G.findIndex((e) => e.moi) + 1, g = grandeById(o.id), prize = Math.round((primeDe(g, o.lvl, o.court) * (PART[pos - 1] || 0.08)) / 50) * 50, h = ((p.grH ||= {})[o.id] ||= { n: 0, m: 0, v: 0 }); h.n++; if (!h.m || pos < h.m) h.m = pos; if (pos === 1) h.v++; p.cash += prize; p.gr[o.m] = null; return { G, pos, prize, h }; }

// --- sauvegarde -------------------------------------------------------------------------------
const f0 = (v, d = 0) => (Number.isFinite(v) ? v : d), ok = (v) => Number.isFinite(v) && v >= 0;
export function cleanGrande(m, o, auto) {
  const g = o && typeof o === 'object' ? grandeById(o.id) : null; if (!g || g.m !== m || !auto(o.car) || ![o.t, o.p, o.E, o.ciel].every(Array.isArray)) return null; const n = etapes(o).length, k = f0(o.k, -1); if (!Number.isInteger(k) || k < 0 || k > n || o.ciel.length !== n || o.t.length !== k || o.p.length !== k || ![...o.t, ...o.p].every(ok) || !o.E.length) return null;
  if (o.E.some((e) => !e || typeof e.did !== 'string' || !Array.isArray(e.t) || !Array.isArray(e.p) || e.t.length !== k || e.p.length !== k || ![...e.t, ...e.p].every(ok) || !ALL.some((c) => c.id === e.car) || ![e.skill, e.vm, e.ac, e.gr].every((v) => v > 0))) return null;
  return { ...o, m, lvl: clamp(f0(o.lvl, 1) | 0, 0, 2), seed: f0(o.seed, 1), pen: Math.max(0, f0(o.pen)), ab: Math.max(0, f0(o.ab) | 0), ciel: o.ciel.map((c) => (EAU[c] ? c : 'sec')), ...(g.deg ? { dg: cleanDg(o.dg), pieces: Object.fromEntries(Object.entries(PIECES).map(([q, v]) => [q, clamp(f0(o.pieces?.[q], v) | 0, 0, 9)])) } : {}) };
}
export const cleanGrandes = (o, auto) => Object.fromEntries(CLES.map((m) => [m, cleanGrande(m, o?.[m], auto)]));
export const cleanHistG = (o) => Object.fromEntries(GRANDES.map((g) => [g.id, o?.[g.id]]).filter(([, h]) => h && typeof h === 'object').map(([k, h]) => [k, { n: Math.max(0, f0(h.n) | 0), m: clamp(f0(h.m) | 0, 0, 20), v: Math.max(0, f0(h.v) | 0) }]));
