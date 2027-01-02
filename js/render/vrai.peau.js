// Ce qui sert à toutes les carrosseries du rendu réaliste : courbes, planches peintes en mètres, peau lissée, profils d'aile.
// Repère : +x vers l'avant, +y vers le haut, z vers la droite du pilote ; u va de 0 (arrière) à 1 (avant).
import * as THREE from '../../vendor/three.module.js';
import { clamp, clamp01, lerp, smooth } from '../util.js';
import { cv, tex } from './textures.js';

// interpolation monotone (sans dépassement) d'une liste [u, valeur]
export const lisse = (P) => {
  const n = P.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0])); for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return (u) => { if (u <= P[0][0]) return P[0][1]; if (u >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (u > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], t = (u - P[i][0]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * P[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * P[i + 1][1] + (t3 - t2) * h * m[i + 1]; };
};

// --- planches ----------------------------------------------------------------------------------------------------------
// 2048 × 2048 : dessus (0–840), flanc (840–1400), arrière et avant (1400–2040). On dessine en mètres.
export const TA = 2048, ZT = [0, 840], ZF = [840, 560], ZB = [1400, 640], HF = 1.42, NOIR = '#0d0e10';
export class Planches {
  constructor(L, H, hf = HF, n = TA) { const e = n / TA; this.L = L; this.H = H; this.hf = hf; this.n = n; this.c = [cv(n), cv(n / 2), cv(n / 2), cv(n / 2)]; this.g = this.c.map((c) => c.getContext('2d')); this.k = [e, e / 2, e / 2, e / 2]; }
  // zone : 'd' dessus (x, z), 'f' flanc (x, y), 'ar' et 'av' (z, y)
  vers(zone) {
    const { L, H, hf } = this, s = TA / L; const M = zone === 'd' ? [s, 0, 0, ZT[1] / 2 / H, TA / 2, ZT[1] / 2] : zone === 'f' ? [s, 0, 0, -ZF[1] / hf, TA / 2, ZF[0] + ZF[1]] : [511 / H, 0, 0, -ZB[1] / hf, zone === 'ar' ? 512 : 1536, ZB[0] + ZB[1]];
    const Z = zone === 'd' ? [0, 0, TA, ZT[1]] : zone === 'f' ? [0, ZF[0], TA, ZF[1]] : [zone === 'ar' ? 0 : 1024, ZB[0], 1024, ZB[1]];
    this.g.forEach((g, i) => { g.setTransform(1, 0, 0, 1, 0, 0); g.restore(); g.save(); const k = this.k[i]; g.beginPath(); g.rect(Z[0] * k, Z[1] * k, Z[2] * k, Z[3] * k); g.clip(); g.setTransform(...M.map((v) => v * k)); g.lineJoin = g.lineCap = 'round'; }); return this;
  }
  // pose une forme : c couleur, m matière [vernis, rugosité, métal], h relief (0–255, 128 = à plat), e lumière
  met(p, { c, m, h, e, t = 0 }) { const S = [c, m && `rgb(${m.map((v) => Math.round(v * 255)).join()})`, h != null && `rgb(${h},${h},${h})`, e]; this.g.forEach((g, i) => { if (!S[i]) return; if (t) { g.strokeStyle = S[i]; g.lineWidth = t; g.stroke(p); } else { g.fillStyle = S[i]; g.fill(p); } }); return this; }
  joint(p, t = 0.011) { return this.met(p, { c: 'rgba(0,0,0,.82)', h: 40, t }); } // joint entre deux panneaux
}
export const poly = (...P) => { const p = new Path2D(); P.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
export const trait = (...P) => { const p = new Path2D(); P.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); return p; };
export const doux = (r, ...P) => { const p = new Path2D(), n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!i) p.moveTo(...m); else p.arcTo(...a, ...m, r), p.lineTo(...m); } p.arcTo(...P[0], (P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2, r); p.closePath(); return p; };
export const rond = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, 7); return p; };
export const MAT = { peint: [1, 0.36, 0.55], verre: [1, 0.05, 0], noir: [0.15, 0.55, 0], carbone: [0.9, 0.38, 0.1], joint: [0, 0.8, 0], trou: [0, 0.95, 0], feu: [1, 0.12, 0] };

// relief peint → normales
export function normale(c) {
  const n = c.width, A = c.getContext('2d').getImageData(0, 0, n, n).data, o = cv(n), q = o.getContext('2d'), D = q.createImageData(n, n), d = D.data; const h = (x, y) => A[((y < 0 ? 0 : y >= n ? n - 1 : y) * n + (x < 0 ? 0 : x >= n ? n - 1 : x)) * 4];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = (h(x - 1, y) - h(x + 1, y)) / 90, b = (h(x, y + 1) - h(x, y - 1)) / 90, l = 1 / Math.hypot(a, b, 1), i = (y * n + x) * 4; d[i] = (a * l * 0.5 + 0.5) * 255; d[i + 1] = (b * l * 0.5 + 0.5) * 255; d[i + 2] = (l * 0.5 + 0.5) * 255; d[i + 3] = 255; }
  q.putImageData(D, 0, 0); return tex(o, { repeat: false, srgb: false, aniso: 4 });
}

