// Ponts, carrefours et tunnels en volume : tabliers, parapets, culées, galeries, portails.
// Ce qui passe au-dessus du joueur s'efface autour de lui : la voiture reste toujours visible.
import * as THREE from '../../vendor/three.module.js';
import { clamp01, lerp, smooth, vnoise } from '../util.js';
import { PARAPET } from '../ouvrages.js';
import * as TX from './textures.js';
import { lit } from './lit.js';

const COUPE = 1.7; // hauteur à laquelle on coupe un tunnel pour voir dedans
// matière de chaque lieu : pierre, béton, ou roche ; et ce qui recouvre les tunnels
const GENRE = {
  riviera: { mur: ['#cdbfa6', '#b5a58a'], pat: 2, tunnel: 'galerie', toit: ['#c4b292', '#b09c7c'] },
  port: { mur: ['#a7a196', '#8f897f'], pat: 2, tunnel: 'galerie', toit: ['#8d8a84', '#77746f'] }, neon: { mur: ['#8f8ea6', '#75748c'], pat: 2, tunnel: 'galerie', toit: ['#5d5c74', '#4c4b60'], led: ['#ff3d9a', '#22d3ff'] },
  refinery: { mur: ['#8d8880', '#716c65'], pat: 2, tunnel: 'galerie', toit: ['#6d6963', '#58544f'] }, forest: { mur: ['#94887a', '#7b7063'], pat: 1, tunnel: 'butte', toit: ['#7a5c30', '#6a6a2e', '#8a5a2a'] },
  arena: { mur: ['#b39c7e', '#99846a'], pat: 1, tunnel: 'butte', toit: ['#8f8a52', '#7d7a48', '#a08c5c'] }, quarry: { mur: ['#cfc6b0', '#b3aa94'], pat: 1, tunnel: 'roche', toit: ['#cfc6b1', '#b4ab96', '#ddd5c2'] },
  desert: { mur: ['#c2a87f', '#a48c66'], pat: 1, tunnel: 'roche', toit: ['#c79f6b', '#b08856', '#d6b07c'] }, snow: { mur: ['#7f828a', '#676a72'], pat: 1, tunnel: 'roche', toit: ['#f2f7fc', '#dfe8f3', '#cfdbe9'], neige: true },
};
export const TRAME = 'float trame(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))); }';
// tablier : on efface ce qui se trouve entre la caméra et le joueur ; tunnel : on coupe à hauteur de portière
const TROU_P = `uniform vec4 uPb; uniform float uPr; ${TRAME}`, TROU = 'if (uPb.w > .003 && vWP.y > uPb.y + 1.) { vec3 r = vWP - cameraPosition; vec2 g = cameraPosition.xz + r.xz*((uPb.y + .5 - cameraPosition.y)/r.y); if (trame() < uPb.w*1.02*smoothstep(uPr, uPr - 3.2, distance(g, uPb.xz))) discard; }';
const COUPE_P = `uniform vec4 uPt; uniform float uPs; ${TRAME}`, COUPER = `if (uPt.w > .003 && vWP.y > uPt.y + ${COUPE.toFixed(2)} && trame() < uPt.w*1.02*smoothstep(uPs, uPs*.8, distance(vWP.xz, uPt.xz))) discard;`;
const MOTIF = `if (vPt.y > 2.5) { vec3 z = texture2D(uNz, vWP.xz*.11).rgb, y = texture2D(uNz, vWP.xz*.47).rgb; diffuseColor.rgb *= .3 + .55*z.r*y.g + .5*step(.62, y.b)*z.g; } else if (vPt.y > .5 && abs(vWN.y) < .6) { float y = vWP.y; if (vPt.y < 1.5) { float ro = floor(y/.46), co = (vPt.x + mod(ro,2.)*.55)/1.1, h = fract(sin(ro*12.9 + floor(co)*78.2)*43758.5); vec2 f = vec2(fract(co)*1.1, fract(y/.46)*.46); float j = step(.045, f.x)*step(.045, f.y); diffuseColor.rgb *= mix(.55, .84 + .3*h, j); } else { float f = fract(vPt.x/3.2)*3.2; diffuseColor.rgb *= 1. - .4*step(f, .06) - .3*step(fract(y/1.6)*1.6, .05); diffuseColor.rgb *= 1. - .3*smoothstep(.55, .9, texture2D(uNz, vec2(vPt.x*.21, y*.03)).g); } }`;

