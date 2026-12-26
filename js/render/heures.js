// Le jour qui tourne : lumières de référence, heure par heure, et fondu de l'une à l'autre.
// Les reflets de chaque heure sont préparés au chargement ; en course on ne fait que les mélanger.
import * as THREE from '../../vendor/three.module.js';
import { clamp01, lerp, smooth } from '../util.js';
import { makeEnv } from './env.js';

const E = (top, mid, low, sun, sunI) => ({ top, mid, low, sun, sunI });
const AUBE = { sun: ['#93a0cf', 0.5], hemi: ['#8a9ac6', '#474650', 1.0], bg: '#525a6c', expo: 1.1, night: 0.8, grade: [1, 0.99, 1.02], env: E('#2f4070', '#a79296', '#35333c', '#ff9a7a', 3) };
const LEVER = { sun: ['#ffb47c', 2.5], hemi: ['#aab6d8', '#746558', 0.95], bg: '#8c8078', expo: 1.02, night: 0.4, grade: [1.02, 1, 0.99], env: E('#5a70a0', '#f2c6a0', '#564c44', '#ffc490', 11) };
const DORE = { sun: ['#ffc27a', 3.5], hemi: ['#a8b6d8', '#7a6048', 0.9], bg: '#a08468', expo: 0.98, night: 0.12, grade: [1.04, 1, 0.95], env: E('#5f7fae', '#ffcf9c', '#5e4c38', '#ffd9a0', 14) };
const COUCHANT = { sun: ['#ff9a5c', 2.6], hemi: ['#a2a6cc', '#6c5648', 1.0], bg: '#74605a', expo: 1.06, night: 0.45, grade: [1.03, 1, 0.98], env: E('#4c5c90', '#e8a884', '#46403e', '#ffa468', 11) };
const BLEUE = { sun: ['#8a96cc', 0.55], hemi: ['#7a8cc4', '#3c3c48', 1.05], bg: '#2b334a', expo: 1.14, night: 0.85, grade: [0.99, 0.99, 1.04], env: E('#24345f', '#767c9e', '#23242e', '#b0909c', 3) };
const LUNE = [0.42, 0.8, 0.34];

// `jour` : l'ambiance de plein jour du lieu, `nuit` : son ambiance de nuit
function journee(jour, nuit) {
  const A = { ...jour, night: 0 }, N = { ...nuit, night: 1 }, M = { ...A, sun: ['#ffe2b4', jour.sun[1] * 0.92], grade: [1.02, 1, 0.98], night: 0.03 }; return [[0, N], [4.5, N], [5.6, AUBE], [6.8, LEVER], [8.6, M], [11.5, A], [15.4, A], [17.7, DORE], [19.3, COUCHANT], [20.6, BLEUE], [21.8, N], [24, N]];
}
// course du soleil d'est en ouest, basse aux deux bouts ; la lune prend le relais
export function soleil(h, z = -1) { if (h < 5.8 || h > 20.5) return LUNE; const t = (h - 5.8) / 14.7, a = t * Math.PI; return [Math.cos(a) * 0.86, 0.3 + 0.52 * Math.sin(a), z * (0.34 + 0.1 * Math.sin(a))]; }

