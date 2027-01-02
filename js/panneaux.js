// Les panneaux de course, déplacés par le joueur : une disposition par caméra et par sens de l'écran.
// Une place se compte depuis le bord le plus proche (ou depuis le milieu), en part du petit côté : elle tient quand l'écran ou le contenu change.
import { clamp } from './util.js';
export const PANNEAUX = { pos: ['Position', '#hud .pos'], temps: ['Tour et temps', '#hud .lap'], cur: ['Chrono', '#h-cur'], ecarts: ['Écarts', '#h-gaps'], jauges: ['Boost, vie et vitesse', '#hud .bars'], plan: ['Plan', '#h-map'], btns: ['Pause et caméra', '#hud .btns'], argent: ['Argent', '#h-cash'], meteo: ['Météo', '#h-wx'], regles: ['Objectif', '#h-rules'], note: ['Notes', '#h-note'], etat: ['État de la voiture', '#h-deg'], profil: ['Profil de la route', '#h-prof'], infos: ['Nouvelles', '#feed'] };
// la pause doit rester sous la main : elle ne se cache pas, et garde une taille de doigt
export const FIXES = ['btns'], KMIN = 0.5, KMAX = 2, kMin = (k) => (FIXES.includes(k) ? 0.85 : KMIN);
export const SENS = ['paysage', 'portrait'], NB_CAM = 7;
const num = (v) => typeof v === 'number' && Number.isFinite(v), a4 = (v) => Math.round(v * 1e4) / 1e4;
export function cleanPanneau(k, b) { if (!PANNEAUX[k] || !b || typeof b !== 'object') return null; const r = { k: num(b.k) ? a4(clamp(b.k, kMin(k), KMAX)) : 1 }; if (['g', 'm', 'd'].includes(b.a) && ['h', 'b'].includes(b.v) && num(b.x) && num(b.y)) Object.assign(r, { a: b.a, v: b.v, x: a4(clamp(b.x, b.a === 'm' ? -1 : 0, 2)), y: a4(clamp(b.y, 0, 2)) }); if (b.c === true && !FIXES.includes(k)) r.c = true; return r.a || r.c || r.k !== 1 ? r : null; }
export function cleanPanneaux(o) { const R = {}; for (const s of SENS) for (let c = 0; c < NB_CAM; c++) { const L = o?.[s]?.[c]; if (!L || typeof L !== 'object') continue; const q = {}; for (const k in PANNEAUX) { const b = cleanPanneau(k, L[k]); if (b) q[k] = b; } if (Object.keys(q).length) (R[s] ||= {})[c] = q; } return R; }
// du rectangle vu à l'écran (x, y, w, h) à la place retenue, et le style qui l'y remet
export function ancrer(q, W, H, k = 1) { const m = Math.min(W, H), cx = q.x + q.w / 2, a = Math.abs(cx - W / 2) < W * 0.07 ? 'm' : cx < W / 2 ? 'g' : 'd', v = q.y + q.h / 2 < H / 2 ? 'h' : 'b'; return { k, a, v, x: a4((a === 'm' ? cx - W / 2 : a === 'g' ? q.x : W - q.x - q.w) / m), y: a4((v === 'h' ? q.y : H - q.y - q.h) / m) }; }
export function style(b, W, H) {
  const m = Math.min(W, H), R = {}; if (b.a) { const x = b.x * m, px = (v, M) => `${Math.round(clamp(v, 0, M * 0.5))}px`; Object.assign(R, { position: 'fixed', margin: '0', transform: 'none', left: b.a === 'g' ? px(x, W) : b.a === 'm' ? `${Math.round(W / 2 + clamp(x, -W * 0.1, W * 0.1))}px` : 'auto', right: b.a === 'd' ? px(x, W) : 'auto', top: b.v === 'h' ? px(b.y * m, H) : 'auto', bottom: b.v === 'b' ? px(b.y * m, H) : 'auto', translate: b.a === 'm' ? '-50% 0' : 'none', 'transform-origin': `${b.a === 'g' ? 'left' : b.a === 'd' ? 'right' : 'center'} ${b.v === 'h' ? 'top' : 'bottom'}` }); }
  if (b.k !== 1) R.scale = String(b.k); if (b.c) R.visibility = 'hidden'; return R;
}
export const PROPS = ['position', 'margin', 'transform', 'left', 'right', 'top', 'bottom', 'translate', 'transform-origin', 'scale', 'visibility'];
// déplacer sans sortir de l'écran ; près du milieu, le panneau s'y met
export function glisser(q, W, H, bord = 4) { let x = clamp(q.x, bord, Math.max(bord, W - q.w - bord)), y = clamp(q.y, bord, Math.max(bord, H - q.h - bord)); if (Math.abs(x + q.w / 2 - W / 2) < 9) x = (W - q.w) / 2; return { ...q, x, y }; }
export const touche = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