// quadrilatères à arêtes franches, colorés, avec abscisse et motif
class Tas {
  constructor() { this.P = []; this.C = []; this.S = []; this.c = new THREE.Color(); }
  q(a, b, c, d, col, s0 = 0, s1 = s0, pat = 0, k2 = 1) { this.c.set(col); const { r, g, b: l } = this.c; for (const [p, s, k] of [[a, s0, 1], [b, s0, k2], [c, s1, 1], [c, s1, 1], [b, s0, k2], [d, s1, k2]]) { this.P.push(p[0], p[1], p[2]); this.C.push(r * k, g * k, l * k); this.S.push(s, pat); } }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); g.setAttribute('aPt', new THREE.Float32BufferAttribute(this.S, 2)); g.computeVertexNormals(); return g; }
  get vide() { return !this.P.length; }
}
const pt = (T, i, o, y) => [T.px[i] - T.ty[i] * o, y, T.py[i] + T.tx[i] * o];
// suites d'indices consécutifs où f(i) est vrai, en faisant le tour
export function suites(n, f) { const L = []; let d = 0; while (d < n && f(d)) d++; if (d === n) return [Array.from({ length: n }, (_, i) => i)]; let R = null; for (let c = 1; c <= n; c++) { const i = (d + c) % n; if (f(i)) { if (!R) L.push((R = [])); R.push(i); } else R = null; } return L; }

export class Ouvrages {
  constructor(w) {
    this.w = w; this.T = w.T; this.O = w.T.ouv; this.G = GENRE[w.T.def.theme] || GENRE.port; this.U = { uPb: { value: new THREE.Vector4() }, uPr: { value: 11 }, uPt: { value: new THREE.Vector4() }, uPs: { value: 26 } }; this.kp = this.kt = 0;
    if (!this.O) return; const T = this.T, O = this.O; this.hauts = O.ponts.length ? suites(T.n, (i) => O.haut[i]) : [];
    // sur un carrefour, ni bande blanche ni vibreur
    this.vide = new Uint8Array(T.n); for (const q of O.niveaux) for (const [a, b] of [[q.i, q.j], [q.j, q.i]]) for (let u = -20; u <= 20; u++) { const i = (a + u + T.n) % T.n; for (let v = -14; v <= 14; v++) { const j = (b + v + T.n) % T.n; if (Math.hypot(T.px[i] - T.px[j], T.py[i] - T.py[j]) < T.hw[j] + 3.4 && [1, -1].some((s) => Math.abs(T.offsetAt(j, T.px[i] - T.ty[i] * T.hw[i] * s, T.py[i] + T.tx[i] * T.hw[i] * s)) < T.hw[j] + 0.6)) { this.vide[i] = 1; break; } } }
  }
  mat(o, l) { return this.w.keep(lit(new THREE.MeshStandardMaterial(o), { ...l, uniforms: { ...this.U, ...(l.uniforms || {}) } })); }
  mesh(g, m, ord = 0, ombre = true) { const q = new THREE.Mesh(this.w.keep(g), m); q.castShadow = ombre; q.receiveShadow = true; q.renderOrder = ord; this.w.scene.add(q); return q; }
  // un point du décor tombe-t-il sur un ouvrage ? `r` : rayon de ce qu'on veut poser
  pris(x, y, r = 0) {
    if (!this.O) return false; const T = this.T, O = this.O; for (const L of this.hauts) for (const i of L) if (Math.hypot(x - T.px[i], y - T.py[i]) < T.hw[i] + 1.8 + r) return true;
    const m = this.G.tunnel === 'galerie' ? 3 : 8.6; for (const t of O.tunnels) for (let q = -3; q <= t.m + 3; q++) { const i = (t.a + q + T.n) % T.n; if (Math.hypot(x - T.px[i], y - T.py[i]) < T.hw[i] + m + r) return true; } return false;
  }
  // la barrière ordinaire s'interrompt là où un parapet ou un mur de tunnel prend la suite
  coupe(x, y) { if (!this.O) return false; const T = this.T; for (const L of this.hauts) for (const i of L) if (Math.hypot(x - T.px[i], y - T.py[i]) < T.hw[i] + 2.15) return true; const i = T.nearestIdx(x, y); return !!T.abri[i]; }

  // --- ce que les bandes et les vibreurs demandent : tronçons, altitude, matière
  troncons(i0, cnt) { const { T, O } = this, n = T.n, L = []; let c = 0; while (c < cnt) { const k = (z) => { const i = (i0 + z) % n; return this.vide[i] ? 2 : O.haut[i] || O.haut[(i + 1) % n] ? 1 : 0; }, g = k(c); let e = c + 1; while (e < cnt && k(e) === g) e++; if (g < 2) L.push([(i0 + c) % n, e - c, g]); c = e; } return L; }

