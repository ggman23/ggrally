// Rendu réaliste des vraies villes, en balade et en course : la ville de cite.js, avec d'autres matières, de vrais arbres,
// de l'herbe dans les jardins, et des rues qu'on voit jusqu'au bout.
import * as THREE from '../../vendor/three.module.js';
import { clamp, lerp, rng, smooth } from '../util.js';
import { SOL } from '../ville.js';
import { Cite } from './cite.js';
import { CiteCourse } from './citecourse.js';
import { Reel } from './vrai.js';
import { VraiPlaine } from './vrai.plaine.js';
import { matieres } from './vrai.sol.js';
import { rues, pays } from './vrai.rues.js';
import { World3 } from './pays.js';
import { villeDe, paysDe, plaineDe } from './vrai.lieux.js';

const POIDS = [0, 1, 2, 3, 4, 5, 3, 4, 5, 1, 7, 6, 4], HERBEUX = new Set([SOL.jardin, SOL.pre, SOL.bois, SOL.pelouse, SOL.cimetiere]);
const Rues = (Base) => class extends Reel(Base) {
  constructor(r, T, q, nuit, vif) { super(r, T, q, nuit, vif); this.J = this.T.ville || this.ville ? villeDe(this.lieu, this.th) : paysDe(this.th); this.foc = { value: new THREE.Vector4(1e6, 1e6, 100, 0) }; this.ch = new Float32Array(6); this.morceaux = []; }
  // la ville elle-même : en course, `T` est le circuit
  get lieu() { return this.ville || this.T; }
  solsVille() { super.solsVille(); rues(this, this.PS, this.J); this.M.loin = this.auLoin(this.M.terrain); }
  // hauteur et nature du sol, pour le pays vu de loin : huit parts, dans l'ordre de aW1 et aW2
  alt0(x, y) { return this.lieu.lit(x, y); }
  nature(x, y, W) { W.fill(0); W[POIDS[this.lieu.solEn(x, y)]] = 1; return W; }
  // le même sol, de loin : il s'enfonce sous les carreaux fabriqués autour de la voiture
  auLoin(m) { const q = this.keep(m.clone()), o = m.onBeforeCompile, k = m.customProgramCacheKey(), bas = this.lieu.denivele ? '1.1' : '.35'; q.onBeforeCompile = (s, r) => { o(s, r); s.uniforms.uFoc = this.foc; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uFoc;').replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed.y -= ${bas}+uFoc.w*(1.-smoothstep(uFoc.z*.72, uFoc.z*.98, distance(position.xz, uFoc.xy)));`); }; q.customProgramCacheKey = () => k + 'l'; return q; }
  makePools() { this.lointain(); this.forets(); if (this.hor) this.hor.visible = false; super.makePools(); }
  lointain() {
    const V = this.lieu, pas = V.denivele ? 18 : 26, axe = (a, b) => { const L = [], n = Math.ceil((b - a) / pas); for (let i = 0; i <= n; i++) L.push(lerp(a, b, i / n)); for (let s = pas, lo = a, hi = b; s < 600; s *= 1.3) { L.unshift((lo -= s)); L.push((hi += s)); } return L; }, X = axe(V.x0, V.x1), Y = axe(V.y0, V.y1), nx = X.length, ny = Y.length, H = new Float32Array(nx * ny), Z = new Uint8Array(nx * ny * 8), W = new Float32Array(8);
    for (let j = 0, q = 0; j < ny; j++) for (let i = 0; i < nx; i++, q++) { const x = clamp(X[i], V.x0 + 2, V.x1 - 2), y = clamp(Y[j], V.y0 + 2, V.y1 - 2); H[q] = this.alt0(x, y); this.nature(x, y, W); for (let z = 0; z < 8; z++) Z[q * 8 + z] = W[z] * 255; }
    const B = 22; for (let bj = 0; bj < ny - 1; bj += B) for (let bi = 0; bi < nx - 1; bi += B) {
      const w = Math.min(B, nx - 1 - bi) + 1, h = Math.min(B, ny - 1 - bj) + 1, n = w * h, P = new Float32Array(n * 3), N = new Float32Array(n * 3), A = new Uint8Array(n * 4), C = new Uint8Array(n * 4), I = []; for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) { const a = bi + i, b = bj + j, q = b * nx + a, l = b * nx + Math.max(0, a - 1), r = b * nx + Math.min(nx - 1, a + 1), u = Math.max(0, b - 1) * nx + a, d = Math.min(ny - 1, b + 1) * nx + a, gx = (H[r] - H[l]) / (X[Math.min(nx - 1, a + 1)] - X[Math.max(0, a - 1)]), gy = (H[d] - H[u]) / (Y[Math.min(ny - 1, b + 1)] - Y[Math.max(0, b - 1)]), m = Math.hypot(gx, 1, gy); P.set([X[a], H[q], Y[b]], k * 3); N.set([-gx / m, 1 / m, -gy / m], k * 3); for (let z = 0; z < 4; z++) { A[k * 4 + z] = Z[q * 8 + z]; C[k * 4 + z] = Z[q * 8 + z + 4]; } if (i && j) I.push(k - w - 1, k - 1, k - w, k - w, k - 1, k); }
      const g = this.keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aW1', new THREE.BufferAttribute(A, 4, true)); g.setAttribute('aW2', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aCr', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setIndex(I); const q = new THREE.Mesh(g, this.M.loin); q.receiveShadow = true; q.matrixAutoUpdate = false; this.scene.add(q); }
    if (this.seaM) { const m = this.seaM.material; this.seaM.scale.setScalar(12); m.opacity = 1; m.transparent = false; m.color.multiplyScalar(0.4); m.roughness = 0.1; }
  }
  // --- les arbres relevés un par un ; l'herbe là où la ville en a --------------------------------------------------------
  forets() { super.forets(); const b = this.bo; this.percer(b.mL, 2.6); for (const q of b.P) if (q.m?.material && !q.m.material.userData.perce) { q.m.material.userData.perce = 1; this.percer(q.m.material, 2.6); } }
  get etage() { return (this.eta ||= { lim: 1e6, nev: 1e6, ep: 1 }); }
  get cadre() { const V = this.lieu; return [V.x0, V.y0, V.x1, V.y1]; }
  parts(x, y, W = this.ch) { return W.fill(0); }
  mure() { return false; }
  apres(i, m) { return this.ville ? super.apres(i, m) : i; }
  gazon(x, y) { const V = this.lieu; return HERBEUX.has(V.solEn(x, y)) && V.bord(x, y) > 2.1; }
  *semis(b, ci, cj, pas) {
    const V = this.lieu, k = pas / (V.CASE || 32), L = [[], []], J = this.J; for (let a = 0; a < k; a++) for (let c = 0; c < k; c++) { yield; for (const o of V.cell(ci * k + a, cj * k + c)) { const pin = o.t === 'pine', tr = pin || o.t === 'tree'; if (!tr && o.t !== 'bush') continue; const R = rng(((o.x * 97) | 0) ^ ((o.y * 8191) | 0)), t = R(), E = b.feuillus.length && !pin && (R() < J.feu || !b.grands.length) ? b.feuillus : b.grands.length ? b.grands : b.jeunes, e = E[Math.min(E.length - 1, (R() * E.length) | 0)], h = tr ? lerp(J.haut[0], J.haut[1], R()) * o.s * (pin ? 1.3 : 1) : (1.5 + 0.9 * R()) * o.s, y = o.z ?? V.alt(o.x, o.y); L[tr ? 0 : 1].push([o.x, y - (tr ? 0.1 : h * 0.22), o.y, (h * (tr ? 1 : 1.25)) / b.H[e], R() * 6.283, e, t, tr ? 0 : 1]); } } return L;
  }
  cell(cx, cy) { const c = super.cell(cx, cy); if (!c.net) { let n = 0; for (const o of c) if (!/^(tree|bush|pine)/.test(o.t)) c[n++] = o; c.length = n; c.net = true; } return c; }
  // --- ce qu'on montre : tout près, tout ; au loin, les façades et les rues -----------------------------------------------
  refresh(x, z, r, P) { this.pres = r; this.foc.value.set(x, z, r, 2.6); super.refresh(x, z, Math.max(r, this.N.objets), P); }
  dalles(r, P) { super.dalles(this.pres ?? r, P); }
  update(dt, focus) {
    const bas = this.viewR === 118, D = bas ? this.N.loin : 0, M = this.M; this.loinR = 0; super.update(dt, focus); const k = this.garde; if (!k || (k.fait === D && k.x === focus.x && k.y === focus.z)) return; if (this.vu && Math.hypot(this.vu[0] - focus.x, this.vu[1] - focus.z) < 12 && this.vu[2] === D && k.fait === D) return; k.fait = D; this.vu = [focus.x, focus.z, D];
    if (D) for (const c of this.carreaux || []) { const m = c.q.material, r = m === M.cite ? D : m === M.rue || m === M.trottoir ? D * 0.7 : D * 0.5; c.q.visible = Math.hypot(c.x - focus.x, c.y - focus.z) < r + c.r; c.q.castShadow = m === M.cite && Math.hypot(c.x - focus.x, c.y - focus.z) < 150 + c.r; }
  }
};

export class VraieVille extends Rues(Cite) {}
export class VraieCourse extends Rues(CiteCourse) {
  moreMaterials() { super.moreMaterials(); matieres(this, this.PS, { ...plaineDe(this.T, this.th), sols: this.J.sols, teintes: [[0.066, 0.065, 0.064], ...this.J.teintes.slice(1)] }); }
  kind(i, s) { const k = super.kind(i, s); return k === 'rail' ? 'none' : k; }
  ribbon() { const avant = new Set(this.scene.children); VraiPlaine.prototype.ribbon.call(this); const m = this.M.road; m.transparent = true; m.depthWrite = false; m.blending = THREE.NoBlending; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -700; for (const q of this.scene.children) if (!avant.has(q) && q.material === m) { q.renderOrder = 2.5; q.position.y = 0.03; } }
}

// la Côte de Fer : le grand pays libre, avec ses bois, ses champs, ses dunes et sa neige
export class VraiPays extends Rues(World3) {
  constructor(r, T, q, nuit, vif) { super(r, T, q, nuit, vif); this.Zo = new Array(7); this.N = { ...this.N, blocs: [2, 1], objets: Math.min(this.N.objets, 300) }; }
  sols() { super.sols(); pays(this, this.PS, this.J); this.M.loin = this.auLoin(this.M.terrain); }
  percer(m) { return m; }
  alt0(x, y) { return this.T.alt(x, y); }
  nature(x, y, W) { const T = this.T, Z = this.Zo; T.zones(x, y, Z); const g = smooth(14, 7, T.terre(x, y)) * (1 - Z[1] * 0.35), gl = smooth(-0.015, 0.05, T.lac(x, y)), r = (1 - g) * (1 - gl); W[0] = (Z[0] + Z[6] * 0.75) * r; W[1] = (Z[2] + Z[6] * 0.25) * r; W[2] = Z[1] * r; W[3] = Z[3] * r; W[4] = Z[4] * r; W[5] = Z[5] * r; W[6] = g * (1 - gl); W[7] = gl; return W; }
  parts(x, y, W = this.ch) { W.fill(0); const N = this.nature(x, y, (this.n8 ||= new Float32Array(8))); W[4] = N[0] + N[1] < 0.75 ? 1 : 0; return W; }
  gazon(x, y) { return this.T.bord(x, y) > 1.5; }
}
