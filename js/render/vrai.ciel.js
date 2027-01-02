// Rendu réaliste : quatre ciels photographiés, fondus l'un dans l'autre selon l'heure et le temps. Le même ciel éclaire les
// voitures et le décor : ses reflets, sa couleur d'ambiance et celle de la brume en sont tirés.
import * as THREE from '../../vendor/three.module.js';
import { clamp01, lerp, smooth } from '../util.js';

const FS = `varying vec3 v; uniform sampler2D tJ, tC, tG, tN; uniform vec4 uP, uEcl; uniform vec3 uH, uS, uD; uniform vec4 uTo, uEl; uniform float uSe, uDis, uBas;
vec3 lire(sampler2D t, float turn, float el){ vec3 y = pow(texture2D(t, vec2(turn, 1.-el)).rgb, vec3(2.2)); return y/max(vec3(.012),1.-y); }
void main(){ vec3 n = normalize(v); float y = max(n.y,0.), e = asin(min(y,1.))/1.5707963, a = atan(n.z,n.x)/6.2831853; vec3 k = vec3(0.); float s = uSe;
  #define HAUT(q) (e < s ? e*q/max(s,.001) : mix(q,1.,(e-s)/max(1.-s,.001)))
  if (uP.x > .002) k += lire(tJ, a+uTo.x, HAUT(uEl.x))*uP.x*uEcl.x; if (uP.y > .002) { float q = uEl.y, e2 = e < s ? q+(s-e)*.8 : mix(q,1.,(e-s)/max(1.-s,.001)), g = .5+.5*dot(normalize(vec2(n.x,n.z)+1e-4), normalize(vec2(uD.x,uD.z)+1e-4)); k += lire(tC, a+uTo.y, e2)*uP.y*uEcl.y*mix(vec3(1.), mix(vec3(1.06,.86,.84), vec3(1.5,.8,.38), g*g), exp(-e*2.6)); } if (uP.z > .002) k += lire(tG, a+uTo.z, e)*uP.z*uEcl.z;
  if (uP.w > .002) { vec3 q = lire(tN, a+uTo.w, e); float g = dot(q,vec3(.33)); k += (g/(1.+g*.5)*vec3(.34,.56,1.15)*1.25+vec3(.012,.03,.085))*uP.w*uEcl.w;
    // étoiles : une par case d'une grille posée sur la voûte, serrées dans un anneau qui fait la Voie lactée
    vec3 m = normalize(n)*150., c = floor(m), h = fract(sin(vec3(dot(c,vec3(127.1,311.7,74.7)), dot(c,vec3(269.5,183.3,246.1)), dot(c,vec3(113.5,271.9,124.6))))*43758.5453); float vl = exp(-18.*pow(dot(normalize(n), vec3(.62,.28,-.73)),2.));
    k += vec3(.85,.92,1.1)*step(.9935-.006*vl,h.x)*smoothstep(.34,.05,length(m-c-.35-.3*h))*(.25+2.2*h.y*h.y*h.y)*uP.w*smoothstep(.02,.22,n.y) + vec3(.03,.036,.055)*vl*uP.w*(.6+.4*h.z*.2); }
  k = mix(k, vec3(dot(k,vec3(.25,.6,.15)))*vec3(.86,1.,1.16), .22); k *= 1. + uP.x*1.15*exp(-5.*dot(k,vec3(.25,.6,.15)));
  k *= 1. + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453)-.5)*.035; // un grain léger efface les paliers de la photo
  float o = max(0., dot(n, uD)); k += uS*(pow(o, 2400.)*60.*uDis + pow(o, 60.)*.25*uDis);
  k = mix(k, uH, (1.-smoothstep(0., uBas, n.y))*.85); if (n.y < 0.) k = mix(uH, uH*.55, smoothstep(0.,-.35,n.y)); gl_FragColor = vec4(k, 1.); }`;

