// Décor des grands circuits : ruban de piste découpé en tronçons, terrain et végétation
// fabriqués autour de la caméra. Même interface que World pour RaceView.
import * as THREE from '../../vendor/three.module.js';
import { clamp01, smooth, rng, fbm, vnoise } from '../util.js';
import * as TX from './textures.js';
import { World } from './world.js';
import { PROPS } from './props.js';
import { PROPS2 } from './props2.js';
import { BIG, NUIT, JOUR } from './themes2.js';
import { mat } from './geom.js';
import { lit, VIVRE } from './lit.js';
import { makeEnv } from './env.js';
import { Ouvrages } from './ouvrages.js';

const tick = () => new Promise((r) => setTimeout(r)), CELL = 32, TILE = 48, CH = 56;
const ROAD = { asphalt: 0.86, dirt: 0.97, sand: 0.98, snow: 0.75, ice: 0.16, mud: 0.5 };
const NORMAL = '{ vec2 d = vec2(dFdx(gH), dFdy(gH)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); float bs = .11*(1.-gWet); vec3 gr = sign(dt)*(d.x*r1 + d.y*r2)*bs; normal = normalize(abs(dt)*normal - gr); }';
// sol commun au terrain et aux abords de la piste : le raccord est invisible
const BASE = `uniform sampler2D uA,uB,uC; uniform vec3 uRk; uniform float uWet; float gH = .5, gWet = 0.; ${VIVRE}
vec4 sol(vec2 p, float sl, out vec3 n1, out vec3 n2, out vec3 n3){ n1 = texture2D(uNz, p*.0123).rgb; n2 = texture2D(uNz, p*.083).rgb; n3 = texture2D(uNz, p*.37).rgb;
  vec4 a = mix(texture2D(uA, p/8.6), texture2D(uA, p.yx/23.+.3), .35), b = texture2D(uB, p/7.3); vec4 g = mix(a, b, smoothstep(.5,.72, n1.r*.75 + n2.g*.35 + (b.a-a.a)*.35));
  vec3 rock = uRk*(.55 + .9*n3.r*n2.r + .5*n3.g); g = mix(g, vec4(rock*rock*1.15, n3.r), smoothstep(.2,.42, sl + (n3.r-.5)*.16)); g.rgb *= .78 + .5*n1.g; return g; }`;

export class World2 extends World {
  constructor(r, track, q, nuit = false, vif = null) { super(r, track, q); this.th = { ...(BIG[track.def.theme] || BIG.plaine) }; if (nuit && !(this.th.night > 0.5)) this.th = { ...this.th, ...NUIT }; this.vivre(vif, JOUR, NUIT); this.cells = new Map(); this.fixed = new Map(); this.pools = new Map(); this.tiles = new Map(); this.fx0 = this.fz0 = 1e9; this.fr = 0; }
  ao() {} aoBox() {}

