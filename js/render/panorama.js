// Sur un très grand pont, la vue s'ouvre : la caméra descend et relève la tête, la brume recule, et l'on voit les deux rives.
import * as THREE from '../../vendor/three.module.js';
import { ciel } from './capot.js';
import { clamp, clamp01, damp, lerp, smooth } from '../util.js';

const PAS = 24, LOIN = 1500, TEINTES = ['#8d8a6a', '#6f8a4a', '#3f5f35', '#6f9250', '#a59c88', '#8f8a80', '#6f9250', '#7f8084', '#7f9468', '#3f6f6a', '#cdb98a', '#5c5856', '#3f6f6a'];
const ponts = (T) => (T.panoramas ||= (T.monuments || []).filter((m) => m.long));
// le relief des environs, à gros traits : il ne se montre que depuis le pont
export function horizon(W, T) {
  const P = ponts(T); if (!P.length) return null; const x0 = Math.max(T.x0, Math.min(...P.map((m) => m.x)) - LOIN), x1 = Math.min(T.x1, Math.max(...P.map((m) => m.x)) + LOIN), y0 = Math.max(T.y0, Math.min(...P.map((m) => m.y)) - LOIN), y1 = Math.min(T.y1, Math.max(...P.map((m) => m.y)) + LOIN), n = Math.floor((x1 - x0) / PAS) + 1, m = Math.floor((y1 - y0) / PAS) + 1;
  const A = new Float32Array(n * m * 3), C = new Float32Array(n * m * 3), E = new Uint8Array(n * m), I = [], K = TEINTES.map((h) => new THREE.Color(h)); for (let j = 0, q = 0; j < m; j++) for (let i = 0; i < n; i++, q++) { const x = x0 + i * PAS, y = y0 + j * PAS, s = T.solEn(x, y); A[q * 3] = x; A[q * 3 + 1] = T.sol(x, y) - 3; A[q * 3 + 2] = y; E[q] = s === 9 ? 1 : 0; K[s].toArray(C, q * 3); }
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if (!(E[a] && E[b] && E[c] && E[d])) I.push(a, c, b, b, c, d); }
  const g = W.keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(A, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const q = new THREE.Mesh(g, W.keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }))); q.visible = false; q.matrixAutoUpdate = false; W.scene.add(q); return q;
}
const pose = new THREE.Vector3(), vise = new THREE.Vector3();
// appelé après la caméra de poursuite ou celle du capot ; `V.pano` va de 0 à 1
export function grandAir(V, dt, v) {
  const W = V.world, T = W.ville || V.T, P = ponts(T); if (!P.length) return; let ici = null; if (v) for (const m of P) { const X = v.x - m.x, Y = v.z - m.y, u = X * m.ux + Y * m.uy; if (Math.abs(Y * m.ux - X * m.uy) < 18 && u > m.suit[0] && u < m.suit[1] && Math.abs((v.c.el || 0) - m.long(v.x, v.z)) < 12) ici = m; }
  V.pano = damp(V.pano || 0, ici ? 1 : 0, 0.9, dt); const k = V.pano < 0.01 ? 0 : smooth(0, 1, V.pano), c = V.cam, far = k ? 2400 : 420; if (c.far !== far) { c.far = far; c.updateProjectionMatrix(); } W.loinR = k * 620; if (W.hor) W.hor.visible = k > 0; if (W.seaM) { W.seaM.scale.setScalar(1 + k * 11); W.seaM.material.opacity = lerp(0.94, 1, k); } if (!V.capot && (k || V.airOuvert)) { V.airOuvert = k > 0; if (k || V.ciel) ciel(V).visible = k > 0.04; } if (!k) return;
  const f = W.scene.fog, q = 1 - Math.sqrt(V.vi?.flou || 0) * 0.8; f.near = lerp(f.near, 240 * q, k); f.far = lerp(f.far, 1500 * q, k);
  if (V.capot || !V.mode3) return; const sp = clamp01(Math.abs(v.c.vf) / 55), dx = Math.cos(V.yw), dz = Math.sin(V.yw), el = V.ely || 0, e = clamp(1 - V.intro, 0, 1), p = k * 0.94 * e; pose.set(v.x - dx * (18 + 4 * sp), el + 7.6 + 1.6 * sp, v.z - dz * (18 + 4 * sp)); vise.set(v.x + dx * 46, el + 1.8, v.z + dz * 46);
  // le regard passe d'un point à l'autre : du sol devant la voiture au sommet des pylônes
  const sol = W.hv ||= new THREE.Vector3(), ah = 5 + 5.2 * sp; sol.set(v.x + dx * ah, el, v.z + dz * ah); c.position.lerp(pose, p); sol.lerp(vise, p); c.lookAt(sol); V.cx = v.x + dx * lerp(42, 70, k); V.cz = v.z + dz * lerp(42, 70, k);
}
