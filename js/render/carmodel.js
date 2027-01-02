// Carrosseries générées : coque lissée, habitacle, roues, armes, blindage.
// Repère : +x vers l'avant, +y vers le haut, z vers la droite du pilote.
import * as THREE from '../../vendor/three.module.js';
import { clamp, lerp, smooth, rng } from '../util.js';
import { cv, tex, shade, hex, rgb } from './textures.js';
import { Mesher, mat, boxGeo, cylGeo, FIN } from './geom.js';
import { lit } from './lit.js';
import { apte, coque, pieceMat, roueFine, genreDe } from './vrai.pieces.js';
import { buildFormula } from './formula.js';
import { ODD, oddTrim, isBike, buildOdd, gyro } from './odd.js';
import { ZONES_E } from './engins.js';
import { PLUS, motifPlus, autocollants, neon } from './deco.js';
import { BODY_R, LIVREES, equiper, livreeReelle } from './reelles.js';
import { MOTEURS } from '../data/pieces.js';

// interpolation lisse d'une liste [u, valeur]
const curve = (pts) => (u) => {
  if (u <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; const t = (u - a) / (b - a); return lerp(va, vb, t * t * (3 - 2 * t)); }
  return pts[pts.length - 1][1];
};
// u : 0 arrière → 1 avant. Hauteurs en unités, largeurs relatives.
export const BODY = {
  hatch: { n: 6, sill: 0.26, sh: [[0, 0.8], [0.1, 0.92], [0.6, 0.9], [0.86, 0.76], [1, 0.56]], crown: [[0, 0.03], [0.5, 0.05], [1, 0.05]], ax: [0.17, 0.83], wr: 0.33, ww: 0.25, waist: 0.96, cab: { b: [0.03, 0.72], r: [0.12, 0.52], h: 1.44, wb: 0.86, wr: 0.7 }, tail: 'wing0' },
  rally: { n: 6.5, sill: 0.25, sh: [[0, 0.78], [0.12, 0.86], [0.6, 0.8], [0.88, 0.66], [1, 0.46]], crown: [[0, 0.02], [0.7, 0.07], [1, 0.05]], ax: [0.18, 0.81], wr: 0.35, ww: 0.29, waist: 0.93, flare: 0.07, cab: { b: [0.1, 0.68], r: [0.22, 0.47], h: 1.3, wb: 0.82, wr: 0.64 }, tail: 'wing1', scoop: 1 },
  pickup: { n: 9, sill: 0.42, sh: [[0, 1.02], [0.44, 1.02], [0.7, 1.04], [0.94, 0.98], [1, 0.72]], crown: [[0, 0.0], [0.45, 0.0], [0.75, 0.07], [1, 0.05]], ax: [0.19, 0.8], wr: 0.44, ww: 0.36, waist: 0.97, flare: 0.05, cab: { b: [0.42, 0.74], r: [0.46, 0.65], h: 1.72, wb: 0.86, wr: 0.76 }, bed: [0.04, 0.4], tail: 'bar' },
  muscle: { n: 7, sill: 0.25, sh: [[0, 0.8], [0.14, 0.88], [0.5, 0.8], [0.9, 0.74], [1, 0.52]], crown: [[0, 0.03], [0.55, 0.03], [0.75, 0.1], [1, 0.06]], ax: [0.18, 0.8], wr: 0.37, ww: 0.34, waist: 0.92, flare: 0.05, cab: { b: [0.13, 0.57], r: [0.25, 0.4], h: 1.24, wb: 0.8, wr: 0.62 }, tail: 'lip', blower: 1 },
  super: { n: 4.4, sill: 0.18, sh: [[0, 0.78], [0.2, 0.84], [0.5, 0.68], [0.82, 0.6], [1, 0.28]], crown: [[0, 0.04], [0.5, 0.06], [0.8, 0.0], [1, 0.05]], fender: 0.13, ax: [0.19, 0.8], wr: 0.36, ww: 0.36, waist: 0.88, flare: 0.05, cab: { b: [0.2, 0.74], r: [0.38, 0.52], h: 1.12, wb: 0.74, wr: 0.5 }, tail: 'wing2', louvers: 1 },
  proto: { n: 4.8, sill: 0.2, sh: [[0, 0.74], [0.2, 0.86], [0.5, 0.62], [0.82, 0.68], [1, 0.26]], crown: [[0, 0.1], [0.5, 0.18], [0.8, 0.06], [1, 0.08]], fender: 0.24, ax: [0.18, 0.79], wr: 0.42, ww: 0.42, waist: 0.8, flare: 0.05, cab: { b: [0.28, 0.72], r: [0.42, 0.55], h: 1.22, wb: 0.5, wr: 0.34 }, tail: 'wing3', louvers: 1 },
  // --- disciplines sans armes
  city: { n: 6.5, sill: 0.24, sh: [[0, 0.74], [0.07, 0.92], [0.62, 0.92], [0.9, 0.79], [1, 0.56]], crown: [[0, 0.03], [0.6, 0.05], [1, 0.05]], ax: [0.16, 0.82], wr: 0.32, ww: 0.22, waist: 0.96, flare: 0.04, cab: { b: [0.02, 0.77], r: [0.09, 0.52], h: 1.47, wb: 0.87, wr: 0.73 }, tail: 'hatchlip' },
  suv: { n: 7, sill: 0.36, sh: [[0, 0.82], [0.06, 1.08], [0.62, 1.08], [0.9, 0.99], [1, 0.7]], crown: [[0, 0.02], [0.6, 0.05], [1, 0.05]], ax: [0.17, 0.82], wr: 0.4, ww: 0.27, waist: 0.96, flare: 0.05, cab: { b: [0.02, 0.76], r: [0.07, 0.55], h: 1.74, wb: 0.88, wr: 0.77 }, tail: 'rails', clad: 1 },
  sedan: { n: 7.5, sill: 0.24, sh: [[0, 0.76], [0.06, 0.9], [0.6, 0.88], [0.9, 0.76], [1, 0.52]], crown: [[0, 0.03], [0.6, 0.05], [1, 0.05]], ax: [0.18, 0.81], wr: 0.34, ww: 0.25, waist: 0.96, flare: 0.03, cab: { b: [0.14, 0.7], r: [0.27, 0.53], h: 1.38, wb: 0.84, wr: 0.68 }, tail: 'none' },
  deuche: { n: 5, sill: 0.34, sh: [[0, 0.5], [0.08, 0.84], [0.5, 0.9], [0.8, 0.92], [0.95, 0.8], [1, 0.52]], crown: [[0, 0.05], [0.6, 0.06], [0.85, 0.14], [1, 0.08]], fender: 0.05, ax: [0.15, 0.85], wr: 0.32, ww: 0.16, waist: 0.86, flare: 0.13, cab: { b: [0.03, 0.72], r: [0.22, 0.56], h: 1.56, wb: 0.8, wr: 0.66 }, tail: 'none', round: 1 },
  van: { n: 9, sill: 0.32, sh: [[0, 1.16], [0.7, 1.16], [0.9, 1.0], [1, 0.72]], crown: [[0, 0.01], [0.7, 0.03], [1, 0.05]], ax: [0.17, 0.82], wr: 0.36, ww: 0.25, waist: 0.98, flare: 0.03, cab: { b: [0.004, 0.86], r: [0.01, 0.68], h: 2.3, wb: 0.96, wr: 0.88 }, tail: 'none', blank: [[0, 0.33], [0.67, 1]] },
  truck: { n: 11, sill: 0.5, sh: [[0, 0.98], [0.44, 0.98], [0.5, 1.42], [0.94, 1.42], [1, 1.1]], crown: [[0, 0], [0.5, 0], [0.9, 0.02], [1, 0.02]], ax: [0.18, 0.8], wr: 0.53, ww: 0.5, waist: 0.98, flare: 0.03, cab: { b: [0.5, 0.985], r: [0.53, 0.93], h: 2.62, wb: 0.96, wr: 0.88 }, bed: [0.02, 0.44], tail: 'truck', blank: [[0, 0.2], [0.8, 1]] },
  fire: { n: 11, sill: 0.5, sh: [[0, 1.1], [0.6, 1.1], [0.66, 1.42], [0.95, 1.42], [1, 1.1]], crown: [[0, 0], [1, 0.02]], ax: [0.2, 0.83], wr: 0.52, ww: 0.42, waist: 0.98, flare: 0.02, cab: { b: [0.64, 0.988], r: [0.66, 0.94], h: 2.5, wb: 0.96, wr: 0.9 }, tail: 'fire', blank: [[0, 0.2], [0.8, 1]] },
  rtruck: { n: 11, sill: 0.72, sh: [[0, 1.3], [0.55, 1.3], [0.6, 1.66], [0.95, 1.66], [1, 1.3]], crown: [[0, 0], [1, 0.02]], ax: [0.19, 0.82], wr: 0.66, ww: 0.42, waist: 0.96, flare: 0.05, cab: { b: [0.6, 0.985], r: [0.62, 0.93], h: 2.9, wb: 0.95, wr: 0.88 }, tail: 'rtruck', blank: [[0, 0.2], [0.8, 1]] },
  gt: { n: 5.5, sill: 0.16, sh: [[0, 0.72], [0.12, 0.88], [0.48, 0.78], [0.86, 0.68], [1, 0.36]], crown: [[0, 0.03], [0.5, 0.04], [0.76, 0.09], [1, 0.04]], fender: 0.05, ax: [0.18, 0.8], wr: 0.35, ww: 0.34, waist: 0.9, flare: 0.07, cab: { b: [0.12, 0.6], r: [0.25, 0.43], h: 1.17, wb: 0.79, wr: 0.6 }, tail: 'gtwing' },
  gt9: { n: 5, sill: 0.17, sh: [[0, 0.58], [0.14, 0.82], [0.5, 0.76], [0.82, 0.72], [1, 0.36]], crown: [[0, 0.05], [0.4, 0.06], [0.8, 0.02], [1, 0.05]], fender: 0.09, ax: [0.17, 0.81], wr: 0.35, ww: 0.34, waist: 0.88, flare: 0.08, cab: { b: [0.05, 0.73], r: [0.32, 0.54], h: 1.22, wb: 0.76, wr: 0.57 }, tail: 'gtwing', louvers: 1, round: 1 },
  lmp: { n: 5, sill: 0.13, sh: [[0, 0.52], [0.14, 0.64], [0.5, 0.48], [0.8, 0.54], [1, 0.18]], crown: [[0, 0.1], [0.5, 0.2], [0.8, 0.04], [1, 0.05]], fender: 0.24, ax: [0.18, 0.8], wr: 0.36, ww: 0.34, waist: 0.84, flare: 0.04, cab: { b: [0.32, 0.72], r: [0.45, 0.57], h: 1.06, wb: 0.48, wr: 0.32 }, tail: 'lmp', louvers: 1 },
  groupc: { n: 5.5, sill: 0.13, sh: [[0, 0.62], [0.24, 0.66], [0.55, 0.52], [0.8, 0.56], [1, 0.16]], crown: [[0, 0.04], [0.4, 0.12], [0.8, 0.03], [1, 0.05]], fender: 0.14, ax: [0.23, 0.79], wr: 0.35, ww: 0.34, waist: 0.92, flare: 0.02, cab: { b: [0.3, 0.72], r: [0.42, 0.56], h: 1.04, wb: 0.62, wr: 0.44 }, tail: 'groupc', louvers: 1 },
  wrc: { n: 6.5, sill: 0.25, sh: [[0, 0.8], [0.08, 0.92], [0.62, 0.9], [0.88, 0.74], [1, 0.48]], crown: [[0, 0.02], [0.7, 0.06], [1, 0.05]], fender: 0.05, ax: [0.17, 0.82], wr: 0.36, ww: 0.29, waist: 0.88, flare: 0.13, cab: { b: [0.05, 0.74], r: [0.14, 0.5], h: 1.4, wb: 0.82, wr: 0.66 }, tail: 'wrc', scoop: 1 },
  groupb: { n: 9, sill: 0.26, sh: [[0, 0.82], [0.06, 0.94], [0.6, 0.9], [0.92, 0.78], [1, 0.54]], crown: [[0, 0.02], [0.7, 0.05], [1, 0.03]], ax: [0.18, 0.8], wr: 0.36, ww: 0.32, waist: 0.86, flare: 0.15, cab: { b: [0.07, 0.7], r: [0.17, 0.5], h: 1.34, wb: 0.82, wr: 0.66 }, tail: 'groupb', louvers: 1 },
  berlinette: { n: 4.2, sill: 0.2, sh: [[0, 0.5], [0.16, 0.74], [0.5, 0.68], [0.84, 0.6], [1, 0.3]], crown: [[0, 0.06], [0.5, 0.05], [0.8, 0.06], [1, 0.06]], fender: 0.09, ax: [0.18, 0.81], wr: 0.32, ww: 0.24, waist: 0.88, flare: 0.07, cab: { b: [0.12, 0.66], r: [0.3, 0.47], h: 1.12, wb: 0.76, wr: 0.56 }, tail: 'fogs', round: 1 },
  buggy: { n: 5, sill: 0.56, sh: [[0, 0.86], [0.2, 1.02], [0.55, 1.0], [0.86, 0.94], [1, 0.62]], crown: [[0, 0.04], [0.8, 0.08], [1, 0.05]], ax: [0.15, 0.84], wr: 0.52, ww: 0.42, waist: 0.66, flare: 0, cab: { b: [0.24, 0.68], r: [0.32, 0.54], h: 1.72, wb: 0.6, wr: 0.5 }, tail: 'buggy', arms: 1 },
  raid: { n: 8, sill: 0.54, sh: [[0, 1.08], [0.5, 1.14], [0.9, 1.08], [1, 0.82]], crown: [[0, 0.02], [0.8, 0.06], [1, 0.04]], ax: [0.17, 0.83], wr: 0.5, ww: 0.36, waist: 0.88, flare: 0.1, cab: { b: [0.2, 0.74], r: [0.26, 0.58], h: 1.88, wb: 0.84, wr: 0.7 }, tail: 'raid', scoop: 1 },
  tow: { n: 10, sill: 0.46, sh: [[0, 0.98], [0.5, 0.98], [0.75, 1.22], [0.95, 1.14], [1, 0.8]], crown: [[0, 0], [0.55, 0], [0.8, 0.08], [1, 0.05]], ax: [0.17, 0.81], wr: 0.5, ww: 0.5, waist: 0.98, flare: 0.04, cab: { b: [0.47, 0.77], r: [0.5, 0.68], h: 2.02, wb: 0.9, wr: 0.8 }, bed: [0.03, 0.44], tail: 'tow' }, ...BODY_R,
};

