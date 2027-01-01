// Décor du pays : sept sols fondus l'un dans l'autre, un réseau de routes, des villes et des repères.
// Tout est fabriqué autour de la caméra, comme pour les grands circuits.
import * as THREE from '../../vendor/three.module.js';
import { feter } from './fete.js';
import { nappe } from './saison.js';
import { clamp, clamp01, lerp, smooth } from '../util.js';
import * as TX from './textures.js';
import { World2 } from './world2.js';
import { PROPS } from './props.js';
import { PROPS2 } from './props2.js';
import { PROPS3, grandeRoue, nacelle, pales } from './props3.js';
import { mat } from './geom.js';
import { lit } from './lit.js';
import { SERVICES } from '../data/monde.js';

const tick = () => new Promise((r) => setTimeout(r)), CELL = 32, TILE = 48, TR = 56;
export const RELIEF = '{ vec2 d = vec2(dFdx(gH), dFdy(gH)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); vec3 gr = sign(dt)*(d.x*r1 + d.y*r2)*.11*(1.-gWet); normal = normalize(abs(dt)*normal - gr); }';
export const BRUIT = 'vec3 n1 = texture2D(uNz, p*.0123).rgb, n2 = texture2D(uNz, p*.083).rgb, n3 = texture2D(uNz, p*.37).rgb;';
export const EAU = 'float gE = uWet*sec; gWet = gE*smoothstep(.5,.66, n1.g*.5+n2.r*.45+gE*.12); k.rgb *= mix(1.,.5,gWet)*mix(1.,.7,gE); gH = k.a;';
export const RUG = 'roughnessFactor = mix(gRo, .045, gWet); roughnessFactor = clamp(roughnessFactor - (gH-.5)*.12, .04, 1.);';
// couleurs du mobilier au sol, par genre de lieu
export const TEINTE = { mission: '#ffc21a', circuit: '#3f9dff', service: '#46c878', defi: '#ff5530' };
const HANGARS = ['#7f8f98', '#a5634a', '#8d8a6c', '#5f7a8a'];

export class World3 extends World2 {
  constructor(r, T, q, nuit = false, vif = null) { super(r, T, q, nuit, vif); this.vus = new Set(); this.nains = []; }

