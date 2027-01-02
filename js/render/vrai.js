// Rendu réaliste : mêmes routes, mêmes reliefs, mêmes règles que l'autre, mais des sols, des arbres, de l'herbe et des ciels tirés
// de photographies. Rien ici ne touche à la conduite : on ne fait que lire le circuit. `Reel` est ce que partagent les cols (ici)
// et les grands circuits et spéciales (vrai.plaine.js).
import * as THREE from '../../vendor/three.module.js';
import { clamp, clamp01, lerp, rng, vnoise } from '../util.js';
import { GARDE } from '../col.js';
import { Massif } from './massif.js';
import { mat } from './geom.js';
import { lit } from './lit.js';
import { ciels, bois, sols } from './vrai.planches.js';
import { matieres } from './vrai.sol.js';
import { Bois } from './vrai.bois.js';
import { CielVrai } from './vrai.ciel.js';
import { lieuDe } from './vrai.lieux.js';
import { MONDE, habiller } from './vrai.monde.js';

export const vraiPossible = (T) => !!T && !T.cumul && !!(T.col || T.libre || (!T.table && !(T.big && T.arena)));
// quatre niveaux ; `loin` : portée des arbres, `pres` : ceux qui montrent leurs branches, `herbe` : portée de l'herbe
export const NIVEAUX = {
  low: { tex: 512, loin: 380, pres: 17, maille: 11.5, serre: 0, branches: 0.5, herbe: 0, dens: 0, vues2: false, a2c: false, ao: 0, blocs: [2, 1], objets: 260 },
  medium: { tex: 1024, loin: 620, pres: 25, maille: 10, serre: 9, branches: 0.75, herbe: 24, dens: 2.2, vues2: true, a2c: true, ao: 0, blocs: [3, 1], objets: 320 },
  high: { tex: 1024, loin: 900, pres: 32, maille: 9.5, serre: 7.5, branches: 1, herbe: 36, dens: 3.4, vues2: true, a2c: true, ao: 1, blocs: [4, 2], objets: 380 },
  ultra: { tex: 1024, loin: 1250, pres: 46, maille: 9, serre: 6.5, branches: 1, herbe: 52, dens: 4.5, vues2: true, a2c: true, ao: 1, blocs: [5, 3], objets: 420 },
};
export const EST = new Set(['rock', 'rocks']), cailloux = (F) => (F || []).filter((f) => EST.has(f[0]));

