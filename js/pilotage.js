// Dérapage, accélération, course de côte : engagés, médailles, primes et records. Rien ici ne touche à l'écran.
import { DEF_PREPA } from './data/sel.js';
import { meilleure, medailleSel, prepaDe } from './record.js';
import { rng, hashStr, clamp } from './util.js';
import { FERRAILLE, racerById, fightStats, field, rivauxDe, habit } from './data/race.js';
import { DRIVERS } from './data/drivers.js';
import { COTES, coteById } from './data/cotes.js';
import { placeById } from './data/places.js';
import { engages } from './cote.js';
import { LONGUEURS } from './accel.js';
import * as M from './modes.js';

export const PILOTAGE = ['derive', 'accel', 'cote', 'record'];
export const FORCES = ['Débutants', 'Habitués', 'Champions'];
export const PREPA = { engine: 2, tires: 2, armor: 2, gun: 0 };
const ADRESSE = [[0.64, 0.8], [0.76, 0.92], [0.88, 0.99]], PRIME_MED = [2500, 1500, 800], PRIME_COTE = [4000, 2600, 1800, 1200, 800, 500], PRIME_COUPE = { quart: 200, demi: 600, finale: 1300 }, arr = (v) => Math.round(v / 50) * 50;
const pool = (car) => (car.cls === 'ferraille' ? FERRAILLE : rivauxDe(car));
// des adversaires dans des engins de la même famille, ramenés à la force de celui du joueur
export function adversaires(car, n, lvl, seed, big = false) {
  const R = rng(seed), L = pool(car), ref = fightStats(car, PREPA, big), [a, b] = ADRESSE[lvl] || ADRESSE[1], P = L.length ? L : [car], pris = new Set([car.id]);
  return field(DRIVERS, n, R).map((d, i) => { const c = R.pick(P), s = fightStats(c, PREPA, big); for (const q of ['vmax', 'acc', 'grip']) s[q] = s[q] * 0.3 + ref[q] * 0.7; s.mass = s.mass * 0.4 + ref.mass * 0.6; return { did: d.id, name: d.name, ...habit(c, { color: d.color, color2: d.helmet[1], pattern: d.helmet[3], num: 11 + R.int(0, 80) }, pris), car: c, up: { ...PREPA }, stats: s, skill: a + (b - a) * clamp((i + R()) / n, 0, 1), aggr: 0.5, mines: 0, slot: i + 1 }; });
}

// --- course de côte : une édition, une montée ----------------------------------------
// Chaque côte garde son histoire : éditions courues, meilleure place, victoires. L'édition courue ne revient pas.
export const histoire = (p, id) => p.cotes?.[id] || { n: 0, m: 0, v: 0 };
export const graineCote = (p, j) => hashStr(`cote/${j.place}/${j.essai ? 'essai' : histoire(p, j.place).n}/${j.lvl ?? 1}`) >>> 1;
export const tableCote = (T, car, j, seed) => { const E = adversaires(car, 9, j.lvl ?? 1, seed, true); return engages(T, E, null, seed); };
export function cleanCotes(o) { const r = {}; if (o && typeof o === 'object') for (const c of COTES) { const h = o[c.id]; if (h && typeof h === 'object') { const e = (k, b) => (Number.isFinite(h[k]) ? clamp(Math.round(h[k]), 0, b) : 0); r[c.id] = { n: e('n', 1e6), m: e('m', 99), v: e('v', 1e6) }; } } return r; }
// l'édition est prise dès le départ : quitter en route, c'est abandonner
export function partirCote(p, j) { p.cotes ||= {}; const h = { ...histoire(p, j.place) }; h.n++; p.cotes[j.place] = h; return h; }