// --- peinture ---------------------------------------------------------------
const AT = 1024, TOP = 512, SIDE = [512, 192], CAB = [704, 128], ENDS = [832, 192];
export function pattern(g, kind, c2, w, h, B) { // motif de livrée dans un repère [0..w]×[0..h], avant à droite
  if (motifPlus(g, kind, c2, w, h) || livreeReelle(g, kind, c2, w, h, false, B)) return; g.fillStyle = c2;
  if (kind === 'bandes') { g.fillRect(0, h * 0.37, w, h * 0.085); g.fillRect(0, h * 0.545, w, h * 0.085); g.fillRect(0, h * 0.475, w, h * 0.05); }
  else if (kind === 'fleche') { for (let i = 0; i < 3; i++) { const x = w * (0.3 + i * 0.2); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w * 0.09, 0); g.lineTo(x + w * 0.25, h / 2); g.lineTo(x + w * 0.09, h); g.lineTo(x, h); g.lineTo(x + w * 0.16, h / 2); g.fill(); } }
  else if (kind === 'eclair') { g.beginPath(); g.moveTo(0, h * 0.62); g.lineTo(w * 0.42, h * 0.3); g.lineTo(w * 0.4, h * 0.52); g.lineTo(w, h * 0.4); g.lineTo(w * 0.52, h * 0.78); g.lineTo(w * 0.55, h * 0.58); g.closePath(); g.fill(); }
  else if (kind === 'damier') { const s = h / 8; for (let y = 0; y < 8; y++) for (let x = 0; x < 7; x++) if ((x + y) % 2) g.fillRect(x * s, y * s, s, s); g.fillRect(7 * s, 0, s * 0.35, h); }
  else if (kind === 'cible') { for (let i = 0; i < 4; i++) { g.lineWidth = h * 0.05; g.strokeStyle = c2; g.beginPath(); g.arc(w * 0.82, h / 2, h * (0.08 + i * 0.12), 0, 7); g.stroke(); } g.fillRect(0, h * 0.46, w * 0.55, h * 0.08); }
  else if (kind === 'croix') { g.fillRect(w * 0.7, 0, h * 0.16, h); g.fillRect(0, h * 0.42, w, h * 0.16); }
  else { g.fillRect(0, 0, w * 0.26, h); g.fillRect(w * 0.9, 0, w * 0.1, h); }
}
function motifFlanc(g, pat, c2, w, h, B) { // la même livrée, sur un flanc de w × h
  g.fillStyle = c2; if (PLUS.includes(pat) || LIVREES.includes(pat)) { if (!livreeReelle(g, pat, c2, w, h, true, B)) motifPlus(g, pat, c2, w, h, true); } else if (pat === 'bandes' || pat === 'croix') g.fillRect(0, h * 0.34, w, h * 0.14); else if (pat === 'eclair' || pat === 'fleche') { g.beginPath(); g.moveTo(0, h * 0.7); g.lineTo(w * 0.6, h * 0.26); g.lineTo(w * 0.56, h * 0.5); g.lineTo(w, h * 0.34); g.lineTo(w * 0.5, h * 0.82); g.lineTo(w * 0.53, h * 0.58); g.fill(); } else for (let i = 0; i < 12; i++) g.fillRect(i * w * 0.043, h * (i % 2 ? 0.3 : 0.45), w * 0.043, h * 0.15);
}
const HALF = 1.12; // demi-largeur (relative) couverte par la vue de dessus
function paintAtlas(B, col, c2, pat, num, plaque) {
  const c = cv(AT), e = cv(AT / 2), g = c.getContext('2d'), E = e.getContext('2d'), R = rng(num * 97 + 5);
  E.scale(0.5, 0.5); E.fillStyle = '#000'; E.fillRect(0, 0, AT, AT);
  const X = (u) => u * AT, Y = (q) => TOP / 2 + (q / HALF) * (TOP / 2);
  g.fillStyle = col; g.fillRect(0, 0, AT, AT);
  // dessus
  g.save(); g.beginPath(); g.rect(0, 0, AT, TOP); g.clip(); g.save(); pattern(g, pat, c2, AT, TOP, B); g.restore();
  const sh = g.createLinearGradient(0, 0, 0, TOP); sh.addColorStop(0, 'rgba(0,0,0,.3)'); sh.addColorStop(0.2, 'rgba(0,0,0,0)'); sh.addColorStop(0.8, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = sh; g.fillRect(0, 0, AT, TOP);
  const seam = (pts, close) => { for (const [w, s, o] of [[5, 'rgba(0,0,0,.72)', 0], [1.6, 'rgba(255,255,255,.34)', 3]]) { g.strokeStyle = s; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(X(p[0]) + o, Y(p[1]) + o) : g.moveTo(X(p[0]) + o, Y(p[1]) + o))); if (close) g.closePath(); g.stroke(); } };
  const [cb0, cb1] = B.cab.b, wb = B.cab.wb;
  if (B.bed) { const [a, b] = B.bed; g.fillStyle = '#1d1c1b'; g.fillRect(X(a), Y(-0.8), X(b - a), Y(0.8) - Y(-0.8)); for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.4)'; g.fillRect(X(a), Y(-0.8) + i * (Y(0.8) - Y(-0.8)) / 9, X(b - a), 9); } for (let i = 0; i < 120; i++) { g.fillStyle = rgb(130, 90, 50, R() * 0.4); g.fillRect(X(lerp(a, b, R())), Y(R.range(-0.78, 0.78)), R.range(2, 12), R.range(1, 4)); } }
  else seam([[0.015, -0.72], [cb0 + 0.01, -0.74], [cb0 + 0.01, 0.74], [0.015, 0.72]], true);
  seam([[cb1 - 0.005, -0.76], [0.955, -0.62], [0.965, 0], [0.955, 0.62], [cb1 - 0.005, 0.76]], true);
  const mid = (cb0 + cb1) / 2 - 0.02; for (const s of [-1, 1]) { seam([[mid - 0.03, s * wb], [mid - 0.03, s * 1.1]]); seam([[cb1 - 0.03, s * wb], [cb1 - 0.02, s * 1.1]]); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(X(mid - 0.01), Y(s * 0.96) - 4, 34, 8); }
  if (B.louvers) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,.78)'; g.fillRect(X(0.06 + i * 0.026), Y(s * 0.32) - 46, 12, 92); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(X(0.06 + i * 0.026) + 12, Y(s * 0.32) - 46, 3, 92); }
  if (B.scoop) { g.fillStyle = 'rgba(0,0,0,.8)'; g.beginPath(); g.roundRect(X(0.76), Y(-0.24), 74, Y(0.24) - Y(-0.24), 16); g.fill(); }
  // grille de calandre et prises d'air vues de dessus
  g.fillStyle = 'rgba(10,10,12,.88)'; g.beginPath(); g.roundRect(X(0.976), Y(-0.55), 30, Y(0.55) - Y(-0.55), 8); g.fill();
  for (const s of [-1, 1]) { // phares et feux
    g.fillStyle = '#0e0f12'; g.beginPath(); g.roundRect(X(0.925), Y(s * 0.76) - 34, 66, 68, 14); g.fill();
    for (const [q, r] of [[0.945, 17], [0.973, 14]]) { const k = g.createRadialGradient(X(q), Y(s * 0.76), 2, X(q), Y(s * 0.76), r); k.addColorStop(0, '#ffffff'); k.addColorStop(0.6, '#fff1cc'); k.addColorStop(1, '#8c8777'); g.fillStyle = k; g.beginPath(); g.arc(X(q), Y(s * 0.76), r, 0, 7); g.fill(); E.fillStyle = '#fff2cf'; E.beginPath(); E.arc(X(q), Y(s * 0.76), r * 0.95, 0, 7); E.fill(); }
    g.fillStyle = '#5a0a08'; g.beginPath(); g.roundRect(X(0.004), Y(s * 0.74) - 44, 24, 88, 7); g.fill(); g.fillStyle = '#ff3a22'; g.fillRect(X(0.008), Y(s * 0.74) - 36, 12, 72); E.fillStyle = '#ff1c08'; E.fillRect(X(0.006), Y(s * 0.74) - 40, 18, 80);
  }
  g.restore();
  // numéro sur le toit, lisible de dessus
  const rx = X((B.cab.r[0] + B.cab.r[1]) / 2), rr = Math.min(94, X(B.cab.r[1] - B.cab.r[0]) * 0.46);
  if (num) { g.save(); g.translate(rx, Y(0)); g.rotate(Math.PI / 2); g.fillStyle = '#f4efe4'; g.beginPath(); g.arc(0, 0, rr, 0, 7); g.fill(); g.lineWidth = 6; g.strokeStyle = '#16171a'; g.stroke(); g.fillStyle = '#16171a'; g.font = `900 ${rr * 1.35}px "FR Titre", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(num, 0, rr * 0.08, rr * 1.7); g.restore(); }
  // flancs
  const [sy, shh] = SIDE; g.save(); g.beginPath(); g.rect(0, sy, AT, shh); g.clip();
  g.save(); g.translate(0, sy); motifFlanc(g, pat, c2, AT, shh, B); g.restore();
  let k = g.createLinearGradient(0, sy, 0, sy + shh); k.addColorStop(0, 'rgba(255,255,255,.14)'); k.addColorStop(0.4, 'rgba(0,0,0,0)'); k.addColorStop(1, 'rgba(20,14,8,.72)'); g.fillStyle = k; g.fillRect(0, sy, AT, shh);
  for (const u of [mid - 0.03, cb1 - 0.03]) { g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(X(u), sy + 6, 5, shh * 0.8); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(X(u) + 5, sy + 6, 2, shh * 0.8); }
  g.fillStyle = '#15161a'; g.fillRect(X(mid), sy + 36, 46, 9);
  g.restore();
  // habitacle : vitrage et montants (périmètre 0 = arrière centre, 0,5 = avant centre)
  const [cy, ch] = CAB; g.fillStyle = '#10161b'; g.fillRect(0, cy, AT, ch);
  k = g.createLinearGradient(0, cy, 0, cy + ch); k.addColorStop(0, 'rgba(150,190,210,.42)'); k.addColorStop(0.55, 'rgba(40,60,75,.2)'); k.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = k; g.fillRect(0, cy, AT, ch);
  g.fillStyle = col; g.fillRect(0, cy, AT, 9); g.fillRect(0, cy + ch - 12, AT, 12);
  for (const u of B.pil === 0 ? [0.1, 0.4, 0.6, 0.9] : [0.115, 0.245, 0.375, 0.625, 0.755, 0.885]) g.fillRect(u * AT - 11, cy, 22, ch);
  for (const [a, b] of B.blank || []) g.fillRect(a * AT, cy, (b - a) * AT, ch);
  // faces avant et arrière
  const [ey, eh] = ENDS; const face = (x0, front) => {
    g.save(); g.translate(x0, ey); k = g.createLinearGradient(0, 0, 0, eh); k.addColorStop(0, 'rgba(255,255,255,.1)'); k.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = k; g.fillRect(0, 0, 512, eh);
    if (front) { g.fillStyle = '#0c0d0f'; g.beginPath(); g.roundRect(130, 40, 252, 84, 14); g.fill(); g.strokeStyle = '#8d9196'; g.lineWidth = 4; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(138, 52 + i * 10); g.lineTo(374, 52 + i * 10); g.stroke(); } for (const x of [72, 440]) for (const d of [-26, 26]) { const q = g.createRadialGradient(x + d, 66, 3, x + d, 66, 27); q.addColorStop(0, '#fff'); q.addColorStop(0.6, '#ffeec4'); q.addColorStop(1, '#39382f'); g.fillStyle = q; g.beginPath(); g.arc(x + d, 66, 27, 0, 7); g.fill(); E.fillStyle = '#ffeec4'; E.beginPath(); E.arc(x0 + x + d, ey + 66, 24, 0, 7); E.fill(); } g.fillStyle = '#1a1b1e'; g.fillRect(0, 138, 512, 54); }
    else { for (const x of [18, 376]) { g.fillStyle = '#3d0504'; g.fillRect(x, 34, 118, 52); g.fillStyle = '#ff3a22'; g.fillRect(x + 6, 40, 50, 40); g.fillRect(x + 62, 40, 50, 40); E.fillStyle = '#ff1c08'; E.fillRect(x0 + x + 6, ey + 40, 106, 40); } g.fillStyle = '#e9e4d6'; g.fillRect(196, 72, 120, 40); E.fillStyle = '#4c4a42'; E.fillRect(x0 + 196, ey + 72, 120, 40); g.fillStyle = '#15161a'; g.font = '700 30px "FR Texte", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.fillText(plaque || 'CF·' + String(num).padStart(3, '0'), 256, 103, 112); g.fillStyle = '#1a1b1e'; g.fillRect(0, 138, 512, 54); }
    g.restore();
  }; face(0, false); face(512, true);
  // salissures : bas de caisse, éclats
  for (let i = 0; i < 420; i++) { const y = R.chance(0.6) ? sy + shh * R.range(0.55, 1) : R() * TOP; g.fillStyle = rgb(48, 36, 24, R() * 0.28); g.beginPath(); g.ellipse(R() * AT, y, R.range(1, 9), R.range(1, 4), 0, 0, 7); g.fill(); }
  const t = tex(c, { repeat: false, aniso: 8 }), te = tex(e, { repeat: false }); return [t, te];
}
let DMG = null;
export function damageTex() { // masque d'usure : révélé progressivement quand la santé baisse
  if (DMG) return DMG;
  const n = 512, c = cv(n), g = c.getContext('2d'), R = rng(77); g.fillStyle = '#000'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 90; i++) { const x = R() * n, y = R() * n, r = R.range(8, 44), k = g.createRadialGradient(x, y, 0, x, y, r), v = R.range(0.25, 0.8); k.addColorStop(0, rgb(255, 255, 255, v)); k.addColorStop(0.5, rgb(255, 255, 255, v * 0.6)); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  g.lineCap = 'round'; for (let i = 0; i < 220; i++) { const x = R() * n, y = R() * n, a = (R() - 0.5) * 0.7; g.strokeStyle = rgb(255, 255, 255, R.range(0.4, 1)); g.lineWidth = R.range(0.8, 3); const l = R.range(10, 70); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  for (let i = 0; i < 130; i++) { const x = R() * n, y = R() * n; g.fillStyle = rgb(255, 255, 255, R.range(0.5, 1)); g.beginPath(); g.arc(x, y, R.range(1.4, 4), 0, 7); g.fill(); }
  return (DMG = tex(c, { srgb: false, repeat: false }));
}

// --- géométrie de la coque ---------------------------------------------------
function shell(B, L, W) {
  const H = W / 2, n = B.n, sh = curve(B.sh), cr = curve(B.crown), R = B.wr + 0.075, RS = (B.wrs || [B.wr, B.wr]).map((r) => r + 0.075);
  const axx = B.ax.map((u) => (u - 0.5) * L);
  const widthAt = (u) => { let w = lerp(B.waist, 1, clamp(Math.abs(u - 0.5) * 3.2, 0, 1) ** 1.5); for (const a of B.ax) w += (B.flare || 0.03) * Math.exp(-(((u - a) * L / (R * 1.35)) ** 4)); return w * (1 - 0.05 * smooth(0.86, 1, u)); };
  // stations : milieu régulier + extrémités resserrées sur la superellipse
  const st = [], N = 46, xc = 0.93;
  const ends = []; for (let i = 0; i <= 8; i++) { const z = Math.sin((i / 8) * Math.PI / 2) * (1 - xc ** n) ** (1 / n); ends.push([(1 - z ** n) ** (1 / n), z]); }
  for (let i = 0; i < 8; i++) st.push([-ends[i][0], ends[i][1]]);
  for (let i = 0; i <= N; i++) { const x = lerp(-xc, xc, i / N); st.push([x, (1 - Math.abs(x) ** n) ** (1 / n)]); }
  for (let i = 7; i >= 0; i--) st.push(ends[i]);
  const S = st.map(([x, z]) => { const u = x / 2 + 0.5; return { x: x * L / 2, u, w: z * H * widthAt(u), full: H * widthAt(u), sh: sh(u) }; });
  const bedH = (u, q) => (B.bed ? -0.42 * smooth(B.bed[0], B.bed[0] + 0.012, u) * (1 - smooth(B.bed[1] - 0.012, B.bed[1], u)) * (1 - smooth(0.8, 0.86, Math.abs(q))) : 0);
  const topH = (s, q) => { let y = s.sh + cr(s.u) * (1 - Math.abs(q) ** 2.4) - 0.05 * smooth(0.86, 1, Math.abs(q)); if (B.fender) for (const a of B.ax) y += B.fender * Math.exp(-(((s.u - a) * L / (R * 1.5)) ** 2)) * Math.exp(-(((Math.abs(q) - 0.76) / 0.2) ** 2)); return y + bedH(s.u, q); };
  const P = [], U = [], I = [];
  // dessus
  const Q = 25, qs = []; for (let j = 0; j < Q; j++) { const t = (j / (Q - 1)) * 2 - 1; qs.push(Math.sign(t) * Math.abs(t) ** 0.86); }
  S.forEach((s) => qs.forEach((q) => { const z = q * s.w; P.push(s.x, topH(s, s.full ? z / s.full : 0), z); U.push(s.u, 1 - (TOP / 2 + (z / H / HALF) * (TOP / 2)) / AT); }));
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < Q - 1; j++) { const a = i * Q + j, b = a + Q; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const topCount = P.length / 3, topI = I.length;
  // flancs : bas découpé par les passages de roue
  const rows = 7, bulge = (t) => 1 - 0.075 * (1 - t) ** 2 - 0.01 * t ** 4;
  const rim = []; // périmètre : côté droit (z>0) arrière→avant puis côté gauche avant→arrière
  S.forEach((s, i) => rim.push([s, 1, i])); for (let i = S.length - 1; i >= 0; i--) rim.push([S[i], -1, i]);
  const base = P.length / 3;
  rim.forEach(([s, sd, idx]) => {
    let lo = B.sill + 0.12 * smooth(0.9, 1, s.u) + 0.1 * (1 - smooth(0, 0.08, s.u));
    axx.forEach((a, k) => { const d = Math.abs(s.x - a), q = RS[k]; if (d < q) lo = Math.max(lo, q - 0.075 + Math.sqrt(q * q - d * d)); });
    const hi = topH(s, s.full ? sd * s.w / s.full : 0), end = Math.abs(s.x) > (xc * L) / 2 + 0.001;
    lo = Math.min(lo, hi - 0.03);
    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1), y = lerp(lo, hi, t), tt = clamp((y - B.sill) / (hi - B.sill), 0, 1), z = sd * s.w * bulge(tt);
      P.push(s.x * (1 - 0.012 * (1 - tt)), y, z);
      if (end) U.push(((s.x > 0 ? 512 : 0) + 256 + (s.x > 0 ? -1 : 1) * (z / H) * 250) / AT, 1 - (ENDS[0] + ENDS[1] * (1 - tt)) / AT);
      else U.push(s.u, 1 - (SIDE[0] + 2 + (SIDE[1] - 4) * (1 - tt)) / AT);
    }
  });
  const M = rim.length;
  for (let i = 0; i < M; i++) { const j = (i + 1) % M; if (i === M / 2 - 1 || i === M - 1) continue; for (let r = 0; r < rows - 1; r++) { const a = base + i * rows + r, b = base + j * rows + r; I.push(a, b, a + 1, a + 1, b, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  // adoucit l'arête entre le dessus et les flancs
  const nm = g.attributes.normal, v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
  rim.forEach(([, sd, idx], i) => { const a = idx * Q + (sd > 0 ? Q - 1 : 0), b = base + i * rows + rows - 1; v1.fromBufferAttribute(nm, a); v2.fromBufferAttribute(nm, b); v1.add(v2).normalize(); nm.setXYZ(a, v1.x, v1.y, v1.z); nm.setXYZ(b, v1.x, v1.y, v1.z); });
  return { g, S, topH, sh, topCount, topI, H };
}
function cabin(B, L, W, topAt) {
  const C = B.cab, H = W / 2, M = 64, rows = 6, P = [], U = [], I = [];
  const ring = (u0, u1, hw, n) => { const a = []; for (let i = 0; i <= M; i++) { const t = (i / M) * Math.PI * 2 + Math.PI, c = Math.cos(t), s = -Math.sin(t), x = Math.sign(c) * Math.abs(c) ** (2 / n), z = Math.sign(s) * Math.abs(s) ** (2 / n); a.push([(lerp(u0, u1, x / 2 + 0.5) - 0.5) * L, z * hw * H * (1 - 0.1 * smooth(0, 1, x))]); } return a; };
  const lo = ring(C.b[0], C.b[1], C.wb, 6), hi = ring(C.r[0], C.r[1], C.wr, 5);
  for (let r = 0; r < rows; r++) { const t = r / (rows - 1), k = t ** 1.0, b = Math.sin(t * Math.PI) * 0.035; for (let i = 0; i <= M; i++) { const y0 = topAt(lo[i][0], lo[i][1]) - 0.03, x = lerp(lo[i][0], hi[i][0], k), z = lerp(lo[i][1], hi[i][1], k); const l = Math.hypot(x, z) || 1; P.push(x + (x / l) * b, lerp(y0, C.h - 0.05, t), z * (1 + b)); U.push(i / M, 1 - (CAB[0] + 3 + (CAB[1] - 6) * (1 - t)) / AT); } }
  for (let r = 0; r < rows - 1; r++) for (let i = 0; i < M; i++) { const a = r * (M + 1) + i, b = a + M + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const glass = new THREE.BufferGeometry(); glass.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); glass.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); glass.setIndex(I); glass.computeVertexNormals();
  const p2 = [], u2 = [], i2 = [], K = 6; // toit bombé
  for (let k = 0; k <= K; k++) { const f = k / K, y = C.h - 0.05 * f ** 3; for (let i = 0; i <= M; i++) { const cx = ((C.r[0] + C.r[1]) / 2 - 0.5) * L, x = lerp(cx, hi[i][0], f), z = hi[i][1] * f; p2.push(x, y, z); u2.push(x / L + 0.5, 1 - (TOP / 2 + (z / H / HALF) * (TOP / 2)) / AT); } }
  for (let k = 0; k < K; k++) for (let i = 0; i < M; i++) { const a = k * (M + 1) + i, b = a + M + 1; i2.push(a, b, a + 1, a + 1, b, b + 1); }
  const roof = new THREE.BufferGeometry(); roof.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); roof.setAttribute('uv', new THREE.Float32BufferAttribute(u2, 2)); roof.setIndex(i2); roof.computeVertexNormals();
  return { glass, roof };
}
const WG = new Map(); // jantes partagées entre toutes les voitures ; `band` : couleur du flanc du pneu
export function wheelGeo(r, w, lvl, band = null, slick = false, jante = null, cram = false, genre = null) {
  if (FIN.on) return roueFine(r, w, { bande: band, lisse: slick, jante, crampons: cram, genre: genre || (r < 0.3 ? 'plein' : r > 0.5 ? 'tole' : 'dix') });
  const key = `${r}|${w}|${lvl}|${band}|${slick}|${jante}|${cram}`; if (WG.has(key)) return WG.get(key); const M = new Mesher(), pr = [[r * 0.6, -w / 2], [r * 0.9, -w / 2], [r * 0.985, -w * 0.4], [r, -w * 0.28], [r, w * 0.28], [r * 0.985, w * 0.4], [r * 0.9, w / 2], [r * 0.6, w / 2]].map((p) => new THREE.Vector2(p[0], p[1])); if (band) for (const s of [-1, 1]) M.add(new THREE.TorusGeometry(r * 0.8, r * 0.045, 5, 26), band, mat(0, 0, s * (w / 2 + 0.004), 0, 0, 0, 1, 1, 0.3));
  M.add(new THREE.LatheGeometry(pr, 22), '#17171a', mat(0, 0, 0, Math.PI / 2, 0, 0));
  if (!slick) for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283; for (const s of [-1, 1]) if (cram) M.box(0.075, 0.1, w * 0.46, '#101012', Math.cos(a + s * 0.07) * (r + 0.02), Math.sin(a + s * 0.07) * (r + 0.02), s * w * 0.25, 0, 0, a + Math.PI / 2); else M.box(0.035, 0.05, w * 0.42, '#0d0d0f', Math.cos(a) * r, Math.sin(a) * r, s * w * 0.24, 0, 0, a + Math.PI / 2 + s * 0.35); }
  const rim = jante || ['#8a8d92', '#b9bcc2', '#d8b24a', '#3b3f46', '#c8341c'][lvl];
  M.cyl(r * 0.62, r * 0.62, w * 0.5, '#26272b', 0, 0, 0, Math.PI / 2, 0, 0, 18);
  for (const s of [-1, 1]) { M.add(new THREE.TorusGeometry(r * 0.6, r * 0.07, 6, 20), rim, mat(0, 0, s * w * 0.44)); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; M.box(r * 0.56, r * 0.15, 0.05, rim, Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32, s * w * 0.4, 0, 0, a); } M.cyl(r * 0.16, r * 0.16, 0.06, '#d9dadd', 0, 0, s * w * 0.44, Math.PI / 2, 0, 0, 8); }
  const g = M.build(); WG.set(key, g); return g;
}

// Pastilles de numéro : la peinture du toit, reposée à l'endroit sur chaque flanc.
function badges(B, L, W, sh, roof) {
  const H = W / 2, [cb0, cb1] = B.cab.b, mid = (cb0 + cb1) / 2 - 0.02, u0 = (mid + cb1) / 2 - 0.03, uc = Math.abs(u0 - B.ax[1]) * L < B.wr + 0.4 ? (B.ax[0] + B.ax[1]) / 2 : u0, lo = B.sill + 0.05, hi = sh.sh(uc) - 0.06, r = Math.min(0.34, (hi - lo) * 0.46), yc = (lo + hi) / 2 + 0.02, tu = (B.cab.r[0] + B.cab.r[1]) / 2, tr = Math.min(94, (B.cab.r[1] - B.cab.r[0]) * AT * 0.46) / AT * 1.02;
  const wAt = (x) => { const S = sh.S; let i = 1; while (i < S.length - 1 && S[i].x < x) i++; const a = S[i - 1], b = S[i], t = (x - a.x) / (b.x - a.x || 1); return lerp(a.w, b.w, t); };
  const P = [], U = [], I = [], M = 24, K = 3; for (const s of [-1, 1]) { const o = P.length / 3; for (let k = 0; k <= K; k++) for (let i = 0; i <= M; i++) { const a = (i / M) * 6.28319, f = k / K, dx = Math.cos(a) * f, dy = Math.sin(a) * f, x = (uc - 0.5) * L + dx * r, y = yc + dy * r, t = clamp((y - B.sill) / (sh.sh(uc) - B.sill), 0, 1); P.push(x, y, s * (wAt(x) * (1 - 0.075 * (1 - t) ** 2 - 0.01 * t ** 4) + 0.014)); U.push(tu + dy * tr, 0.75 - s * dx * tr); } for (let k = 0; k < K; k++) for (let i = 0; i < M; i++) { const a = o + k * (M + 1) + i, b = a + M + 1; if (s > 0) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, a + 1, b, a + 1, b + 1, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const out = new THREE.BufferGeometry(), n0 = roof.attributes.position.count; for (const [k, d] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = roof.attributes[k].array, b = g.attributes[k].array, c = new Float32Array(a.length + b.length); c.set(a); c.set(b, a.length); out.setAttribute(k, new THREE.Float32BufferAttribute(c, d)); } out.setIndex([...roof.index.array, ...I.map((i) => i + n0)]); return out;
}
const MATS = {};
const trimMat = () => FIN.on ? pieceMat() : (MATS.trim ||= lit(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.42 }), { grunge: 0.16, ao: 0 }));
const wheelMat = () => FIN.on ? pieceMat() : (MATS.wheel ||= lit(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.2, roughness: 0.72 }), { ao: 0 }));

// peinture vernie, usure et feux : partagée par les coques et les monoplaces
export function paintMat(map, emap, showroom) {
  const uD = { value: 0 }, uTail = { value: 0.55 }, uHead = { value: 1 }, po = { map, emissiveMap: emap, emissive: 0xffffff, emissiveIntensity: 1, metalness: 0.35, roughness: 0.34, envMapIntensity: 1.05 };
  const paint = lit(showroom ? new THREE.MeshPhysicalMaterial({ ...po, clearcoat: 1, clearcoatRoughness: 0.08 }) : new THREE.MeshStandardMaterial(po), {
    ao: 0, key: 'paint', uniforms: { uDmg: uD, uDmgT: { value: damageTex() }, uTail, uHead },
    pars: 'uniform float uDmg, uTail, uHead; uniform sampler2D uDmgT;',
    color: `{ float m = texture2D(uDmgT, vMapUv).r, k = smoothstep(1.02 - uDmg, 1.12 - uDmg * .75, m); vec3 bare = mix(vec3(.30,.27,.25), vec3(.05,.045,.04), smoothstep(.35,.95,m*uDmg)); diffuseColor.rgb = mix(diffuseColor.rgb, bare, k); diffuseColor.rgb *= 1. - .55*smoothstep(.55, 1., uDmg); }`,
    emissive: 'totalEmissiveRadiance *= (totalEmissiveRadiance.g < totalEmissiveRadiance.r*.4 ? uTail*4. : uHead*2.2) * step(uDmg, .995);',
  }); return { paint, uD, uTail, uHead };
}
export { trimMat, wheelMat };
// Fantôme : silhouette translucide, sans ombre.
export function ghostify(G, color) {
  const c = new THREE.Color(color), m = new THREE.MeshStandardMaterial({ color: c, emissive: c.clone().multiplyScalar(0.5), transparent: true, opacity: 0.36, roughness: 0.5, metalness: 0.1 }); G.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = o.receiveShadow = false; o.renderOrder = 8; } }); G.userData.ghostM = m; return G;
}
// Roues du garage : [rayon, largeur], lisses ou à crampons.
export const TRAINS = { fines: [1, 0.7], large: [1.02, 1.26], ballon: [1.34, 1.5, 0, 1], crampons: [1.05, 1.08, 0, 1], slick: [1, 1.08, 1] };
// Zones des autocollants [x, z ou y, taille] pour les engins sans coque ordinaire.
const ZONES_NUES = { formula: { capot: [1.15, 0, 0.42], toit: [-0.75, 0, 0.4], coffre: [-1.5, 0, 0.36, 0.2], flancs: [-0.2, 0.42, 0.34] }, moto: { capot: [0.55, 0, 0.3], toit: [0.15, 0, 0.3], coffre: [-0.9, 0, 0.24, 0.1], flancs: [0.3, 0.66, 0.42] }, sidecar: { capot: [1.0, -0.4, 0.4], toit: [0.3, -0.4, 0.4], coffre: [-1.1, -0.4, 0.34, 0.1], flancs: [0.2, 0.44, 0.38] }, torpedo: { capot: [0.9, 0, 0.42, 0.3], toit: [0.6, 0, 0.42, 0.2], coffre: [-1.5, 0, 0.3, 0.05], flancs: [-0.9, 0.84, 0.46] }, gp12: { capot: [0.9, 0, 0.42], toit: [0.3, 0, 0.36], coffre: [-1.5, 0, 0.3, 0.2], flancs: [0.7, 0.86, 0.44] }, gp36: { capot: [1.2, 0, 0.44], toit: [0.6, 0, 0.44], coffre: [-1.5, 0, 0.34, 0.2], flancs: [-1.2, 0.7, 0.42] } };
// Néon et autocollants, une fois la voiture montée. Rien de tout cela ne change la conduite.
function decorer(G, car, o, { geos, zones, sill }) {
  const l = o.look; if (!l) return G; const fin = G.userData.dispose, L = car.len, W = car.wid, u = G.userData; let a = null, n = null;
  if (l.st?.length) { a = autocollants(geos, zones, l.st, o.name || l.nom, L, W); if (a) u.body.add(a); }
  if (l.neon) { n = neon(l.neon, L, W, sill); G.add(n); }
  u.dispose = () => { a?.userData.fin(); n?.userData.fin(); fin(); }; return G;
}
const nue = (G, car, o) => { const geos = []; if (o.look?.st?.length) G.userData.body.traverse((m) => m.isMesh && m.geometry.attributes.uv && m.material.isMeshStandardMaterial && m.material.map && geos.push(m.geometry)); return decorer(G, car, o, { geos, zones: ZONES_NUES[car.body.startsWith('formula') ? 'formula' : car.body] || ZONES_E[car.body], sill: car.body === 'torpedo' ? 0.42 : 0.2 }); };
export function buildCar(car, o = {}) {
  if (car.body.startsWith('formula')) return nue(buildFormula(car, o), car, o); if (isBike(car.body)) return nue(buildOdd(car, o), car, o);
  if (car.body === 'police') o = { ...o, color: '#f1f2f4', color2: '#17202e', pattern: 'patrouille' }; if (car.body === 'blinde') o = { ...o, color: '#2b3038', color2: '#f1f2f4', pattern: 'patrouille' };
  const B = BODY[car.body] || ODD[car.body] || BODY.super, L = car.len, W = car.wid, up = o.up || {}, col = o.color || '#d9280f', c2 = o.color2 || '#f3efe6', UX = {}, pz = car.pieces, train = (pz && TRAINS[pz.roues]) || [1, 1], jante = o.look?.jante || car.jante || null, nu = !!pz && !pz.roues;
  const G = new THREE.Group(), body = new THREE.Group(); G.add(body);
  const V = FIN.on && apte(B) ? coque({ car, B, L, W, col, c2, pat: o.pattern || 'bandes', num: o.num ?? 1, plaque: o.look?.plaque, usure: damageTex(), dessus: pattern, flanc: motifFlanc, vernis: o.showroom }) : null; // la carrosserie du rendu réaliste
  const [map, emap] = V ? [] : paintAtlas(B, col, c2, o.pattern || 'bandes', o.num ?? 1, o.look?.plaque);
  const { paint, uD, uTail, uHead } = V || paintMat(map, emap, o.showroom), pure = !!car.race && (!car.plain || o.pure);
  const glassM = lit(new THREE.MeshStandardMaterial({ map, metalness: 0.7, roughness: 0.12, envMapIntensity: 1.6 }), { ao: 0 });
  const sh = V ? V.sh : shell(B, L, W), topAt = V ? V.topAt : (x, z) => { const u = x / L + 0.5; return sh.sh(u) + curve(B.crown)(u) * (1 - Math.min(1, Math.abs(z) / sh.H) ** 2.4); };
  const cab = V ? null : cabin(B, L, W, topAt);
  const add = (g, m, sd = true) => { const q = new THREE.Mesh(g, m); q.castShadow = sd; q.receiveShadow = true; body.add(q); return q; };
  if (V) add(V.g, paint); else { add(sh.g, paint); add(o.num === 0 ? cab.roof : badges(B, L, W, sh, cab.roof), paint); add(cab.glass, glassM); }

  // accessoires
  const cls = car.cls || 'ferraille', slick = cls === 'gt' || cls === 'endu' || cls === 'route' || cls === 'montagne' || cls === 'tourisme', road = slick || ['rallye', 'petites', 'glace'].includes(cls), T = new Mesher(), H = W / 2, X = (u) => (u - 0.5) * L, dark = '#1c1d20', steel = '#8b8f95', gun = '#2c2e33';
  T.box(L * 0.92, 0.1, W * 0.82, '#101113', 0, B.sill + 0.02, 0); // plancher
  if (V) V.monter(T); else for (const a of B.ax) { const top = Math.min(B.wr * 1.9, sh.sh(a) - 0.12), h = top - B.sill; if (h > 0) T.box(B.wr * 2.2, h, W * Math.min(0.7, B.waist * 0.8), '#0b0b0c', X(a), B.sill + h / 2, 0); }
  if (V && cls !== 'ferraille') { if (slick && cls !== 'route') T.box(0.34, 0.03, W * 0.8, dark, L / 2 - 0.1, B.sill - 0.015, 0); } else if (road) { T.box(0.14, 0.08, W * 0.6, dark, L / 2 - 0.03, B.sill + 0.1, 0); T.box(0.14, 0.1, W * 0.66, dark, -L / 2 + 0.02, B.sill + 0.14, 0); } else { T.box(0.16, 0.17, W * 0.8, dark, L / 2 + 0.01, B.sill + 0.14, 0); T.box(0.16, 0.17, W * 0.82, dark, -L / 2 - 0.01, B.sill + 0.16, 0); }
  for (const s of [-1, 1]) { T.box(L * 0.42, 0.09, 0.12, dark, 0, B.sill + 0.03, s * H * B.waist * 0.95); const mz = V ? Math.min(H * 1.02, H * B.cab.wb + 0.12) : H * Math.min(0.95, B.cab.wb + 0.1), my = sh.sh(B.cab.b[1]) + (V ? 0.15 : 0.18), mx = X(B.cab.b[1] - 0.07); if (B.open || B.waist < 0.62 || B.pil === 0) continue; if (V) { T.add(new THREE.SphereGeometry(1, FIN.gros ? 18 : 10, FIN.gros ? 12 : 7), col, mat(mx, my, s * (mz + 0.02), 0, s * 0.12, 0, 0.07, 0.06, 0.11)); T.add(new THREE.CircleGeometry(1, 12), '#9fb0bd', mat(mx - 0.06, my, s * (mz + 0.02), 0, -Math.PI / 2, 0, 0.092, 0.046, 1)); } else T.box(0.13, 0.11, 0.2, col, mx, my, s * mz); T.box(0.05, 0.04, 0.2, dark, mx, my - 0.05, s * (mz - 0.12), s * 0.5); }
  const ex = B.bed ? 0.5 : 0.36; for (const s of [-1, 1]) if (!B.muet && (s > 0 || car.price > 3000)) if (FIN.on) { const y = B.sill + 0.03, z = s * H * ex; T.cyl(0.046, 0.046, 0.26, '#a9a49c', -L / 2 + 0.03, y, z, 0, 0, Math.PI / 2, 14); T.add(new THREE.CircleGeometry(0.036, 12), '#030303', mat(-L / 2 - 0.102, y, z, 0, -Math.PI / 2)); } else T.cyl(0.07, 0.08, 0.34, '#a7a9ad', -L / 2 - 0.08, B.sill + 0.06, s * H * ex, 0, 0, Math.PI / 2, 10);
  const wg0 = (x, y, z, r = B.wr * 0.94, w = B.ww * 0.8, rx = 0) => { T.cyl(r, r, w, '#17171a', x, y, z, rx, 0, 0, 18); T.cyl(r * 0.55, r * 0.55, w * 1.04, '#b9bcc2', x, y, z, rx, 0, 0, 12); };
  if (B.clad) for (const s of [-1, 1]) { if (V) T.box((B.ax[1] - B.ax[0]) * L - B.wr * 2 - 0.16, 0.12, 0.06, '#26272a', X((B.ax[0] + B.ax[1]) / 2), B.sill + 0.06, s * H * 0.97); else T.box(L * 0.94, 0.16, 0.08, '#26272a', 0, B.sill + 0.08, s * H * 0.985); T.box((B.cab.r[1] - B.cab.r[0]) * L * 0.86, 0.05, 0.06, '#aeb2b7', X((B.cab.r[0] + B.cab.r[1]) / 2), B.cab.h + 0.01, s * H * B.cab.wr * 0.86); }
  if (B.round && V) V.yeux(T); else if (B.round) for (const s of [-1, 1]) T.cyl(0.15, 0.17, 0.12, '#fff6df', X(0.955), sh.sh(0.95) + 0.03, s * H * 0.72, 0, 0, Math.PI / 2 - 0.5, 14);
  if (B.arms) for (const a of B.ax) for (const s of [-1, 1]) { T.box(0.16, 0.08, H * 0.5, '#2a2c30', X(a), B.wr + 0.1, s * H * 0.62, 0, s * 0.12); T.cyl(0.06, 0.06, 0.6, '#ffb814', X(a) - 0.16, B.wr + 0.28, s * H * 0.66, s * -0.5, 0, 0, 8); }
  if ((car.cls === 'gt' || car.cls === 'endu') && !(car.an < 1975)) { T.box(0.34, 0.04, W * 0.74, '#15161a', L / 2 - 0.1, B.sill - 0.01, 0); T.box(0.7, 0.04, W * 0.88, '#15161a', L / 2 - 0.42, B.sill - 0.012, 0); T.box(0.5, 0.06, W * 0.72, '#15161a', -L / 2 + 0.05, B.sill + 0.02, 0, 0, 0, -0.22); for (let i = 0; i < 5; i++) T.box(0.4, 0.18, 0.04, '#0f1012', -L / 2 + 0.05, B.sill + 0.05, (i - 2) * W * 0.15); }
  // mitrailleuse
  const lv = up.gun || 0, gy = topAt(X(0.86), 0) + 0.1, gx = X(0.86);
  const barrel = (z, r, l) => { T.box(0.46, 0.17, 0.2, gun, gx - 0.18, gy, z); T.cyl(r, r, l, '#45484f', gx + l / 2, gy + 0.02, z, 0, 0, Math.PI / 2, 8); T.cyl(r * 1.6, r * 1.6, 0.14, '#17181b', gx + l, gy + 0.02, z, 0, 0, Math.PI / 2, 8); T.box(0.22, 0.12, 0.28, '#6b5a30', gx - 0.26, gy + 0.05, z); };
  if (pure); else if (lv === 0) barrel(0, 0.04, 0.6); else if (lv === 1) { barrel(-0.42, 0.042, 0.66); barrel(0.42, 0.042, 0.66); } else if (lv === 2) { barrel(-0.44, 0.065, 0.8); barrel(0.44, 0.065, 0.8); }
  else { T.box(0.6, 0.26, 0.42, gun, gx - 0.24, gy + 0.03, 0); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; T.cyl(0.036, 0.036, 0.86, '#555962', gx + 0.44, gy + 0.08 + Math.sin(a) * 0.09, Math.cos(a) * 0.09, 0, 0, Math.PI / 2, 6); } T.cyl(0.15, 0.15, 0.08, '#191a1d', gx + 0.82, gy + 0.08, 0, 0, 0, Math.PI / 2, 12); T.cyl(0.19, 0.19, 0.24, '#6b5a30', gx - 0.3, gy + 0.18, 0.3, Math.PI / 2, 0, 0, 10); }
  // moteur apparent
  const el = up.engine || 0;
  if (!pure && (B.blower || el >= 3)) { const bx = X(B.bed || B.blower ? 0.72 : 0.76), by = topAt(bx, 0); if (B.blower || !B.louvers) { T.box(0.62, 0.24, 0.5, '#33363c', bx, by + 0.06, 0); T.box(0.5, 0.14, 0.4, steel, bx, by + 0.23, 0); for (const s of [-1, 1]) T.box(0.2, 0.12, 0.16, '#c43a1e', bx, by + 0.35, s * 0.1); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) T.cyl(0.035, 0.035, 0.22, '#c9ccd1', bx - 0.2 + i * 0.13, by + 0.1, s * 0.33, s * 0.9, 0, 0, 6); } }
  if (el >= 2 && B.louvers) for (const s of [-1, 1]) T.cyl(0.11, 0.13, 0.4, '#c9ccd1', X(0.1), topAt(X(0.1), 0.3) + 0.12, s * 0.3, 0, 0, 1.1, 10);
  // blindage boulonné
  const al = Math.max(up.armor || 0, ['rien', 'arceau', 'plaques', 'acier', 'char'].indexOf(pz?.blinde || 'rien')), plate = '#6d7278', rivet = '#b9bdc2';
  if (al >= 1) { T.box(0.12, 0.3, W * 0.72, plate, L / 2 + 0.12, B.sill + 0.3, 0); for (const s of [-1, 1]) T.box(0.12, 0.42, 0.1, plate, L / 2 + 0.17, B.sill + 0.33, s * H * 0.4); }
  if (al >= 2) for (const s of [-1, 1]) { T.box(L * 0.3, 0.38, 0.07, plate, 0, B.sill + 0.32, s * (H * B.waist + 0.035)); for (let i = 0; i < 6; i++) T.box(0.06, 0.06, 0.05, rivet, -L * 0.13 + i * L * 0.052, B.sill + 0.45, s * (H * B.waist + 0.08)); }
  if (al >= 3) { const px = X((B.cab.b[1] + 0.86) / 2 - 0.02), py = topAt(px, H * 0.55); for (const s of [-1, 1]) { T.box(0.62, 0.05, 0.42, plate, px, py + 0.035, s * H * 0.56); for (const a of [-0.25, 0.25]) for (const b of [-0.14, 0.14]) T.box(0.05, 0.05, 0.05, rivet, px + a, py + 0.07, s * H * 0.56 + b); } }
  if (al >= 4) { const [r0, r1] = B.cab.r; for (const s of [-1, 1]) { T.box((r1 - r0) * L * 1.15, 0.06, 0.09, plate, X((r0 + r1) / 2), B.cab.h + 0.03, s * H * B.cab.wr * 0.9); T.box((B.cab.b[1] - B.cab.r[1]) * L * 1.05, 0.06, 0.08, plate, X((B.cab.b[1] + B.cab.r[1]) / 2), (B.cab.h + sh.sh(B.cab.b[1])) / 2 + 0.05, s * H * 0.36, 0, 0, -Math.atan2(B.cab.h - sh.sh(B.cab.b[1]), (B.cab.b[1] - B.cab.r[1]) * L)); } T.box(0.1, 0.34, W * 0.7, plate, -L / 2 - 0.1, B.sill + 0.36, 0); }
  if (o.spikes) for (let i = 0; i < 7; i++) T.add(cylGeo(0, 0.09, 0.5, 6), '#d5d8dc', mat(L / 2 + 0.38, B.sill + 0.24, lerp(-H * 0.72, H * 0.72, i / 6), 0, 0, -Math.PI / 2));
  // arrière ; un aileron rapporté remplace celui d'origine
  const tail0 = B.tail, garde = !pz || pz.aile === 'rien' || pz.aile === 'carene' || !['wing0', 'wing1', 'wing2', 'lip', 'hatchlip', 'gtwing'].includes(tail0), tail = garde ? tail0 : 'none';
  const wing = (x, y, w, c, t = 0.3) => { T.box(t, 0.05, w, c, x, y, 0, 0, 0, 0.12); for (const s of [-1, 1]) T.box(t * 1.1, 0.22, 0.05, dark, x, y - 0.03, s * w / 2); for (const s of [-1, 1]) T.box(0.1, y - sh.sh(0.08), 0.06, dark, x + 0.05, (y + sh.sh(0.08)) / 2, s * w * 0.3); };
  if (tail === 'wing0') T.box(0.26, 0.05, W * 0.66, dark, X(0.08), B.cab.h - 0.06, 0, 0, 0, 0.15);
  if (tail === 'wing1') wing(X(0.05), 1.22, W * 0.84, col, 0.34); if (tail === 'lip') T.box(0.2, 0.07, W * 0.82, col, X(0.02), 0.92, 0, 0, 0, 0.3);
  if (tail === 'wing2') wing(X(0.04), 1.16, W * 0.94, '#1b1c20', 0.42); if (tail === 'wing3') { wing(X(0.03), 1.3, W * 0.96, col, 0.52); T.box(1.3, 0.5, 0.06, col, X(0.22), 1.06, 0, 0, 0, 0); }
  if (tail === 'bar') { for (const s of [-1, 1]) { T.cyl(0.05, 0.05, 0.72, dark, X(0.4), 1.38, s * H * 0.72, 0, 0, 0, 8); T.cyl(0.05, 0.05, 1.05, dark, X(0.31), 1.36, s * H * 0.72, 0, 0, -0.95, 8); } T.cyl(0.05, 0.05, W * 0.74, dark, X(0.4), 1.76, 0, Math.PI / 2, 0, 0, 8); for (const z of [-0.5, -0.17, 0.17, 0.5]) T.cyl(0.1, 0.1, 0.09, '#fff3cf', X(0.42), 1.82, z, 0, 0, Math.PI / 2, 10); T.box(0.55, 0.32, 0.5, '#7b6a45', X(0.16), 0.8, -0.35, 0.2); T.cyl(0.36, 0.36, 0.24, '#151517', X(0.26), 0.78, 0.4, 0, 0, 0, 16); T.cyl(0.17, 0.17, 0.26, '#8a8d92', X(0.26), 0.79, 0.4, 0, 0, 0, 12); }
  if (tail === 'tow') { const y = '#ffb000'; T.box(0.8, 0.5, 1.0, '#2a2c30', X(0.38), 0.95, 0); T.box(2.7, 0.24, 0.26, y, X(0.2), 1.72, 0, 0, 0, -0.42); T.box(1.5, 0.18, 0.2, '#2a2c30', X(0.1), 2.05, 0, 0, 0, -0.42); T.cyl(0.16, 0.16, 0.3, steel, X(-0.03), 2.42, 0, Math.PI / 2, 0, 0, 12); T.cyl(0.02, 0.02, 1.1, '#cfd2d6', X(-0.04), 1.86, 0, 0, 0, 0, 5); T.add(new THREE.TorusGeometry(0.14, 0.05, 6, 12, 4.4), '#d8dbe0', mat(X(-0.04), 1.24, 0, 0, 0, 2.4)); T.box(0.28, 0.16, W * 0.62, dark, X(0.6), B.cab.h + 0.05, 0); for (const s of [-1, 1]) T.box(0.24, 0.15, W * 0.24, s > 0 ? '#ff8a00' : '#ff3010', X(0.6), B.cab.h + 0.1, s * W * 0.16); for (let i = 0; i < 9; i++) T.box(0.08, 0.36, W * 0.105, i % 2 ? '#16171a' : y, L / 2 + 0.2, B.sill + 0.22, (i - 4) * W * 0.112); }
  const lamps = (x, y, n, w, c = '#fff3cf') => { for (let i = 0; i < n; i++) T.cyl(0.12, 0.12, 0.12, c, x, y, (i - (n - 1) / 2) * w, 0, 0, Math.PI / 2, 12); };
  if (tail === 'hatchlip') T.box(0.24, 0.05, W * 0.62, col, X(0.075), B.cab.h - 0.03, 0, 0, 0, 0.12);
  if (tail === 'gtwing') { const y = B.cab.h + 0.04; T.box(0.42, 0.05, W * 0.97, '#17181b', X(0.02), y, 0, 0, 0, 0.14); T.box(0.14, 0.04, W * 0.95, c2, X(-0.02), y + 0.08, 0, 0, 0, 0.5); for (const s of [-1, 1]) { T.box(0.55, 0.26, 0.04, col, X(0.02), y, s * W * 0.485); if (!V) T.box(0.42, 0.05, 0.05, '#17181b', X(0.05), y + 0.12, s * W * 0.2, 0, 0, 0.5); T.box(0.07, y - sh.sh(0.1) + 0.1, 0.05, '#17181b', X(0.085), (y + sh.sh(0.1)) / 2 + 0.05, s * W * 0.2); } }
  if (tail === 'lmp') { const y = 1.06; T.box(1.5, 0.42, 0.05, col, X(0.2), 0.86, 0, 0, 0, 0.03); T.box(0.44, 0.05, W * 0.96, '#17181b', X(0.015), y, 0, 0, 0, 0.12); for (const s of [-1, 1]) T.box(0.6, 0.4, 0.04, col, X(0.02), y - 0.12, s * W * 0.48); T.box(0.5, 0.2, 0.3, '#101114', X(0.44), B.cab.h - 0.02, 0); if (!V) lamps(X(0.965), sh.sh(0.93) + 0.1, 2, W * 0.74); }
  if (tail === 'groupc') { const y = 0.86; T.box(0.4, 0.05, W * 0.98, c2, X(-0.005), y, 0, 0, 0, 0.1); for (const s of [-1, 1]) T.box(0.9, 0.36, 0.05, col, X(0.04), y - 0.14, s * W * 0.485); if (!V) lamps(X(0.955), sh.sh(0.92) + 0.03, 2, W * 0.7, '#ffe98a'); }
  if (tail === 'wrc') { const y = B.cab.h + 0.16; T.box(0.44, 0.05, W * 0.9, col, X(0.015), y, 0, 0, 0, 0.1); T.box(0.3, 0.04, W * 0.88, '#17181b', X(0.02), y - 0.2, 0, 0, 0, 0.1); for (const s of [-1, 1]) T.box(V ? 0.5 : 0.62, V ? 0.28 : 0.42, V ? 0.022 : 0.04, c2, X(0.025), y - (V ? 0.07 : 0.12), s * W * 0.45); T.box(0.5, 0.14, 0.44, '#17181b', X(0.44), B.cab.h + 0.03, 0); for (const a of B.ax) for (const s of [-1, 1]) T.box(0.03, 0.34, 0.32, '#c8281a', X(a) - B.wr - 0.1, 0.24, s * H * 0.9); }
  if (tail === 'groupb') { const y = B.cab.h + 0.02; T.box(0.5, 0.08, W * 0.9, col, X(0.02), y, 0, 0, 0, 0.12); for (const s of [-1, 1]) T.box(0.5, 0.4, 0.06, col, X(0.03), y - 0.2, s * W * 0.44); T.box(0.3, 0.3, W * 0.62, '#17181b', X(0.95), sh.sh(0.93) + 0.1, 0); lamps(X(0.985), sh.sh(0.93) + 0.12, 4, 0.31, '#ffe98a'); }
  if (B.E) { equiper(T, B.E, { B, L, W, H, X, sh, topAt, col, c2, V }); if (B.E.gyro) { const [u, y, e] = B.E.gyro; T.box(0.3, 0.05, W * e, '#17181b', X(u), y - 0.07, 0); UX.gyro = gyro(body, X(u), y, W * e * 0.94); } }
  if (tail === 'fogs') { lamps(X(0.985), 0.44, 4, 0.36, '#ffe27a'); T.box(0.1, 0.05, W * 0.7, steel, X(0.0), 0.5, 0); }
  if (tail === 'buggy') { for (const s of [-1, 1]) { T.cyl(0.045, 0.045, 1.5, '#26272b', X(0.24), 1.42, s * 0.52, 0, 0, -0.95, 8); wg0(X(0.06), 1.26, s * 0.36, 0.44, 0.3, 0.3 * s); } T.box(0.9, 0.36, 0.7, '#33363c', X(0.16), 1.05, 0); T.cyl(0.08, 0.1, 0.5, '#c9ccd1', X(0.0), 1.0, 0.25, 0, 0, 1.3, 10); T.box(0.12, 0.12, W * 0.42, dark, X(0.5), B.cab.h + 0.06, 0); lamps(X(0.51), B.cab.h + 0.1, 4, 0.24); }
  if (tail === 'raid') { wg0(X(0.09), 1.36, -0.42, 0.46, 0.3); wg0(X(0.09), 1.36, 0.42, 0.46, 0.3); T.box(0.5, 0.2, 0.5, '#17181b', X(0.42), B.cab.h + 0.05, 0); T.box(0.14, 0.12, W * 0.56, dark, X(0.57), B.cab.h + 0.05, 0); lamps(X(0.58), B.cab.h + 0.1, 4, 0.3); T.box(0.2, 0.12, W * 0.7, dark, L / 2 + 0.1, B.sill + 0.5, 0); lamps(L / 2 + 0.14, B.sill + 0.62, 2, 0.9); T.cyl(0.014, 0.014, 1.8, '#222', X(0.24), 2.3, H * 0.6, 0, 0, 0.2, 4); for (const a of B.ax) for (const s of [-1, 1]) T.box(0.03, 0.5, 0.36, dark, X(a) - B.wr - 0.12, 0.4, s * H * 0.86); }
  if (tail === 'truck') { T.box(1.7, 0.7, 1.5, '#2a2c30', X(0.3), 1.2, 0); for (const s of [-1, 1]) { T.cyl(0.11, 0.11, 1.7, '#c9ccd1', X(0.46), 2.2, s * H * 0.78, 0, 0, 0, 10); T.box(1.5, 0.12, 0.5, col, X(0.18), 1.18, s * H * 0.74); } T.cyl(0.5, 0.5, 0.16, '#3a3d42', X(0.16), 1.12, 0, 0, 0, 0, 16); T.box(1.1, 0.3, W * 0.74, col, X(0.69), 2.68, 0, 0, 0, 0.16); T.box(0.16, 0.14, W * 0.7, dark, X(0.95), 2.68, 0); lamps(X(0.965), 2.7, 4, 0.46); T.box(0.2, 0.34, W * 0.96, dark, L / 2 + 0.06, 0.62, 0); }
  if (tail === 'fire') { const x = X(0.3), l = L * 0.62; T.box(l, 1.7, W * 0.95, col, x, 1.95, 0); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) T.box(l * 0.29, 1.1, 0.06, '#c4c9ce', x + (i - 1) * l * 0.32, 1.9, s * W * 0.485); T.box(l, 0.14, W * 0.97, '#f3efe6', x, 1.24, 0); for (const s of [-0.34, 0.34]) T.box(L * 0.78, 0.1, 0.1, '#d5d8dc', X(0.42), 3.04, s); for (let i = 0; i < 13; i++) T.box(0.07, 0.07, 0.68, '#d5d8dc', X(0.05) + i * 0.38, 3.04, 0); for (const s of [-1, 1]) T.box(0.36, 0.2, 0.6, '#1f6fff', X(0.86), 2.62, s * W * 0.24); T.box(0.2, 0.34, W * 0.96, '#f3efe6', L / 2 + 0.06, 0.62, 0); }
  if (tail === 'rtruck') { const x = X(0.27), l = L * 0.56; T.box(l, 1.5, W * 0.92, col, x, 2.05, 0); T.box(l * 1.01, 0.3, W * 0.925, c2, x, 1.75, 0); T.box(l, 0.1, W * 0.9, '#d8d4c8', x, 2.84, 0); wg0(X(0.56), 1.7, -H * 0.3, 0.6, 0.36, Math.PI / 2 * 0); T.box(0.16, 0.14, W * 0.7, dark, X(0.95), 3.0, 0); lamps(X(0.965), 3.02, 5, 0.4); T.box(0.24, 0.4, W * 0.9, dark, L / 2 + 0.08, 0.9, 0); for (const a of B.ax) for (const s of [-1, 1]) T.box(0.04, 0.6, 0.44, dark, X(a) - B.wr - 0.12, 0.6, s * H * 0.84); }
  if (pz) monter(T, pz, { B, L, W, H, X, sh, cab, topAt, col, c2, dark, base: car.base });
  if (ODD[car.body]) oddTrim(B, T, body, { L, W, H, X, sh, col, c2, U: UX }); if (UX.trail) G.add(UX.trail);
  if (car.body !== 'proto' && car.body !== 'super' && !pure && car.body !== 'tow') T.cyl(0.012, 0.012, 0.8, '#222', X(B.cab.b[0] + 0.02), sh.sh(0.1) + 0.4, H * 0.62, 0, 0, 0.25, 4);
  const garni = add(T.build(), trimMat());

  // roues
  const band = (car.cls === 'endu' || car.cls === 'gt') && !(car.an < 1990) ? '#ffc814' : null, wr = B.wr * train[0], lvl = pure ? (car.cls === 'route' ? 1 : 3) : up.tires || 0, lisse = pz ? !!train[2] || (slick && pz.roues === 'serie') : slick, wg = wheelGeo(wr, B.ww * train[1], lvl, band, lisse, jante, !!train[3], FIN.on ? genreDe(car) : null), wheels = [], lift = nu ? 0.06 : (wr - B.wr) * 1.35; if (nu) for (const a of B.ax) for (const s of [-1, 1]) { const k = new THREE.Mesh(new Mesher().add(boxGeo(0.5, 0.34, 0.34), '#8f8a80').build(), trimMat()); k.position.set(X(a), 0.17, s * H * 0.62); k.castShadow = k.receiveShadow = true; G.add(k); }
  for (const [ai, a] of B.ax.entries()) for (const s of [-1, 1]) { const r = B.wrs ? B.wrs[ai] : B.wr, p = new THREE.Group(), m = new THREE.Mesh(B.wrs ? wheelGeo(r * Math.min(1.15, train[0]), B.ww * (ai ? 1 : 0.6), 2, null, false, jante, !!train[3]) : wg, wheelMat()); m.visible = !nu; m.castShadow = true; p.add(m); p.position.set(X(a), B.wrs ? r * Math.min(1.15, train[0]) : wr, s * ((B.wrs ? H * 0.72 : H) - B.ww * 0.5 + (V ? -0.004 : 0.035) + (train[1] > 1.2 ? 0.07 : 0))); G.add(p); wheels.push({ p, m, front: B.wrs ? ai === 0 : ai === 1, k: B.wr / r * (B.wrs && ai === 0 ? 1 : 1), rev: !!B.wrs }); }
  G.userData = { ...UX, body, wheels, uD, uTail, uHead, wr, lift, usure: car.tole == null ? 0 : clamp((0.88 - car.tole) * 0.78, 0, 0.7), muzzle: new THREE.Vector3(gx + 0.9, gy, 0), exhaust: new THREE.Vector3(-L / 2 - 0.2, B.sill + 0.06, H * ex), dispose() { V?.dispose(); map?.dispose(); emap?.dispose(); paint.dispose(); glassM.dispose(); UX.gyro?.dispose(); G.userData.ghostM?.dispose(); body.traverse((m) => m.isMesh && m.geometry.dispose()); },
    setTyre(c) { if (B.wrs) return; const q = wheelGeo(wr, B.ww * train[1], 3, c, lisse, jante, !!train[3], FIN.on ? genreDe(car) : null); for (const w of wheels) w.m.geometry = q; } };
  body.position.y = lift; uD.value = G.userData.usure; const zc = (B.cab.b[1] + 0.95) / 2, zt = (B.cab.r[0] + B.cab.r[1]) / 2, za = B.cab.b[0] > 0.12 ? B.cab.b[0] * 0.52 : 0.09, grand = ['fire', 'rtruck', 'truck', 'glaces', 'moisson'].includes(tail0) || ['bus', 'glaces', 'moisson'].includes(car.body);
  return decorer(G, car, o, { geos: [...body.children.filter((m) => m.isMesh && m.material === paint).map((m) => m.geometry), ...(grand ? [garni.geometry] : [])], sill: B.sill, zones: { capot: [X(zc), 0, Math.min(0.72, W * 0.36), L * 0.1], toit: [X(zt), 0, Math.min(0.8, W * 0.4), L * 0.1], coffre: [X(za), 0, Math.min(0.6, W * 0.3), L * 0.05], flancs: [X(0.5), (B.sill + sh.sh(0.5)) / 2 + 0.03, Math.min(0.9, (sh.sh(0.5) - B.sill) * 0.92)] } });
}

// Pièces du garage visibles de dehors : aileron, moteur trop gros, réacteur, bouteilles, carénage.
function monter(T, p, { B, L, W, H, X, sh, topAt, col, c2, dark, base }) {
  const haut = (x0, x1, zm = 9) => { let y = 0; const q = T.p; for (let i = 0; i < q.length; i += 3) if (q[i] > x0 && q[i] < x1 && Math.abs(q[i + 2]) < zm && q[i + 1] > y) y = q[i + 1]; return y; }, toit = B.cab.r[0] < 0.16, yq = Math.max(toit ? B.cab.h : sh.sh(0.08), ['fire', 'rtruck'].includes(B.tail) ? haut(-L / 2, -L * 0.2) : 0);
  const plan = (x, y, c, h, e) => { T.box(c, 0.05, W * e, dark, X(x), y, 0, 0, 0, 0.13); T.box(c * 0.3, 0.04, W * e, c2, X(x) - c * 0.42, y + h * 0.18, 0, 0, 0, 0.45); for (const s of [-1, 1]) { T.box(c * 1.2, h, 0.04, col, X(x), y, s * W * e * 0.5); T.box(0.09, y - yq + 0.1, 0.06, dark, X(x) + 0.05, (y + yq) / 2 - 0.03, s * W * 0.24); } };
  if (p.aile === 'becquet') T.box(0.3, 0.06, W * 0.8, col, X(0.035), yq + 0.09, 0, 0, 0, 0.32); if (p.aile === 'aileron') plan(0.04, yq + 0.3, 0.42, 0.26, 0.9); if (p.aile === 'enorme') { plan(0.02, yq + 0.62, 0.62, 0.44, 1.04); T.box(0.34, 0.04, W * 1.0, dark, X(0.02), yq + 0.42, 0, 0, 0, 0.13); }
  if (p.aile === 'carene') { for (const s of [-1, 1]) T.box(L * 0.52, 0.26, 0.06, c2, 0, B.sill + 0.02, s * H * 0.985); T.box(0.4, 0.05, W * 0.94, dark, L / 2 - 0.02, B.sill - 0.06, 0); for (let i = 0; i < 5; i++) T.box(0.5, 0.2, 0.03, dark, -L / 2 + 0.06, B.sill + 0.02, (i - 2) * W * 0.16); }
  const k = p.moteur && p.moteur !== base ? MOTEURS[p.moteur][0] / MOTEURS[base][0] : 1, sx = X(B.louvers ? 0.13 : B.bed ? 0.24 : Math.min(0.86, B.cab.b[1] + 0.09)), sy = B.bed || B.louvers || B.cab.b[1] < 0.9 ? topAt(sx, 0) : B.cab.h;
  if (p.moteur === 'reacteur') { const y = yq + 0.34, x = X(toit ? 0.16 : 0.1); T.cyl(0.34, 0.3, 1.5, '#8b9097', x, y, 0, 0, 0, Math.PI / 2, 18); T.cyl(0.36, 0.36, 0.16, '#c9ccd1', x + 0.72, y, 0, 0, 0, Math.PI / 2, 18); T.cyl(0.27, 0.27, 0.05, '#17181b', x + 0.81, y, 0, 0, 0, Math.PI / 2, 18); T.cyl(0.2, 0.3, 0.34, '#4a3a34', x - 0.86, y, 0, 0, 0, Math.PI / 2, 18); T.cyl(0.18, 0.18, 0.03, '#ff9a3a', x - 1.03, y, 0, 0, 0, Math.PI / 2, 18); for (const s of [-1, 1]) T.box(0.5, 0.3, 0.05, dark, x, y - 0.3, s * 0.2); }
  else if (k > 1.6 && !B.blower) { const n = k > 6 ? 5 : k > 2.6 ? 4 : 3; T.box(0.24 + n * 0.12, 0.22, 0.46, '#33363c', sx, sy + 0.06, 0); T.box(0.14 + n * 0.12, 0.14, 0.36, '#8b8f95', sx, sy + 0.22, 0); for (let i = 0; i < n; i++) for (const s of [-1, 1]) T.cyl(0.045, 0.06, 0.16, '#d8b24a', sx + (i - (n - 1) / 2) * 0.13, sy + 0.36, s * 0.1, 0, 0, 0, 8); for (const s of [-1, 1]) for (let i = 0; i < n; i++) T.cyl(0.035, 0.035, 0.26, '#c9ccd1', sx + (i - (n - 1) / 2) * 0.13, sy + 0.08, s * 0.3, s * 0.9, 0, 0, 6); }
  else if (p.moteur === 'tondeuse') { T.box(0.4, 0.2, 0.36, '#c8341c', sx, sy + 0.08, 0); T.cyl(0.15, 0.15, 0.12, '#33363c', sx, sy + 0.24, 0, 0, 0, 0, 14); T.cyl(0.02, 0.02, 0.5, '#f3efe6', sx + 0.16, sy + 0.32, 0.12, 0.6, 0, 0.7, 5); }
  if (p.nitro === 'bouteille' || p.nitro === 'double') for (const s of p.nitro === 'double' ? [-1, 1] : [1]) { T.cyl(0.1, 0.1, 0.62, '#1f7fd6', -L / 2 - 0.1, B.sill + 0.34, s * W * (p.nitro === 'double' ? 0.2 : 0.02), Math.PI / 2, 0, 0, 12); T.cyl(0.04, 0.04, 0.12, '#d8dbe0', -L / 2 - 0.1, B.sill + 0.34, s * W * (p.nitro === 'double' ? 0.2 : 0.02) + s * 0.36, Math.PI / 2, 0, 0, 8); }
}
export { hex, shade };
