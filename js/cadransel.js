// Le tableau de bord du lac salé : la vitesse en grand, la pédale et son trait à ne pas dépasser, le régime, les deux thermomètres, le vent et la ligne noire.
import { clamp, clamp01 } from './util.js';
import { TON } from './vision.js';

const L = 470, H = 134, CREME = '#f1e8d6', SOLEIL = '#ffc21a', T = '"FR Titre",Impact,sans-serif';
export const TAILLE_SEL = [L, H];
export function jaugesSel(cv, q, dpr = 1) {
  const { ROUGE, VERT } = TON, k = Math.min(3, Math.max(1, dpr * 1.3)); if (cv.width !== Math.round(L * k)) { cv.width = Math.round(L * k); cv.height = Math.round(H * k); } const g = cv.getContext('2d'), txt = (t, x, y, f, c, a = 'center') => { g.font = f; g.fillStyle = c; g.textAlign = a; g.fillText(t, x, y); }, boite = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, L, H); g.textBaseline = 'middle'; boite(0, 0, L, H, 'rgba(23,24,26,.8)');
  // la ligne noire vue de dessus : où l'on est, d'où vient le vent
  const X = 10, Y = 8, W = L - 20; boite(X, Y, W, 18, 'rgba(241,232,214,.14)'); const px = (y) => X + W / 2 + clamp(y / 16, -1, 1) * (W / 2 - 8); boite(px(-5.6), Y, px(5.6) - px(-5.6), 18, 'rgba(241,232,214,.22)'); boite(X + W / 2 - 1.5, Y, 3, 18, '#0c0c0e'); g.beginPath(); g.moveTo(px(q.y), Y + 1); g.lineTo(px(q.y) + 8, Y + 17); g.lineTo(px(q.y) - 8, Y + 17); g.closePath(); g.fillStyle = Math.abs(q.y) > 5.6 ? ROUGE : SOLEIL; g.fill();
  const f = clamp(q.vent / 9, -1, 1); if (Math.abs(f) > 0.06) { const l = Math.abs(f) * 74 + 8, s = Math.sign(f), x0 = X + W / 2 - s * (W / 2 - 4); g.fillStyle = Math.abs(f) > 0.6 ? ROUGE : '#8fd0ff'; g.beginPath(); g.moveTo(x0, Y + 6); g.lineTo(x0 + s * l, Y + 6); g.lineTo(x0 + s * l, Y + 2); g.lineTo(x0 + s * (l + 9), Y + 9); g.lineTo(x0 + s * l, Y + 16); g.lineTo(x0 + s * l, Y + 12); g.lineTo(x0, Y + 12); g.closePath(); g.fill(); }
  // la pédale, debout à droite : le trait est l'accroche du sel
  const pX = L - 46, pY = 34, pH = 92, pas = q.slip > 0.04, lim = clamp01(q.lim), h = pH * q.pied; boite(pX, pY, 36, pH, 'rgba(241,232,214,.16)'); boite(pX, pY + pH - h, 36, h, pas ? ROUGE : q.pied > q.lim * 0.86 || q.pied > 0.97 ? VERT : CREME); if (q.lim < 1) { boite(pX, pY, 36, pH * (1 - lim), 'rgba(224,60,40,.26)'); boite(pX - 10, pY + pH * (1 - lim) - 2, 56, 4, ROUGE); } txt('Gaz', pX - 14, pY + pH - 6, `600 15px ${T}`, CREME, 'right');
  // vitesse et régime
  txt(Math.round(q.v), 244, 64, `900 62px ${T}`, pas ? ROUGE : CREME, 'center'); txt('km/h', 322, 82, `600 15px ${T}`, CREME, 'center'); const rX = 148, rW = 200; boite(rX, 98, rW, 10, 'rgba(241,232,214,.18)'); boite(rX + rW * 0.86, 98, rW * 0.1, 10, 'rgba(95,174,46,.6)'); boite(rX + rW * 0.975, 98, rW * 0.025, 10, ROUGE); boite(rX, 98, rW * clamp01(q.x), 10, q.x > 0.985 ? ROUGE : q.x > 0.86 ? VERT : CREME); txt(q.x > 0.985 ? 'Moteur en butée' : 'Régime', rX + rW / 2, 120, `600 15px ${T}`, q.x > 0.985 ? ROUGE : CREME);
  // moteur, pneus, bouteille
  [['Moteur', q.T, 1.14, 1], ['Pneus', q.Tp, 1.12, 0.96], ['Nitro', q.nitro, 1, 0]].forEach(([n, v, m, r], i) => { const y = 47 + i * 32, c = r ? (v > r ? ROUGE : v > r * 0.86 ? SOLEIL : VERT) : '#4aa8ff'; txt(i === 0 && q.mort ? 'Cassé' : n, 10, y, `600 16px ${T}`, v > r && r ? ROUGE : CREME, 'left'); boite(60, y - 5, 70, 10, 'rgba(241,232,214,.18)'); boite(60, y - 5, 70 * clamp01(v / m), 10, c); if (r) boite(60 + (70 * r) / m, y - 7, 2, 14, ROUGE); });
}
