// Le profil d'un col, comme dans le journal du Tour : une tranche par morceau de route, sa couleur dit la pente.
import { clamp } from './util.js';
import { profilCol, mesures } from './grandscols.js';

// de la route plate au mur : les pentes, et leur couleur
export const TEINTES = [[3, '#6fb95a'], [6, '#e9c52f'], [9, '#f08a24'], [12, '#d9321f'], [99, '#7d1735']];
export const teinte = (p) => TEINTES.find(([m]) => Math.abs(p) * 100 < m)[1];
const nb = (v) => Math.round(v).toLocaleString('fr-FR');
// petit : pour les cartes, sans un mot. Sinon avec les altitudes, les kilomètres et le passage le plus raide.
export function profilSvg(c, o = {}) {
  const { P, max, ou } = profilCol(c), W = o.petit ? 200 : 640, H = o.petit ? 54 : 190, hb = o.petit ? 0 : 26, ht = o.petit ? 3 : 30, n = P.length - 1, rev = o.sens === 'descend', plat = c.route && !c.cote, hs = P.map((q) => q[1]), h0 = plat ? Math.min(...hs) : P[0][1], h1 = plat ? Math.max(...hs) : P[n][1], e = Math.max(plat ? 90 : 1e-3, h1 - h0), x = (i) => ((rev ? n - i : i) / n) * W, y = (h) => ht + (1 - (h - h0 + e * 0.16) / (e * 1.16)) * (H - hb - ht), de = o.part ? mesures(c, o.part).de : 0; let s = '';
  for (let i = 0; i < n; i++) { const p = (P[i + 1][1] - P[i][1]) / ((P[i + 1][0] - P[i][0]) * 1000), a = x(i), b = x(i + 1); s += `<path d="M${a.toFixed(1)} ${H - hb}V${y(P[i][1]).toFixed(1)}L${(b + (rev ? -0.4 : 0.4)).toFixed(1)} ${y(P[i + 1][1]).toFixed(1)}V${H - hb}Z" fill="${teinte(p)}"${(i + 0.5) / n < de ? ' opacity=".28"' : ''}/>`; }
  const ligne = `<path d="M${P.map((q, i) => `${x(i).toFixed(1)} ${y(q[1]).toFixed(1)}`).join('L')}" fill="none" stroke="#17181a" stroke-width="${o.petit ? 2.5 : 3.5}" stroke-linejoin="round"/>`; if (o.petit) return `<svg class="prof petit" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${s}${ligne}</svg>`;
  const pas = c.km > 40 ? 10 : c.km > 16 ? 5 : c.km > 7 ? 2 : 1; let t = ''; for (let k = pas; k < c.km - pas * 0.4; k += pas) { const X = (k / c.km) * W; t += `<path d="M${X.toFixed(1)} ${H - hb}v5" stroke="#17181a" stroke-width="2"/><text x="${X.toFixed(1)}" y="${H - 7}" text-anchor="middle">${k} km</text>`; }
  const im = Math.round((ou / c.km) * n), pres = Math.abs(x(im) - x(0)) < 190, xm = rev ? clamp(x(im) + 12, 8, W - 130) : clamp(x(im) - 12, 130, W - 8), ya = (i) => y(P[i][1]) - 8, yt = Math.max(46, ya(im) - (pres ? 34 : 14));
  return `<svg class="prof" viewBox="0 0 ${W} ${H}" role="img" aria-label="Profil : ${nb(c.alt[0])} à ${nb(c.alt[1])} mètres, ${Math.round(max)} % au plus raide">${s}${ligne}${t}<text class="g" x="${rev ? W - 4 : 4}" y="${ya(Math.round(n * 0.13)).toFixed(1)}" text-anchor="${rev ? 'end' : 'start'}">${nb(plat ? P[0][1] : c.alt[0])} m</text><text class="g" x="${rev ? 4 : W - 4}" y="${plat ? ya(Math.round(n * 0.9)).toFixed(1) : 23}" text-anchor="${rev ? 'start' : 'end'}">${nb(plat ? P[n][1] : c.alt[1])} m</text><path d="M${x(im).toFixed(1)} ${(ya(im) + 5).toFixed(1)}V${(yt - 4).toFixed(1)}" stroke="#17181a" stroke-width="2"/><text class="m" x="${xm.toFixed(1)}" y="${yt.toFixed(1)}" text-anchor="${rev ? 'start' : 'end'}">jusqu'à ${Math.round(max)} %</text></svg>`;
}
export const legendePente = () => `<p class="lpente" aria-hidden="true">${TEINTES.map(([m, c], i) => `<span><i style="background:${c}"></i>${i === 0 ? 'moins de 3 %' : i === 4 ? 'plus de 12 %' : `${TEINTES[i - 1][0]} à ${m} %`}</span>`).join('')}</p>`;

// la bande du tableau de bord : la route qui reste, et où l'on en est
export class Bande {
  constructor(T, W = 660, H = 120) {
    const a = T.mont.dep, b = T.mont.fin, c = (this.b = document.createElement('canvas')), g = c.getContext('2d'); c.width = this.W = W; c.height = this.H = H; this.T = T; this.a = a; this.n = b - a; this.m = 8; let lo = 1e9, hi = -1e9; for (let i = a; i <= b; i++) { lo = Math.min(lo, T.el[i]); hi = Math.max(hi, T.el[i]); } this.lo = lo; this.hi = hi;
    const l = W - 2 * this.m, K = 90; this.y = (h) => 34 + (1 - (h - lo + (hi - lo) * 0.14) / ((hi - lo) * 1.14 || 1)) * (H - 42); g.lineJoin = 'round'; for (let k = 0; k < K; k++) { const i = a + Math.round((k / K) * this.n), j = a + Math.round(((k + 1) / K) * this.n); g.fillStyle = teinte((T.el[j] - T.el[i]) / ((j - i) * T.ds)); g.beginPath(); g.moveTo(this.m + (k / K) * l, H - 4); g.lineTo(this.m + (k / K) * l, this.y(T.el[i])); g.lineTo(this.m + ((k + 1) / K) * l + 0.6, this.y(T.el[j])); g.lineTo(this.m + ((k + 1) / K) * l + 0.6, H - 4); g.fill(); }
    for (const [w, s] of [[7, 'rgba(23,24,26,.9)'], [3, '#fffaf0']]) { g.lineWidth = w; g.strokeStyle = s; g.beginPath(); for (let k = 0; k <= 160; k++) { const i = a + Math.round((k / 160) * this.n); g.lineTo(this.m + (k / 160) * l, this.y(T.el[i])); } g.stroke(); } g.fillStyle = 'rgba(255,250,240,.75)'; for (const f of [0.25, 0.5, 0.75]) g.fillRect(this.m + f * l - 1, H - 16, 2, 12);
  }
  x(c) { return this.m + clamp((c.i - this.a) / this.n, 0, 1) * (this.W - 2 * this.m); }
  dessiner(g, r) {
    const { W, H, T } = this, p = r.player, X = this.x(p); g.clearRect(0, 0, W, H); g.drawImage(this.b, 0, 0); g.fillStyle = 'rgba(14,14,15,.5)'; g.fillRect(this.m, this.y(this.hi), X - this.m, H - 4 - this.y(this.hi)); for (const c of r.racers) if (c !== p && !c.dead) this.pion(g, this.x(c), this.y(T.el[c.i]), 6, c.color); this.pion(g, X, this.y(T.el[p.i]), 10, '#ffc21a');
  }
  pion(g, x, y, r, c) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 3; g.strokeStyle = '#17181a'; g.stroke(); }
}
