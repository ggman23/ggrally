// Une épreuve courte, prise dans un mode qui existe déjà : la préparer, lire son résultat, le compter en points.
// Sert au décathlon et à « Cap ou pas cap ». Rien ici ne touche à l'écran.
import { EPREUVES, epreuveById, CORSER, MAUVAIS } from './data/defis.js';
import { racerById } from './data/race.js';
import { placeById } from './data/places.js';
import { buildGame } from './jeux.js';
import { buildMix, cleanMix } from './mix.js';
import { clamp } from './util.js';

const EXP = 1.15, virg = (v, n) => v.toFixed(n).replace('.', ',');
export const possible = (id, c) => c === 'rien' || !!CORSER[c]?.[2]?.includes(id);
export const engin = (id, c = 'rien') => (c === 'engin' && MAUVAIS[id]) || epreuveById(id).car;

// de quoi lancer la course : { offre, E, opts }. `me` : le pilote, son nom et ses couleurs
export function monter(id, me, { corse = 'rien', seed = 1, auto = false } = {}) {
  const e = epreuveById(id), c = possible(id, corse) ? corse : 'rien', car = engin(id, c); let B, o;
  if (e.mix) { const m = cleanMix({ ...e.mix, car: car || 'mistral' }), big = !!placeById(m.place).big; m.n = e.mix.n ?? m.n; B = buildMix(m, big, me, seed); o = { kind: 'mix', track: m.place, reverse: false, laps: B.opts.laps, mix: m, x: {}, nuit: B.nuit, inverse: B.inverse }; if (e.mix.n === 0) B.E = B.E.filter((q) => q.isPlayer).map((q) => ({ ...q, slot: 0 })); }
  else { const j = { ...e.j, car: car || 'mistral', names: [me.name], ...(id === 'accel' ? { auto } : {}), ...(e.j.jeu === 'cote' ? { table: [] } : {}) }; B = buildGame(j, me, seed); if (id === 'tirs') B.opts.rules.sport.seul = true; o = { kind: 'jeu', track: B.track, reverse: !!B.reverse, laps: B.laps || 1, jeu: j, nuit: B.nuit, x: {} }; }
  const P = B.E.find((q) => q.isPlayer); P.stats = { ...P.stats }; if (c === 'savon') P.stats.grip *= 0.55; if (c === 'freins') P.stats.brk = (P.stats.brk || 24) * 0.12; if (c === 'nuit') o.nuit = true; if (c === 'envers') o.inverse = true;
  return { offre: o, E: B.E, opts: B.opts };
}
// ce que la course a donné, ou rien si elle n'a pas été menée au bout
export function mesurer(id, r) {
  const g = r.rules?.game, d = r.rules?.done, P = r.player, e = epreuveById(id); if (P.gone) return null;
  switch (id) {
    case 'accel': return g.meilleur || null; case 'quilles': return d ? g.table()[0].total : null; case 'slalom': case 'creneau': return d?.win ? g.total : null;
    case 'tir': case 'derive': case 'tirs': case 'golf': return d ? g.table()[0].total : null; case 'cote': return g.runs[0]?.t || null; case 'cavale': return Math.min(e.max, r.time);
    default: return P.finished ? P.finishTime : null;
  }
}
export const moins = (e) => e.or < e.zero;
export const mieux = (id, a, b) => (moins(epreuveById(id)) ? a < b : a > b);
export function points(id, v) { if (v === null || v === undefined) return 0; const e = epreuveById(id), f = (v - e.zero) / (e.or - e.zero); return f <= 0 ? 0 : clamp(Math.round(1000 * f ** EXP), 0, 1400); }
// la mesure qui vaut ce nombre de points : sert aux robots
export function valeur(id, p) { const e = epreuveById(id), v = e.zero + (e.or - e.zero) * (Math.max(0, p) / 1000) ** (1 / EXP); return e.ent ? Math.max(0, Math.round(e.u === 'point' && e.or > 500 ? v / 10 : v) * (e.u === 'point' && e.or > 500 ? 10 : 1)) : Math.min(e.max || 1e9, +v.toFixed(e.d)); }
export function lire(id, v) { if (v === null || v === undefined) return 'Rien'; const e = epreuveById(id); if (e.u !== 's') return `${v.toLocaleString('fr-FR')} ${e.u}${Math.abs(v) > 1 ? 's' : ''}`; return v >= 60 ? `${Math.floor(v / 60)} min ${virg(v % 60, Math.min(2, e.d))} s` : `${virg(v, e.d)} s`; }
export { EPREUVES, epreuveById };
