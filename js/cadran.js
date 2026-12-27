// Compte-tours de la course d'accélération : régime, zone à viser, rapport, gomme, nitro et avance sur l'autre.
import { clamp, clamp01 } from './util.js';
import { TON } from './vision.js';
import { PARFAIT, BON, FENETRE, CHAUD } from './accel.js';

const L = 340, H = 212, X = 170, Y = 150, R = 112, A0 = Math.PI * 0.86, A1 = Math.PI * 2.14, HAUT = 1.1, ang = (r) => A0 + (A1 - A0) * clamp(r / HAUT, 0, 1), CREME = '#f1e8d6', SOLEIL = '#ffc21a';
export const TAILLE_CADRAN = [L, H];
export function cadran(cv, q, x = {}) {
  const { ROUGE, VERT } = TON;
  const k = Math.min(3, Math.max(1, (x.dpr || 1) * 1.5)); if (cv.width !== L * k) { cv.width = L * k; cv.height = H * k; } const g = cv.getContext('2d'), arc = (a, b, r, w, c) => { g.beginPath(); g.arc(X, Y, r, ang(a), ang(b)); g.lineWidth = w; g.strokeStyle = c; g.stroke(); }, txt = (t, px, py, f, c, al = 'center') => { g.font = f; g.fillStyle = c; g.textAlign = al; g.fillText(t, px, py); }, T = '"FR Titre",Impact,sans-serif';
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, L, H); g.textBaseline = 'middle';
  // la piste : toi et l'autre, du feu à la cellule
  if (q.st !== 'chauffe') { g.fillStyle = 'rgba(23,24,26,.7)'; g.fillRect(14, 8, L - 28, 10); g.fillStyle = CREME; g.fillRect(L - 18, 4, 4, 18); const pt = (p, c, y, r) => { g.beginPath(); g.arc(18 + (L - 36) * clamp01(p), y, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 2; g.strokeStyle = '#17181a'; g.stroke(); }; if (x.lui) pt(x.lui.p, x.lui.c, 13, 6); pt(q.p, SOLEIL, 13, 7.5); }
  g.beginPath(); g.arc(X, Y, R + 17, A0 - 0.09, A1 + 0.09); g.lineTo(X + Math.cos(A1 + 0.09) * 40, Y + 52); g.lineTo(X - Math.cos(A1 + 0.09) * 40, Y + 52); g.closePath(); g.fillStyle = 'rgba(23,24,26,.8)'; g.fill();
  arc(0, HAUT, R, 15, 'rgba(241,232,214,.16)'); const chaud = q.st === 'chauffe';
  if (q.lance && !chaud) arc(FENETRE[0], FENETRE[1], R, 15, VERT); else if (!chaud) { arc(BON[0], BON[1], R, 15, 'rgba(255,194,26,.55)'); arc(PARFAIT[0], PARFAIT[1], R, 15, VERT); arc(1.05, HAUT, R, 15, ROUGE); }
  for (let i = 0; i <= 10; i++) { const a = ang(i / 9.1), r0 = R - 13, r1 = R - 21; g.beginPath(); g.moveTo(X + Math.cos(a) * r0, Y + Math.sin(a) * r0); g.lineTo(X + Math.cos(a) * r1, Y + Math.sin(a) * r1); g.lineWidth = 2.5; g.strokeStyle = CREME; g.stroke(); if (i % 2 === 0 || i === 9) txt(i, X + Math.cos(a) * (R - 34), Y + Math.sin(a) * (R - 34), `700 14px ${T}`, i > 8 ? ROUGE : CREME); }
  const a = ang(q.rpm), vise = !chaud && (q.lance ? q.rpm >= FENETRE[0] && q.rpm <= FENETRE[1] : q.rpm >= PARFAIT[0] && q.rpm <= PARFAIT[1]); g.beginPath(); g.moveTo(X + Math.cos(a) * (R + 9), Y + Math.sin(a) * (R + 9)); g.lineTo(X + Math.cos(a + 1.57) * 5, Y + Math.sin(a + 1.57) * 5); g.lineTo(X + Math.cos(a - 1.57) * 5, Y + Math.sin(a - 1.57) * 5); g.closePath(); g.fillStyle = vise ? VERT : ROUGE; g.fill();
  g.beginPath(); g.arc(X, Y, 33, 0, 7); g.fillStyle = vise && !q.lance ? VERT : '#17181a'; g.fill(); g.lineWidth = 3; g.strokeStyle = CREME; g.stroke(); txt(q.g || 'N', X, Y + 2, `900 42px ${T}`, vise && !q.lance ? '#17181a' : CREME);
  // sous le cadran : la gomme tant qu'on chauffe, puis la bouteille
  const bar = (v, c, n, z) => { g.fillStyle = 'rgba(241,232,214,.2)'; g.fillRect(X - 62, Y + 40, 124, 9); if (z) { g.fillStyle = VERT; g.fillRect(X - 62 + (124 * z[0]) / 1.15, Y + 40, (124 * (z[1] - z[0])) / 1.15, 9); } g.fillStyle = c; if (z) g.fillRect(X - 64 + 124 * clamp01(v), Y + 36, 4, 17); else g.fillRect(X - 62, Y + 40, 124 * clamp01(v), 9); txt(n, X, Y + 57, `600 13px ${T}`, CREME); };
  if (chaud) bar(q.temp / 1.15, q.temp > CHAUD[1] ? ROUGE : CREME, q.temp < CHAUD[0] ? 'Gomme froide' : q.temp > CHAUD[1] ? 'Trop chaude' : 'Gomme à point', CHAUD); else bar(q.nitro, '#4aa8ff', 'Nitro');
}
