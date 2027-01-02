// Rendu réaliste : la matière des sols et de la route. Chaque point du sol ne lit que les deux matières qui y dominent,
// mélangées selon leur relief : l'herbe pousse entre les cailloux, la terre mord sur le goudron.
import * as THREE from '../../vendor/three.module.js';
import { lit, VIVRE } from './lit.js';

// 0 goudron fissuré (ou seconde matière de la route), 1 herbe, 2 herbe sèche, 3 sol de forêt, 4 gravier, 5 roche, 6 pelouse rocailleuse, 7 goudron à gros grain
const COMMUN = `uniform highp sampler2DArray uSC, uSN; uniform vec3 uMy[8], uTe[8]; uniform float uWet; vec3 gN = vec3(0.,1.,0.); float gRo = .95, gWet = 0.;
struct Mt { vec3 c; float h; vec2 n; float r, a; };
Mt prendre(int i, vec2 u, vec2 x, vec2 y){ x *= .72; y *= .72; vec4 c = textureGrad(uSC, vec3(u,float(i)), x, y), n = textureGrad(uSN, vec3(u,float(i)), x, y); return Mt(c.rgb/uMy[i]*uTe[i], c.a, n.rg*2.-1., n.b, n.a); }
Mt fondre(Mt a, Mt b, float k){ float ha = a.h+(1.-k)*1.5, hb = b.h+k*1.5, m = max(ha,hb)-.22; ha = max(ha-m,0.)*step(.001,1.-k); hb = max(hb-m,0.)*step(.001,k); float s = hb/max(ha+hb,1e-4); return Mt(mix(a.c,b.c,s), mix(a.h,b.h,s), mix(a.n,b.n,s), mix(a.r,b.r,s), mix(a.a,b.a,s)); }
float alea(vec2 p){ return fract(sin(dot(p, vec2(12.71,78.23)))*4375.85); }
`;
const BRUITS = 'vec3 n1 = texture2D(uNz, p*.0123).rgb, n2 = texture2D(uNz, p*.083).rgb, n3 = texture2D(uNz, p*.37).rgb;';
const FIN = { rough: 'roughnessFactor = clamp(mix(gRo, .05, gWet), .04, 1.);' };
const poser = (m) => { const o = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { o(s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(gN,0.)).xyz);'); }; return m; };

export const SOL = `{ vec2 p = vWP.xz; ${BRUITS} vec3 n0 = texture2D(uNz, p*.0017).rgb, nm = texture2D(uNz, p*.0047+.3).rgb; float D = distance(cameraPosition, vWP), L = smoothstep(70.,420.,D), sl = 1.-clamp(vWN.y,0.,1.);
  float w = (n2.g-.5)*.5+(n3.b-.5)*.24, wf = mix(w, (nm.r-.5)*.4, L), fo = smoothstep(.36,.64,vL.x+wf), sec = clamp(uMo.x*1.5 + (n1.r*.6+n2.g*.3+nm.b*.5-.75)*1.7 + smoothstep(.1,.28,sl)*.3, 0., 1.);
  float ro = max(smoothstep(.36,.64,vL.y+wf), smoothstep(.26,.42,sl+(n3.r-.5)*.16+(nm.r-.5)*.1*L)*(1.-.6*fo)), fa = smoothstep(.13,.42,sl+((n2.b-.5)*.16+(n3.g-.5)*.05)*(1.-L)+(nm.b-.5)*.1*L), W[7]; W[0] = 0.; float r = 1.-ro, pe = smoothstep(.45,.75,nm.g+(n2.r-.5)*.6);
  W[5] = ro*fa; float pr = ro*(1.-fa), p6 = smoothstep(.35,.7, n2.r*.6+n1.b*.5); W[4] = pr*(1.-.75*p6); W[3] = r*fo*(.62+.5*n2.b); W[6] = r*(1.-fo)*pe*.9+r*fo*.3*(1.-n2.b)+pr*p6*.8; W[1] = r*(1.-fo)*(1.-pe)*(1.-sec); W[2] = r*(1.-fo*.8)*(1.-pe*.7)*sec;
  int a = 1, b = 2; float wa = -1., wb = -1.; for (int i = 1; i < 7; i++) { if (W[i] > wa) { b = a; wb = wa; a = i; wa = W[i]; } else if (W[i] > wb) { b = i; wb = W[i]; } }
  vec3 N = normalize(vWN); bool X = abs(N.x) > abs(N.z); vec2 pv = X ? vWP.zy : vWP.xy; pv.x += vWP.y*.11; vec2 dp = dFdx(p), dq = dFdy(p), dv = dFdx(pv), dw = dFdy(pv);
  float ea = a == 5 ? 7.5 : a == 4 ? 2.7 : 3.4, eb = b == 5 ? 7.5 : b == 4 ? 2.7 : 3.4; vec2 ua = (a == 5 ? pv : p)/ea, ub = (b == 5 ? pv : p)/eb; Mt A = prendre(a, ua, (a == 5 ? dv : dp)/ea, (a == 5 ? dw : dq)/ea), B = prendre(b, ub, (b == 5 ? dv : dp)/eb, (b == 5 ? dw : dq)/eb);
  { float e2 = a == 5 ? mix(ea*.27, ea*3.1, step(70.,D)) : ea*5.3; vec2 q = (a == 5 ? pv : p); q = vec2(q.x*.8+q.y*.6, q.y*.8-q.x*.6)/e2; Mt A2 = prendre(a, q, (a == 5 ? dv : dp)/e2, (a == 5 ? dw : dq)/e2); float z = a == 5 ? .5 : .22+.6*smoothstep(14.,110.,D); A.c = mix(A.c, A2.c, z); A.n = mix(A.n, A2.n, .25+.55*smoothstep(20.,120.,D)); A.h = mix(A.h, A2.h, .35); A.a = mix(A.a, A2.a, .4); }
  Mt k = fondre(A, B, wb/max(wa+wb,1e-4)); float fl = max(a == 5 ? 1. : 0., (b == 5 ? 1. : 0.)*step(.5, wb/max(wa+wb,1e-4)*1.2));
  k.c *= mix(.82+.38*n1.g, .8+.42*n0.g, L)*(.9+.2*nm.b); k.c *= mix(vec3(1.), vec3(1.07,.99,.9), (n0.b-.5)*1.4+.3);
  if (L > .01) { vec2 u3 = p/83.; Mt Z = prendre(5, u3, dp/83., dq/83.), Y = prendre(6, u3.yx*2.7, dp.yx/31., dq.yx/31.); float z = dot(Z.c,vec3(.33))/dot(uTe[5],vec3(.33)), y = dot(Y.c,vec3(.33))/dot(uTe[6],vec3(.33)); k.c *= mix(1., mix(y, z, ro)*(.75+.5*Z.a), L*.85); k.n = mix(k.n, Z.n*1.3, L*.8); }
  // strates et coulures sur la roche
  if (ro > .02) { float st = texture2D(uNz, vec2(n1.r*.35, vWP.y*.021+n1.g*.25)).r, co = texture2D(uNz, vec2(pv.x*.09, vWP.y*.006)).g; k.c *= mix(1., (.74+.52*st)*(.8+.4*co), ro*fa*(1.-.6*L)); }
  // au loin, la forêt vue d'en haut
  { float lo = fo*(1.-ro)*smoothstep(uLoin*.72, uLoin*.98, D); float cr = texture2D(uNz, p*.083).r*.55+texture2D(uNz, p.yx*.029).g*.6; k.c = mix(k.c, uFo*(.45+1.1*cr)*(.75+.5*n0.g), lo); k.r = mix(k.r, 1., lo); }
  { vec2 q = vec2(p.x*.94+p.y*.34, p.y*.94-p.x*.34)+(n1.gb-.5)*9., c = floor(q/vec2(46.,30.)); float id = alea(c); k.c = mix(k.c, k.c*mix(vec3(.8,.95,.7), vec3(1.5,1.35,.8), id), smoothstep(.35,.65,vL.w+w)); }
  float ng = smoothstep(uMo.y-16., uMo.y+26., vWP.y+(n2.r-.5)*34.*(1.-L)+(nm.g-.5)*70.*L+(n3.g-.5)*6.-(k.h-.5)*5.)*(1.-.9*smoothstep(.34,.56,sl+(n2.g-.5)*.14)); ng = max(ng, smoothstep(.4,.65,vL.z+w)*(1.-.6*smoothstep(.4,.6,sl)))*uMo.z;
    // neige : croûte striée par le vent, creux bleutés, cailloux et terre qui percent par plaques
    if (ng > .01) { ng *= 1.-.92*(1.-.7*L)*smoothstep(.5,.66, n2.b*.5+n1.r*.3+k.h*.34+sl*.35); vec2 v = vec2(p.x*.92+p.y*.39, (p.y*.92-p.x*.39)*3.4); float st = texture2D(uNz, v*.031).g, s1 = texture2D(uNz, v*.031+vec2(.006,0.)).g-st, s2 = texture2D(uNz, v*.031+vec2(0.,.006)).g-st, gr = texture2D(uNz, v*.19).b;
      k.c = mix(k.c, mix(vec3(.36,.42,.54), vec3(.68,.7,.73), clamp(.1+st*.95+(n1.g-.5)*.7+(gr-.5)*.35, 0., 1.)), ng); k.n = mix(k.n, vec2(s1+(gr-.5)*.12, s2*1.6)*2.6, ng); k.r = mix(k.r, .72, ng); }
  float mo = (1.-.5*smoothstep(900.,4000.,D))*(fl > .5 ? 1.25 : .95); vec3 T = fl > .5 ? (X ? vec3(0.,-k.n.y,k.n.x) : vec3(k.n.x,-k.n.y,0.)) : vec3(k.n.x,0.,-k.n.y); gN = normalize(N + T*mo);
  if (L > .01 && ro > .02) { float e = 9.; vec2 g = vec2(texture2D(uNz,(p+vec2(e,0.))*.0123).g-n1.g, texture2D(uNz,(p+vec2(0.,e))*.0123).g-n1.g); gN = normalize(gN - vec3(g.x,0.,g.y)*.55*L*ro); }
  float ea2 = smoothstep(.46,.54,vM.x)*smoothstep(.94,.975,N.y); k.c = mix(k.c, mix(vec3(.03,.07,.09), vec3(.06,.12,.13), n2.r), ea2); gN = normalize(mix(gN, vec3((n3.r-.5)*.1,1.,(n3.g-.5)*.1), ea2)); gRo = mix(mix(.72,1.,k.r), .06, ea2);
  float pl = uWet*(1.-ea2); gWet = pl*smoothstep(.55,.7, n1.g*.5+n2.r*.4+(.5-k.h)*.4+pl*.12)*(1.-fa); k.c *= mix(1.,.62,pl)*mix(1.,.7,gWet); gN = normalize(mix(gN, vec3(0.,1.,0.), gWet)); gRo = mix(gRo, .6, pl*.5);
  diffuseColor.rgb = k.c*mix(1., k.a, .75); }`;

// la route : goudron, raccommodages, bitume coulé dans les fissures, traces de pneus, peinture usée, bord mangé par le gravier
const ROUTE = `{ vec2 p = vWP.xz; ${BRUITS} float D = distance(cameraPosition, vWP), s = vA.x, o = vA.y, hw = vA.z, e = abs(o)-hw, wl = vB.w-abs(o), d = o-vA.w, mx = clamp(vB.z+(n2.g-.5)*.9*step(.02,vB.z)*step(vB.z,.98),0.,1.), so = mix(uSd.x, uSd.y, mx); vec2 q = vec2(o, s), dx = dFdx(q), dy = dFdy(q), px = dFdx(p), py = dFdy(p);
  vec3 b1 = texture2D(uNz, vec2(s*.0061, o*.028+.2)).rgb, b2 = texture2D(uNz, vec2(s*.043, o*.11)).rgb; Mt k; vec3 N = normalize(vWN); float be = e+(n3.b-.5)*mix(.2,.7,so)+(b2.g-.5)*mix(.3,1.1,so), gd = smoothstep(mix(.16,.45,so),mix(-.02,-.35,so),be), la = 0.; vec2 nr = vec2(0.);
  if (gd > .001) {
    Mt A; if (so < .999) { A = prendre(7, q/2.3, dx/2.3, dy/2.3); { vec2 r = vec2(q.x*.8+q.y*.6, q.y*.8-q.x*.6)/9.7; Mt A2 = prendre(7, r, dx/9.7, dy/9.7); A.c = mix(A.c, A2.c, .45); A.h = mix(A.h, A2.h, .3); }
    float zo = smoothstep(.5,.64, b1.r+(b2.r-.5)*.25); if (zo > .01 && uSd.z < .5) { vec2 r = (q+vec2(0., floor(s/31.)*1.7))/4.2; A = fondre(A, prendre(0, r, dx/4.2, dy/4.2), zo*.8); }
    // plaques refaites
    { float id = floor(s/27.), h = alea(vec2(id, 3.)), h2 = alea(vec2(id, 8.)); vec2 c = vec2((h2-.5)*hw*1.1, (id+.25+.5*h)*27.), m = abs(q-c)-vec2(.7+1.3*h2, 1.6+4.*h); float r = max(m.x,m.y)+(b2.b-.5)*.12; if (h > .58) { float t = smoothstep(.03,-.03,r); A.c *= mix(1., .7+.2*h2, t); A.r = mix(A.r, A.r*.9, t); A.c *= 1.-.55*smoothstep(.07,.02,abs(r)); A.n *= mix(1., .6, t); } }
    // fissures rebouchées au bitume : longues lignes noires et lisses
    { float g = texture2D(uNz, vec2(s*.0115, o*.052)+.37).r, f = max(fwidth(g)*1.3, .0055), l = smoothstep(f, f*.35, abs(g-.5))*smoothstep(.4,.55,b1.b); A.c = mix(A.c, vec3(.012), l*.85); A.r = mix(A.r, .35, l); A.n *= 1.-.8*l; }
    // gomme déposée par les pneus, plus claire au milieu de la voie
    float tr = exp(-pow((abs(d)-.85)/.34,2.))+.6*exp(-pow((abs(abs(o)-hw*.5)-.85)/.42,2.)); A.c *= 1.-.2*tr*(.6+.8*b2.b); A.c *= 1.05-.16*exp(-pow(d/2.1,2.)); A.c *= (.84+.34*n1.r)*(.94+.12*n2.b); A.r *= 1.-.12*tr;
    // peinture : bords blancs, milieu jaune ou blanc
    float us = smoothstep(.16,.5, A.h+(n3.r-.35)*.9+(b2.g-.5)*.5), fx = fwidth(o)*.6, bl = smoothstep(.062+fx,.062-fx*.5,abs(e+.36))*(uJa.y > 1.5 ? step(fract(s/6.5),.46) : uJa.y), ce = uJa.x > 1.5 ? smoothstep(.06+fx,.06-fx*.5,abs(o))*step(fract(s/13.),.24) : uJa.x*smoothstep(.05+fx,.05-fx*.5,abs(abs(o)-.13)); la = max(bl, ce)*mix(.55,1.,us)*min(1., .11/max(fx,.05)); vec3 lc = ce > bl && uJa.x < 1.5 ? vec3(.62,.36,.035) : vec3(.66,.66,.63); A.c = mix(A.c, lc*(.8+.3*A.a), la*.93); A.r = mix(A.r, .55, la); A.n *= 1.-.5*la; }
    // terre, neige ou pavés : pas de peinture, mais des ornières, et des cailloux chassés sur les côtés
    if (so > .001) { float ec = uSd.w > .5 && uSd.w < 1.5 ? 2.2 : 3.1; Mt S = prendre(0, p/ec, px/ec, py/ec); { vec2 r = vec2(p.x*.8+p.y*.6, p.y*.8-p.x*.6)/11.3; Mt S2 = prendre(0, r, px/11.3, py/11.3); float z = uSd.w > .5 && uSd.w < 1.5 ? 0. : .4; S.c = mix(S.c, S2.c, z); S.h = mix(S.h, S2.h, z*.7); S.n = mix(S.n, S2.n, z*.6); }
      float rt = exp(-pow((abs(d)-.88)/.36,2.))+.7*exp(-pow((abs(d+1.9)-.88)/.45,2.))+.5*exp(-pow((abs(d-2.3)-.88)/.5,2.)), do2 = uSd.w > .5 && uSd.w < 1.5 ? .25 : 1.; rt = min(rt,1.)*(.55+.9*n3.g); S.c *= 1.-do2*rt*(uSd.w > 1.5 ? .22 : .3); S.h -= do2*rt*.25; S.n *= 1.-.45*do2*rt; S.r *= 1.-.1*rt; S.c *= (.8+.4*n1.r)*(.9+.2*n2.b); if (so < .999) { A = fondre(A, S, smoothstep(.2,.8,so)); } else A = S; la = 0.; }
    k = A; nr = A.n;
  }
  if (gd < .999) {
    Mt G = prendre(4, p/2.7, px/2.7, py/2.7), H = prendre(vP.z > .55 ? 4 : 2, p.yx/3.4, px.yx/3.4, py.yx/3.4), V = prendre(vP.x > .02 ? 3 : 6, p/3.4, px/3.4, py/3.4); H = fondre(H, V, vP.x > .02 ? smoothstep(.2,.7,vP.x+(n2.g-.5)*.5) : smoothstep(.45,.75, n1.g+(n2.r-.5)*.6)*.8); G = fondre(G, H, smoothstep(.35,1.7, e+(n2.g-.5)*1.3+(n3.b-.5)*.5)); G.c *= .84+.34*n1.g; G.c *= 1.-.35*smoothstep(1.2,0.,wl)*step(-.6,wl);
    if (gd > .001) { float t = smoothstep(.25,.75, gd+(k.h-G.h)*.35); k = Mt(mix(G.c,k.c,t), mix(G.h,k.h,t), mix(G.n*.9,nr,t), mix(G.r,k.r,t), mix(G.a,k.a,t)); gd = t; } else k = G; nr = k.n; }
  // gravillons balayés sur le bord
  if (e > -.9 && gd > .5) { Mt G = prendre(4, p/2.1, px/2.1, py/2.1); float t = smoothstep(.78,.98, G.h*.7+(n2.b-.5)*1.1+smoothstep(-.9,.05,e)*.5)*gd; k.c = mix(k.c, G.c, t*.8); nr = mix(nr, G.n, t); k.r = mix(k.r, G.r, t); }
  vec2 a0 = dFdx(vWP.xz), a1 = dFdy(vWP.xz); float dt = dx.x*dy.y-dy.x*dx.y; vec3 U = vec3((a0*dy.y-a1*dx.y)/(abs(dt) < 1e-9 ? 1e-9 : dt), 0.).xzy; U = normalize(U+vec3(1e-6)); vec3 Vv = normalize(cross(U, N)); Vv *= sign(dot(Vv.xz, (-a0*dy.x+a1*dx.x)*sign(dt))+1e-9); gN = normalize(N + (gd > .5 ? U*nr.x - Vv*nr.y : vec3(nr.x,0.,-nr.y))*(1.-smoothstep(50.,260.,D))*mix(1.,.8,gd)); gRo = mix(.97, mix(.66,.95,k.r), gd);
  float gGd = uGuide*gd*smoothstep(.42,.3,abs(d))*step(.35, fract(s/3.6)); diffuseColor.rgb = k.c*mix(1., k.a, .7);
  { vec4 kk = vec4(diffuseColor.rgb, k.h); float pl = uWet; if (uVk > .5) { vec4 V = texture2D(uVi, vec2(s*uVg.x, (o+uVg.y)*uVg.z)); float inn = smoothstep(1.4,.5,e); gE = 0.; vivre(mix(vec4(0.,uWet,V.b,0.), vec4(V.r, max(V.g,uVb), V.ba), inn), kk, 1., n2, n3); gRo = mix(gRo, .97, smoothstep(.2,.6,V.b)*inn); pl = max(gE*inn, uWet*(1.-inn)); }
    float mi = smoothstep(.5,.72, b1.g*.55+n2.r*.35+(.5-k.h)*.5+tr2(d)*.16+pl*.16)*gd; gWet = pl*mi; diffuseColor.rgb = kk.rgb*mix(1.,.5,pl)*mix(1.,.72,gWet); gRo = mix(gRo, .3, pl*.75*gd); gN = normalize(mix(gN, N, max(gWet, pl*.55))); }
  gGu = gGd; }`;

// `w` : le décor ; `P` : les planches ; `J` : réglages du lieu
export function matieres(w, P, J) {
  const U = { uSC: { value: P.c }, uSN: { value: P.n }, uMy: { value: P.moy }, uTe: { value: J.teintes.map((v) => new THREE.Vector3(...v)) }, uWet: w.wet }, M = w.M, std = (o, l) => w.keep(poser(lit(new THREE.MeshStandardMaterial(o), { grunge: 0, ao: 0, neige: '', ...FIN, ...l })));
  const T = w.T, th = w.th, nevé = T.mont.blanc !== undefined ? T.mont.blanc + 4 : T.mont.jeu(th.nev), US = { ...U, uFo: { value: new THREE.Color(...J.foret) }, uMo: { value: new THREE.Vector4(th.sec, Math.min(1e5, nevé), 1, 0) }, uLoin: w.uLoin, uFoc: w.foc }, PARS = COMMUN + 'varying vec4 vL, vM; uniform vec3 uFo; uniform vec4 uMo; uniform float uLoin;';
  const sol = (loin) => std({ roughness: 1 }, { key: 'vsol' + (loin ? 'l' : 'p'), uniforms: US, pars: PARS, color: SOL, vpars: 'attribute vec4 aL, aM; varying vec4 vL, vM;' + (loin ? ' uniform vec4 uFoc; attribute float aB;' : ''), vert: 'vL = aL; vM = aM;' + (loin ? ' transformed.y -= uFoc.w*aB*(1.-smoothstep(uFoc.z*.72, uFoc.z*.98, distance(position.xz, uFoc.xy)));' : '') }); M.terrain = sol(0); M.loin = sol(1);
  const R = w.roadU; M.road = std({ roughness: 0.9 }, { key: 'vroute', uniforms: { ...U, ...w.vieU, uGuide: R.uGuide, uGa: R.uGa, uGb: R.uGb, uJa: { value: new THREE.Vector2(J.axe, J.bords) }, uSd: { value: new THREE.Vector4(...J.route) } }, vpars: 'attribute vec4 aA, aB; attribute vec3 aP; attribute float aG; varying vec4 vA, vB; varying vec3 vP; varying float vGd;', vert: 'vA = aA; vB = aB; vP = aP; vGd = aG;',
    pars: COMMUN + VIVRE + 'varying vec4 vA, vB; varying vec3 vP; varying float vGd; uniform float uGuide; uniform vec3 uGa, uGb; uniform vec2 uJa; uniform vec4 uSd; float gGu = 0.; float tr2(float d){ return exp(-pow((abs(d)-.85)/.4,2.)); }', color: ROUTE, emissive: 'if (gGu > 0.) totalEmissiveRadiance += gGu*mix(uGa, uGb, clamp(vGd,0.,1.))*.5;' });
  // rochers posés sur le sol, vus sous trois plans
  M.rock = std({ roughness: 1 }, { key: 'vroc', uniforms: U, pars: COMMUN, color: `{ vec3 N = normalize(vWN), W = pow(abs(N), vec3(5.)); W /= W.x+W.y+W.z; vec3 q = vWP/3.1; vec2 x1 = dFdx(q.zy), x2 = dFdy(q.zy), y1 = dFdx(q.xz), y2 = dFdy(q.xz), z1 = dFdx(q.xy), z2 = dFdy(q.xy); vec3 c = vec3(0.), T = vec3(0.); float a = 0., r = 0.; if (W.x > .02) { Mt m = prendre(5, q.zy, x1, x2); c += m.c*W.x; T += vec3(0.,-m.n.y,m.n.x)*W.x; a += m.a*W.x; r += m.r*W.x; } if (W.y > .02) { Mt m = prendre(5, q.xz, y1, y2); c += m.c*W.y; T += vec3(m.n.x,0.,-m.n.y)*W.y; a += m.a*W.y; r += m.r*W.y; } if (W.z > .02) { Mt m = prendre(5, q.xy, z1, z2); c += m.c*W.z; T += vec3(m.n.x,-m.n.y,0.)*W.z; a += m.a*W.z; r += m.r*W.z; }
    vec3 g = texture2D(uNz, vWP.xz*.11).rgb; c *= (.8+.4*g.r)*mix(.5,1.,smoothstep(-.1,.7,N.y+g.g*.8)); gN = normalize(N+T*1.1); gRo = mix(.75,1.,r); diffuseColor.rgb = c*mix(1.,a,.8)*mix(1.,.6,uWet); }` });
}
