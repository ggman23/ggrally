// Un monument en cours : où l'on en est, le total, et les records. Logique pure, sans affichage.
// C'est un championnat de contre-la-montre (voir coupe.js) dont chaque manche est une étape, et où seul le temps total compte.
// c.mon : lequel ; c.rep : étapes recommencées
import { cumulTable, roundTable } from './coupe.js';
import { optK } from './modes.js';
import { mettreDeCote } from './attente.js';

export const cleMonu = (c) => `${c.mon}|${c.reverse ? 'i' : 'n'}|${c.car}|${optK(c)}`;
// le temps au bout de chaque étape déjà faite, pour un joueur ; s'arrête à la première qui manque
export function passages(c, i, upto = c.results.length) { const L = []; let t = 0; for (let k = 0; k < upto; k++) { const v = c.results[k]?.[i]?.time; if (!v) break; t += v; L.push(t); } return L; }
// l'avance sur le record au même endroit ; négatif : devant
export function ecartRec(p, c, i = 0, upto = c.results.length) { const r = p.monuR?.[cleMonu(c)], L = passages(c, i, upto); return r && L.length && r.E[L.length - 1] ? L.at(-1) - r.E[L.length - 1] : null; }
// toutes les étapes sont faites : le meilleur joueur peut inscrire son nom. Rend { neuf, old }
export function inscrireM(p, c, d = Date.now()) {
  const n = c.places.length, H = cumulTable(c, n).filter((e) => !e.bot && passages(c, e.i, n).length === n).sort((a, b) => a.time - b.time)[0]; if (!H) return null; const k = cleMonu(c), R = (p.monuR ||= {}), old = R[k] || null, E = passages(c, H.i, n).map((t) => +t.toFixed(3)), t = E.at(-1); if (old && old.t <= t) return { neuf: false, old, t }; R[k] = { t, n: H.name, d, E, rep: c.rep || 0 }; p.t = d; return { neuf: true, old, t };
}
export const finiM = (c) => c.round >= c.places.length - 1 && c.players.every((_, i) => c.results[c.round]?.[i]);

// --- plusieurs peuvent attendre leur suite : un par monument
export const enCoursM = (p, id) => (p.chrono?.mon === id ? p.chrono : p.monus?.[id] || null);
// le chrono en cours est un monument inachevé : on le met de côté au lieu de le perdre. Vrai si c'est fait
export function rangerM(p) { const c = p.chrono; if (!c?.mon || finiM(c)) return false; c.d = Date.now(); (p.monus ||= {})[c.mon] = c; p.chrono = null; return true; }
export function sortirM(p, id) { if (p.chrono?.mon === id) return true; const c = p.monus?.[id]; if (!c) return false; mettreDeCote(p); p.chrono = c; delete p.monus[id]; return true; }
export const etapeDe = (c) => Math.min(c.round + 1, c.places.length);
export { roundTable };

// deux appareils : le meilleur temps de chaque monument
export const joindreM = (a = {}, b = {}) => { const o = { ...a }; for (const [k, r] of Object.entries(b)) if (!o[k] || r.t < o[k].t) o[k] = r; return o; };
const num = (v) => Number.isFinite(v) && v > 0;
export const cleanMonuR = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {}).filter(([k, r]) => k.split('|').length === 4 && r && num(r.t) && Array.isArray(r.E) && r.E.length && r.E.every(num)).map(([k, r]) => [k, { t: r.t, n: String(r.n || '').slice(0, 16), d: num(r.d) ? r.d : 0, E: r.E.slice(0, 40), rep: num(r.rep) ? Math.round(r.rep) : 0 }]));
export const cleanMonus = (o, bon) => Object.fromEntries(Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {}).filter(([k, c]) => c?.mon === k && bon(c)).slice(0, 12));