// --- la peau : des couples, du bas de caisse au milieu du toit ---------------------------------------------------------
export function peau(F, B, L, W, fin = 1) { // fin : 1 pour la voiture du joueur, 0 pour les autres, quatre fois plus légères
  const H = W / 2, n = F.n, xc = F.xc, HF = F.hf || 1.42, lf = F.flanc || 0.63, lr = F.raide || 8, plan = (x) => (1 - Math.min(1, Math.abs(x)) ** n) ** (1 / n), aile = (u) => { let w = 0; for (const a of B.ax) w = Math.max(w, Math.exp(-(((u - a) * L / lf) ** lr))); return w; };
  const large = (u) => Math.min(1, F.taille(u) + F.ailes * aile(u)) * H, st = [], N = fin ? 110 : 60, K = fin ? 12 : 7; for (let i = 0; i < K; i++) { const z = Math.sin((i / K) * Math.PI / 2) * plan(xc); st.push([-((1 - z ** n) ** (1 / n)), z, 1]); } for (let i = 0; i <= N; i++) { const x = lerp(-xc, xc, i / N); st.push([x, plan(x), 0]); } for (let i = K - 1; i >= 0; i--) { const z = Math.sin((i / K) * Math.PI / 2) * plan(xc); st.push([(1 - z ** n) ** (1 / n), z, 1]); }
  const canopee = F.canopee || ((u, z, yd) => { const ge = F.vitre[1](u) * H, q = Math.abs(z) / ge, k = u > 0.42 ? u + 0.045 * q ** 2.2 * smooth(0.42, 0.6, u) : u - 0.006 * q * q; return Math.max(0, F.pavillon(k) - 0.055 * q ** 2.6 * smooth(0.02, 0.1, u) - yd); });
  const R = fin ? { c: 11, d: F.pont ? 9 : 4, v: 8, t: 11 } : { c: 8, d: 6, v: 4, t: 6 }, NJ = R.c + R.d + R.v + R.t, demi = st.map(([x, pz, bout]) => {
    const u = x / 2 + 0.5, w = large(u) * pz, ye = F.epaule(u), al = aile(u), A = [], lo = F.bas + 0.07 * smooth(0.93, 1, u) + 0.16 * (1 - smooth(0, 0.07, u)), yd = (z) => F.pont ? F.pont(u, Math.abs(z) / Math.max(0.05, w)) : ye + F.bombe(u) * (1 - Math.min(1, Math.abs(z) / Math.max(0.05, w)) ** 2.2);
    for (let j = 0; j < R.c; j++) { const t = j / (R.c - 1), y = lerp(lo, ye, t), r = lerp(1 - 0.085 * (1 - smooth(0, 0.42, t)) - 0.02 * smooth(0.5, 0.72, t) - 0.09 * smooth(0.72, 1, t) ** 1.6 + 0.014 * Math.exp(-(((t - 0.74) / 0.06) ** 2)), 1 - 0.02 * (1 - smooth(0, 0.3, t)) - (F.pont ? 0.055 * smooth(0.88, 1, t) ** 2 : 0.1 * smooth(0.78, 1, t) ** 2), al); A.push([x * L / 2 * (1 - 0.01 * (1 - t) * bout - 0.022 * smooth(0.55, 1, t) * bout * (x > 0 ? 1 : 0.5)), y, w * r]); }
    const we = A[R.c - 1][2], gb = Math.min(F.vitre[0](u) * H, we * 0.96), gh = Math.min(F.vitre[1](u) * H, gb * 0.985), x0 = A[R.c - 1][0]; for (let j = 1; j <= R.d; j++) { const t = j / R.d, z = lerp(we, gb, t); A.push([x0, F.pont ? yd(z) : lerp(ye, yd(z), smooth(0, 0.5, t)), z]); }
    const yb = yd(gb), yh = yd(gh) + canopee(u, gh, yd(gh)); for (let j = 1; j <= R.v; j++) { const t = j / R.v; A.push([x0, lerp(yb, yh, t), lerp(gb, gh, t) + 0.022 * Math.sin(Math.PI * t) * clamp01((yh - yb) * 4)]); }
    for (let j = 1; j <= R.t; j++) { const t = j / R.t, z = gh * (1 - t); A.push([x0, yd(z) + canopee(u, z, yd(z)), z]); } return { u, bout: bout * Math.sign(x), A };
  });
  // normales par différences sur la grille, puis sommets doublés aux coutures des planches
  const M = NJ, S = demi.length, pos = (i, j) => demi[i].A[j], nor = (i0, j) => { const i = clamp(i0, 1, S - 2), a = pos(Math.max(0, i - 1), j), b = pos(Math.min(S - 1, i + 1), j), c = pos(i, Math.max(0, j - 1)), d = pos(i, Math.min(M - 1, j + 1)), e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - c[0], d[1] - c[1], j === M - 1 ? 0 - c[2] - 0.0001 : d[2] - c[2]]; let N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...N) || 1; N = N.map((v) => v / l); /* la grille tourne toujours dans le même sens : la normale sort d'elle-même, même sur le versant intérieur d'une aile */ if (j === M - 1) N[2] = 0; return N; };
  const P = [], Q = [], U = [], I = [], V = (v) => 1 - v / TA, uvs = { d: (p, s) => [p[0] / L + 0.5, V(ZT[1] / 2 * (1 + s * p[2] / H))], f: (p) => [p[0] / L + 0.5, V(ZF[0] + ZF[1] * (1 - p[1] / HF))], ar: (p, s) => [(512 + 511 * s * p[2] / H) / TA, V(ZB[0] + ZB[1] * (1 - p[1] / HF))], av: (p, s) => [(1536 + 511 * s * p[2] / H) / TA, V(ZB[0] + ZB[1] * (1 - p[1] / HF))] };
  const bloc = (i0, i1, j0, j1, z) => { for (const s of [-1, 1]) { const o = P.length / 3, m = j1 - j0 + 1; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const p = pos(i, j), q = nor(i, j); P.push(p[0], p[1], s * p[2]); Q.push(q[0], q[1], s * q[2]); U.push(...uvs[z](p, s)); } for (let i = 0; i < i1 - i0; i++) for (let j = 0; j < m - 1; j++) { const a = o + i * m + j, b = a + m; if (s > 0) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, a + 1, b, a + 1, b + 1, b); } } };
  const e0 = R.c - 1, e1 = e0 + R.d, e2 = e1 + R.v, e3 = M - 1; bloc(0, K, 0, e0, 'ar'); bloc(K, S - 1 - K, 0, e0, 'f'); bloc(S - 1 - K, S - 1, 0, e0, 'av'); bloc(0, S - 1, e0, e1, 'd'); // la bande des vitres ne se lit de côté que là où il y a une cabine ; ailleurs (capot, ailes) elle se lit de dessus
  let ia = K, ib = S - 1 - K; if (F.pont) { const haut = (i) => pos(i, e2)[1] - pos(i, e1)[1] > 0.06 + 0.35 * Math.abs(pos(i, e1)[2] - pos(i, e2)[2]); while (ia < ib && !haut(ia)) ia++; while (ib > ia && !haut(ib)) ib--; if (ib > ia) { ia = Math.max(K, ia - 1); ib = Math.min(S - 1 - K, ib + 1); } }
  if (ib > ia) bloc(ia, ib, e1, e2, 'f'); bloc(0, ia, e1, e2, 'd'); bloc(ib, S - 1, e1, e2, 'd'); bloc(0, S - 1, e2, e3, 'd');
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return { g, large, H };
}

