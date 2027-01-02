// Post-traitement : rendu HDR anticrénelé, halo lumineux, étalonnage.
import * as THREE from '../../vendor/three.module.js';

const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.q = new THREE.Mesh(g); this.q.frustumCulled = false; this.sc.add(this.q); this.levels = []; this.w = this.h = 0; this.samples = 4; this.bloom = true;
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });
    this.down = mk('varying vec2 u; uniform sampler2D t; uniform vec2 px; uniform float th; void main(){ vec3 c = texture2D(t,u).rgb*4.; c += texture2D(t,u+px*vec2(-1.,-1.)).rgb+texture2D(t,u+px*vec2(1.,-1.)).rgb+texture2D(t,u+px*vec2(-1.,1.)).rgb+texture2D(t,u+px*vec2(1.,1.)).rgb; c = min(c/8., vec3(14.)); if(th>0.){ float l = max(c.r,max(c.g,c.b)); c *= smoothstep(th, th*2.1, l); } gl_FragColor = vec4(c,1.); }', { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.up = mk('varying vec2 u; uniform sampler2D t, b; uniform vec2 px; uniform float k; void main(){ vec3 c = texture2D(t,u+px*vec2(-1.,0.)).rgb+texture2D(t,u+px*vec2(1.,0.)).rgb+texture2D(t,u+px*vec2(0.,1.)).rgb+texture2D(t,u+px*vec2(0.,-1.)).rgb; c = c*2. + texture2D(t,u+px).rgb+texture2D(t,u-px).rgb+texture2D(t,u+px*vec2(1.,-1.)).rgb+texture2D(t,u+px*vec2(-1.,1.)).rgb; gl_FragColor = vec4(texture2D(b,u).rgb + c/12.*k, 1.); }', { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    // ombre des creux : profondeur relue à mi-définition, douze directions en spirale, puis un flou qui respecte les contours
    this.ao1 = mk(`varying vec2 u; uniform sampler2D d; uniform vec2 px; uniform vec4 pr; uniform float ra;
      float z(vec2 p){ float q = texture2D(d,p).r; return pr.z*pr.w/(pr.w-q*(pr.w-pr.z)); } vec3 P(vec2 p){ float k = z(p); return vec3((p*2.-1.)*pr.xy*k, k); }
      void main(){ float z0 = z(u); if (z0 > 140.) { gl_FragColor = vec4(1., min(z0/200.,1.), 0., 1.); return; } vec3 p = P(u), a = P(u+vec2(px.x,0.))-p, b = p-P(u-vec2(px.x,0.)), c = P(u+vec2(0.,px.y))-p, e = p-P(u-vec2(0.,px.y)); vec3 n = normalize(cross(abs(a.z)<abs(b.z)?a:b, abs(c.z)<abs(e.z)?c:e)); if (dot(n,p) > 0.) n = -n;
        vec2 f = mod(gl_FragCoord.xy,4.); float an = fract(dot(f,vec2(.0625*1.,.25)) + f.x*.3125)*6.2831853, o = 0., R = ra*(1.+z0*.02); vec2 k = R/(pr.xy*2.*z0); k = min(k, vec2(.16));
        for (int i = 0; i < 12; i++) { float q = (float(i)+.5)/12., g = an + float(i)*2.3999632; vec2 s = u+vec2(cos(g),sin(g))*sqrt(q)*k; if (min(min(s.x,s.y),min(1.-s.x,1.-s.y)) < px.x*2.) continue; vec3 v = P(s)-p; float l = dot(v,v); o += max(0., dot(v,n)-.02-z0*.0016)/(l+.02)*max(0.,1.-l/(R*R*1.6)); }
        gl_FragColor = vec4(mix(clamp(1.-o*ra*.3,0.,1.),1.,smoothstep(70.,140.,z0)), min(z0/200.,1.), 0., 1.); }`, { d: { value: null }, px: { value: new THREE.Vector2() }, pr: { value: new THREE.Vector4() }, ra: { value: 0.9 } });
    this.ao2 = mk('varying vec2 u; uniform sampler2D t; uniform vec2 px; void main(){ vec2 c = texture2D(t,u).rg; float s = 0., w = 0.; for (int i = -2; i < 2; i++) for (int j = -2; j < 2; j++) { vec2 q = texture2D(t, u+(vec2(float(i),float(j))+.5)*px).rg; float k = max(.001, 1.-abs(q.g-c.g)/(c.g*.04+.0008)); s += q.r*k; w += k; } gl_FragColor = vec4(s/w,c.g,0.,1.); }', { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.fin = mk(`varying vec2 u; uniform sampler2D t, b, oc; uniform float oa, ex, bl, vg, hurt, ab, fl, tm, asp; uniform vec3 gr; uniform float tete, so, vk, mi, film, vr; uniform mat3 vi;
      vec3 aces(vec3 c){ const mat3 A = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777); const mat3 B = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c = A*c; vec3 a = c*(c+.0245786)-.000090537, d = c*(.983729*c+.432951)+.238081; return clamp(B*(a/d),0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
      float ha(float x){ return fract(sin(x*127.1)*43758.5453); }
      vec3 vieux(vec3 c, vec2 q, float r){ float T = floor(tm*18.), n = h(floor(q*vec2(420.*asp,420.))+tm), l = dot(c, vec3(.3,.59,.11));
        if (film < 1.5) { l = clamp((l-.04)*1.12, 0., 1.); vec3 s = mix(vec3(.10,.065,.035), vec3(1.02,.92,.72), smoothstep(0., 1., l)); s *= .94 + .1*ha(T); float x = abs(q.x - ha(T*1.7)); s += step(x, .0007)*.22*step(.45, ha(T+3.)); vec2 g = (q-vec2(ha(T*2.3), ha(T*3.1)))*vec2(asp,1.); s *= 1. - .75*step(length(g), .0035+.006*ha(T*5.)); s *= 1.-smoothstep(.2,.62,r)*.85; return s + (n-.5)*.09; }
        if (film < 2.5) { l = pow(clamp((l-.03)*1.16, 0., 1.), 1.06); vec3 s = mix(vec3(.02), vec3(.96,.97,.98), smoothstep(0., 1., l)); s *= .97 + .05*ha(T); s += step(abs(q.x - ha(floor(tm*6.))), .0005)*.12*step(.7, ha(T+9.)); s *= 1.-smoothstep(.24,.75,r)*.6; return s + (n-.5)*.1; }
        c = mix(vec3(l), c, 1.28)*vec3(1.06,1.,.95); c = c*.93+.045; c *= .94 + .06*sin(q.y*900.); float b = smoothstep(.992, 1., sin(q.y*3.1 - tm*2.3)); return c + b*.05 + (n-.5)*.06; }
      void main(){ vec2 p = mix(u, 1.-u, tete), d = p-.5; if (film > 2.5) p.x += (ha(floor(p.y*240.)+floor(tm*30.))-.5)*.0011 + step(p.y, .035)*sin(p.y*260.+tm*40.)*.012; float r = dot(d*vec2(min(asp,1.6),1.), d*vec2(min(asp,1.6),1.)); vec3 c;
        if (film > 2.5) { vec3 a = texture2D(t,p).rgb, b1 = texture2D(t,p-vec2(.0024,0.)).rgb, b2 = texture2D(t,p+vec2(.0024,0.)).rgb; float y = dot(a, vec3(.3,.59,.11)); vec3 m = (b1+b2+a)/3.; c = m + (y - dot(m, vec3(.3,.59,.11))); c = max(c, 0.); } else if (ab > .002) { vec2 o = d*ab*(.4+r*2.); c = vec3(texture2D(t,p-o).r, texture2D(t,p-o*.45).g, texture2D(t,p+o*.35).b); c = mix(c, texture2D(t,p-o*1.8).rgb, .3); } else c = texture2D(t,p).rgb;
        if (mi > .0) { float f = smoothstep(.2, .5, abs(d.y+.02))*mi; if (f > .02) { vec2 e = vec2(.0052/max(asp,.6), .0052)*f; vec3 s = c*2.; float w = 2.; for (int i = 0; i < 10; i++) { float a = float(i)*2.4, q = sqrt(float(i)+.6)*.55; s += min(texture2D(t, p + vec2(cos(a), sin(a))*e*q).rgb, vec3(6.)); w += 1.; } c = s/w; } c = mix(vec3(dot(c, vec3(.3,.59,.11))), c, 1.1); }
        if (oa > .01) c *= mix(1., texture2D(oc,p).r, oa*(1.-.6*smoothstep(.6,2.,dot(c,vec3(.33)))));
        c += texture2D(b,p).rgb*bl; c *= ex*gr; c = aces(c*1.12); c = pow(c, vec3(1./2.2));
        float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l), c, mix(1.1,1.02,vr)); c = mix(c, c*c*(3.-2.*c), mix(.22,.06,vr));
        if (so > .5) { float y = dot(c, vec3(.3,.59,.11)) + .004, z = pow(y, .6); c = mix(c*(z/y), c + (z - y), .3); c = mix(vec3(z), c, 1.15); c = clamp(c, 0., 1.); c = mix(c, c*c*(3.-2.*c), .45); } if (vk > .5) c = pow(clamp(vi*pow(c, vec3(2.2)), 0., 1.), vec3(1./2.2));
        if (film > .5) c = vieux(c, p, r); c *= 1. - vg*smoothstep(.16,.95,r)*(1.-so); c = mix(c, vec3(.72,.05,.02)*(l*.6+.25), hurt*smoothstep(.08,.6,r)); c += fl; c += (h(u*vec2(917.,613.)+tm)-.5)*.022*(1.-so)*(1.-.7*vr); gl_FragColor = vec4(c,1.); }`,
      { t: { value: null }, b: { value: null }, oc: { value: null }, oa: { value: 0 }, ex: { value: 1 }, bl: { value: 0.55 }, vg: { value: 0.5 }, hurt: { value: 0 }, ab: { value: 0 }, fl: { value: 0 }, tm: { value: 0 }, asp: { value: 1.7 }, tete: { value: 0 }, so: { value: 0 }, vk: { value: 0 }, mi: { value: 0 }, film: { value: 0 }, vr: { value: 0 }, vi: { value: new THREE.Matrix3() }, gr: { value: new THREE.Vector3(1, 1, 1) } });
  }
  set(samples, bloom) { if (samples !== this.samples || bloom !== this.bloom) { this.samples = samples; this.bloom = bloom; this.w = 0; } }
  size(w, h) {
    if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.free();
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(w, h, { ...o, samples: this.samples, depthBuffer: true });
    if (this.ao) { this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.oc = [0, 1].map(() => new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false })); }
    this.levels = []; let a = w, b = h; for (let i = 0; i < 6 && Math.min(a, b) > 12; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.levels.push([new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false }), new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })]); }
  }
  free() { this.main?.depthTexture?.dispose(); this.main?.dispose(); this.oc?.forEach((t) => t.dispose()); this.oc = null; for (const l of this.levels) { l[0].dispose(); l[1].dispose(); } this.levels = []; }
  pass(m, rt) { this.q.material = m; this.r.setRenderTarget(rt); this.r.render(this.sc, this.cam); }
  render(scene, camera, o = {}) {
    if (!!o.ao !== !!this.ao) { this.ao = !!o.ao; this.w = 0; } const r = this.r, v = r.getDrawingBufferSize(new THREE.Vector2()), R = o.vue, X = R && [Math.round(v.x * R[0]), Math.round(v.y * (1 - R[1] - R[3])), 0, 0]; if (R) { X[2] = Math.round(v.x * (R[0] + R[2])) - X[0]; X[3] = Math.round(v.y * (1 - R[1])) - X[1]; v.set(Math.ceil(v.x * R[2]), Math.ceil(v.y * R[3])); } this.size(v.x, v.y);
    r.setRenderTarget(this.main); r.render(scene, camera); const info = { calls: r.info.render.calls, tris: r.info.render.triangles };
    const F = this.fin.uniforms, L = this.levels; F.b.value = null; F.oa.value = 0;
    if (this.ao && this.oc && camera.isPerspectiveCamera) { const A = this.ao1.uniforms, B = this.ao2.uniforms, [a, b] = this.oc, e = camera.projectionMatrix.elements; A.d.value = this.main.depthTexture; A.px.value.set(1 / a.width, 1 / a.height); A.pr.value.set(1 / e[0], 1 / e[5], camera.near, camera.far); this.pass(this.ao1, a); B.t.value = a.texture; B.px.value.copy(A.px.value); this.pass(this.ao2, b); F.oc.value = b.texture; F.oa.value = o.ao; }
    if (this.bloom && L.length) {
      let src = this.main.texture, w = this.w, h = this.h; const D = this.down.uniforms, U = this.up.uniforms;
      L.forEach((l, i) => { D.t.value = src; D.px.value.set(1 / w, 1 / h); D.th.value = i ? 0 : o.threshold ?? 0.95; this.pass(this.down, l[0]); src = l[0].texture; w = l[0].width; h = l[0].height; });
      for (let i = L.length - 2; i >= 0; i--) { U.t.value = src; U.b.value = L[i][0].texture; const s = L[i + 1][0]; U.px.value.set(1 / s.width, 1 / s.height); U.k.value = 0.92; this.pass(this.up, L[i][1]); src = L[i][1].texture; }
      F.b.value = src; F.bl.value = o.bloom ?? 0.3;
    } else F.bl.value = 0;
    F.t.value = this.main.texture; F.ex.value = o.exposure ?? 1; F.vg.value = o.vignette ?? 0.45; F.hurt.value = o.hurt || 0; F.ab.value = o.aberr || 0; F.fl.value = o.flash || 0; F.tm.value = (performance.now() % 1000) / 1000; F.asp.value = v.x / v.y; F.gr.value.set(...(o.grade || [1, 1, 1]));
    F.tete.value = o.tete ? 1 : 0; F.mi.value = o.mini || 0; F.vr.value = o.vrai || 0; F.film.value = o.film || 0; F.so.value = this.jour ? 1 : 0; F.vk.value = this.vision ? 1 : 0; if (this.vision) F.vi.value.set(...this.vision); if (!R) { this.pass(this.fin, null); return info; }
    const p = r.getPixelRatio(), W = r.domElement; r.setViewport(X[0] / p, X[1] / p, X[2] / p, X[3] / p); r.setScissor(X[0] / p, X[1] / p, X[2] / p, X[3] / p); r.setScissorTest(true); this.pass(this.fin, null); r.setScissorTest(false); r.setViewport(0, 0, W.width / p, W.height / p); return info;
  }
}
