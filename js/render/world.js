// Construit la scène 3D d'un circuit : sol, route, barrières, décors, lumières.
import * as THREE from '../../vendor/three.module.js';
import { feter } from './fete.js';
import { saisonner, NEIGE, nappe } from './saison.js';
import { clamp, lerp, smooth, rng, fbm, vnoise, TAU } from '../util.js';
import * as TX from './textures.js';
import { Mesher, mat, sweep, boxGeo, cylGeo, torusGeo } from './geom.js';
import { PROPS } from './props.js';
import { THEMES, LOOKS } from './themes.js';
import { PROFILS, TEINTE, METAL, matieres, plateau, miniature } from './miniature.js';
import { edge } from '../track.js';
import { lit, setWorldLight, setSol, WL, VIVRE } from './lit.js';
import { Ciel } from './heures.js';
import { aVoie, voieFerree } from '../vie.js';
import { makeEnv } from './env.js';
import { isBlock, inBlock, city, pitch, lane, dragstrip } from './city.js';
import { terrain } from './sports.js';
import { QUAI } from '../data/sports.js';
import { Ouvrages, surPont } from './ouvrages.js';

const PAD = 60;
const tick = () => new Promise((r) => setTimeout(r));
const VIDE = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); VIDE.needsUpdate = true;
const HEURES = { soir: [16.5, 22.6], aube: [4.2, 10.5], cycle: [15, 39] };

export class World {
  // vif : { heure: 'soir' | 'aube' | 'cycle', voie: chemin de fer } ; ce qu'une piste vivante demande au décor
  constructor(renderer, track, quality, nuit = false, vif = null) {
    this.r = renderer; this.T = track; this.q = quality; this.th = { ...THEMES[track.def.theme], ...(track.def.look ? LOOKS[track.def.look] : {}), ...(track.def.tone || {}) }; this.th = saisonner(this.th, track.def); if (nuit && !(this.th.night > 0.5)) this.th = { ...this.th, ...LOOKS.nuit, wet: this.th.wet }; this.noircir(nuit); this.vivre(vif, LOOKS.jour, LOOKS.nuit); if (vif?.voie) this.voie = voieFerree(track); this.snowy = track.def.theme === 'snow'; this.R = rng(track.seed * 131 + 7);
    this.scene = new THREE.Scene(); this.junk = []; this.inst = new Map(); this.occ = []; this.lights = []; this.flames = []; this.spinners = []; this.time = 0;
  }
  keep(x) { this.junk.push(x); return x; }
  // nuit noire : ni lune ni lampadaires, il ne reste que ce que les phares éclairent
  noircir(n) { if (n !== 'noir') return; const t = this.th; this.noir = true; this.th = { ...t, sun: [t.sun[0], 0.05, t.sun[2]], hemi: [t.hemi[0], t.hemi[1], 0.17], bg: '#030406', lamps: 0, night: 1 }; }
  // prépare le décor à changer d'heure : on le bâtit de nuit (lampadaires, fenêtres), la lumière vient ensuite
  vivre(vif, jour, nuit) {
    this.vif = vif; this.nuitM = []; this.wet = { value: this.th.wet || 0 }; this.vieU = { uVi: { value: VIDE }, uVk: { value: 0 }, uVc: { value: new THREE.Color('#c9a878') }, uVg: { value: new THREE.Vector4() }, uVb: { value: 0 } }; const h = vif?.heure; if (!h) return;
    const base = this.th, noir = base.night > 0.35, day = noir ? { ...jour } : base, dark = noir && base.night > 0.6 ? base : { ...nuit }; this.cles = [{ sun: day.sun, hemi: day.hemi, bg: day.bg, expo: day.expo, grade: day.grade, env: day.env }, { sun: dark.sun, hemi: dark.hemi, bg: dark.bg, expo: dark.expo, grade: dark.grade, env: dark.env }];
    this.th = { ...base, night: 1, lamps: Math.max(0.8, base.lamps || 0), lampCol: base.lampCol || '#ffd9a0', sun: day.sun, hemi: day.hemi, bg: day.bg, expo: day.expo, grade: day.grade, env: day.env };
  }
  ouvrirCiel() { if (!this.cles) return; this.ciel = this.keep(new Ciel(this, ...this.cles, HEURES[this.vif.heure])); this.scene.environment = this.ciel.texture; }
  // branche ce que la piste a vécu sur les sols
  brancher(tex, on, g) { const U = this.vieU; U.uVb.value = this.th.wet || 0; U.uVi.value = tex || VIDE; U.uVk.value = on ? 1 : 0; if (g) U.uVg.value.set(...g); }
  get nk() { return this.sky0 ? this.sky0.nk : this.th.night > 0.5 ? 1 : 0; }

  async build(progress = () => {}) {
    const { T, th, scene } = this;
    progress(0.05, 'Préparation du terrain'); await tick(); this.ambiance();
    this.findPockets(); this.setupHeights();
    this.initCanvases();
    progress(0.2, 'Coulée du bitume'); await tick();
    this.materials(); this.moreMaterials(); this.ouv = T.ouv ? new Ouvrages(this) : null;
    this.contours = this.traceWalls();
    this.buildBarriers();
    progress(0.4, 'Pose des barrières'); await tick();
    this.buildMarkings(); this.buildStart(); this.ouv?.batir();
    this.decorate();
    progress(0.62, 'Livraison des décors'); await tick();
    this.flushInstances();
    this.buildGround();
    if (th.water) this.buildWater();
    progress(0.82, 'Branchement des lumières'); await tick();
    feter(this); this.finishLights();
    progress(0.95, 'Chauffe des moteurs'); await tick();
  }
  // ciel, soleil, lumière ambiante et lueurs des explosions
  ambiance() {
    const { th, scene } = this; scene.background = new THREE.Color(th.bg);
    if (!this.cles) { this.envRT = makeEnv(this.r, th.env); scene.environment = this.envRT.texture; } this.ouvrirCiel(); scene.environmentIntensity = this.noir ? 0.07 : th.night > 0.5 ? 0.75 : 0.62;
    scene.fog = new THREE.Fog(th.bg, 95, 190);
    const [sc, si, sd] = th.sun; this.sunDir = new THREE.Vector3(...sd).normalize();
    const sun = (this.sun = new THREE.DirectionalLight(sc, si)); sun.castShadow = true; sun.shadow.mapSize.set(this.q.shadow, this.q.shadow); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.2; scene.add(sun, sun.target);
    this.sunI = si; scene.add((this.hemi = new THREE.HemisphereLight(...th.hemi)));
    this.blasts = [0, 1, 2].map(() => { const l = new THREE.PointLight('#ff9a3c', 0, 34, 1.6); l.position.set(0, -50, 0); scene.add(l); return { l, t: 0, k: 1 }; });
  }
  moreMaterials() {}
  modele(type) { return PROPS[type]; }

  // Grands espaces libres à l'intérieur du tracé : reçoivent les pièces maîtresses.
  findPockets() {
    const T = this.T, list = []; let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9;
    for (let i = 0; i < T.n; i++) { bx0 = Math.min(bx0, T.px[i]); bx1 = Math.max(bx1, T.px[i]); by0 = Math.min(by0, T.py[i]); by1 = Math.max(by1, T.py[i]); }
    if (T.arena) [bx0, bx1, by0, by1] = T.bb;
    this.bb = { x0: bx0, x1: bx1, y0: by0, y1: by1 };
    for (let y = by0; y <= by1; y += 3) for (let x = bx0; x <= bx1; x += 3) { const w = Math.min(T.wallAt(x, y), this.voie ? aVoie(this.voie, x, y) - 3.4 : 99); if (w > 7) list.push([w, x, y]); }
    list.sort((a, b) => b[0] - a[0]); this.pockets = [];
    for (const [w, x, y] of list) if (!this.pockets.some((p) => Math.hypot(p.x - x, p.y - y) < p.w + w * 0.85)) this.pockets.push({ x, y, w });
    this.seaY = by1 + (T.arena ? 15 : 26);
  }
  setupHeights() {
    const { T, th } = this, sd = T.seed, wp = th.water && th.water[0] === 'pocket' ? (this.lake = this.pockets.shift()) : null;
    if (wp) wp.r = Math.min(wp.w * 0.62, 17);
    this.sea = T.vide ? T.vide : (x, y) => (th.water && th.water[0] === 'south' ? y - this.seaY - (th.beach ? Math.sin(x * 0.05) * 3 : 0) : wp ? wp.r - Math.hypot(x - wp.x, y - wp.y) - (vnoise(x * 0.16, y * 0.16, 3) - 0.5) * 7 : -99); if (T.arena?.sport === 'froussard') { const s0 = this.sea; this.sea = (x, y) => Math.max(s0(x, y), x - QUAI.bord); }
    this.H = (x, y) => {
      const w = T.wallAt(x, y) + Math.max(0, T.x0 - x, x - T.x1, T.y0 - y, y - T.y1), s = this.sea(x, y); let h = 0;
      if (w > 1) {
        const k = smooth(1.2, 15, w);
        if (th.hills === 'bench') { const n = fbm(x * 0.022 + 9, y * 0.022 + 9, 4, sd), v = k * (n - 0.3) * th.hillH * 2.2, st = 2.6, f = Math.max(0, v) / st, i = Math.floor(f); h = (i + smooth(0.62, 0.98, f - i)) * st * 0.9; }
        else if (th.hills === 'soft') h = k * (fbm(x * 0.03 + 5, y * 0.03 + 5, 4, sd) - 0.28) * th.hillH * 1.7;
        else if (th.hills === 'dune') h = k * (0.5 + 0.5 * Math.sin(x * 0.11 + 5 * fbm(x * 0.02 + 7, y * 0.02 + 7, 3, sd))) * th.hillH * fbm(x * 0.02 + 3, y * 0.02 + 3, 2, sd) * 1.3;
        else if (th.hills === 'alpine') { const n = fbm(x * 0.02 + 5, y * 0.02 + 5, 5, sd); h = smooth(1.6, 22, w) * (n - 0.44) * th.hillH * 2.3; if (h > 0) h *= 0.72; } if (this.voie) h *= smooth(3.4, 11, aVoie(this.voie, x, y));
      }
      if (th.water && s > -7) { if (th.beach || wp) h = lerp(h, -2.4, smooth(th.beach ? -9 : -6, 5, s)); else if (s > 0) h = -3.2; }
      return h;
    };
  }

