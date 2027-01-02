// Rendu réaliste des petits circuits et des arènes : tout ce que World pose reste à sa place, mais le sol, les murs, les façades,
// les arbres et le public changent de matière, et le pays continue jusqu'à l'horizon.
import * as THREE from '../../vendor/three.module.js';
import { clamp, lerp, smooth, rng } from '../util.js';
import { World } from './world.js';
import { Massif } from './massif.js';
import { Reel } from './vrai.js';
import { horizon, VraiPlaine } from './vrai.plaine.js';
import { matieresPetit, solPetit } from './vrai.sol.js';
import { facade } from './vrai.monde.js';
import { petitDe } from './vrai.lieux.js';
import { mat } from './geom.js';

const BORD = 60, VERT = new Set(['tree', 'pine', 'bush']);
// les villes autour : hauteur des immeubles, couleurs, part de terrains vides
const ALENTOUR = { neon: [[9, 34], ['#8a8494', '#7f8a9a', '#a08a86', '#9a948c'], 0.25], port: [[5, 13], ['#9a8a78', '#8e9498', '#a07058', '#a8a294'], 0.5], refinery: [[5, 14], ['#84827c', '#7c8488', '#94806a'], 0.6], arena: [[6, 11], ['#b59c80', '#a78a70', '#c2a78a'], 0.55] };

export class VraiPetit extends Reel(World) {
  constructor(r, T, q, nuit, vif) { super(r, T, q, nuit, vif); this.J = petitDe(T, this.th); this.foc = { value: new THREE.Vector4(1e6, 1e6, 100, 0) }; this.ch = new Float32Array(6); this.morceaux = []; }
  setupHeights() { super.setupHeights(); this.seaW = (x, y) => this.sea(x, y) / 60; horizon(this); }
  get etage() { return (this.eta ||= this.J.pic > 0.5 ? { lim: this.J.relief * 0.55, nev: 1e6, ep: 0.6 } : { lim: 1e6, nev: 1e6, ep: 1 }); }
  get cadre() { const T = this.T; return (this.cad0 ||= [T.x0 - 1600, T.y0 - 1600, T.x1 + 1600, T.y1 + 1600]); }
  mure() { return false; }
  genre(x, y) { if (this.sea(x, y) > -3 || (this.T.ouv && this.ouv?.pris(x, y, 3))) return 4; return this.J.bois && this.taillis(x, y) > this.seuil ? 1 : 0; }

  moreMaterials() { super.moreMaterials(); this.seuiller(); matieresPetit(this, this.PS, this.J); }
  // les murs seuls changent de matière : le décor garde les siennes
  buildBarriers() { const M = this.M; this.M = { ...M, ...this.murs }; super.buildBarriers(); this.M = M; }
  matiereSol(f) { return solPetit(this, this.PS, this.J, f, this.shadeT); }
  garnirSol(g) { const P = g.attributes.position, L = new Float32Array(P.count * 4), W = this.ch; for (let k = 0; k < P.count; k++) { this.parts(P.getX(k), P.getZ(k), W); L.set(W.subarray(0, 4), k * 4); } g.setAttribute('aL', new THREE.BufferAttribute(L, 4)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(P.count * 4), 4)); }
  buildGround() { super.buildGround(); this.lointain(); this.forets(); }
  lointain() {
    const T = this.T, x0 = T.x0 - BORD, x1 = T.x1 + BORD, y0 = T.y0 - BORD, y1 = T.y1 + BORD, axe = (a, b) => { const L = [a, a + 7]; for (let v = a + 40; v < b - 12; v += 40) L.push(v); L.push(b - 7, b); for (let s = 13, lo = a, hi = b; s < 700; s *= 1.13) { L.unshift((lo -= s)); L.push((hi += s)); } return L; }, X = axe(x0, x1), Y = axe(y0, y1), W = new Float32Array(6);
    this.grille(X.length, Y.length, (i, j) => { const x = X[i], y = Y[j], d = Math.min(x - x0, x1 - x, y - y0, y1 - y); return [x, y, this.H(x, y) - (d > 5 ? 9 : 0.12), this.parts(x, y, W), 0]; }, 24);
  }
  buildWater() { const S = this.scene.children, n = S.length; super.buildWater(); const q = S[n]; if (q && !this.lake) { q.scale.set(24, 1, 20); q.position.z = this.seaY - 4 + 1200; } for (const m of S.slice(n)) { m.material.color.multiplyScalar(0.5); m.material.roughness = 0.1; } }

  // --- décor : les arbres viennent de la forêt réaliste, les murs des maisons de la façade commune -----------------------
  trees(n, r, a, b, type, ...o) { if (!VERT.has(type)) super.trees(n, r, a, b, type, ...o); }
  put(type, x, y, a, s, o) { if (!VERT.has(type)) super.put(type, x, y, a, s, o); }
  building(x, y, w, d, h, a, o = {}) { super.building(x, y, w, d, h, a, o); (this.imm ||= []).push([mat(x, this.H(x, y), y, 0, -a, 0, w, h - 0.03, d), (this.facades || {})[o.wall || 'a'] || '#a5917a']); }
  finishBuildings(nuit) {
    const B = this.bld, V = ALENTOUR[this.T.def.theme]; if (B) for (const k of ['a', 'b', 'c']) delete B[k]; super.finishBuildings(nuit); this.imm ||= []; if (V) this.faubourg(V); if (!this.imm.length) return;
    const m = (this.M.bld = facade(this, { roof: this.T.def.theme === 'arena' ? '#8a4a30' : '#6e6b67', neon: this.T.def.theme === 'neon', tile: this.T.def.theme === 'arena' })), g = this.keep(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), C = new THREE.Color(), Z = new Map(); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72).fill(1), 3));
    for (const q of this.imm) { const e = q[0].elements, k = `${Math.floor(e[12] / 160)},${Math.floor(e[14] / 160)}`; (Z.get(k) || Z.set(k, []).get(k)).push(q); } for (const L of Z.values()) { const q = new THREE.InstancedMesh(g, m, L.length); L.forEach(([e, c], i) => { q.setMatrixAt(i, e); q.setColorAt(i, C.set(c)); }); q.castShadow = q.receiveShadow = true; q.computeBoundingSphere(); this.scene.add(q); this.keep(q); }
  }
  faubourg([H, K, vide]) {
    const T = this.T, R = rng(T.seed * 7 + 5), P = 27, M = 520; for (let y = T.y0 - M; y < T.y1 + M; y += P) for (let x = T.x0 - M; x < T.x1 + M; x += P) { const X = x + R.range(-3, 3), Y = y + R.range(-3, 3), a = R(), b = R(), c = R(), W = R.range(11, 19), D = R.range(10, 18), t = R(); if (a < vide || this.ecart(X, Y) > 560 || this.sea(X, Y) > -16 || (X > T.x0 - BORD - 12 && X < T.x1 + BORD + 12 && Y > T.y0 - BORD - 12 && Y < T.y1 + BORD + 12)) continue; this.imm.push([mat(X, Math.min(this.H(X - 6, Y - 6), this.H(X + 6, Y + 6)) - 0.4, Y, 0, 0.06 * (t - 0.5), 0, W, lerp(H[0], H[1], b * b * smooth(560, 120, this.ecart(X, Y)) + 0.25 * c), D), K[clamp((t * K.length) | 0, 0, K.length - 1)]]); }
  }
}
for (const [de, L] of [[Massif, ['grille']], [VraiPlaine, ['parts', 'taillis', 'gros', 'seuiller']]]) for (const k of L) VraiPetit.prototype[k] = de.prototype[k];
