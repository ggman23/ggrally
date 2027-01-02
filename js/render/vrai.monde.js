// Rendu réaliste : le public, les tribunes et les façades. Des silhouettes aux habits de tous les jours, des immeubles aux vitres
// qui reflètent le ciel. Mêmes places et mêmes dimensions que dans l'autre rendu.
import * as THREE from '../../vendor/three.module.js';
import { rng } from '../util.js';
import { lit } from './lit.js';
import { Mesher, mat } from './geom.js';
import { palm, acacia, vigne, matierePalme } from './vrai.palmes.js';

const HABITS = ['#dcdad4', '#c9c6bf', '#23262b', '#2b3242', '#3a4660', '#4d5866', '#7b2a24', '#8a8f94', '#54452f', '#6b6a55', '#a79a84', '#31403a', '#b8b2a6', '#1c1d20', '#993a2b', '#47607e', '#c7a34a'], BAS = ['#22262f', '#2d3646', '#3b3a38', '#504a40', '#191a1c'], PEAUX = ['#c99a78', '#b98562', '#8d5f43', '#d6ab8c', '#6d4631'], CHEVEUX = ['#1d1713', '#3a2a1e', '#6a4e33', '#8f7248', '#2a2522', '#8d8a86'];
// un tronc à cinq pans, large aux épaules, aux arêtes adoucies
const tronc = (() => { const P = [], N = [], I = [], n = 6, E = [[0, 0.135, 0.1], [0.3, 0.145, 0.105], [0.5, 0.215, 0.11], [0.57, 0.1, 0.075]]; E.forEach(([y, a, b]) => { for (let j = 0; j <= n; j++) { const t = (j / n) * 6.2832; P.push(Math.cos(t) * a, y, Math.sin(t) * b); N.push(Math.cos(t), y > 0.45 ? 0.7 : 0.1, Math.sin(t)); } }); for (let i = 0; i < E.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g; })();
const tete = (() => { const g = new THREE.IcosahedronGeometry(0.115, 0), P = g.attributes.position, N = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const l = Math.hypot(P.getX(i), P.getY(i), P.getZ(i)); N[i * 3] = P.getX(i) / l; N[i * 3 + 1] = P.getY(i) / l; N[i * 3 + 2] = P.getZ(i) / l; } g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.scale(0.9, 1.15, 1); return g; })(), barre = new THREE.CylinderGeometry(0.05, 0.042, 1, 4, 1, true), jambe = new THREE.CylinderGeometry(0.085, 0.06, 1, 5, 1, true);
// de loin : un buste et une tête, deux losanges
const losange = (w, h) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-w, h * 0.4, 0, 0, 0, 0, w, h * 0.4, 0, 0, h, 0.02], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0.4, 0.9, 0, 0.4, 0.9, 0, 0.4, 0.9, 0, 0.4, 0.9], 3)); return g; }, buste = losange(0.3, 0.72), face = losange(0.13, 0.27);
const R = rng(4127);
// une personne ; `debout` : des jambes, et pour certains les bras levés
function personne(M, x, y, z, a, debout) {
  const k = R.range(0.92, 1.08), c = R.pick(HABITS), h = debout ? 0.86 * k : 0.42, ca = Math.cos(a), sa = Math.sin(a), p = (u, v, w) => [x + u * ca + w * sa, y + v, z - u * sa + w * ca]; M.add(tronc, c, mat(x, y + h, z, 0, a, 0, k)); if (M.loin) { M.loin.add(buste, c, mat(x, y + h, z, 0, a, 0, k)); M.loin.add(face, R() < 0.5 ? '#a97f63' : '#3a2f28', mat(x, y + h + 0.6 * k, z + 0.02, 0, a, 0, k)); } { const [X, Y, Z] = p(0, h + 0.7 * k, 0.015); M.add(tete, R.pick(PEAUX), mat(X, Y, Z, 0, a, 0, k)); if (R() < 0.9) M.add(tete, R() < 0.22 ? R.pick(HABITS) : R.pick(CHEVEUX), mat(...p(0, h + 0.735 * k, -0.02), 0, a + 0.5, 0, k * 1.04, k * 0.9, k)); }
  const leve = R() < (debout ? 0.3 : 0.12), m = R() < 0.35 ? R.pick(PEAUX) : c; for (const s of [-1, 1]) { const [X, Y, Z] = leve ? p(s * 0.27 * k, h + 0.76 * k, 0.03) : p(s * 0.235 * k, h + 0.3 * k, 0.05); M.add(barre, m, mat(X, Y, Z, leve ? 0.1 : -0.25, a, leve ? -s * 0.28 : s * 0.1, k, 0.5 * k, k)); }
  if (debout) { const b = R.pick(BAS); for (const s of [-1, 1]) { const [X, Y, Z] = p(s * 0.085, h * 0.52, 0); M.add(jambe, b, mat(X, Y, Z, 0, a, 0, k, h * 1.05, k)); } } else { const [X, Y, Z] = p(0, h * 0.95, 0.2); M.add(jambe, R.pick(BAS), mat(X, Y, Z, 1.45, a, 0, 1.7 * k, 0.42, k)); }
}
const rang = (M, x0, x1, y, z, p, debout, pas = 0.56) => { for (let x = x0; x < x1; x += pas) if (R() < p) personne(M, x + R.range(-0.08, 0.08), y, z + R.range(-0.06, 0.06), R.range(-0.35, 0.35), debout); };
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// au-delà de cette distance, le public des tribunes n'est plus que des silhouettes
const FOULE = 150;
// un arbre à palmes ou à parasol : entier de près, simplifié plus loin
const PRES = 42;
const arbre = (f) => (v) => { const [a, b] = f(v, false), [c, d] = f(v, true); return [[a, 'ecorce', 0, PRES], [b, 'palme', 0, PRES], [c, 'ecorce', PRES], [d, 'palme', PRES]]; };
// une pile de trois pneus : un profil tourné, moitié moins de facettes que des tores entiers
const pneu = new THREE.LatheGeometry([[0.4, -0.15], [0.5, -0.09], [0.5, 0.09], [0.35, 0.16], [0.2, 0.1]].map((p) => new THREE.Vector2(...p)), 10), pile = (c) => { const M = new Mesher(); for (let i = 0; i < 3; i++) M.add(pneu, i === 1 ? c : '#17171a', mat((i % 2) * 0.04, 0.17 + i * 0.3, 0, 0, i * 0.7)); return [[M.build(), 'vc']]; };
export const MONDE = {
  tyres: () => pile('#cfc9b9'), tyresR: () => pile('#a02a1a'),
  vine() { const [a, b] = vigne(); return [[a, 'ecorce'], [b, 'palme']]; },
  palm: arbre(palm), acacia: arbre(acacia),
  // grande tribune couverte : gradins de béton, sièges, charpente, face vers +z
  gstand() {
    const M = new Mesher(), F = new Mesher(), C = new Mesher(), L = (C.loin = new Mesher()), W = 22; for (let i = 0; i < 8; i++) { M.add(B(W, 0.66, 1.1), '#a5a39c', mat(0, 0.47 + i * 0.66, -i * 1.05)); F.add(B(W - 0.8, 0.07, 0.42), i % 4 === 3 ? '#8d2f27' : '#2f4462', mat(0, 1.16 + i * 0.66, -i * 1.05 + 0.02)); F.add(B(W - 0.8, 0.34, 0.06), i % 4 === 3 ? '#8d2f27' : '#2f4462', mat(0, 1.34 + i * 0.66, -i * 1.05 - 0.22)); rang(C, -W / 2 + 0.7, W / 2 - 0.6, 0.78 + i * 0.66, -i * 1.05 + 0.04, 0.72, R() < 0.12); }
    M.add(B(W + 0.4, 6.6, 0.35), '#8f8d87', mat(0, 3.3, -8.4)); for (const s of [-1, 1]) { const g = new THREE.BufferGeometry(), x = s * (W / 2 + 0.12), P = [[x, 0, 0.6], [x, 1.3, 0.6], [x, 6.4, -8.2], [x, 0, -8.2]]; g.setAttribute('position', new THREE.Float32BufferAttribute((s > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]).flatMap((i) => P[i]), 3)); g.computeVertexNormals(); M.add(g, '#9a9892'); }
    for (let i = 0; i <= 4; i++) { const x = ((i - 2) * W) / 4; F.add(B(0.24, 9.6, 0.24), '#c3c7ca', mat(x, 4.8, -8.1)); F.add(B(0.16, 0.34, 9.4), '#c3c7ca', mat(x, 9.35, -4.1, -0.1)); F.add(B(0.1, 0.1, 5.2), '#c3c7ca', mat(x, 8.2, -6, 0.5)); } F.add(B(W + 1.2, 0.1, 9.8), '#d9dbdc', mat(0, 9.62, -4, -0.1)); F.add(B(W + 1.2, 0.42, 0.1), '#e6e7e6', mat(0, 10.05, 0.84)); F.add(B(W, 0.05, 0.05), '#d5d8dc', mat(0, 1.85, 0.56)); for (let i = 0; i <= 11; i++) F.add(B(0.05, 1.05, 0.05), '#d5d8dc', mat((i - 5.5) * 2, 1.33, 0.56)); M.add(B(W, 0.8, 0.1), '#2a3c58', mat(0, 0.42, 0.62)); return [[M.build(), 'vc'], [F.build(), 'metal'], [C.build(), 'crowd2', 0, FOULE], [L.build(), 'crowd2', FOULE]];
  },
  bleach() {
    const F = new Mesher(), C = new Mesher(), L = (C.loin = new Mesher()), W = 13; for (let i = 0; i < 5; i++) { F.add(B(W, 0.08, 0.86), '#a9adb0', mat(0, 0.7 + i * 0.6, -i * 0.95)); F.add(B(W, 0.05, 0.3), '#8a7250', mat(0, 1.08 + i * 0.6, -i * 0.95 - 0.1)); rang(C, -W / 2 + 0.4, W / 2 - 0.3, 0.72 + i * 0.6, -i * 0.95 - 0.06, 0.66, R() < 0.2); }
    for (let i = 0; i <= 6; i++) { const x = ((i - 3) * W) / 6; F.add(B(0.07, 3.6, 0.07), '#8f9498', mat(x, 1.8, -4.3)); F.add(B(0.07, 0.07, 5.2), '#8f9498', mat(x, 1.75, -2, -0.56)); F.add(B(0.06, 4.8, 0.06), '#8f9498', mat(x, 1.7, -2.3, 0.98)); } F.add(B(W, 0.05, 0.05), '#a9adb0', mat(0, 4.3, -4.3)); return [[F.build(), 'metal'], [C.build(), 'crowd2', 0, FOULE], [L.build(), 'crowd2', FOULE]];
  },
  // un spectateur de petit circuit : le vêtement prend la couleur demandée
  person() { const H = new Mesher(), C = new Mesher(); H.add(tronc, '#ffffff', mat(0, 0.34, 0)); for (const s of [-1, 1]) H.add(barre, '#ffffff', mat(s * 0.24, 0.66, 0.06, -0.3, 0, s * 0.12, 1, 0.5, 1)); C.add(tete, R.pick(PEAUX), mat(0, 1.05, 0.015)); C.add(tete, R.pick(CHEVEUX), mat(0, 1.085, -0.02, 0, 0.5, 0, 1.04, 0.9, 1)); C.add(jambe, R.pick(BAS), mat(0, 0.36, 0.2, 1.45, 0, 0, 1.7, 0.42, 1)); return [[H.build(), 'crowd2'], [C.build(), 'crowd2', 0, 0, 1]]; },
  fans1() { const C = new Mesher(); rang(C, -0.9, 1, 0, 0, 0.8, true, 0.66); return [[C.build(), 'crowd2']]; },
  fans() { const C = new Mesher(); for (let r = 0; r < 3; r++) rang(C, -4.4, 4.4, 0, -r * 0.85, 0.42, true, 0.7); return [[C.build(), 'crowd2']]; },
  public() { const C = new Mesher(); rang(C, -0.8, 1, 0, 0.1, 1, true, 0.72); return [[C.build(), 'crowd2']]; },
  // un commissaire sur son estrade
  marshal() { const M = new Mesher(), C = new Mesher(); M.add(B(1.7, 0.5, 1.4), '#9c9a93', mat(0, 0.25, 0)); for (const x of [-0.8, 0.8]) for (const z of [-0.62, 0.62]) M.add(B(0.06, 2.3, 0.06), '#aeb2b5', mat(x, 1.6, z)); M.add(B(2, 0.06, 1.8), '#e2e2df', mat(0, 2.76, 0)); M.add(B(1.7, 0.55, 0.05), '#d8641a', mat(0, 0.78, 0.66)); personne(C, 0.15, 0.5, 0, 0.2, true); return [[M.build(), 'vc'], [C.build(), 'crowd2']]; },
};

