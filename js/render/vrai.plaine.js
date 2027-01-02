// Rendu réaliste des grands circuits et des spéciales : le même tracé et les mêmes abords que World2, posés dans un pays qui va
// jusqu'à l'horizon. Les gros objets (tribunes, immeubles, palmiers) sont mis en place une fois pour toutes et se voient de loin.
import * as THREE from '../../vendor/three.module.js';
import { clamp, clamp01, lerp, smooth, rng, vnoise, fbm } from '../util.js';
import { World2 } from './world2.js';
import { Massif } from './massif.js';
import { Reel } from './vrai.js';
import { matieres } from './vrai.sol.js';
import { plaineDe } from './vrai.lieux.js';

const CELL = 32, ZONE = 224, RIEN = [], FORET = new Set(['pine', 'tree', 'bush']);
// ce qui se voit de loin, et jusqu'où
const PORTEE = { gstand: 1500, bleach: 900, garage: 1200, motorhome: 500, bldg: 2600, roofkit: 420, floodl: 1000, lamp: 500, chalet: 1100, chalet2: 1100, palm: 900, acacia: 900, yacht: 1300, vine: 420, bus: 500, tent: 450 };
const ARBRES = new Set(['palm', 'acacia']);
const PIED = { bank: 3.4, snowbank: 3.2, dune: 7.5, roche: 4.2, stone: 0.9, haie: 1, paille: 0.9 };

// des collines ou des montagnes autour d'un décor `w0`, de plus en plus hautes quand on s'éloigne de la piste
export function horizon(w0) {
  const { T, J } = w0, G = 40, M = 1100, x0 = T.x0 - M, y0 = T.y0 - M, w = Math.ceil((T.x1 - T.x0 + 2 * M) / G) + 1, h = Math.ceil((T.y1 - T.y0 + 2 * M) / G) + 1, D = new Float32Array(w * h).fill(1e6), r2 = Math.SQRT2;
    for (let i = 0; i < T.n; i += 4) D[Math.round((T.py[i] - y0) / G) * w + Math.round((T.px[i] - x0) / G)] = 0; const min = (q, v) => { if (v < D[q]) D[q] = v; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * w + i; if (i) min(q, D[q - 1] + 1); if (j) { min(q, D[q - w] + 1); if (i) min(q, D[q - w - 1] + r2); if (i < w - 1) min(q, D[q - w + 1] + r2); } }
    for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const q = j * w + i; if (i < w - 1) min(q, D[q + 1] + 1); if (j < h - 1) { min(q, D[q + w] + 1); if (i) min(q, D[q + w - 1] + r2); if (i < w - 1) min(q, D[q + w + 1] + r2); } }
    // distance à la piste, même très loin
    w0.ecart = (x, y) => { const u = (x - x0) / G, v = (y - y0) / G, a = clamp(u, 0, w - 1.001), b = clamp(v, 0, h - 1.001), i = a | 0, j = b | 0, f = a - i, k = b - j, q = j * w + i; return lerp(lerp(D[q], D[q + 1], f), lerp(D[q + w], D[q + w + 1], f), k) * G + Math.hypot(u - a, v - b) * G; };
    const sd = T.seed, H0 = w0.H, A = J.relief * (T.mont ? 0.6 : 1), P = J.pic, L = P ? 620 : 380;
    w0.collines = (x, y) => { if (!A) return 0; const d = w0.ecart(x, y); if (d < 70) return 0; const n = fbm(x / L + 31, y / L + 17, 3, sd + 41), c = 1 - Math.abs(2 * fbm(x / 760 + 5, y / 760 + 9, 3, sd + 43) - 1), m = smooth(70, P > 0.5 ? 1500 : 700, d), t = m * (lerp(Math.max(0, n - 0.3) * 1.55, 0.18 + 0.95 * c * c, P) * A) + (P ? smooth(1400, 3600, d) * A * P * (0.5 + 1.1 * c * c) : 0); return w0.th.water ? t * clamp01(-w0.seaW(x, y) * 7) : t; };
    w0.H = (x, y, w1 = T.wallAt(x, y)) => (w1 < 59 && !J.petit ? H0(x, y, w1) : H0(x, y, w1) + w0.collines(x, y));
  }