export class CielVrai {
  constructor(w, C) {
    this.w = w; this.C = C; const S = ['jour', 'couchant', 'couvert', 'nuit'].map((k) => C[k]); this.S = S; this.P = [1, 0, 0, 0]; this.ecl = [0.42, 0.3, 0.5, 0.24];
    this.u = { tJ: { value: S[0].t }, tC: { value: S[1].t }, tG: { value: S[2].t }, tN: { value: S[3].t }, uP: { value: new THREE.Vector4(1, 0, 0, 0) }, uEcl: { value: new THREE.Vector4(...this.ecl) }, uH: { value: new THREE.Color() }, uS: { value: new THREE.Color() }, uD: { value: new THREE.Vector3(0, 1, 0) }, uTo: { value: new THREE.Vector4() }, uEl: { value: new THREE.Vector4(...S.map((s) => s.S[1] / 90)) }, uSe: { value: 0.5 }, uDis: { value: 1 }, uBas: { value: 0.07 } };
    const m = (this.m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u, vertexShader: 'varying vec3 v; void main(){ v = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }', fragmentShader: FS }));
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); this.dome.frustumCulled = false; this.dome.renderOrder = 50; w.scene.add(this.dome); // dessiné en dernier : seulement là où rien ne le cache
    this.voute = new THREE.Color(); this.brume = new THREE.Color(); this.sig = ''; this.t = -9;
  }
  // `nk` : part de nuit, `gris` : ciel bouché, `ham` : hauteur du soleil (0 à 1), `dir` : vers le soleil
  poser(nk, gris, dir, soleil, t) {
    const el = Math.asin(Math.max(0, Math.min(1, dir.y))) / 1.5708, nuit = smooth(0.55, 0.95, nk), bas = (1 - nuit) * smooth(0.04, 0.42, nk), g = gris * (1 - 0.6 * nuit), P = [(1 - nuit) * (1 - bas) * (1 - g), (1 - nuit) * bas * (1 - g), g * (1 - nuit * 0.85), nuit * (1 - g * 0.6)], u = this.u; u.uP.value.set(...P); this.P = P; u.uSe.value = Math.max(0.03, el); const a = Math.atan2(dir.z, dir.x) / (2 * Math.PI); u.uTo.value.set(...this.S.map((s) => s.S[0] - a)); u.uD.value.copy(dir);
    const ob = lerp(1, 0.5, bas) * lerp(1, 0.06, nuit); u.uEcl.value.set(this.ecl[0], this.ecl[1] * lerp(1, 0.6, smooth(0.3, 0.6, nk)), this.ecl[2] * lerp(0.62, 1, 1 - g) * ob, this.ecl[3]); const E = u.uEcl.value.toArray(); this.brume.setRGB(0, 0, 0); this.voute.setRGB(0, 0, 0); this.S.forEach((s, i) => { const k = P[i] * E[i]; this.brume.r += s.horizon.r * k; this.brume.g += s.horizon.g * k; this.brume.b += s.horizon.b * k; this.voute.r += s.voute.r * k; this.voute.g += s.voute.g * k; this.voute.b += s.voute.b * k; }); if (nuit > 0) this.brume.lerp((this.bn ||= new THREE.Color()).copy(this.voute).multiplyScalar(0.8), 0.8 * nuit); u.uS.value.copy(soleil); u.uDis.value = clamp01(1 - g * 1.4) * (1 - nuit * 0.97);
    const sig = P.map((v) => Math.round(v * 14)).join() + Math.round(el * 24); this.neuf = sig !== this.sig && t - this.t > 1.5; if (this.neuf) { this.sig = sig; this.t = t; } return this.neuf;
  }
  brouiller(c, k) { this.u.uH.value.copy(c); this.u.uBas.value = lerp(0.06, 1.2, k * k); }
  // les reflets : le ciel photographié au-dessus, la couleur du pays en dessous
  refleter(r, sol, rampes = null) {
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(50, 48, 32), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...this.u, uSol: { value: sol }, uDis: { value: this.u.uDis.value * 0.12 } }, vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: FS.replace('uniform vec4 uTo', 'uniform vec3 uSol; uniform vec4 uTo').replace('if (n.y < 0.) k = mix(uH, uH*.55, smoothstep(0.,-.35,n.y));', 'if (n.y < 0.) k = mix(uH*.6, uSol, smoothstep(0.,-.1,n.y));') }); s.add(new THREE.Mesh(g, m)); const J = []; for (const q of rampes || []) { const a = new THREE.BoxGeometry(...q.size), b = new THREE.MeshBasicMaterial({ color: new THREE.Color(q.color).multiplyScalar(q.i) }), o = new THREE.Mesh(a, b); o.position.set(...q.pos); s.add(o); J.push(a, b); } const p = new THREE.PMREMGenerator(r), rt = p.fromScene(s, 0, 0.1, 100, { size: 256 }); p.dispose(); g.dispose(); m.dispose(); for (const j of J) j.dispose(); const old = this.rt; this.rt = rt; old?.dispose(); return rt.texture;
  }
  dispose() { this.rt?.dispose(); this.m.dispose(); this.dome.geometry.dispose(); }
}
