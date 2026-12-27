// Cent temps à battre : sur chaque circuit, cent pilotes ont laissé un temps. On grimpe l'échelle avec n'importe quelle voiture :
// chaque temps est donné pour la tienne, d'après ce que le moniteur en tire ici. Ne dépend pas du navigateur.
import { rng, hashStr, clamp } from './util.js';

const PRE = ['Abel', 'Adèle', 'Aimé', 'Alba', 'Anouk', 'Basile', 'Berthe', 'Boris', 'Carmen', 'Célia', 'César', 'Clovis', 'Dalia', 'Denis', 'Dora', 'Edgar', 'Elsa', 'Émile', 'Fanny', 'Félix', 'Fatou', 'Gaston', 'Gilda', 'Hana', 'Hugo', 'Ida', 'Igor', 'Inès', 'Jules', 'Kenza', 'Léon', 'Lila', 'Marcel', 'Mina', 'Moussa', 'Nadia', 'Nils', 'Olga', 'Oscar', 'Paola', 'Pedro', 'Rémi', 'Rosa', 'Samir', 'Simone', 'Tara', 'Théo', 'Ursule', 'Victor', 'Wanda', 'Yann', 'Zoé'];
const NOM = ['Balise', 'Barillet', 'Bielle', 'Bougie', 'Boulon', 'Calandre', 'Carter', 'Chicane', 'Clavette', 'Courroie', 'Cric', 'Culbuteur', 'Delco', 'Dérive', 'Durit', 'Écrou', 'Embrayage', 'Essieu', 'Fourche', 'Gicleur', 'Goujon', 'Jante', 'Joint', 'Longeron', 'Manivelle', 'Moyeu', 'Pignon', 'Piston', 'Pompe', 'Poulie', 'Radiateur', 'Rivet', 'Rotule', 'Soupape', 'Tambour', 'Tarmac', 'Tôle', 'Triangle', 'Turbo', 'Vilebrequin', 'Virage', 'Zéro'];
export const PALIERS = [[75, 1500], [50, 3000], [25, 6000], [10, 12000], [3, 20000], [1, 40000]], N = 100, PREMIER = 0.978, DERNIER = 1.36;
// du dernier au premier, l'échelle se resserre : quelques dixièmes en haut, des secondes en bas
export const facteur = (r) => PREMIER + (DERNIER - PREMIER) * Math.pow((clamp(r, 1, N) - 1) / (N - 1), 1.42);
const memo = new Map();
export function noms(track) { if (memo.has(track)) return memo.get(track); const R = rng((hashStr('cent/' + track) >>> 0) || 1), vus = new Set(), L = []; while (L.length < N) { const n = `${PRE[(R() * PRE.length) | 0]} ${NOM[(R() * NOM.length) | 0]}`; if (!vus.has(n)) { vus.add(n); L.push(n); } } memo.set(track, L); return L; }
// `par` : le tour lancé du moniteur dans ta voiture
export const temps = (r, par) => Math.round(facteur(r) * par * 1000) / 1000;
// à quelle place entre un temps ; 101 : pas encore dans les cent
export function rang(t, par) { if (!(t > 0)) return N + 1; let a = 1, b = N + 1; while (a < b) { const m = (a + b) >> 1; if (t < temps(m, par)) b = m; else a = m + 1; } return a; }
// une fois entré, on pousse les autres d'un cran vers le bas
export const cible = (r) => (r > 1 ? r - 1 : null);
export function voisins(track, par, r, av = 4, ap = 2) { const L = noms(track), o = []; for (let i = Math.max(1, Math.min(r, N + 1) - av); i < r; i++) o.push({ r: i, n: L[i - 1], t: temps(i, par) }); if (r <= N) o.push({ r, moi: true }); for (let i = r; i <= Math.min(N, r + ap - 1); i++) if (i < N) o.push({ r: i + 1, n: L[i - 1], t: temps(i, par) }); return o; }
// inscrit un temps ; rend la nouvelle place, l'ancienne et ce que ça rapporte
export function inscrire(pro, track, t, par, car) {
  const C = (pro.cent ||= {}), e = C[track], old = e?.r ?? N + 1, r = rang(t, par), out = { r, old, gain: 0, paliers: [], mieux: r < old || (r === old && r === 1 && t / par < (e?.f ?? 9)) }; if (!out.mieux) return out; const pris = new Set(e?.p || []); for (const [q, g] of PALIERS) if (r <= q && !pris.has(q)) { pris.add(q); out.paliers.push(q); out.gain += g; } C[track] = { r, f: Math.round((t / par) * 1e5) / 1e5, t: Math.round(t * 1000) / 1000, car, p: [...pris] }; return out;
}
export const cleanCent = (o, lieu) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, e]) => lieu(k) && Number.isInteger(e?.r) && e.r >= 1 && e.r <= N).map(([k, e]) => [k, { r: e.r, f: clamp(+e.f || 1.4, 0.3, 2), t: Math.max(0, +e.t || 0), car: String(e.car || '').slice(0, 24), p: (Array.isArray(e.p) ? e.p : []).filter((q) => PALIERS.some((z) => z[0] === q)) }]));
export const total = (pro) => { const L = Object.values(pro.cent || {}); return { n: L.length, haut: L.filter((e) => e.r === 1).length, dix: L.filter((e) => e.r <= 10).length }; };
export const joindreCent = (a = {}, b = {}) => { const o = { ...b }; for (const [k, e] of Object.entries(a)) if (!o[k] || e.r <= o[k].r) o[k] = e; return o; };
