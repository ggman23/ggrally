// Le jour qui tourne : lumières de référence, heure par heure, et fondu de l'une à l'autre.
// Les reflets de chaque heure sont préparés au chargement ; en course on ne fait que les mélanger.
import * as THREE from '../../vendor/three.module.js';
import { clamp01, lerp, smooth } from '../util.js';
import { makeEnv } from './env.js';

const E = (top, mid, low, sun, sunI) => ({ top, mid, low, sun, sunI });
const AUBE = { sun: ['#8fa0d8', 0.5], hemi: ['#8a9ad0', '#4a4450', 0.95], bg: '#55566f', expo: 1.1, night: 0.8, grade: [1, 0.98, 1.04], env: E('#2c3c6e', '#c98a8c', '#35313c', '#ff9a7a', 3) };
const LEVER = { sun: ['#ffab72', 2.5], hemi: ['#a9b3de', '#7a6260', 0.95], bg: '#967d7c', expo: 1.02, night: 0.4, grade: [1.03, 0.99, 1], env: E('#54699f', '#ffbf95', '#5a4c48', '#ffc08a', 11) };
const DORE = { sun: ['#ffc27a', 3.5], hemi: ['#a8b6d8', '#7a6048', 0.9], bg: '#a08468', expo: 0.98, night: 0.12, grade: [1.04, 1, 0.95], env: E('#5f7fae', '#ffcf9c', '#5e4c38', '#ffd9a0', 14) };
const COUCHANT = { sun: ['#ff8a4c', 2.5], hemi: ['#9a9ad0', '#74504a', 1.0], bg: '#76565a', expo: 1.05, night: 0.45, grade: [1.05, 0.98, 0.97], env: E('#43508c', '#ff9a6c', '#4c3a3c', '#ff9a5c', 11) };
const BLEUE = { sun: ['#7f8cd0', 0.5], hemi: ['#6f7fc8', '#3c3648', 1.0], bg: '#2a2e4a', expo: 1.13, night: 0.85, grade: [0.99, 0.98, 1.06], env: E('#1f2c5c', '#8a6a8c', '#22202c', '#c08a9c', 3) };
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
    const any = this.envs.values().next().value; this.rt = any.clone(); this.rt.texture.mapping = any.texture.mapping; this.m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { a: { value: null }, b: { value: null }, k: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D a, b; uniform float k; void main(){ gl_FragColor = mix(texture2D(a, v), texture2D(b, v), k); }' });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); this.q.frustumCulled = false; this.S = new THREE.Scene(); this.S.add(this.q); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.last = '';
  }
  get texture() { return this.rt.texture; }
  // met à jour la lumière de base de `world` pour l'heure h ; renvoie vrai si quelque chose a bougé
  a(h) {
    h = ((h % 24) + 24) % 24; const { K, w, c, tmp } = this; let k = 0; while (k < K.length - 2 && K[k + 1][0] <= h) k++; const [ha, A] = K[k], [hb, B] = K[k + 1], t = clamp01((h - ha) / (hb - ha)), mix = (o, x, y) => o.set(x).lerp(tmp.set(y), t);
    // au passage de relais entre soleil et lune, la lumière directe s'éteint : l'ombre peut tourner sans saut
    const cut = smooth(0, 0.42, Math.abs(h - 20.5)) * smooth(0, 0.42, Math.abs(h - 5.8)), S = (w.sky0 ||= w.baseCiel()); S.sun.copy(mix(c.sun, A.sun[0], B.sun[0])); S.si = lerp(A.sun[1], B.sun[1], t) * cut; S.hs.copy(mix(c.hs, A.hemi[0], B.hemi[0])); S.hg.copy(mix(c.hg, A.hemi[1], B.hemi[1])); S.hi = lerp(A.hemi[2], B.hemi[2], t); S.bg.copy(mix(c.bg, A.bg, B.bg)); S.nk = lerp(A.night, B.night, t); S.env = lerp(0.62, 0.75, S.nk);
    w.sunDir.set(...soleil(h, this.z)).normalize(); w.th.expo = lerp(A.expo, B.expo, t); w.th.grade = [0, 1, 2].map((i) => lerp(A.grade[i], B.grade[i], t));
    const sig = `${k}|${Math.round(t * 60)}`; if (sig !== this.last && this.envs.has(A.env) && this.envs.has(B.env)) { this.last = sig; const r = w.r, old = r.getRenderTarget(), u = this.m.uniforms; u.a.value = this.envs.get(A.env).texture; u.b.value = this.envs.get(B.env).texture; u.k.value = t; r.setRenderTarget(this.rt); r.render(this.S, this.cam); r.setRenderTarget(old); }
    w.sale = true;
  }
  dispose() { for (const e of this.envs.values()) e.dispose(); this.rt.dispose(); this.m.dispose(); this.q.geometry.dispose(); }
}
