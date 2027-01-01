// Plusieurs compétitions peuvent attendre leur suite. Celle qu'on joue est dans p.chrono (contre la montre) ou p.coupe (les autres épreuves) ;
// celles qu'on a laissées sont dans p.attente, la plus récente d'abord. Un monument garde sa propre étagère (monument.js). Logique pure.
import { finiM, rangerM } from './monument.js';

export const MAX_ATT = 24;
const gar = (c) => (c?.jeu ? 'coupe' : 'chrono');
export const idA = (c) => `${c.jeu ? 'j' : 'c'}${c.seed}`;
export const finieA = (c) => (c.tn ? c.tn.v !== null : finiM(c));
// plus de place pour celle qu'on laisserait en en commençant une autre : rien n'est jamais effacé sans le dire
export const pleine = (p, k = 'chrono') => !!p[k] && !p[k].mon && !finieA(p[k]) && (p.attente || []).length >= MAX_ATT;
// la partie en cours laisse la place : inachevée, elle attend ; finie, rien n'est gardé. Vrai si elle attend
export function mettreDeCote(p, k = 'chrono', d = Date.now()) {
  const c = p[k]; if (!c) return false; if (c.mon) return rangerM(p); if (finieA(c)) return false; c.d = d; p.attente = [c, ...(p.attente || []).filter((q) => idA(q) !== idA(c))]; p[k] = null; return true;
}
// elle revient au premier plan ; celle qu'on quitte prend sa place dans la file
export function reprendreA(p, id, d = Date.now()) { const c = (p.attente || []).find((q) => idA(q) === id); if (!c) return false; const k = gar(c); p.attente = p.attente.filter((q) => q !== c); mettreDeCote(p, k, d); p[k] = c; return true; }
export function effacerA(p, id, d = Date.now()) { const c = (p.attente || []).find((q) => idA(q) === id); if (!c) return null; p.attente = p.attente.filter((q) => q !== c); noterFin(p, c, d); return c; }
// un autre appareil a peut-être encore cette partie en attente : on retient qu'elle est finie
export const noterFin = (p, c, d = Date.now()) => { if (c?.d) (p.gone ||= {})['a' + idA(c)] = d; };
// tout ce qu'on peut reprendre, la partie en cours devant
export const enCoursA = (p, k = 'chrono') => [...(p[k] && !finieA(p[k]) ? [p[k]] : []), ...[...(p.attente || []).filter((c) => gar(c) === k), ...(k === 'chrono' ? Object.values(p.monus || {}) : [])].sort((a, b) => (b.d || 0) - (a.d || 0))];
export const engageeA = (p, car) => [...(p.attente || []), ...Object.values(p.monus || {})].some((c) => (c.jeu ? c.jeu.car : c.car) === car);

// relecture d'une sauvegarde : `chrono` et `coupe` disent si une partie tient debout
export function cleanAttente(o, chrono, coupe) { const vus = new Set(); return (Array.isArray(o) ? o : []).filter((c) => c && Number.isFinite(c.seed) && !c.mon && (c.jeu ? coupe(c) : chrono(c)) && !finieA(c) && !vus.has(idA(c)) && vus.add(idA(c))).map((c) => { c.d = Number.isFinite(c.d) ? c.d : 1; return c; }).sort((a, b) => b.d - a.d).slice(0, 4 * MAX_ATT); }
// deux appareils : toutes les parties, chacune dans son état le plus récent, sauf celles qu'on a finies ou effacées depuis
export function joindreA(n, o, gone = {}) { const M = new Map(), la = new Set([n.chrono, n.coupe].filter(Boolean).map(idA)); for (const c of [...(n.attente || []), ...(o.attente || [])]) { const k = idA(c), q = M.get(k); if (la.has(k) || gone['a' + k] >= (c.d || 0)) continue; if (!q || (c.d || 0) > (q.d || 0)) M.set(k, c); } return [...M.values()]; }
