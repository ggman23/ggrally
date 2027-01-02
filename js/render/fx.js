// Effets : particules, traces de pneus, brûlures, balles, débris, météo.
import * as THREE from '../../vendor/three.module.js';
import { clamp, lerp, rng } from '../util.js';
import { particleAtlas, scorchTex, beamTex, glowTex, PT } from './textures.js';
import { Mesher, mat, cylGeo, torusGeo } from './geom.js';
import { lit } from './lit.js';

const R = rng(99);
const F = 20; // champs par particule
let ATLAS = null, SCORCH = null, BEAM = null, GLOW = null;
export const beam = () => (BEAM ||= beamTex());
export const glow = () => (GLOW ||= glowTex(2.2));

export class Fx {
  constructor(scene, max, tint = [1, 1, 1]) {
    this.scene = scene; this.max = max; this.tint = tint; this.n = 0; this.d = new Float32Array(max * F); this.debris = []; this.amb = 1; this.y0 = 0;
    const g = (this.g = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aP = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.aV = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.aC = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.aM = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    for (const a of [this.aP, this.aV, this.aC, this.aM]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', this.aP); g.setAttribute('iV', this.aV); g.setAttribute('iC', this.aC); g.setAttribute('iM', this.aM);
    ATLAS ||= particleAtlas();
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { t: { value: ATLAS } }, toneMapped: false,
      vertexShader: `attribute vec4 iP, iV, iC; attribute vec2 iM; varying vec2 vU; varying vec4 vC; varying float vA; void main(){ vec4 m = viewMatrix*vec4(iP.xyz,1.); vec2 a = vec2(cos(iV.w), sin(iV.w)); float st = 1.; vec2 v = (viewMatrix*vec4(iV.xyz,0.)).xy; float l = length(v); if (l > .001) { a = v/l; st = l; }
        vec2 p = position.xy; m.xy += (a*p.x*st + vec2(-a.y,a.x)*p.y)*iP.w; gl_Position = projectionMatrix*m; vec4 nr = projectionMatrix*vec4(m.xy, m.z + iP.w*.55, 1.); gl_Position.z = nr.z/nr.w*gl_Position.w; float c = iM.x; vec2 cell = vec2(mod(c,4.), 3.-floor(c/4.+.001)); vU = (cell + p*.5+.5)/4.; vC = iC; vA = iM.y; }`,
      fragmentShader: `uniform sampler2D t; varying vec2 vU; varying vec4 vC; varying float vA; void main(){ vec4 k = texture2D(t, vU); float a = k.a*vC.a; if (a < .004) discard; gl_FragColor = vec4(vC.rgb*k.r*a, a*(1.-vA)); }` });
    this.mesh = new THREE.Mesh(g, this.m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; scene.add(this.mesh);
    this.initSkids(); this.initDecals(); this.weather = null;
  }
  // o : x,y,z,vx,vy,vz,life,s0,s1,cell,r,g,b,a,add,drag,grav,rot,vr,stretch
  add(o) {
    if (this.n >= this.max) { if (o.life < 0.4) return; this.kill(Math.floor(R() * this.n)); }
    const i = this.n++ * F, d = this.d, c = o.add ? [1, 1, 1] : this.tint;
    d[i] = o.x; d[i + 1] = o.y + this.y0; d[i + 2] = o.z; d[i + 3] = o.vx || 0; d[i + 4] = o.vy || 0; d[i + 5] = o.vz || 0; d[i + 6] = o.life; d[i + 7] = o.life; d[i + 8] = o.s0; d[i + 9] = o.s1 ?? o.s0; d[i + 10] = o.rot ?? R() * 6.28; d[i + 11] = o.vr || 0; d[i + 12] = o.cell || 0; d[i + 13] = (o.r ?? 1) * c[0]; d[i + 14] = (o.g ?? 1) * c[1]; d[i + 15] = (o.b ?? 1) * c[2]; d[i + 16] = o.a ?? 1; d[i + 17] = o.add || 0; d[i + 18] = o.drag || 0; d[i + 19] = (o.grav || 0) + 1000 * Math.round(o.stretch || 0);
  }
  kill(k) { this.n--; if (k !== this.n) this.d.copyWithin(k * F, this.n * F, this.n * F + F); }
  update(dt) {
    const d = this.d, P = this.aP.array, V = this.aV.array, C = this.aC.array, M = this.aM.array;
    for (let k = 0; k < this.n; k++) {
      const i = k * F; d[i + 6] -= dt; if (d[i + 6] <= 0) { this.kill(k); k--; continue; }
      const st = Math.round(d[i + 19] / 1000), gr = d[i + 19] - st * 1000, dr = Math.exp(-d[i + 18] * dt); d[i + 3] *= dr; d[i + 4] = d[i + 4] * dr - gr * dt; d[i + 5] *= dr; d[i] += d[i + 3] * dt; d[i + 1] += d[i + 4] * dt; d[i + 2] += d[i + 5] * dt; if (gr > 0 && d[i + 1] < 0.05) { d[i + 1] = 0.05; d[i + 4] *= -0.35; d[i + 3] *= 0.6; d[i + 5] *= 0.6; } d[i + 10] += d[i + 11] * dt;
      const t = 1 - d[i + 6] / d[i + 7], q = k * 4; P[q] = d[i]; P[q + 1] = d[i + 1]; P[q + 2] = d[i + 2]; P[q + 3] = lerp(d[i + 8], d[i + 9], 1 - (1 - t) * (1 - t));
      if (st) { V[q] = d[i + 3] * st * 0.05; V[q + 1] = d[i + 4] * st * 0.05; V[q + 2] = d[i + 5] * st * 0.05; } else V[q] = V[q + 1] = V[q + 2] = 0; V[q + 3] = d[i + 10];
      C[q] = d[i + 13]; C[q + 1] = d[i + 14]; C[q + 2] = d[i + 15]; C[q + 3] = d[i + 16] * Math.min(1, t * 10 + 0.3) * (1 - t * t); M[k * 2] = d[i + 12]; M[k * 2 + 1] = d[i + 17];
    }
    this.count = this.n;
    this.updateDebris(dt);
  }
  // quad dessiné une seule image (balles)
  once(x, y, z, vx, vz, size, len, r, g, b) { const k = this.count; if (k >= this.max) return; this.count++; const q = k * 4, l = Math.hypot(vx, vz) || 1; this.aP.array.set([x, y, z, size], q); this.aV.array.set([(vx / l) * len, 0, (vz / l) * len, 0], q); this.aC.array.set([r, g, b, 1], q); this.aM.array.set([PT.STREAK, 1], k * 2); }
  flush() { this.g.instanceCount = this.count; for (const a of [this.aP, this.aV, this.aC, this.aM]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.count * a.itemSize); a.needsUpdate = true; } }