  batir() {
    if (!this.O) return this; const { G } = this, th = this.w.th;
    this.dur = this.mat({ vertexColors: true, roughness: 0.86, metalness: 0, side: THREE.DoubleSide }, { grunge: 0.3, ao: 0, key: 'pont', vpars: 'attribute vec2 aPt; varying vec2 vPt;', vert: 'vPt = aPt;', pars: `varying vec2 vPt; ${TROU_P}`, color: TROU + MOTIF + (this.G.neige ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.91,.97), smoothstep(.55,.85,vWN.y)*.8);' : '') });
    if (this.hauts.length) this.ponts(); this.creux = this.mat({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide }, { grunge: 0.42, ao: 0, key: 'tunnel', vpars: 'attribute vec2 aPt; varying vec2 vPt;', vert: 'vPt = aPt;', pars: `varying vec2 vPt; ${COUPE_P}`, color: COUPER + MOTIF });
    if (G.tunnel !== 'galerie' && !this.T.big) { const [A, B] = th.ground.map(TX.ground); this.terre = this.mat({ roughness: 0.95, metalness: 0, side: THREE.DoubleSide }, { grunge: 0, ao: 0, key: 'butte' + (G.tunnel === 'butte' ? 'v' : ''), uniforms: { uA: { value: A }, uB: { value: B }, uRk: { value: new THREE.Color(th.rock || '#77736b') } }, vpars: 'attribute vec2 aPt; varying vec2 vPt;', vert: 'vPt = aPt;', pars: `uniform sampler2D uA, uB; uniform vec3 uRk; varying vec2 vPt; ${COUPE_P}`,
      color: `${COUPER} { vec2 p = vWP.xz; vec3 n1 = texture2D(uNz, p*.0123).rgb, n2 = texture2D(uNz, p*.083).rgb, n3 = texture2D(uNz, p*.37 + vWP.y*.11).rgb; vec4 a = texture2D(uA, (p + vWP.y*.6)/8.6), a2 = texture2D(uA, p.yx/23.+.3), b = texture2D(uB, (p - vWP.y*.6)/7.3); a = mix(a, a2, .35); vec3 k = mix(a, b, smoothstep(.5,.72, n1.r*.75 + n2.g*.35 + (b.a-a.a)*.35)).rgb; float sl = 1. - abs(vWN.y); vec3 rock = uRk*(.55 + .9*n3.r*n2.r + .5*n3.g); k = mix(k, rock*rock*1.15, smoothstep(${G.tunnel === 'butte' ? '.42, .7' : '.2, .42'}, sl + (n3.r-.5)*.3)); k *= .78 + .5*n1.g; diffuseColor.rgb = k*mix(.5, 1., vPt.y); }` }); }
    for (const t of this.O.tunnels) this.tunnel(t); for (const q of this.O.niveaux) this.carrefour(q); return this;
  }

  // --- ponts -----------------------------------------------------------------
  ponts() {
    const { w, T, O, G } = this, th = w.th, n = T.n, el = T.el, W = (i) => ((i % n) + n) % n;
    const sol = this.mat({ roughness: 0.93, metalness: 0 }, { grunge: 0, ao: 0, key: 'tablier', uniforms: { uAs: { value: TX.ground('asphalt') }, uAc: { value: new THREE.Color(th.asph).multiplyScalar(4.4) }, uWet: w.wet }, vpars: 'attribute vec4 aO; varying vec4 vO;', vert: 'vO = aO;', pars: `uniform sampler2D uAs; uniform vec3 uAc; uniform float uWet; varying vec4 vO; float gWet = 0.; ${TROU_P}`,
      color: `${TROU} { vec2 p = vWP.xz; vec3 n1 = texture2D(uNz, p*.0123).rgb, n2 = texture2D(uNz, p*.083).rgb, n3 = texture2D(uNz, p*.37).rgb; vec4 s = texture2D(uAs, p/9.2), s2 = texture2D(uAs, p.yx/27.); vec3 k = mix(s.rgb, s2.rgb, .3)*uAc*(.72+.5*n1.r)*(.9+.22*n2.b);
        float rd = abs(vO.x) - vO.z, g = (vO.x - vO.y*.92); k *= 1. - .17*exp(-g*g/7.) - .1*exp(-pow(abs(g)-.85, 2.)/.05); k = mix(k, k*1.25 + vec3(.03), smoothstep(-2.2, .4, rd + (n3.g-.5)*1.6)*.5);
        float jt = abs(fract(vO.w/14.) - .5)*14.; if (vWP.y > 4.9) k *= 1. - .62*(1.-smoothstep(.1, .22, jt)); k *= 1. - .35*smoothstep(-.4, .5, rd)*(.6+.8*n3.r);
        gWet = uWet*smoothstep(.47,.62, n1.g*.55+n2.r*.5); k *= mix(1., .5, gWet)*mix(1., .85, smoothstep(0., .7, uWet)); diffuseColor.rgb = k; }`, rough: 'roughnessFactor = mix(mix(.97, .62, uWet), .045, gWet);' });
    const P = [], N = [], A = [], I = [], F = new Tas();
    for (const L of this.hauts) {
      const R = [W(L[0] - 2), W(L[0] - 1), ...L, W(L[L.length - 1] + 1), W(L[L.length - 1] + 2)], base = P.length / 3, m = R.length;
      R.forEach((i, c) => { const h = T.hw[i], sl = T.pente[i], l = Math.hypot(1, sl), bord = c < 2 || c > m - 3 ? 0 : PARAPET + 0.1; for (const f of [-1, -0.5, 0, 0.5, 1]) { const o = f * h + Math.sign(f) * (Math.abs(f) === 1 ? bord : 0); P.push(T.px[i] - T.ty[i] * o, el[i] + (c < 1 || c > m - 2 ? 0.004 : 0.016), T.py[i] + T.tx[i] * o); N.push((-T.tx[i] * sl) / l, 1 / l, (-T.ty[i] * sl) / l); A.push(o, T.line[i], h, i * T.ds); } if (c < m - 1) for (let j = 0; j < 4; j++) { const a = base + c * 5 + j; I.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } });
      for (const s of [-1, 1]) this.flanc(L, s, F); this.culees(L, F);
      // lampadaires sur le parapet
      if (th.lamps > 0.3) for (let c = 6; c < L.length - 6; c += 10) { const i = L[c], s = (c / 10) & 1 ? 1 : -1, o = (T.hw[i] + PARAPET + 0.28) * s, x = T.px[i] - T.ty[i] * o, y = T.py[i] + T.tx[i] * o, a = Math.atan2(-T.tx[i] * s, T.ty[i] * s); w.put('lamp', x, y, a, 1, { ao: 0, h: el[i] + 0.4 }); w.lights.push([x + Math.cos(a) * 5, y + Math.sin(a) * 5, 17, th.lampCol || '#ffdca8', 0.8 * Math.min(1, th.night + 0.1)]); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aO', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); sol.polygonOffset = true; sol.polygonOffsetFactor = -1; sol.polygonOffsetUnits = -1; this.mesh(g, sol, 0); this.mesh(F.geo(), this.dur);
    // sous le tablier : l'ombre est plus dense, une rampe lumineuse guide la nuit
    const c = w.sg; for (const q of O.ponts) { c.strokeStyle = 'rgba(12,10,12,.2)'; c.lineCap = 'butt'; for (const e of [1.4, 0.4, -0.6]) { c.lineWidth = 2 * (T.hw[q.h] + e); c.beginPath(); const m = Math.ceil(q.a / T.ds) + 2; for (let u = -m; u <= m; u++) c.lineTo(T.px[W(q.h + u)], T.py[W(q.h + u)]); c.stroke(); } if (th.night > 0.3) w.lights.push([q.x, q.y, 15, G.led ? G.led[1] : '#ffd9a0', 0.7]); }
  }
  // sous ce bord du tablier, y a-t-il un passage ?
  passage(x, y) { const T = this.T, n = T.n; for (const q of this.O.ponts) { if (Math.hypot(x - q.x, y - q.y) > 40) continue; for (let u = -18; u <= 18; u++) { const j = (q.b + u + n) % n; if (Math.hypot(x - T.px[j], y - T.py[j]) < T.hw[j] + 1.25) return true; } } return false; }
  flanc(L, s, F) {
    const { T, G, w } = this, el = T.el, ka = w.th.kerb[0], kb = w.th.kerb[1], X = L.map((i) => { const p = pt(T, i, s * (T.hw[i] + PARAPET + 0.42), 0); return this.passage(p[0], p[2]); }); for (const S of suites(X.length, (c) => X[c])) { const m = S.length - 1; S.forEach((c, k) => { X[c] = G.pat === 1 ? Math.sqrt(Math.max(0, 1 - ((2 * k) / m - 1) ** 2)) * 0.98 + 0.02 : 1; }); }
    for (let c = 0; c < L.length - 1; c++) {
      const i = L[c], j = L[c + 1], s0 = c * T.ds, s1 = s0 + T.ds, h = PARAPET, face = (o0, y0, o1, y1, col, pat = 0, k2 = 1) => F.q(pt(T, i, s * (T.hw[i] + o0), y0(i)), pt(T, i, s * (T.hw[i] + o1), y1(i)), pt(T, j, s * (T.hw[j] + o0), y0(j)), pt(T, j, s * (T.hw[j] + o1), y1(j)), col, s0, s1, pat, k2), Y = (d) => (q) => el[q] + d;
      const bande = G.pat === 2 && Math.floor(s0 / 4) % 5 === 0, m = G.mur, cor = clamp01((el[i] - 0.4) / 1.2); face(h, Y(0), h + 0.1, Y(0.95), bande ? ka : Math.floor(s0 / 2) % 2 ? m[0] : m[1], G.pat); if (bande) face(h + 0.02, Y(0.55), h + 0.09, Y(0.8), kb); face(h + 0.1, Y(0.95), h + 0.46, Y(0.95), G.neige ? '#f2f7fc' : m[0]); face(h + 0.46, Y(0.95), h + 0.46, Y(-0.1), m[1], G.pat);
      face(h + 0.46, Y(-0.1), h + 0.46 + 0.3 * cor, Y(-0.1), m[0]); face(h + 0.46 + 0.3 * cor, Y(-0.1), h + 0.46 + 0.3 * cor, Y(-0.5), m[0]); const bas = (q) => { const v = X[q === i ? c : c + 1]; return v ? Math.min(el[q] - 0.5, G.pat === 1 ? lerp(1.2, el[q] - 1.05, v) : el[q] - 1.1) : -0.3; }; if (el[i] > 0.25) face(h + 0.46, Y(-0.5), h + 0.46, bas, m[1], G.pat, 0.72);
    }
  }
  // murs qui bordent la route du dessous, d'un flanc à l'autre
  culees(L, F) {
    const { T, G } = this, n = T.n, dans = new Set(L); for (const q of this.O.ponts) { if (!dans.has(q.h)) continue; const s0 = q.b * T.ds; for (const g of [-1, 1]) { let av = null; for (let d = -34; d <= 34; d += 0.75) { const o = g * (T.hw[(q.b + Math.round(d / T.ds) + n) % n] + 1.2), p = T.at((((s0 + d) % T.len) + T.len) % T.len, o), i = T.track(q.h, p.x, p.y), ok = Math.abs(T.offsetAt(i, p.x, p.y)) < T.hw[i] + PARAPET + 0.6, y = T.elAt(i, p.x, p.y) - 0.45, a = ok ? [[p.x, -0.3, p.y], [p.x, y, p.y]] : null; if (a && av) F.q(av[0], av[1], a[0], a[1], G.mur[1], d, d + 0.75, G.pat); av = a; } } }
  }

  // --- tunnels ----------------------------------------------------------------
  // bord intérieur du mur de chaque côté, sur circuit court comme sur grand circuit
  larg(s, i) { const T = this.T; return T.big ? T.wall[s > 0 ? 1 : 0][i] + 0.9 : T.hw[i] + 1.12; }
  tunnel(t) {
    const { T, G, w } = this, n = T.n, W = (i) => ((i % n) + n) % n, F = new Tas(), box = G.tunnel === 'galerie' || T.big, el = (i) => (T.el ? T.el[i] : 0), idx = Array.from({ length: t.m + 1 }, (_, c) => W(t.a + c)), m = G.mur;
    // coupe transversale, du pied du talus au faîte : [écart au mur, hauteur]
    const pf = box ? [[1.1, -0.4], [1.1, 5.7], [0.5, 6.1]] : [[8, -0.6], [7.1, 1.5], [5.9, 3.4], [4.2, 4.9], [2.1, 5.9], [0, 6.5]], faite = box ? 6.15 : 7.1; if (!box) this.butte(idx, pf, faite);
    for (let c = 0; c < t.m; c++) {
      const i = idx[c], j = idx[c + 1], s0 = c * T.ds, s1 = s0 + T.ds, at = (z, s, k) => { const q = idx[z], [o, y] = pf[k]; return pt(T, q, s * (this.larg(s, q) + o), y + el(q)); };
      for (const s of [-1, 1]) {
        const mur = (y0, y1, col, pat = 0, d = 0) => F.q(pt(T, i, s * (this.larg(s, i) + d), y0), pt(T, i, s * (this.larg(s, i) + d), y1), pt(T, j, s * (this.larg(s, j) + d), y0), pt(T, j, s * (this.larg(s, j) + d), y1), col, s0, s1, pat); mur(0, 0.5, '#3c3a38'); mur(0.5, 1.15, box ? '#d9d6cc' : '#a49b8c'); mur(1.15, 1.35, c % 4 < 2 ? w.th.kerb[0] : w.th.kerb[1]); mur(1.35, 4.6, box ? '#b9b5ab' : '#7d7568', 0); mur(0, 0.12, '#55524d', 0, -0.5);
        // tranche du mur, visible quand le toit s'efface
        F.q(pt(T, i, s * this.larg(s, i), COUPE - 0.06), pt(T, i, s * (this.larg(s, i) + (box ? 1.1 : 6.9)), COUPE - 0.06), pt(T, j, s * this.larg(s, j), COUPE - 0.06), pt(T, j, s * (this.larg(s, j) + (box ? 1.1 : 6.9)), COUPE - 0.06), '#5a5046', s0, s1, 3);
        for (const [d0, d1] of [[-0.02, 0.5]]) F.q(pt(T, i, s * (this.larg(s, i) + d0), COUPE - 0.05), pt(T, i, s * (this.larg(s, i) + d1), COUPE - 0.05), pt(T, j, s * (this.larg(s, j) + d0), COUPE - 0.05), pt(T, j, s * (this.larg(s, j) + d1), COUPE - 0.05), '#cfcabd');
        if (!box) continue; for (let k = 0; k < pf.length - 1; k++) F.q(at(c, s, k), at(c, s, k + 1), at(c + 1, s, k), at(c + 1, s, k + 1), m[k % 2], s0, s1, !k ? 2 : 0);
        const top = (z) => { const q = idx[z]; return pt(T, q, 0, faite + el(q)); }; F.q(at(c, s, pf.length - 1), top(c), at(c + 1, s, pf.length - 1), top(c + 1), G.toit[(c >> 2) % 2], s0, s1);
        if (c % 4 === 0) for (const [d, y0, y1] of [[1.1, -0.3, 5.9]]) { const L = this.larg(s, i), a = pt(T, i, s * (L + d), y0), b = pt(T, i, s * (L + d + 0.45), y0), e = [T.tx[i] * 0.5, T.ty[i] * 0.5], up = (p) => [p[0], y1, p[2]], av = (p) => [p[0] + e[0], p[1], p[2] + e[1]]; F.q(b, up(b), av(b), up(av(b)), m[0]); F.q(a, up(a), b, up(b), m[1]); F.q(av(a), up(av(a)), av(b), up(av(b)), m[1]); }
      }
    }
    this.portail(idx[0], -1, pf, faite, F); this.portail(idx[t.m], 1, pf, faite, F); this.mesh(F.geo(), this.creux);
    // éclairage : tubes le long des murs et nappes de lumière au sol
    const lum = [], sol = []; for (let c = 1; c < t.m; c += 4) { const i = idx[c], s = (c >> 2) & 1 ? 1 : -1; for (const g of [s, -s]) lum.push([i, g]); sol.push(i); }
    const col = G.led || ['#ffcf8a', '#ffcf8a'], tube = [0, 1].map((k) => w.keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(col[k]).multiplyScalar(3.4) }))), bg = w.keep(new THREE.BoxGeometry(1.7, 0.14, 0.1)), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(1, 1, 1); for (const k of [0, 1]) { const L = lum.filter((e) => (e[1] > 0 ? 1 : 0) === k), I = new THREE.InstancedMesh(bg, tube[k], L.length); L.forEach(([i, s], z) => { const p = pt(T, i, s * (this.larg(s, i) - 0.09), 1.52 + el(i)); I.setMatrixAt(z, M.compose(new THREE.Vector3(...p), q.setFromAxisAngle(Y, -Math.atan2(T.ty[i], T.tx[i])), S)); }); I.frustumCulled = false; w.scene.add(I); w.keep(I); }
    const gm = w.keep(new THREE.MeshBasicMaterial({ map: w.keep(TX.glowTex(2)), color: new THREE.Color(G.led ? '#9a7dff' : '#ffc987').multiplyScalar(0.36), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })), gg = w.keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), N = new THREE.InstancedMesh(gg, gm, sol.length); sol.forEach((i, z) => N.setMatrixAt(z, M.compose(new THREE.Vector3(T.px[i], 0.07 + el(i), T.py[i]), q.setFromAxisAngle(Y, -Math.atan2(T.ty[i], T.tx[i])), new THREE.Vector3(21, 1, 2.6 * T.hw[i] + 5)))); N.renderOrder = 5; N.frustumCulled = false; w.scene.add(N); w.keep(N);
    // pénombre sur la chaussée, qui s'éclaircit aux deux bouts
    const P = [], C = [], I = []; for (let c = 0; c <= t.m; c++) { const i = idx[c], a = 0.52 * smooth(0, 5, Math.min(c, t.m - c)); for (const s of [-1, 1]) { P.push(...pt(T, i, s * this.larg(s, i), 0.045 + el(i))); C.push(0.03, 0.03, 0.045, a); } if (c < t.m) I.push(c * 2, c * 2 + 1, c * 2 + 2, c * 2 + 1, c * 2 + 3, c * 2 + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); this.mesh(g, w.keep(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })), 3, false);
  }
  // la colline ou la roche qui recouvre le tunnel : une nappe lisse, bosselée, texturée comme le sol
  butte(idx, pf, faite) {
    const { T } = this, P = [], S = [], I = [], n = idx.length, C = [...pf.map(([o, y]) => [-1, o, y]), [0, 0, faite], ...pf.map(([o, y]) => [1, o, y]).reverse()], m = C.length, R = 2; let r = 0;
    for (let z = 0; z < n; z++) for (let u = 0; u < (z < n - 1 ? R : 1); u++, r++) { const f = u / R, i = idx[z], j = idx[Math.min(n - 1, z + 1)], b = smooth(0, 3, Math.min(z + f, n - 1 - z - f)), el = T.el ? T.el[i] : 0; C.forEach(([s, o, y], k) => { const d = (q) => pt(T, q, s * ((s ? this.larg(s, q) : 0) + o), 0), A = d(i), B = d(j), x = lerp(A[0], B[0], f), w = lerp(A[2], B[2], f), h = (vnoise(x * 0.16, w * 0.16, 5) - 0.5) * 2.4 + (vnoise(x * 0.5, w * 0.5, 9) - 0.5) * 1.1, bord = k === 0 || k === m - 1; P.push(x + (bord ? h * 0.5 * b : 0), y + el + (bord ? 0 : h * b * (y > 5 ? 1 : 0.7)), w); S.push(z, clamp01((y + 0.6) / 2.4)); if (k && r) { const a = r * m + k; I.push(a - 1, a - m - 1, a, a, a - m - 1, a - m); } }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aPt', new THREE.Float32BufferAttribute(S, 2)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(m >> 1) < 0) { for (let k = 0; k < I.length; k += 3) { const q = I[k]; I[k] = I[k + 1]; I[k + 1] = q; } g.setIndex(I); g.computeVertexNormals(); } this.mesh(g, this.terre);
  }
  // façade d'entrée : le profil du talus, percé d'une voûte
  portail(i, sens, pf, faite, F) {
    const { T, G } = this, L = this.larg(-1, i), R = this.larg(1, i), e = 0.5, ep = 1.3, m = G.mur, box = pf.length === 3, y0 = T.el ? T.el[i] : 0, P = (o, y, d) => [T.px[i] - T.ty[i] * o + T.tx[i] * d * sens, y + y0, T.py[i] + T.tx[i] * o + T.ty[i] * d * sens];
    // hauteur du dehors et de la voûte pour chaque écart à l'axe
    const w0 = (L + R) / 2, mid = (R - L) / 2, dehors = (o) => { const q = Math.abs(o - mid) - w0; if (q <= pf[pf.length - 1][0]) return faite + e; for (let k = pf.length - 2; k >= 0; k--) if (q <= pf[k][0]) { const f = (q - pf[k + 1][0]) / (pf[k][0] - pf[k + 1][0] || 1); return lerp(pf[k + 1][1], pf[k][1], f) + e; } return 0; }, voute = (o) => { const f = Math.min(1, Math.abs(o - mid) / w0); return box ? 4.7 : 3 + 2.1 * Math.sqrt(1 - f * f); };
    const X = pf[0][0] - (box ? 0 : 1.6), A = [-L - X, -L - X * 0.5, -L - 0.01]; for (let k = 0; k <= 14; k++) A.push(lerp(-L, R, k / 14)); A.push(R + 0.01, R + X * 0.5, R + X); let s = 0; for (let k = 0; k < A.length - 1; k++) { const a = A[k], b = A[k + 1], ouvert = a > -L - 0.005 && b < R + 0.005, ya = ouvert ? voute(a) : -0.3, yb = ouvert ? voute(b) : -0.3, ha = Math.max(ya, dehors(a)), hb = Math.max(yb, dehors(b)), s1 = s + b - a; for (const d of [0, ep]) F.q(P(a, ya, d), P(a, ha, d), P(b, yb, d), P(b, hb, d), m[d ? 0 : 1], s, s1, G.pat); F.q(P(a, ha, 0), P(a, ha, ep), P(b, hb, 0), P(b, hb, ep), G.neige ? '#f2f7fc' : m[0]); if (ouvert) F.q(P(a, ya, 0), P(a, ya, ep), P(b, yb, 0), P(b, yb, ep), m[1]); s = s1; }
    for (const o of [-L, R, -L - X, R + X]) F.q(P(o, -0.3, 0), P(o, box || o === -L || o === R ? 4.7 : dehors(o), 0), P(o, -0.3, ep), P(o, box || o === -L || o === R ? 4.7 : dehors(o), ep), m[1]);
    // bandeau clair au-dessus de l'entrée
    if (sens) F.q(P(mid - 3.4, box ? 5 : 5.6, ep + 0.06), P(mid - 3.4, box ? 5.9 : 6.5, ep + 0.06), P(mid + 3.4, box ? 5 : 5.6, ep + 0.06), P(mid + 3.4, box ? 5.9 : 6.5, ep + 0.06), G.led ? G.led[0] : this.w.th.kerb[0]);
  }

  // --- carrefour : quadrillage jaune, panneaux --------------------------------
  carrefour(q) {
    const { w, T } = this, c = TX.cv(512, 512), g = c.getContext('2d'); g.strokeStyle = 'rgba(247,196,38,.92)'; g.lineWidth = 11; g.strokeRect(6, 6, 500, 500); g.lineWidth = 7; g.beginPath(); for (let k = -512; k < 512; k += 73) { g.moveTo(k, 0); g.lineTo(k + 512, 512); g.moveTo(k + 512, 0); g.lineTo(k, 512); } g.stroke(); g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.5})`; g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, Math.random() * 5, 0, 7); g.fill(); }
    const t = w.keep(TX.tex(c, { repeat: false })), coin = (a, b) => { const A = q.i, B = q.j, ha = (T.hw[A] - 0.7) * a, hb = (T.hw[B] - 0.7) * b, ax = T.px[A] - T.ty[A] * ha, ay = T.py[A] + T.tx[A] * ha, bx = T.px[B] - T.ty[B] * hb, by = T.py[B] + T.tx[B] * hb, d = T.tx[A] * T.ty[B] - T.ty[A] * T.tx[B], u = ((bx - ax) * T.ty[B] - (by - ay) * T.tx[B]) / d; return [ax + T.tx[A] * u, 0.028, ay + T.ty[A] * u]; }, K = [coin(-1, -1), coin(1, -1), coin(1, 1), coin(-1, 1)], P = [], U = [], I = [], m = 8; for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) { const u = i / m, v = j / m; for (let z = 0; z < 3; z++) P.push(lerp(lerp(K[0][z], K[1][z], u), lerp(K[3][z], K[2][z], u), v)); U.push(u, v); if (i < m && j < m) { const a = j * (m + 1) + i; I.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); G.setIndex(I); const mt = w.decalMat({ map: t, opacity: w.snowy ? 0.6 : 0.8, side: THREE.DoubleSide }); this.mesh(G, mt, 3, false);
    // une croix de danger de chaque côté de chaque approche
    const F = new Tas(), blanc = '#f3efe6', rouge = '#d9280f'; for (const a of [q.i, q.j]) for (const sg of [-1, 1]) { const i = (a + sg * 13 + T.n) % T.n; let p = null; for (let d = 3; d < 13 && !p; d += 0.5) { const z = pt(T, i, -sg * (T.hw[i] + d), 0); if (T.wallAt(z[0], z[2]) > 1.2) p = z; } if (!p || w.voie || !w.free(p[0], p[2], 0.6, 0.2)) continue; const ux = -T.ty[i], uz = T.tx[i], at = (x, y, d = 0) => [p[0] + ux * x + T.tx[i] * sg * d, y, p[2] + uz * x + T.ty[i] * sg * d]; F.q(at(-0.08, 0), at(-0.08, 3), at(0.08, 0), at(0.08, 3), '#6f7478'); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const f0 = k / 5 - 0.5, f1 = (k + 1) / 5 - 0.5, X = (f, e) => [f * 2.2, 3 + s * f * 1.5 + e]; F.q(at(...X(f0, -0.17), 0.1), at(...X(f0, 0.17), 0.1), at(...X(f1, -0.17), 0.1), at(...X(f1, 0.17), 0.1), k % 2 ? blanc : rouge); } w.take(p[0], p[2], 1.4); } if (!F.vide) this.mesh(F.geo(), this.dur);
  }

  // --- à chaque image : qui est dessous, qui est dedans ? ------------------------
  suivre(dt, v, poursuite, dedans = false, i = v.c.i ?? 0) {
    if (!this.O) return; if (dedans) { this.kp = this.kt = 0; this.U.uPb.value.w = this.U.uPt.value.w = 0; return; } // au ras du capot, on reste sous le toit
    const { T, O, U } = this, c = v.c, n = T.n, cd = (a, b) => { const d = Math.abs(a - b); return Math.min(d, n - d) * T.ds; }; let p = 0, t = 0;
    for (const q of O.ponts) if (!O.haut[i] && cd(i, q.b) < q.l + 16) p = 1; const S = T.big ? 150 : poursuite ? 60 : 50; for (const u of O.tunnels) { const d = Math.min(cd(i, u.a), cd(i, u.b)); if (T.abri[i] || d < S) t = 1; } const k = 1 - Math.exp(-9 * dt); this.kp += (p - this.kp) * k; this.kt += (t - this.kt) * k; const sp = Math.hypot(c.vx || 0, c.vy || 0) || 1, a = Math.min(4, sp * 0.14); U.uPb.value.set(v.x + ((c.vx || 0) / sp) * a, (v.y || 0) - (c.z || 0), v.z + ((c.vy || 0) / sp) * a, this.kp); U.uPr.value = poursuite ? 13 : 11.5; U.uPt.value.set(v.x, c.el || 0, v.z, this.kt); U.uPs.value = S;
  }
}
// matière des bandes et vibreurs posés sur un tablier : la même percée que le tablier
export const surPont = (O) => ({ uniforms: O.U, pars: TROU_P, color: TROU });