  async build(progress = () => {}) {
    const { T, scene } = this; progress(0.05, 'Relevé du pays'); await tick();
    this.ambiance(); this.heights(); this.lightCanvas(); progress(0.18, 'Labours, dunes et congères'); await tick();
    this.materials(); this.moreMaterials(); this.sols(); progress(0.34, 'Ouverture des routes'); await tick();
    this.routes(); this.aires(); this.decalMat = (o) => this.keep(lit(new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o }), { grunge: 0.2, ao: 0 }));
    this.startMat = this.keep(new THREE.MeshBasicMaterial()); progress(0.56, 'Pose des panneaux'); await tick();
    this.mobilier(); this.sea2(); this.seaM.renderOrder = 0; this.makePools(); progress(0.8, 'Allumage des villes'); await tick();
    for (const [x, y] of T.lampes) this.glow(x, y, 13, this.th.lampCol, 0.8); for (const l of T.lieux) { this.glow(l.x, l.y, 13, TEINTE[l.k], 0.5); if (l.k !== 'mission' && l.k !== 'defi') this.glow(l.x + Math.cos(l.a) * 4, l.y + Math.sin(l.a) * 4, 15, '#ffe2b0', 0.7); }
    feter(this); this.finishLights(); progress(0.95, 'Chauffe des moteurs'); await tick();
  }
  heights() { const T = this.T; this.sea = () => -99; this.H = (x, y) => { const b = T.bord(x, y); return T.alt(x, y) - (b < 1.4 ? 0.13 * smooth(1.4, 0, b) : 0); }; }
  lightCanvas() { const T = this.T, W = T.x1 - T.x0, H = T.y1 - T.y0, k = 2048 / W; this.lightC = TX.cv(2048, Math.round(H * k)); const l = (this.lg = this.lightC.getContext('2d')); l.fillStyle = '#000'; l.fillRect(0, 0, 4096, 4096); l.scale(k, k); l.translate(-T.x0, -T.y0); l.globalCompositeOperation = 'lighter'; }
  modele(type) { return PROPS3[type] || PROPS2[type] || PROPS[type]; }

  // --- matières ------------------------------------------------------------------
  sols() {
    const { M } = this, blanc = this.th.neige, std = (o, l) => this.keep(lit(new THREE.MeshStandardMaterial(o), { neige: this.neige, ...l })), tx = TX.ground, relief = (m) => { const o = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { o(s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', RELIEF); }; return m; };
    const U = { uWet: this.wet, tA: { value: tx('grass') }, tB: { value: tx('dirt') }, tC: { value: tx('snow') }, tD: { value: tx('sand') }, tE: { value: tx('gravel') }, tF: { value: tx('concrete') }, tG: { value: tx('drygrass') }, uRk: { value: new THREE.Color(this.th.rock) } };
    M.terrain = relief(std({ roughness: 0.95 }, { grunge: 0, ao: 0, neige: '', key: 'pays' + (this.th.saison || ''), uniforms: U, vpars: 'attribute vec4 aW1, aW2; varying vec4 vW1, vW2;', vert: 'vW1 = aW1; vW2 = aW2;', rough: RUG,
      pars: 'varying vec4 vW1, vW2; uniform sampler2D tA,tB,tC,tD,tE,tF,tG; uniform vec3 uRk; uniform float uWet; float gH = .5, gWet = 0., gRo = .96; float h11(vec2 p){ return fract(sin(dot(p, vec2(12.71,78.23)))*4375.85); }',
      color: `{ vec2 p = vWP.xz; ${BRUIT} float sl = 1.-clamp(vWN.y,0.,1.), m = n1.r*.75+n2.g*.35;
        vec4 he = mix(texture2D(tA,p/8.6), texture2D(tA,p.yx/23.+.3), .35), te = texture2D(tB,p/7.3), ne = mix(texture2D(tC,p/9.1), texture2D(tC,p.yx/27.), .4), sa = mix(texture2D(tD,p/7.9), texture2D(tD,p.yx/21.), .35), gr = texture2D(tE,p/5.2), be = texture2D(tF,p/9.7), se = mix(texture2D(tG,p/8.1), texture2D(tG,p.yx/19.), .3);
        vec4 foret = mix(he*vec4(.86,.92,.72,1.), te*vec4(.95,.9,.8,1.), smoothstep(.5,.72, m+(te.a-he.a)*.35));
        // champs : un damier de parcelles, tournées et semées chacune à sa façon
        vec2 q = vec2(p.x*.94+p.y*.34, p.y*.94-p.x*.34) + (n1.gb-.5)*16.; vec2 c = floor(q/vec2(86.,58.)), f = fract(q/vec2(86.,58.)); float id = h11(c), rg = id > .5 ? q.x : q.y, bd = min(min(f.x,1.-f.x)*86., min(f.y,1.-f.y)*58.);
        vec4 pr = he*vec4(1.08,1.12,.86,1.), ble = se*vec4(1.25,1.12,.78,1.), lab = te*vec4(1.05,.98,.9,1.); float sil = .5+.5*sin(rg*4.2+n3.g*1.2);
        vec4 champ = id < .4 ? pr : id < .66 ? ble*vec4(vec3(.86+.2*sil),1.) : id < .82 ? mix(lab, pr, .25+.35*sil) : lab*vec4(vec3(.78+.34*sil),1.); vec4 plaine = mix(mix(he*vec4(1.,1.02,.8,1.), se, smoothstep(.5,.75,m)), champ, smoothstep(.4,2.2, bd+(n3.b-.5)*1.4)*smoothstep(.05,.03,sl));
        vec4 neige = mix(ne, gr*vec4(.9,.92,1.,1.), smoothstep(.62,.78, m+(gr.a-ne.a)*.3)*.8);
        vec4 sable = mix(sa*vec4(1.02,.94,.82,1.), se*vec4(.95,.8,.6,1.), smoothstep(.6,.8, m+(se.a-sa.a)*.3)*.7); sable.rgb *= .9+.2*smoothstep(.2,.8, sin(p.x*.62+p.y*.24+n2.r*7.)*.5+.5)*(1.-vW1.x);
        vec4 usine = mix(gr*vec4(.78,.76,.76,1.), be*vec4(.72,.7,.68,1.), smoothstep(.44,.52, n1.b*.8+n2.b*.25)); usine = mix(usine, te*vec4(.6,.58,.6,1.), smoothstep(.56,.72, n2.r*.6+n1.g*.45)*.7);
        vec4 port = mix(be*vec4(.92,.9,.86,1.), he*vec4(.95,.97,.8,1.), smoothstep(.54,.6, n1.r*.7+n2.g*.3)); port = mix(port, gr, smoothstep(.62,.72,n2.b*.6+n1.g*.4)*.6);
        vec4 greve = sa*vec4(1.12,1.08,1.,1.); vec4 glace = vec4(mix(vec3(.30,.47,.60), vec3(.62,.76,.86), smoothstep(.35,.7,n2.r*.6+n1.b*.5))*(.8+.3*ne.r), .5); float cr = smoothstep(.02,.0, abs(n2.g-.5)) + smoothstep(.012,0.,abs(n1.g-.5)); glace.rgb = mix(glace.rgb, vec3(.86,.93,.97), clamp(cr,0.,1.)*.55); glace.rgb = mix(glace.rgb, ne.rgb, smoothstep(.58,.7,n1.r*.7+n2.b*.3)*.8);
        float rk = smoothstep(.022,.052, sl+(n3.r-.5)*.02)*(vW1.x*.8+vW1.z+vW1.w*.7); vec3 ro = uRk*(.55+.9*n3.r*n2.r+.5*n3.g);
        vec4 A = max(vW1*(.3+vec4(foret.a,plaine.a,neige.a,sable.a)+(vec4(n2.rgb,n3.r)-.5)*.7), 0.), B = max(vW2*(.3+vec4(usine.a,port.a,greve.a,.6)+(vec4(n2.gbr,n3.g)-.5)*.7), 0.); A *= A*A; B *= B*B; float s = dot(A,vec4(1.))+dot(B,vec4(1.))+1e-5;
        vec4 k = (foret*A.x+plaine*A.y+neige*A.z+sable*A.w+usine*B.x+port*B.y+greve*B.z+glace*B.w)/s; k = mix(k, vec4(ro*ro*1.15, n3.r), rk); k.rgb *= .78+.5*n1.g; ${blanc ? nappe('k', '(1.-.75*rk)*(1.-clamp((B.w+A.w*.93+B.z*.8)/s,0.,1.))') : ''} float gl = B.w/s, blanc = A.z/s, sec = 1.-max(gl, blanc)*.9;
        k.rgb *= mix(1.,.62, smoothstep(.12,-.45,vWP.y)*(1.-gl))*mix(1.,.5, smoothstep(-.6,-2.,vWP.y)); gRo = mix(.96, .16, gl*(1.-smoothstep(.58,.7,n1.r*.7+n2.b*.3))); ${EAU} diffuseColor.rgb = k.rgb; }` }));
    // routes : même texture en coordonnées du monde, les carrefours se fondent
    const vp = 'attribute vec4 aA; attribute float aT; varying vec4 vA; varying float vT;', vt = 'vA = aA; vT = aT;', V = 'varying vec4 vA; varying float vT; uniform sampler2D uR,uGv,uPv; uniform vec3 uRt; uniform float uWet; float gH = .5, gWet = 0., gRo = .9;', C0 = `{ vec2 p = vWP.xz; ${BRUIT} float s = vA.x, o = vA.y, hw = vA.z, mk = vA.w, e = abs(o)-hw, sec = 1.; `;
    const f = (key, r, t, color, un = -2400) => relief(std({ roughness: 0.9, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: un }, { grunge: 0, ao: 0, neige: '', key: 'rt' + key, uniforms: { uWet: this.wet, uR: { value: tx(r) }, uGv: { value: tx('gravel') }, uPv: { value: tx('concrete') }, uRt: { value: t } }, vpars: vp, vert: vt, pars: V, rough: RUG, color: C0 + color + ` ${EAU} diffuseColor = vec4(k.rgb, al); if (al < .004) discard; }` }));
    const g = 'vec4 a1 = texture2D(uR, p/9.2); a1.rgb = mix(a1.rgb, texture2D(uR, p.yx/27.).rgb, .3)*uRt; vec4 k = a1;', W = (h, m) => new THREE.Color(h).multiplyScalar(m);
    M.accot = f('acc', 'gravel', W('#ffffff', 1), `vec4 gv = texture2D(uGv, p/3.4), pv = texture2D(uPv, p/5.); vec4 k = gv; k.rgb *= vec3(1.25,1.18,1.05)*(.8+.4*n1.b); float al = 1.-smoothstep(.5,1.75, e+(n2.g-.5)*1.3+(n3.b-.5)*.7);
      if (vT < .3) { vec4 tr = vec4(pv.rgb*vec3(1.5,1.46,1.36)*(.85+.3*n2.r), pv.a); float j = max(step(.96,fract(s*.62)), step(.95,fract((abs(o)-hw)*1.25+.02))); tr.rgb *= 1.-.32*j; tr.rgb = mix(tr.rgb, vec3(.62,.6,.55), smoothstep(.2,.14,abs(e-.1))*.8); k = tr; al = smoothstep(1.78,1.7,e); }`, -1500);
    M.r_bitume = f('bit', 'tarmac', W(this.th.asph, 4.2), `${g} k.rgb *= (.76+.42*n1.r)*(.9+.22*n2.b); k.rgb *= 1.-.2*exp(-pow((abs(abs(o)-hw*.5)-.85)/.5,2.))*(.6+.6*n2.r); float al = 1.-smoothstep(-.07,.06, e+(n3.b-.5)*.12), us = .66+.5*n3.r;
      float nat = step(.8,vT), rue = step(vT,.3), ax = (1.-smoothstep(.06,.1,abs(o)))*step(fract(s/(rue > .5 ? 5.2 : 10.4)), rue > .5 ? .42 : .34), bo = (1.-smoothstep(.07,.12,abs(e+.42)))*(1.-rue)*(nat > .5 ? 1. : step(fract(s/5.2),.62)); if (nat > .5) ax = max((1.-smoothstep(.05,.09,abs(abs(o)-.17)))*step(.5,fract(s/125.)), ax*step(fract(s/125.),.5));
      float li = max(ax, bo)*smoothstep(.55,1.,mk); li = max(li, rue*step(.18,mk)*step(mk,.62)*step(.46,fract(o/1.14+.23))*step(e,-.35)); k.rgb = mix(k.rgb, vec3(.76,.75,.7), clamp(li*us,0.,1.)); gRo = mix(.86,.6,li);`);
    M.r_terre = f('ter', 'dirt', W('#e8b98a', 1.75), `${g} k.rgb *= (.76+.42*n1.r)*(.9+.2*n2.b); float w = abs(o+(n2.r-.5)*.9), ru = exp(-pow((w-1.15)/.62,2.)); k.rgb *= 1.-ru*.3*(.6+.8*n3.g); k.a -= ru*.25; float al = 1.-smoothstep(-.75,.5, e+(n3.b-.5)*1.4+(n2.g-.5)*1.3); al *= 1.-.5*(1.-smoothstep(.0,.55,w+(n3.r-.5)*.5))*mk; gRo = .97;`);
    M.r_sable = f('sab', 'sand', W('#caa070', 1.05), `${g} k.rgb *= (.78+.36*n1.r)*(.9+.2*n2.b); float w = abs(o+(n2.r-.5)*1.4), ru = exp(-pow((w-1.4)/.7,2.))+.6*exp(-pow((w-3.4)/.8,2.)); k.rgb *= 1.-ru*.24*(.5+.9*n3.g); k.a -= ru*.3; float al = .92-.92*smoothstep(-1.5,.7, e+(n3.b-.5)*1.6+(n2.g-.5)*2.); gRo = .98;`);
    M.r_neige = f('nei', 'snow', W('#c6d2e4', 0.92), `${g} k.rgb *= (.82+.3*n1.r)*(.92+.16*n2.b); float w = abs(abs(o)-hw*.48+(n2.r-.5)*.6), ru = exp(-pow((w-.86)/.4,2.)); k.rgb = mix(k.rgb, k.rgb*vec3(.6,.66,.76), ru*.62*(.5+.8*n3.g)); k.a -= ru*.3; k.rgb *= 1.-.2*smoothstep(-.9,-.1,e); float al = .95-.95*smoothstep(-.5,.5, e+(n3.b-.5)*1.1+(n2.g-.5)); gRo = .72; sec = .25;`);
    // aires au bord de la route : une langue d'accès, une place ronde, un anneau de couleur
    M.aire = relief(std({ roughness: 0.9, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1900 }, { grunge: 0, ao: 0, neige: '', key: 'aire', uniforms: { uWet: this.wet, uGv: { value: tx('gravel') }, uPv: { value: tx('tarmac') } }, vpars: 'attribute vec4 aA; attribute vec3 aC; varying vec4 vA; varying vec3 vC;', vert: 'vA = aA; vC = aC;', rough: RUG,
      pars: 'varying vec4 vA; varying vec3 vC; uniform sampler2D uGv, uPv; uniform float uWet; float gH = .5, gWet = 0., gRo = .9, gAn = 0.;',
      color: `{ vec2 p = vWP.xz; ${BRUIT} float u = vA.x, w = vA.y, r = vA.z, sec = 1., l = length(vA.xy), e = min(l-r-1.4, max(abs(w)-r*.62, max(u, -u-abs(vA.w)))); vec4 gv = texture2D(uGv, p/3.8); gv.rgb *= vec3(1.3,1.2,1.05)*(.75+.45*n1.b); vec4 k = gv; float al = 1.-smoothstep(-.6,.55, e+(n3.b-.5)*1.1+(n2.g-.5)*1.1);
        if (vA.w > 0.) { vec4 pv = texture2D(uPv, p/9.2); pv.rgb *= 4.1*vec3(.62,.61,.6)*(.8+.35*n1.r); float t = smoothstep(.2,-.1,e+(n3.b-.5)*.3); k = mix(gv, pv, t); al = max(al, t); }
        gAn = smoothstep(.17,.1,abs(l-r+.55))*(.75+.4*n3.g) + .55*smoothstep(.1,.04,abs(l-r+1.05))*step(.5,fract(atan(w,u)*3.8197)); gAn = clamp(gAn,0.,1.); k.rgb = mix(k.rgb, vC, gAn*.92); gRo = .88; ${EAU} diffuseColor = vec4(k.rgb, al); if (al < .004) discard; }`, emissive: 'totalEmissiveRadiance += vC*gAn*.22;' }));
    M.roche = std({ vertexColors: true, roughness: 0.95 }, { grunge: 0.5, ao: 0, key: 'roche' });
    this.balC = new THREE.Color('#ff2a12'); M.balise = this.keep(new THREE.MeshBasicMaterial({ color: '#ff2a12' }));
    // enseignes et panneaux
    { const n = 16, c = TX.cv(1024, 128 * n), g = c.getContext('2d'), noms = [...Object.keys(SERVICES).map((k) => ({ garage: 'GARAGE', occasions: 'OCCASIONS', ferrailleur: 'FERRAILLES', ecole: 'AUTO-ÉCOLE', stade: 'STADE', bowling: 'BOWLING', adresse: 'ADRESSE', atelier: 'BUREAU DE DESSIN' })[k]), 'MISSION', 'CIRCUIT'], fd = ['#d9780f', '#2c7a4b', '#a3472a', '#1f5fa8', '#2e8b3e', '#8a2f7a', '#e0a21a', '#3a4a5c', '#17181b', '#17181b']; noms.forEach((t, i) => { g.fillStyle = fd[i]; g.fillRect(0, i * 128, 1024, 128); g.fillStyle = i === 6 ? '#17181b' : i === 8 ? '#ffc21a' : '#fbf6ea'; g.font = '700 98px "FR Titre", "FR Texte", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 512, i * 128 + 68, 940); g.strokeStyle = g.fillStyle; g.lineWidth = 7; g.strokeRect(12, i * 128 + 12, 1000, 104); });
      const t = this.keep(TX.tex(c, { repeat: false, aniso: 8 })); M.enseigne = this.keep(new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0 })); this.nuitM.push([M.enseigne, 0.75]); }
    { const n = 6, S = 192, c = TX.cv(S, S * n), g = c.getContext('2d'); for (let i = 0; i < n; i++) dessin(g, i, S); const t = this.keep(TX.tex(c, { repeat: false, aniso: 8 })); M.signal = this.keep(new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, alphaTest: 0.5, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.06 })); this.nuitM.push([M.signal, 0.35]); }
  }

  // --- routes, par tronçons ----------------------------------------------------------
  routes() {
    const { T, scene, M } = this, E = 0.03, g2 = [0, 0], TY = { n: 1, r: 0.5, v: 0, t: 0.6, g: 0.6, s: 0.6 }, MAT = { bitume: M.r_bitume, terre: M.r_terre, sable: M.r_sable, neige: M.r_neige }, OR = { terre: 2, sable: 2, neige: 2, bitume: 3 };
    // les marques s'effacent aux carrefours, là où une autre route entre dans celle-ci
    const seul = (e, k) => { const z = k ? e.b : e.a, L = T.par[z].filter(([f]) => f !== e); return L.length === 1 && L[0][0].t === e.t ? L[0][0].i : -1; };
    const marque = new Float32Array(T.n); for (const e of T.A) { const s0 = seul(e, 0), s1 = seul(e, 1); for (let k = 0; k < e.n; k++) { const i = e.o + k; let m = 9; if (k < 14 || k > e.n - 15) T.near(T.px[i], T.py[i], (j) => { const f = T.ed[j]; if (f === e.i || f === s0 || f === s1) return; const d = Math.hypot(T.px[j] - T.px[i], T.py[j] - T.py[i]) - T.hw[j] - T.hw[i] * 0.55; if (d < m) m = d; }); marque[i] = clamp01((m - 1) / 6); } } this.marque = marque;
    const geo = (P, N, A, K, I) => { const g = this.keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aT', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); return g; };
    const pose = (g, m, o) => { const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.renderOrder = o; scene.add(q); return q; };
    for (const e of T.A) { const hw = e.ty.hw, sol = e.ty.sol, dur = sol === 'bitume', bd = dur ? 2.1 : 1.6, os = [-hw - bd, -hw, -hw * 0.5, 0, hw * 0.5, hw, hw + bd];
      for (let c0 = 0; c0 < e.n - 1; c0 += TR) { const m = Math.min(TR, e.n - 1 - c0), P = [], N = [], A = [], K = [], I = [];
        for (let c = 0; c <= m * 2; c++) { const k = c0 + c / 2, j = e.o + Math.min(e.n - 2, Math.floor(k)), f = k - (j - e.o), h = f * f * (3 - 2 * f), pa = T.px[j], pb = T.px[j + 1], qa = T.py[j], qb = T.py[j + 1], d = e.ds; // courbe d'Hermite entre deux points
          const x = (1 - h) * pa + h * pb + (f ** 3 - 2 * f * f + f) * T.tx[j] * d + (f ** 3 - f * f) * T.tx[j + 1] * d, y = (1 - h) * qa + h * qb + (f ** 3 - 2 * f * f + f) * T.ty[j] * d + (f ** 3 - f * f) * T.ty[j + 1] * d, tx = lerp(T.tx[j], T.tx[j + 1], f), ty = lerp(T.ty[j], T.ty[j + 1], f), l = Math.hypot(tx, ty), mk = lerp(marque[j], marque[j + 1], f);
          for (const o of os) { const X = x - (ty / l) * o, Y = y + (tx / l) * o, H = T.sol(X, Y, g2), q = Math.hypot(1, g2[0], g2[1]); P.push(X, H + E, Y); N.push(-g2[0] / q, 1 / q, -g2[1] / q); A.push(k * d, o, hw, mk); K.push(TY[e.t]); } }
        const w = os.length; for (let c = 0; c < m * 2; c++) for (let j = 0; j < w - 1; j++) { const a = c * w + j, b = a + 1, u = a + w, v = u + 1; I.push(a, b, u, b, v, u); }
        const g = geo(P, N, A, K, I); pose(g, MAT[sol], OR[sol]); if (dur) pose(g, M.accot, 1); } }
    // carrefours : un rond de la route la plus noble comble les angles
    for (let z = 0; z < T.nx.length; z++) { const L = T.par[z]; if (!L.length) continue; const best = L.map(([e]) => e).sort((a, b) => (b.ty.sol === 'bitume') - (a.ty.sol === 'bitume') || b.ty.hw - a.ty.hw), e = best[0], seul2 = L.length === 2 && L[0][0].t === L[1][0].t, r = e.ty.hw * (L.length > 2 ? 1.22 : 1) - (seul2 ? 0.4 : 0), P = [], N = [], A = [], K = [], I = [], x = T.nx[z], y = T.ny[z], R = [0, r * 0.5, r, r + 2.1], n = 28; if (L.length < 2) continue;
      for (const q of R) for (let i = 0; i <= n; i++) { const a = (i / n) * 6.28319, X = x + Math.cos(a) * q, Y = y + Math.sin(a) * q, H = T.sol(X, Y, g2), l = Math.hypot(1, g2[0], g2[1]); P.push(X, H + E, Y); N.push(-g2[0] / l, 1 / l, -g2[1] / l); A.push(0, q, r, 0); K.push(TY[e.t]); }
      for (let q = 0; q < R.length - 1; q++) for (let i = 0; i < n; i++) { const a = q * (n + 1) + i, b = a + 1, u = a + n + 1, v = u + 1; I.push(a, b, u, b, v, u); } const g = geo(P, N, A, K, I); pose(g, MAT[e.ty.sol], OR[e.ty.sol]); if (e.ty.sol === 'bitume' && !seul2) pose(g, M.accot, 1); }
  }
  aires() {
    const { T, scene, M } = this, g2 = [0, 0], c = new THREE.Color(); for (const l of T.lieux) { const r = l.r, d = Math.min(34, T.bord(l.x, l.y, 2) + 3.5), ca = Math.cos(l.a), sa = Math.sin(l.a), P = [], N = [], A = [], C = [], I = [], nu = Math.ceil((d + r + 2.6) / 2), nw = 9, dur = l.k === 'circuit' || l.k === 'service'; c.set(TEINTE[l.k]);
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) { const u = lerp(-d, r + 2.6, i / nu), w = lerp(-r - 2.6, r + 2.6, j / nw), X = l.x + ca * u - sa * w, Y = l.y + sa * u + ca * w, H = T.sol(X, Y, g2), q = Math.hypot(1, g2[0], g2[1]); P.push(X, H + 0.025, Y); N.push(-g2[0] / q, 1 / q, -g2[1] / q); A.push(u, w, r, dur ? d : -d); C.push(c.r, c.g, c.b); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) { const a = i * (nw + 1) + j, b = a + 1, u = a + nw + 1, v = u + 1; I.push(a, b, u, b, v, u); }
      const g = this.keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const q = new THREE.Mesh(g, M.aire); q.receiveShadow = true; q.renderOrder = 1.5; scene.add(q); }
  }

  // --- objets ------------------------------------------------------------------------
  // base inclinée comme le sol, l'avant vers `a`
  incline(x, y, a, sx = 1, sy = 1, sz = 1, dy = 0) { const g = [0, 0], h = this.T.sol(x, y, g), u = new THREE.Vector3(-g[0], 1, -g[1]).normalize(), f = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); f.addScaledVector(u, -f.dot(u)).normalize(); const s = new THREE.Vector3().crossVectors(f, u); return new THREE.Matrix4().makeBasis(f.multiplyScalar(sx), u.multiplyScalar(sy), s.multiplyScalar(sz)).setPosition(x, h + dy, y); }
  poser(t, x, y, a, o = {}) { const k = this.key(x, y), q = { t, m: o.m || mat(x, this.T.alt(x, y) + (o.dy || 0), y, 0, -a, 0, o.s || 1), c: null, ao: o.ao || 0, x, y, h: 0, ...o.x }; if (q.ao) q.sm = this.ombre(x, y, q.ao); if (!this.fixed.has(k)) this.fixed.set(k, []); this.fixed.get(k).push(q); return q; }
  ombre(x, y, r) { return this.incline(x, y, 0, r, 1, r, 0.06).elements; }
  mobilier() {
    const { T, scene, M } = this, V = T.PLATE; for (const n of T.nains) { const o = this.poser('nain|' + (n.n % 4), n.x, n.y, n.a, { s: 1.25, ao: 0.9 }); o.off = this.vus.has(n.n); this.nains[n.n] = o; }
    for (const r of T.radars) { const c = r.w + 1.7, s = T.bord(r.x - Math.sin(r.a) * c, r.y + Math.cos(r.a) * c) > 0.5 ? 1 : -1; this.poser('radar|0', r.x - Math.sin(r.a) * c * s, r.y + Math.cos(r.a) * c * s, r.a, { ao: 0.9 }); this.annonce(r.i, 11, 0); }
    for (const s of T.sauts) { this.poser('tremplin|0', s.x, s.y, s.a, { m: this.incline(s.x, s.y, s.a, 1, 1, s.w, 0.02) }); this.annonce(s.i, 10, 1, Math.cos(s.a) * T.tx[s.i] + Math.sin(s.a) * T.ty[s.i] > 0 ? 1 : -1); }
    for (const g of T.glisses) { this.annonce(g.i0, 1, 2, 1); this.annonce(g.i1, 1, 2, -1); }
    for (const e of T.A) if (e.t === 'g') { this.annonce(e.o + 9, 0, 3, 1); this.annonce(e.o + e.n - 10, 0, 3, -1); } for (const e of T.A) if (e.t === 'n') for (const [k, d] of [[18, 1], [e.n - 19, -1]]) if (e.n > 60) this.annonce(e.o + k, 0, 4, d);
    // grande roue, pales, faisceau du phare
    this.manege = []; for (const L of T.fixes.values()) for (const o of L) { const h = T.alt(o.x, o.y); if (o.t === 'roue') { const g = new THREE.Group(); for (const [q, k] of grandeRoue()) { const m = new THREE.Mesh(this.keep(q), M[k]); m.castShadow = true; g.add(m); } const na = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Mesh((this.nac ||= [0, 1, 2, 3].map((v) => this.keep(nacelle(v))))[i % 4], M.metal); m.castShadow = true; g.add(m); return m; }), G = new THREE.Group(); g.position.y = 17.5; G.add(g); G.position.set(o.x, h, o.y); G.rotation.y = -o.a; scene.add(G); this.manege.push({ o, G, g, na }); this.glow(o.x, o.y, 30, '#ff9ad0', 0.7); }
      else if (o.t === 'eolienne') { const m = new THREE.Mesh((this.palesG ||= this.keep(pales())), M.vc); m.castShadow = true; const G = new THREE.Group(); m.position.set(1.7, 28.2, 0); G.add(m); G.position.set(o.x, h, o.y); G.rotation.y = -o.a; scene.add(G); this.manege.push({ o, G, p: m }); }
      else if (o.t === 'phare') { const g = this.keep(new THREE.CylinderGeometry(7, 0.5, 80, 24, 1, true)); g.translate(0, 40, 0); g.rotateZ(-Math.PI / 2); const m = this.keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.9, 0.62), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), q = new THREE.Mesh(g, m); q.position.set(o.x, h + 24, o.y); q.frustumCulled = false; scene.add(q); this.faisceau = q; } }
  }
  // un panneau planté à droite, `n` points avant l'indice i ; des deux côtés si le sens n'est pas donné
  annonce(i, n, v, sens = 0) { const { T } = this, e = T.A[T.ed[i]]; for (const d of sens ? [sens] : [1, -1]) { const j = clamp(i - n * d, e.o + 2, e.o + e.n - 3), o = (T.hw[j] + 1.5) * d, x = T.px[j] - T.ty[j] * o, y = T.py[j] + T.tx[j] * o; if (T.bord(x, y) < 0.8) continue; this.poser('panneau|' + v, x, y, Math.atan2(-T.ty[j] * d, -T.tx[j] * d), { ao: 0.6 }); } }
  cell(cx, cy) {
    const k = cx * 65536 + cy; let c = this.cells.get(k); if (c) return c; const { T, th } = this; c = (this.fixed.get(k) || []).slice(); for (const o of T.cell(cx, cy)) {
      const H = o.z ?? T.alt(o.x, o.y), t = o.t + '|' + (o.v || 0); let m, col = null, ao = 0; if (o.t === 'bldg' || o.t === 'hangar') { m = mat(o.x, H - 1.2, o.y, 0, -o.a, 0, o.sx, o.sy + 1.2, o.sz); col = o.t === 'bldg' ? th.city.wall[o.col % 7] : HANGARS[o.col % 4]; }
      else if (o.t === 'roofkit') m = mat(o.x, H + o.h, o.y, 0, -o.a, 0, o.s); else { m = mat(o.x, H - (o.r > 4 ? 0.4 : 0.03), o.y, 0, -o.a, 0, o.s); ao = o.r ? Math.min(12, Math.max(o.r * 2.2, o.s * (TAILLE[o.t] || 1.2))) : TAILLE[o.t] ? o.s * TAILLE[o.t] : 0; }
      c.push({ t, m, c: col, ao, sm: ao ? this.ombre(o.x, o.y, ao) : null, x: o.x, y: o.y, h: H }); }
    this.cells.set(k, c); if (this.cells.size > 700) this.cells.delete(this.cells.keys().next().value); return c;
  }
  makePools() { const types = new Set(['shadow|0', ...this.T.genres]); for (const L of this.fixed.values()) for (const o of L) types.add(o.t); for (const t of types) this.pool(t, 40); for (const q of this.pools.get('shadow|0').parts) q.renderOrder = 4; }
  trouver(n) { this.vus.add(n); const o = this.nains[n]; if (o) { o.off = true; this.fx0 = 1e9; } }
  oublier(S) { this.vus = new Set(S); this.nains.forEach((o, n) => { if (o) o.off = this.vus.has(n); }); this.fx0 = 1e9; }

  tile(ti, tj, st, m) {
    const { T } = this, X0 = ti * TILE, Y0 = tj * TILE, s = m + 3, h = new Float32Array(s * s), n = m + 1, P = new Float32Array(n * n * 3), N = new Float32Array(n * n * 3), A = new Uint8Array(n * n * 4), B = new Uint8Array(n * n * 4), Z = new Array(7); for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) h[j * s + i] = T.alt(X0 + (i - 1) * st, Y0 + (j - 1) * st);
    let k = 0, q = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3, q += 4) { const c = (j + 1) * s + i + 1, x = X0 + i * st, y = Y0 + j * st, gx = (h[c + 1] - h[c - 1]) / (2 * st), gz = (h[c + s] - h[c - s]) / (2 * st), l = Math.hypot(gx, 1, gz), b = T.bord(x, y); P[k] = x; P[k + 1] = h[c] - (b < 1.4 ? 0.13 * smooth(1.4, 0, b) : 0); P[k + 2] = y; N[k] = -gx / l; N[k + 1] = 1 / l; N[k + 2] = -gz / l;
      T.zones(x, y, Z); const t = T.terre(x, y), g = smooth(14, 7, t) * (1 - Z[1] * 0.35), gl = smooth(-0.015, 0.05, T.lac(x, y)), r = (1 - g) * (1 - gl) * 255; A[q] = (Z[0] + Z[6] * 0.75) * r; A[q + 1] = (Z[2] + Z[6] * 0.25) * r; A[q + 2] = Z[1] * r; A[q + 3] = Z[3] * r; B[q] = Z[4] * r; B[q + 1] = Z[5] * r; B[q + 2] = g * (1 - gl) * 255; B[q + 3] = gl * 255; }
    if (!this.tileI) { const I = []; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const a = j * n + i, b = a + 1, c = a + n, e = c + 1; I.push(a, c, b, b, c, e); } this.tileI = new THREE.Uint16BufferAttribute(I, 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aW1', new THREE.BufferAttribute(A, 4, true)); g.setAttribute('aW2', new THREE.BufferAttribute(B, 4, true)); g.setIndex(this.tileI); const o = new THREE.Mesh(g, this.M.terrain); o.receiveShadow = true; this.scene.add(o); return o;
  }
  update(dt, focus) {
    super.update(dt, focus); const t = this.time; this.M.balise.color.copy(this.balC).multiplyScalar(0.5 + 5 * smooth(0.55, 0.8, Math.sin(t * 2.4) * 0.5 + 0.5));
    for (const q of this.manege) { q.G.visible = Math.hypot(q.o.x - focus.x, q.o.y - focus.z) < 175; if (!q.G.visible) continue; if (q.p) q.p.rotation.x = t * 1.1 + q.o.x; else { q.g.rotation.z = t * 0.13; q.na.forEach((m, i) => { const a = (i / 16) * 6.28319; m.position.set(Math.cos(a) * 13.2, Math.sin(a) * 13.2, 0); m.rotation.z = -t * 0.13; }); } }
    if (this.faisceau) { const f = this.faisceau, n = this.nk; f.visible = n > 0.1 && Math.hypot(f.position.x - focus.x, f.position.z - focus.z) < 220; f.rotation.y = t * 0.7; f.material.opacity = 0.17 * n; }
  }
}
// rayon de la tache d'ombre posée sous chaque genre d'objet
const TAILLE = { pine: 2.3, tree: 3, bush: 1.3, rock: 2, rocks: 1.4, logs: 3, cactus: 1.1, palm: 2, hay: 1.8, pile: 3.6, container: 3.6, tank: 5.6, barrel: 1, crate: 1.2, cabane: 4, boutique: 0, portique: 0, lamp: 0.7, chalet: 6 };