export class VraiPlaine extends Reel(World2) {
  constructor(r, T, q, nuit, vif) { super(r, T, q, nuit, vif); this.J = plaineDe(T, this.th); this.foc = { value: new THREE.Vector4(1e6, 1e6, 100, 0) }; this.ch = new Float32Array(6); this.zones = []; this.maxCells = 1e9; this.pied = PIED[T.mont ? this.th.vide || this.th.wall : this.th.wall] ?? 0.02; }

  // --- le relief : celui de World2 au bord de la piste, puis des collines ou des montagnes -----------------------------
  heights() {
    super.heights(); horizon(this);
  }
  // --- ce qui couvre le sol : [forêt, roche, neige, cultures, eau, -]
  taillis(x, y) { const sd = this.T.seed; return vnoise(x / 46, y / 46, sd + 61) * 0.42 + vnoise(x / 168, y / 168, sd + 62) * 0.58; }
  parts(x, y, W = this.ch, w = this.T.wallAt(x, y)) {
    const { J } = this, d = w > 58 ? this.ecart(x, y) : w; W.fill(0); W[2] = J.blanc; const fo = J.bois ? smooth(-0.045, 0.045, this.taillis(x, y) - this.seuil) * smooth(1.5, 11, w) : 0; W[0] = fo; if (J.champs && d > 90) { const c = vnoise(x / 210 + 4, y / 210 + 8, this.T.seed + 66); W[3] = smooth(0.52, 0.6, c + 0.12 * J.champs) * smooth(90, 150, d) * (1 - fo); } return W;
  }
  genre(x, y) { if (this.th.water && this.seaW(x, y) > -0.035) return 4; return this.J.bois && this.taillis(x, y) > this.seuil ? 1 : 0; }
  gros(x, y) { return this.H(x, y); }
  get etage() { const m = this.T.mont; return (this.eta ||= m ? { lim: m.arbres, nev: m.neige, ep: 0.1 } : this.J.pic > 0.5 ? { lim: this.J.relief * 0.55, nev: 1e6, ep: 0.6 } : { lim: 1e6, nev: 1e6, ep: 1 }); }
  get cadre() { const T = this.T; return (this.cad0 ||= [T.x0 - 2600, T.y0 - 2600, T.x1 + 2600, T.y1 + 2600]); }
  mure() { return false; }