  initCanvases() {
    const T = this.T, W = T.x1 - T.x0, H = T.y1 - T.y0, k = (this.sk = Math.min(4, this.q.bake / Math.max(W, H)));
    this.shadeC = TX.cv(Math.round(W * k), Math.round(H * k)); const g = (this.sg = this.shadeC.getContext('2d')); g.fillStyle = '#fff'; g.fillRect(0, 0, this.shadeC.width, this.shadeC.height); g.scale(k, k); g.translate(-T.x0, -T.y0);
    const lk = (this.lk = 1.25); this.lightC = TX.cv(Math.round(W * lk), Math.round(H * lk)); const l = (this.lg = this.lightC.getContext('2d')); l.fillStyle = '#000'; l.fillRect(0, 0, this.lightC.width, this.lightC.height); l.scale(lk, lk); l.translate(-T.x0, -T.y0); l.globalCompositeOperation = 'lighter';
    // gomme sur la trajectoire, taches et reprises
    const R = this.R, path = (off) => { g.beginPath(); for (let i = 0; i <= T.n; i++) { const j = i % T.n, o = T.line[j] * 0.92 + off; const x = T.px[j] - T.ty[j] * o, y = T.py[j] + T.tx[j] * o; i && !T.haut?.[j] ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); };
    g.lineJoin = 'round'; g.strokeStyle = 'rgba(16,14,16,.05)'; for (const w of [6.5, 5, 3.8, 2.6]) { g.lineWidth = w; path(0); }
    g.strokeStyle = 'rgba(10,9,10,.1)'; g.lineWidth = 0.42; for (const o of [-0.85, 0.85, -1.3, 0.4]) path(o);
    for (let i = 0; i < 90; i++) { const j = Math.floor(R() * T.n), o = R.range(-1, 1) * T.hw[j] * 0.85, x = T.px[j] - T.ty[j] * o, y = T.py[j] + T.tx[j] * o, r = R.range(0.5, 2.6); this.ao(x, y, r, R.range(0.12, 0.42)); }
    // traces de freinage avant les virages serrés
    for (let i = 0; i < T.n; i += 1) if (T.lk[i] > 0.045 && T.lk[(i + T.n - 6) % T.n] <= 0.045) for (let q = 0; q < 5; q++) { const st = (i + T.n - 12 - R.int(0, 8)) % T.n, o = R.range(-2.5, 2.5); g.strokeStyle = `rgba(10,9,10,${R.range(0.18, 0.42)})`; g.lineWidth = 0.27; for (const d of [-0.75, 0.75]) { g.beginPath(); for (let s = 0; s < R.int(6, 11); s++) { const j = (st + s) % T.n, p = T.line[j] + o + d; g.lineTo(T.px[j] - T.ty[j] * p, T.py[j] + T.tx[j] * p); } g.stroke(); } }
  }
  ao(x, y, r, a = 0.5, col = '12,10,12') { const g = this.sg, k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, `rgba(${col},${a})`); k.addColorStop(0.55, `rgba(${col},${a * 0.62})`); k.addColorStop(1, `rgba(${col},0)`); g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2); }
  aoBox(x, y, w, d, a, al = 0.5) { const g = this.sg; g.save(); g.translate(x, y); g.rotate(a); for (const e of [1.6, 1, 0.5, 0.1]) { g.fillStyle = `rgba(12,10,12,${al * 0.32})`; g.beginPath(); g.roundRect(-w / 2 - e, -d / 2 - e, w + 2 * e, d + 2 * e, e); g.fill(); } g.restore(); }
  glow(x, y, r, col, a = 1) { const g = this.lg, c = TX.hex(col).join(','), k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, `rgba(${c},${a})`); k.addColorStop(0.35, `rgba(${c},${a * 0.5})`); k.addColorStop(0.7, `rgba(${c},${a * 0.13})`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(x - r, y - r, 2 * r, 2 * r); }

  materials() {
    const th = this.th, M = (this.M = {}), neige = (this.neige = th.neige ? NEIGE : ''), std = (o, l) => this.keep(lit(new THREE.MeshStandardMaterial(o), { neige, ...l }));
    M.vc = std({ vertexColors: true, roughness: 0.82, metalness: 0 }, { grunge: 0.28 });
    M.metal = std({ vertexColors: true, roughness: 0.52, metalness: 0.32 }, { grunge: 0.42, color: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24,.11,.05), smoothstep(.62,.8, texture2D(uNz, vWP.xz*.09 + vWP.y*.13).r)*.55);', key: 'metal' });
    M.rock = std({ vertexColors: true, color: th.rock || '#7f7b74', roughness: 0.95 }, { grunge: 0.55, key: 'rock', color: this.snowy ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86,.91,.97), smoothstep(.45,.75,vWN.y));' : '' });
    M.crowd = std({ vertexColors: true, roughness: 0.9 }, { grunge: 0, neige: '', key: 'crowd', vert: 'transformed.y += max(0., sin(uTime*(5.+fract(instanceMatrix[3].x*3.7)*4.) + instanceMatrix[3].x*9.1 + instanceMatrix[3].z*5.3))*.26;' });
    M.cloth = std({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }, { grunge: 0.1, ao: 0, neige: '', key: 'cloth', vert: 'transformed.z += sin(uTime*7. - position.x*3.2 + instanceMatrix[3].x)*.2*position.x;' });
    const lc = new THREE.Color(th.lampCol || '#ffe2b0');
    M.lampglow = this.keep(new THREE.MeshBasicMaterial({ color: lc.clone().multiplyScalar(th.night > 0.2 ? 5 : 1) })); this.lampC = lc;
    M.winglow = this.keep(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffbe62').multiplyScalar(1.8) }));
    const leafs = th.leaf || [['#4d6b2f', '#67853d', '#3b5424'], ['#6d7a35', '#8a9444', '#525c28'], ['#45643a', '#5a7f48', '#33502b']];
    for (let i = 0; i < 3; i++) { const t = this.keep(TX.leafTex(leafs[i % leafs.length], th.nu ? 'nu' : 'leaf')); M['leaf' + i] = std({ map: t, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.88 }, { grunge: 0.2, ao: 0.4, key: 'leaf', vert: 'transformed.xz += sin(uTime*1.4 + position.y*1.3 + position.x*2.)*.05;' }); }
    M.palm = std({ map: this.keep(TX.leafTex(['#3f7a45', '#56945a', '#2f5e38'], 'palm')), vertexColors: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.8 }, { grunge: 0.1, ao: 0, key: 'palm', vert: 'transformed.y += sin(uTime*1.7 + position.x*1.1 + position.z)*.12*length(position.xz)*.4;' });
    [['#b5432a', 'ZINC'], ['#1f5e86', 'ÉCUME'], ['#c98a1b', 'ROTONDE'], ['#3f6b4f', 'CALE 7'], ['#8d8f92', 'NORD-FER']].forEach(([c, l], i) => { M['cont' + i] = std({ map: this.keep(TX.containerTex(c, l)), roughness: 0.6, metalness: 0.25 }, { grunge: 0.3 }); }); if (this.T.table) matieres(this);
  }

  // --- barrières : contour du champ de distance (marching squares) ----------
  traceWalls() {
    const T = this.T, iso = 0.12, { gw, gh, wall } = T, segs = new Map(), key = (a, b) => a * 100000 + b;
    const pt = {}, V = (i, j) => wall[j * gw + i] - iso;
    const edge = (i, j, h) => { const k = key(j * gw + i, h ? 1 : 0); if (!pt[k]) { const a = V(i, j), b = h ? V(i + 1, j) : V(i, j + 1), t = a / (a - b); pt[k] = h ? [T.x0 + i + t, T.y0 + j] : [T.x0 + i, T.y0 + j + t]; } return k; };
    const link = (a, b) => { (segs.get(a) || segs.set(a, []).get(a)).push(b); (segs.get(b) || segs.set(b, []).get(b)).push(a); };
    for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) {
      const c = (V(i, j) < 0 ? 1 : 0) | (V(i + 1, j) < 0 ? 2 : 0) | (V(i + 1, j + 1) < 0 ? 4 : 0) | (V(i, j + 1) < 0 ? 8 : 0); if (!c || c === 15) continue;
      const t = () => edge(i, j, 1), b = () => edge(i, j + 1, 1), l = () => edge(i, j, 0), r = () => edge(i + 1, j, 0);
      switch (c) { case 1: case 14: link(l(), t()); break; case 2: case 13: link(t(), r()); break; case 3: case 12: link(l(), r()); break; case 4: case 11: link(r(), b()); break; case 6: case 9: link(t(), b()); break; case 7: case 8: link(l(), b()); break; case 5: link(l(), t()); link(r(), b()); break; case 10: link(t(), r()); link(l(), b()); break; }
    }
    const seen = new Set(), out = [];
    for (const s of segs.keys()) {
      if (seen.has(s)) continue; const L = [s]; seen.add(s); let cur = s;
      for (;;) { const nx = segs.get(cur).find((q) => !seen.has(q)); if (nx === undefined) break; seen.add(nx); L.push(nx); cur = nx; }
      let P = L.map((q) => pt[q]); if (P.length < 30) continue;
      for (let it = 0; it < 5; it++) P = P.map((p, i) => { const a = P[(i - 1 + P.length) % P.length], b = P[(i + 1) % P.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
      let len = 0; const cum = [0]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; len += Math.hypot(b[0] - a[0], b[1] - a[1]); cum.push(len); }
      const n = Math.round(len / 1), Q = []; let k = 0; for (let i = 0; i < n; i++) { const s2 = (i / n) * len; while (cum[k + 1] < s2) k++; const a = P[k], b = P[(k + 1) % P.length], f = (s2 - cum[k]) / (cum[k + 1] - cum[k] || 1); Q.push([lerp(a[0], b[0], f), lerp(a[1], b[1], f)]); }
      // oriente : la normale (-dy, dx) doit pointer vers l'extérieur du couloir
      const a = Q[0], b = Q[1], nx = -(b[1] - a[1]), ny = b[0] - a[0]; if (T.wallAt(a[0] + nx * 1.5, a[1] + ny * 1.5) < T.wallAt(a[0] - nx * 1.5, a[1] - ny * 1.5)) Q.reverse();
      out.push(Q);
    }
    return out;
  }
  buildBarriers() {
    const { T, th, scene, R } = this, add = (g, m) => { const q = new THREE.Mesh(this.keep(g), m); q.castShadow = q.receiveShadow = true; scene.add(q); return q; };
    const PROF = {
      jersey: [[0.02, 0], [0.05, 0.22], [0.24, 0.42], [0.3, 0.98], [0.36, 1.03], [0.54, 1.03], [0.6, 0.98], [0.66, 0.42], [0.85, 0.22], [0.88, 0]],
      stone: [[0, 0], [0.03, 1.02], [0.1, 1.1], [0.95, 1.1], [1.02, 1.02], [1.05, 0]],
      snowbank: [[-0.12, 0], [0.12, 0.42], [0.5, 0.86], [1, 1.08], [1.6, 0.95], [2.3, 0.5], [3, 0]],
      log: [[0.05, 0.1], [0, 0.34], [0.12, 0.58], [0.34, 0.68], [0.56, 0.58], [0.68, 0.34], [0.6, 0.1]],
      rail: [[0.1, 0.36], [0.02, 0.44], [0.1, 0.56], [0.02, 0.68], [0.1, 0.78], [0.18, 0.78], [0.16, 0.36]],
    };
    const g = this.sg; this.wallPts = []; this.town = !!T.arena?.obst.some((q) => q.bloc || q.rond || q.but);
    for (const L of this.contours) {
      if (this.town) { const q = isBlock(T, L); if (q) { add(sweep(L, [[-0.02, 0], [0.02, 0.15], [0.09, 0.18], [1.1, 0.18]], { closed: true, color: (i, j, d) => (q.but ? '#e8e8e2' : d % 1.4 < 0.07 ? '#5d5953' : ['#a39d92', '#99938a', '#aca69a'][Math.floor(d / 1.4) % 3]), crisp: true }), this.M.vc); for (const [w, a] of [[2.6, 0.16], [1.2, 0.26]]) { g.strokeStyle = `rgba(12,10,12,${a})`; g.lineWidth = w; g.beginPath(); L.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.stroke(); } continue; } }
      const info = L.map(([x, y], i) => { const id = T.nearestIdx(x, y), n = L.length, a = L[(i + n - 1) % n], b = L[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, side = Math.sign(T.offsetAt(id, x, y)); let kk = 0; for (let q = -4; q <= 4; q++) kk += T.k[(id + q + T.n) % T.n]; kk /= 9; return { x, y, nx, ny, id, corner: -kk * side, k: Math.abs(kk), near: T.roadAt(x, y) < 9 }; });
      const hors = this.ouv ? info.map((p) => (p.hors = this.ouv.coupe(p.x, p.y))) : T.vide ? info.map((p) => (p.hors = T.vide(p.x, p.y) > -0.5)) : null; this.wallPts.push(info);
      const corner = info.map((p, i) => { let v = 0; for (let q = -3; q <= 3; q++) v = Math.max(v, info[(i + q + info.length) % info.length].corner); return v > 0.02; });
      const seed = R() * 50, trou = info.map((p, i) => !!hors?.[i] || T.arena?.sport === 'froussard' && p.x > QUAI.bord - 0.5 || !!this.voie && aVoie(this.voie, p.x, p.y) < 2.9), use2 = info.map((p, i) => !trou[i] && th.wall2 !== 'rockwall' && !corner[i] && vnoise(i * 0.03 + seed, 1.5, 9) > 0.56);
      const kerbA = th.kerb[0], kerbB = th.kerb[1];
      const colJ = (i, j, s) => { const b = Math.floor(s / 3 + 0.01); if (corner[i]) return b % 2 ? kerbA : kerbB; return b % 7 === 3 ? kerbA : ['#a39d90', '#aaa598', '#9a9487'][b % 3]; };
      const runs = (flag) => { const a = []; const n = L.length; let st = flag.findIndex((f, i) => f && !flag[(i + n - 1) % n]); if (st < 0) return flag[0] ? [null] : []; for (let c = 0; c < n; c++) { const i = (st + c) % n; if (flag[i]) { if (!a.length || !flag[(i + n - 1) % n]) a.push([]); a[a.length - 1].push(i); } } return a.filter((q) => q.length > 5); };
      const main = use2.map((v, i) => !v && !trou[i]);
      for (const run of runs(main)) {
        const line = run ? run.map((i) => L[i]) : L, map = run || L.map((_, i) => i), w = th.wall; if (PROFILS[w]) { add(sweep(line, PROFILS[w], { closed: !run, color: (i, j, s) => (corner[map[i]] && w === 'sucre' && Math.floor(s / 1.05) % 2 ? kerbA : TEINTE[w](i, j, s)), crisp: true }), METAL[w] ? this.M.chrome : this.M.vc); continue; }
        const col = w === 'jersey' ? (i, j, s) => colJ(map[i], j, s) : w === 'stone' ? (i, j, s) => { const b = Math.floor(s / 1.1), m = s % 1.1 < 0.09; return m ? '#4a433a' : ['#94887a', '#867a6c', '#9d9183', '#7d7264'][(b * 7 + j) % 4]; } : w === 'snowbank' ? (i, j) => (j < 2 ? '#c3d3e6' : '#f2f7fc') : (i, j, s) => (s % 5 < 0.12 ? '#2e2116' : ['#6e4d30', '#7a5636', '#644529'][Math.floor(s / 5) % 3]);
        add(sweep(line, PROF[w], { closed: !run, color: col, crisp: w !== 'snowbank' }), w === 'snowbank' ? this.M.vc : this.M.vc);
        if (w === 'log') { const up = sweep(line, PROF.log.map(([a, b]) => [a + 0.02, b + 0.52]), { closed: !run, color: col }); add(up, this.M.vc); }
      }
      const posts = new Mesher();
      for (const run of runs(use2)) { if (!run) continue; const line = run.map((i) => L[i]); if (PROFILS[th.wall2]) { add(sweep(line, PROFILS[th.wall2], { closed: false, color: TEINTE[th.wall2], crisp: true }), METAL[th.wall2] ? this.M.chrome : this.M.net); continue; } add(sweep(line, PROF.rail, { closed: false, color: (i, j) => (j === 1 || j === 3 ? '#d5d8da' : '#a7abae') }), this.M.metal); run.forEach((i, c) => { if (c % 3 === 0) { const p = info[i]; posts.box(0.12, 0.86, 0.14, '#6f7478', p.x + p.nx * 0.26, 0.43, p.y + p.ny * 0.26, -Math.atan2(p.ny, p.nx)); if (c % 9 === 0) posts.box(0.05, 0.12, 0.12, '#ff7a1a', p.x + p.nx * 0.05, 0.66, p.y + p.ny * 0.05, -Math.atan2(p.ny, p.nx)); } }); }
      if (!posts.empty) add(posts.build(), this.M.metal);
      // piles de pneus à l'extérieur des virages serrés
      info.forEach((p, i) => { if (!this.town && !p.hors && !T.arena?.lane && !T.arena?.sport && p.corner > 0.034 && p.near && i % 1 === 0) this.put((th.pneu || ['tyres', 'tyresR'])[Math.floor(i / 3) % 2 ? 0 : 1], p.x - p.nx * 0.2, p.y - p.ny * 0.2, R() * 6, 0.92, { ao: 0 }); });
      // ombre de contact de la barrière
      if (hors || !trou.some(Boolean)) for (const [w, a] of [[3.4, 0.14], [2.2, 0.2], [1.3, 0.3]]) { g.strokeStyle = `rgba(12,10,12,${a})`; g.lineWidth = w; g.beginPath(); L.forEach((p, i) => { const q = info[i]; const x = p[0] + q.nx * 0.4, y = p[1] + q.ny * 0.4; i && !trou[i] ? g.lineTo(x, y) : g.moveTo(x, y); }); if (!hors) g.closePath(); g.stroke(); }
    }
  }

  // --- décor -----------------------------------------------------------------
  put(type, x, y, a = 0, s = 1, { v = 0, color = null, ao = 1, h = null, sy = 1 } = {}) {
    const cell = `${type}|${v}|${Math.floor(x / 70)}|${Math.floor(y / 70)}`; if (!this.inst.has(cell)) this.inst.set(cell, { type, v, items: [] });
    this.inst.get(cell).items.push({ m: mat(x, h ?? this.H(x, y), y, 0, -a, 0, s, s * sy, s), color });
    if (ao) this.ao(x, y, ao * s * 1.5, 0.5);
  }
  free(x, y, r, gap = 1.6) { if (this.ouv?.pris(x, y, r)) return false; if (this.voie && aVoie(this.voie, x, y) < r + 2.9) return false; if (this.town && inBlock(this.T, x, y, r)) return false; if (this.T.wallAt(x, y) < r + gap || this.sea(x, y) > -r - 1) return false; for (const o of this.occ) if ((o[0] - x) ** 2 + (o[1] - y) ** 2 < (o[2] + r) ** 2) return false; return true; }
  take(x, y, r) { this.occ.push([x, y, r]); }
  // cherche des emplacements : [distance au mur min, max], rayon
  scatter(n, r, dmin, dmax, fn, { gap = 1.6, tries = 40, dens = null } = {}) {
    const { T, R } = this; let c = 0;
    for (let i = 0; i < n * tries && c < n; i++) { let x, y; if (R() < 0.8) { const L = R.pick(this.wallPts), p = R.pick(L), o = r + dmin + (Math.min(dmax, 26) - dmin) * R() ** 1.35; x = p.x + p.nx * o + R.range(-2, 2); y = p.y + p.ny * o + R.range(-2, 2); } else { x = R.range(T.x0 - 20, T.x1 + 20); y = R.range(T.y0 - 20, T.y1 + 20); } const w = T.wallAt(x, y); if (w < dmin + r || w > dmax + r || (dens && dens(x, y) < R()) || !this.free(x, y, r, gap)) continue; this.take(x, y, r); fn(x, y, c, w); c++; } return c;
  }
  along(step, d, fn, flt = () => true) { for (const I of this.wallPts) for (let i = 0; i < I.length; i += step) { const p = I[i]; if (!p.hors && flt(p, i)) fn(p.x + p.nx * d, p.y + p.ny * d, Math.atan2(-p.ny, -p.nx), p, i); } }

  building(x, y, w, d, h, a, o = {}) { // immeuble : façades + toit
    const { R } = this, B = (this.bld ||= {}), wk = o.wall || 'a', rk = o.roof || 'flat'; const H0 = this.H(x, y);
    const F = (B[wk] ||= new Mesher()), T = (B['r' + rk] ||= new Mesher()), D = (B.det ||= new Mesher()), base = mat(x, H0, y, 0, -a, 0);
    const box = new THREE.BoxGeometry(w, h, d); box.translate(0, h / 2, 0); const u = box.attributes.uv; const cellS = 11;
    for (let i = 0; i < 24; i++) { const f = i >> 2; if (f === 2 || f === 3) continue; const ww = f < 2 ? d : w; u.setXY(i, (u.getX(i) * ww) / cellS, (u.getY(i) * h) / cellS); }
    const side = box.clone(); const idx = Array.from(box.index.array); side.setIndex([...idx.slice(0, 12), ...idx.slice(24)]); F.add(side, o.tint || '#ffffff', base);
    if (o.gable) { const rh = Math.min(w, d) * 0.32, L = w + 0.8, hw2 = d / 2 + 0.5, P = [], U = []; const q = (A, b, c, e) => { P.push(...A, ...b, ...c, ...A, ...c, ...e); U.push(0, 0, L / 6, 0, L / 6, 1, 0, 0, L / 6, 1, 0, 1); }; q([-L / 2, h - 0.1, hw2], [L / 2, h - 0.1, hw2], [L / 2, h + rh, 0], [-L / 2, h + rh, 0]); q([L / 2, h - 0.1, -hw2], [-L / 2, h - 0.1, -hw2], [-L / 2, h + rh, 0], [L / 2, h + rh, 0]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); T.add(g, o.roofTint || '#ffffff', base); for (const s of [-1, 1]) { const t = new THREE.BufferGeometry(); const A = [s * w / 2, h, d / 2], b = [s * w / 2, h, -d / 2], c = [s * w / 2, h + rh * 0.96, 0]; t.setAttribute('position', new THREE.Float32BufferAttribute(s > 0 ? [...A, ...b, ...c] : [...b, ...A, ...c], 3)); t.computeVertexNormals(); D.add(t, o.gcol || '#8a8172', base); } D.add(boxGeo(0.7, 1.5, 0.7), '#7c5a48', base.clone().multiply(mat(w * 0.25, h + rh * 0.8, d * 0.14))); }
    else {
      const top = new THREE.PlaneGeometry(w, d); top.rotateX(-Math.PI / 2); top.translate(0, h, 0); const tu = top.attributes.uv; for (let i = 0; i < 4; i++) tu.setXY(i, tu.getX(i) * w / 9, tu.getY(i) * d / 9); T.add(top, o.roofTint || '#ffffff', base);
      for (const s of [-1, 1]) { D.add(boxGeo(w + 0.3, 0.55, 0.3), '#77726a', base.clone().multiply(mat(0, h + 0.2, s * d / 2))); D.add(boxGeo(0.3, 0.55, d + 0.3), '#77726a', base.clone().multiply(mat(s * w / 2, h + 0.2, 0))); }
      const n = Math.floor(w * d / 34); for (let i = 0; i < n; i++) { const px = R.range(-0.36, 0.36) * w, pz = R.range(-0.36, 0.36) * d, k = R.int(0, 2); if (k === 0) { D.add(boxGeo(1.5, 0.8, 1.2), '#b9bcbd', base.clone().multiply(mat(px, h + 0.4, pz))); D.add(cylGeo(0.42, 0.42, 0.1, 14), '#33363a', base.clone().multiply(mat(px, h + 0.84, pz))); } else if (k === 1) D.add(cylGeo(0.2, 0.2, 1.1, 8), '#8f9498', base.clone().multiply(mat(px, h + 0.5, pz))); else { D.add(boxGeo(1.5, 1.4, 1.5), '#6d6a64', base.clone().multiply(mat(px, h + 0.6, pz))); } }
    }
    this.aoBox(x, y, w, d, a, 0.6);
  }
  finishBuildings(night) {
    if (!this.bld) return; const pal = this.facades || { a: '#a5917a', b: '#8c97a0', c: '#b06a4a' }, B = this.bld;
    const mk = (m, mt) => { const q = new THREE.Mesh(this.keep(m.build()), mt); q.castShadow = q.receiveShadow = true; this.scene.add(q); };
    let s = 1; for (const k of ['a', 'b', 'c']) if (B[k]) { const [t, e] = TX.facadeTex(pal[k], { night, seed: s++ }); this.keep(t); this.keep(e); const fm = this.keep(lit(new THREE.MeshStandardMaterial({ map: t, emissiveMap: e, emissive: '#ffffff', emissiveIntensity: night > 0.05 ? 1.7 : 0, vertexColors: true, roughness: 0.75 }), { grunge: 0.2, ao: 0.6, neige: this.neige })); this.nuitM.push([fm, 1.7]); mk(B[k], fm); }
    const roofs = { rflat: ['#6e6b67', 'flat'], rsheet: ['#7d868a', 'sheet'], rtile: ['#a34d2c', 'tile'], rsnow: ['#eef4fa', 'flat'] };
    for (const k in roofs) if (B[k]) { const t = this.keep(TX.roofTex(...roofs[k], 3)); mk(B[k], this.keep(lit(new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.8, metalness: k === 'rsheet' ? 0.25 : 0 }), { grunge: 0.25, ao: 0, neige: this.neige }))); }
    if (B.det) mk(B.det, this.M.vc);
  }
  sign(x, y, txt, col, w, h, z) { // enseigne inclinée vers la caméra
    const c = TX.cv(512, 128), g = c.getContext('2d'); g.fillStyle = '#0a0810'; g.fillRect(0, 0, 512, 128); g.strokeStyle = col; g.lineWidth = 7; g.strokeRect(9, 9, 494, 110); g.font = '800 78px "FR Titre", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = col; g.shadowBlur = 22; g.fillStyle = col; g.fillText(txt, 256, 69, 460); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.75)'; g.font = '600 78px "FR Titre", Impact, sans-serif'; g.fillText(txt, 256, 69, 460);
    const t = this.keep(TX.tex(c, { repeat: false })), m = this.keep(new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(2.4, 2.4, 2.4) })), q = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(w, h)), m); q.position.set(x, z, y); q.rotation.x = -0.85; this.scene.add(q);
    this.flicker ||= []; if (this.R.chance(0.35)) this.flicker.push({ m, s: this.R() * 9 }); this.glow(x, y + 3, 15, col, 0.85);
  }

  decorate() {
    if (this.T.table) { miniature(this); return; } const { T, th, R, pockets: P } = this, name = T.def.theme, ph = (p, da = 0) => p && this.free(p.x, p.y, 1, 1);
    // tribune et public près de la ligne de départ
    const st = T.at(10, 0), up = Math.sign(-(T.tx[0]) || 1);
    this.crowdCols = ['#d9280f', '#1f5fd6', '#ffc814', '#f3efe6', '#3aa655', '#e84393', '#2b2f36', '#ff7a00', '#19c3b2'];
    const stand = (s, side) => { const p = T.at(s, 0); const o = T.hw[p.i] + 7.2, x = p.x - Math.sin(p.a) * o * side, y = p.y + Math.cos(p.a) * o * side; const tx = x - Math.sin(p.a) * 3 * side, ty = y + Math.cos(p.a) * 3 * side; if (!this.free(tx, ty, 6, 0)) return false; this.take(tx, ty, 8); const a = p.a + (side > 0 ? Math.PI : 0); this.put('stand', x, y, a, 1, { ao: 0 }); this.aoBox(tx, ty, 15, 7, a, 0.6); const ca = Math.cos(a), sa = Math.sin(a); for (let r = 0; r < 6; r++) for (let i = 0; i < 17; i++) if (R.chance(0.82)) { const lx = (i - 8) * 0.8 + R.range(-0.15, 0.15), lz = -r * 1.02 + 0.05; this.put('person', x + ca * lx - sa * lz, y + sa * lx + ca * lz, a + R.range(-0.3, 0.3), R.range(0.9, 1.1), { v: R.int(0, 2), color: R.pick(this.crowdCols), ao: 0, h: 0.72 + r * 0.62 }); } return true; };
    if (T.arena) { this.bowl(); if (this.town) this.pockets = []; } else for (const s of [2, 20, 38, -16]) for (const side of [1, -1]) if ((side > 0) === (Math.cos(T.at(s).a) > 0) || name === 'arena') stand(s, side * -1);
    if (name === 'arena' && !T.arena) for (let s = 60; s < T.len - 30; s += 34) for (const side of [1, -1]) if (R.chance(0.75)) stand(s, side);
    // panneaux des commanditaires, lisibles depuis la caméra
    const boards = []; let bi = R.int(0, 7);
    this.along(15, 0.55, (x, y, a, p) => { if (this.free(x, y, 0.1, 0.1)) boards.push([x, y, a, bi++]); }, (p) => p.ny < -0.86 && p.k < 0.02 && p.near);
    for (let k = 0; k < 8; k++) { const L = boards.filter((b) => b[3] % 8 === k); if (!L.length) continue; const t = this.keep(TX.sponsorTex(k)), m = this.keep(lit(new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: th.night * 0.35 }), { grunge: 0.1, ao: 0 })), g = this.keep(new THREE.PlaneGeometry(6.6, 2.05)), q = new THREE.InstancedMesh(g, m, L.length); this.nuitM.push([m, 0.35]); L.forEach(([x, y, a], i) => { q.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 1.6, y).multiply(new THREE.Matrix4().makeRotationY(-a + Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationX(-0.55))); this.take(x, y, 3); }); q.castShadow = true; this.scene.add(q); }
    // lampadaires
    if (th.lamps) this.along(Math.round(24 / th.lamps ** 0.5), 1.35, (x, y, a, p) => { if (!this.free(x, y, 0.4, 0.3)) return; this.take(x, y, 0.6); this.put('lamp', x, y, a, 1, { ao: 0.4 }); this.lights.push([x + Math.cos(a) * 5, y + Math.sin(a) * 5, 17, th.lampCol || '#ffdca8', 0.95 * Math.min(1, th.night + 0.1)]); }, (p) => p.near);
    if (T.arena?.obst.some((q) => q.bloc)) city(this); if (T.arena?.goal) pitch(this); if (T.arena?.lane) { lane(this); this.pockets.length = 0; } if (T.arena?.drag) { dragstrip(this); this.pockets.length = 0; } if (T.arena?.sport) terrain(this); this[name](this.town || T.arena?.lane || T.arena?.drag || T.arena?.sport ? [] : P);
    // petits objets au bord de la piste
    const junk = { port: ['barrel', 'crate', 'cone'], quarry: ['barrel', 'cone', 'rocks'], forest: ['stump', 'crate', 'barrel'], neon: ['cone', 'crate', 'bush'], desert: ['barrel', 'crate', 'rocks'], snow: ['crate', 'barrel', 'rocks'], refinery: ['barrel', 'barrel', 'cone'], arena: ['barrel', 'crate', 'tent'] }[name];
    this.scatter(70, 0.8, 0.6, 7, (x, y) => { const k = R.pick(junk), v = R.int(0, 2); this.put(k, x, y, R() * 6, 1, { v }); if (k === 'barrel') for (let i = 0; i < R.int(0, 3); i++) this.put(k, x + R.range(-1, 1), y + R.range(-1, 1), 0, 1, { v }); }, { gap: 0.8 });
    this.scatter(18, 2.4, 0.5, 5, (x, y) => this.put('tent', x, y, R() * 6, 1, { v: R.int(0, 2) }), { tries: 6 });
    this.finishBuildings(th.night > 0.5 ? 0.55 : th.night > 0.1 ? 0.25 : 0);
  }
  // tribunes tout autour d'une arène
  bowl() {
    const { T, R } = this, A = T.arena, E = edge(A, 360), n = A.stands ?? 18; for (let k = 0; k < n; k++) { const i = Math.round(((k + 0.5) / n) * 360) % 360, [x0, y0] = E[i], [xa, ya] = E[(i + 355) % 360], [xb, yb] = E[(i + 5) % 360], t = Math.atan2(yb - ya, xb - xa), nx = Math.sin(t), ny = -Math.cos(t), x = x0 + nx * 3.6, y = y0 + ny * 3.6, tx = x + nx * 3, ty = y + ny * 3; if (this.sea(tx, ty) > -9 || !this.free(tx, ty, 5, 0)) continue; this.take(tx, ty, 7.6); const a = t, ca = Math.cos(a), sa = Math.sin(a); this.put('stand', x, y, a, 1, { ao: 0 }); this.aoBox(tx, ty, 15, 7, a, 0.6); for (let r = 0; r < 6; r++) for (let j = 0; j < 17; j++) if (R.chance(0.82)) { const lx = (j - 8) * 0.8 + R.range(-0.15, 0.15), lz = -r * 1.02 + 0.05; this.put('person', x + ca * lx - sa * lz, y + sa * lx + ca * lz, a + R.range(-0.3, 0.3), R.range(0.9, 1.1), { v: R.int(0, 2), color: R.pick(this.crowdCols), ao: 0, h: 0.72 + r * 0.62 }); } }
  }
  trees(n, r, dmin, dmax, type, vs, sc, dens) { const R = this.R; this.scatter(n, r, dmin, dmax, (x, y) => this.put(type, x, y, R() * 6.28, R.range(...sc), { v: R.pick(vs), color: null, ao: 1.35, sy: R.range(0.9, 1.15) }), { gap: 0.4, dens }); }

  port(P) {
    const { R, T } = this; this.facades = { a: '#9a8a78', b: '#7e8a92', c: '#a8563a' };
    if (P[0]) { this.put('gantry', P[0].x, P[0].y, 0.3, 0.62, { ao: 5 }); this.take(P[0].x, P[0].y, 9); }
    for (const [i, x] of [-70, 10, 78].entries()) { this.put('ship', x, this.seaY + 7.4, i === 1 ? Math.PI : 0, 1, { h: -1.3, ao: 0 }); if (i !== 1) { this.put('gantry', x + 14, this.seaY - 7, 0, 1, { ao: 5 }); this.take(x + 14, this.seaY - 7, 7); } for (let k = 0; k < 9; k++) this.put('container', x + (i === 1 ? -1 : 1) * (-5 + (k % 5) * 6.3 * 0.98), this.seaY + 6 + ((k / 5) | 0) * 2.7, 0, 0.98, { v: R.int(0, 4), h: 1, ao: 0 }); }
    const box = (x, y, a, lv) => { for (let l = 0; l < lv; l++) this.put('container', x + R.range(-0.2, 0.2), y, a + R.range(-0.03, 0.03), 1, { v: R.int(0, 4), h: l * 2.6, ao: 0 }); this.aoBox(x, y, 6.1, 2.5, a, 0.6); };
    this.scatter(44, 5.4, 0.6, 16, (x, y, i, w) => { const a = R.chance(0.7) ? 0 : 1.5708, ca = Math.cos(a), sa = Math.sin(a); for (let k = -1; k <= 1; k++) box(x - sa * k * 2.75, y + ca * k * 2.75, a, Math.min(3, R.int(1, 2 + (w > 9 ? 1 : 0)))); });
    this.scatter(90, 3.2, 0.5, 14, (x, y) => box(x, y, R() * 3.14, R.int(1, 2)));
    this.scatter(16, 9, 6, 60, (x, y, i, w) => this.building(x, y, R.range(12, 17), R.range(9, 12), R.range(4, 6), R.pick([0, 1.5708]), { wall: R.pick(['a', 'b', 'c']), roof: 'sheet', gable: true, roofTint: R.pick(['#ffffff', '#d9a58c', '#a9c0c9']) }));
    for (let i = 0; i < 16; i++) this.put('boat', R.range(T.x0, T.x1), this.seaY + R.range(16, 40), R() * 6, 1, { v: R.int(0, 2), h: -1.7, ao: 0 });
  }
  quarry(P) {
    const { R } = this; if (P[0]) { this.put('excavator', P[0].x, P[0].y, R() * 6, 1.1, { ao: 3 }); this.take(P[0].x, P[0].y, 7); } if (P[1]) { this.put('dumper', P[1].x, P[1].y, R() * 6, 1.1, { ao: 3 }); this.take(P[1].x, P[1].y, 5); }
    this.scatter(5, 5, 1, 14, (x, y, i) => this.put(i % 2 ? 'excavator' : 'dumper', x, y, R() * 6, 1, { ao: 3 }));
    this.scatter(20, 3.2, 0.6, 12, (x, y) => this.put('pile', x, y, R() * 6, R.range(0.7, 1.15), { ao: 2.4 }));
    this.scatter(150, 1.5, 0.2, 26, (x, y) => this.put('rock', x, y, R() * 6, R.range(0.6, 2.1), { v: R.int(0, 3), sy: R.range(0.8, 1.3) }), { gap: 0.4 });
    this.scatter(9, 4, 2, 14, (x, y) => this.put('shed', x, y, R() * 6, 1, { v: 1, ao: 2.6 }));
    this.trees(70, 1.6, 10, 60, 'pine', [0], [0.8, 1.3]); this.trees(90, 1, 1, 40, 'bush', [0, 1, 2], [0.7, 1.3]);
  }
  forest(P) {
    const { R } = this; this.scatter(6, 5, 1, 12, (x, y) => this.put('shed', x, y, R() * 6, 1.15, { v: R.int(0, 2), ao: 2.8 })); this.scatter(26, 3.2, 0.5, 10, (x, y) => this.put('logs', x, y, R() * 3, 1, { ao: 2.2 }));
    this.trees(560, 1.7, 0.5, 70, 'tree', [0, 0, 1, 1, 2], [0.72, 1.3], (x, y) => 0.25 + 0.75 * smooth(0.38, 0.56, fbm(x * 0.03, y * 0.03, 3, 4)));
    this.trees(190, 1.4, 1, 60, 'pine', [0], [0.8, 1.35]); this.trees(150, 0.9, 0.2, 14, 'bush', [0, 1, 2], [0.6, 1.2]);
    this.scatter(60, 1.1, 0.2, 16, (x, y) => this.put('rock', x, y, R() * 6, R.range(0.5, 1.2), { v: R.int(0, 3) }), { gap: 0.4 });
  }
  desert(P) {
    const { R } = this; P.slice(0, 3).forEach((p, i) => { this.put('plane', p.x, p.y, [0.35, 2.3, -0.8][i], 0.92, { v: i, ao: 5 }); this.take(p.x, p.y, 11); });
    this.scatter(13, 9.5, 0.8, 34, (x, y, i) => this.put('plane', x, y, R() * 6, 0.9, { v: i % 3, ao: 5 })); this.scatter(14, 1.8, 0.6, 10, (x, y) => this.put('jet', x, y, R() * 6, 1, {}));
    this.scatter(4, 7, 3, 20, (x, y) => this.put('hut', x, y, R() * 6, 1, { ao: 5 })); this.scatter(110, 1.3, 0.3, 40, (x, y) => this.put('rock', x, y, R() * 6, R.range(0.5, 1.7), { v: R.int(0, 3) }), { gap: 0.4 });
    this.scatter(110, 0.8, 0.6, 50, (x, y) => this.put('cactus', x, y, R() * 6, R.range(0.7, 1.3), {})); this.trees(220, 0.7, 0.3, 40, 'bush', [1], [0.4, 0.9]);
  }
  snow(P) {
    const { R } = this; this.scatter(12, 4.4, 1, 12, (x, y) => { this.put('chalet', x, y, R() * 6, 1, { v: R.int(0, 1), ao: 2.8 }); this.lights.push([x, y, 9, '#ffb45c', 0.5]); });
    for (let i = 0; i < 7; i++) { const u = i / 6, x = lerp(T0(this).x0 - 10, T0(this).x1 + 10, u), y = lerp(this.bb.y1 - 30, this.bb.y0 + 10, u); if (this.free(x, y, 1, 1)) { this.put('pylon', x, y, -0.5, 1.1, {}); this.take(x, y, 1.5); } }
    this.trees(620, 1.3, 0.8, 70, 'pine', [1], [0.7, 1.4], (x, y) => 0.2 + 0.8 * smooth(0.4, 0.58, fbm(x * 0.03 + 4, y * 0.03, 3, 6)));
    this.scatter(110, 1.6, 0.6, 30, (x, y) => this.put('rock', x, y, R() * 6, R.range(0.8, 2.8), { v: R.int(0, 3), sy: 1.25 }), { gap: 0.6 });
  }
  refinery(P) {
    const { R } = this, flame = (x, y, s = 1) => { this.put('flare', x, y, 0, s, {}); this.take(x, y, 1.6); this.flames.push({ x, y, z: 10.6 * s + this.H(x, y) }); this.lights.push([x, y, 26, '#ff7a22', 0.8]); };
    P.slice(0, 4).forEach((p, i) => { if (i % 2) { this.put('tower', p.x, p.y, 0.4, 1, { ao: 4 }); this.take(p.x, p.y, 4.6); } else { this.put('tank', p.x, p.y, 0, 1.15, { v: i % 3, ao: 4.4 }); this.take(p.x, p.y, 6.4); } });
    this.scatter(6, 1.6, 1.5, 9, (x, y) => flame(x, y)); this.scatter(34, 5.2, 0.6, 30, (x, y) => this.put('tank', x, y, R() * 6, R.range(0.8, 1.15), { v: R.int(0, 2), ao: 3.9 })); this.scatter(14, 3.4, 1, 18, (x, y) => this.put('sphere', x, y, 0, 1, { ao: 2.6 })); this.scatter(12, 4.4, 2, 24, (x, y) => { this.put('tower', x, y, R.pick([0, 1.57]), 1, { ao: 3 }); this.lights.push([x, y, 11, '#cfe4ff', 0.55]); });
    this.scatter(70, 5.6, 0.3, 20, (x, y) => { const a = R.pick([0, 1.5708]); this.put('pipes', x, y, a, 1, { ao: 0 }); this.aoBox(x, y, 12, 2.4, a, 0.5); }, { gap: 0.8 }); this.scatter(14, 4.2, 1.5, 24, (x, y) => this.put('shed', x, y, R.pick([0, 1.57]), 1.1, { v: 1, ao: 3 }));
  }
  arena(P) {
    const { R } = this; this.facades = { a: '#b59c80', b: '#a78a70', c: '#c2a78a' }; if (P[0]) { this.put('turret', P[0].x, P[0].y, 0, 1.2, { ao: 3.4 }); this.take(P[0].x, P[0].y, 5); }
    this.scatter(9, 3.8, 1.2, 9, (x, y) => this.put('turret', x, y, R(), 1, { ao: 3 })); this.scatter(9, 1.6, 0.8, 5, (x, y) => { const p = T0(this).at(T0(this).nearestIdx(x, y) * T0(this).ds); this.put('spot', x, y, Math.atan2(p.y - y, p.x - x) - Math.PI / 2, 1, {}); this.lights.push([lerp(x, p.x, 0.9), lerp(y, p.y, 0.9), 21, '#fff1d8', 0.9]); });
    this.scatter(60, 1, 0.3, 3, (x, y) => this.put('flag', x, y, 0, 1, { v: R.int(0, 3), ao: 0.4 }));
    this.scatter(80, 6.6, 1.5, 70, (x, y) => this.building(x, y, R.range(7, 11), R.range(6, 8), R.range(3.2, 6), R.range(0, 3.14), { wall: R.pick(['a', 'b', 'c']), roof: 'tile', gable: true, roofTint: R.pick(['#ffffff', '#ffd9c0', '#d9b8a8']), gcol: '#a58d72' })); this.trees(110, 2, 0.8, 60, 'tree', [0], [0.7, 1.05]); this.trees(60, 0.9, 0.3, 14, 'bush', [0], [0.7, 1.1]);
  }
  neon(P) {
    const { R, T, scene } = this; this.facades = { a: '#5b4a6e', b: '#3f5572', c: '#7a4458' };
    if (P[0]) { // grande roue
      const p = P[0]; this.put('wheelBase', p.x, p.y, 0, 1, { ao: 5 }); this.take(p.x, p.y, 8); const g = new THREE.Group(), M = new Mesher(), L = [new Mesher(), new Mesher(), new Mesher()], r = 9.5; for (const z of [-0.9, 0.9]) M.add(torusGeo(r, 0.12, 6, 64), '#e9e2d2', mat(0, 0, z)); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; M.box(r, 0.1, 0.1, '#cfc8ff', Math.cos(a) * r / 2, Math.sin(a) * r / 2, 0.9, 0, 0, a); M.box(r, 0.1, 0.1, '#cfc8ff', Math.cos(a) * r / 2, Math.sin(a) * r / 2, -0.9, 0, 0, a); L[i % 3].add(cylGeo(0.16, 0.16, r * 0.9, 6), '#fff', mat(Math.cos(a) * r / 2, Math.sin(a) * r / 2, 1.05, 0, 0, a + Math.PI / 2)); M.add(cylGeo(0.85, 0.7, 1.3, 12), ['#ff3d8b', '#19d8ff', '#ffb02e', '#8b5cff'][i % 4], mat(Math.cos(a) * r, Math.sin(a) * r, 0, Math.PI / 2)); } for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; L[i % 3].add(cylGeo(0.17, 0.17, 0.2, 6), '#fff', mat(Math.cos(a) * r, Math.sin(a) * r, 1.05, Math.PI / 2)); }
      const m = new THREE.Mesh(this.keep(M.build()), this.M.metal); m.castShadow = true; g.add(m); ['#ff2f8e', '#19d8ff', '#ffb02e'].forEach((c, i) => g.add(new THREE.Mesh(this.keep(L[i].build()), this.keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(3.2) }))))); const tilt = new THREE.Group(); tilt.add(g); tilt.position.set(p.x, 12, p.y); tilt.rotation.x = -0.75; scene.add(tilt); this.spinners.push({ o: g, ax: 'z', w: 0.16 }); this.glow(p.x, p.y + 4, 26, '#ff4fa0', 0.7); this.glow(p.x + 5, p.y, 20, '#19b8ff', 0.5); }
    const signs = [['HÔTEL ÉCUME', '#ff2f8e'], ['BOWLING', '#19d8ff'], ['FRITES', '#ffb02e'], ['CASINO DU PHARE', '#ff4fd0'], ['DANCING', '#8b5cff'], ['KARAOKÉ', '#2effa8'], ['TIR AU PIGEON', '#ff5a3c'], ['GAUFRES', '#ffd23f'], ['CINÉ LUX', '#19d8ff'], ['BAR L\'ANCRE', '#ff2f8e']]; let si = 0;
    this.scatter(64, 6.9, 0.8, 60, (x, y, i, w) => { const h = R.range(4, Math.min(13, 5 + w * 0.7)), W = R.range(9, 12), D = R.range(8, 10.5); this.building(x, y, W, D, h, 0, { wall: R.pick(['a', 'b', 'c']), roof: 'flat', roofTint: '#7f86a8' }); if (w < 18 && si < 18) { const [t, c] = signs[si++ % signs.length]; this.sign(x, y + D / 2 - 0.2, t, c, Math.min(W * 0.95, 9), 2.1, h + 1.1); } });
    this.scatter(16, 2.8, 0.8, 8, (x, y) => { this.put('booth', x, y, R.range(-0.3, 0.3), 1, { v: R.int(0, 2), ao: 1.8 }); this.glow(x, y + 2, 8, R.pick(['#ffb02e', '#ff4fa0', '#19d8ff']), 0.7); });
    this.along(13, 2.1, (x, y) => { if (this.free(x, y, 1, 0.4)) { this.take(x, y, 1.2); this.put('palm', x, y, R() * 6, R.range(0.85, 1.15), { ao: 1.4 }); } }, (p) => p.near); this.trees(60, 1.4, 1, 30, 'palm', [0], [0.8, 1.15]);
    for (let i = 0; i < 70; i++) { const x = R.range(T.x0, T.x1), y = this.seaY - R.range(5, 12); if (this.free(x, y, 1, 1)) { this.put('parasol', x, y, R() * 6, 1, { v: R.int(0, 2) }); this.take(x, y, 1.7); } } for (let i = 0; i < 10; i++) this.put('boat', R.range(T.x0, T.x1), this.seaY + R.range(14, 34), R() * 6, 1, { v: R.int(0, 2), h: -1.6, ao: 0 });
  }

  flushInstances() {
    const parts = {}, c = new THREE.Color();
    for (const { type, v, items } of this.inst.values()) {
      const pk = type + v; parts[pk] ||= this.modele(type)(this.th.neige && type === 'pine' ? 1 : v).map(([g, m, , , uni]) => [this.keep(g), m, uni]);
      for (const [g, mk, uni] of parts[pk]) { const q = new THREE.InstancedMesh(g, this.M[mk], items.length); items.forEach((it, i) => { q.setMatrixAt(i, it.m); if (it.color && !uni) q.setColorAt(i, c.set(it.color)); }); q.castShadow = !(mk === 'lampglow' || mk === 'winglow' || mk === 'crowd'); q.receiveShadow = true; q.computeBoundingSphere(); q.name = type; this.scene.add(q); this.keep(q); }
    } this.inst.clear();
  }

  // --- sol -------------------------------------------------------------------
  buildGround() {
    const { T, th, scene } = this, d = new Uint8Array(T.gw * T.gh * 4), H = this.H;
    for (let i = 0; i < T.gw * T.gh; i++) { d[i * 4] = clamp(T.road[i] * 8 + 128, 0, 255); d[i * 4 + 1] = clamp(T.dirt[i] * 8 + 128, 0, 255); d[i * 4 + 2] = clamp(T.wall[i] * 5 + 60, 0, 255); d[i * 4 + 3] = clamp(this.sea(T.x0 + (i % T.gw), T.y0 + ((i / T.gw) | 0)) * 8 + 128, 0, 255); }
    const f = this.keep(new THREE.DataTexture(d, T.gw, T.gh, THREE.RGBAFormat)); f.magFilter = f.minFilter = THREE.LinearFilter; f.needsUpdate = true;
    this.shadeT = this.keep(TX.tex(this.shadeC, { repeat: false, srgb: false, aniso: 4 })); this.shadeT.flipY = false;
    const [A, B, C] = th.ground.map(TX.ground), st = this.q.terrain, X0 = T.x0 - PAD, Y0 = T.y0 - PAD, nx = Math.ceil((T.x1 - T.x0 + 2 * PAD) / st), ny = Math.ceil((T.y1 - T.y0 + 2 * PAD) / st);
    const hs = new Float32Array((nx + 1) * (ny + 1)); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) hs[j * (nx + 1) + i] = H(X0 + i * st, Y0 + j * st);
    const h = (i, j) => hs[clamp(j, 0, ny) * (nx + 1) + clamp(i, 0, nx)];
    const m = this.matiereSol?.(f) || this.keep(lit(new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0 }), {
      grunge: 0, ao: 0, key: 'ground' + (th.wet ? 'w' : '') + (th.hills || '') + (T.table ? 'table' : '') + (th.neige ? 'neige' : ''),
      uniforms: { uF: { value: f }, uSh: { value: this.shadeT }, uA: { value: A }, uB: { value: B }, uC: { value: C }, uAs: { value: TX.ground(th.route || 'asphalt') }, uFo: { value: new THREE.Vector4(T.x0 - 0.5, T.y0 - 0.5, 1 / T.gw, 1 / T.gh) }, uSo: { value: new THREE.Vector4(T.x0, T.y0, 1 / (T.x1 - T.x0), 1 / (T.y1 - T.y0)) }, uAc: { value: new THREE.Color(th.asph).multiplyScalar(th.route ? 1.25 : 4.4) }, uRk: { value: new THREE.Color(th.rock || '#77736b') }, uWet: this.wet, ...this.vieU },
      pars: 'uniform sampler2D uF,uSh,uA,uB,uC,uAs; uniform vec4 uFo,uSo; uniform vec3 uAc,uRk; uniform float uWet; float gH; float gWet=0.; vec3 gShd;' + VIVRE,
      color: `{ vec2 p = vWP.xz; vec4 F = texture2D(uF, (p-uFo.xy)*uFo.zw); vec3 n1 = texture2D(uNz, p*.0123).rgb, n2 = texture2D(uNz, p*.083).rgb, n3 = texture2D(uNz, p*.37).rgb;
        float rd = (F.r-.502)*31.9 + (n2.g-.5)*1.3 + (n3.b-.5)*.8, dd = (F.g-.502)*31.9 + (n2.r-.5)*2.2 + (n3.b-.5)*1.1, wl = (F.b*255.-60.)/5. + (n2.b-.5)*3.;
        vec4 a = texture2D(uA, p/8.6), a2 = ${T.table ? 'a' : 'texture2D(uA, p.yx/23.+.3)'}, b = texture2D(uB, p/7.3), c = texture2D(uC, p/6.1), s = texture2D(uAs, p/9.2), s2 = ${T.table ? 's' : 'texture2D(uAs, p.yx/27.)'};
        a = mix(a, a2, .35); float mb = smoothstep(.5,.72, n1.r*.75 + n2.g*.35 + (b.a-a.a)*.35); vec4 g = mix(a, b, mb);
        float sl = 1. - clamp(vWN.y, 0., 1.); vec3 rock = uRk*(.55 + .9*n3.r*n2.r + .5*n3.g) ; float rk = smoothstep(.16, .36, sl + (n3.r-.5)*.16); g = mix(g, vec4(rock*rock*1.15, n3.r), rk);
        g.rgb *= .78 + .5*n1.g;
        ${th.neige ? nappe('g', '1.-.8*rk') : ''}
        float sh = smoothstep(1.6, -.8, wl) ; vec4 k = mix(g, vec4(c.rgb*(.75+.45*n1.b), c.a), sh*.85);
        float dm = smoothstep(.9, -.9, dd + (c.a-.5)*1.5); k = mix(k, vec4(c.rgb*.72*(.8+.5*n2.r), c.a), dm);
        float rm = ${T.table ? 'smoothstep(.12, -.12, mix((F.r-.502)*31.9, rd, .22))' : 'smoothstep(.22, -.22, rd + (s.a-.5)*.9)'}; vec3 as = mix(s.rgb, s2.rgb, .3)*uAc*(.72+.5*n1.r)*(.9+.22*n2.b); k = mix(k, vec4(as, s.a), rm);
        float dust = smoothstep(-2.6, .2, rd + (n3.g-.5)*2.4)*rm; k.rgb = mix(k.rgb, c.rgb*.8, dust*.42);${th.neige ? ' k.rgb = mix(k.rgb, vec3(.55,.62,.72), smoothstep(-1.1, .5, rd + (n2.r-.5)*3.4 + (n3.g-.5)*1.6)*rm*.62);' : ''}
        gShd = texture2D(uSh, (p-uSo.xy)*uSo.zw).rgb; k.rgb *= gShd; gH = k.a*(1.-.45*rm);
        gE = uWet; gWet = uWet*smoothstep(.47,.62, n1.g*.55+n2.r*.5 - (1.-rm)*.05)*(1.-rk); float cw = .85; if (uVk > .5) { vec4 V = texture2D(uVi, (p-uVg.xy)*uVg.zw); float inn = smoothstep(1.6, -.6, wl); V = mix(vec4(0., uWet, V.b, 0.), vec4(V.r, max(V.g, uVb), V.ba), inn); vivre(V, k, rm, n2, n3); gH = k.a*(1.-.45*rm); gWet *= 1.-rk; cw = .62; } k.rgb *= mix(1., .5, gWet) * mix(1., cw, smoothstep(0., .7, gE)); diffuseColor.rgb = k.rgb; }`,
      rough: 'roughnessFactor = mix(mix(.97, .62, gE), .045, gWet); roughnessFactor = clamp(roughnessFactor - (gH-.5)*.12, .04, 1.);',
    }));
    const old = m.onBeforeCompile; if (!this.matiereSol) m.onBeforeCompile = (s, r) => { old(s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `{ vec2 d = vec2(dFdx(gH), dFdy(gH)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1); float bs = .11*(1.-gWet); vec3 gr = sign(dt)*(d.x*r1 + d.y*r2)*bs; normal = normalize(abs(dt)*normal - gr); }`); };
    if (T.table) { plateau(this, m); return; }
    const TILE = 40;
    for (let tj = 0; tj < ny; tj += TILE) for (let ti = 0; ti < nx; ti += TILE) {
      const w = Math.min(TILE, nx - ti), v = Math.min(TILE, ny - tj), P = new Float32Array((w + 1) * (v + 1) * 3), N = new Float32Array(P.length), I = []; let k = 0;
      for (let j = 0; j <= v; j++) for (let i = 0; i <= w; i++, k += 3) { const a = ti + i, b = tj + j; P[k] = X0 + a * st; P[k + 1] = h(a, b); P[k + 2] = Y0 + b * st; const gx = (h(a + 1, b) - h(a - 1, b)) / (2 * st), gz = (h(a, b + 1) - h(a, b - 1)) / (2 * st), l = Math.hypot(gx, 1, gz); N[k] = -gx / l; N[k + 1] = 1 / l; N[k + 2] = -gz / l; }
      for (let j = 0; j < v; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, e = c + 1; I.push(a, c, b, b, c, e); }
      const g = this.keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((w + 1) * (v + 1) * 2), 2)); g.setIndex(I); this.garnirSol?.(g); const q = new THREE.Mesh(g, m); q.receiveShadow = true; if (th.hills) q.castShadow = th.hills === 'alpine' || th.hills === 'bench'; scene.add(q);
    }
    if (th.water && th.water[0] === 'south' && !th.beach) { const q = new Mesher(); for (let x = T.x0 - PAD; x < T.x1 + PAD; x += 6) { q.box(5.96, 3.6, 1.2, '#8c877c', x + 3, -1.62, this.seaY + 0.4); q.box(5.96, 0.35, 0.5, '#e2a21a', x + 3, 0.2, this.seaY + 0.75); if ((x / 6 | 0) % 2) { q.cyl(0.28, 0.34, 0.8, '#2b2d31', x + 3, 0.45, this.seaY - 0.6); q.cyl(0.4, 0.4, 0.14, '#2b2d31', x + 3, 0.85, this.seaY - 0.6); } } const w = new THREE.Mesh(this.keep(q.build()), this.M.vc); w.receiveShadow = true; scene.add(w); }
  }
  buildWater() {
    const { T, th, scene } = this, lk = this.lake, g = this.keep(lk ? new THREE.PlaneGeometry(lk.r * 3.4, lk.r * 3.4) : new THREE.PlaneGeometry(T.x1 - T.x0 + 2 * PAD, 120)); g.rotateX(-Math.PI / 2);
    const m = this.keep(lit(new THREE.MeshStandardMaterial({ color: th.water[1], roughness: 0.09, metalness: 0.1, transparent: true, opacity: 0.93 }), { grunge: 0, ao: 0, key: 'water', uniforms: { uF: { value: this.waterField() }, uFo: { value: new THREE.Vector4(T.x0 - 0.5, T.y0 - 0.5, 1 / T.gw, 1 / T.gh) } }, pars: 'uniform sampler2D uF; uniform vec4 uFo;', color: '{ vec2 p = vWP.xz; float s = (texture2D(uF, (p-uFo.xy)*uFo.zw).r-.502)*31.9; float w = texture2D(uNz, p*.06 + uTime*vec2(.01,.006)).g, w2 = texture2D(uNz, p*.21 - uTime*vec2(.013,.02)).r; float fo = smoothstep(.62,.7, w2*.5 + .5*sin(s*1.3 - uTime*1.1 + w*7.)*.5 + .25)*smoothstep(7.,-1.5,s); diffuseColor.rgb = mix(diffuseColor.rgb*(.7+.7*w), vec3(.85,.92,.93), fo*.6); diffuseColor.a = mix(.72, .97, smoothstep(-2., 6., s)); }' }));
    const o = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { o(s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '{ vec2 p = vWP.xz; float e=.35; vec2 a = uTime*vec2(.021,.013), b = uTime*vec2(-.017,.024); vec3 q = vec3(0.); for(int i=0;i<2;i++){ float sc = i==0 ? .075 : .23; vec2 o2 = i==0 ? a : b; float h0 = texture2D(uNz, p*sc+o2).g, hx = texture2D(uNz, (p+vec2(e,0.))*sc+o2).g, hy = texture2D(uNz, (p+vec2(0.,e))*sc+o2).g; q += vec3(h0-hx, 0., h0-hy)*(i==0?1.3:.8); } normal = normalize((viewMatrix*vec4(normalize(vec3(0.,1.,0.)+q*1.5),0.)).xyz); }'); };
    const w = new THREE.Mesh(g, m); w.position.set(lk ? lk.x : (T.x0 + T.x1) / 2, th.beach ? -1.05 : lk ? -0.95 : -1.7, lk ? lk.y : this.seaY + 56); w.receiveShadow = true; w.renderOrder = 1; scene.add(w); if (T.arena?.sport === 'froussard') { const q = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(420, 520).rotateX(-Math.PI / 2)), m); q.position.set(QUAI.bord + 211, -1.68, 0); q.renderOrder = 1; scene.add(q); }
  }
  waterField() { const T = this.T, d = new Uint8Array(T.gw * T.gh * 4); for (let i = 0; i < T.gw * T.gh; i++) d[i * 4] = clamp(this.sea(T.x0 + (i % T.gw), T.y0 + ((i / T.gw) | 0)) * 8 + 128, 0, 255); const f = this.keep(new THREE.DataTexture(d, T.gw, T.gh, THREE.RGBAFormat)); f.magFilter = f.minFilter = THREE.LinearFilter; f.needsUpdate = true; return f; }

  buildMarkings() {
    const { T, th, scene } = this, n = T.n, strip = (fa, fb, y, vlen, i0 = 0, cnt = n) => { const P = [], N = [], U = [], I = []; for (let c = 0; c <= cnt; c++) { const i = (i0 + c) % n; for (const [s, o] of [[0, fa(i)], [1, fb(i)]]) { P.push(T.px[i] - T.ty[i] * o, (typeof y === 'function' ? y(s) : y) + (T.el ? T.el[i] * 1.0 + (T.haut[i] ? 0.02 : 0) : 0), T.py[i] + T.tx[i] * o); N.push(0, 1, 0); U.push(s, ((i0 + c) * T.ds) / vlen); } if (c < cnt) { const a = c * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return this.keep(g); };
    const add = (g, m, o = 2) => { const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.renderOrder = o; scene.add(q); return q; };
    const dm = (o, l = {}) => this.keep(lit(new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...o }), { grunge: 0.2, ao: 0, key: 'dm', uniforms: this.vieU, pars: 'uniform sampler2D uVi; uniform float uVk; uniform vec4 uVg;', color: 'if (uVk > .5) diffuseColor.a *= 1.-smoothstep(.12,.5, texture2D(uVi, (vWP.xz-uVg.xy)*uVg.zw).b);', ...l }));
    this.decalMat = dm;
    const mk = dm({ map: this.keep(TX.markingTex()), color: th.marque || '#ffffff', opacity: this.snowy ? 0.4 : 0.85 }), vl = T.len / Math.round(T.len / 8); const pose = (fa, fb, y, vl, i0, cnt, m, mp, o) => { if (!this.ouv) return add(strip(fa, fb, y, vl, i0, cnt), m, o); for (const [a, c, g] of this.ouv.troncons(i0, cnt)) add(strip(fa, fb, y, vl, a, c), g ? mp() : m, o); }, dessus = (o, l) => { let q = null; return () => (q ||= this.keep(lit(new THREE.MeshStandardMaterial(o()), { ao: 0, ...surPont(this.ouv), ...l }))); };
    if (!T.arena) pose((i) => -T.hw[i], (i) => T.hw[i], 0.02, vl, 0, n, mk, dessus(() => ({ map: mk.map, opacity: mk.opacity, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { grunge: 0.2, key: 'dmp' }));
    // vibreurs aux points de corde
    const km = this.keep(lit(new THREE.MeshStandardMaterial({ map: this.keep(TX.kerbTex(...th.kerb)), roughness: 0.75 }), { grunge: 0.3, ao: 0, key: 'vib', uniforms: this.vieU, pars: 'uniform sampler2D uVi; uniform float uVk; uniform vec3 uVc; uniform vec4 uVg;', color: 'if (uVk > .5) diffuseColor.rgb = mix(diffuseColor.rgb, uVc*.9, smoothstep(.2,.6, texture2D(uVi, (vWP.xz-uVg.xy)*uVg.zw).b));' }));
    if (!T.arena) for (const s of [1, -1]) { const on = []; for (let i = 0; i < n; i++) { let v = 0; for (let q = -5; q <= 5; q++) v = Math.max(v, T.k[(i + q + n) % n] * s); on.push(v > 0.032); } let st = on.findIndex((v, i) => v && !on[(i + n - 1) % n]); if (st < 0) continue; for (let c = 0; c < n;) { const i = (st + c) % n; if (!on[i]) { c++; continue; } let e = 0; while (on[(i + e) % n] && e < n) e++; const fa = (j) => s * (T.hw[j] - 0.55), fb = (j) => s * (T.hw[j] + 0.6); const kp = (this.kp ||= dessus(() => ({ map: km.map, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { grunge: 0.3, key: 'vibp' })); if (s > 0) pose(fa, fb, (q) => (q ? 0.09 : 0.03), 2.4, i, e, km, kp, 0); else pose(fb, fa, (q) => (q ? 0.03 : 0.09), 2.4, i, e, km, kp, 0); c += e; } }
    // flaques d'huile, plaques de glace
    if (T.iceSpots) { const snow = this.snowy, m = dm({ map: this.keep(TX.oilTex()), color: snow ? '#bfe0f5' : T.def.flaque?.[1] || '#0b0a10', roughness: 0.05, metalness: snow || T.table ? 0.1 : 0.5, opacity: snow ? 0.72 : 0.9, envMapIntensity: 1.8 }, { grunge: 0 }); for (const q of T.iceSpots) { const g = this.keep(new THREE.PlaneGeometry(q.r * 2.5, q.r * 2.5)); g.rotateX(-Math.PI / 2); const o = add(g, m, 3); o.position.set(q.x, 0.03, q.y); o.rotation.y = q.a * 3; } }
    for (const r of T.ramps) { const M = new Mesher(), w = r.w, l = r.l, g = new THREE.BufferGeometry(), a = [-l / 2, 0.02, -w / 2], b = [-l / 2, 0.02, w / 2], c = [l / 2, 1.5, w / 2], d = [l / 2, 1.5, -w / 2], e = [l / 2, 0, w / 2], f = [l / 2, 0, -w / 2]; g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d, ...d, ...c, ...e, ...d, ...e, ...f, ...b, ...e, ...c, ...a, ...d, ...f], 3)); g.computeVertexNormals(); M.add(g, '#8a8f94'); for (let i = 0; i < 9; i++) M.box(0.42, 0.05, w * 0.98, i % 2 ? '#1d1e21' : '#ffb814', -l / 2 + 0.35 + i * 0.6, 0.08 + (0.35 + i * 0.6) / l * 1.48, 0, 0, 0, Math.atan2(1.5, l)); const q = new THREE.Mesh(this.keep(M.build()), this.M.metal); q.castShadow = q.receiveShadow = true; q.position.set(r.x, 0, r.y); q.rotation.y = -r.a; scene.add(q); this.aoBox(r.x, r.y, l, w, r.a, 0.4); }
  }
  buildStart() {
    if (this.T.arena) { this.startMat = this.keep(new THREE.MeshBasicMaterial()); return; }
    const { T, scene, th } = this, s = T.at(0), hw = T.hw[0], g = this.keep(new THREE.PlaneGeometry(hw * 2, 3.6)); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI / 2); const m = this.decalMat({ map: this.keep(TX.startTex()) }), q = new THREE.Mesh(g, m); q.position.set(s.x, 0.03, s.y); q.rotation.y = -s.a; q.receiveShadow = true; q.renderOrder = 3; scene.add(q);
    const c = TX.cv(128, 128), x = c.getContext('2d'); x.strokeStyle = 'rgba(240,236,226,.9)'; x.lineWidth = 9; x.beginPath(); x.moveTo(60, 14); x.lineTo(112, 14); x.lineTo(112, 114); x.lineTo(60, 114); x.stroke(); const gm = this.decalMat({ map: this.keep(TX.tex(c, { repeat: false })) }), gg = this.keep(new THREE.PlaneGeometry(3.4, 3)); gg.rotateX(-Math.PI / 2); for (let i = 0; i < (T.big ? 16 : 6); i++) { const p = T.grid(i), o = new THREE.Mesh(gg, gm); o.position.set(p.x + Math.cos(p.a) * 1.4, 0.03, p.y + Math.sin(p.a) * 1.4); o.rotation.y = -p.a; o.renderOrder = 3; o.receiveShadow = true; scene.add(o); }
    // portique de départ
    const M = new Mesher(), L = new Mesher(), W = T.big ? Math.max(T.wall[0][0], T.wall[1][0]) + 0.9 : hw + 3.6; for (const k of [-1, 1]) { for (const o of [-0.4, 0.4]) M.box(0.16, 7, 0.16, '#d5d8dc', o, 3.5, k * W); for (let i = 0; i < 6; i++) M.box(1.05, 0.08, 0.08, '#d5d8dc', 0, 0.7 + i * 1.12, k * W, 0, 0, i % 2 ? 0.75 : -0.75); M.box(1.4, 0.5, 1.2, '#3a3d42', 0, 0.25, k * W); } for (const o of [-0.4, 0.4]) M.box(0.14, 0.14, 2 * W, '#d5d8dc', o, 7, 0); for (let i = 0; i < 16; i++) M.box(0.08, 0.08, 1.7, '#d5d8dc', 0, 7, (i - 7.5) * W / 8, i % 2 ? 0.55 : -0.55); for (let i = 0; i < 5; i++) { M.box(0.5, 0.7, 0.7, '#17181b', -0.5, 6.8, (i - 2) * 1.2); L.cyl(0.24, 0.24, 0.12, '#ffffff', -0.5, 7.2, (i - 2) * 1.2, 0, 0, 0, 14); }
    const f = new THREE.Mesh(this.keep(M.build()), this.M.metal); f.castShadow = true; this.startMat = this.keep(new THREE.MeshBasicMaterial({ color: '#301010' })); const l = new THREE.Mesh(this.keep(L.build()), this.startMat), G = new THREE.Group(); G.add(f, l); G.position.set(s.x, 0, s.y); G.rotation.y = -s.a; scene.add(G); for (const k of [-1, 1]) this.take(s.x - Math.sin(s.a) * W * k, s.y + Math.cos(s.a) * W * k, 1);
  }
  // lumière de base du lieu, avant nuages et voiles
  baseCiel() { const { th, scene, sun, hemi } = this, n = th.night > 0.5; return { sun: sun.color.clone(), si: this.sunI, bg: new THREE.Color(th.bg), hs: hemi.color.clone(), hg: hemi.groundColor.clone(), hi: th.hemi[2], env: scene.environmentIntensity, nk: n ? 1 : 0, grey: new THREE.Color('#aebccb'), low: new THREE.Color('#5a5f66'), fj: new THREE.Color('#6d7882'), fn: new THREE.Color('#0e1218'), fog: new THREE.Color(), v: new THREE.Color() }; }
  // ciel bouché : k de 0 (temps du lieu) à 1 (averse) ; v : voile de brume, de sable ou de neige, de couleur c
  overcast(k, v = 0, c = null) {
    const { scene, sun, hemi } = this, B = (this.sky0 ||= this.baseCiel()); if (this.oc === k && this.ov === v && !this.sale) return; this.oc = k; this.ov = v; this.sale = false; const n = smooth(0.3, 0.75, B.nk), dk = lerp(1, 0.35, n); B.fog.copy(B.fj).lerp(B.fn, n);
    sun.intensity = B.si * (1 - 0.78 * k * dk) * (1 - 0.6 * v); sun.color.copy(B.sun).lerp(B.grey, 0.8 * k); this.hi = B.hi * (1 + 0.45 * k * dk) * (1 + 0.12 * v); hemi.intensity = this.hi; hemi.color.copy(B.hs).lerp(B.grey, 0.7 * k * dk); hemi.groundColor.copy(B.hg).lerp(B.low, 0.6 * k * dk); scene.background.copy(B.bg).lerp(B.fog, 0.85 * k); scene.environmentIntensity = B.env * (1 - 0.3 * k * dk) * (1 - 0.25 * v);
    if (v > 0 && c) { B.v.copy(c).multiplyScalar(lerp(1, 0.13, n)); scene.background.lerp(B.v, 0.92 * Math.min(1, v * 1.3)); hemi.color.lerp(c, 0.35 * v); sun.color.lerp(c, 0.4 * v); } scene.fog.color.copy(scene.background); if (this.ciel) this.allumer(B.nk);
  }
  // lampadaires, fenêtres et enseignes s'allument quand la nuit vient
  allumer(k) { const a = smooth(0.25, 0.75, k); if (this.al === a) return; this.al = a; this.M.lampglow.color.copy(this.lampC).multiplyScalar(1 + 4 * a); WL.uLMi.value = 2.6 * a; for (const [m, i] of this.nuitM) m.emissiveIntensity = i * a; if (this.uNi) this.uNi.value = a; }
  setStart(n) { this.startMat.color.set(n > 0 ? '#ff2a12' : '#2bff5a').multiplyScalar(n > 0 ? 1.2 + (4 - n) * 1.4 : 5); }

  finishLights() {
    const { T, th } = this; for (const [x, y, r, c, a] of this.lights) this.glow(x, y, r, c, a);
    const on = th.night > 0.05 && (this.lights.length || th.night > 0.5); this.lightT = this.keep(TX.tex(this.lightC, { repeat: false, srgb: true, mip: false })); this.lightT.flipY = false;
    this.worldLight = () => setWorldLight(on ? this.lightT : null, T.x0, T.y0, T.x1 - T.x0, T.y1 - T.y0, 2.6 * Math.max(0.35, th.night)); const poser = this.worldLight; this.worldLight = () => { poser(); WL.uLMb.value = this.vrai ? 1 : 0; setSol(...(this.solT || [null])); }; this.worldLight();
  }
  // intensité lumineuse d'une explosion ou d'un tir
  flash(x, z, y, k, col = '#ff9a3c', dur = 0.45) { const b = this.blasts.reduce((a, q) => (q.t < a.t ? q : a)); b.l.position.set(x, z, y); b.l.color.set(col); b.t = dur; b.d = dur; b.k = k; }
  update(dt, focus) {
    this.time += dt; WL.uTime.value = this.time; if (this.fd > 0 || this.fd0) { this.hemi.intensity = (this.hi ?? this.th.hemi[2]) + (this.fd0 = this.fd > 0 ? this.fd : 0) * 6; } for (const s of this.spinners) s.o.rotation[s.ax] += s.w * dt;
    for (const b of this.blasts) { b.t = Math.max(0, b.t - dt); b.l.intensity = b.t > 0 ? b.k * (b.t / b.d) ** 2 : 0; }
    if (this.flicker) for (const f of this.flicker) { const n = Math.sin(this.time * 23 + f.s) * Math.sin(this.time * 7.3 + f.s * 2); f.m.color.setScalar(n > 0.55 ? 0.6 : 2.4); }
    const s = this.sun, R = this.shadowR || 46, snap = (2 * R) / this.q.shadow; const fx = Math.round(focus.x / snap / 4) * snap * 4, fz = Math.round(focus.z / snap / 4) * snap * 4; s.target.position.set(fx, 0, fz); s.position.set(fx + this.sunDir.x * 70, this.sunDir.y * 70, fz + this.sunDir.z * 70);
    const c = s.shadow.camera; if (c.right !== R) { c.left = c.bottom = -R; c.right = c.top = R; { const m = Math.max(0, R - 74) * 1.3; c.near = 5 - m; c.far = 150 + m; } c.updateProjectionMatrix(); }
  }
  dispose() { for (const j of this.junk) j.dispose && j.dispose(); this.envRT?.dispose(); this.sun.dispose(); this.scene.clear(); this.junk.length = 0; setWorldLight(null, 0, 0, 1, 1, 0); }
}
const T0 = (w) => w.T;
