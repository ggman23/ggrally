// Place et taille des boutons tactiles, choisies par le joueur. Une place se compte depuis le bord le plus proche,
// en part du petit côté de l'écran : le réglage tient quand l'écran change de taille.
import { clamp } from './util.js';
export const BOUTONS = { l: ['Tourner à gauche', 96], r: ['Tourner à droite', 96], gas: ['Accélérer', 102], brake: ['Freiner', 76], fire: ['Tirer', 84], turbo: ['Nitro', 74], mine: ['Arme spéciale', 62] };
export const PETIT = 0.6, GRAND = 1.9;
export const sensDe = (W, H) => (W >= H ? 'paysage' : 'portrait');
const num = (v) => typeof v === 'number' && Number.isFinite(v);
export function cleanTouches(o) { const R = {}; for (const s of ['paysage', 'portrait']) { const L = o?.[s]; if (!L || typeof L !== 'object') continue; const q = {}; for (const k in BOUTONS) { const b = L[k]; if (!b || !num(b.x) || !num(b.y) || !num(b.k)) break; q[k] = { d: b.d ? 1 : 0, x: clamp(b.x, 0, 3), y: clamp(b.y, 0, 3), k: clamp(b.k, PETIT, GRAND) }; } if (Object.keys(q).length === Object.keys(BOUTONS).length) R[s] = q; } return R; }
// place enregistrée → centre et diamètre à l'écran, jamais dehors
export function placer(L, W, H) { const m = Math.min(W, H), R = {}; for (const k in BOUTONS) { const b = L[k], d = Math.round(BOUTONS[k][1] * b.k), x = b.x * m; R[k] = borner({ x: b.d ? W - x : x, y: H - b.y * m, d }, W, H); } return R; }
export function borner(q, W, H) { const r = q.d / 2 + 2; return { ...q, x: clamp(q.x, r, W - r), y: clamp(q.y, r, H - r) }; }
export function relever(P, W, H) { const m = Math.min(W, H), R = {}, a = (v) => Math.round(v * 1e4) / 1e4; for (const k in BOUTONS) { const q = P[k], d = q.x > W / 2 ? 1 : 0; R[k] = { d, x: a((d ? W - q.x : q.x) / m), y: a((H - q.y) / m), k: a(clamp(q.d / BOUTONS[k][1], PETIT, GRAND)) }; } return R; }
export function tailler(P, k, f, W, H) { const b = BOUTONS[k][1], d = clamp(Math.round(P[k].d * f), Math.round(b * PETIT), Math.round(b * GRAND)); P[k] = borner({ ...P[k], d }, W, H); return d; }
// les boutons qui se marchent dessus
export function chevauche(P) { const K = Object.keys(P), R = new Set(); for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) { const a = P[K[i]], b = P[K[j]]; if (Math.hypot(a.x - b.x, a.y - b.y) < (a.d + b.d) * 0.46) { R.add(K[i]); R.add(K[j]); } } return [...R]; }
// gauche et droite côte à côte : le pouce glisse de l'une à l'autre ; écartées, ce sont deux boutons comme les autres
export const enPaire = (l, r) => Math.abs((l.top + l.bottom) / 2 - (r.top + r.bottom) / 2) < Math.max(l.height, r.height) * 0.7 && r.left - l.right < Math.max(l.width, r.width) * 0.8 && r.left > l.left;
