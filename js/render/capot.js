// Vue du pilote : la caméra posée au ras du capot, tournée avec la voiture. De si bas on voit l'horizon : un ciel et
// des reliefs dessinés à l'infini prennent la suite du décor, dans les couleurs de l'heure et du temps qu'il fait.
import * as THREE from '../../vendor/three.module.js';
import { clamp, clamp01, damp, angleLerp } from '../util.js';

const P = new THREE.Vector3();
// où poser l'œil : on cherche la hauteur du capot sous un rayon, un peu en avant du pare-brise
function oeil(v) {
  if (v.oeil) return v.oeil; const { u, c } = v, B = new THREE.Box3(), g = v.g, r = new THREE.Raycaster(), inv = new THREE.Matrix4(); g.updateMatrixWorld(true); inv.copy(g.matrixWorld).invert(); const L = []; (u.body || g).traverse((m) => { if (m.isMesh && m.geometry?.attributes?.position && !m.material?.transparent && m !== v.brake) L.push(m); });
  for (const m of L) { m.geometry.computeBoundingBox(); B.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld).applyMatrix4(inv)); } const haut = (x) => { P.set(x, 20, 0).applyMatrix4(g.matrixWorld); r.set(P, new THREE.Vector3(0, -1, 0)); r.far = 60; let y = -1; for (const h of r.intersectObjects(L, false)) { y = h.point.clone().applyMatrix4(inv).y; break; } return y; };
  const Y = Number.isFinite(B.max.y) ? B.max.y : 1.3, l = c.len, X = [0.06, 0.12, 0.18, 0.24, 0.3, 0.36, 0.42].map((k) => [k * l, haut(k * l)]); if (X[6][1] > Y * 0.78) return (v.oeil = { x: l * 0.5 + 0.12, y: Math.max(0.98, Y * 0.66) }); // cabine avancée : le nez sur le pare-brise
  // plus l'œil avance, moins il y a de choses devant lui : on prend le premier endroit d'où le capot ne monte plus
  let b = null; for (let i = 0; i < 4; i++) { const m = Math.max(...X.slice(i).map((q) => q[1])); if (!b || m < b.y - 0.12) b = { x: X[i][0], y: m }; } return (v.oeil = { x: b.x, y: Math.max(b.y + 0.32, 0.98) });
}
export function ciel(V) {
  if (V.ciel && V.cielS === V.world.scene) return V.ciel; if (V.ciel && !V.ciel.userData.vrai) { V.ciel.geometry.dispose(); V.ciel.material.dispose(); } V.cielS = V.world.scene; if (V.world.dome) { V.world.dome.userData.vrai = 1; return (V.ciel = V.world.dome); } const th = V.world.th, e = th.env || {}, table = V.T.table ? 1 : 0;
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { h: { value: new THREE.Color() }, a: { value: new THREE.Color(e.top || '#5b7fa8') }, b: { value: new THREE.Color(e.mid || '#c9d3da') }, s: { value: new THREE.Color(e.sun || '#fff2d8') }, d: { value: new THREE.Vector3(0.5, 0.7, 0.3) }, nuit: { value: 0 }, gris: { value: 0 }, plat: { value: table }, gr: { value: (V.T.seed || 1) % 97 }, mont: { value: V.T.col ? 0 : th.hills?.[0] > 6 || /neige|alp|mont/.test(th.id || '') ? 1 : 0.45 } },
    vertexShader: 'varying vec3 v; void main(){ v = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 v; uniform vec3 h,a,b,s,d; uniform float nuit,gris,plat,gr,mont;
      float H(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float N(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(H(i),H(i+vec2(1.,0.)),f.x),mix(H(i+vec2(0.,1.)),H(i+vec2(1.,1.)),f.x),f.y); }
      float F(vec2 p){ return N(p)*.55 + N(p*2.1+7.)*.28 + N(p*4.3+3.)*.17; }
      void main(){ vec3 n = normalize(v); float y = max(n.y, 0.), an = atan(n.z, n.x); vec2 q = vec2(cos(an), sin(an));
        vec3 k = mix(mix(h, b, smoothstep(.0, .12, y) * (1.-gris*.7)), a, pow(clamp(y*1.25, 0., 1.), .6) * (1.-gris*.75));
        vec2 u = n.xz / (y + .16); float c = smoothstep(.46, .74, F(u*1.35 + gr)) * smoothstep(.02, .2, y); k = mix(k, mix(b, vec3(dot(b, vec3(.33))), .4) * mix(1.06, .7, gris), c * .75);
        float o = max(0., dot(n, normalize(d))); k += s * (pow(o, 900.) * 5. * (1.-gris) + pow(o, 14.) * .22) * (1.-nuit*.75);
        if (nuit > .5) { vec2 g = floor(vec2(an*90., y*110.)); k += step(.9965, H(g)) * smoothstep(.06, .3, y) * (1.-gris) * .8; }
        float z1 = (F(q*3.1 + gr*.7) * .13 - .02) * mont, z2 = (F(q*5.7 + gr) * .075 - .008) * (mont > 0. ? .55 + .45*mont : 0.) - step(mont, 0.);
        vec3 t = mix(h, a * .5, .3); k = mix(k, mix(h, t, .75), smoothstep(-.0015, .0015, z1 - n.y)); k = mix(k, mix(h, t*.72, .85) , smoothstep(-.0015, .0015, z2 - n.y));
        k = mix(h, k, smoothstep(-.004, .018, n.y)); gl_FragColor = vec4(mix(k, h, plat), 1.); }` });
  const M = (V.ciel = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), m)); M.frustumCulled = false; M.renderOrder = -20; M.onBeforeRender = () => { const w = V.world, U = m.uniforms, f = w.scene.fog; U.h.value.copy(f.color); w.sun?.position && U.d.value.copy(w.sun.position).sub(w.sun.target?.position || P.set(0, 0, 0)); U.nuit.value = clamp01(w.nk || 0); U.gris.value = clamp01(Math.max(V.vi?.flou || 0, V.race.wet || 0, w.th.wet ? 0.7 : 0)); if (w.sky0?.e) { U.a.value.set(w.sky0.e.top); U.b.value.set(w.sky0.e.mid); } }; V.world.scene.add(M); return M;
}
export function quitter(V) { V.capot = false; V.mode3 = false; V.cam.near = 2; V.cam.fov = 34; V.cam.updateProjectionMatrix(); V.hh = V.lx = undefined; if (V.ciel) V.ciel.visible = false; }
export function capot(V, dt, v) {
  const { cam } = V, c = v.c, o = oeil(v), sp = clamp01(Math.abs(c.vf) / 60), base = cam.aspect < 1 ? 82 : 60; if (!V.capot) { V.capot = true; V.mode3 = true; V.large = V.haut = false; V.yw = v.a; V.cfov = base; V.tr = 0; cam.near = 0.12; }
  ciel(V).visible = true; V.zf = 1; V.intro = Math.max(0, V.intro - dt / 1.6); const e = V.intro ** 2 * (3 - 2 * V.intro);
  // la tête suit la voiture avec un rien de retard, et regarde où pointent les roues
  V.yw = angleLerp(V.yw, v.a + clamp(c.w * 0.1, -0.13, 0.13), 1 - Math.exp(-13 * dt)); const f0 = base + 9 * sp + (c.boosting ? 6 : 0) + e * 16; V.cfov = damp(V.cfov ?? f0, f0, 4, dt); if (Math.abs(cam.fov - V.cfov) > 0.02 || cam.near !== 0.12) { cam.near = 0.12; cam.fov = V.cfov; cam.updateProjectionMatrix(); }
  const k = V.shake ** 2 * 0.22 + (sp > 0.5 ? (sp - 0.5) * 0.012 : 0) + (c.surf === 1 && Math.abs(c.vf) > 4 ? 0.012 : 0), t = V.time, dy = (Math.sin(t * 53 + 2) + 0.6 * Math.sin(t * 91)) * k; V.tr = damp(V.tr || 0, clamp(c.w * c.vf * 0.0016, -0.09, 0.09), 6, dt);
  const dx = Math.cos(V.yw), dz = Math.sin(V.yw), pen = -(v.g.rotation.z || 0); P.set(o.x, o.y, 0); v.g.updateMatrixWorld(); v.g.localToWorld(P); cam.position.set(P.x - dx * e * 5, P.y + dy + e * 2.6, P.z - dz * e * 5); const h = 0.075 + 0.02 * sp + pen * 0.85; cam.up.set(-dz * Math.sin(V.tr), Math.cos(V.tr), dx * Math.sin(V.tr)); cam.lookAt(cam.position.x + dx, cam.position.y - h + dy * 0.4, cam.position.z + dz); V.yaw = -(V.yw + Math.PI / 2);
  // le regard porte loin : on centre le décor chargé devant la voiture
  V.cx = v.x + dx * 62; V.cz = v.z + dz * 62; const f = V.world.scene.fog, q = V.vi?.flou || 0, s = Math.sqrt(q); f.near = 60 + (6 - 60) * s; f.far = 172 + (52 - 172) * s;
}