export const Reel = (Base) => class extends Base {
  constructor(r, T, q, nuit, vif) { super(r, T, q, nuit, vif); this.vrai = true; this.N = NIVEAUX[q.nom] || NIVEAUX.medium; if (nuit || vif?.heure || this.th.night > 0.5) { this.phare = new THREE.SpotLight('#fff1d6', 0, 190, 0.52, 0.9, 1); this.scene.add(this.phare, this.phare.target); } this.uLoin = { value: this.N.loin }; }
  async build(progress = () => {}) { progress(0.02, 'Photographies des sols'); const r = this.r; this.PS = await sols(r, this.N.tex, this.J.sols); this.PB = await bois(r, this.J.esp); this.PC = await ciels(r); await super.build(progress); }
  ambiance() { super.ambiance(); this.cv = new CielVrai(this, this.PC); this.dome = this.cv.dome; this.sun.shadow.radius = 1.6; this.sun.shadow.normalBias = 0.05; }
  forets() { this.bo = new Bois(this, this.PB, this.N, this.J); }
  // le point de la route `m` mètres plus loin : un col s'arrête au sommet, un circuit boucle
  apres(i, m) { const T = this.T, j = (i | 0) + Math.round(m / T.ds); return T.col ? clamp(j, 0, T.n - 1) : ((j % T.n) + T.n) % T.n; }
  // des blocs plus fouillés que dans l'autre rendu
  modele(type) { return EST.has(type) ? (v) => blocs(type, v, this.N.blocs) : MONDE[type] ? (v) => MONDE[type](v).filter((x) => this.fige || !x[2]) : super.modele(type); }
  moreMaterials() { super.moreMaterials(); habiller(this); }

  // --- glissières en tôle ondulée, poteaux compris -------------------------------------------
  // `rail(s, i)` : y en a-t-il une ici ? `etages` : hauteurs des lisses, une sur la route, trois sur un circuit
  glissieres(rail, etages = [0]) {
    const { T, scene } = this, n = T.n, w = (i) => (T.col ? Math.min(n - 1, i) : i % n), PR = [[0.02, 0.44], [0.07, 0.47], [0.075, 0.53], [0.0, 0.575], [0.0, 0.625], [0.075, 0.67], [0.07, 0.73], [0.02, 0.76]], pot = [], tole = this.keep(lit(new THREE.MeshStandardMaterial({ color: '#b9bec2', metalness: 0.82, roughness: 0.42, side: THREE.DoubleSide, envMapIntensity: 1.25 }), { grunge: 0.3, ao: 0, key: 'tole' + (this.J.rouille ?? 1), vpars: 'attribute float aS; varying float vS;', vert: 'vS = aS;', pars: 'varying float vS;', color: `{ float j = fract(vS/4.), g = texture2D(uNz, vec2(vS*.09, vWP.y*.6)).r, ro = ${(this.J.rouille ?? 1).toFixed(2)}*smoothstep(.66,.82, g+.16*smoothstep(.05,.0,min(j,1.-j))); diffuseColor.rgb *= 1.-.45*smoothstep(.012,.004,min(j,1.-j)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2,.075,.03), ro*.8); gRough += ro*.4; }` }));
    for (const q of this.morceaux) { const [c0, m] = q, P = [], N = [], S = [], I = []; for (const s of [0, 1]) { let prev = -1; const g = s ? 1 : -1; for (let c = 0; c <= m; c++) { const i = w(c0 + c), on = (z) => (T.col ? z >= 0 && z < n && rail(s, z) : rail(s, (z + n) % n)); if (!on(i) && !on(i - 1) && !on(i + 1)) { prev = -1; continue; } const bas = on(i) ? 0 : 0.42, b = P.length / 3; for (const et of etages) PR.forEach(([d, h0], k) => { const h = h0 + et; const o = (T.wall[s][i] + 0.14 - d + (on(i) ? 0 : 0.5)) * g, a = PR[Math.max(0, k - 1)], e = PR[Math.min(PR.length - 1, k + 1)], nx = -(e[1] - a[1]), ny = -(e[0] - a[0]), l = Math.hypot(nx, ny); P.push(T.px[i] - T.ty[i] * o, T.el[i] + h - bas, T.py[i] + T.tx[i] * o); N.push((-T.ty[i] * g * nx) / l, ny / l, (T.tx[i] * g * nx) / l); S.push((c0 + c) * T.ds); }); if (prev >= 0) for (let z = 0; z < etages.length; z++) for (let k = 0; k < PR.length - 1; k++) { const a = prev + z * PR.length + k, d = b + z * PR.length + k; I.push(a, a + 1, d, a + 1, d + 1, d); } prev = b; if (on(i) && c < m + (T.col ? 1 : 0) && Math.floor(((c0 + c) * T.ds) / 2) !== Math.floor(((c0 + c - 1) * T.ds) / 2)) { const o = (T.wall[s][i] + 0.24) * g; pot.push(mat(T.px[i] - T.ty[i] * o, T.el[i] + 0.2, T.py[i] + T.tx[i] * o, 0, -Math.atan2(T.ty[i], T.tx[i]), 0)); } } }
      if (!I.length) continue; const G = this.keep(new THREE.BufferGeometry()); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1)); G.setIndex(I); const o = new THREE.Mesh(G, tole); o.castShadow = o.receiveShadow = true; scene.add(o); q.push(o); }
    if (!pot.length) return; // les poteaux, par paquets de cent, montrés avec leur tronçon
    const g = this.keep(new THREE.BoxGeometry(0.1, 1.05 + Math.max(...etages) * 1.6, 0.14)), mp = this.keep(lit(new THREE.MeshStandardMaterial({ color: '#6a5a4a', roughness: 0.8 }), { grunge: 0.5, ao: 0.6 })); for (let k = 0; k < pot.length; k += 100) { const L = pot.slice(k, k + 100), q = new THREE.InstancedMesh(g, mp, L.length); L.forEach((m, i) => q.setMatrixAt(i, m)); q.castShadow = q.receiveShadow = true; q.computeBoundingSphere(); scene.add(q); this.keep(q); }
  }

  // --- lumière : le ciel photographié mène, le soleil tranche -------------------------------------
  regler(dt) {
    const { sun, hemi, scene, cv } = this, B = this.sky0; if (!B) return; const nk = B.nk, n = clamp01((nk - 0.3) / 0.45), gris = clamp01(Math.max(this.oc || 0, (this.ov || 0) * 1.2)), voile = this.ov || 0; if (this.cs !== sun.intensity) { this.cs = sun.intensity = sun.intensity * lerp(1.2, 1 + this.projecteurs * 1.1, n); } const pro = this.projecteurs * n; if (this.ch0 !== hemi.intensity) this.ch0 = hemi.intensity = hemi.intensity * lerp(0.3, 1.25, pro) + (this.T.col ? 0 : 0.55 * n * (1 - pro));
    const neuf = cv.poser(nk, gris, this.sunDir, (this.c1 ||= new THREE.Color()).copy(sun.color), this.time); const f = scene.fog.color.copy(cv.brume); if (voile > 0.02) f.lerp(scene.background, Math.min(0.85, voile * 1.1)); cv.brouiller(f, Math.max(voile, gris * 0.25));
    if (neuf || !cv.rt) { this.solC ||= new THREE.Color(0.13, 0.1, 0.065); this.cSol = new THREE.Color().copy(this.solC).multiplyScalar((0.75 * sun.intensity * Math.max(0.1, this.sunDir.y)) / Math.PI + cv.voute.g); scene.environment = cv.refleter(this.r, this.cSol, pro > 0.5 ? this.th.env?.strips : null); }
    scene.environmentIntensity = this.noir ? 0.1 : 1.2; const U = this.bo?.U; if (U) { U.uCi.value.copy(cv.voute).multiplyScalar(1.25); U.uSo2.value.copy(this.cSol || cv.voute).multiplyScalar(0.8); U.uVent.value = 1 + 2 * voile; if (pro) { U.uCi.value.addScalar(0.16 * pro); U.uSo2.value.addScalar(0.05 * pro); } } void dt;
  }
  // un circuit éclairé la nuit : des projecteurs partout, une lumière blanche qui vient d'en haut
  get projecteurs() { return this.th.night > 0.5 && !this.noir ? (this.th.lamps > 0.5 && !this.J.petit && !this.J.ville ? 1 : this.J.petit ? 0.8 : this.J.ville ? 0.5 : 0) : 0; }
  // le détail (branches, herbe) se prépare autour de la voiture, pas autour du point que vise la caméra
  situer(el, i, v, L) { this.elF = el; this.devant = [90, 135, 180].map((d) => { const j = this.apres(i, d); return [this.T.px[j], this.T.py[j]]; }); this.pilote = v; this.autres = L; const j = this.apres(i, 9); this.ici = [this.T.px[j], this.T.py[j]]; }
  // de nuit, de vrais phares : une lampe devant la voiture, qui éclaire la route, les glissières et les arbres
  phares(v, nk) { const p = this.phare; if (!p || !v) return; const c = v.c, ca = Math.cos(v.a), sa = Math.sin(v.a), T = this.T, j = this.apres(c.i, 34), y = c.el || 0, d = (c.len || 4.5) * 0.5; p.intensity = nk > 0.02 ? 270 * nk * this.code(v, ca, sa) : 0; p.position.set(v.x + ca * d, y + 0.95, v.z + sa * d); p.target.position.set(v.x + ca * 34, lerp(y, T.el?.[j] ?? y, 0.9) + 1.1, v.z + sa * 34); }
  // en code derrière une autre voiture, pour ne pas la brûler de lumière
  code(v, ca, sa) { let d = 60; for (const o of this.autres || []) { if (o === v) continue; const x = o.x - v.x, z = o.z - v.z, l = x * ca + z * sa; if (l > 2 && l < d && Math.abs(z * ca - x * sa) < 2 + l * 0.35) d = l; } return (this.bas = lerp(this.bas ?? 1, clamp(d / 46, 0.16, 1), 0.12)); }
  update(dt, focus) {
    const t0 = performance.now(); super.update(dt, focus); this.phares(this.pilote, this.nk); if (!this.sky0) this.overcast(this.oc || 0, this.ov || 0); this.regler(dt); const [ix, iz] = this.ici || [focus.x, focus.z], o = (this.oeil ||= new THREE.Vector3()).set(ix, 0, iz); this.bo?.avancer(ix, iz, o, this.chaud ? clamp(1.6 - performance.now() + t0, 0.3, 0.9) : 1e9, this.devant); this.chaud = true;
  }
  // l'appareil peine : moins d'herbe au loin, et on se passe des ombres dans les creux
  alleger(on) { if (!!this.leger === on) return; this.leger = on; if (this.bo) { this.bo.kH = on ? 0.6 : 1; this.bo.hx = NaN; } }
  dispose() { this.bo?.dispose(); this.cv?.dispose(); super.dispose(); }
};