// --- fin de partie --------------------------------------------------------------------
export const cleRecord = (j) => (j.jeu === 'record' ? `record/${j.car}/${j.prepa?.elan || 4.5}` : j.jeu === 'derive' ? `derive/${j.place}/${j.tours}/${j.car}` : j.jeu === 'accel' ? `accel/${j.dist}/${j.car}${j.auto ? '/auto' : ''}` : `cote/${j.place}/${j.car}${j.boost === false ? '/sb' : ''}`);
const garder = (p, k, s, out) => { out.old = p.best[k] || null; const b = M.putBest(out.old, s, true); if (b) { p.best[k] = b; out.rec = true; const L = Object.keys(p.best); if (L.length > 260) delete p.best[L[0]]; } };
export function bilanPilotage(p, j, g, fini) {
  const out = { fini, prize: 0 }, lvl = j.lvl ?? 1, f = 0.7 + 0.3 * lvl;
  if (j.jeu === 'record') {
    const B = meilleure(racerById(j.car), g.prepa.elan); out.M = B.M; out.v = fini && g.passes.length > 1 ? g.moyenne : null; out.m = out.v ? medailleSel(racerById(j.car), g.prepa.elan, out.v) : -1; out.win = out.m === 0;
    if (out.v) { const av = p.best[cleRecord(j)], m0 = av ? medailleSel(racerById(j.car), g.prepa.elan, av.v) : -1; garder(p, cleRecord(j), { v: out.v, t: 'kmh' }, out); if (out.m >= 0 && (m0 < 0 || out.m < m0)) out.prize = PRIME_MED[out.m] - (m0 >= 0 ? PRIME_MED[m0] : 0); }
  } else if (j.jeu === 'derive') {
    out.table = g.table(); out.par = g.par; out.V = g.V; const s = g.S[0]; out.etoiles = g.V.map((_, i) => g.etoiles(i, s)); out.m = fini && out.table.length === 1 ? g.medaille(s.total) : -1; out.win = out.m === 0;
    if (fini && out.table.length === 1) { const av = p.best[cleRecord(j)], m0 = av ? g.medaille(av.v) : -1; garder(p, cleRecord(j), { v: s.total, t: 'points' }, out); if (out.m >= 0 && (m0 < 0 || out.m < m0)) out.prize = PRIME_MED[out.m] - (m0 >= 0 ? PRIME_MED[m0] : 0); }
  } else if (j.jeu === 'accel') {
    out.res = g.res.slice(); out.points = g.points; out.t = g.meilleur; out.win = !!g.R.done?.win && j.but !== 'essai'; if (out.t) garder(p, cleRecord(j), { v: -out.t, t: 'chrono' }, out);
    if (j.but === 'coupe' && fini) out.prize = arr((out.win ? 3000 : PRIME_COUPE[out.res[out.res.length - 1]?.tour] || 0) * f);
  } else {
    out.table = g.classement(); const q = g.runs[0], seul = g.noms.length < 2; out.t = q?.t || null; out.pos = out.table.findIndex((e) => e.moi) + 1; out.win = seul && !j.essai && out.pos === 1 && !!out.t; if (out.t && seul) garder(p, cleRecord(j), { v: -out.t, t: 'chrono' }, out);
    if (!j.essai && seul) { const h = (p.cotes[j.place] ||= { n: 1, m: 0, v: 0 }); out.edition = h.n; if (out.t) { if (!h.m || out.pos < h.m) h.m = out.pos; if (out.win) h.v++; out.prize = arr((PRIME_COTE[out.pos - 1] || 200) * f * (0.75 + 0.25 * (COTES.findIndex((c) => c.id === j.place) + 1) / 2)); } }
  }
  p.cash += out.prize; return out;
}
export const defPilotage = () => ({ record: { car: 'f499', ...DEF_PREPA }, derive: { car: 'mistral', place: 'port', tours: 2, joueurs: 1 }, accel: { car: 'mistral', dist: 300, but: 'coupe', lvl: 1, auto: false }, cote: { car: 'mistral', place: 'c-vignes', essai: false, boost: true, lvl: 1, joueurs: 1 } });
export function cleanPilotage(k, s) { const d = defPilotage()[k], o = { ...d, ...s }; if (!racerById(o.car) || racerById(o.car).cls === 'caisse') o.car = d.car; if (k === 'record') return { car: o.car, ...prepaDe(racerById(o.car), o) }; if (k === 'derive' && (!placeById(o.place) || placeById(o.place).arena || placeById(o.place).cat === 'cote')) o.place = d.place; if (k === 'cote' && !coteById(o.place)) o.place = d.place; if (k === 'accel' && !LONGUEURS[o.dist]) o.dist = d.dist; if (o.lvl !== undefined && !FORCES[o.lvl]) o.lvl = 1; return o; }
