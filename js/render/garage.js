// Atelier : la voiture du joueur sur plateau tournant, sous les néons.
import { coiffer } from './fete.js';
import { AIR } from './saison.js';
import { buildMonstre } from './monstres.js';
import * as THREE from '../../vendor/three.module.js';
import { damp, rng } from '../util.js';
import { buildCar } from './carmodel.js';
import { makeEnv } from './env.js';
import { lit, setWorldLight, WL } from './lit.js';
import { PROPS } from './props.js';
import { Mesher, mat, torusGeo, enFin } from './geom.js';
import { construireVraie, vraieVoiture } from './vrai.auto.js';
import * as TX from './textures.js';
import { Fx } from './fx.js';

export class Garage {
  constructor(renderer, post, q) {
    this.r = renderer; this.post = post; const s = (this.scene = new THREE.Scene()), R = rng(12); s.background = new THREE.Color('#191512'); s.fog = new THREE.Fog('#191512', 20, 44);
    this.env = makeEnv(renderer, { top: '#3b3630', mid: '#6d5a48', low: '#1c1712', sun: '#ffe9c8', sunI: 2, sunDir: [0.3, 0.9, 0.2], strips: [{ size: [16, 0.6, 2.2], pos: [0, 17, -5], color: '#fff3df', i: 9 }, { size: [16, 0.6, 2.2], pos: [0, 17, 7], color: '#fff3df', i: 9 }, { size: [0.6, 9, 3], pos: [-22, 6, 0], color: '#ff6a3c', i: 4 }, { size: [0.6, 9, 3], pos: [22, 6, 6], color: '#7fd4ff', i: 3 }] }); s.environment = this.env.texture; s.environmentIntensity = 0.75;
    this.cam = new THREE.PerspectiveCamera(30, 1.7, 0.5, 90);
    const key = (this.key = new THREE.SpotLight('#fff0d8', 520, 40, 0.62, 0.6, 1.7)); key.position.set(4, 13, 6); key.castShadow = true; key.shadow.mapSize.set(q.shadow, q.shadow); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.camera.near = 4; key.shadow.camera.far = 26; s.add(key, key.target);
    const a = new THREE.PointLight('#ff6a3c', 90, 26, 1.8); a.position.set(-8, 4, -4); const b = new THREE.PointLight('#6cc8ff', 55, 24, 1.8); b.position.set(9, 3.4, 3); s.add(a, b, new THREE.HemisphereLight('#c9b8a2', '#2a1f18', 0.5));
    const con = TX.ground('concrete'), fl = lit(new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.05 }), { grunge: 0, ao: 0, key: 'gfloor', uniforms: { uG: { value: con } }, pars: 'uniform sampler2D uG;', color: '{ vec2 p = vWP.xz; vec4 g = texture2D(uG, p/7.); float n = texture2D(uNz, p*.05).r, o = smoothstep(.56,.72, texture2D(uNz, p*.11+.4).g*.6+n*.45); diffuseColor.rgb = g.rgb*(.42+.35*n)*mix(1.,.35,o); gRough = -o*.32 + (g.a-.5)*.2; }' });
    const f = new THREE.Mesh(new THREE.PlaneGeometry(70, 60).rotateX(-Math.PI / 2), fl); f.receiveShadow = true; s.add(f);
    const vc = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), { grunge: 0.3, ao: 0.4 }), metal = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4 }), { grunge: 0.4, ao: 0.4 }); const mats = { vc, metal, rock: vc }, add = (g, m) => { const q2 = new THREE.Mesh(g, m); q2.castShadow = q2.receiveShadow = true; s.add(q2); return q2; };
    // plateau
    const T = (this.table = new THREE.Group()), P = new Mesher(); P.cyl(4.1, 4.25, 0.22, '#3b3d41', 0, 0.11, 0, 0, 0, 0, 64); for (let i = 0; i < 48; i++) { const g = (i / 48) * 6.283; P.box(0.36, 0.02, 0.3, i % 2 ? '#1b1c1e' : '#e5a91c', Math.cos(g) * 3.85, 0.23, Math.sin(g) * 3.85, -g + 1.57); } P.add(torusGeo(3.5, 0.03, 5, 64), '#6f7378', mat(0, 0.22, 0, Math.PI / 2)); const tm = new THREE.Mesh(P.build(), metal); tm.receiveShadow = true; tm.castShadow = true; T.add(tm); s.add(T);
    // murs de tôle, établi, étagères
    const W = new Mesher(); for (let i = 0; i < 80; i++) { W.box(0.34, 9, 0.2, i % 2 ? '#6a3f2c' : '#7a4a34', -19.8 + i * 0.5, 4.5, -11.6); } for (let i = 0; i < 48; i++) W.box(0.2, 9, 0.34, i % 2 ? '#4b5359' : '#565f66', -17, 4.5, -12 + i * 0.5); W.box(40, 0.5, 0.4, '#2b2724', 0, 0.25, -11.4); for (const x of [-12, -4, 4, 12]) { W.box(0.5, 9.4, 0.5, '#2f3236', x, 4.7, -11.1); }
    for (const x of [-9.4, 8.6]) { W.box(5.4, 0.18, 1.7, '#7d5836', x, 1.55, -9.9); for (const k of [-1, 1]) for (const z of [-0.6, 0.6]) W.box(0.18, 1.5, 0.18, '#3a3d42', x + k * 2.4, 0.75, -9.9 + z); W.box(5, 2.2, 0.12, '#3d4a4a', x, 4.1, -11.2); for (let i = 0; i < 12; i++) W.box(0.13, R.range(0.6, 1.4), 0.08, R.pick(['#c9ccd1', '#d9280f', '#e5a91c', '#8b8f95']), x - 2.2 + i * 0.4, 4.2, -11.05, 0, 0, R.range(-0.1, 0.1)); for (let i = 0; i < 7; i++) W.box(R.range(0.2, 0.6), R.range(0.2, 0.7), 0.4, R.pick(['#d9280f', '#1f5e86', '#e5a91c', '#5a6236', '#dcd6c8']), x - 2.2 + i * 0.7, 1.9, -9.9 + R.range(-0.4, 0.4), R()); }
    W.box(3, 3.4, 1.2, '#b32a14', 14.5, 1.7, -9.8); for (let i = 0; i < 6; i++) W.box(2.7, 0.42, 0.1, '#cf3a1f', 14.5, 0.5 + i * 0.54, -9.15); for (let i = 0; i < 6; i++) W.box(1.4, 0.06, 0.1, '#dfe2e5', 14.5, 0.6 + i * 0.54, -9.08); add(W.build(), vc);
    const put = (k, v, x, z, r, sc = 1) => { for (const [g, m] of PROPS[k](v)) { const q2 = add(g, mats[m] || vc); q2.position.set(x, 0, z); q2.rotation.y = r; q2.scale.setScalar(sc); } }; for (const [x, z, r] of [[-7.6, -7.4, 0], [-6.4, -8, 1], [-7.1, -6.2, 2], [6, -8, 0.4], [11, -4.5, 0]]) put(R.chance(0.5) ? 'tyres' : 'tyresR', 0, x, z, r, 1.35); put('barrel', 0, 9.6, -6.6, 0, 1.4); put('barrel', 1, 10.8, -7.2, 1, 1.4); put('barrel', 2, -11, -5, 0, 1.4); put('crate', 0, -10.4, -7.4, 0.3, 1.2); put('crate', 0, 11.8, -1.6, 0.6, 1.1); put('cone', 0, -6, -3.6, 0, 1.3); put('cone', 0, 6.4, -3.4, 0, 1.3);
    // enseigne et rampes d'éclairage
    const n = TX.cv(1024, 200), g = n.getContext('2d'); g.fillStyle = '#120d0a'; g.fillRect(0, 0, 1024, 200); g.font = '900 150px "FR Titre", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff4a1c'; g.shadowBlur = 34; g.fillStyle = '#ff5a2c'; g.fillText('GARAGE DU QUAI 9', 512, 108, 960); g.shadowBlur = 0; g.fillStyle = '#ffd9c4'; g.globalAlpha = 0.6; g.fillText('GARAGE DU QUAI 9', 512, 108, 960); const nt = TX.tex(n, { repeat: false }); this.neon = new THREE.MeshBasicMaterial({ map: nt, color: new THREE.Color(1.9, 1.9, 1.9) }); const nm = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 1.86), this.neon); nm.position.set(0, 6.5, -11.2); s.add(nm);
    const tube = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.6, 5) }); for (const z of [-5, 4]) { const t = new THREE.Mesh(new THREE.BoxGeometry(9, 0.12, 0.3), tube); t.position.set(0, 9.6, z); s.add(t); }
    this.fx = new Fx(s, 220, [0.6, 0.55, 0.5]); this.t = 0; this.spin = 0.6; this.vel = 0.22; this.car = null; this.sparkT = 2; this.shift = [0, 0];
  }
  // présente un côté de la voiture ; un geste du joueur reprend la main
  face(a) { this.goal = a; }
  show(car, o, doux = false) { const k = JSON.stringify([car.id, car.pieces, car.tole, o, AIR.porte, !!this.vrai]); if (k === this.key2) return; const first = !this.key2; this.key2 = k; if (this.car) { this.table.remove(this.car); this.car.userData.dispose(); } const boss = car.id.startsWith('boss-'); const fin = (f) => (this.vrai ? enFin(1, f) : f()); /* la même voiture qu'en course : réaliste si ce rendu est choisi */ this.car = this.vrai && !boss && vraieVoiture(car, o) ? construireVraie(car, { ...o, vernis: true }) : fin(() => (boss ? buildMonstre(car, { color: o.color, color2: o.color2 }) : buildCar(car, { ...o, showroom: true }))); if (o.chapeau && !boss) coiffer(this.car, { car, len: car.len, wid: car.wid, isPlayer: true }, o.chapeau); if (this.car.userData.uD) this.car.userData.uD.value = Math.max(o.damage || 0, this.car.userData.usure || 0); if (this.car.userData.uHead) this.car.userData.uHead.value = 0.7; this.car.scale.setScalar(boss ? 0.62 : 1); this.car.position.y = 0.23; this.table.add(this.car); if (!first && !doux) { this.drop = 1; this.fx.sparks(0, 0.8, 0, 24, 9); } }
  drag(dx) { this.goal = null; this.vel = dx * 0.9; this.spin += dx * 0.012; }
  // `shift` décale le sujet pour laisser la place aux panneaux (fractions d'écran)
  update(dt) {
    this.t += dt; WL.uTime.value = this.t; setWorldLight(null, 0, 0, 1, 1, 0); if (this.goal != null) { this.vel = 0; const d = Math.atan2(Math.sin(this.goal - this.spin), Math.cos(this.goal - this.spin)); this.spin += d * Math.min(1, dt * 5); } this.vel = damp(this.vel, this.goal != null ? 0 : 0.22, 1.4, dt); this.spin += this.vel * dt; this.table.rotation.y = this.spin; this.drop = damp(this.drop || 0, 0, 7, dt); if (this.car) this.car.position.y = 0.23 + this.drop * 0.7;
    this.sparkT -= dt; if (this.sparkT < 0) { this.sparkT = 1 + Math.random() * 4; const x = Math.random() < 0.5 ? -9 : 9; this.fx.sparks(x, 1.8, -9.4, 14, 6); } this.neon.color.setScalar(Math.sin(this.t * 31) * Math.sin(this.t * 3.1) > 0.82 ? 0.7 : 1.9); this.fx.update(dt); this.fx.flush();
    const v = this.r.getDrawingBufferSize(new THREE.Vector2()), a = v.x / v.y, c = this.cam; c.aspect = a; const portrait = a < 1; c.fov = 30; const d = (portrait ? 15.5 / Math.max(a, 0.42) * 0.72 : 14.5) * (this.zoom || 1); c.position.set(0, d * 0.42, d * 0.9); c.lookAt(0, 0.75, 0); const [sx, sy] = this.shift; c.setViewOffset(v.x, v.y, -sx * v.x, -sy * v.y, v.x, v.y); c.updateProjectionMatrix();
  }
  render() { return this.post.render(this.scene, this.cam, { exposure: 1.02, bloom: 0.26, threshold: 1.1, vignette: 0.6, grade: [1.03, 1, 0.96] }); }
}