  // --- recettes
  smoke(x, y, z, k = 1, dark = 0.4, vx = 0, vz = 0) { const c = dark; this.add({ x: x + (R() - 0.5) * 0.4, y, z: z + (R() - 0.5) * 0.4, vx: vx + (R() - 0.5) * 1.4, vy: 2 + R() * 1.6, vz: vz + (R() - 0.5) * 1.4, life: 0.9 + R() * 0.8, s0: 0.35 * k, s1: 1.9 * k, cell: 1 + (R() * 2 | 0), r: c, g: c, b: c * 1.03, a: 0.5, drag: 1.2, vr: (R() - 0.5) * 2 }); }
  tire(x, z, vx, vz, col, a = 0.4) { this.add({ x, y: 0.25, z, vx: vx * 0.16 + (R() - 0.5) * 1.6, vy: 0.7 + R(), vz: vz * 0.16 + (R() - 0.5) * 1.6, life: 0.45 + R() * 0.5, s0: 0.3, s1: 1.5 + R(), cell: 1 + (R() * 2 | 0), r: col[0], g: col[1], b: col[2], a, drag: 2, vr: (R() - 0.5) * 3 }); }
  sparks(x, y, z, n, sp = 10, dx = 0, dz = 0, col = [6, 3.2, 1.1]) { for (let i = 0; i < n; i++) { const a = R() * 6.28, v = sp * (0.3 + R()); this.add({ x, y, z, vx: Math.cos(a) * v + dx, vy: 2 + R() * sp * 0.6, vz: Math.sin(a) * v + dz, life: 0.16 + R() * 0.38, s0: 0.07, s1: 0.03, cell: PT.STREAK, r: col[0], g: col[1], b: col[2], add: 1, drag: 1.6, grav: 26, stretch: 3 }); } }
  shards(x, y, z, n, col, sp = 9) { for (let i = 0; i < n; i++) { const a = R() * 6.28, v = sp * (0.25 + R()); this.add({ x, y, z, vx: Math.cos(a) * v, vy: 4 + R() * sp * 0.9, vz: Math.sin(a) * v, life: 0.7 + R() * 0.9, s0: 0.1 + R() * 0.16, cell: PT.SHARD, r: col[0], g: col[1], b: col[2], drag: 0.5, grav: 26, vr: (R() - 0.5) * 24 }); } }
  explosion(x, z, k = 1, y = 0.8) {
    this.add({ x, y: y + 1, z, life: 0.16, s0: 5.5 * k, s1: 8 * k, cell: PT.SOFT, r: 9, g: 5.4, b: 2.4, add: 1 }); this.add({ x, y: 0.5, z, life: 0.42, s0: 0.8 * k, s1: 8.5 * k, cell: PT.RING, r: 2.6, g: 1.7, b: 0.95, a: 0.75, add: 1 }); this.add({ x, y: y + 1, z, life: 0.13, s0: 4 * k, s1: 6 * k, cell: PT.FLASH, r: 8, g: 6, b: 3.6, add: 1 });
    for (let i = 0; i < 20 * k; i++) { const a = R() * 6.28, v = (2 + R() * 9) * k; this.add({ x, y: y + R(), z, vx: Math.cos(a) * v, vy: 1 + R() * 7 * k, vz: Math.sin(a) * v, life: 0.28 + R() * 0.5, s0: 0.7 * k, s1: (1.7 + R() * 1.5) * k, cell: PT.FIRE, r: 5 + R() * 2.5, g: 1.7 + R() * 1.3, b: 0.35, a: 0.95, add: 0.75, drag: 3, vr: (R() - 0.5) * 5 }); }
    for (let i = 0; i < 15 * k; i++) { const a = R() * 6.28, v = (1 + R() * 5) * k, c = 0.05 + R() * 0.13; this.add({ x, y: y + 0.6 + R(), z, vx: Math.cos(a) * v, vy: 2 + R() * 4, vz: Math.sin(a) * v, life: 1 + R() * 1.5, s0: 0.9 * k, s1: (3 + R() * 2.4) * k, cell: 1 + (R() * 2 | 0), r: c, g: c, b: c, a: 0.72, drag: 1.7, vr: (R() - 0.5) * 1.6 }); }
    this.sparks(x, y, z, 34 * k, 22 * k); this.shards(x, y, z, 18 * k, [0.12, 0.11, 0.11], 12 * k); this.scorch(x, z, 4.6 * k);
  }
  muzzle(x, y, z, dx, dz) { this.add({ x: x + dx * 0.3, y, z: z + dz * 0.3, vx: dx * 9, vz: dz * 9, life: 0.05, s0: 0.75, s1: 1.1, cell: PT.FLASH, r: 9, g: 5.6, b: 2, add: 1 }); this.add({ x: x + dx * 0.7, y, z: z + dz * 0.7, vx: dx * 20, vz: dz * 20, life: 0.05, s0: 0.42, s1: 0.5, cell: PT.STREAK, r: 9, g: 5, b: 1.6, add: 1, stretch: 3 }); if (R() < 0.3) this.add({ x, y, z, vx: dx * 4, vy: 1, vz: dz * 4, life: 0.35, s0: 0.2, s1: 0.8, cell: PT.PUFF, r: 0.6, g: 0.6, b: 0.6, a: 0.25, drag: 3 }); this.add({ x: x - dx * 0.8, y: y + 0.1, z: z - dz * 0.8, vx: -dz * 4 + (R() - 0.5), vy: 4 + R() * 2, vz: dx * 4 + (R() - 0.5), life: 0.6, s0: 0.055, cell: PT.STREAK, r: 1.6, g: 1.1, b: 0.4, grav: 26, stretch: 6 }); }
  // `f` : taille de la flamme ; vue de près, dans le rendu réaliste, une langue bleue et fine suffit
  boost(x, y, z, vx, vz, dx, dz, f = 1) { if (f < 1) { for (let i = 0; i < 2; i++) this.add({ x: x + (R() - 0.5) * 0.04, y: y - 0.14, z: z + (R() - 0.5) * 0.04, vx: vx - dx * (2.4 + R() * 2), vz: vz - dz * (2.4 + R() * 2), life: 0.05 + R() * 0.06, s0: 0.15, s1: 0.05, cell: PT.FIRE, r: 1.5, g: 1.3, b: 2.6, a: 0.8, add: 1 }); return; } for (let i = 0; i < 2; i++) this.add({ x: x + (R() - 0.5) * 0.12, y, z: z + (R() - 0.5) * 0.12, vx: vx - dx * (9 + R() * 5), vz: vz - dz * (9 + R() * 5), life: 0.11 + R() * 0.1, s0: 0.3, s1: 0.12, cell: PT.FIRE, r: 2.4, g: 3.6, b: 9, add: 1 }); this.add({ x, y, z, vx: vx - dx * 6, vz: vz - dz * 6, life: 0.2, s0: 0.34, s1: 0.7, cell: PT.FIRE, r: 5, g: 1.8, b: 0.5, a: 0.7, add: 1 }); }
  flame(x, y, z, k = 1) { this.add({ x: x + (R() - 0.5) * 0.4 * k, y, z: z + (R() - 0.5) * 0.4 * k, vx: (R() - 0.5) * k, vy: (2.6 + R() * 2.4) * k, vz: (R() - 0.5) * k, life: 0.3 + R() * 0.35, s0: 0.75 * k, s1: 0.25 * k, cell: PT.FIRE, r: 6, g: 2.2, b: 0.4, add: 0.85, vr: (R() - 0.5) * 5 }); }
  burst(x, z, col, cell, n = 9) { for (let i = 0; i < n; i++) { const a = (i / n) * 6.28 + R(), v = 3 + R() * 4; this.add({ x, y: 0.9, z, vx: Math.cos(a) * v, vy: 4 + R() * 4, vz: Math.sin(a) * v, life: 0.5 + R() * 0.35, s0: cell === PT.NOTE ? 0.42 : 0.3, s1: cell === PT.NOTE ? 0.34 : 0.05, cell, r: col[0], g: col[1], b: col[2], add: cell === PT.NOTE ? 0 : 1, drag: 1.4, grav: 13, vr: (R() - 0.5) * 9 }); } this.add({ x, y: 0.3, z, life: 0.36, s0: 0.6, s1: 3.4, cell: PT.RING, r: col[0], g: col[1], b: col[2], a: 0.8, add: 1 }); }