// profil d'aile extrudé en travers, cambré vers le bas
export const profil = (corde, larg, ep = 0.12, cb = 0.1) => { const up = [], lo = [], n = 14; for (let i = 0; i <= n; i++) { const t = 0.5 - 0.5 * Math.cos(Math.PI * i / n), y = 5 * ep * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1015 * t ** 4), c = -cb * 4 * t * (1 - t); up.push(new THREE.Vector2((0.5 - t) * corde, (c + y) * corde)); lo.unshift(new THREE.Vector2((0.5 - t) * corde, (c - y) * corde)); } const g = new THREE.ExtrudeGeometry(new THREE.Shape([...up, ...lo.slice(1, -1)]), { depth: larg, bevelEnabled: false, steps: 1, curveSegments: 1 }); g.translate(0, 0, -larg / 2); return g; };
export const plaque3 = (pts, e, r = 0.04) => { const s = new THREE.Shape(), n = pts.length; for (let i = 0; i < n; i++) { const a = pts[i], p = pts[(i + n - 1) % n], q = pts[(i + 1) % n], d1 = Math.hypot(p[0] - a[0], p[1] - a[1]), d2 = Math.hypot(q[0] - a[0], q[1] - a[1]), k1 = Math.min(r, d1 / 2) / d1, k2 = Math.min(r, d2 / 2) / d2, A = [a[0] + (p[0] - a[0]) * k1, a[1] + (p[1] - a[1]) * k1], C = [a[0] + (q[0] - a[0]) * k2, a[1] + (q[1] - a[1]) * k2]; if (i) s.lineTo(...A); else s.moveTo(...A); s.quadraticCurveTo(a[0], a[1], ...C); } s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: e, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1, curveSegments: 5 }); g.translate(0, 0, -e / 2); return g; };