// panneaux de signalisation : radar, tremplin, virages, verglas, vitesse, inconnu
function dessin(g, i, S) {
  const y = i * S, c = S / 2; g.save(); g.translate(c, y + c); g.lineJoin = 'round'; const tri = () => { g.beginPath(); g.moveTo(0, -80); g.lineTo(86, 70); g.lineTo(-86, 70); g.closePath(); }, los = () => { g.beginPath(); g.moveTo(0, -88); g.lineTo(88, 0); g.lineTo(0, 88); g.lineTo(-88, 0); g.closePath(); };
  if (i === 0) { g.fillStyle = '#1f5fa8'; g.beginPath(); g.roundRect(-84, -84, 168, 168, 18); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-52, -34, 78, 58, 8); g.fill(); g.beginPath(); g.moveTo(26, -8); g.lineTo(56, -30); g.lineTo(56, 22); g.closePath(); g.fill(); g.beginPath(); g.arc(-14, -5, 17, 0, 7); g.fillStyle = '#1f5fa8'; g.fill(); }
  else if (i === 1) { los(); g.fillStyle = '#ffc21a'; g.fill(); g.strokeStyle = '#17181b'; g.lineWidth = 9; g.stroke(); g.fillStyle = '#17181b'; g.beginPath(); g.moveTo(-50, 34); g.lineTo(28, 34); g.lineTo(28, -8); g.closePath(); g.fill(); g.lineWidth = 9; g.beginPath(); g.moveTo(14, -26); g.quadraticCurveTo(40, -52, 58, -22); g.stroke(); g.beginPath(); g.moveTo(68, -34); g.lineTo(60, -6); g.lineTo(42, -24); g.fill(); }
  else if (i === 2 || i === 3) { tri(); g.fillStyle = '#fbf6ea'; g.fill(); g.strokeStyle = '#c8281a'; g.lineWidth = 15; g.stroke(); g.strokeStyle = g.fillStyle = '#17181b'; if (i === 2) { g.lineWidth = 9; for (const o of [-15, 15]) { g.beginPath(); g.moveTo(o, 46); g.bezierCurveTo(o - 24, 26, o + 24, 10, o, -14); g.stroke(); } g.fillRect(-20, -26, 40, 13); } else { g.lineWidth = 8; for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI; g.beginPath(); g.moveTo(-Math.cos(a) * 32, 20 - Math.sin(a) * 32); g.lineTo(Math.cos(a) * 32, 20 + Math.sin(a) * 32); g.stroke(); } } }
  else if (i === 4) { g.beginPath(); g.arc(0, 0, 80, 0, 7); g.fillStyle = '#fbf6ea'; g.fill(); g.strokeStyle = '#c8281a'; g.lineWidth = 17; g.stroke(); g.fillStyle = '#17181b'; g.font = '700 70px "FR Texte", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('160', 0, 5); }
  else { g.fillStyle = '#6a4527'; g.beginPath(); g.roundRect(-84, -60, 168, 120, 14); g.fill(); g.fillStyle = '#fbf6ea'; g.font = '700 96px "FR Texte", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 6); }
  g.restore();
}
