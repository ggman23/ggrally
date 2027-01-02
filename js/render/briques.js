// Le casse-briques à l'image : épaves en cubes, pare-chocs, balles, lots qui tombent, presse et filet.
import * as THREE from '../../vendor/three.module.js';
import { lerp, damp } from '../util.js';
import { Mesher, mat } from './geom.js';
import { cv, tex, hex } from './textures.js';
import { PT } from './fx.js';
import { SportVue } from './sports.js';
import { CASSE as Q, LOTS_B, SIGNES } from '../data/briques.js';

const X = new THREE.Matrix4(), P = new THREE.Vector3(), R = new THREE.Quaternion(), S = new THREE.Vector3(), C = new THREE.Color(), HAUT = new THREE.Vector3(0, 1, 0), MAX = 84;
// une voiture passée à la presse : des couches de tôle, une vitre, une roue et un phare qui dépassent. Le blanc prend la teinte de la brique.
function epave() {
  const M = new Mesher(), a = Q.lx - 0.2, b = Q.ly - 0.24; M.box(a, 0.5, b, '#ffffff', 0, 0.28, 0); M.box(a - 0.14, 0.34, b - 0.1, '#c9c9c9', 0.03, 0.7, 0.05, 0.02); M.box(a - 0.04, 0.34, b - 0.22, '#f2f2f2', -0.02, 1.03, -0.04, -0.02); M.box(a * 0.5, 0.1, b * 0.52, '#ffffff', 0.05, 1.24, 0.2, 0.05);
  M.box(a + 0.02, 0.1, b + 0.02, '#26282c', 0, 0.55, 0); M.box(a * 0.34, 0.08, b * 0.4, '#1b2733', 0.06, 1.3, 0.22, 0.05); M.box(0.1, 0.07, b * 0.66, '#4a4d52', -a * 0.36, 1.21, 0, 0.04); M.box(0.08, 0.06, b * 0.5, '#4a4d52', a * 0.38, 1.21, -0.2, -0.05);
  M.cyl(0.4, 0.4, 0.16, '#17181a', a * 0.22, 1.24, -b * 0.34, 0, 0, 0, 16); M.cyl(0.19, 0.19, 0.2, '#b9bdc4', a * 0.22, 1.25, -b * 0.34, 0, 0, 0, 12); M.box(0.3, 0.14, 0.42, '#fff3c4', -a * 0.3, 1.16, b * 0.37); M.box(0.3, 0.14, 0.3, '#ff8a70', a * 0.34, 1.14, b * 0.38); return M.build();
}
function blindee() { const M = new Mesher(), a = Q.lx - 0.18, b = Q.ly - 0.2; M.box(a, 1.3, b, '#c4c9d1', 0, 0.65, 0); M.box(a - 0.34, 0.1, b - 0.4, '#8f97a3', 0, 1.32, 0); for (const s of [1, -1]) M.box(0.16, 0.08, Math.hypot(a, b) - 0.9, '#e4e8ee', 0, 1.4, 0, s * Math.atan2(a - 0.4, b - 0.5)); for (const x of [-1, 1]) for (const z of [-1, 0, 1]) M.cyl(0.1, 0.12, 0.12, '#5d646e', x * (a / 2 - 0.13), 1.34, z * (b / 2 - 0.16), 0, 0, 0, 10); return M.build(); }
function beton() { const M = new Mesher(), a = Q.lx - 0.1, b = Q.ly - 0.1; M.box(a, 1.5, b, '#8b8b87', 0, 0.75, 0); for (let k = 0; k < 4; k++) M.box(a - 0.5, 0.05, 0.42, k % 2 ? '#1d1e20' : '#e9b21c', 0, 1.53, -b / 2 + 0.55 + k * 0.92, 0.5); return M.build(); }
function bidons() { const M = new Mesher(); for (const z of [-1.22, 0, 1.22]) { M.cyl(0.56, 0.56, 1.45, '#d8301c', 0.06, 0.73, z, 0, 0, 0, 20); for (const y of [0.45, 1.0]) M.cyl(0.6, 0.6, 0.08, '#a52212', 0.06, y, z, 0, 0, 0, 20); M.cyl(0.46, 0.46, 0.05, '#ffc21a', 0.06, 1.47, z, 0, 0, 0, 18); M.cyl(0.13, 0.13, 0.1, '#2a2b2e', 0.28, 1.5, z, 0, 0, 0, 8); } M.box(1.9, 0.12, 3.7, '#4d3a26', 0, 0.06, 0); return M.build(); }
function caisse() { const M = new Mesher(), a = Q.lx - 0.24, b = Q.ly - 0.3; M.box(a, 1.3, b, '#b07a35', 0, 0.65, 0); for (const z of [-1, 1]) M.box(a + 0.06, 1.36, 0.3, '#ffc21a', 0, 0.68, z * b * 0.3); M.box(0.5, 0.1, 0.9, '#ffe9a6', 0, 1.34, 0); M.box(0.24, 0.16, 0.5, '#8a5a12', 0, 1.36, 0); return M.build(); }
const FORMES = { a: epave, M: blindee, B: beton, X: bidons, $: caisse }, genre = (g) => (FORMES[g] ? g : 'a');
// l'étiquette d'un lot, lue par quelqu'un qui regarde vers le haut de la table
function etiquette(k) {
  const l = LOTS_B[k], c = cv(256, 132), g = c.getContext('2d'); g.beginPath(); g.roundRect(8, 8, 240, 116, 54); g.fillStyle = l.c; g.fill(); g.lineWidth = 10; g.strokeStyle = l.mal ? '#ff4a34' : '#fffdf4'; g.stroke(); let p = 66; do g.font = `800 ${p}px "FR Titre", Impact, sans-serif`; while (g.measureText(SIGNES[k]).width > 196 && (p -= 3) > 20); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = l.mal ? '#ff8a74' : k === 'or' || k === 'filet' ? '#17181b' : '#fffdf4'; g.fillText(SIGNES[k], 128, 70); return tex(c, { repeat: false });
}
export class BriquesVue extends SportVue {
  constructor(ex, G) {
    super(ex, G); const J = (x) => ex.junkG(x), vc = ex.M.vc; this.I = {}; for (const k in FORMES) { const m = new THREE.InstancedMesh(J(FORMES[k]()), vc, MAX); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.setColorAt(0, C.set('#fff')); this.g.add(m); this.I[k] = m; }
    // le pare-chocs : un tube chromé, un liseré lumineux, deux bras qui le tiennent
    this.bar = new THREE.Group(); this.g.add(this.bar); const B = new Mesher(); B.cyl(0.42, 0.42, 1, '#7d838d', 0, 0.75, 0, Math.PI / 2, 0, 0, 18); this.tube = this.add(B.build(), vc); this.tube.castShadow = true; this.mL = this.basic('#ffc21a', 2); this.led = this.add(new THREE.BoxGeometry(0.46, 0.14, 1), this.mL); this.led.position.set(0, 1.2, 0); const E = new Mesher(); E.add(new THREE.SphereGeometry(0.5, 18, 12), '#23262c', mat(0, 0.75, 0)); const geo = J(E.build()); this.bouts = [-1, 1].map(() => { const m = new THREE.Mesh(geo, vc); m.castShadow = true; this.bar.add(m); return m; }); const D = new Mesher(); for (const z of [-1.1, 1.1]) D.box(1.5, 0.3, 0.3, '#3b3f46', -0.7, 0.62, z); const bras = this.add(D.build(), vc); this.bar.add(this.tube, this.led, bras);
    const F = new Mesher(); F.cyl(0.2, 0.2, 1.7, '#2b2e34', 0.8, 1.05, 0, 0, 0, Math.PI / 2, 12); F.box(0.9, 0.5, 0.6, '#c23a26', 0, 1.05, 0); const gf = J(F.build()); this.fusils = [-1, 1].map(() => { const m = new THREE.Mesh(gf, vc); this.bar.add(m); return m; });
    // la presse : elle ferme le haut de la table, et descend quand le mur le veut
    const H = new Mesher(); H.box(1, 2, Q.h * 2, '#5b616b', 0.5, 1, 0); this.presse = this.add(H.build(), vc); this.presse.castShadow = true; const N = new Mesher(); for (let k = 0; k < 22; k++) N.box(0.5, 0.1, 1.5, k % 2 ? '#1c1d20' : '#f0b81c', 0, 2.06, -Q.h + 1 + k * 2, 0.45); for (const z of [-15, -5, 5, 15]) N.cyl(0.7, 0.7, 3.4, '#aeb4be', 2.2, 1.3, z, 0, 0, Math.PI / 2, 18); this.raies = this.add(N.build(), vc);
    const ball = new THREE.MeshStandardMaterial({ color: '#f6f8fb', roughness: 0.16, metalness: 0.35, emissive: '#bfe2ff', emissiveIntensity: 0.35 }); J(ball); this.boules = new THREE.InstancedMesh(J(new THREE.SphereGeometry(Q.r, 26, 18)), ball, 8); this.boules.castShadow = true; this.trace = new THREE.InstancedMesh(J(new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2)), this.basic('#8fd0ff', 1.3, { transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }), 64); this.trace.renderOrder = 5; this.obus = new THREE.InstancedMesh(J(new THREE.BoxGeometry(1.5, 0.24, 0.24)), this.basic('#ffd76a', 3), 40); for (const m of [this.boules, this.trace, this.obus]) { m.frustumCulled = false; m.count = 0; this.g.add(m); }
    this.filet = this.add(new THREE.BoxGeometry(0.3, 0.5, Q.h * 2 - 0.6), this.basic('#2fe0e0', 2.2)); this.filet.position.set(Q.bas + 2.2, 0.5, 0); this.etis = {}; this.gl = J(new THREE.PlaneGeometry(4, 2.06).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2)); this.po = []; this.hist = []; this.hp = Q.w - 1.2;
  }
  update(dt, al, still) {
    super.update(dt, al, still); const G = this.G, t = this.ex.t, N = {}; for (const k in this.I) N[k] = 0;
    for (const b of G.L) { if (!b.on || Math.abs(b.y) > Q.h + 1) continue; const k = genre(b.g), i = N[k]++, m = this.I[k], e = 1 + 0.1 * b.k, use = b.v < b.v0; let c = b.c || '#ffffff'; if (i >= MAX) continue; P.set(b.x, b.k * 0.25, b.y); R.setFromAxisAngle(HAUT, k === 'a' && (b.i * 7 + Math.round(b.y + 50)) % 3 === 0 ? Math.PI : use ? 0.05 : 0); S.set(e, use ? 0.82 : 1, e); m.setMatrixAt(i, X.compose(P, R, S)); C.set(c); if (use) C.multiplyScalar(0.62); else if (b.v > 1 && b.g !== 'M') C.lerp(BLANC, 0.3); if (b.k) C.multiplyScalar(1 + 1.6 * b.k); m.setColorAt(i, C); }
    for (const k in this.I) { const m = this.I[k]; m.count = N[k]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    // le pare-chocs suit la voiture, et sa couleur dit ce qu'il a de particulier
    const c = G.P, y = lerp(c.py ?? c.y, c.y, al), d = G.demi, E = G.effets; this.bar.position.set(Q.barre - 0.35, 0, y); this.tube.scale.z = d * 2; this.led.scale.z = d * 2 - 0.5; this.bouts.forEach((m, i) => { m.position.z = (i ? 1 : -1) * d; }); this.fusils.forEach((m, i) => { m.visible = !!E.tir; m.position.z = (i ? 1 : -1) * (d - 0.5); }); const fin = Object.values(E).some((v) => v < 2.5) && Math.sin(t * 16) > 0; this.mL.color.set(fin ? '#ffffff' : E.tir ? '#ff4a30' : E.large ? '#39e07a' : E.court ? '#ff6a50' : '#ffc21a').multiplyScalar(1.25);
    const haut = Q.w - 1.2 - G.j.cran * Q.lx; this.hp = damp(this.hp, haut, 9, dt); this.presse.position.x = this.hp; this.presse.scale.x = Math.max(0.3, Q.w + 1 - this.hp); this.raies.position.x = this.hp + 0.5;
    this.filet.visible = G.filet; if (G.filet) this.filet.material.color.set('#2fe0e0').multiplyScalar(1.6 + 0.7 * Math.sin(t * 7));
    let n = 0, q = 0; if (!still) { this.hist.unshift(G.balles.map((b) => [b.x, b.y])); this.hist.length = Math.min(this.hist.length, 9); } R.identity(); for (const b of G.balles) { P.set(lerp(b.px, b.x, al), 0.85, lerp(b.py, b.y, al)); S.setScalar(1); this.boules.setMatrixAt(n++, X.compose(P, R, S)); } this.hist.forEach((L, i) => { if (i) for (const [x, z] of L) if (q < 64) { P.set(x, 0.3, z); S.setScalar(Q.r * (1.15 - i * 0.09)); this.trace.setMatrixAt(q++, X.compose(P, R, S)); } }); this.boules.count = n; this.trace.count = q; let o = 0; for (const s of G.tirs) if (o < 40) { P.set(lerp(s.px, s.x, al), 1.05, lerp(s.py, s.y, al)); S.setScalar(1); this.obus.setMatrixAt(o++, X.compose(P, R, S)); } this.obus.count = o; for (const m of [this.boules, this.trace, this.obus]) m.instanceMatrix.needsUpdate = true;
    G.lots.forEach((l, i) => { const m = (this.po[i] ||= this.add(this.gl, this.mLot('or'))); m.visible = true; m.material = this.mLot(l.g); m.position.set(lerp(l.px, l.x, al), 1.9, lerp(l.py, l.y, al)); m.scale.setScalar(1 + 0.06 * Math.sin(l.t * 8)); m.renderOrder = 7; }); for (let i = G.lots.length; i < this.po.length; i++) this.po[i].visible = false;
  }
  mLot(k) { return (this.etis[k] ||= this.ex.junkG(new THREE.MeshBasicMaterial({ map: this.ex.junkG(etiquette(k)), transparent: true, depthWrite: false }))); }
  effet(e, V, near) {
    const { fx, world } = V; switch (e.type) {
      case 'brique': { const c = hex(e.c || '#9a9a96').map((v) => v / 255); if (!e.mort) { fx.sparks(e.x, 1.3, e.y, 7, 9); break; } fx.shards(e.x, 1, e.y, 9, c, 10); fx.shards(e.x, 1, e.y, 3, [0.12, 0.12, 0.13], 8); fx.sparks(e.x, 1, e.y, 5, 10); V.shake = Math.max(V.shake, 0.1); break; }
      case 'souffle': fx.explosion(e.x, e.y, 0.55); world.flash(e.x, e.y, 4, 240, '#ff9540', 0.3); V.shake = Math.max(V.shake, 0.42); break;
      case 'lot': fx.burst(e.x, e.y, e.mal ? [2.4, 0.5, 0.3] : hex(e.c).map((v) => v / 95), PT.DOT, 14); break; case 'rafale': fx.sparks(e.x, 1, e.y, 2, 6); break; default: super.effet(e, V, near);
    }
  }
  fin() { for (const m of [...Object.values(this.I), this.boules, this.trace, this.obus]) m.dispose(); super.fin(); }
}
const BLANC = new THREE.Color('#ffffff');