  // --- matières, sol lointain, forêts ------------------------------------------------------------------------------
  moreMaterials() { super.moreMaterials(); this.seuiller(); matieres(this, this.PS, this.J); }
  // à partir de quelle valeur du bruit la forêt commence, pour couvrir la part de pays voulue
  seuiller() { if (this.J.bois) { const V = [], T = this.T; for (let j = 0; j < 40; j++) for (let i = 0; i < 40; i++) V.push(this.taillis(lerp(T.x0, T.x1, i / 39), lerp(T.y0, T.y1, j / 39))); V.sort((a, b) => a - b); this.seuil = V[Math.min(V.length - 1, Math.floor((1 - this.J.bois) * V.length))]; } }
  // le sol jusqu'à l'horizon : serré autour du circuit, de plus en plus large ensuite
  lointain() {
    const T = this.T, pas = this.q.terrain > 2.2 ? 20 : 16, axe = (a, b) => { const L = []; for (let v = a - 260; v <= b + 260; v += pas) L.push(v); for (let s = pas * 1.12, lo = L[0], hi = L[L.length - 1]; s < 760; s *= 1.12) { L.unshift((lo -= s)); L.push((hi += s)); } return L; }, X = axe(T.x0, T.x1), Y = axe(T.y0, T.y1), W = new Float32Array(6);
    this.grille(X.length, Y.length, (i, j) => { const x = X[i], y = Y[j], w = T.wallAt(x, y); let h = this.H(x, y, w); if (w < 18) h = Math.min(h, this.T.mont ? T.mont.alt(x, y, w) : 0) - 1.3 * (1 - smooth(8, 18, w)); return [x, y, h, this.parts(x, y, W, w), this.T.mont ? 7 : 5]; }, 24);
    if (this.seaM) { this.seaM.scale.setScalar(24); this.seaM.material.opacity = 1; this.seaM.material.transparent = false; this.seaM.material.color.multiplyScalar(0.34); this.seaM.material.roughness = 0.12; }
  }
  dalles(r, P) { Massif.prototype.dalles.call(this, this.pres ?? r, P); }
  refresh(x, z, r, P) { this.pres = r; super.refresh(x, z, Math.max(r, this.N.objets), P); }
  makePools() { this.lointain(); this.forets(); this.figer(); super.makePools(); }
  // le ruban reçoit la même peinture que le sol voisin
  ribbon() {
    super.ribbon(); const T = this.T, W = new Float32Array(6); for (const [g] of this.geoG) { const P = g.attributes.position, L = new Float32Array(P.count * 4); for (let k = 0; k < P.count; k++) { this.parts(P.getX(k), P.getZ(k), W); L[k * 4] = W[0]; L[k * 4 + 1] = W[1]; L[k * 4 + 2] = W[2]; } g.setAttribute('aL', new THREE.BufferAttribute(L, 4)); }
    const K = [0, 1].map((s) => Uint8Array.from({ length: T.n }, (_, i) => (super.kind(i, s) === 'rail' ? 1 : 0))); this.glissieres((s, i) => K[s][i] === 1, T.def.style === 'route' || T.mont || T.def.epoque < 1975 ? [-0.14, 0.2] : [-0.3, 0.02, 0.34]);
  }
  kind(i, s) { const k = super.kind(i, s); return k === 'rail' ? 'none' : k; }