  // --- traces de pneus (tampon circulaire)
  initSkids() {
    const N = (this.sN = 2600), g = (this.sG = new THREE.BufferGeometry()), I = new Uint16Array(N * 6); this.sP = new THREE.BufferAttribute(new Float32Array(N * 12), 3); this.sC = new THREE.BufferAttribute(new Float32Array(N * 16), 4); for (let i = 0; i < N; i++) I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6);
    this.sP.setUsage(THREE.DynamicDrawUsage); this.sC.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.sP); g.setAttribute('color', this.sC); g.setIndex(new THREE.BufferAttribute(I, 1)); this.sI = 0; this.sLo = 1e9; this.sHi = -1;
    this.sM = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide }); const m = new THREE.Mesh(g, this.sM); m.frustumCulled = false; m.renderOrder = 4; this.scene.add(m);
  }
  skid(p, q, w, a0, a1, c) { // segment p→q
    const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * w, nz = (dx / l) * w, i = this.sI, P = this.sP.array, C = this.sC.array;
    const y = (p[2] || 0) + 0.035, z = (q[2] || 0) + 0.035; P.set([p[0] - nx, y, p[1] - nz, p[0] + nx, y, p[1] + nz, q[0] - nx, z, q[1] - nz, q[0] + nx, z, q[1] + nz], i * 12); C.set([...c, a0, ...c, a0, ...c, a1, ...c, a1], i * 16); this.sLo = Math.min(this.sLo, i); this.sHi = Math.max(this.sHi, i); this.sI = (i + 1) % this.sN;
  }
  flushSkids() { if (this.sHi < 0) return; for (const [a, k] of [[this.sP, 12], [this.sC, 16]]) { a.clearUpdateRanges(); a.addUpdateRange(this.sLo * k, (this.sHi - this.sLo + 1) * k); a.needsUpdate = true; } this.sLo = 1e9; this.sHi = -1; }

  initDecals() { SCORCH ||= scorchTex(); const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const m = (this.dM = new THREE.MeshBasicMaterial({ map: SCORCH, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.dec = new THREE.InstancedMesh(g, m, 48); this.dec.count = 0; this.dec.frustumCulled = false; this.dec.renderOrder = 4; this.dI = 0; this.scene.add(this.dec); }
  scorch(x, z, s) { this.dec.setMatrixAt(this.dI, mat(x, 0.04 + this.y0, z, 0, R() * 6.28, 0, s)); this.dI = (this.dI + 1) % 48; this.dec.count = Math.max(this.dec.count, this.dI || 48); this.dec.instanceMatrix.needsUpdate = true; }

  // roues et tôles éjectées
  throwMesh(geo, material, x, y, z, vx, vy, vz, life = 5, r = 0.35) { const m = new THREE.Mesh(geo, material); m.castShadow = true; m.position.set(x, y, z); this.scene.add(m); this.debris.push({ m, vx, vy, vz, t: life, r, ax: R() * 9, az: R() * 9 }); }
  updateDebris(dt) { for (let i = this.debris.length - 1; i >= 0; i--) { const q = this.debris[i], p = q.m.position; q.t -= dt; q.vy -= 26 * dt; p.x += q.vx * dt; p.y += q.vy * dt; p.z += q.vz * dt; if (p.y < q.r) { p.y = q.r; q.vy *= -0.45; q.vx *= 0.75; q.vz *= 0.75; q.ax *= 0.7; q.az *= 0.7; } q.m.rotation.x += q.ax * dt; q.m.rotation.z += q.az * dt; if (q.t < 0) { this.scene.remove(q.m); this.debris.splice(i, 1); } } }

  // --- météo autour de la caméra
  // vent : { x, y, k } pour les tempêtes ; k aussi pour doser la pluie
  ambient(kind, x, z, w, h, dt, col, vent = null) {
    this.acc = (this.acc || 0) + dt; const vk = vent ? vent.k : 1, rate = ({ rain: 460, snow: 70, leaves: 9, petales: 8, dust: 7, embers: 16, confetti: 7, sable: 190, blizzard: 330 }[kind] || 0) * (0.12 + 0.88 * vk); let n = rate ? Math.min(12, Math.floor(this.acc * rate)) : 0; if (rate) this.acc = Math.min(0.2, this.acc - n / rate); const px = () => x + (R() - 0.5) * w * 1.3, pz = () => z + (R() - 0.5) * h * 1.3;
    while (n-- > 0) {
      if (kind === 'rain') { this.add({ x: px(), y: 11 + R() * 4, z: pz() - 1, vx: -5, vy: -40, vz: 3, life: 0.3, s0: 0.045, cell: PT.STREAK, r: 0.8, g: 0.9, b: 1.15, a: 0.75, add: 0.6, stretch: 13 }); if (R() < 0.5) this.add({ x: px(), y: 0.08, z: pz(), life: 0.24, s0: 0.05, s1: 0.4, cell: PT.RING, r: 0.7, g: 0.8, b: 1.1, a: 0.4, add: 1 }); }
      else if (kind === 'sable') { const l = R() < 0.24, a = 0.7 + R() * 0.6; if (l) this.add({ x: px() - vent.x * 3, y: 0.5 + R() * 3, z: pz() - vent.y * 3, vx: vent.x * 6 * a, vy: 0.4, vz: vent.y * 6 * a, life: 1.1, s0: 1.6, s1: 4.4, cell: 1 + (R() * 2 | 0), r: 0.72, g: 0.5, b: 0.28, a: 0.2, vr: 0.4 }); else this.add({ x: px() - vent.x * 2, y: 0.3 + R() * 4, z: pz() - vent.y * 2, vx: vent.x * 9 * a, vy: (R() - 0.5) * 2, vz: vent.y * 9 * a, life: 0.5, s0: 0.05, cell: PT.STREAK, r: 1, g: 0.76, b: 0.46, a: 0.55, stretch: 4 }); }
      else if (kind === 'blizzard') this.add({ x: px() - vent.x * 3, y: 1 + R() * 9, z: pz() - vent.y * 3, vx: vent.x * (4 + R() * 4), vy: -3 - R() * 3, vz: vent.y * (4 + R() * 4), life: 1.3, s0: 0.06 + R() * 0.08, cell: PT.FLAKE, r: 1.1, g: 1.15, b: 1.2, a: 0.95 });
      else if (kind === 'snow') this.add({ x: px(), y: 7 + R() * 9, z: pz(), vx: -3 + R() * 2, vy: -2.6 - R() * 2, vz: 1 + R(), life: 3.4, s0: 0.06 + R() * 0.07, cell: PT.FLAKE, r: 1.1, g: 1.15, b: 1.2, a: 0.9 });
      else if (kind === 'leaves') this.add({ x: px(), y: 6 + R() * 6, z: pz(), vx: 2 + R() * 3, vy: -1.6 - R(), vz: (R() - 0.5) * 2, life: 5, s0: 0.17 + R() * 0.1, cell: PT.LEAF, ...[{ r: 0.8, g: 0.28, b: 0.06 }, { r: 0.85, g: 0.5, b: 0.1 }, { r: 0.5, g: 0.2, b: 0.08 }][R() * 3 | 0], vr: (R() - 0.5) * 7 });
      else if (kind === 'petales') this.add({ x: px(), y: 5 + R() * 6, z: pz(), vx: 1.5 + R() * 2.4, vy: -1.1 - R() * 0.8, vz: (R() - 0.5) * 2, life: 5.5, s0: 0.09 + R() * 0.06, cell: PT.LEAF, ...[{ r: 1, g: 0.72, b: 0.82 }, { r: 1, g: 0.9, b: 0.94 }, { r: 0.95, g: 0.55, b: 0.7 }][R() * 3 | 0], vr: (R() - 0.5) * 6 });
      else if (kind === 'confetti') this.add({ x: px(), y: 9 + R() * 5, z: pz(), vx: (R() - 0.5) * 3, vy: -2.4 - R(), vz: (R() - 0.5) * 2, life: 5, s0: 0.1, cell: PT.SHARD, ...[{ r: 0.9, g: 0.12, b: 0.06 }, { r: 1, g: 0.7, b: 0.08 }, { r: 0.1, g: 0.35, b: 0.9 }, { r: 0.95, g: 0.93, b: 0.88 }][R() * 4 | 0], vr: (R() - 0.5) * 12 });
      else if (kind === 'embers') this.add({ x: px(), y: R() * 4, z: pz(), vx: 1 + R() * 2, vy: 1 + R() * 2, vz: (R() - 0.5) * 2, life: 2.6, s0: 0.045, s1: 0.02, cell: PT.DOT, r: 5, g: 1.9, b: 0.4, add: 1 });
      else this.add({ x: px(), y: 0.6 + R() * 2, z: pz(), vx: 3 + R() * 3, vy: 0.2, vz: 0.6, life: 3.4, s0: 1.6, s1: 4, cell: 1 + (R() * 2 | 0), r: col[0], g: col[1], b: col[2], a: 0.1, vr: 0.2 });
    }
  }
  dispose() { this.g.dispose(); this.m.dispose(); this.sG.dispose(); this.sM.dispose(); this.dM.dispose(); this.dec.geometry.dispose(); this.dec.dispose(); }
}

// Objets ramassables et mines
export function pickupGeo(kind, big) {
  const M = new Mesher();
  if (kind === 'cash') { if (big) { M.box(1.5, 0.75, 1, '#5b3a22', 0, 0.4, 0); M.box(1.56, 0.12, 1.06, '#d9a92e', 0, 0.42, 0); M.box(0.3, 0.14, 0.1, '#d9a92e', 0, 0.86, 0); for (let i = 0; i < 5; i++) M.box(0.42, 0.14, 0.24, i % 2 ? '#4fae5a' : '#7ccf78', -0.5 + i * 0.25, 0.85 + (i % 2) * 0.12, (i % 3 - 1) * 0.25, i); } else for (const [x, y, z, r] of [[-0.3, 0.14, -0.16, 0.2], [0.32, 0.14, 0.1, -0.15], [0, 0.42, 0, 0.5]]) { M.box(0.82, 0.26, 0.42, '#58b45c', x, y, z, r); M.box(0.2, 0.28, 0.44, '#f3ecd8', x, y, z, r); M.box(0.74, 0.02, 0.34, '#93d98a', x, y + 0.135, z, r); } }
  else if (kind === 'jeton') { M.cyl(0.95, 0.95, 0.24, '#ffc21a', 0, 0.95, 0, Math.PI / 2, 0, 0, 28); M.add(torusGeo(0.9, 0.1, 8, 32), '#ffe08a', mat(0, 0.95, 0)); for (const s of [-1, 1]) { M.cyl(0.62, 0.62, 0.05, '#e59c0c', 0, 0.95, s * 0.13, Math.PI / 2, 0, 0, 24); M.box(0.14, 0.7, 0.05, '#fff3c4', -0.14, 0.95, s * 0.17); M.box(0.42, 0.13, 0.05, '#fff3c4', 0.05, 1.22, s * 0.17); M.box(0.32, 0.13, 0.05, '#fff3c4', 0.0, 0.95, s * 0.17); } }
  else if (kind === 'sac') { M.add(new THREE.SphereGeometry(0.75, 18, 14), '#c9ab72', mat(0, 0.72, 0, 0, 0, 0, 1, 0.95, 0.85)); M.cyl(0.4, 0.2, 0.36, '#b5975e', 0, 1.6, 0, 0, 0, 0, 14); M.cyl(0.24, 0.24, 0.12, '#7a4a24', 0, 1.42, 0, 0, 0, 0, 14); M.box(0.12, 0.62, 0.06, '#2f7d4a', 0, 0.76, 0.66); for (const y of [0.56, 0.76, 0.96]) M.box(0.36, 0.1, 0.06, '#2f7d4a', 0, y, 0.66); for (let i = 0; i < 3; i++) M.box(0.5, 0.1, 0.26, '#58b45c', 0.75, 0.06 + i * 0.1, 0.3, i * 0.6); }
  else if (kind === 'fix') { M.box(1.15, 0.55, 0.62, '#d9280f', 0, 0.3, 0); M.box(1.2, 0.1, 0.66, '#f3ecd8', 0, 0.5, 0); M.box(0.6, 0.08, 0.1, '#1d1e21', 0, 0.86, 0); for (const s of [-1, 1]) M.box(0.08, 0.3, 0.1, '#1d1e21', s * 0.28, 0.72, 0); M.box(0.5, 0.03, 0.16, '#fff', 0, 0.59, 0.2); M.box(0.16, 0.03, 0.5, '#fff', 0, 0.59, 0.0); }
  else if (kind === 'ammo') { M.box(1.05, 0.5, 0.66, '#5a6236', 0, 0.26, 0); M.box(1.1, 0.08, 0.7, '#3f4526', 0, 0.12, 0); for (let i = 0; i < 6; i++) { M.cyl(0.07, 0.07, 0.34, '#d6a63a', -0.38 + i * 0.152, 0.62, 0, 0, 0, 0, 8); M.cyl(0.015, 0.07, 0.15, '#b5642a', -0.38 + i * 0.152, 0.86, 0, 0, 0, 0, 8); } }
  else if (kind === 'nitro') { M.cyl(0.27, 0.27, 0.95, '#1f6fe0', 0, 0.42, 0, 0, 0, Math.PI / 2 - 0.25, 16); M.cyl(0.275, 0.275, 0.18, '#f3ecd8', 0, 0.42, 0, 0, 0, Math.PI / 2 - 0.25, 16); M.cyl(0.1, 0.2, 0.2, '#c9ccd1', -0.58, 0.57, 0, 0, 0, Math.PI / 2 - 0.25, 10); M.add(torusGeo(0.12, 0.035, 5, 12), '#d9280f', mat(-0.72, 0.62, 0, 0, Math.PI / 2, 0)); }
  else if (kind === 'deton') { M.box(1.1, 0.72, 0.8, '#c0261a', 0, 0.38, 0); M.box(1.16, 0.12, 0.86, '#17181b', 0, 0.1, 0); M.box(1.16, 0.1, 0.86, '#17181b', 0, 0.72, 0); M.cyl(0.07, 0.07, 0.6, '#c9ccd1', 0, 1.02, 0, 0, 0, 0, 10); M.cyl(0.09, 0.09, 0.95, '#f0b414', 0, 1.34, 0, 0, 0, Math.PI / 2, 10); M.box(0.5, 0.4, 0.04, '#f0b414', 0, 0.4, 0.42); M.box(0.09, 0.2, 0.05, '#17181b', 0, 0.44, 0.44); M.box(0.09, 0.07, 0.05, '#17181b', 0, 0.28, 0.44); }
  else if (kind === 'boite') { const q = (x, y, z, rx, ry) => { for (const [a, b, w, h] of [[-0.2, 0.3, 0.14, 0.16], [0, 0.42, 0.44, 0.13], [0.2, 0.26, 0.14, 0.28], [0.06, 0.06, 0.28, 0.13], [0, -0.1, 0.13, 0.24], [0, -0.38, 0.15, 0.15]]) M.add(new THREE.BoxGeometry(w, h, 0.05), '#fffaf0', mat(x, y, z, rx, ry).multiply(mat(a, b, 0))); }; M.box(1.3, 1.3, 1.3, '#ff9d1c', 0, 0.75, 0); for (const s of [-1, 1]) for (const t of [-1, 1]) { M.box(0.16, 1.42, 0.16, '#8a3f10', s * 0.63, 0.75, t * 0.63); M.box(1.42, 0.16, 0.16, '#8a3f10', 0, 0.75 + s * 0.63, t * 0.63); M.box(0.16, 0.16, 1.42, '#8a3f10', t * 0.63, 0.75 + s * 0.63, 0); } q(0, 0.75, 0.67, 0, 0); q(0, 0.75, -0.67, 0, Math.PI); q(0.67, 0.75, 0, 0, Math.PI / 2); q(-0.67, 0.75, 0, 0, -Math.PI / 2); q(0, 1.42, 0, -Math.PI / 2, 0); }
  else if (kind === 'blindage') { const P = [[-0.62, 1.45], [0, 1.62], [0.62, 1.45], [0.62, 0.72], [0.4, 0.32], [0, 0.04], [-0.4, 0.32], [-0.62, 0.72]], S = (k, h, c, z) => { const s = new THREE.Shape(P.map(([x, y]) => new THREE.Vector2(x * k, 0.84 + (y - 0.84) * k))), g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); M.add(g, c, mat(0, 0, z)); }; S(1, 0.3, '#2c6f66', -0.15); S(0.82, 0.36, '#4fe0c0', -0.18); S(0.4, 0.44, '#e9f7f2', -0.22); }
  else if (kind === 'cle') { const c = '#ffc53a'; M.cyl(0.13, 0.13, 1.1, c, 0, 0.55, 0, 0, 0, 0, 12); M.cyl(0.24, 0.24, 0.24, '#e09a18', 0, 1.02, 0, 0, 0, 0, 14); for (const s of [-1, 1]) M.add(torusGeo(0.42, 0.15, 9, 22), c, mat(s * 0.48, 1.42, 0)); M.box(0.3, 0.3, 0.2, c, 0, 1.4, 0); M.box(0.34, 0.2, 0.34, '#b87a10', 0, 0.12, 0); }
  else if (kind === 'pot') { M.cyl(0.62, 0.56, 1.1, '#dfe2e6', 0, 0.6, 0, 0, 0, 0, 24); M.cyl(0.66, 0.66, 0.1, '#8b8f95', 0, 1.14, 0, 0, 0, 0, 24); M.cyl(0.56, 0.56, 0.1, '#ff4fa0', 0, 1.17, 0, 0, 0, 0, 24); M.cyl(0.632, 0.6, 0.5, '#ff4fa0', 0, 0.62, 0, 0, 0, 0, 24); for (const [a, h] of [[0.3, 0.5], [1.4, 0.75], [2.9, 0.4], [4.4, 0.65]]) M.box(0.16, h, 0.1, '#ff4fa0', Math.cos(a) * 0.62, 1.12 - h / 2, Math.sin(a) * 0.62, -a + 1.57); M.add(torusGeo(0.6, 0.035, 5, 22), '#5d6167', mat(0, 1.2, 0, 0, 0, 0)); }
  else if (kind === 'rouleau') { M.cyl(0.36, 0.36, 1.7, '#36c6ff', 0, 0.5, 0, 0, 0, Math.PI / 2, 22); for (const s of [-1, 1]) M.cyl(0.38, 0.38, 0.08, '#f3ecd8', s * 0.88, 0.5, 0, 0, 0, Math.PI / 2, 22); M.box(0.08, 0.08, 0.9, '#8b8f95', 0.98, 0.5, 0.42); M.box(1.0, 0.08, 0.08, '#8b8f95', 0.52, 0.5, 0.86); M.cyl(0.11, 0.13, 0.9, '#d9280f', 0, 0.5, 1.3, Math.PI / 2, 0, 0, 12); }
  else { M.cyl(0.5, 0.58, 0.2, '#2b2d31', 0, 0.12, 0, 0, 0, 0, 18); M.cyl(0.3, 0.36, 0.1, '#46494f', 0, 0.27, 0, 0, 0, 0, 14); for (let i = 0; i < 8; i++) M.add(cylGeo(0, 0.06, 0.24, 5), '#8b8f95', mat(Math.cos(i * 0.785) * 0.52, 0.3, Math.sin(i * 0.785) * 0.52)); }
  return M.build();
}
export const PCOL = { cash: [1.1, 2.6, 0.8], fix: [3, 0.7, 0.45], ammo: [2.8, 1.7, 0.4], nitro: [0.5, 1.5, 3.4], jeton: [2.8, 1.9, 0.3], sac: [1.1, 2.6, 0.8], deton: [3.2, 0.5, 0.25], boite: [2.8, 1.5, 0.3], cle: [3, 1.9, 0.3], pot: [3, 0.7, 1.8], rouleau: [0.5, 1.9, 3.2], blindage: [0.5, 2.7, 2] };
let PM = null; export const pickupMat = () => (PM ||= lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.15, emissive: '#ffffff', emissiveIntensity: 0 }), { grunge: 0, ao: 0, key: 'pick', emissive: 'totalEmissiveRadiance += diffuseColor.rgb*.22;' }));
export { PT, clamp };
