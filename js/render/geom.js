// Outils de géométrie : fusion de formes colorées en un seul maillage.
import * as THREE from '../../vendor/three.module.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _n = new THREE.Matrix3();
export function mat(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
}

// Le rendu réaliste monte les voitures avec les mêmes appels : `FIN.on` arrondit les arêtes, profile les ailes et note la matière
// de chaque pièce (rugosité, métal) à la place des coordonnées de texture. `FIN.gros` : la voiture du joueur, plus fouillée.
export const FIN = { on: false, gros: 0 };
export const enFin = (gros, f) => { const a = { ...FIN }; FIN.on = true; FIN.gros = gros; try { return f(); } finally { Object.assign(FIN, a); } };
const MT = new Map();
export function matiere(c) { // d'après la couleur : caoutchouc et plastique, acier, verre des phares, peinture
  if (MT.has(c)) return MT.get(c); _c.set(c); _c.convertLinearToSRGB(); const a = Math.max(_c.r, _c.g, _c.b), b = Math.min(_c.r, _c.g, _c.b), s = a ? (a - b) / a : 0; const m = a < 0.2 ? [0.58, 0] : s < 0.11 && a < 0.45 ? [0.46, 0.55] : s < 0.11 && a < 0.9 ? [0.27, 0.9] : a > 0.97 && s > 0.02 && s < 0.5 && _c.r >= _c.g && _c.g > _c.b ? [0.07, 0] : [0.27, 0.05]; MT.set(c, m); return m;
}
const VITRES = new Set(['#8fb3bf', '#7fa8b8', '#9fc4d4', '#9fc4d8', '#6f97a8']), FUMEE = [0.05, 0.35]; // les pare-brise des engins ouverts : du verre fumé, comme celui des autres voitures
export class Mesher {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  add(geo, color = '#fff', m = null, tint = null) {
    const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, C = geo.attributes.color, off = this.p.length / 3;
    if (m) _n.getNormalMatrix(m);
    const flip = m && m.determinant() < 0, vit = FIN.on && VITRES.has(color), mt = FIN.on && (vit ? FUMEE : this.mt || matiere(color));
    _c.set(vit ? '#18222b' : color);
    for (let k = 0; k < P.count; k++) {
      _v.fromBufferAttribute(P, k); if (m) _v.applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z);
      const Y = _v.y; _v.fromBufferAttribute(N, k); if (m) _v.applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z);
      const f = tint ? tint(Y, _v.y, k) : 1;
      if (C) this.c.push(C.getX(k) * _c.r * f, C.getY(k) * _c.g * f, C.getZ(k) * _c.b * f); else this.c.push(_c.r * f, _c.g * f, _c.b * f);
      if (mt) this.u.push(mt[0], mt[1]); else if (U) this.u.push(U.getX(k), U.getY(k)); else this.u.push(0, 0);
    }
    const I = geo.index, cnt = I ? I.count : P.count;
    for (let k = 0; k < cnt; k += 3) {
      const a = I ? I.getX(k) : k, b = I ? I.getX(k + 1) : k + 1, c = I ? I.getX(k + 2) : k + 2;
      if (flip) this.i.push(off + a, off + c, off + b); else this.i.push(off + a, off + b, off + c);
    }
    return this;
  }
  box(w, h, d, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { if (FIN.on) return h <= 0.061 && d > 0.6 && w > 0.1 && w < 1 && rz && !rx && !ry ? this.add(aileGeo(w, d), color, mat(x, y, z, 0, 0, -Math.abs(rz))) : this.add(boxFine(w, h, d), color, mat(x, y, z, rx, ry, rz)); return this.add(boxGeo(w, h, d), color, mat(x, y, z, rx, ry, rz)); }
  cyl(r1, r2, h, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 12, open = false) { if (FIN.on) seg = Math.max(seg, r1 + r2 > 0.3 ? (FIN.gros ? 32 : 20) : r1 + r2 > 0.1 ? (FIN.gros ? 16 : 10) : seg); return this.add(cylGeo(r1, r2, h, seg, open), color, mat(x, y, z, rx, ry, rz)); }
  get empty() { return !this.p.length; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    return g;
  }
}
const cache = {};
// boîte aux arêtes chanfreinées : accroche la lumière, évite l'aspect « cube »
export function boxGeo(w, h, d) {
  const k = `b${w}|${h}|${d}`; if (cache[k]) return cache[k];
  const c = Math.min(w, h, d) * 0.14, X = w / 2, Y = h / 2, Z = d / 2, p = [], n = [];
  const quad = (a, b, e, f) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [f[0] - a[0], f[1] - a[1], f[2] - a[2]]; let N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...N) || 1; N = N.map((q) => q / l); for (const q of [a, b, e, a, e, f]) { p.push(...q); n.push(...N); } };
  const tri = (a, b, e) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]]; let N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...N) || 1; N = N.map((q) => q / l); for (const q of [a, b, e]) { p.push(...q); n.push(...N); } };
  const out = (pts, dir) => { // oriente la face vers l'extérieur
    const [a, b, e] = pts, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
    const N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const ok = N[0] * dir[0] + N[1] * dir[1] + N[2] * dir[2] > 0, q = ok ? pts : pts.slice().reverse();
    if (q.length === 4) quad(...q); else tri(...q);
  };
  for (const s of [-1, 1]) {
    out([[s * X, -Y + c, -Z + c], [s * X, Y - c, -Z + c], [s * X, Y - c, Z - c], [s * X, -Y + c, Z - c]], [s, 0, 0]);
    out([[-X + c, s * Y, -Z + c], [X - c, s * Y, -Z + c], [X - c, s * Y, Z - c], [-X + c, s * Y, Z - c]], [0, s, 0]);
    out([[-X + c, -Y + c, s * Z], [X - c, -Y + c, s * Z], [X - c, Y - c, s * Z], [-X + c, Y - c, s * Z]], [0, 0, s]);
    for (const t of [-1, 1]) {
      out([[s * X, t * (Y - c), -Z + c], [s * X, t * (Y - c), Z - c], [s * (X - c), t * Y, Z - c], [s * (X - c), t * Y, -Z + c]], [s, t, 0]);
      out([[s * X, -Y + c, t * (Z - c)], [s * X, Y - c, t * (Z - c)], [s * (X - c), Y - c, t * Z], [s * (X - c), -Y + c, t * Z]], [s, 0, t]);
      out([[-X + c, s * Y, t * (Z - c)], [X - c, s * Y, t * (Z - c)], [X - c, s * (Y - c), t * Z], [-X + c, s * (Y - c), t * Z]], [0, s, t]);
      for (const r of [-1, 1]) out([[s * X, t * (Y - c), r * (Z - c)], [s * (X - c), t * Y, r * (Z - c)], [s * (X - c), t * (Y - c), r * Z]], [s, t, r]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  // coordonnées de texture par projection sur la face dominante
  const uv = []; for (let i = 0; i < p.length; i += 3) { const a = Math.abs(n[i]), b = Math.abs(n[i + 1]), e = Math.abs(n[i + 2]); if (b >= a && b >= e) uv.push(p[i] / w + 0.5, p[i + 2] / d + 0.5); else if (a >= e) uv.push(p[i + 2] / d + 0.5, p[i + 1] / h + 0.5); else uv.push(p[i] / w + 0.5, p[i + 1] / h + 0.5); }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return (cache[k] = g);
}
// la même boîte, vue d'un œil : les chanfreins passent d'une face à l'autre sans cassure, l'arête paraît arrondie
export function boxFine(w, h, d) {
  const k = `f${w}|${h}|${d}`; if (cache[k]) return cache[k]; const c = Math.min(0.045, Math.min(w, h, d) * 0.3), X = w / 2, Y = h / 2, Z = d / 2, P = [], N = [], I = [], id = {};
  const s = (a, x, y, z) => { const q = `${a}${x}${y}${z}`; if (id[q] == null) { id[q] = P.length / 3; P.push(x * (a === 0 ? X : X - c), y * (a === 1 ? Y : Y - c), z * (a === 2 ? Z : Z - c)); N.push(a === 0 ? x : 0, a === 1 ? y : 0, a === 2 ? z : 0); } return id[q]; };
  const face = (L) => { const [a, b, e] = L.map((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]), u = b.map((v, i) => v - a[i]), v = e.map((q, i) => q - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = [0, 1, 2].reduce((t, i) => t + n[i] * (a[i] + e[i]), 0); const Q = m > 0 ? L : L.slice().reverse(); I.push(Q[0], Q[1], Q[2]); if (Q.length > 3) I.push(Q[0], Q[2], Q[3]); };
  for (const a of [0, 1, 2]) for (const t of [-1, 1]) face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => (a === 0 ? s(0, t, p, q) : a === 1 ? s(1, p, t, q) : s(2, p, q, t))));
  for (const p of [-1, 1]) for (const q of [-1, 1]) { face([s(0, p, q, -1), s(0, p, q, 1), s(1, p, q, 1), s(1, p, q, -1)]); face([s(0, p, -1, q), s(0, p, 1, q), s(2, p, 1, q), s(2, p, -1, q)]); face([s(1, -1, p, q), s(1, 1, p, q), s(2, 1, p, q), s(2, -1, p, q)]); for (const r of [-1, 1]) face([s(0, p, q, r), s(1, p, q, r), s(2, p, q, r)]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return (cache[k] = g);
}
// un plan d'aile : bord d'attaque rond vers l'avant, bord de fuite mince, cambré pour appuyer
export function aileGeo(c, e) {
  const k = `a${c}|${e}`; if (cache[k]) return cache[k]; const n = 7, ep = Math.min(0.16, Math.max(0.09, 0.045 / c)), hi = [], lo = []; for (let i = 0; i <= n; i++) { const t = 0.5 - 0.5 * Math.cos(Math.PI * i / n), y = 5 * ep * (0.2969 * Math.sqrt(t) - 0.126 * t - 0.3516 * t * t + 0.2843 * t ** 3 - 0.1015 * t ** 4), m = -0.3 * t * (1 - t); hi.push([(0.5 - t) * c, (m + y) * c]); if (i && i < n) lo.unshift([(0.5 - t) * c, (m - y) * c]); }
  const T = [...hi, ...lo], M = T.length, P = [], N = [], I = []; for (const s of [-1, 1]) for (let i = 0; i < M; i++) { const a = T[(i + M - 1) % M], b = T[(i + 1) % M], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; P.push(T[i][0], T[i][1], s * e / 2); N.push(i === n ? -1 : dy / l, i === n ? 0 : -dx / l, 0); }
  for (let i = 0; i < M; i++) { const j = (i + 1) % M; I.push(i, j, M + i, j, M + j, M + i); } for (const s of [-1, 1]) { const o = P.length / 3; for (const [x, y] of T) { P.push(x, y, s * e / 2); N.push(0, 0, s); } for (let i = 1; i < M - 1; i++) if (s > 0) I.push(o, o + i, o + i + 1); else I.push(o, o + i + 1, o + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return (cache[k] = g);
}
export function cylGeo(r1, r2, h, seg = 12, open = false) { const k = `c${r1}|${r2}|${h}|${seg}|${open}`; return (cache[k] ||= new THREE.CylinderGeometry(r1, r2, h, seg, 1, open)); }
// la visière d'un casque de rayon r : une vitre fumée qui épouse la coque (rendu réaliste), une plaque sombre sinon
export function visiere(T, x, y, z, r, seg = [0.1, 0.08, 0.2, 0.1, 0.01], rz = 0) {
  if (!FIN.on) return T.box(seg[0], seg[1], seg[2], '#101418', x + seg[3], y + seg[4], z);
  T.mt = [0.06, 0.25]; T.add(new THREE.SphereGeometry(r * 1.035, FIN.gros ? 20 : 12, 6, Math.PI - 1.12, 2.24, Math.PI / 2 - 0.34, 0.62), '#0b0e14', mat(x, y, z, 0, 0, rz)); T.mt = null;
  T.add(new THREE.SphereGeometry(r * 0.9, 12, 8), '#17181b', mat(x - r * 0.06, y - r * 0.52, z, 0, 0, 0, 1, 0.62, 0.94));
}
// la bulle d'une moto : une coque fumée tournée vers l'avant (rendu réaliste), une planchette inclinée sinon
export function bulle(T, w, h, d, c, x, y, z, rz) {
  if (!FIN.on) return T.box(w, h, d, c, x, y, z, 0, 0, rz);
  T.mt = [0.05, 0.35]; T.add(new THREE.SphereGeometry(1, FIN.gros ? 20 : 12, 8, Math.PI - 1.35, 2.7, 0.35, 1.15), '#1a222b', mat(x - w * 0.55, y - h * 0.62, z, 0, 0, 0.16, w * 0.95, h * 1.25, d * 0.56)); T.mt = null;
}
export const sphGeo = (r, a = 12, b = 8) => (cache[`s${r}|${a}|${b}`] ||= new THREE.SphereGeometry(r, a, b));
export const domeGeo = (r, a = 20, b = 8) => (cache[`d${r}|${a}|${b}`] ||= new THREE.SphereGeometry(r, a, b, 0, 6.2832, 0, Math.PI / 2));
export const torusGeo = (r, t, a = 8, b = 16) => (cache[`t${r}|${t}|${a}|${b}`] ||= new THREE.TorusGeometry(r, t, a, b));

// Extrude un profil [décalage, hauteur, vCouleur?] le long d'une ligne 2D fermée ou ouverte.
export function sweep(line, prof, { closed = true, color = null, uvLen = 4, crisp = false } = {}) {
  const n = line.length, m = prof.length, P = [], C = [], U = [], I = []; let s = 0; const col = new THREE.Color();
  for (let i = 0; i <= (closed ? n : n - 1); i++) {
    const a = line[(i - 1 + n) % n], b = line[i % n], c = line[(i + 1) % n];
    let dx = c[0] - a[0], dy = c[1] - a[1];
    if (!closed && i === 0) { dx = c[0] - b[0]; dy = c[1] - b[1]; } if (!closed && i === n - 1) { dx = b[0] - a[0]; dy = b[1] - a[1]; }
    const l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    if (i) s += Math.hypot(b[0] - line[(i - 1) % n][0], b[1] - line[(i - 1) % n][1]);
    for (let j = 0; j < m; j++) { P.push(b[0] + nx * prof[j][0], prof[j][1], b[1] + ny * prof[j][0]); U.push(j / (m - 1), s / uvLen); if (color) { col.set(color(i % n, j, s)); C.push(col.r, col.g, col.b); } }
  }
  const rows = closed ? n : n - 1;
  for (let i = 0; i < rows; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; I.push(a, b, c, b, d, c); }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I); g.computeVertexNormals();
  if (crisp && color) { // une couleur franche par segment, normales conservées
    const f = g.toNonIndexed(), c = f.attributes.color; let k = 0, d = 0;
    for (let i = 0; i < rows; i++) { const a = line[i], b = line[(i + 1) % n]; for (let j = 0; j < m - 1; j++) { col.set(color(i, j, d)); for (let q = 0; q < 6; q++) c.setXYZ(k++, col.r, col.g, col.b); } d += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    return f;
  }
  return g;
}