export class Vrai extends Reel(Massif) {
  constructor(r, T, q, nuit, vif) { super(r, T, q, nuit, vif); this.J = lieuDe(T, this.th); this.th = { ...this.th, bois: [], pre: cailloux(this.th.pre), champs: cailloux(this.th.champs), roches: cailloux(this.th.roches) }; }
  peinture() { super.peinture(); matieres(this, this.PS, this.J); }
  semer() {}
  // ce que les arbres et l'herbe demandent au pays
  get etage() { const m = this.T.mont; return (this.eta ||= { lim: m.jeu(this.th.lim), nev: m.jeu(this.th.nev), ep: 1 }); }
  get cadre() { const { H } = this.R0; return (this.cad0 ||= [H.x + 40, H.y + 40, H.x + (H.w - 2) * H.g, H.y + (H.h - 2) * H.g]); }
  mure(s, i) { return this.T.garde[s][i] === GARDE.mur; }
  // un rocher posé sur une arête dépasserait du sol dessiné, plus lisse que le vrai : on l'y enfonce, ou on l'enlève
  cell(cx, cy) {
    const neuf = !this.cells.has(cx * 65536 + cy), c = super.cell(cx, cy); if (!neuf) return c; let n = 0; for (const o of c) { if (o.h !== undefined && EST.has(o.t.split('|')[0])) { let bas = o.h, haut = o.h; for (const r of [3, 7]) { let m = 0; for (let k = 0; k < 6; k++) { const h = this.H(o.x + Math.cos(k * 1.047) * r, o.y + Math.sin(k * 1.047) * r); m += h / 6; if (r === 3) haut = Math.max(haut, h); } bas = Math.min(bas, m); } if (o.h - bas > 0.9 || haut - o.h > 3.2) continue; o.m.elements[13] -= o.h - bas + 0.12; } c[n++] = o; } c.length = n; return c;
  }
  ribbon() { super.ribbon(); const T = this.T, W = new Float32Array(6); for (const [g, c0, m, cols] of this.geoG) { const A = g.attributes.aP; for (let c = 0; c <= m; c++) { const i = Math.min(T.n - 1, c0 + c), F = [0, 1].map((s) => { const [x, y] = this.side(i, s, 4); this.parts(x, y, W); return Math.max(0.021, W[0]) * (W[0] > 0.02 ? 1 : 0); }); for (let j = 0; j < cols; j++) A.setX(c * cols + j, F[j < 3 ? 0 : 1]); } A.needsUpdate = true; } }
  kind(i, s) { const k = super.kind(i, s); return k === 'rail' ? 'none' : k; }
  parois() { super.parois(); this.glissieres((s, i) => this.T.garde[s][i] === GARDE.rail); }
}

