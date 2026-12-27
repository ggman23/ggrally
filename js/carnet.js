// Le carnet de bord : une voiture du garage prend de l'expérience à force de rouler. Dix niveaux, cinq talents à choisir,
// et le souvenir de ce qu'on a fait ensemble. Tout est rangé dans la voiture, sous `vie`.
import { placeById } from './data/places.js';

export const PALIERS = [0, 120, 300, 560, 900, 1350, 1950, 2700, 3600, 4700], NMAX = PALIERS.length;
// à deux, quatre, six, huit et dix : un talent sur deux, pour de bon
export const TALENTS = [
  { n: 2, c: [{ nom: 'Départs nerveux', t: 'reprises +3\u00a0%', k: { a: 1.03 } }, { nom: 'Boîte rodée', t: 'pointe +1\u00a0%', k: { v: 1.01 } }] },
  { n: 4, c: [{ nom: 'Pneus apprivoisés', t: 'tenue +1,5\u00a0%', k: { g: 1.015 } }, { nom: 'Freins fidèles', t: 'freins +6\u00a0%', k: { b: 1.06 } }] },
  { n: 6, c: [{ nom: 'Peau tannée', t: 'solidité +12\u00a0%', k: { hp: 1.12 } }, { nom: 'Goût de la terre', t: 'hors-piste +12\u00a0%', k: { off: 0.12 } }] },
  { n: 8, c: [{ nom: 'Souffle long', t: 'boost +20\u00a0%', k: { nit: 1.2 } }, { nom: 'Cure de minceur', t: 'reprises +2\u00a0%, freins +2\u00a0%', k: { a: 1.02, b: 1.02 } }] },
  { n: 10, c: [{ nom: 'Moteur qui chante', t: 'pointe +1\u00a0%, reprises +2\u00a0%', k: { v: 1.01, a: 1.02 } }, { nom: 'Elle te connaît', t: 'tenue +1,5\u00a0%, freins +3\u00a0%', k: { g: 1.015, b: 1.03 } }] },
];
export const neuve = () => ({ x: 0, km: 0, n: 0, v: 0, p: 0, vm: 0, li: [], tal: [], j: [] });
export const niveauX = (x) => { let n = 1; while (n < NMAX && x >= PALIERS[n]) n++; return n; };
export const niveauDe = (c) => niveauX(c.vie?.x || 0);
export const part = (x) => { const n = niveauX(x); return n >= NMAX ? 1 : (x - PALIERS[n - 1]) / (PALIERS[n] - PALIERS[n - 1]); };
// les talents qui attendent un choix
export const aChoisir = (c) => TALENTS.map((t, i) => i).filter((i) => niveauDe(c) >= TALENTS[i].n && !Number.isInteger(c.vie?.tal?.[i]));
export function choisir(c, i, k) { const v = (c.vie ||= neuve()); if (!TALENTS[i] || (k !== 0 && k !== 1) || !aChoisir(c).includes(i)) return false; v.tal[i] = k; souvenir(v, 'tal', '', `${i}${k}`); c.t = Date.now(); return true; }
// ce que les talents changent à la conduite
export function effets(c) { const o = { v: 1, a: 1, g: 1, b: 1, hp: 1, nit: 1, off: 0 }; (c.vie?.tal || []).forEach((k, i) => { const e = Number.isInteger(k) && TALENTS[i]?.n <= niveauDe(c) ? TALENTS[i].c[k]?.k : null; for (const [q, v] of Object.entries(e || {})) if (q === 'off') o.off += v; else o[q] *= v; }); return o; }