// `w` : le décor. Quelques-uns sautent, la plupart se balancent à peine.
export function habiller(w) {
  const { M, th } = w, std = (o, l) => w.keep(lit(new THREE.MeshStandardMaterial(o), { neige: '', ...l }));
  M.crowd2 = std({ vertexColors: true, roughness: 0.95 }, { grunge: 0.34, ao: 0.5, key: 'vgens', vert: 'float ph = floor(position.x/.56+.5)*1.73 + floor(position.y/.6)*2.9 + instanceMatrix[3].x, qui = step(.86, fract(ph*.377)); transformed.y += max(0., sin(uTime*5.+ph))*.13*qui; transformed.x += sin(uTime*(1.1+fract(ph*.7))+ph)*.02;' });
  M.palme = matierePalme(w); M.ecorce = std({ vertexColors: true, roughness: 0.95 }, { grunge: 0.5, ao: 0.4, key: 'ecorce', color: 'diffuseColor.rgb *= .7+.6*texture2D(uNz, vec2(vWP.x+vWP.z, vWP.y*3.)*.9).r;' });
  if (th.city) M.bld = facade(w, { roof: th.city.roof, neon: !!th.city.neon, tile: !!th.city.tile });
}
// façades : trois familles d'immeubles, tirées au sort pour chacun ; `tile` : rien que des façades anciennes sous des tuiles
export function facade(w, C) {
  const { th } = w, neon = C.neon ? 1 : 0, std = (o, l) => w.keep(lit(new THREE.MeshStandardMaterial(o), { neige: '', ...l })); return std({ vertexColors: true, roughness: 0.9 }, { grunge: 0.12, ao: 0.35, key: 'vbati' + neon + (C.tile ? 't' : ''), uniforms: { uRf: { value: new THREE.Color(C.roof).multiplyScalar(0.8) }, uNi: (w.uNi = { value: th.night > 0.05 ? 1 : 0 }) }, vpars: 'varying vec3 vL, vNl; varying vec2 vSd;', vert: 'vec3 ta = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vL = position*ta; vNl = normal; vSd = vec2(fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.291), ta.y);',
    pars: 'varying vec3 vL, vNl; varying vec2 vSd; uniform vec3 uRf; uniform float uNi; float gV = 0., gR = 0., gB = 0.; float h21(vec2 p){ return fract(sin(dot(p, vec2(12.71,78.23)))*4375.85); } float bande(float a, float b, float x, float w){ return smoothstep(a-w,a+w,x)*smoothstep(b+w,b-w,x); }',
    // trois familles : logements à balcons, bureaux vitrés, façades anciennes aux fenêtres hautes
    color: `if (vNl.y > .5) { float g = texture2D(uNz, vL.xz*.31).g; diffuseColor.rgb = uRf*(.65+.6*g)*(${C.tile ? '.75+.35*abs(sin(vL.z*7.))' : '1.'}); } else {
      vec2 p = vec2((abs(vNl.x) > .5 ? vL.z : vL.x)+vSd.x*37., vL.y); float gen = ${C.tile ? '2.' : 'vSd.x < .42 ? 0. : vSd.x < .74 ? 1. : 2.'}, fh = gen > 1.5 ? 3.3 : 3., bw = gen > 1.5 ? 2.1 : mix(2.2,3.1,fract(vSd.x*7.3)), rdc = step(p.y, 3.5); vec2 sz = rdc > .5 ? vec2(4.1,3.5) : vec2(bw,fh), q = vec2(p.x, rdc > .5 ? p.y : p.y-3.5)/sz, c = floor(q), f = fract(q), w = fwidth(p/sz)*.7+.004; float toit = smoothstep(vSd.y-.9, vSd.y-.8, p.y); gR = h21(c+floor(vSd.x*91.)+rdc*17.); float r2 = h21(c*1.7+3.1), loin = smoothstep(.25,.9,max(w.x,w.y));
      vec4 o = rdc > .5 ? vec4(.08,.92,.04,.78) : gen < .5 ? (r2 > .45 ? vec4(.14,.86,.02,.78) : vec4(.28,.72,.28,.78)) : gen < 1.5 ? vec4(.03,.97,.2,.97) : vec4(.27,.73,.12,.8); gV = bande(o.x,o.y,f.x,w.x)*bande(o.z,o.w,f.y,w.y)*(1.-toit); vec2 i = (f-o.xz)/(o.yw-o.xz), m = abs(i-.5), e = .035/(sz*(o.yw-o.xz)); float ca = max(smoothstep(.5-e.x*1.6-w.x,.5-e.x*1.6,m.x), smoothstep(.5-e.y*1.6-w.y,.5-e.y*1.6,m.y)); ca = max(ca, smoothstep(e.x+w.x,e.x,abs(i.x-(gen < 1.5 && rdc < .5 ? .5 : .333)))*.8)*(1.-loin);
      vec3 mu = diffuseColor.rgb; { float lu = dot(mu, vec3(.3,.59,.11)); mu = mix(vec3(lu), mu, .55); mu *= max(1., .13/max(lu,.01)); } mu *= .84+.3*texture2D(uNz, p*.06).r; float gt = texture2D(uNz, vec2(p.x*.23, p.y*.02)).g; mu *= 1.-.3*smoothstep(.55,.8,gt)*smoothstep(0.,.3,1.-f.y); mu *= 1.-.28*smoothstep(1.6,0.,p.y); if (gen > .5 && gen < 1.5) mu = mix(mu, vec3(.2,.21,.22), .6);
      if (gen > 1.5) { float en = max(bande(o.x-.07,o.y+.07,f.x,w.x)*bande(o.z-.05,o.w+.06,f.y,w.y)-gV, 0.)*(1.-rdc); mu = mix(mu, min(mu*1.35,vec3(.8)), en*(1.-loin)); mu *= 1.+.18*bande(.0,.05,f.y,w.y)*(1.-loin); }
      float da = bande(.9,1.0,f.y,w.y)*(1.-rdc); if (gen < .5) { mu = mix(mu, mu*1.15+.03, da*.7); gB = step(.45,r2)*bande(.0,.32,f.y,w.y)*bande(.04,.96,f.x,w.x)*(1.-rdc)*(1.-toit); } mu *= 1.-.35*bande(.8,.9,f.y,w.y)*step(gen,.5)*step(.45,r2)*(1.-loin); mu *= 1.+.12*toit-.35*bande(vSd.y-1.05,vSd.y-.9,p.y,.03);
      vec3 vi = vec3(.018,.024,.03)*(1.+1.5*gR); if (gR > .62 && rdc < .5) vi = mix(vi, vec3(.34,.32,.28), step(1.-fract(gR*9.7)*.9, i.y)*.8); if (rdc > .5) vi = mix(vi, vec3(.2,.13,.07)*(.4+gR), .5*step(.55,r2)); gV *= 1.-ca; vec3 cad = gen > .5 && gen < 1.5 ? vec3(.05) : mix(vec3(.55), vec3(.09), step(.5,fract(vSd.x*13.))); vec3 k = mix(mu, cad, ca*bande(o.x,o.y,f.x,w.x)*bande(o.z,o.w,f.y,w.y)*(1.-toit)); k = mix(k, vi, gV); k *= 1.-.45*(1.-loin)*gV*smoothstep(.86,1.,i.y);
      if (gB > 0.) { float ba = max(step(.28,f.y), step(.5,fract(p.x*7.))*(1.-smoothstep(.3,.8,w.x*6.))); ba = mix(ba, .62, smoothstep(.2,.7,w.x*6.)); k = mix(k, fract(vSd.x*5.) > .5 ? vec3(.07,.075,.08) : mu*1.1, gB*ba*.9); gV *= 1.-gB*ba; } diffuseColor.rgb = k; gRough = mix(0., -.82, gV*(1.-loin*.35)); }`,
    emissive: `{ float al = step(${neon ? '.48' : '.6'}, fract(gR*7.13+.17)); vec3 te = mix(vec3(1.,.66,.34), ${neon ? 'vec3(.72,.4,1.)' : 'vec3(.8,.88,1.)'}, step(.72, fract(gR*3.7))); totalEmissiveRadiance += uNi*gV*(al*te*(.18+.55*fract(gR*13.)) *step(3.5,vL.y) + step(vL.y,3.5)*step(.45,fract(gR*5.3))*mix(vec3(1.,.74,.44), vec3(.78,.86,1.), step(.6,fract(gR*11.)))*(.05+.3*smoothstep(.4,2.9,vL.y))*(.45+.55*step(.3,fract(((abs(vNl.x) > .5 ? vL.z : vL.x)+gR*9.)*1.7)))*(.5+.5*step(.18,fract(vL.y*1.45)))); ${neon ? 'totalEmissiveRadiance += uNi*(1.-step(.5,vNl.y))*smoothstep(.12,.0,abs(fract(vSd.x*17.)*.6+.35-vL.y/max(vSd.y,1.))*vSd.y*.35)*step(.45,fract(vSd.x*29.))*mix(vec3(1.5,.12,.7), vec3(.08,.9,1.5), step(.5,fract(vSd.x*43.)))*1.2;' : ''} }` });
}
