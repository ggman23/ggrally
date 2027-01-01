// Ce qui se voit d'un pont quand on n'est pas dessus : la tranche du tablier, son dessous, ses piles ; et l'eau qui n'est pas au niveau du fleuve.
import * as THREE from '../../vendor/three.module.js';
import { clamp01, lerp } from '../util.js';
import { Lot } from './cite.js';

const LARGE = (e) => e.ty.hw + (e.c < 5 ? 1.8 : 0.6), ENTRE = 27;
// un tronçon de rue, ou de voie, en l'air : deux faces, un dessous, et une pile de loin en loin
export function tabliers(W) {
  const { T } = W, G = W.lots(() => new Lot()), beton = W.clair('#a7a298'), ombre = W.clair('#6f6b64'), pile = W.clair('#8f8a80');
  const bande = (L, a, b, za, zb, ea, eb, nx, nz) => { const p = (q, y) => L.pt(q[0], y, q[1], nx, 0, nz, beton, [q[0] + q[1], y, 0, 0], 11, 0.5); L.quad(p(a, za + 0.03), p(b, zb + 0.03), p(b, zb - eb), p(a, za - ea)); };
  const morceau = (P, larg, ep) => { // P : [x, y, tx, ty, z, vide dessous]
    let d = ENTRE * 0.5; for (let k = 1; k < P.length; k++) {
      const a = P[k - 1], b = P[k]; if (a[5] < 1 && b[5] < 1) { d = ENTRE * 0.5; continue; } const L = G.de(a[0], a[1]), e = (q) => Math.min(ep, Math.max(0.25, q[5] * 0.45)), at = (q, s) => [q[0] - q[3] * larg * s, q[1] + q[2] * larg * s], ea = e(a), eb = e(b);
      for (const s of [-1, 1]) bande(L, at(a, s), at(b, s), a[4], b[4], ea, eb, -a[3] * s, a[2] * s); { const p = (q, s, z) => { const [x, y] = at(q, s); return L.pt(x, z, y, 0, -1, 0, ombre, [x, y, 0, 0], 11, 0.5); }; L.quad(p(a, -1, a[4] - ea), p(a, 1, a[4] - ea), p(b, 1, b[4] - eb), p(b, -1, b[4] - eb)); }
      d += Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > ENTRE && b[5] > 2.6 && b[5] < 26) { d = 0; if (T.bord(b[0], b[1], 1, (f, i) => !T.sur?.[i] && Math.abs(T.zs[i] - b[4]) > 2) > 1.4) for (const s of larg > 5 ? [-0.55, 0.55] : [0]) { const [x, y] = at(b, s); W.bloc(L, x, y, b[2], b[3], 0.55, larg > 5 ? 0.9 : larg * 0.6, b[4] - b[5] - 1.6, b[4] - eb, pile, 11, 0.5); } }
    }
  };
  for (const e of T.A) { let P = [], a = false; const fin = () => { if (P.length > 1 && P.some((p) => p[5] >= 1)) morceau(P, LARGE(e), 1.1); P = []; }; for (let q = 0; q < e.n; q++) { const i = e.o + q; if (!e.pont && !T.sur[i]) { fin(); continue; } const z = T.zs[i]; P.push([T.px[i], T.py[i], T.tx[i], T.ty[i], z, z - T.lit(T.px[i], T.py[i])]); } fin(); }
  // passerelles et voies ferrées au-dessus de l'eau
  for (const [src, l] of [[T.pieds, (k) => [0.95, 0.7, 1.35, 1.9][k] + 0.2], [T.rails, () => 2.3]]) for (const s of src) { const P = []; for (let i = 1; i < s.P.length; i++) { const a = s.P[i - 1], b = s.P[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 0.1) continue; const m = Math.max(1, Math.ceil(d / 8)), tx = (b[0] - a[0]) / d, ty = (b[1] - a[1]) / d; for (let k = P.length ? 1 : 0; k <= m; k++) { const x = lerp(a[0], b[0], k / m), y = lerp(a[1], b[1], k / m), z = T.haut(x, y); P.push([x, y, tx, ty, z, T.cote(x, y) < 0.3 ? z - T.lit(x, y) : 0]); } } if (P.some((p) => p[5] >= 1)) morceau(P, l(s.k), 0.7); }
  for (const L of G.tous()) if (L.n) W.fermer(L);
}
// chaque plan d'eau à son altitude ; le grand, lui, reste la nappe qui suit la voiture
export function nappes(W) {
  const { T } = W, V = (P) => P.map((p) => new THREE.Vector2(...p)); for (const q of T.eaux) { if (q.z < 0.15 || q.R[0].length < 3) continue; const F = V(q.R[0]), H = q.R.slice(1).filter((r) => r.length > 2).map(V), P = [...F, ...H.flat()]; let I; try { I = THREE.ShapeUtils.triangulateShape(F, H); } catch { continue; } const g = new THREE.BufferGeometry(), pos = [], nor = []; for (const p of P) { pos.push(p.x, q.z - 0.85, p.y); nor.push(0, 1, 0); } g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    const ix = []; for (const [a, b, c] of I) { const s = (P[b].x - P[a].x) * (P[c].y - P[a].y) - (P[b].y - P[a].y) * (P[c].x - P[a].x); if (s > 0) ix.push(a, c, b); else ix.push(a, b, c); } g.setIndex(ix); g.computeBoundingSphere(); const s = g.boundingSphere, m = W.carreau(g, W.seaM.material, s.center.x, s.center.z, s.radius, 0); m.receiveShadow = true; }
}
// découpe un contour en carrés de `pas` mètres, pour qu'un grand aplat suive la pente
const couper = (P, k, v, s) => { const Q = []; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = (P[j][k] - v) * s, b = (P[i][k] - v) * s; if (a >= 0 !== b >= 0) { const t = clamp01(a / (a - b)); Q.push([lerp(P[j][0], P[i][0], t), lerp(P[j][1], P[i][1], t)]); } if (b >= 0) Q.push(P[i]); } return Q; };
export function draper(P, pas, fn) { let x0 = 1e9, x1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); } for (let u = Math.floor(x0 / pas); u * pas < x1; u++) { const B = couper(couper(P, 0, u * pas, 1), 0, (u + 1) * pas, -1); if (B.length < 3) continue; let y0 = 1e9, y1 = -1e9; for (const p of B) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } for (let v = Math.floor(y0 / pas); v * pas < y1; v++) { const C = couper(couper(B, 1, v * pas, 1), 1, (v + 1) * pas, -1); if (C.length > 2) fn(C); } } }
// le plan qui épouse le mieux le sol sous un contour : z = a + b·x + c·y
export function plan(P, h) { const n = P.length, H = P.map((p) => h(p[0], p[1])); let mx = 0, my = 0, mz = 0; P.forEach((p, i) => { mx += p[0] / n; my += p[1] / n; mz += H[i] / n; }); let a = 0, b = 0, c = 0, d = 0, e = 0; P.forEach((p, i) => { const x = p[0] - mx, y = p[1] - my, z = H[i] - mz; a += x * x; b += x * y; c += y * y; d += x * z; e += y * z; }); const D = a * c - b * b; if (D < 1e-3 * a * c + 1e-6) return () => mz; const u = (d * c - e * b) / D, v = (e * a - d * b) / D; return (x, y) => mz + u * (x - mx) + v * (y - my); }
