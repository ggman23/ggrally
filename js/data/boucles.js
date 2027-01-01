// Les circuits dans les rues : des boucles fermées par des barrières, au milieu des vraies villes de js/data/villes/.
// Le tracé et la largeur viennent de rues.js ; le décor est celui de la ville elle-même.
import { TRACES } from './rues.js';
import { villeById } from './ville.js';
import { hashStr } from '../util.js';

const nombres = (s) => s.split(' ').map(Number);
// l'axe, en mètres, et la demi-largeur à chaque point : lus à la première demande seulement
function lire(d, t) { let c = null; const de = () => { if (c) return c; const v = nombres(t.P), raw = []; let x = 0, y = 0; for (let i = 0; i < v.length; i += 2) raw.push([(x += v[i]) / 10, (y += v[i + 1]) / 10]); return (c = { raw, lw: nombres(t.L).map((q) => q / 10), alt: t.Z ? nombres(t.Z).map(((z) => (q) => (z += q) / 10)(0)) : null }); }; for (const k of ['raw', 'lw', 'alt']) Object.defineProperty(d, k, { enumerable: true, get: () => de()[k] }); return d; }
const liste = (L) => (L.length < 2 ? L[0] : `${L.slice(0, -1).join(', ')} et ${L[L.length - 1]}`);
export const idRue = (ville, t) => `r-${ville}${t === 2 ? '2' : ''}`;
export const BOUCLES = TRACES.map((t) => {
  const v = villeById(t.v), km = Math.round(t.m / 100) / 10, par = t.par.filter((n) => !t.par.some((q) => n !== q && n.startsWith(q + ','))), quoi = t.t === 1 ? 'petit circuit' : t.t === 2 ? 'grand circuit' : 'circuit des rues';
  return lire({ id: idRue(t.v, t.t), name: `${v.court || v.name}, ${quoi}`, pays: v.monde ? v.pays : 'France', km, cat: 'rue', big: true, rue: true, cite: t.v, region: v.region || 'france', theme: 'commune', climat: v.climat, style: 'ville', run: 'bitume', surf: 'bitume', hw: 5.2, laps: 3, tier: 1, seed: (hashStr('rue/' + t.v + t.t) >>> 0) % 99991, vir: t.vir,
    blurb: par.length ? `${t.vir} virages entre les façades. On passe par : ${liste(par)}.` : `${t.vir} virages entre les façades, dans les vraies rues.` }, t);
});