  // --- les gros objets, posés par quartiers ---------------------------------------------------------------------------
  // tout le pays est semé au chargement : ce qui est petit reste par cases, ce qui est gros devient un décor fixe
  figer() {
    const { T, th } = this, F = th.flora, Z = new Map(), C = Math.ceil; this.th = { ...th, flora: F.filter((f) => !FORET.has(f[0])).map((f) => (f[0] === 'palm' && this.J.bois > 0.3 ? [f[0], f[1], Math.min(f[2], 1.6), ...f.slice(3)] : f)) }; const pose = (o) => { const e = ARBRES.has(o.t.split('|')[0]) ? 88 : ZONE, z = `${o.t}@${Math.floor(o.x / e)},${Math.floor(o.y / e)}`; (Z.get(z) || Z.set(z, []).get(z)).push(o); };
    for (let i = Math.floor(T.x0 / CELL) - 1; i <= C(T.x1 / CELL); i++) for (let j = Math.floor(T.y0 / CELL) - 1; j <= C(T.y1 / CELL); j++) { const k = i * 65536 + j; if (!this.fixed.has(k) && T.wallAt((i + 0.5) * CELL, (j + 0.5) * CELL) > 59) continue; const L = World2.prototype.cell.call(this, i, j), petit = []; for (const o of L) { if (PORTEE[o.t.split('|')[0]]) pose(o); else petit.push(o); } if (petit.length) this.cells.set(k, petit); else this.cells.delete(k); }
    if (this.J.bati && th.city) this.faubourgs(pose); this.seme = this.fige = true; const c = new THREE.Color();
    for (const [z, L] of Z) { const t = z.slice(0, z.indexOf('@')), [type, v] = t.split('|'), meshes = this.modele(type)(+v).map(([g, k, de = 0, a = 1e6], ix) => { const kg = t + ix, geo = ((this.geos ||= new Map()).get(kg) || this.geos.set(kg, this.keep(g)).get(kg)), q = new THREE.InstancedMesh(geo, this.M[k], L.length); L.forEach((o, i) => { q.setMatrixAt(i, o.m); if (type === 'bldg') q.setColorAt(i, c.set(o.c || '#ffffff')); }); q.castShadow = type !== 'roofkit' && !de; q.userData.de = de; q.userData.a = a; q.receiveShadow = true; q.computeBoundingSphere(); this.scene.add(q); this.keep(q); return q; }), S = meshes[0].boundingSphere; this.zones.push({ x: S.center.x, y: S.center.z, r: S.radius, p: PORTEE[type], meshes }); }
    this.th = { ...this.th, flora: this.th.flora.filter((f) => !PORTEE[f[0]]), city: null, water: null }; this.zx = 1e9;
  }
  cell(cx, cy) { return this.seme ? this.cells.get(cx * 65536 + cy) || RIEN : super.cell(cx, cy); }
  // la ville continue derrière les deux premières rangées, de plus en plus haute vers son centre
  faubourgs(pose) {
    const { T, th, J } = this, R = rng(T.seed * 7 + 5), C = th.city, P = 31, M = 620, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), coeur = [lerp(T.x0, T.x1, R()), lerp(T.y0, T.y1, R())];
    for (let y = T.y0 - M; y < T.y1 + M; y += P) for (let x = T.x0 - M; x < T.x1 + M; x += P) { const X = x + R.range(-4, 4), Y = y + R.range(-4, 4), a = R(), b = R(), h0 = R(), w = T.wallAt(X, Y); if (w < 58 || a > J.bati * 0.86 || this.ecart(X, Y) > 640 || (th.water && this.seaW(X, Y) > -0.09)) continue; const cl = smooth(900, 150, Math.hypot(X - coeur[0], Y - coeur[1])), h = lerp(C.h[0], C.h[1], h0) * (1.1 + (J.relief > 100 ? 0.2 : 2.4) * cl * b * b + (b > 0.94 && J.relief < 100 ? 2.2 : 0)), W = R.range(11, 21), D = R.range(11, 20), sol = Math.min(this.H(X - 8, Y - 8), this.H(X + 8, Y + 8), this.H(X, Y)); q.setFromAxisAngle(up, R.int(0, 1) * 1.5708 + 0.04 * (b - 0.5)); pose({ t: 'bldg|0', m: m.clone().compose(new THREE.Vector3(X, sol - 0.5, Y), q, new THREE.Vector3(W, h, D)), c: C.wall[(a * 977 | 0) % C.wall.length], x: X, y: Y }); }
  }
  update(dt, focus) {
    super.update(dt, focus); const s = this.sun, e = this.elF || 0, r = this.viewR || 95; s.target.position.y += e; s.position.y += e; this.foc.value.set(focus.x, focus.z, r, 1); if (this.pret) this.poser(2.5); this.pret = true;
    if (!(Math.hypot(focus.x - (this.zx ?? 1e9), focus.z - this.zy) < 24)) { this.zx = focus.x; this.zy = focus.z; const T = this.T; for (const z of this.zones) { const d = Math.hypot(z.x - focus.x, z.y - focus.z) - z.r; for (const q of z.meshes) q.visible = d < z.p && (!q.userData.de || d >= q.userData.de) && d < q.userData.a; } for (const [c0, m, ...B] of this.morceaux) { const i = (c0 + (m >> 1)) % T.n, v = Math.hypot(T.px[i] - focus.x, T.py[i] - focus.z) < 620; for (const b of B) if (b) b.visible = v; } }
  }
}
// ce que le massif sait déjà faire : la grille du sol lointain, et les dalles proches préparées au fil de l'eau
for (const k of ['grille', 'poser', 'tile']) VraiPlaine.prototype[k] = Massif.prototype[k];