const MAXJ = 40, base = (l) => String(l || '').replace(/~.*$/, '');
function souvenir(v, k, l = '', x = 0) { v.j.push([Math.round(Date.now() / 1000), k, l, x]); if (v.j.length > MAXJ) { const i = v.j.findIndex((e) => e[1] === 'v'); v.j.splice(i >= 0 ? i : 1, 1); } }
// une partie vient de finir : f = { mode, lieu, pos, gagne, fini, medaille, meteo, heure }, w = le témoin, vmax en km/h
export function gagner(c, f, w = null, vmax = 0) {
  const v = (c.vie ||= neuve()), n0 = niveauX(v.x), L = [], plus = (n, q) => { q = Math.round(q); if (q > 0) L.push([n, q]); }, km = (w?.km || 0) / 1000, l = base(f.lieu), neuf = l && placeById(l) && !v.li.includes(l), av = v.km;
  if (km < 0.15 && !f.fini) return null; plus(`${km.toFixed(1).replace('.', ',')} km`, Math.min(160, km * 11)); if (f.fini) plus('Arrivée', 12); if (f.gagne) plus('Victoire', 45); else if (f.pos > 0 && f.pos <= 3) plus('Podium', 20); if (f.medaille >= 0 && f.medaille < 3) plus('Médaille', [32, 20, 10][f.medaille]);
  if (f.fini && w?.propre && w.t > 25) plus('Pas une égratignure', 18); if (['pluie', 'averses', 'tempete'].includes(f.meteo)) plus('Sous la pluie', 10); if (f.heure === 'nuit') plus('De nuit', 10); if (neuf && f.fini) plus('Nouveau lieu', 22);
  v.km = Math.round((v.km + km) * 100) / 100; if (!v.n) souvenir(v, 'un', l); v.n++; if (f.gagne) { v.v++; souvenir(v, v.v === 1 ? 'v1' : 'v', l, v.v); } if (f.pos > 0 && f.pos <= 3) v.p++; if (neuf && f.fini) { v.li.push(l); if (v.li.length > 160) v.li.shift(); }
  if (vmax > v.vm + 0.5) { if (v.vm && Math.floor(vmax / 50) > Math.floor(v.vm / 50)) souvenir(v, 'vm', l, Math.floor(vmax / 50) * 50); v.vm = Math.round(vmax); } for (const s of [50, 100, 250, 500, 1000, 2500]) if (av < s && v.km >= s) souvenir(v, 'km', l, s);
  const gain = L.reduce((s, e) => s + e[1], 0); v.x += gain; const n1 = niveauX(v.x); for (let n = n0 + 1; n <= n1; n++) souvenir(v, 'niv', '', n); c.t = Date.now(); return { gain, L, n0, n1, x: v.x, choix: aChoisir(c).length };
}
export function raconter([, k, l, x]) {
  const ou = l && placeById(l) ? placeById(l).name : 'quelque part'; switch (k) {
    case 'un': return `Première sortie ensemble : ${ou}`; case 'v1': return `Première victoire : ${ou}`; case 'v': return `Victoire à ${ou}, la ${x}e`; case 'vm': return `Les ${x} km/h dépassés : ${ou}`; case 'km': return `${x} kilomètres au compteur`; case 'niv': return `Niveau ${x}`;
    case 'tal': return `Talent choisi : ${TALENTS[+String(x)[0]]?.c[+String(x)[1]]?.nom || ''}`; default: return '';
  }
}
const num = (v, d = 0) => (Number.isFinite(v) && v >= 0 ? v : d);
export function cleanVie(v) {
  if (!v || typeof v !== 'object') return neuve(); const x = Math.min(999999, Math.round(num(v.x))), n = niveauX(x), tal = []; TALENTS.forEach((t, i) => { const k = v.tal?.[i]; if (n >= t.n && (k === 0 || k === 1)) tal[i] = k; }); for (let i = 0; i < tal.length; i++) if (tal[i] === undefined) tal[i] = null;
  return { x, km: num(v.km), n: num(v.n) | 0, v: num(v.v) | 0, p: num(v.p) | 0, vm: Math.round(num(v.vm)), li: [...new Set((Array.isArray(v.li) ? v.li : []).filter((l) => typeof l === 'string' && placeById(l)))].slice(-160), tal, j: (Array.isArray(v.j) ? v.j : []).filter((e) => Array.isArray(e) && num(e[0]) && ['un', 'v1', 'v', 'vm', 'km', 'niv', 'tal'].includes(e[1])).slice(-MAXJ).map((e) => [e[0], e[1], String(e[2] || '').slice(0, 40), e[1] === 'tal' ? (/^[0-4][01]$/.test(e[3]) ? e[3] : '00') : num(e[3])]) };
}