export class Ciel {
  constructor(world, jour, nuit, [h0, h1]) {
    this.w = world; this.K = journee(jour, nuit); this.z = Math.sign(jour.sun[2]?.[2] || -1); this.envs = new Map(); this.c = { sun: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color(), bg: new THREE.Color() }; this.tmp = new THREE.Color();
    for (let k = 0; k < this.K.length - 1; k++) { const a = this.K[k][0], b = this.K[k + 1][0]; if ([0, 24].some((d) => a + d < h1 && b + d > h0)) for (const L of [this.K[k][1], this.K[k + 1][1]]) if (!this.envs.has(L.env)) this.envs.set(L.env, makeEnv(world.r, { ...L.env, sunDir: L.night > 0.9 ? LUNE : [this.K[k][0] < 12 ? 0.7 : -0.7, 0.5, this.z * 0.4] })); }
    // cible de même format que les reflets préfiltrés de Three.js : un cube, six niveaux de flou
    const src = this.envs.values().next().value, n = src.width; this.n = src.texture.mipmaps.length; this.rt = new THREE.WebGLCubeRenderTarget(n, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, depthBuffer: false }); for (let l = 0; l < this.n; l++) this.rt.texture.mipmaps.push({ width: n >> l, height: n >> l }); this.rt.texture.name = 'PMREM'; this.rt.texture.isPMREMTexture = true;
    this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 }, l: { value: 0 }, f: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 v; uniform samplerCube a, b; uniform float k, l; uniform int f; void main(){ float s = v.x, t = v.y; vec3 d = f == 0 ? vec3(1.,-t,-s) : f == 1 ? vec3(-1.,-t,s) : f == 2 ? vec3(s,1.,t) : f == 3 ? vec3(s,-1.,-t) : f == 4 ? vec3(s,-t,1.) : vec3(-s,-t,-1.); gl_FragColor = vec4(mix(textureLod(a, d, l).rgb, textureLod(b, d, l).rgb, k), 1.); }` });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); this.q.frustumCulled = false; this.S = new THREE.Scene(); this.S.add(this.q); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.last = ''; this.fait = 0;
  }
  // une face par image suffit : le ciel change lentement
  fondre(A, B, t, faces) {
    const r = this.w.r, old = r.getRenderTarget(), u = this.m.uniforms; u.a.value = this.envs.get(A.env).texture; u.b.value = this.envs.get(B.env).texture; u.k.value = t; for (let q = 0; q < faces; q++) { u.f.value = this.fait++ % 6; for (let l = 0; l < this.n; l++) { u.l.value = l; r.setRenderTarget(this.rt, u.f.value, l); r.render(this.S, this.cam); } } r.setRenderTarget(old);
  }
  get texture() { return this.rt.texture; }
  // met à jour la lumière de base de `world` pour l'heure h ; renvoie vrai si quelque chose a bougé
  a(h) {
    h = ((h % 24) + 24) % 24; const { K, w, c, tmp } = this; let k = 0; while (k < K.length - 2 && K[k + 1][0] <= h) k++; const [ha, A] = K[k], [hb, B] = K[k + 1], t = clamp01((h - ha) / (hb - ha)), mix = (o, x, y) => o.set(x).lerp(tmp.set(y), t);
    // au passage de relais entre soleil et lune, la lumière directe s'éteint : l'ombre peut tourner sans saut
    const cut = smooth(0, 0.42, Math.abs(h - 20.5)) * smooth(0, 0.42, Math.abs(h - 5.8)), S = (w.sky0 ||= w.baseCiel()); S.sun.copy(mix(c.sun, A.sun[0], B.sun[0])); S.si = lerp(A.sun[1], B.sun[1], t) * cut; S.hs.copy(mix(c.hs, A.hemi[0], B.hemi[0])); S.hg.copy(mix(c.hg, A.hemi[1], B.hemi[1])); S.hi = lerp(A.hemi[2], B.hemi[2], t); S.bg.copy(mix(c.bg, A.bg, B.bg)); S.nk = lerp(A.night, B.night, t); S.env = lerp(0.62, 0.75, S.nk);
    w.sunDir.set(...soleil(h, this.z)).normalize(); w.th.expo = lerp(A.expo, B.expo, t); w.th.grade = [0, 1, 2].map((i) => lerp(A.grade[i], B.grade[i], t));
    const sig = `${k}|${Math.round(t * 80)}`; if (sig !== this.last) { this.reste = this.last ? 6 : 0; const all = !this.last; this.last = sig; if (all) this.fondre(A, B, t, 6); } if (this.reste > 0) { this.reste--; this.fondre(A, B, t, 1); }
    w.sale = true;
  }
  dispose() { for (const e of this.envs.values()) e.dispose(); this.rt.dispose(); this.m.dispose(); this.q.geometry.dispose(); }
}