  ambiance() {
    const { th, scene } = this;
    scene.background = new THREE.Color(th.bg); if (!this.cles) { this.envRT = makeEnv(this.r, th.env); scene.environment = this.envRT.texture; } this.ouvrirCiel(); scene.environmentIntensity = th.night > 0.5 ? 0.75 : 0.62; scene.fog = new THREE.Fog(th.bg, 95, 190);
    const [sc, si, sd] = th.sun; this.sunDir = new THREE.Vector3(...sd).normalize(); const sun = (this.sun = new THREE.DirectionalLight(sc, si)); sun.castShadow = true; sun.shadow.mapSize.set(this.q.shadow, this.q.shadow); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; sun.shadow.radius = 2.2; scene.add(sun, sun.target); this.sunI = si;
    scene.add((this.hemi = new THREE.HemisphereLight(...th.hemi)));
    this.blasts = [0, 1].map(() => { const l = new THREE.PointLight('#ff9a3c', 0, 34, 1.6); l.position.set(0, -50, 0); scene.add(l); return { l, t: 0, k: 1 }; });
  }
  async build(progress = () => {}) {
    const { th, scene, T } = this; progress(0.05, 'Reconnaissance du tracé'); await tick();
    this.ambiance();
    this.heights(); this.lightCanvas(); progress(0.2, 'Coulée du bitume'); await tick();
    this.materials(); this.moreMaterials(); for (const t of T.ouv?.tunnels || []) for (let q = -2; q <= t.m + 2; q += 2) for (const s of [0, 1]) { const [x, y] = this.side((t.a + q + T.n) % T.n, s, 2.4); this.occ.push([x, y, 3.2]); } this.trackside(); progress(0.4, 'Pose des barrières'); await tick();
    this.ribbon(); progress(0.6, 'Plantations'); await tick(); this.decalMat = (o) => this.keep(lit(new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o }), { grunge: 0.2, ao: 0 }));
    this.buildStart(); this.spots(); if (T.ouv) this.ouv = new Ouvrages(this).batir(); if (th.water) this.sea2(); this.makePools(); progress(0.8, 'Branchement des lumières'); await tick();
    this.finishLights(); progress(0.95, 'Chauffe des moteurs'); await tick();
  }

  // --- relief et eau -----------------------------------------------------------
  heights() {
    const { T, th } = this, sd = T.seed, [ha, hl] = th.hills || [0, 60], W = th.water, k = 1 / hl; this.seaW = (x, y) => { if (!W) return -1; return (vnoise(x * 0.0085 + 40, y * 0.0085 + 40, sd + 5) + vnoise(x * 0.021 + 9, y * 0.021 + 9, sd + 6) * 0.35) / 1.35 - (1 - W[1] * 0.75); };
    this.shore = W ? (W[2] === 2 ? 3.4 : 5) : 0;
    this.sea = (x, y, w = T.wallAt(x, y)) => (W ? Math.min(this.seaW(x, y) * 60, w - this.shore) : -99);
    this.H = (x, y, w = T.wallAt(x, y)) => { if (w < 2.5) return -0.07; if (W) { const s = this.sea(x, y, w); if (s > 0) return -Math.min(2.6, s * (W[2] === 2 ? 5 : 1.1)); if (W[2] !== 2 && s > -5 && w > 5) return 0; }
      if (!ha) return -0.07; const n = fbm(x * k + 50, y * k + 50, 3, sd), up = Math.max(0, n - 0.34) * 2.1 * ha, dune = th.wall === 'dune' ? (0.5 + 0.5 * Math.sin(x * 0.09 + 6 * n)) * ha * 0.22 : 0; return -0.07 + smooth(3, th.wall === 'dune' ? 20 : 34, w) * (up + dune); };
  }
  lightCanvas() {
    const T = this.T, W = T.x1 - T.x0, H = T.y1 - T.y0, k = Math.min(1.25, 1536 / Math.max(W, H)); this.lightC = TX.cv(this.th.night > 0.05 ? Math.round(W * k) : 4, this.th.night > 0.05 ? Math.round(H * k) : 4); const l = (this.lg = this.lightC.getContext('2d')); l.fillStyle = '#000'; l.fillRect(0, 0, 4e3, 4e3); l.scale(k, k); l.translate(-T.x0, -T.y0); l.globalCompositeOperation = 'lighter';
  }

  moreMaterials() {
    const { th, M, T } = this, std = (o, l) => this.keep(lit(new THREE.MeshStandardMaterial(o), l)), tx = (k) => TX.ground(k === 'ice' ? 'snow' : k === 'mud' ? 'dirt' : k === 'asphalt' ? 'tarmac' : k), [A, B, C] = th.ground.map(tx), S = this.wet;
    const nm = (m) => { const o = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { o(s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', NORMAL); }; return m; }, U = { uA: { value: A }, uB: { value: B }, uC: { value: C }, uRk: { value: new THREE.Color(th.rock) }, uWet: S, ...this.vieU };
    const WET0 = 'gE = uWet; gWet = uWet*smoothstep(.5,.66, n1.g*.5+n2.r*.45+uWet*.12);', WET1 = 'k.rgb *= mix(1., .5, gWet)*mix(1., .7, gE); gH = k.a; diffuseColor.rgb = k.rgb;', WETC = WET0 + WET1, WETR = 'roughnessFactor = mix(mix(gRo, .42, gE*.8), .045, gWet); roughnessFactor = clamp(roughnessFactor - (gH-.5)*.12, .04, 1.);';
    M.terrain = nm(std({ roughness: 0.95 }, { grunge: 0, ao: 0, key: 'ter2', uniforms: U, pars: BASE + 'float gRo = .96;', color: `{ vec3 n1,n2,n3; vec4 k = sol(vWP.xz, 1.-clamp(vWN.y,0.,1.), n1, n2, n3); k.rgb *= mix(1., .55, smoothstep(-.3,-1.8,vWP.y)); ${WETC} }`, rough: WETR }));
    const r1 = th.road || ['asphalt', null], r2 = th.road2 || (T.def.mix ? T.rs.some((v) => v === 0) && th.road ? ['asphalt', null] : ['dirt', '#e8b98a'] : r1), tint = ([k, c]) => (k === 'asphalt' ? new THREE.Color(th.asph).multiplyScalar(4.4) : k === 'mud' ? new THREE.Color(c).multiplyScalar(3) : new THREE.Color(c).multiplyScalar(k === 'dirt' ? 2.1 : 1.05));
    const soft = r1[0] === 'asphalt' ? 0 : 1, rally = T.rally ? 1 : 0, run = T.def.run === 'raies' ? 3 : T.def.run === 'bitume' ? 2 : T.def.run === 'gravier' ? 1 : 0, city = T.def.style === 'ville' ? 1 : 0;
    this.roadU = { ...U, uR: { value: tx(r1[0]) }, uRt: { value: tint(r1) }, uR2: { value: tx(r2[0]) }, uR2t: { value: tint(r2) }, uRo: { value: new THREE.Vector4(ROAD[r1[0]], ROAD[r2[0]], soft, r2[0] === 'asphalt' ? 0 : 1) }, uAs: { value: TX.ground('tarmac') }, uGv: { value: TX.ground('gravel') }, uAc: { value: new THREE.Color(th.asph).multiplyScalar(4.4) }, uK1: { value: new THREE.Color(th.kerb[0]) }, uK2: { value: new THREE.Color(th.kerb[1]) }, uGuide: { value: 0 } };
    this.ribU = this.roadU; M.road = nm(std({ roughness: 0.9 }, { grunge: 0, ao: 0, key: `rib${rally}${run}${city}${th.mow ? 1 : 0}`, uniforms: this.roadU,
      vpars: 'attribute vec4 aA, aB; attribute vec3 aP; varying vec4 vA, vB; varying vec3 vP;', vert: 'vA = aA; vB = aB; vP = aP;',
      pars: BASE + `varying vec4 vA, vB; varying vec3 vP; uniform sampler2D uR,uR2,uAs,uGv; uniform vec3 uRt,uR2t,uAc,uK1,uK2; uniform vec4 uRo; uniform float uGuide; float gRo = .96; float gGd = 0.;`,
      color: `{ vec2 p = vWP.xz; vec3 n1,n2,n3; vec4 k = sol(p, 0., n1, n2, n3); float s = vA.x, o = vA.y, hw = vA.z, e = abs(o)-hw, wl = vB.w-abs(o), d = o-vA.w; vec4 c = texture2D(uC, p/6.1), as = texture2D(uAs, p/9.2), as2 = texture2D(uAs, p.yx/27.); vec3 asp = mix(as.rgb, as2.rgb, .3)*uAc*(.76+.42*n1.r)*(.9+.22*n2.b);
        ${th.mow ? 'k.rgb *= 1. + .13*(smoothstep(-.25,.25,sin(s*.262))-.5)*smoothstep(.8,2.,e);' : ''}
        ${city ? `{ vec2 q = fract(vec2(s*.5, o*.5)); float j = max(step(.96,q.x), step(.96,q.y)); k.rgb = mix(k.rgb, asp*.86+.015, .55); k.rgb *= 1.-.28*j; }` : 'k = mix(k, vec4(c.rgb*(.72+.45*n1.b), c.a), smoothstep(1.7,-.2, e + (n2.g-.5)*2.2 + (n3.b-.5))*.75);'}
        float rn = smoothstep(.36,.6, vB.x + (n2.r-.5)*.3)*smoothstep(1., 1.5, e + (n3.g-.5)*.3)*smoothstep(.2,.9, wl);
        ${run === 1 ? 'vec4 gv = texture2D(uGv, p/3.4); float rk = .5+.5*sin(o*7.+n2.g*3.); k = mix(k, vec4(gv.rgb*vec3(2.5,2.25,1.85)*(.8+.4*n1.b)*(.9+.16*rk), gv.a), rn);' : run === 2 ? 'k = mix(k, vec4(asp*1.22+.012, as.a), rn);' : run === 3 ? `{ float q = fract((s*.8 + o*1.4)*.11); vec3 cz = q < .5 ? vec3(.02,.09,.42) : vec3(.5,.025,.03); cz = mix(asp*1.2, cz*(.75+.5*as.r*3.), step(.12, abs(fract(q*2.)-.5)*2.)*.85); k = mix(k, vec4(cz, as.a), rn); }` : ''}
        k = mix(k, vec4(asp*1.12, as.a), vP.x*smoothstep(-.1,.15,e)); // stands
        if (vP.x > .5) { float pl = vP.z; float w = step(abs(e-.55),.09); w = max(w, step(abs(e-pl+1.7),.06)*step(.5,vP.y)); w = max(w, vP.y*step(pl-1.6,e)*step(e,pl+1.7)*step(abs(fract(s/8.)-.5),.012)); k.rgb = mix(k.rgb, vec3(.72,.71,.66), w*.85); k.rgb = mix(k.rgb, k.rgb*.62, vP.y*smoothstep(1.4,.2,abs(e-pl-.2))*.7*(.5+n2.g*.6)); }
        float mx = clamp(vB.z + (n2.g-.5)*.9*step(.02,vB.z)*step(vB.z,.98),0.,1.), so = mix(uRo.z, uRo.w, mx); vec4 t1 = texture2D(uR, p/9.2), t2 = texture2D(uR2, p/9.2); t1.rgb = mix(t1.rgb, texture2D(uR, p.yx/27.).rgb, .3)*uRt; t2.rgb = mix(t2.rgb, texture2D(uR2, p.yx/27.).rgb, .3)*uR2t; vec4 rd = mix(t1, t2, mx); rd.rgb *= (.78+.4*n1.r)*(.9+.2*n2.b);
        float rut = exp(-pow((abs(d)-.88)/.42,2.)) + .7*exp(-pow((abs(d+1.9)-.88)/.5,2.)) + .5*exp(-pow((abs(d-2.3)-.88)/.6,2.)); rd.rgb *= 1. - so*rut*.26*(.6+.8*n3.g); rd.a -= so*rut*.25;
        rd.rgb *= 1. - (1.-so)*.34*exp(-pow(d/1.9,2.))*(.75+.5*n2.r); rd.rgb *= 1. - (1.-so)*.16*step(.35,n1.b)*smoothstep(.12,0.,abs(fract((s+n2.r*2.)/61.)-.5)-.0);
        float ro = mix(uRo.x, uRo.y, mx); ${rally ? 'float ce = 1.-smoothstep(.0,.9,-e); rd.rgb = mix(rd.rgb, mix(rd.rgb, c.rgb*1.2, .6), so*ce*.8);' : ''}
        float ed = e + (n3.b-.5)*mix(.1,1.3,so) + (n2.g-.5)*mix(0.,1.2,so), rm = smoothstep(mix(.06,.4,so), mix(-.06,-.4,so), ed); k = mix(k, rd, rm); gRo = mix(.96, ro, rm);
        ${rally ? '' : `float lw = (1.-smoothstep(.1,.16,abs(e+.34)))*(.72+.5*n3.r); k.rgb = mix(k.rgb, vec3(.74,.73,.68), clamp(lw,0.,1.)*(1.-so));
        float kb = smoothstep(.3,.5,vB.y)*step(-.12,e)*step(e,1.02); vec3 kc = fract(s/2.6) < .5 ? uK1 : uK2; kc *= .8+.35*n3.g; kc *= 1.-.35*smoothstep(.9,1.02,e); k = mix(k, vec4(kc*.92, .5), kb); gRo = mix(gRo, .6, kb);`}
        k.rgb *= 1. - .42*smoothstep(1.5,0.,wl)*step(-.6,wl); gGd = uGuide*rm*smoothstep(.42,.3,abs(d))*step(.35, fract(s/3.6));
        ${WET0} if (uVk > .5) { vec4 V = texture2D(uVi, vec2(s*uVg.x, (o+uVg.y)*uVg.z)); float w0 = gWet, inn = smoothstep(1.4, .5, e); vivre(mix(vec4(0.,uWet,V.b,0.), vec4(V.r, max(V.g, uVb), V.ba), inn), k, 1.-so, n2, n3); gWet = mix(w0, gWet, inn); gRo = mix(gRo, .97, smoothstep(.2,.6,V.b)*inn); } ${WET1} }`,
      emissive: 'if (gGd > 0.) totalEmissiveRadiance += gGd*mix(vec3(.05,.55,.12), vec3(.75,.05,.02), clamp(vGd,0.,1.));', rough: WETR }));
    { const m = M.road, o = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { o(s, r); s.vertexShader = s.vertexShader.replace('attribute vec4 aA, aB;', 'attribute vec4 aA, aB; attribute float aG; varying float vGd;').replace('vA = aA;', 'vA = aA; vGd = aG;'); s.fragmentShader = s.fragmentShader.replace('varying vec4 vA, vB;', 'varying vec4 vA, vB; varying float vGd;'); }; }
    M.bar = std({ vertexColors: true, roughness: 0.74, metalness: 0.08 }, { grunge: 0.3, ao: 0.75, key: 'bar2', uniforms: { uK1: this.roadU.uK1, uK2: this.roadU.uK2 }, vpars: 'attribute vec2 aS; varying vec2 vS;', vert: 'vS = aS;', pars: 'varying vec2 vS; uniform vec3 uK1,uK2;', color: `if (vS.y > .5 && vS.y < 1.5) { float j = fract(vS.x/3.); diffuseColor.rgb *= 1.-.55*step(.965,j); if (fract(vS.x/21.) < .143) diffuseColor.rgb = mix(diffuseColor.rgb, uK1, .8); } else if (vS.y > 1.5) { diffuseColor.rgb *= mix(vec3(1.), fract(vS.x/4.) < .5 ? uK1*1.4 : vec3(.85), .92); diffuseColor.rgb *= 1.-.5*step(.93,fract(vS.x/2.)); }` });
    M.fence = this.keep(new THREE.MeshStandardMaterial({ color: '#aeb6bd', transparent: true, opacity: 0.17, side: THREE.DoubleSide, depthWrite: false, roughness: 0.6 }));
    M.crowd2 = std({ vertexColors: true, roughness: 0.9 }, { grunge: 0, key: 'crowd2', vert: 'float ph = floor(position.x/.62)*1.73 + floor(position.z/.8)*2.9 + instanceMatrix[3].x; transformed.y += max(0., sin(uTime*(4.+fract(ph*.37)*4.)+ph))*.2;' });
    for (let i = 0; i < 8; i++) M['spon' + i] = std({ map: this.keep(TX.sponsorTex(i)), roughness: 0.6 }, { grunge: 0.08, ao: 0 });
    { const c = TX.cv(64), g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(10,9,8,.62)'); q.addColorStop(0.5, 'rgba(10,9,8,.36)'); q.addColorStop(1, 'rgba(10,9,8,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); M.blob = this.keep(new THREE.MeshBasicMaterial({ map: this.keep(TX.tex(c, { repeat: false })), transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); }
    if (th.city) { M.bld = std({ vertexColors: true, roughness: 0.8 }, { grunge: 0.22, ao: 0.6, key: 'bld2', uniforms: { uRf: { value: new THREE.Color(th.city.roof) }, uNi: (this.uNi = { value: th.night > 0.05 ? 1 : 0 }) }, vpars: 'varying vec3 vL, vNl; varying float vSd;', vert: 'vL = position*vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vNl = normal; vSd = fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.291);',
      pars: 'varying vec3 vL, vNl; varying float vSd; uniform vec3 uRf; uniform float uNi; float gW, gR; vec2 gC; float h21(vec2 p) { return fract(sin(dot(p, vec2(12.71, 78.23)))*4375.85); }',
      color: `float top = step(.5, vNl.y); vec2 p = vec2((abs(vNl.x) > .5 ? vL.z : vL.x) + vSd*7., vL.y); vec2 sz = vec2(1.45+.5*fract(vSd*7.3), 1.75); gC = floor(p/sz); vec2 f = fract(p/sz), w = fwidth(p/sz)*.75 + .012; float sh = step(gC.y, .5), wx = .2 - .1*sh; gW = smoothstep(wx-w.x, wx+w.x, f.x)*smoothstep(1.-wx+w.x, 1.-wx-w.x, f.x)*smoothstep(.24-w.y, .24+w.y, f.y)*smoothstep(.84+w.y, .84-w.y, f.y); gW = mix(gW, .34, smoothstep(.35, .9, max(w.x, w.y)))*(1.-top); gR = h21(gC+floor(vSd*91.));
        if (top > .5) diffuseColor.rgb = uRf*(${th.city.tile ? '.8+.3*sin(vL.z*9.)' : '1.'})*(.85+.3*texture2D(uNz, vL.xz*.13).g);
        else { diffuseColor.rgb *= .92+.22*texture2D(uNz, p*.09).g; diffuseColor.rgb *= 1.-.22*smoothstep(.93, .97, f.y)*(1.-sh)-.3*sh*step(.9, f.y); vec3 gl = mix(vec3(.10,.14,.18), vec3(.34,.42,.48), smoothstep(.2, .9, f.y)*.7+.3*gR); if (gR > .72) gl = mix(gl, vec3(.62,.58,.5), .6); diffuseColor.rgb = mix(diffuseColor.rgb, gl, gW); gRough = -.45*gW; }`,
      emissive: `float on = step(${th.city.neon ? '.42' : '.55'}, gR); totalEmissiveRadiance += uNi*gW*(on*mix(vec3(.95,.62,.28), ${th.city.neon ? 'vec3(.75,.3,.95)' : 'vec3(.6,.72,.9)'}, step(.86, gR))*(.35+.6*fract(gR*13.)) + step(gC.y, .5)*vec3(.7,.6,.45)*.6);` }); }
  }

  // --- ruban de piste et barrières, par tronçons --------------------------------
  ribbon() {
    const { T, th, scene, M } = this, n = T.n, w = (i) => ((i % n) + n) % n, el = Float32Array.from(T.el); this.bumps = T.ramps.filter((r) => r.bump); for (const r of this.bumps) for (let q = -3; q <= 3; q++) { const i = w(T.nearestIdx(r.x, r.y) + q), d = (T.px[i] - r.x) * Math.cos(r.a) + (T.py[i] - r.y) * Math.sin(r.a); if (Math.abs(d) < r.l / 2) el[i] += r.h * Math.sin(Math.PI * (d / r.l + 0.5)); }
    const mix = new Float32Array(n), r0 = T.rs[0]; for (let i = 0; i < n; i++) { let v = 0; for (let q = -2; q <= 2; q++) v += T.rs[w(i + q)] !== r0 ? 1 : 0; mix[i] = v / 5; }
    // code couleur du guide de trajectoire : rouge là où il faut ralentir
    const gd = (this.guide = new Float32Array(n)); const pitOf = (i) => { const P = T.pit; if (!P) return [0, 0]; const q = (i > n / 2 ? i - n : i) * T.ds; if (q < -P.a || q > P.b) return [0, 0]; return [1, q > -78 && q < 32 ? 1 : 0]; };
    this.chunks = []; const G = this.geoG = [];
    for (let c0 = 0; c0 < n; c0 += CH) {
      const m = Math.min(CH, n - c0), cols = 7, P = [], N = [], A = [], B = [], Q = [], Gd = [], I = [];
      for (let c = 0; c <= m; c++) { const i = w(c0 + c), s = (c0 + c) * T.ds, W0 = T.wall[0][i], W1 = T.wall[1][i], h = T.hw[i], [pt, bx] = pitOf(i), ps = T.pit ? T.pit.side : -1, a = w(i - 1), b = w(i + 1), sl = (el[b] - el[a]) / (2 * T.ds), nl = Math.hypot(1, sl);
        const os = [-W0 - (el[i] > 0.2 ? 0.9 : 1.4), -h - 1.1, -h, 0, h, h + 1.1, W1 + (el[i] > 0.2 ? 0.9 : 1.4)]; for (let j = 0; j < cols; j++) { const o = os[j], sd = j < 3 ? 0 : 1; P.push(T.px[i] - T.ty[i] * o, el[i], T.py[i] + T.tx[i] * o); N.push((-T.tx[i] * sl) / nl, 1 / nl, (-T.ty[i] * sl) / nl); A.push(s, o, h, T.line[i]); B.push(j === 3 ? 0 : T.run[sd][i], j === 3 ? 0 : T.kerb[sd][i], mix[i], sd ? W1 : W0); const on = pt && sd === ps && j !== 3 ? 1 : 0; Q.push(on, on * bx, T.pit ? T.pit.lane : 0); Gd.push(gd[i]); }
        if (c < m) for (let j = 0; j < cols - 1; j++) { const a0 = c * cols + j, b0 = a0 + 1, c1 = a0 + cols, d = c1 + 1; I.push(a0, b0, c1, b0, d, c1); } }
      const g = this.keep(new THREE.BufferGeometry()), f = (k, v, z) => g.setAttribute(k, new THREE.Float32BufferAttribute(v, z)); f('position', P, 3); f('normal', N, 3); f('aA', A, 4); f('aB', B, 4); f('aP', Q, 3); f('aG', Gd, 1); g.setIndex(I); G.push([g, c0, m, cols]); const q = new THREE.Mesh(g, M.road); q.receiveShadow = true; q.castShadow = el.slice(c0, c0 + m).some((v) => v > 1.5); scene.add(q); this.barrier(c0, m, el);
    }
  }
  // la trajectoire dessinée contourne ce qui est tombé
  suivre(line) { const n = this.T.n; for (const [geo, c0, m, cols] of this.geoG) { const a = geo.attributes.aA; for (let c = 0; c <= m; c++) for (let j = 0; j < cols; j++) a.setW(c * cols + j, line[(c0 + c) % n]); a.needsUpdate = true; } }
  setGuide(prof, vmax) { const T = this.T, n = T.n, g = this.guide; for (let i = 0; i < n; i++) { const d = prof[i] - prof[(i + 7) % n]; g[i] = clamp01(d / 3.2 + (prof[i] < vmax * 0.55 ? 0.15 : 0)); } for (const [geo, c0, m, cols] of this.geoG) { const a = geo.attributes.aG; for (let c = 0; c <= m; c++) for (let j = 0; j < cols; j++) a.setX(c * cols + j, g[(c0 + c) % n]); a.needsUpdate = true; } this.roadU.uGuide.value = 1; }

  // genre de barrière : [profil décalage/hauteur, couleurs, motif 0 uni 1 béton 2 blocs]
  kind(i, s) { const { T, th } = this, st = T.def.style, c = T.cn[s][i]; if (T.rally || st === 'desert') return th.wall; if (T.pit && T.pit.side === s) { const q = (i > T.n / 2 ? i - T.n : i) * T.ds; if (q > -84 && q < 38) return 'none'; } if (c > (st === 'ville' ? 0.62 : 0.5)) return 'block'; if (st === 'ville' || st === 'oval') return 'jersey'; if (st === 'mixte') return vnoise(i * 0.012, s * 7 + 3, T.seed) > 0.5 ? 'jersey' : 'rail'; return 'rail'; }
  barrier(c0, m, el) {
    const { T, th, M, scene } = this, bk = th.bank || ['#5a4630', '#5f7434'], sn = '#f0f6fc', PR = {
      jersey: [[[0.02, 0], [0.22, 0.4], [0.3, 1], [0.55, 1.02], [0.62, 0.95], [0.86, 0]], ['#9f9b92', '#a8a49b', '#b7b3aa', '#a39f96', '#8d897f'], 1], block: [[[0, 0], [0, 0.98], [0.95, 0.98], [0.95, 0]], ['#d8d6d0', '#ece9e2', '#b9b7b0'], 2],
      rail: [[[0.1, 0.24], [0.02, 0.34], [0.1, 0.46], [0.02, 0.58], [0.1, 0.72], [0.02, 0.84], [0.1, 0.96], [0.18, 0.96], [0.18, 0.24]], ['#8f959b', '#c9cdd1', '#8f959b', '#c9cdd1', '#8f959b', '#c9cdd1', '#dfe2e4', '#7b8086'], 0], stone: [[[0, 0], [0.04, 0.92], [0.12, 1], [0.8, 1], [0.86, 0.9], [0.9, 0]], ['#7e7668', '#978d7c', '#a59b88', '#8d8372', '#6f675a'], 1],
      bank: [[[-1.1, -0.04], [-0.3, 0.42], [0.35, 1.02], [1.1, 1.3], [2.2, 1.05], [3.6, -0.1]], [bk[0], bk[0], bk[1], bk[1], bk[1]], 0], snowbank: [[[-0.9, -0.04], [-0.2, 0.4], [0.4, 0.95], [1.2, 1.2], [2.2, 0.9], [3.4, -0.1]], ['#cfdceb', '#dfe9f4', sn, sn, sn], 0], dune: [[[-3.2, -0.05], [-1.2, 0.5], [0.6, 1.5], [2, 2.1], [4.5, 1.6], [8, -0.1]], ['#cba06c', '#d8b07c', '#e2bd88', '#d9b27e', '#c79e6c'], 0], none: [[], [], 0],
    }, n = T.n, w = (i) => ((i % n) + n) % n, P = [], N = [], C = [], S = [], I = [], F = [], FI = [], col = new THREE.Color(), c2 = new THREE.Color(), rough = th.wall === 'bank' || th.wall === 'dune' || th.wall === 'snowbank';
    for (const s of [0, 1]) { const g = s ? 1 : -1;
      for (let c = 0; c < m; c++) { const i = w(c0 + c), j = w(i + 1), kd = this.kind(i, s), [pr, cl, mo] = PR[kd]; const at = (q, o, y) => { const r = rough ? (vnoise(q * 0.21, o * 0.4 + s * 9, 5) - 0.5) : 0, kk = T.k[q] * g, oo = Math.min(T.wall[s][q] + o + r * 0.5, kk > 0.012 ? Math.max(T.wall[s][q], 0.94 / kk) : 1e9) * g; return [T.px[q] - T.ty[q] * oo, y * (1 + r * 0.9) + el[q], T.py[q] + T.tx[q] * oo]; };
        for (let k = 0; k < pr.length - 1; k++) { const a = pr[k], b = pr[k + 1], o = P.length / 3; P.push(...at(i, ...a), ...at(i, ...b), ...at(j, ...a), ...at(j, ...b)); const l = Math.hypot(b[0] - a[0], b[1] - a[1]); let no = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; const nm = (d) => { const c1 = pr[Math.max(0, Math.min(pr.length - 2, k + d))], c2 = pr[Math.max(0, Math.min(pr.length - 2, k + d)) + 1], l2 = Math.hypot(c2[0] - c1[0], c2[1] - c1[1]); return [-(c2[1] - c1[1]) / l2, (c2[0] - c1[0]) / l2]; }, na = nm(-1), nb = nm(1);
          [i, i, j, j].forEach((q, z) => { let nx = no, nz = ny; if (rough) { const o2 = z % 2 ? nb : na; nx += o2[0]; nz += o2[1]; const l3 = Math.hypot(nx, nz); nx /= l3; nz /= l3; } N.push(-T.ty[q] * g * nx, nz, T.tx[q] * g * nx); });
          for (let q = 0; q < 4; q++) { col.set(cl[k]); if (rough) { col.lerp(c2.set(cl[Math.max(0, Math.min(cl.length - 1, k + (q % 2 ? 1 : -1)))]), 0.5); col.multiplyScalar(0.82 + 0.36 * vnoise((q > 1 ? j : i) * 0.33, k * 1.7 + s * 5, 8)); } C.push(col.r, col.g, col.b); S.push((c0 + c + (q > 1 ? 1 : 0)) * T.ds, mo); } if (s) I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); else I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
        // piles et flancs du pont
        if (el[i] > 0.3 && T.cross) { const lo = T.cross[0]; let ok = true; for (let q = -14; q <= 14; q++) if (Math.hypot(T.px[i] - T.ty[i] * T.wall[s][i] * g - T.px[w(lo + q)], T.py[i] + T.tx[i] * T.wall[s][i] * g - T.py[w(lo + q)]) < T.hw[lo] + 3) ok = false; const o = P.length / 3, y0 = (q) => (ok ? 0 : el[q] - 0.9), wo = 0.88; for (const q of [i, j]) { const oo = (T.wall[s][q] + wo) * g, x = T.px[q] - T.ty[q] * oo, z = T.py[q] + T.tx[q] * oo; P.push(x, el[q], z, x, Math.min(el[q], y0(q)), z); N.push(-T.ty[q] * g, 0, T.tx[q] * g, -T.ty[q] * g, 0, T.tx[q] * g); C.push(0.42, 0.4, 0.37, 0.3, 0.28, 0.26); S.push((q === i ? c0 + c : c0 + c + 1) * T.ds, 1, (q === i ? c0 + c : c0 + c + 1) * T.ds, 1); } if (s) I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); else I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
        if (!T.abri?.[i] && ((kd === 'jersey' && T.def.style !== 'mixte') || kd === 'block')) { const o = F.length / 3; for (const q of [i, j]) { const oo = (T.wall[s][q] + (kd === 'block' ? 1.3 : 0.62)) * g, x = T.px[q] - T.ty[q] * oo, z = T.py[q] + T.tx[q] * oo; F.push(x, el[q] + 0.95, z, x, el[q] + 3.3, z); } FI.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); if ((c0 + c) % 3 === 0) { const oo = (T.wall[s][i] + (kd === 'block' ? 1.3 : 0.62)) * g; this.fix('post', T.px[i] - T.ty[i] * oo, T.py[i] + T.tx[i] * oo, Math.atan2(-T.ty[i], -T.tx[i]) + (s ? Math.PI : 0), 1, { ao: 0, h: el[i] }); } }
      } }
    if (P.length) { const g = this.keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 2)); g.setIndex(I); const q = new THREE.Mesh(g, M.bar); q.castShadow = q.receiveShadow = true; scene.add(q); }
    if (F.length) { const g = this.keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(F, 3)); g.setIndex(FI); g.computeVertexNormals(); const q = new THREE.Mesh(g, M.fence); q.renderOrder = 6; scene.add(q); }
  }

  // --- éléments posés le long de la piste ----------------------------------------
  key(x, y) { return Math.floor(x / CELL) * 65536 + Math.floor(y / CELL); }
  fix(type, x, y, a = 0, s = 1, { v = 0, h = null, r = 0, ao = 1, sx = s, sy = s, sz = s, color = null } = {}) { if (this.T.abri && this.T.abri[this.T.nearestIdx(x, y)] && this.T.wallAt(x, y) < 3) return; const k = this.key(x, y); if (!this.fixed.has(k)) this.fixed.set(k, []); const H = h ?? Math.max(-0.07, this.H(x, y)); this.fixed.get(k).push({ t: type + '|' + v, m: mat(x, H, y, 0, -a, 0, sx, sy, sz), c: color, ao: ao * Math.max(s, 0.5) * 1.5, x, y, h: H }); if (r) this.occ.push([x, y, r]); }
  // place libre d'au moins `r` autour du point, au-delà des murs
  room(x, y, r, gap = 0.8) { if (this.T.wallAt(x, y) < r + gap || this.sea(x, y) > -r * 0.5) return false; for (const o of this.occ) if ((o[0] - x) ** 2 + (o[1] - y) ** 2 < (o[2] + r) ** 2) return false; return true; }
  side(i, s, o) { const T = this.T, g = s ? 1 : -1, q = (T.wall[s][i] + o) * g; return [T.px[i] - T.ty[i] * q, T.py[i] + T.tx[i] * q, Math.atan2(-T.tx[i] * g, T.ty[i] * g)]; } // position et cap vers la piste
  // pose un objet long, face à la piste (sa face avant est +z dans son repère)
  face(type, i, s, o, r, opt = {}) { const [x, y, a] = this.side(i, s, o + r), T = this.T; if (!opt.force && !this.room(x, y, r)) return false; if (opt.hw) for (const q of [-1, 1]) { const X = x + T.tx[i] * q * opt.hw, Y = y + T.ty[i] * q * opt.hw; if (T.wallAt(X, Y) < 0.7) return false; } this.fix(type, x - Math.cos(a) * 0, y, a - Math.PI / 2, opt.s || 1, { r, ...opt }); if (opt.hw > 6) for (const q of [-1, 1]) this.occ.push([x + T.tx[i] * q * opt.hw * 0.7, y + T.ty[i] * q * opt.hw * 0.7, r * 0.8]); return [x, y, a]; }
  trackside() {
    const { T, th, R } = this, n = T.n, w = (i) => ((Math.round(i) % n) + n) % n, D = T.ds, P = T.pit, night = th.night > 0.5;
    if (P) { const s = P.side; let v = 0; for (let q = -78; q < 32; q += 8) { const i = w((q + 4) / D), [x, y, a] = this.side(i, s, 0.35); this.fix('garage', x, y, a - Math.PI / 2, 1, { v: Math.floor(v++ / 2) % 5, r: 4.6, h: 0 }); } for (let q = -72; q < 30; q += 13) this.face('motorhome', w(q / D), s, 12, 2.6, { v: R.int(0, 3) }); for (let q = -60; q < 60; q += 26) this.face('gstand', w(q / D), 1 - s, 0.6, 1.2, { hw: 11 }); }
    const cr = th.crowd, rally = T.rally; // tribunes et public aux virages serrés
    for (const c of T.notes) { const out = c.d > 0 ? 0 : 1, i = w((c.s + c.e) / 2 / D); if (!rally && c.sev <= 3 && R.chance(0.75 * cr)) { this.face(R.chance(0.5) ? 'gstand' : 'bleach', i, out, 1, 1.4, { hw: 10 }) || this.face('bleach', w(i + 9), out, 1, 1.2, { hw: 6 }); if (R.chance(0.5)) this.face('bleach', w(c.e / D + 8), out, 1, 1.2, { hw: 6 }); }
      if (cr && R.chance(rally ? cr : 0.3)) for (let q = 0; q < 3; q++) this.face('fans', w(c.s / D + q * 6), out, rally ? 3.2 : 1.4, 0.8, { hw: 4, ao: 0 });
      if (!rally && T.def.style !== 'oval') { const br = c.sev <= 2 ? 3 : c.sev === 3 ? 2 : 0; for (let q = 1; q <= br; q++) { const i2 = w(c.s / D - 4 - q * 11), [x, y, a] = this.side(i2, out, -1.1); this.fix('dist', x, y, a - Math.PI / 2 + (out ? 1 : -1) * 1.1, 0.9, { v: q - 1, h: 0 }); } this.face('marshal', w(c.s / D - 3), 1 - out, 1.1, 1.1); if (c.sev <= 2 && R.chance(0.5)) this.face('tractor', w(c.e / D + 12), out, 1.6, 1.9); }
      if (rally && T.def.cat === 'raid') { const [x, y] = this.side(w(c.s / D), out, -this.T.wall[out][w(c.s / D)] + T.hw[w(c.s / D)] + 1.4); this.fix('cairn', x, y, R() * 6, 1, { h: 0 }); } else if (rally && c.sev <= 2 && !th.snow) { const [x, y] = this.side(w((c.s + c.e) / 2 / D), 1 - out, 0.2); if (R.chance(0.5)) this.fix('hay', x, y, Math.atan2(T.ty[i], T.tx[i]), 0.8, { h: 0 }); } }
    if (T.def.cat === 'raid') for (let i = 30; i < n; i += 46) for (const s of [0, 1]) { const [x, y] = this.side(i, s, -T.wall[s][i] + T.hw[i] + 1.2); this.fix('cairn', x, y, R() * 6, 0.8, { h: 0 }); }
    if (!rally) { for (let i = 12; i < n; i += R.int(9, 20)) { const s = R.int(0, 1); if (T.cn[s][i] > 0.35 || R.chance(0.6)) this.face('board', i, s, T.def.style === 'ville' ? 0.95 : 0.4, 0.3, { v: R.int(0, 7), hw: 3.4, ao: 0 }); } for (let i = 40; i < n; i += R.int(60, 130)) this.face(R.pick(['motorhome', 'bus', 'parked', 'parked', 'flag', 'tent']), i, R.int(0, 1), 5, 2.4, { v: R.int(0, 2) }); }
    if (th.lamps > 0.3) { const st = night ? 13 : 22; for (let i = 6; i < n; i += st) { const s = ((i / st) | 0) % 2, [x, y, a] = this.side(i, s, 1.6); if (T.wallAt(x, y) < 0.6) continue; this.fix(rally ? 'lamp' : 'floodl', x, y, a - (rally ? 0 : Math.PI / 2), 1, { r: 0.5 }); const c = th.lampCol || '#ffe2b0', o = T.line[i] * 0.3; this.glow(T.px[i] - T.ty[i] * o, T.py[i] + T.tx[i] * o, 25, c, night ? 0.62 : 0.4); this.glow(x, y, 9, c, 0.6); } if (P && night) for (let q = -70; q < 40; q += 18) { const [x, y] = this.side(w(q / D), P.side, -2); this.glow(x, y, 16, '#ffffff', 0.7); } }
    if (th.city?.neon) for (let i = 0; i < n; i += 11) { const s = R.int(0, 1), [x, y] = this.side(i, s, 4); this.glow(x, y, 17, R.pick(['#ff2f8e', '#19d8ff', '#ffb02e', '#8b5cff', '#ff5a2f']), 0.75); }
    if (th.city) this.cityRow(); if (T.def.id === 'vignes') for (let i = 0; i < n; i += 6) for (const s of [0, 1]) if (vnoise(i * 0.02, s * 5, 4) > 0.45) for (let k = 0; k < 4; k++) { const [x, y, a] = this.side(i, s, 5 + k * 2.6); if (T.wallAt(x, y) > 3) this.fix('vine', x, y, a - Math.PI / 2, 1, { ao: 0.5, r: 0 }); }
  }
  // premier rang d'immeubles : longe la rue, sans jamais cacher la piste
  cityRow() { const { T, th, R } = this, C = th.city, n = T.n; for (const s of [0, 1]) for (let i = 4; i < n;) { const W = R.range(9, 17), i2 = i + Math.ceil(W / T.ds / 2); if (i2 >= n) break; const D = R.range(8, 13), o = R.range(3.2, 6); if (R.chance(Math.min(0.95, C.n * 0.5)) && Math.abs(T.k[i2]) < 0.03) this.house(i2, s, o, W, D); i += Math.ceil(W / T.ds) + R.int(0, 2); } }
  house(i, s, o, W, D) { const { T, th, R } = this, C = th.city, [x, y, a] = this.side(i, s, o + D / 2), r = Math.max(W, D) * 0.56; for (const u of [-0.5, 0.5]) for (const v of [-0.5, 0.5]) { const X = x + Math.cos(a) * v * D - Math.sin(a) * u * W, Y = y + Math.sin(a) * v * D + Math.cos(a) * u * W; if (T.wallAt(X, Y) < 2.6 || this.sea(X, Y) > -1) return; } for (const q of this.occ) if ((q[0] - x) ** 2 + (q[1] - y) ** 2 < (q[2] + r * 0.82) ** 2) return; const h = R.range(C.h[0], C.h[1]) * (R.chance(0.12) ? 1.4 : 1); this.fix('bldg', x, y, a - Math.PI / 2, 1, { sx: W, sy: h, sz: D, r: r * 0.82, h: 0, ao: 0, color: R.pick(C.wall) }); this.fix('roofkit', x, y, a, Math.min(W, D) / 9, { h, ao: 0, v: R.int(0, 2) }); }

  spots() { // places de grille supplémentaires et flaques
    const { T, scene } = this; if (T.iceSpots) { const m = this.decalMat({ map: this.keep(TX.oilTex()), color: '#241a10', roughness: 0.05, metalness: 0.2, opacity: 0.85, envMapIntensity: 1.6 }); for (const q of T.iceSpots) { const g = this.keep(new THREE.PlaneGeometry(q.r * 2.5, q.r * 2.5)); g.rotateX(-Math.PI / 2); const o = new THREE.Mesh(g, m); o.renderOrder = 3; o.receiveShadow = true; o.position.set(q.x, 0.03, q.y); o.rotation.y = q.a * 3; scene.add(o); } }
  }
  sea2() { const g = this.keep(new THREE.PlaneGeometry(420, 420)); g.rotateX(-Math.PI / 2); const m = this.keep(lit(new THREE.MeshStandardMaterial({ color: this.th.water[0], roughness: 0.09, metalness: 0.1, transparent: true, opacity: 0.94 }), { grunge: 0, ao: 0, key: 'sea2', color: '{ vec2 p = vWP.xz; float w = texture2D(uNz, p*.06 + uTime*vec2(.01,.006)).g; diffuseColor.rgb *= .7+.7*w; }' })); const o = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { o(s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '{ vec2 p = vWP.xz; float e=.35; vec3 q = vec3(0.); for(int i=0;i<2;i++){ float sc = i==0 ? .075 : .23; vec2 o2 = uTime*(i==0 ? vec2(.021,.013) : vec2(-.017,.024)); float h0 = texture2D(uNz, p*sc+o2).g, hx = texture2D(uNz, (p+vec2(e,0.))*sc+o2).g, hy = texture2D(uNz, (p+vec2(0.,e))*sc+o2).g; q += vec3(h0-hx, 0., h0-hy)*(i==0?1.3:.8); } normal = normalize((viewMatrix*vec4(normalize(vec3(0.,1.,0.)+q*1.5),0.)).xyz); }'); }; this.seaM = new THREE.Mesh(g, m); this.seaM.position.y = -0.85; this.seaM.receiveShadow = true; this.seaM.renderOrder = 1; this.scene.add(this.seaM); }

  // --- végétation : engendrée case par case, toujours identique --------------------
  cell(cx, cy) {
    const k = cx * 65536 + cy; let c = this.cells.get(k); if (c) return c; const { T, th } = this, R = rng((cx * 73856093) ^ (cy * 19349663) ^ (T.seed * 83492791)), own = [], near = this.occ.filter((o) => Math.abs(o[0] - (cx + 0.5) * CELL) < CELL + o[2] && Math.abs(o[1] - (cy + 0.5) * CELL) < CELL + o[2]); c = (this.fixed.get(k) || []).slice();
    const mxc = Math.max(0, T.wallAt((cx + 0.5) * CELL, (cy + 0.5) * CELL) - CELL * 0.75); if (mxc < 59) for (const [type, vs, dens, d0, d1, s0, s1, r, cl] of th.flora) { const cnt = dens * (CELL * CELL / 1000) * 1.7; for (let i = 0, e = Math.floor(cnt + R()); i < e; i++) { const x = (cx + R()) * CELL, y = (cy + R()) * CELL, v = R.pick(vs), s = R.range(s0, s1), a = R() * 6.28; if (vnoise(x * 0.045 + 3, y * 0.045 + 3, T.seed + 3) + R() * 0.16 < cl) continue; const w = T.wallAt(x, y); if (w < d0 + r || w > d1) continue; const se = this.sea(x, y, w); if (se > -1.5) continue; let ok = true; for (const o of near) if ((o[0] - x) ** 2 + (o[1] - y) ** 2 < (o[2] + r * s) ** 2) { ok = false; break; } if (ok) for (const o of own) if ((o[0] - x) ** 2 + (o[1] - y) ** 2 < ((o[2] + r * s) * 0.72) ** 2) { ok = false; break; } if (!ok) continue; own.push([x, y, r * s]); const H = this.H(x, y, w); c.push({ t: type + '|' + v, m: mat(x, H, y, 0, -a, 0, s), c: null, ao: r * s * 1.7, x, y, h: H }); } }
    // bateaux sur l'eau, immeubles du fond en ville
    if (th.water && R.chance(0.5)) { const x = (cx + R()) * CELL, y = (cy + R()) * CELL; if (this.sea(x, y) > 6) c.push({ t: 'yacht|' + R.int(0, 1), m: mat(x, -0.8, y, 0, R() * 6.28, 0, R.range(0.8, 1.3)), c: null, ao: 0, x, y, h: 0 }); }
    if (th.city) for (let i = 0; i < 2; i++) { const x = (cx + 0.25 + 0.5 * i + R.range(-0.08, 0.08)) * CELL, y = (cy + 0.3 + 0.4 * R()) * CELL, w = T.wallAt(x, y); if (w < 13 || w > 58 || this.sea(x, y, w) > -9) continue; let ok = true; for (const o of near) if ((o[0] - x) ** 2 + (o[1] - y) ** 2 < (o[2] + 8) ** 2) ok = false; if (!ok) continue; const C = th.city, W = R.range(9, 14), D = R.range(9, 13), h = R.range(C.h[0], C.h[1]) * 1.15, a = R.int(0, 1) * 1.57; c.push({ t: 'bldg|0', m: mat(x, 0, y, 0, a, 0, W, h, D), c: R.pick(C.wall), ao: 0, x, y, h: 0 }, { t: 'roofkit|' + R.int(0, 2), m: mat(x, h, y, 0, a, 0, 1), c: null, ao: 0, x, y, h: 0 }); }
    this.cells.set(k, c); if (this.cells.size > 700) { const f = this.cells.keys().next().value; this.cells.delete(f); } return c;
  }
  makePools() { // tous les genres d'objets sont préparés au chargement : aucun à-coup en course
    const types = new Set(['shadow|0']); for (const L of this.fixed.values()) for (const o of L) types.add(o.t); for (const f of this.th.flora) if (f[2]) for (const v of f[1]) types.add(f[0] + '|' + v); if (this.th.city) { types.add('bldg|0'); for (const v of [0, 1, 2]) types.add('roofkit|' + v); } if (this.th.water) { types.add('yacht|0'); types.add('yacht|1'); }
    for (const t of types) this.pool(t, 48);
  }
  modele(type) { return PROPS2[type] || PROPS[type]; }
  pool(t, cap) {
    const old = this.pools.get(t); if (old && old.cap >= cap) return old; const [type, v] = t.split('|'), parts = old ? old.parts.map((p) => [p.geometry, p.material]) : this.modele(type)(+v).map(([g, k]) => [this.keep(g), this.M[k]]); if (old) for (const p of old.parts) { this.scene.remove(p); p.dispose(); }
    const p = { cap, n: 0, parts: parts.map(([g, m]) => { const q = new THREE.InstancedMesh(g, m, cap); q.count = 0; q.frustumCulled = false; q.castShadow = type !== 'shadow' && type !== 'board'; q.receiveShadow = type !== 'shadow'; if (type === 'shadow') q.renderOrder = 1; if (type === 'bldg' || type === 'hangar') q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3).fill(1), 3); this.scene.add(q); return q; }) }; this.pools.set(t, p); return p;
  }
  refresh(x, z, r) {
    const use = new Map(), sh = [], c0 = Math.floor((x - r) / CELL), c1 = Math.floor((x + r) / CELL), d0 = Math.floor((z - r) / CELL), d1 = Math.floor((z + r) / CELL), r2 = r * r; for (let i = c0; i <= c1; i++) for (let j = d0; j <= d1; j++) for (const o of this.cell(i, j)) { if ((o.x - x) ** 2 + (o.y - z) ** 2 > r2 || o.off) continue; const L = use.get(o.t); if (L) L.push(o); else use.set(o.t, [o]); if (o.ao && (o.sm || o.h < 0.6)) sh.push(o); }
    for (const [t, p] of this.pools) { const L = t === 'shadow|0' ? null : use.get(t), n = L ? L.length : t === 'shadow|0' ? sh.length : 0; if (!n) { if (p.n) { p.n = 0; for (const q of p.parts) { q.count = 0; q.visible = false; } } continue; } const P = n > p.cap ? this.pool(t, Math.ceil(n * 1.4)) : p; P.n = n; for (const q of P.parts) { const A = q.instanceMatrix.array; if (L) for (let i = 0; i < n; i++) { A.set(L[i].m.elements, i * 16); if (q.instanceColor && L[i].c) { _c.set(L[i].c); _c.toArray(q.instanceColor.array, i * 3); } } else for (let i = 0; i < n; i++) { const o = sh[i], k = i * 16; if (o.sm) { A.set(o.sm, k); continue; } A.fill(0, k, k + 16); A[k] = A[k + 10] = o.ao; A[k + 5] = 1; A[k + 12] = o.x; A[k + 13] = o.h + 0.05; A[k + 14] = o.y; A[k + 15] = 1; } q.count = n; q.visible = true; q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; } }
    // dalles de terrain
    const st = this.q.terrain > 1.6 ? 4 : 3, nt = TILE / st, want = new Set(), a0 = Math.floor((x - r) / TILE), a1 = Math.floor((x + r) / TILE), b0 = Math.floor((z - r) / TILE), b1 = Math.floor((z + r) / TILE); for (let i = a0; i <= a1; i++) for (let j = b0; j <= b1; j++) { const k = i * 65536 + j; want.add(k); let t = this.tiles.get(k); if (!t) { t = this.tile(i, j, st, nt); this.tiles.set(k, t); } t.visible = true; }
    for (const [k, t] of this.tiles) if (!want.has(k)) { t.visible = false; if (this.tiles.size > 160) { this.scene.remove(t); t.geometry.dispose(); this.tiles.delete(k); } }
  }
  tile(ti, tj, st, m) {
    const X0 = ti * TILE, Y0 = tj * TILE, s = m + 3, h = new Float32Array(s * s); for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) h[j * s + i] = this.H(X0 + (i - 1) * st, Y0 + (j - 1) * st);
    const n = m + 1, P = new Float32Array(n * n * 3), N = new Float32Array(n * n * 3); let k = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) { const c = (j + 1) * s + i + 1, gx = (h[c + 1] - h[c - 1]) / (2 * st), gz = (h[c + s] - h[c - s]) / (2 * st), l = Math.hypot(gx, 1, gz); P[k] = X0 + i * st; P[k + 1] = h[c]; P[k + 2] = Y0 + j * st; N[k] = -gx / l; N[k + 1] = 1 / l; N[k + 2] = -gz / l; }
    if (!this.tileI) { const I = []; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const a = j * n + i, b = a + 1, c = a + n, e = c + 1; I.push(a, c, b, b, c, e); } this.tileI = new THREE.Uint16BufferAttribute(I, 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(this.tileI); const q = new THREE.Mesh(g, this.M.terrain); q.receiveShadow = true; this.scene.add(q); return q;
  }
  update(dt, focus) {
    super.update(dt, focus); const r = this.viewR || 95; if (Math.hypot(focus.x - this.fx0, focus.z - this.fz0) > 9 || Math.abs(r - this.fr) > 8) { this.fx0 = focus.x; this.fz0 = focus.z; this.fr = r; this.refresh(focus.x, focus.z, r + 9); }
    if (this.seaM) { this.seaM.position.x = focus.x; this.seaM.position.z = focus.z; }
  }
  dispose() { for (const p of this.pools.values()) for (const q of p.parts) q.dispose(); for (const t of this.tiles.values()) t.geometry.dispose(); super.dispose(); }
}
const _c = new THREE.Color();
