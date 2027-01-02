// Terrains de sport : ce qui est peint au sol, ce qui dépasse, ce qui bouge, et la caméra qui cadre l'action.
import * as THREE from '../../vendor/three.module.js';
import { damp, lerp, TAU } from '../util.js';
import { Mesher, mat } from './geom.js';
import { cv, tex } from './textures.js';
import { decal } from './city.js';
import { PT } from './fx.js';
import { CASSE } from '../data/briques.js';
import { GOLF, TABLE, FLIP, QUAI, BOULES, STAND } from '../data/sports.js';

const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, rond = (g, x, y, r, c, plein = true) => { g.beginPath(); g.arc(x, y, r, 0, TAU); if (plein) { g.fillStyle = c; g.fill(); } else { g.strokeStyle = c; g.stroke(); } };
const poserM = (W, M, h = 0, ombre = true) => { const m = new THREE.Mesh(W.keep(M.build()), W.M.vc); m.castShadow = ombre; m.receiveShadow = true; m.position.y = h; W.scene.add(m); return m; };
// une bande brillante : enseigne au ras du sol, liseré, lampe
const neon = (W, M, c, k = 2.2) => { const m = new THREE.Mesh(W.keep(M.build()), W.keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }))); W.scene.add(m); return m; };

const TERRAIN = {
  // la patinoire garde ses cages ; seules les lignes changent
  hockey(W) {
    const A = W.T.arena, [gx, gw] = A.goal, hy = A.h - 1; decal(W, A.w * 2, A.h * 2, (g) => {
      g.fillStyle = 'rgba(255,255,255,.34)'; g.beginPath(); g.roundRect(-A.w, -hy - 1, A.w * 2, hy * 2 + 2, 20); g.fill(); const R = W.R; g.lineCap = 'round'; for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${R.chance(0.6) ? '255,255,255' : '120,160,190'},${R.range(0.05, 0.2)})`; g.lineWidth = R.range(0.05, 0.14); const x = R.range(-A.w, A.w), y = R.range(-hy, hy), r = R.range(6, 26), a = R() * TAU; g.beginPath(); g.arc(x, y, r, a, a + R.range(0.2, 0.9)); g.stroke(); }
      g.lineCap = 'butt'; g.fillStyle = 'rgba(28,92,196,.85)'; for (const s of [-1, 1]) g.fillRect(s * 20 - 0.5, -hy, 1, hy * 2); g.fillStyle = 'rgba(206,34,30,.85)'; g.fillRect(-0.5, -hy, 1, hy * 2); for (const s of [-1, 1]) g.fillRect(s * gx - 0.15, -hy + 6, 0.3, hy * 2 - 12); g.lineWidth = 0.35; rond(g, 0, 0, 8, 'rgba(28,92,196,.85)', false); rond(g, 0, 0, 0.8, 'rgba(28,92,196,.9)');
      for (const s of [-1, 1]) { g.fillStyle = 'rgba(80,160,230,.45)'; g.beginPath(); g.arc(s * gx, 0, gw * 0.78, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2); g.fill(); g.strokeStyle = 'rgba(206,34,30,.85)'; g.lineWidth = 0.25; g.stroke(); for (const t of [-1, 1]) { g.lineWidth = 0.3; rond(g, s * 38, t * 21, 7.4, 'rgba(206,34,30,.75)', false); rond(g, s * 38, t * 21, 0.7, 'rgba(206,34,30,.85)'); rond(g, s * 11, t * 21, 0.6, 'rgba(206,34,30,.8)'); } }
    }, 0, 0, W.q.bake > 1500 ? 13 : 8);
  },
  petanque(W) {
    const A = W.T.arena, q = BOULES.petanque, R = W.R; decal(W, A.w * 2, A.h * 2, (g) => {
      g.fillStyle = 'rgba(214,184,136,.62)'; g.fillRect(-A.w, -A.h, A.w * 2, A.h * 2); for (let i = 0; i < 5200; i++) { const v = R.range(-46, 40); g.fillStyle = `rgba(${196 + v},${166 + v},${122 + v},.55)`; g.beginPath(); g.arc(R.range(-A.w, A.w), R.range(-A.h, A.h), R.range(0.05, 0.2), 0, TAU); g.fill(); } g.lineWidth = 0.07; for (let i = 0; i < 90; i++) { g.strokeStyle = 'rgba(120,92,58,.16)'; const y = -A.h + (i / 90) * A.h * 2; g.beginPath(); g.moveTo(-A.w, y); for (let x = -A.w; x <= A.w; x += 4) g.lineTo(x, y + Math.sin(x * 0.11 + i * 0.4) * 0.3); g.stroke(); }
      g.lineWidth = 0.35; rond(g, q.depart, 0, 4.4, 'rgba(250,246,234,.9)', false); g.fillStyle = 'rgba(250,246,234,.92)'; g.fillRect(q.ligne - 0.18, -A.h + 0.6, 0.36, A.h * 2 - 1.2); g.fillStyle = 'rgba(250,246,234,.5)'; for (let k = 1; k <= 3; k++) g.fillRect(q.ligne - k * 6 - 0.1, -1.6, 0.2, 3.2);
    }, 0, 0, W.q.bake > 1500 ? 14 : 9);
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { const x = -48 + k * 12.4 + R.range(-1.4, 1.4), y = s * (A.h + 4.6 + R.range(0, 1.6)); if (Math.abs(x) < 6 && s < 0) continue; if (!W.free(x, y, 1, 0.5)) continue; W.take(x, y, 2); W.put('tree', x, y, R() * 6, R.range(0.55, 0.72), { v: 0, ao: 1.4 }); }
    // des bancs, et les anciens qui commentent
    const M = new Mesher(); for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const x = -42 + k * 14, z = s * (A.h + 2.5); M.box(4.4, 0.14, 1, '#3f7a4e', x, 0.62, z); M.box(4.4, 0.6, 0.12, '#3f7a4e', x, 1.05, z + s * 0.5); for (const t of [-1, 1]) M.box(0.16, 0.6, 0.9, '#2b2d31', x + t * 1.8, 0.3, z); for (let j = 0; j < 3; j++) if (R.chance(0.72)) W.put('person', x - 1.4 + j * 1.4, z, s > 0 ? Math.PI : 0, 1, { v: R.int(0, 2), color: R.pick(W.crowdCols), ao: 0.3 }); } poserM(W, M);
  },
  curling(W) {
    const A = W.T.arena, q = BOULES.curling, [mx] = q.maison, R = W.R; decal(W, A.w * 2, A.h * 2, (g) => {
      g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(-A.w, -A.h, A.w * 2, A.h * 2); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(150,190,215,${R.range(0.08, 0.26)})`; g.beginPath(); g.arc(R.range(-A.w, A.w), R.range(-A.h, A.h), R.range(0.05, 0.16), 0, TAU); g.fill(); }
      for (const [r, c] of [[q.R[2], 'rgba(26,92,190,.88)'], [q.R[1], 'rgba(246,250,253,.95)'], [q.R[0], 'rgba(206,36,30,.9)'], [1.1, 'rgba(246,250,253,.95)']]) rond(g, mx, 0, r, c); g.fillStyle = 'rgba(20,24,30,.55)'; g.fillRect(-A.w, -0.07, A.w * 2, 0.14); g.fillRect(mx - 0.07, -A.h, 0.14, A.h * 2); g.fillRect(mx + q.R[2], -A.h, 0.14, A.h * 2); g.fillStyle = 'rgba(206,36,30,.9)'; g.fillRect(q.ligne - 0.3, -A.h, 0.6, A.h * 2); g.fillStyle = 'rgba(40,150,80,.85)'; g.fillRect(mx - q.R[2] * 3.2 - 0.25, -A.h, 0.5, A.h * 2); for (const t of [-1, 1]) { g.fillStyle = 'rgba(20,24,30,.8)'; g.fillRect(q.depart - 1, t * 1.1 - 0.4, 3, 0.8); }
    }, 0, 0, W.q.bake > 1500 ? 11 : 7);
  },
  golf(W) {
    const A = W.T.arena, R = W.R; decal(W, A.w * 2, A.h * 2, (g) => {
      for (const t of GOLF) {
        g.save(); g.translate(t.cx, t.cy); g.beginPath(); g.roundRect(-39.5, -23.5, 79, 47, 5); g.fillStyle = 'rgba(112,170,62,.92)'; g.fill(); g.clip(); for (let i = -8; i < 8; i++) { g.fillStyle = i % 2 ? 'rgba(180,226,110,.16)' : 'rgba(12,60,10,.12)'; g.fillRect(i * 5, -24, 5, 48); } g.restore();
        g.lineWidth = 0.4; g.strokeStyle = 'rgba(40,86,26,.7)'; g.beginPath(); g.roundRect(t.cx - 39.5, t.cy - 23.5, 79, 47, 5); g.stroke();
        for (const [x, y, r] of t.s) { g.fillStyle = '#c9ac66'; tache(g, x, y, r, x); g.fillStyle = '#ecd59a'; tache(g, x, y, r * 0.92, x); for (let i = 0; i < 5; i++) { g.strokeStyle = 'rgba(170,140,80,.4)'; g.lineWidth = 0.12; g.beginPath(); g.arc(x, y, r * (0.2 + i * 0.13), 0.3, 2.6); g.stroke(); } }
        for (const [x, y, r] of t.e) { g.fillStyle = '#e8dcae'; tache(g, x, y, r + 0.9, x); const G = g.createRadialGradient(x, y, 0, x, y, r); G.addColorStop(0, '#1d5f86'); G.addColorStop(1, '#4fb0cc'); g.fillStyle = G; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.lineWidth = 0.18; for (let i = 0; i < 6; i++) { g.strokeStyle = 'rgba(255,255,255,.45)'; const a = R() * TAU, d = R() * r * 0.7; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * 0.2, 3.6, 5.4); g.stroke(); } }
        const [ax, ay] = t.tee; g.fillStyle = 'rgba(24,60,26,.85)'; g.beginPath(); g.roundRect(ax - 3, ay - 3, 6, 6, 0.8); g.fill(); g.strokeStyle = 'rgba(250,250,240,.8)'; g.lineWidth = 0.18; g.stroke(); g.fillStyle = 'rgba(250,250,240,.32)'; g.font = '800 11px "FR Titre", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t.k + 1, t.cx - 33, t.cy + (ay - t.cy > -6 ? -15 : 15));
        rond(g, ...t.trou, 2.15, 'rgba(250,250,240,.95)'); rond(g, ...t.trou, 1.72, '#08090a');
      }
    }, 0, 0, W.q.bake > 1500 ? 8 : 6, 1);
    const M = new Mesher(); for (const t of GOLF) {
      const [x, y] = t.trou; M.cyl(0.09, 0.09, 5.6, '#f4f2ea', x, 2.8, y, 0, 0, 0, 8); M.box(2.3, 1.3, 0.08, ['#e23b26', '#2f7de0', '#ffc21a'][t.k % 3], x + 1.2, 4.9, y); for (const [px, py, r] of t.r) W.put('tree', px, py, R() * 6, r * 0.42, { v: 0, ao: 1.2 });
      if (t.h) { const [hx, hy] = t.h; M.cyl(1.5, 1.9, 3.2, '#f3ead6', hx, 1.6, hy, 0, 0, 0, 18); M.cyl(0.1, 2.2, 1.7, '#c9331f', hx, 4, hy, 0, 0, 0, 18); }
    } poserM(W, M);
    for (let k = 0; k < 46; k++) { const s = k % 2 ? 1 : -1, x = R.range(-A.w, A.w), y = s * (A.h + R.range(3, 7)); if (W.free(x, y, 1, 0.5)) W.put('person', x, y, s > 0 ? Math.PI : 0, 1, { v: k % 3, color: R.pick(W.crowdCols), ao: 0.4 }); }
  },
  billard(W) {
    const { w, h, P, pied, blanche } = TABLE, R = W.R; decal(W, w * 2, h * 2, (g) => {
      const G = g.createRadialGradient(0, 0, 6, 0, 0, 66); G.addColorStop(0, '#1f8a57'); G.addColorStop(1, '#0f5233'); g.fillStyle = G; g.fillRect(-w, -h, w * 2, h * 2); for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${R.chance(0.5) ? '255,255,255' : '0,20,8'},${R.range(0.015, 0.05)})`; g.fillRect(R.range(-w, w), R.range(-h, h), R.range(0.1, 0.8), 0.07); } g.strokeStyle = 'rgba(230,250,235,.35)'; g.lineWidth = 0.16; g.beginPath(); g.moveTo(blanche[0], -h); g.lineTo(blanche[0], h); g.stroke(); g.beginPath(); g.arc(blanche[0], 0, 9.5, Math.PI / 2, Math.PI * 1.5); g.stroke(); for (const x of [blanche[0], 0, pied]) rond(g, x, 0, 0.35, 'rgba(230,250,235,.5)');
      g.save(); g.fillStyle = 'rgba(220,255,232,.07)'; g.font = '800 15px "FR Titre", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAPIS VERT', 0, 0.6); g.restore();
    }, 0, 0, W.q.bake > 1500 ? 16 : 10, 1);
    // poches : un puits noir cerclé de laiton, posé par-dessus la bande
    const M = new Mesher(), N = new Mesher(); for (const [x, y, r] of P) { const dx = x ? Math.sign(x) * 0.9 : 0, dy = Math.sign(y) * (x ? 0.9 : 1.1); M.add(new THREE.TorusGeometry(r + 0.45, 0.32, 10, 40), '#b98a34', mat(x + dx, 1.32, y + dy, Math.PI / 2)); N.cyl(r + 0.4, r + 0.4, 0.05, '#fff', x + dx, 1.3, y + dy, 0, 0, 0, 40); } poserM(W, M); const trou = new THREE.Mesh(W.keep(N.build()), W.keep(new THREE.MeshBasicMaterial({ color: '#050607' }))); W.scene.add(trou);
    // deux lampes au-dessus du tapis
    for (const x of [-34, 0, 34]) W.lights.push([x, 0, 38, '#fff1cf', 0.5]);
  },
  flipper(W) {
    const { w, h, segs, frondes, bosses } = FLIP, R = W.R; decal(W, w * 2, h * 2, (g) => {
      g.beginPath(); g.roundRect(-w, -h, w * 2, h * 2, 26); g.clip();
      const G = g.createRadialGradient(24, 0, 4, 10, 0, 74); G.addColorStop(0, '#5a2ba0'); G.addColorStop(0.45, '#2c1c6b'); G.addColorStop(1, '#0d1030'); g.fillStyle = G; g.fillRect(-w, -h, w * 2, h * 2); for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; g.fillStyle = i % 2 ? 'rgba(255,90,190,.10)' : 'rgba(60,200,255,.09)'; g.beginPath(); g.moveTo(26, 0); g.arc(26, 0, 90, a, a + TAU / 28); g.fill(); }
      g.save(); g.translate(-9, 0); g.rotate(Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 11px "FR Titre", Impact, sans-serif'; g.lineWidth = 0.9; g.strokeStyle = '#120a2a'; g.strokeText('FERRAILLE', 0, -4.6); g.fillStyle = '#ffc21a'; g.fillText('FERRAILLE', 0, -4.6); g.font = '800 9px "FR Titre", Impact, sans-serif'; g.strokeText('ROYALE', 0, 4.6); g.fillStyle = '#ff4a34'; g.fillText('ROYALE', 0, 4.6); g.restore();
      for (const [x, y, r] of bosses) { g.lineWidth = 0.6; for (const [k, c] of [[2.4, 'rgba(255,194,26,.65)'], [3.6, 'rgba(255,90,190,.4)']]) rond(g, x, y, r + k, c, false); } g.fillStyle = 'rgba(255,255,255,.75)'; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const x = -26 + k * 5, y = s * 28.6; g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x - 0.6, y - 1.3); g.lineTo(x - 0.6, y + 1.3); g.fill(); } for (let i = 0; i < 90; i++) rond(g, R.range(-w, w), R.range(-h, h), R.range(0.08, 0.26), 'rgba(255,255,255,.4)');
      g.fillStyle = 'rgba(255,60,60,.5)'; g.fillRect(-w, -13, 5.4, 26); const D = g.createLinearGradient(-w, 0, -w + 16, 0); D.addColorStop(0, 'rgba(0,0,0,.85)'); D.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = D; g.fillRect(-w, -h, 16, h * 2);
    }, 0, 0, W.q.bake > 1500 ? 14 : 9, 1);
    const M = new Mesher(), barre = ([x1, y1, x2, y2], r, c, z) => { const l = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1); M.cyl(r, r, l, c, (x1 + x2) / 2, z, (y1 + y2) / 2, 0, -a, Math.PI / 2, 12); for (const [x, y] of [[x1, y1], [x2, y2]]) { M.cyl(r * 1.05, r * 1.05, z + r, c, x, (z + r) / 2, y, 0, 0, 0, 12); } }; for (const s of segs) barre(s, 0.42, '#c9ced8', 1.15); for (const f of frondes) barre(f, 0.5, '#f2f2f6', 1.0);
    // le bloc triangulaire derrière chaque lance-bille
    for (const s of [-1, 1]) { const S = new THREE.Shape([[-41.6, 15.6], [-32.6, 17.2], [-20, 19.4], [-17.2, 22.6], [-30.6, 22.6]].map(([x, y]) => new THREE.Vector2(x, y * s))), g = new THREE.ExtrudeGeometry(S, { depth: 0.9, bevelEnabled: false }); g.rotateX(Math.PI / 2); g.translate(0, 0.9, 0); M.add(g, '#7a1f86'); } poserM(W, M);
    for (const [x, y, c] of [[30, 0, '#ff4fd0'], [6, 24, '#19d8ff'], [6, -24, '#19d8ff'], [-38, 0, '#ffb02e'], [50, 0, '#ffc21a']]) W.lights.push([x, y, 26, c, 0.55]);
  },
  // la cour de la casse : du béton taché d'huile, et le broyeur qui attend en bas
  briques(W) {
    const { w, h, barre } = CASSE, R = W.R; decal(W, w * 2, h * 2, (g) => {
      g.fillStyle = '#343941'; g.fillRect(-w, -h, w * 2, h * 2); for (let i = 0; i < 46; i++) { const r = R.range(0.8, 3.4); g.fillStyle = `rgba(12,13,16,${R.range(0.06, 0.2)})`; tache(g, R.range(-w, w), R.range(-h, h), r, R() * 9); } g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 0.12; for (let y = -h; y <= h; y += 5.5) { g.beginPath(); g.moveTo(-w, y); g.lineTo(w, y); g.stroke(); } for (let x = -w + 3; x <= w; x += 6.5) { g.beginPath(); g.moveTo(x, -h); g.lineTo(x, h); g.stroke(); }
      g.fillStyle = 'rgba(255,194,26,.5)'; g.fillRect(barre - 3.6, -h, 0.22, h * 2); g.fillRect(barre + 0.9, -h, 0.14, h * 2); g.save(); g.beginPath(); g.rect(-w, -h, 2.4, h * 2); g.clip(); g.fillStyle = '#15161a'; g.fillRect(-w, -h, 2.4, h * 2); g.fillStyle = 'rgba(226,54,30,.9)'; for (let y = -h - 4; y < h; y += 2.6) { g.beginPath(); g.moveTo(-w, y); g.lineTo(-w + 2.4, y + 2.4); g.lineTo(-w + 2.4, y + 3.6); g.lineTo(-w, y + 1.2); g.fill(); } g.restore();
      g.save(); g.translate(-5.4, 0); g.rotate(Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 5px "FR Titre", Impact, sans-serif'; g.fillStyle = 'rgba(255,255,255,.07)'; g.fillText('CASSE AUTO', 0, 0); g.restore();
    }, 0, 0, W.q.bake > 1500 ? 22 : 13, 1);
    for (const [x, y, c] of [[8, -14, '#ffd9a0'], [8, 14, '#ffd9a0'], [-15, 0, '#ff8a50']]) W.lights.push([x, y, 24, c, 0.5]);
  },
  tir(W) {
    const A = W.T.arena, R = W.R, M = new Mesher(); decal(W, 14, A.h * 2, (g) => { g.fillStyle = 'rgba(255,194,26,.9)'; g.fillRect(-0.4, -A.h, 0.8, A.h * 2); g.fillStyle = 'rgba(250,246,234,.8)'; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(6, k * 4.4); g.lineTo(2.4, k * 4.4 - 1.4); g.lineTo(2.4, k * 4.4 + 1.4); g.fill(); } }, STAND.depart + 10, 0, 12);
    decal(W, 5, A.h * 2, (g) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 27; j++) { g.fillStyle = (i + j) % 2 ? 'rgba(246,244,236,.95)' : 'rgba(18,19,22,.95)'; g.fillRect(-2.5 + i * 1.25, -A.h + j * 1.26, 1.25, 1.26); } }, STAND.fin, 0, 12); for (let x = -160; x < 160; x += 20) for (const s of [-1, 1]) { M.box(0.3, 2.2, 0.3, '#4a4d52', x, 1.1, s * (A.h + 1.6)); M.box(2.4, 1, 0.14, x % 40 ? '#f3ead6' : '#e23b26', x, 2.1, s * (A.h + 1.6)); } for (let k = 0; k < 9; k++) { const x = -166 + k * 40 + R.range(-4, 4); for (const s of [-1, 1]) for (let j = 0; j < 3; j++) M.box(1.5, 0.7, 2.4, ['#a48a5c', '#94794c', '#b1986a'][j], x + (j - 1) * 0.8, 0.35 + (j === 1 ? 0.66 : 0), s * (A.h + 3)); } poserM(W, M);
  },
  froussard(W) {
    const A = W.T.arena, b = QUAI.bord, M = new Mesher(), R = W.R; for (let y = -96; y < W.seaY; y += 4) { M.box(1.2, 3.6, 3.94, '#8c877c', b + 0.5, -1.62, y + 2); if (Math.abs(y + 2) > A.h) { M.box(0.5, 0.35, 3.94, '#e2a21a', b + 0.75, 0.2, y + 2); } else M.box(0.7, 0.07, 3.94, (y / 4) % 2 ? '#17181a' : '#ffc21a', b + 0.7, 0.2, y + 2); }
    decal(W, 60, A.h * 2, (g) => { for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? 'rgba(20,20,22,.85)' : 'rgba(255,194,26,.95)'; g.beginPath(); for (let i = 0; i < 1; i++) g.rect(27.6, -A.h + k * 3.12, 1.5, 3.12); g.fill(); } g.fillStyle = 'rgba(250,246,234,.75)'; g.font = '800 3.4px "FR Titre", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [d, c] of [[5, 'rgba(232,64,42,.95)'], [10, 'rgba(255,194,26,.9)'], [20, 'rgba(250,246,234,.75)'], [40, 'rgba(250,246,234,.6)']]) { g.fillStyle = c; g.fillRect(30 - d - 0.12, -A.h, 0.24, A.h * 2); g.fillText(d, 30 - d - 2.6, -A.h + 2.4); } }, b - 30, 0, 14);
    decal(W, 330, 0.5, (g) => { g.fillStyle = 'rgba(250,246,234,.55)'; for (let x = -165; x < 165; x += 8) g.fillRect(x, -0.12, 4, 0.24); }, b - 165, 0, 6); decal(W, 330, 0.5, (g) => { g.fillStyle = 'rgba(250,246,234,.4)'; for (let x = -165; x < 165; x += 8) g.fillRect(x, -0.12, 4, 0.24); }, b - 165, -6, 6); decal(W, 330, 0.5, (g) => { g.fillStyle = 'rgba(250,246,234,.4)'; for (let x = -165; x < 165; x += 8) g.fillRect(x, -0.12, 4, 0.24); }, b - 165, 6, 6);
    for (const d of [0, 40, 80, 120, 160, 200, 240, 280]) for (const s of [-1, 1]) for (let k = 0; k < 12; k++) if (R.chance(d ? 0.35 : 0.85)) W.put('person', b - 3 - d - R() * 34, s * (A.h + R.range(1.8, 4.2)), s > 0 ? Math.PI : 0, 1, { v: R.int(0, 2), color: R.pick(W.crowdCols), ao: 0.4 }); poserM(W, M);
    for (let k = 0; k < 5; k++) W.put('boat', b + 16 + R() * 60, -50 + k * 24, R() * 6, 1, { v: k % 3, h: -1.7, ao: 0 });
  },
};
function tache(g, x, y, r, s) { g.beginPath(); for (let i = 0; i <= 26; i++) { const a = (i / 26) * TAU, q = r * (1 + 0.07 * Math.sin(a * 3 + s) + 0.05 * Math.sin(a * 5 + s * 2)); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
export const terrain = (W) => TERRAIN[W.T.arena.sport]?.(W);

// --- balles, billes et palet -----------------------------------------------------------
export const RONDS = new Set(['ballon', 'boule', 'palet', 'balle', 'bille']);
export function matiere(ex, q) {
  if (q.kind === 'palet') return ex.junkG(new THREE.MeshStandardMaterial({ color: '#16181c', roughness: 0.42, metalness: 0.1 })); if (q.kind === 'balle') return ex.junkG(new THREE.MeshStandardMaterial({ color: '#fbfaf4', roughness: 0.35, emissive: '#ffffff', emissiveIntensity: 0.12 }));
  const c = cv(256, 128), g = c.getContext('2d'); g.fillStyle = q.raye ? '#f7f3e6' : q.col; g.fillRect(0, 0, 256, 128); if (q.raye) { g.fillStyle = q.col; g.fillRect(0, 34, 256, 60); } if (q.num > 0) for (const x of [64, 192]) { g.fillStyle = '#fbf7ea'; g.beginPath(); g.ellipse(x, 64, 17, 17, 0, 0, TAU); g.fill(); g.fillStyle = '#17181a'; g.font = '800 24px "FR Titre", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(q.num, x, 66); } else if (!q.num) { g.fillStyle = '#d9280f'; for (const x of [40, 168]) { g.beginPath(); g.arc(x, 64, 7, 0, TAU); g.fill(); } }
  return ex.junkG(new THREE.MeshStandardMaterial({ map: ex.junkG(tex(c, { repeat: false })), roughness: 0.12, metalness: 0.05, envMapIntensity: 1.5 }));
}
export const formeRond = (q) => (q.kind === 'palet' ? new THREE.CylinderGeometry(q.r, q.r, 0.8, 40) : new THREE.SphereGeometry(q.r, 36, 24));
export const cochonnet = () => { const M = new Mesher(); M.add(new THREE.SphereGeometry(0.62, 22, 16), '#ff7a1a', mat(0, 0.6, 0)); M.add(new THREE.TorusGeometry(0.62, 0.06, 8, 30), '#fff3e0', mat(0, 0.6, 0, Math.PI / 2)); return M.build(); };

// --- ce qui bouge ------------------------------------------------------------------------
const C = (c, k = 1) => new THREE.Color(c).multiplyScalar(k), PTS = 64, plat = (g) => g.rotateX(-Math.PI / 2);
export class SportVue {
  constructor(ex, G) {
    this.ex = ex; this.G = G; this.g = new THREE.Group(); ex.G.add(this.g); const J = (x) => ex.junkG(x), add = (geo, m) => { const q = new THREE.Mesh(J(geo), m); this.g.add(q); return q; }; this.add = add; this.basic = (c, k = 1, o = {}) => J(new THREE.MeshBasicMaterial({ color: C(c, k), ...o }));
    // ligne de visée en pointillés, et anneaux
    this.pts = new THREE.InstancedMesh(J(plat(new THREE.CircleGeometry(0.24, 12))), this.basic('#ffffff', 1.5, { transparent: true, opacity: 0.85, depthWrite: false }), PTS); this.pts.frustumCulled = false; this.pts.renderOrder = 6; this.pts.count = 0; this.g.add(this.pts); this.rond = add(plat(new THREE.RingGeometry(0.86, 1, 96)), this.basic('#ffc21a', 1.5, { transparent: true, opacity: 0.85, depthWrite: false })); this.rond.renderOrder = 6; this.rond.visible = false; this.rond2 = add(plat(new THREE.RingGeometry(0.88, 1, 48)), this.basic('#ffffff', 1.3, { transparent: true, opacity: 0.7, depthWrite: false })); this.rond2.renderOrder = 6; this.rond2.visible = false; this.jauge = add(plat(new THREE.RingGeometry(1, 1.42, 60, 1, Math.PI / 2, -TAU)), this.basic('#ffc21a', 1.6, { transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide })); this.jauge.renderOrder = 7; this.jauge.visible = false; this.fond = add(plat(new THREE.RingGeometry(0.98, 1.44, 60)), this.basic('#0e0f12', 1, { transparent: true, opacity: 0.5, depthWrite: false })); this.fond.renderOrder = 6; this.fond.visible = false; this.vols = []; this.nums = {};
    const vc = ex.M.vc; if (G.helices) this.pales = G.helices.map((h) => { const M = new Mesher(); for (const s of [1, -1]) for (let k = 0; k < 6; k++) M.box(h.l / 6, 0.9, 1.1, k % 2 ? '#f6f3ea' : '#d9331f', s * (k + 0.5) * (h.l / 6), 0.75, 0); M.cyl(1.3, 1.3, 1.3, '#4a3a2c', 0, 0.75, 0, 0, 0, 0, 16); const m = add(M.build(), vc); m.castShadow = true; m.position.set(h.x, 0, h.y); return m; });
    if (G.lames) {
      this.bat = G.lames.map((f) => { const S = new THREE.Shape(), l = f.l; S.absarc(0, 0, 1.25, Math.PI / 2, Math.PI * 1.5); S.absarc(l, 0, 0.72, -Math.PI / 2, Math.PI / 2); const g = new THREE.ExtrudeGeometry(S, { depth: 1.2, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.14, bevelSegments: 2, curveSegments: 14 }); plat(g); const M = new Mesher(); M.add(g, '#e8432c', mat(0, 0.3, 0)); M.cyl(0.6, 0.6, 1.9, '#f4f2ea', 0, 0.95, 0, 0, 0, 0, 18); const m = add(M.build(), vc); m.castShadow = true; return m; });
      const boss = (r) => { const M = new Mesher(); M.cyl(r * 0.72, r * 0.8, 2, '#efeaf8', 0, 1, 0, 0, 0, 0, 30); M.cyl(r, r, 0.35, '#c8cbd6', 0, 0.2, 0, 0, 0, 0, 34); return M.build(); }; this.bos = G.bosses.map((b, i) => { const m = add(boss(b.r), vc), c = ['#ff4fd0', '#19d8ff', '#ffb02e', '#8b5cff'][i % 4], mt = this.basic(c, 1), t = new THREE.Mesh(J(new THREE.CylinderGeometry(b.r * 0.94, b.r * 0.94, 0.5, 34)), mt); t.position.y = 2.2; m.add(t); m.castShadow = true; m.position.set(b.x, 0, b.y); return { m, mt, c: new THREE.Color(c) }; });
      this.cib = G.cibles.map((q) => { const M = new Mesher(), s = Math.sign(q.y); M.box(5, 1.8, 0.7, '#ffc21a', 0, 0.9, 0); M.box(3.2, 1, 0.76, '#d9280f', 0, 0.95, -s * 0.05); const m = add(M.build(), vc); m.castShadow = true; m.position.set(q.x, 0, q.y + s * 1.9); return m; }); this.cou = G.couloirs.map((q) => { const mt = this.basic('#ffc21a', 0.35), m = add(plat(new THREE.CircleGeometry(1.5, 24)), mt); m.position.set(q.x, 0.07, q.y); m.renderOrder = 5; return mt; });
      this.fro = G.frondes.map(({ q }) => { const mt = this.basic('#ff3d6e', 0.6), l = Math.hypot(q[2] - q[0], q[3] - q[1]), m = add(new THREE.BoxGeometry(l * 0.9, 0.7, 0.3), mt); m.position.set((q[0] + q[2]) / 2, 1.05, (q[1] + q[3]) / 2 - Math.sign(q[1]) * 0.55); m.rotation.y = -Math.atan2(q[3] - q[1], q[2] - q[0]); return mt; });
    }
    if (G.o.sport === 'tir') {
      const sil = (c, d, k) => { const M = new Mesher(), z = [[1.9, 1.5, 0.5, c], [0.9, 0.9, 2.45, c]]; M.box(0.14, 1.7, 1.7, c, 0, 1.15, 0); M.cyl(0.55, 0.55, 0.16, c, 0, 2.4, 0, 0, 0, Math.PI / 2, 22); void z; if (k === 'or') { M.cyl(0.62, 0.62, 0.2, d, -0.02, 1.25, 0, 0, 0, Math.PI / 2, 5); } else if (k === 'rouge') { M.cyl(0.62, 0.62, 0.18, d, -0.02, 1.25, 0, 0, 0, Math.PI / 2, 26); M.cyl(0.38, 0.38, 0.2, c, -0.03, 1.25, 0, 0, 0, Math.PI / 2, 22); M.cyl(0.16, 0.16, 0.22, d, -0.04, 1.25, 0, 0, 0, Math.PI / 2, 14); } else { M.box(0.18, 0.22, 1.1, d, -0.02, 1.5, 0); M.box(0.18, 0.6, 0.24, d, -0.02, 1.2, 0); } M.box(0.5, 0.3, 2, '#4d3a26', 0, 0.12, 0); return J(M.build()); };
      this.geo = { rouge: sil('#e0331f', '#fdf6e8', 'rouge'), or: sil('#ffbf1f', '#fff8dc', 'or'), civil: sil('#2f74d6', '#f3f8ff', 'civil') }; this.sil = []; this.auras = { rouge: this.basic('#ff4a30', 1.3, { ...ADD, opacity: 0.5 }), or: this.basic('#ffc21a', 1.5, { ...ADD, opacity: 0.6 }), civil: this.basic('#3f8cff', 1.4, { ...ADD, opacity: 0.55 }) }; this.gA = J(plat(new THREE.RingGeometry(1.5, 1.85, 30)));
    }
  }
  pointille(L) { // liste de [x, y, dx, dy, longueur]
    const X = (this.X ||= new THREE.Matrix4()); let n = 0; for (const [x, y, dx, dy, l, k = 1] of L) for (let d = 1.4; d < l && n < PTS; d += 1.7) { X.makeScale(k, 1, k).setPosition(x + dx * d, 0.1, y + dy * d); this.pts.setMatrixAt(n++, X); } this.pts.count = n; if (n) this.pts.instanceMatrix.needsUpdate = true;
  }
  // un cercle d'épaisseur constante, quel que soit son rayon
  cercle(r, e) { const P = this.rond.geometry.attributes.position, n = P.count / 2; for (let i = 0; i < n; i++) { const a = (i / (n - 1)) * TAU; P.setXYZ(i, Math.cos(a) * Math.max(0.1, r - e), 0, -Math.sin(a) * Math.max(0.1, r - e)); P.setXYZ(i + n, Math.cos(a) * (r + e), 0, -Math.sin(a) * (r + e)); } P.needsUpdate = true; this.rond.frustumCulled = false; }
  update(dt, al, still) {
    const { G } = this, t = this.ex.t, T = G.trait; void still; if (T) { const l = T.l ?? 20, L = [[T.x, T.y, T.ux, T.uy, l]]; if (T.b) { L.push([T.b.x, T.b.y, T.b.ux, T.b.uy, 13, 1.25]); this.rond2.visible = true; this.rond2.position.set(T.b.gx, 0.12, T.b.gy); this.rond2.scale.setScalar(TABLE.r); } else this.rond2.visible = false; this.pointille(L); } else { this.pts.count = 0; this.rond2.visible = false; }
    // la jauge se remplit autour de la balle
    { const J = this.jauge, p = T?.p || 0, on = p > 0.01; J.visible = this.fond.visible = on; if (on) { const s = (G.b?.r || 1.4) + 1.1; for (const m of [J, this.fond]) { m.position.set(T.x, m === J ? 0.14 : 0.13, T.y); m.scale.setScalar(s); } J.geometry.setDrawRange(0, 6 * Math.max(1, Math.round(p * 60))); J.material.color.setHSL(lerp(0.33, 0, p), 0.95, 0.5).multiplyScalar(1.7); } }
    for (let i = this.vols.length - 1; i >= 0; i--) { const v = this.vols[i]; v.t += dt; const k = v.t / 0.95; if (k >= 1) { this.g.remove(v.s); this.vols.splice(i, 1); continue; } const [ux, uz] = this.haut || [0, -1]; v.s.position.set(v.x + ux * k * 3.4, 4, v.y + uz * k * 3.4); v.s.material.opacity = k < 0.6 ? 1 : (1 - k) / 0.4; const z = this.taille * (0.7 + 0.3 * Math.min(1, v.t * 9)); v.s.scale.set(z * 2.6, z, 1); }
    // l'anneau : autour de la balle à jouer, ou à la distance du meilleur lancer
    const R = this.rond; R.visible = false; if (G.vise !== undefined || G.ang !== undefined) { const b = G.b; if (b && !b.gone && (G.st === 'vise' || G.o.sport === 'golf')) { R.visible = true; R.position.set(lerp(b.px, b.x, al), 0.11, lerp(b.py, b.y, al)); this.cercle(b.r + 0.6 + 0.14 * Math.sin(t * 5), 0.16); } } else if (G.marque && G.but) { const M = G.marque(); if (M && M.d > 0.4 && M.d < 26) { R.visible = true; R.position.set(G.but.x, 0.11, G.but.y); this.cercle(M.d, 0.13); R.material.color.set(G.C[M.k][0].color).multiplyScalar(1.4); } }
    this.pales?.forEach((m, i) => { m.rotation.y = -G.helices[i].a; });
    if (this.bat) {
      this.bat.forEach((m, i) => { const f = G.lames[i], [ex, ey] = G.lame(f); m.position.set(f.x, 0.1, f.y); m.rotation.y = -Math.atan2(ey - f.y, ex - f.x); }); this.bos.forEach((b, i) => { const k = G.bosses[i].k; b.mt.color.copy(b.c).multiplyScalar(0.9 + 4 * k); b.m.scale.set(1 + 0.12 * k, 1 - 0.2 * k, 1 + 0.12 * k); }); this.fro.forEach((m, i) => m.color.set('#ff3d6e').multiplyScalar(0.7 + 4 * G.frondes[i].k)); this.cou.forEach((m, i) => m.color.set(G.couloirs[i].on ? '#5dff8a' : '#ffc21a').multiplyScalar(G.couloirs[i].on ? 2.2 : 0.35 + 0.25 * Math.sin(t * 4 + i))); this.cib.forEach((m, i) => { m.position.y = damp(m.position.y, G.cibles[i].on ? 0 : -1.7, 14, dt); });
    }
    if (this.sil) G.cibles.forEach((q, i) => { let m = this.sil[i]; if (!m) { m = this.sil[i] = { g: new THREE.Group(), p: new THREE.Mesh(this.geo.rouge, this.ex.M.vc), a: new THREE.Mesh(this.gA, this.auras.rouge) }; m.p.castShadow = true; m.a.position.y = 0.1; m.a.renderOrder = 5; m.g.add(m.p, m.a); this.g.add(m.g); } if (m.k !== q.g) { m.k = q.g; m.p.geometry = this.geo[q.g]; m.a.material = this.auras[q.g]; } m.g.visible = q.up > 0.02; m.g.position.set(q.x, 0, q.y); m.p.rotation.z = -(1 - q.up) * 1.5; m.a.visible = q.on; m.a.scale.setScalar(q.g === 'or' ? 0.8 : 1); });
  }
  nombre(n) { return (this.nums[n] ||= (() => { const c = cv(208, 80), g = c.getContext('2d'); g.font = '800 58px "FR Titre", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = 'rgba(14,15,18,.92)'; g.strokeText(n, 104, 43); g.fillStyle = n[0] === '−' ? '#ff6a50' : '#ffd23f'; g.fillText(n, 104, 43); return this.ex.junkG(tex(c, { repeat: false, mip: false })); })()); }
  voler(x, y, n) { if (this.vols.length > 14) return; const s = new THREE.Sprite(this.ex.junkG(new THREE.SpriteMaterial({ map: this.nombre(n), transparent: true, depthTest: false, depthWrite: false }))); s.renderOrder = 32; this.g.add(s); this.vols.push({ s, x, y, t: 0 }); }
  effet(e, V, near) {
    const { fx, world } = V; this.haut = [-Math.sin(V.yaw), -Math.cos(V.yaw)]; this.taille = V.large ? V.V * V.zf * 0.05 : 1.7; switch (e.type) {
      case 'points': this.voler(e.x, e.y, `+${e.n}`); break;
      case 'casse': { const c = { rouge: [0.9, 0.2, 0.12], or: [1, 0.75, 0.12], civil: [0.2, 0.45, 0.85] }[e.g]; fx.shards(e.x, 1.2, e.y, 9, c, 9); fx.shards(e.x, 1.2, e.y, 4, [0.95, 0.9, 0.8], 7); if (e.g === 'or') fx.burst(e.x, e.y, [2.8, 1.9, 0.3], PT.DOT, 12); if (e.v !== undefined) this.voler(e.x, e.y, e.v < 0 ? `−${-e.v}` : `+${e.v}`); break; }
      case 'bosse': fx.sparks(e.x, 1, e.y, e.petit ? 7 : 16, 11, 0, 0, [6, 3, 5]); world.flash(e.x, e.y, 4, 160, '#ff9ae0', 0.12); V.shake = Math.max(V.shake, 0.22); break;
      case 'batteur': fx.sparks(e.x, 0.8, e.y, e.fort ? 9 : 2, 8, 0, 0, [5, 4, 3]); if (e.fort) V.shake = Math.max(V.shake, 0.14); break;
      case 'rentre': fx.burst(e.x, e.y, [2.8, 2, 0.4], PT.DOT, 16); fx.burst(e.x, e.y, [0.5, 2.4, 1], PT.DOT, 10); break; case 'cible2': fx.burst(e.x, e.y, [2.8, 1.7, 0.3], PT.DOT, 8); break;
      case 'frappe': for (let i = 0; i < 4; i++) fx.tire(e.x, e.y, 0, 0, V.dust, 0.35); V.shake = Math.max(V.shake, 0.12 * near(e.x, e.y)); break;
    }
  }
  fin() { this.ex.G.remove(this.g); this.pts.dispose(); }
}

// --- caméra : le rectangle voulu, dans la plus grande place que laissent les commandes -------
export function cadrer(V, dt, G) {
  const { cam } = V, K = G.cadre, W = innerWidth, H = innerHeight, doigts = V.touch, portrait = cam.aspect < 1, debout = portrait || !!K.debout, net = !V.large; V.large = true; V.haut = false; if (V.mode3) { V.mode3 = false; cam.fov = 34; cam.updateProjectionMatrix(); }
  // [gauche, haut, droite, bas] : ce que mangent les panneaux et les boutons
  const Z = portrait ? [[8, 122, 8, doigts ? 222 : 40]] : doigts ? [[8, 54, 8, 104], [216, 46, 216, 6]] : [[16, 66, 16, 26]], tilt = portrait ? Math.min(K.tilt, 0.22) : K.tilt, c = Math.cos(tilt), dx = K.x1 - K.x0, dy = K.y1 - K.y0, A = debout ? dy : dx, B = (debout ? dx : dy) * c; let s = 0, m = null; for (const q of Z) { const k = Math.min((W - q[0] - q[2]) / A, (H - q[1] - q[3]) / B); if (k > s) { s = k; m = q; } }
  const Vv = (H / s) * 1.03, yw = (V.yaw = debout ? -Math.PI / 2 : 0), ux = -Math.sin(yw), uz = -Math.cos(yw), rx = -uz, rz = ux, px = (m[0] - m[2]) / 2 / s, py = (m[1] - m[3]) / 2 / s / c; if (V.intro > 0) V.intro = Math.max(0, V.intro - dt / 1.6); const e = V.intro ** 2 * (3 - 2 * V.intro);
  const tx = (K.x0 + K.x1) / 2, tz = (K.y0 + K.y1) / 2, h = Vv / (2 * Math.tan((cam.fov * Math.PI) / 360)), k = K.dur ? 60 : 3.4; V.ctx = net || V.ctx === undefined ? tx : damp(V.ctx, tx, k, dt); V.ctz = net || V.ctz === undefined ? tz : damp(V.ctz, tz, k, dt); V.hh = net || V.hh === undefined ? h : damp(V.hh, h, 3.4, dt); const hh = V.hh * (1 + e * 0.3); V.zf = Vv / V.V; V.cx = V.ctx; V.cz = V.ctz; V.envergure = Math.max(dx, dy) * 0.56 + 6;
  const q = V.shake ** 2, t = V.time, sx = Math.sin(t * 61) * q, sz = Math.sin(t * 53 + 2) * q, lx = V.ctx - rx * px + ux * py + sx, lz = V.ctz - rz * px + uz * py + sz; cam.up.set(ux, 0, uz); cam.position.set(lx - ux * Math.sin(tilt) * hh, Math.cos(tilt) * hh, lz - uz * Math.sin(tilt) * hh); cam.lookAt(lx, 0, lz); const f = V.world.scene.fog; f.near = hh * 1.5 + 20; f.far = hh * 3 + 90;
}
// rien d'autre à regarder que la table : pas de vue de rechange
export const fixe = (G) => ['golf', 'billard', 'flipper', 'briques'].includes(G?.o?.sport);
