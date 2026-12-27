// L'avalanche côté image : une nappe qui recouvre la montagne, des bourrelets qui roulent devant, de la poudre, et des boules en travers.
// Au volcan, la même chose en cendre brûlante.
import * as THREE from '../../vendor/three.module.js';
import { clamp, clamp01, lerp, rng, smooth, vnoise } from '../util.js';
import { PT } from './fx.js';

const NX = 104, NY = 22, FOND = 150, NB = 92, X = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
function motte(seed, k, d = 3, lisse = false) { const g = lisse ? new THREE.SphereGeometry(1, 22, 15) : new THREE.IcosahedronGeometry(1, d), a = g.attributes.position; for (let i = 0; i < a.count; i++) { P.fromBufferAttribute(a, i); const n = vnoise(P.x * 2.1 + seed, P.y * 2.1 + P.z * 1.7, seed) - 0.5, m = vnoise(P.z * 4.3 + 9, P.x * 4.1 + P.y * 3.3, seed + 4) - 0.5; P.multiplyScalar(1 + n * k + m * k * 0.45); a.setXYZ(i, P.x, P.y, P.z); } g.computeVertexNormals(); return g; }

export function avalanche(vue) {
  const G = vue.G, T = vue.T, V = vue.V, M = T.mont, N = G.nuee, R = rng(12), x0 = T.x0 + 20, x1 = T.x1 - 20, alt = (x, y) => M.alt(x, y, 99);
  // la nappe
  const n = NX * NY, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), I = [], g = vue.J(new THREE.BufferGeometry()); for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i; I.push(a, a + 1, a + NX, a + 1, a + NX + 1, a + NX); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(I); const m = vue.J(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, side: THREE.DoubleSide, envMapIntensity: N ? 0.4 : 0.8 })), nappe = new THREE.Mesh(g, m); nappe.frustumCulled = false; nappe.receiveShadow = true; vue.g.add(nappe);
  const clair = new THREE.Color(N ? '#4a403b' : '#eef4fc'), creux = new THREE.Color(N ? '#1c1715' : '#a9bdd6'), braise = new THREE.Color(3.4, 0.8, 0.12);
  // les bourrelets : des mottes qui culbutent sur le devant
  const mm = vue.J(new THREE.MeshStandardMaterial({ color: N ? '#5a4d46' : '#f4f8ff', roughness: 1, metalness: 0, envMapIntensity: N ? 0.4 : 0.8 })), B = [0, 1].map((k) => { const q = new THREE.InstancedMesh(vue.J(motte(k * 7 + 2, N ? 0.55 : 0.8, 3, !N)), mm, NB / 2); q.frustumCulled = false; q.castShadow = true; q.receiveShadow = true; vue.g.add(q); return q; }), D = Array.from({ length: NB }, (_, i) => ({ u: (i + R()) / NB, r: R.range(2.1, 5.2), d: R.range(-5.5, 1.6), p: R() * 6.28, w: R.range(1.6, 3.4) }));
  // les boules
  const bm = vue.J(new THREE.MeshStandardMaterial(N ? { color: '#2b2422', roughness: 0.9, emissive: '#ff5a14', emissiveIntensity: 0.55 } : { color: '#f7fbff', roughness: 0.95 })), O = new THREE.InstancedMesh(vue.J(motte(3, N ? 0.42 : 0.2, 3, !N)), bm, 16); O.frustumCulled = false; O.castShadow = true; O.receiveShadow = true; vue.g.add(O);
  let tick = 0; vue.pas.push((dt, al) => {
    const t = G.t, yf = lerp(G.pyf, G.yf, al), L = V.partage ? 300 : 120, cx = V.cx, cz = V.cz, large = V.haut || V.large; tick++;
    if (tick % 2 || !pos[1]) { // la nappe suit le relief : une image sur deux suffit
      for (let i = 0; i < NX; i++) { const u = i / (NX - 1), x = large ? lerp(x0, x1, u) : cx + (u - 0.5) * L * 2, b = G.bord(x, yf); for (let j = 0; j < NY; j++) { const v = j / (NY - 1), y = b + 1.4 - FOND * v ** 1.8, k = (j * NX + i) * 3, q = vnoise(x * 0.16, y * 0.16 - t * 0.9, 5) - 0.5, f = vnoise(x * 0.05 + 3, y * 0.05 - t * 0.35, 8) - 0.5, h = j ? 1.4 + 4.6 * smooth(0, 0.1, v) * (1 - 0.55 * smooth(0.15, 0.6, v)) + (q * 2.6 + f * 3.2) * smooth(0, 0.08, v) : -0.6; pos[k] = x; pos[k + 1] = alt(x, y) + h; pos[k + 2] = y; C.lerpColors(creux, clair, clamp01(0.62 + q * 1.1 + f * 0.7)); if (N && j < 5 && q < -0.16) C.lerp(braise, clamp01((-q - 0.16) * 4) * (1 - j / 5)); col[k] = C.r; col[k + 1] = C.g; col[k + 2] = C.b; } }
      g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; g.computeVertexNormals();
    }
    const l = large ? x1 - x0 : L * 1.7, o = large ? x0 : cx - l / 2; D.forEach((d, i) => { const w = ((d.u * l - (large ? 0 : o)) % l + l) % l, x = o + w, s = d.r * (large ? 1.5 : 1) * (0.86 + 0.16 * Math.sin(t * d.w + d.p)), y = G.bord(x, yf) + d.d + Math.sin(t * d.w * 0.7 + d.p) * 1.3; X.compose(P.set(x, alt(x, y) + s * 0.42 + Math.abs(Math.sin(t * d.w * 0.5 + d.p)) * 1.2, y), Q.setFromEuler(E.set(t * d.w * 1.3 + d.p, d.p, 0)), S.set(s * 1.15, s, s)); B[i % 2].setMatrixAt(i >> 1, X); }); for (const q of B) q.instanceMatrix.needsUpdate = true;
    O.count = Math.min(16, G.boules.length); for (let i = 0; i < O.count; i++) { const b = G.boules[i], x = lerp(b.px, b.x, al), y = lerp(b.py, b.y, al), w = T.wallAt(x, y), e = M.alt(x, y, w), s = b.r * (1 - 0.5 * clamp01((b.y - b.but - 26) / 20)); X.compose(P.set(x, e + s * 0.85 + Math.abs(Math.sin(b.t * 5)) * 0.35, y), Q.setFromEuler(E.set(b.a, i, 0)), S.setScalar(s)); O.setMatrixAt(i, X); if (Math.random() < 0.5) V.fx.add({ x, y: e + 0.4, z: y - s, vx: (Math.random() - 0.5) * 3, vy: 1 + Math.random() * 2, vz: 2, life: 0.6, s0: 0.7, s1: 2.2, cell: PT.PUFF, r: N ? 1.6 : 0.95, g: N ? 0.5 : 0.98, b: N ? 0.12 : 1.05, a: 0.5 }); } O.instanceMatrix.needsUpdate = true;
    // la poudre qui la précède
    if (Math.abs(yf - cz) < 90 || large) for (let k = 0; k < 4; k++) { const x = cx + (Math.random() - 0.5) * (large ? x1 - x0 : 110), y = G.bord(x, yf) + Math.random() * 4 - 1, z = N ? 0.2 + Math.random() * 0.12 : 0.92; V.fx.add({ x, y: alt(x, y) + 1.5 + Math.random() * 4, z: y, vx: (Math.random() - 0.5) * 7, vy: 1.5 + Math.random() * 3, vz: 7 + Math.random() * 9, life: 0.9 + Math.random() * 0.9, s0: 2.4, s1: 8 + Math.random() * 5, cell: PT.PUFF, r: z, g: N ? z * 0.9 : z * 1.03, b: N ? z * 0.85 : z * 1.1, a: N ? 0.6 : 0.42, drag: 0.8 }); if (N && Math.random() < 0.4) V.fx.sparks(x, alt(x, y) + 2, y, 2, 10, 0, 6, [7, 2.4, 0.4]); }
    if (G.gros > 0) V.shake = Math.max(V.shake, clamp(G.gros, 0, 1) * 0.42);
  });
}
// ce que font ses accidents
export function effetNeige(e, V, near) {
  const fx = V.fx, N = e.nuee, c = N ? [0.24, 0.2, 0.18] : [0.93, 0.97, 1.04]; switch (e.type) {
    case 'enseveli': for (let i = 0; i < 26; i++) { const a = i * 0.2417, v = 4 + Math.random() * 9; fx.add({ x: e.x + Math.cos(a), y: 1 + Math.random() * 2, z: e.y + Math.sin(a), vx: Math.cos(a) * v, vy: 2 + Math.random() * 6, vz: Math.sin(a) * v + 6, life: 0.9 + Math.random() * 0.8, s0: 1.4, s1: 6, cell: PT.PUFF, r: c[0], g: c[1], b: c[2], a: 0.85, drag: 1.4 }); } V.shake = Math.max(V.shake, 0.9 * near(e.x, e.y)); break;
    case 'eclateboule': for (let i = 0; i < 14; i++) { const a = i * 0.449, v = 3 + Math.random() * 7; fx.add({ x: e.x + Math.cos(a) * 0.6, y: 0.6 + Math.random() * 1.4, z: e.y + Math.sin(a) * 0.6, vx: Math.cos(a) * v, vy: 2 + Math.random() * 4, vz: Math.sin(a) * v, life: 0.6 + Math.random() * 0.5, s0: 0.8, s1: 2.8, cell: PT.PUFF, r: c[0], g: c[1], b: c[2], a: 0.8, drag: 1.6 }); } fx.shards(e.x, 0.8, e.y, 14, c, 10); if (N) fx.sparks(e.x, 0.8, e.y, 18, 12, 0, 0, [8, 3, 0.5]); if (e.car === V.race.player) V.shake = Math.max(V.shake, 0.6); break;
  }
}