// rochers : une boule cassée par des plans, puis grenue
function blocs(type, v, [d1, d2]) {
  const R = rng(v * 7 + 3), L = type === 'rock' ? [[0, 0.28, 0, 1.15]] : Array.from({ length: 5 }, () => [R.range(-1.3, 1.3), 0.06, R.range(-1.3, 1.3), R.range(0.2, 0.58)]), P = [], N = []; L.forEach(([x, y, z, s], i) => {
    const g = new THREE.IcosahedronGeometry(1, type === 'rock' ? d1 : d2), A = g.attributes.position, C = Array.from({ length: 11 }, () => { const a = new THREE.Vector3(R() - 0.5, (R() - 0.5) * 0.8, R() - 0.5).normalize(); return [a, R.range(0.55, 0.88)]; }), p = new THREE.Vector3(), cle = (q) => `${Math.round(q.x * 900)},${Math.round(q.y * 900)},${Math.round(q.z * 900)}`, M = new Map(), pts = [];
    for (let k = 0; k < A.count; k++) { p.fromBufferAttribute(A, k); const c = cle(p); for (const [a, d] of C) { const e = p.dot(a); if (e > d) p.addScaledVector(a, (d - e) * 0.94); } const f = 1 + 0.16 * (vnoise(p.x * 2.3 + v * 9 + i, p.y * 2.3 + p.z * 1.9, 17) - 0.5) + 0.05 * (vnoise(p.x * 7 + i, p.y * 7 - p.z * 6, 18) - 0.5); p.multiplyScalar(f); p.y *= 0.82; pts.push([p.x, p.y, p.z, c]); }
    for (let k = 0; k < pts.length; k += 3) { const [a, b, c] = [pts[k], pts[k + 1], pts[k + 2]], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2], n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx]; for (const q of [a, b, c]) { const m = M.get(q[3]) || [0, 0, 0]; m[0] += n[0]; m[1] += n[1]; m[2] += n[2]; M.set(q[3], m); } }
    const rot = i * 2, ca = Math.cos(rot), sa = Math.sin(rot); for (const q of pts) { const m = M.get(q[3]), l = Math.hypot(...m) || 1; P.push(x + (q[0] * ca + q[2] * sa) * s, y * s + q[1] * s, z + (q[2] * ca - q[0] * sa) * s); N.push((m[0] * ca + m[2] * sa) / l, m[1] / l, (m[2] * ca - m[0] * sa) / l); } });
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); void clamp; return [[G, 'rock']];
}
