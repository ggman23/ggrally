// Relie une course (sim) à sa représentation : voitures, effets, caméra.
import { Sel, vueSel } from './sel.js';
import * as THREE from '../../vendor/three.module.js';
import { FeteVue, coiffer, toit } from './fete.js';
import { gyro } from './odd.js';
import { clamp, clamp01, lerp, damp, angleLerp, wrapAngle, smooth, camCle } from '../util.js';
import { World } from './world.js';
import { World2 } from './world2.js';
import { buildCar, ghostify } from './carmodel.js';
import { construireVraie, vraieVoiture, ombreContact } from './vrai.auto.js';
import { enFin } from './geom.js';
import { remontoir } from './miniature.js';
import { buildMonstre } from './monstres.js';
import { Fx, beam, glow, pickupGeo, pickupMat, PCOL, PT } from './fx.js';
import { capot, quitter } from './capot.js';
import { cv, tex, hex } from './textures.js';
import { WL } from './lit.js';
import { Extras } from './extras.js';
import { VieVue } from './vie.js';
import { World3 } from './pays.js';
import { cadrer, fixe } from './sports.js';
import { loin } from './haut.js';
import { grandAir } from './panorama.js';
import { PaysVue } from './paysvue.js';
import { VilleVue } from './villevue.js';
import { Cite } from './cite.js';
import { CiteCourse } from './citecourse.js';
import { Massif } from './massif.js';
import { Vrai, vraiPossible } from './vrai.js';
import { VraiPlaine } from './vrai.plaine.js';
import { VraiPetit } from './vrai.petit.js';
import { VraieVille, VraieCourse, VraiPays } from './vrai.cite.js';
import { VraiSel } from './vrai.sel.js';
import { alpin, quitterAlpin, brumer, percher, planeur, quitterPlaneur } from './alpin.js';
import { TON } from '../vision.js';
import { tele, quitterTele } from './tele.js';
import { Enchaine } from './enchaine.js';

// surfaces meubles : poussière, traces continues ; et la couleur de ce qu'elles projettent
const OFF = [0, 1, 1, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 1], SPRAY = { 4: [0.2, 0.2, 0.09], 5: [0.5, 0.42, 0.3], 10: [0.8, 0.86, 0.95], 12: [0.14, 0.09, 0.05], 14: [0.85, 0.9, 0.97] };
const PG = [0, 0], HAUT = new THREE.Vector3();
export class RaceView {
  constructor(renderer, post, quality) { this.r = renderer; this.post = post; this.q = quality; this.cam = new THREE.PerspectiveCamera(34, 1.7, 2, 420); this.zf = 1; this.mode3 = false; this.shake = 0; this.flash = 0; this.hurt = 0; this.aberr = 0; this.yaw = 0; this.cx = this.cz = 0; this.opts = { camera: 0, camBig: 2, tags: true }; this.dist = 60; this.intro = 0; this.ghosts = []; }

  async load(race, progress, nuit = false, vif = null) {
    this.dispose(); this.race = race; this.nuit = nuit; this.big = !!race.track.big; this.C = null; if (race.track.cumul) await this.batirTous(race, progress, nuit, vif); else await this.batir(race.track, race, progress, nuit, vif);
    if (this.C) this.montrer(0); this.cars = race.cars.map((c) => this.makeCar(c, this.night)); const mont = race.track;
    for (const m of [this.bm, this.tm]) if (m) { m.polygonOffset = !!(mont.haut || mont.libre || mont.mont || mont.denivele); m.polygonOffsetFactor = 0; m.polygonOffsetUnits = -14000; } // la route monte devant les phares
    this.pick = []; this.makePicks();
    this.mineG = pickupGeo('mine'); this.mines = new Map(); this.mineL = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 0.8, 0.4) }); this.mineLG = new THREE.SphereGeometry(0.11, 8, 6); if (!this.C) this.garnir(); this.pays = this.T.libre ? new (this.T.ville ? VilleVue : PaysVue)(this) : null;
    const p = race.player || race.cars[0]; this.cx = p.x; this.cz = p.y; this.mode3 = this.capot = this.alp = false; this.cam.near = 2; this.cam.far = race.track.col || this.world.vrai ? 9800 : 420; this.cam.fov = 34; this.hh = this.lx = this.lz = this.lx0 = undefined; this.large = this.haut = false; this.zf = 1; this.yaw = this.camMode ? -(p.a + Math.PI / 2) : 0; this.intro = race.countdown > 0 ? 1 : 0; this.partage?.poser(this.intro); this.resize();
    // précompile les shaders pour éviter les à-coups au départ
    if (this.C) { await this.chauffer(progress); return; } this.update(1 / 60, 1, true); await this.compiler(); if (this.world.vrai) this.echauffer(); else this.image({});
  }
  // tout dessiner une fois derrière l'écran de chargement : la carte graphique finit de préparer un effet la première fois qu'elle s'en sert
  echauffer() {
    const R = [], vu = new Set(), loin = new Set(); for (const { q } of this.world.carreaux || []) { if (q.visible || !vu.has(q.material)) vu.add(q.material); else loin.add(q); } // d'une ville, un carreau par matière suffit
    this.world.scene.traverse((o) => { if (o.isLight || loin.has(o)) return; const g = o.geometry; R.push([o, o.visible, o.frustumCulled, o.count, g?.instanceCount]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh && !o.count) o.count = 1; if (g?.isInstancedBufferGeometry && !g.instanceCount) g.instanceCount = 1; });
    try { this.image({}); } finally { for (const [o, v, c, n, i] of R.reverse()) { o.visible = v; o.frustumCulled = c; if (o.isInstancedMesh) o.count = n; if (i !== undefined) o.geometry.instanceCount = i; } } this.image({});
  }
  // les effets dépendent de la surface où l'on dessine : on les prépare pour celle de la course, pas pour l'écran
  async compiler() { if (!this.r.compileAsync) return; this.r.setRenderTarget(this.post.main || null); try { await this.r.compileAsync(this.world.scene, this.cam); } finally { this.r.setRenderTarget(null); } }
  // ce qui bouge dans le décor : règles, événements, fête
  garnir() { this.ex = new Extras(this); this.vi = new VieVue(this); this.fete = new FeteVue(this); }
  // le décor d'un circuit
  async batir(T, race, progress, nuit, vif) {
    this.T = T; const w = (this.world = new (T.def.sel ? (this.reel(T) ? VraiSel : Sel) : T.ville ? (this.reel(T) ? VraieVille : Cite) : T.def.cite ? (this.reel(T) ? VraieCourse : CiteCourse) : T.col ? (this.reel(T) ? Vrai : Massif) : T.libre ? (this.reel(T) ? VraiPays : World3) : T.big ? (this.reel(T) ? VraiPlaine : World2) : this.reel(T) ? VraiPetit : World)(this.r, T, this.q, nuit, vif)); if (!this.big && race.wet) w.th.wet = Math.max(w.th.wet || 0, race.wet); await w.build(progress);
    const night = w.th.night > 0.5; this.night = night; const k = night ? 0.4 : 1.05; this.fx = new Fx(w.scene, this.q.particles, night ? [0.42, 0.42, 0.55] : w.th === undefined ? [1, 1, 1] : [k, k * 0.97, k * 0.92]); this.nk = night ? 1 : 0;
    if (w.wet) w.wet.value = Math.max(race.wet, race.endu ? 0 : w.th.wet || 0); this.oc = undefined; this.wetLoaded = race.wet || 0;
    this.dust = hex(w.th.dustCol).map((v) => (v / 255) ** 1.8);
    if (this.C) this.garnir();
  }

  // la voiture vient d'être posée ailleurs : la caméra ne traverse pas le pays pour la rejoindre
  recaler() { const p = this.race.player; this.cx = p.x; this.cz = p.y; this.hh = this.lx = this.lz = this.lx0 = this.ely = undefined; this.mode3 = this.large = this.haut = this.capot = false; }
  makePicks() { const { race, world: w } = this, plus = race.pickups === this.pickSrc && race.pickups.length > this.pickN ? this.pick : []; if (!plus.length) for (const q of this.pick) w.scene.remove(q.G); this.pickSrc = race.pickups; this.pickN = race.pickups.length; this.pick = race.pickups.map((p, i) => { if (plus[i]) return plus[i]; const g = (this.pg ||= {})[p.kind + !!p.big] ||= pickupGeo(p.kind, p.big), m = new THREE.Mesh(g, pickupMat()); m.castShadow = true; const G = new THREE.Group(); G.add(m); G.position.set(p.x, 0, p.y); const c = PCOL[p.kind], r = new THREE.Mesh((this.gg ||= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), (this.gm ||= {})[p.kind] ||= new THREE.MeshBasicMaterial({ map: glow(), color: new THREE.Color(...c), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.55 })); r.scale.setScalar(p.big ? 6 : 4.6); r.position.y = 0.07; r.renderOrder = 5; G.add(r); w.scene.add(G); return { G, m, r, s: 1 }; }); }
  // même piste, nouvelle course : on garde le décor et les traces de gomme
  restart(race) {
    if (this.C) this.montrer(0);
    const S = this.world.scene; for (const v of this.cars) { S.remove(v.g); if (v.tag) { S.remove(v.tag.s); v.tag.t.dispose(); v.tag.s.material.dispose(); } if (v.arrow) S.remove(v.arrow); v.u.dispose(); } for (const [G] of this.mines.values()) S.remove(G); this.mines.clear(); this.setGhosts([]);
    this.race = race; this.makePicks(); if (this.C) { this.cars = []; this.relancer(race); } else { this.ex.reset(race); this.vi.reset(race); } this.pays?.reset(race);
    if (this.world.wet) this.world.wet.value = Math.max(race.wet, race.endu ? 0 : this.world.th.wet || 0); this.oc = undefined;
    this.race = race; this.cars = race.cars.map((c) => this.makeCar(c, this.night)); const p = race.player || race.cars[0]; this.cx = p.x; this.cz = p.y; this.mode3 = this.large = this.haut = this.capot = false; this.hh = this.lx = this.lz = this.lx0 = undefined; this.zf = 1; this.yaw = this.camMode ? -(p.a + Math.PI / 2) : 0; this.intro = 0; this.shake = this.hurt = this.flash = 0; this.partage?.poser(0); this.resize(); this.world.setStart(1); this.update(1 / 60, 1, true);
  }
  // fantômes : [{ ghost, car, color, name, lap }] ; `lap` : rejoué à chaque tour
  setGhosts(L) {
    for (const g of this.ghosts || []) { this.world.scene.remove(g.g, g.s); g.u.dispose(); g.t.dispose(); g.s.material.dispose(); }
    this.ghosts = L.map((q) => { const g = ghostify(buildCar(q.car, { color: q.color, up: {}, num: 0 }), q.color), k = cv(256, 40), t = tex(k, { repeat: false, mip: false }), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false })), x = k.getContext('2d'); x.font = '700 27px "FR Texte", Arial Narrow, sans-serif'; x.textAlign = 'center'; x.lineWidth = 6; x.strokeStyle = 'rgba(16,17,19,.85)'; x.strokeText(q.name, 128, 28, 250); x.fillStyle = q.color; x.fillText(q.name, 128, 28, 250); s.renderOrder = 30; this.world.scene.add(g, s); return { ...q, g, s, t, u: g.userData, wa: 0 }; });
  }
  updateGhosts(dt) {
    const p = this.race.player, tm = this.race.time, T = this.T; if (!p) return; for (const q of this.ghosts) {
      if (!q.ghost) { q.g.visible = q.s.visible = false; continue; } const o = q.ghost.at(q.lap ? tm - p.lapStart : tm), near = Math.hypot(o.x - p.x, o.y - p.y), on = o.on && (!this.C || this.circuitDe(o.i, tm < 9 && o.i > this.C.loc.length / 2) === this.dk) && this.opts.ghosts !== false && !(q.lap && p.finished) && Math.hypot(o.x - this.cx, o.y - this.cz) < 130; q.g.visible = q.s.visible = on; if (!on) continue;
      const y = T.elAt ? T.elAt(this.C ? this.C.loc[o.i] : o.i, o.x, o.y) : 0; q.g.position.set(o.x, y, o.y); q.g.rotation.y = -o.a; q.wa -= (o.v / q.u.wr) * dt; for (const w of q.u.wheels) w.m.rotation.z = q.wa; q.u.ghostM.opacity = 0.16 + 0.26 * clamp01((near - 1.5) / 6); const k = this.mode3 ? 0.55 : (this.V * this.zf / 38) * this.tagK * 0.9; q.s.position.set(o.x, 2.5 + y, o.y); q.s.scale.set(5.4 * k, 0.84 * k, 1); q.s.material.opacity = clamp01((near - 3) / 5);
    }
  }
  makeCar(c, night) {
    const O = { color: c.color, color2: c.color2, pattern: c.pattern, num: c.num, look: c.look, name: c.name, up: c.up, spikes: c.spikes }, V = this.world.vrai, gros = c.isPlayer ? 1 : 0, fin = (f) => (V ? enFin(gros, f) : f()), g = V && vraieVoiture(c.car, O) ? construireVraie(c.car, { ...O, vernis: this.world.N.ao > 0 || c.isPlayer }) : fin(() => (c.boss ? buildMonstre(c.car, { color: c.color, color2: c.color2 }) : buildCar(c.car, { ...O, showroom: V && (gros || this.world.N.ao > 0) }))), u = g.userData, ech = c.ech || 1; if (c.siren && !u.gyro) { const x = c.car.body === 'moto' ? -c.len * 0.33 : -c.len * 0.06, m = (u.gyro = gyro(g, x, toit(g, c, x) + 0.08, c.car.body === 'moto' ? 0.5 : Math.min(1.3, c.wid * 0.6))), d = u.dispose; u.dispose = () => { d(); m.dispose(); }; } coiffer(g, c); if (V && !vraieVoiture(c.car, O)) { g.add(ombreContact(c.car.len, c.car.wid)); const t = u.setTyre; if (t) u.setTyre = (x) => fin(() => t(x)); } if (ech !== 1) g.scale.setScalar(ech); this.world.scene.add(g); const v = { c, g, u, roll: 0, pitch: 0, wheelA: 0, steer: 0, last: null, smokeT: 0, bob: 0, x: c.x, z: c.y, a: c.a, y: 0, hp: -1 }; if (this.C ? this.C.subs.every((t) => t.table) : this.T.table) { g.updateMatrixWorld(true); v.cle = remontoir(this.world, g, c.len / ech); }
    if (night || this.D?.some((d) => d.night)) { const b = new THREE.Mesh((this.bg ||= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), (this.bm ||= new THREE.MeshBasicMaterial({ map: beam(), color: new THREE.Color(1, 0.92, 0.72), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.6 }))); b.scale.set(21 / ech, 1, 13 / ech); b.position.set((c.len * 0.5 + 10.3) / ech, 0.09 / ech, 0); b.renderOrder = 5; b.visible = !!night; if (this.C ? this.race.track.haut : this.T.haut) { b.geometry = this.world.keep(new THREE.PlaneGeometry(1, 1, 10, 1).rotateX(-Math.PI / 2)); b.frustumCulled = false; } g.add(b); v.beam = b; }
    { const t = new THREE.Mesh((this.tg ||= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), (this.tm ||= new THREE.MeshBasicMaterial({ map: glow(), color: new THREE.Color(2.2, 0.12, 0.05), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.6 }))); t.scale.set(4.4 / ech, 1, 4.4 / ech); t.position.set((-c.len * 0.5 - 0.9) / ech, 0.08 / ech, 0); t.renderOrder = 5; g.add(t); v.brake = t; }
    if (!c.isPlayer || this.partage) { const k = cv(256, 56), t = tex(k, { repeat: false, mip: false }), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false })); s.renderOrder = 30; this.world.scene.add(s); v.tag = { k, t, s }; }
    if (c.isPlayer) { const col = this.partage ? c.color : '#ffc21a', m = new THREE.Mesh((this.ag ||= new THREE.ConeGeometry(0.55, 1, 4).rotateX(Math.PI)), ((this.am ||= {})[col] ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.5), depthTest: false, transparent: true }))); m.renderOrder = 31; this.world.scene.add(m); v.arrow = m; }
    return v;
  }
  // noms et flèches se tournent vers celui qui regarde : `q`, une des vues d'un écran partagé
  etiquettes(q = null) { for (const v of this.cars) if (!v.gone) { if (v.tag) this.nommer(v, q); if (v.arrow) this.flecher(v, q); } }
  nommer(v, q) { const { c, u, x, y, z } = v, s = v.tag.s, P = this.partage, f = clamp01(c.hp / c.hpMax); s.visible = (this.opts.tags || !!this.race.revue) && (q ? P.vu1(q, x, z) : v.vis) && !this.large && !c.dead && c.npc !== 'police' && c.npc !== 'trafic' && c.npc !== 'boss' && !(q && q.c === c) && !(P?.plat && !q); if (!s.visible) return; const h = this.haut ? `p${c.pos}` : Math.round(f * 40) + (c.nerf > 0.08 ? 100 * Math.ceil(c.nerf * 12) : 0); if (h !== v.hp) { v.hp = h; if (this.haut) this.rang(v); else this.drawTag(v); } s.position.set(x, (u.haut || 2.3 * (c.ech || 1)) + y - (this.mode3 && this.race.pure ? 0.5 : 0), z); if (!this.mode3) { const d = this.haut ? Math.max(2.6, this.zf * 1.25) : 2.6; s.position.x += -Math.sin(this.yaw) * d; s.position.z += -Math.cos(this.yaw) * d; } else if (this.capot) s.position.y += 0.25; else s.position.y += 0.9; const k = this.tele ? clamp(Math.hypot(x - this.cam.position.x, y - this.cam.position.y, z - this.cam.position.z) * Math.tan((this.cam.fov * Math.PI) / 360) * 0.09, 0.1, 1.9) : this.capot ? 0.42 * clamp(Math.hypot(x - this.cam.position.x, z - this.cam.position.z) / 17, 0.3, 1.5) : this.alp ? clamp(Math.hypot(x - this.cam.position.x, y - this.cam.position.y, z - this.cam.position.z) / 42, 0.1, 0.62) : this.mode3 ? (this.race.pure ? 0.5 : 0.62) * (q ? clamp(720 / (innerHeight * q.r[3]), 1.35, 2.2) : 1) : (this.V * this.zf / 38) * this.tagK * (this.haut ? 0.8 : 1); s.scale.set(5.4 * k, 1.18 * k, 1); }
  flecher(v, q) { const { c, x, y, z } = v, autre = this.partage && (!q || q.c !== c); v.arrow.position.set(x, 3.4 + y + Math.sin(this.time * 5) * 0.18, z); v.arrow.rotation.y = this.time * 2; v.arrow.scale.setScalar(this.haut ? clamp(this.zf * 0.75, 1, 3) : this.large ? clamp(this.zf * 0.62, 1, 2.2) : autre && this.mode3 ? 0.6 : 1); v.arrow.visible = !c.dead && !c.out && !c.finished && !(this.race.rules?.game?.suivi && (this.race.rules.game.suivi !== c || fixe(this.race.rules.game))) && (!this.mode3 || !!autre); }
  // vu de très haut, la place suffit : un nom par voiture se chevaucherait
  rang(v) { const { k, t } = v.tag, g = k.getContext('2d'); g.clearRect(0, 0, 256, 56); g.font = '700 50px "FR Titre", "FR Texte", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.lineWidth = 11; g.lineJoin = 'round'; g.strokeStyle = 'rgba(16,17,19,.92)'; g.strokeText(v.c.pos, 128, 47); g.fillStyle = '#fbf6ea'; g.fillText(v.c.pos, 128, 47); t.needsUpdate = true; }
  drawTag(v) {
    const { k, t } = v.tag, g = k.getContext('2d'), c = v.c, f = clamp01(c.hp / c.hpMax); g.clearRect(0, 0, 256, 56); g.font = '700 27px "FR Texte", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = 'rgba(16,17,19,.85)'; g.strokeText(c.name, 128, 26); g.fillStyle = this.partage && c.isPlayer ? c.color : '#fbf6ea'; g.fillText(c.name, 128, 26);
    if (!c.dead && !this.race.pure && !this.race.soft) { g.fillStyle = 'rgba(16,17,19,.85)'; g.fillRect(58, 36, 140, 14); g.fillStyle = f > 0.5 ? TON.BON : f > 0.25 ? TON.MOYEN : TON.BAS; g.fillRect(61, 39, 134 * f, 8); } else if (c.nerf > 0.08) { g.fillStyle = 'rgba(16,17,19,.85)'; g.fillRect(78, 37, 100, 12); g.fillStyle = c.nerf > 0.6 ? '#ff5a2c' : '#ffc21a'; g.fillRect(81, 40, 94 * clamp01(c.nerf), 6); } t.needsUpdate = true;
  }

  // sur un pont, le faisceau des phares épouse la rampe devant la voiture
  epouser(v, c, pa, pt, ci) { const T = this.T, n = T.n, w = (i) => ((i % n) + n) % n, P = v.beam.geometry.attributes.position, haut = T.haut[ci] || T.haut[w(ci + 11)] || T.haut[w(ci - 11)]; if (!haut && !v.plie) return; v.plie = haut; const el = c.el || 0, ca = Math.cos(v.a), sa = Math.sin(v.a); let i = ci; for (let k = 0; k <= 10; k++) for (const s of [0, 1]) { const d = c.len * 0.5 + 10.3 + (k / 10 - 0.5) * 21, o = (s - 0.5) * 9, x = v.x + ca * d - sa * o, z = v.z + sa * d + ca * o; if (haut) i = T.track(i, x, z); P.setY(k + 11 * s, haut ? T.elAt(i, x, z) - el - d * pa - o * pt * 1.4 : 0); } P.needsUpdate = true; }
  resize() {
    if (this.partage?.resize()) return; const v = this.r.getDrawingBufferSize(new THREE.Vector2()), a = v.x / v.y; this.cam.aspect = a; const small = innerHeight < 520; this.V = clamp(Math.max(small ? 31 : 35, 33 / a), 30, 70); this.tagK = clamp((this.V / innerHeight) * (Math.min(innerWidth, innerHeight) < 520 ? 19 : 17.5) / (this.V / 38) / 1.0 * 1, 0.8, 1.75); this.cam.updateProjectionMatrix();
  }

  // Joue les évènements de la simulation côté image.
  events(ev) {
    const { fx, world } = this, P = this.race.player, split = this.partage?.split, near = (x, y) => (split ? this.partage.pres(x, y) : clamp01(1 - Math.hypot(x - this.cx, y - this.cz) / 55)), me = (c) => c && (c === P || this.partage && c.isPlayer); if (split) this.partage.secouer(ev);
    for (const e of ev) { this.pays?.events(e); const el = (fx.y0 = this.T.el ? e.el ?? e.car?.el ?? e.a?.el ?? e.q?.el ?? 0 : 0); switch (e.type) {
      case 'shot': { const dx = Math.cos(e.car.a), dz = Math.sin(e.car.a); if (e.back) { fx.muzzle(e.x, 1.5 + e.car.z, e.y, Math.cos(e.a), Math.sin(e.a)); break; } fx.muzzle(e.x, 0.95 + e.car.z, e.y, dx, dz); if (near(e.x, e.y) > 0.3 && this.night) world.flash(e.x, e.y, 1.6 + el, 26, '#ffb35c', 0.06); break; }
      case 'bullethit': fx.sparks(e.x, 0.8, e.y, 5, 9, 0, 0, [7, 4.4, 1.8]); if (Math.random() < 0.4) fx.shards(e.x, 0.8, e.y, 1, hex(e.car.color || '#888').map((v) => v / 400), 5); if (me(e.car)) { this.shake = Math.max(this.shake, 0.14); this.hurt = Math.max(this.hurt, 0.25); } break;
      case 'ricochet': fx.sparks(e.x, 0.6, e.y, 3, 7); break;
      case 'depart': case 'craque': if (e.type === 'craque' || e.q === 'patine' || e.q === 'parfait') { const c = e.car, a = c.a, w = c.wid * 0.4, l = c.len * 0.36, n = e.q === 'parfait' ? 5 : 12; for (let i = 0; i < n; i++) for (const s of [-1, 1]) fx.tire(c.x - Math.cos(a) * l - Math.sin(a) * w * s, c.y - Math.sin(a) * l + Math.cos(a) * w * s, -Math.cos(a) * 4 + (Math.random() - 0.5) * 4, -Math.sin(a) * 4 + (Math.random() - 0.5) * 4, [0.8, 0.8, 0.82], 0.7); } break;
      case 'piece': fx.shards(e.x, 0.7, e.y, e.k === 'ai' ? 12 : 8, e.k === 'ai' ? hex(e.car.color || '#888').map((v) => v / 300) : [0.1, 0.1, 0.1], 9); if (e.k === 'mo') for (let i = 0; i < 8; i++) fx.tire(e.x, e.y, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, [0.3, 0.3, 0.32], 0.8); if (me(e.car)) this.shake = Math.max(this.shake, 0.45); break;
      case 'bump': fx.sparks(e.x, 0.6, e.y, Math.min(16, 3 + e.v), 5 + e.v * 0.5, e.a.vx * 0.4, e.a.vy * 0.4); if (e.v > 7) fx.shards(e.x, 0.6, e.y, 4, [0.3, 0.3, 0.32], 6); if (me(e.a) || me(e.b)) this.shake = Math.max(this.shake, clamp(e.v / 26, 0.08, 0.6)); break;
      case 'scrape': fx.sparks(e.x, 0.5, e.y, e.v > 6 ? 5 : 1, 6, e.car.vx * 0.5, e.car.vy * 0.5); if (me(e.car)) this.shake = Math.max(this.shake, clamp(e.v / 40, 0, 0.4)); break;
      case 'crash': if (e.train) this.vi.events(e); fx.shards(e.x, 0.6, e.y, 7, [0.35, 0.34, 0.33], 8); for (let i = 0; i < 4; i++) fx.tire(e.x, e.y, 0, 0, this.dust, 0.5); if (me(e.car)) this.shake = Math.max(this.shake, clamp(e.v / 28, 0.2, 0.7)); break;
      case 'hurt': if (me(e.car) && e.d > 3) this.hurt = Math.max(this.hurt, clamp(e.d / 22, 0.2, 0.75)); break;
      case 'boom': fx.explosion(e.x, e.y, 0.85); world.flash(e.x, e.y, 3 + el, 420, '#ff9540', 0.4); this.shake = Math.max(this.shake, 0.75 * near(e.x, e.y)); break;
      case 'wreck': {
        fx.explosion(e.x, e.y, 1.35, 1); world.flash(e.x, e.y, 4 + el, 900, '#ff8a36', 0.6); this.shake = Math.max(this.shake, 1.15 * near(e.x, e.y)); this.flash = Math.max(this.flash, 0.28 * near(e.x, e.y));
        const v = this.cars[e.car.id]; v.u.uD.value = 1; for (const i of [0, 3]) { const w = v.u.wheels[i]; w.p.visible = false; const a = Math.random() * 6.28; fx.throwMesh(w.m.geometry, w.m.material, e.x, 1.2 + el, e.y, Math.cos(a) * 9 + e.car.vx * 0.4, 9 + Math.random() * 5, Math.sin(a) * 9 + e.car.vy * 0.4, 6, v.u.wr); } if (v.beam) v.beam.visible = false; v.brake.visible = false; if (v.tag) this.drawTag(v); break;
      }
      case 'land': if (e.v > 4) { for (let i = 0; i < 9; i++) fx.tire(e.x + (Math.random() - 0.5) * 2, e.y + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, this.dust, 0.5); this.cars[e.car.id].bob = -0.24; if (me(e.car)) this.shake = Math.max(this.shake, 0.4); } break;
      case 'pickup': { const c = PCOL[e.kind]; fx.burst(e.x, e.y, e.kind === 'cash' ? [0.42, 0.85, 0.4] : c, e.kind === 'cash' ? PT.NOTE : e.kind === 'fix' ? PT.WRENCH : PT.DOT, e.big ? 18 : 9); break; }
      case 'kit': fx.burst(e.car.x, e.car.y, PCOL.fix, PT.WRENCH, 14); break;
      case 'minedrop': fx.sparks(e.x, 0.3, e.y, 5, 4); break;
      case 'ravin': for (let i = 0; i < 12; i++) fx.tire(e.x, e.y, (Math.random() - 0.5) * 24, (Math.random() - 0.5) * 24, this.dust, 0.6); if (e.casse) { fx.sparks(e.x, 0.8, e.y, 18, 12, 0, 0); fx.shards(e.x, 0.8, e.y, 14, e.casse === 'rail' ? [0.6, 0.62, 0.65] : [0.5, 0.46, 0.4], 11); } if (me(e.car)) this.shake = Math.max(this.shake, e.casse ? 0.9 : 0.5); break;
      case 'tonneau': { const k = clamp01(e.v / 22); for (let i = 0; i < 5 + 10 * k; i++) fx.tire(e.x + (Math.random() - 0.5) * 3, e.y + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, this.dust, 0.6); fx.shards(e.x, 0.6, e.y, 3 + 8 * k, hex(e.car.color || '#888').map((v) => v / 420), 6 + 8 * k); if (me(e.car)) { this.shake = Math.max(this.shake, 0.25 + 0.6 * k); this.hurt = Math.max(this.hurt, 0.5 * k); } break; }
      case 'reset': for (let i = 0; i < 8; i++) fx.tire(e.x, e.y, 0, 0, this.dust, 0.4); break;
      case 'missile': fx.muzzle(e.x, 1, e.y, Math.cos(e.car.a), Math.sin(e.car.a)); if (me(e.car)) this.shake = Math.max(this.shake, 0.25); break;
      case 'onde': fx.add({ x: e.x, y: 0.4, z: e.y, life: 0.5, s0: 1, s1: 15, cell: PT.RING, r: 0.6, g: 1.8, b: 3.6, a: 0.95, add: 1 }); fx.add({ x: e.x, y: 0.7, z: e.y, life: 0.3, s0: 1, s1: 9, cell: PT.RING, r: 2, g: 2.6, b: 3.4, a: 0.8, add: 1 }); for (let i = 0; i < 22; i++) { const a = i * 0.2856; fx.tire(e.x + Math.cos(a) * 3, e.y + Math.sin(a) * 3, Math.cos(a) * 60, Math.sin(a) * 60, this.dust, 0.4); } world.flash(e.x, e.y, 2 + el, 160, '#8fd0ff', 0.2); this.shake = Math.max(this.shake, 0.5 * near(e.x, e.y)); break;
      case 'huile': for (let i = 0; i < 6; i++) fx.tire(e.x, e.y, 0, 0, [0.05, 0.05, 0.06], 0.5); break;
      case 'harpon': fx.sparks(e.x, 0.8, e.y, 14, 9, 0, 0, [4, 5, 7]); break;
      case 'chute': if (e.q.kind === 'quille') fx.shards(e.x, 1, e.y, 3, [0.95, 0.93, 0.88], 5); else fx.shards(e.x, 0.4, e.y, 3, [1, 0.35, 0.08], 5); break;
      case 'pousse': if (e.v > 8 && e.q.ball) { fx.add({ x: e.x, y: 0.5, z: e.y, life: 0.25, s0: 0.6, s1: 3.4, cell: PT.RING, r: 1.2, g: 1.2, b: 1.1, a: 0.6, add: 1 }); if (me(e.car)) this.shake = Math.max(this.shake, clamp(e.v / 60, 0.1, 0.45)); } break;
      case 'impact': for (let i = 0; i < 14; i++) { const a = i * 0.449; fx.tire(e.x + Math.cos(a), e.y + Math.sin(a), Math.cos(a) * 40, Math.sin(a) * 40, this.dust, 0.6); } fx.shards(e.x, 0.5, e.y, 10, [0.4, 0.37, 0.33], 10); this.shake = Math.max(this.shake, 0.7 * near(e.x, e.y)); break;
      case 'but': for (let k = 0; k < 5; k++) fx.burst(e.x + (Math.random() - 0.5) * 6, e.y + (Math.random() - 0.5) * 14, k % 2 ? [2.6, 1.9, 0.3] : e.k ? [3, 0.6, 0.3] : [0.4, 1.2, 3], PT.DOT, 14); world.flash(e.x, e.y, 4 + el, 300, e.k ? '#ff6a3c' : '#6cb8ff', 0.5); this.shake = Math.max(this.shake, 0.5); break;
      case 'quilles': if (e.strike) for (let k = 0; k < 6; k++) fx.burst(this.T.arena.lane.pins + Math.random() * 10, (Math.random() - 0.5) * 10, [[3, 0.6, 0.3], [2.6, 1.9, 0.3], [0.4, 1.4, 3]][k % 3], PT.DOT, 14); break;
      case 'elimine': if (e.why === 'neige' || e.why === 'nuee') break; fx.explosion(e.car.x, e.car.y, 0.9); world.flash(e.car.x, e.car.y, 3 + el, 420, '#ff9540', 0.4); this.shake = Math.max(this.shake, (me(e.car) ? 1 : 0.6) * near(e.car.x, e.car.y)); break;
      case 'double': { this.shake = Math.max(this.shake, 0.9); this.hurt = Math.max(this.hurt, 0.7); if (e.k === 'choc') { const c = hex(e.teinte || '#fff').map((v) => v / 190); fx.burst(e.x, e.y, c, PT.DOT, 26); fx.shards(e.x, 0.7, e.y, 14, hex(e.teinte || '#fff').map((v) => v / 400), 11); fx.add({ x: e.x, y: 0.6, z: e.y, life: 0.4, s0: 1, s1: 11, cell: PT.RING, r: c[0], g: c[1], b: c[2], a: 0.9, add: 1 }); } break; }
      case 'pte': fx.burst(e.x, e.y, e.ok ? [0.5, 2.4, 0.6] : [3, 0.4, 0.2], PT.DOT, e.ok ? 8 : 14); break;
      case 'porte': case 'passage': case 'livre': { const c = P || e.car; if (c && e.l === undefined) fx.burst(c.x, c.y, [2.6, 1.9, 0.3], PT.DOT, 10); break; }
      case 'boing': fx.add({ x: e.x, y: 0.9 + el, z: e.y, life: 0.25, s0: 1, s1: 5, cell: PT.RING, r: 2.6, g: 2, b: 0.5, a: 0.8, add: 1 }); this.shake = Math.max(this.shake, me(e.a) || me(e.b) ? 0.3 : 0); break;
      case 'decharge': fx.sparks(e.x, 1 + el, e.y, 22, 11, 0, 0); fx.add({ x: e.x, y: 1 + el, z: e.y, life: 0.18, s0: 3, s1: 6, cell: PT.FLASH, r: 0.8, g: 2, b: 4, a: 0.9, add: 1 }); world.flash(e.x, e.y, 2 + el, 90, '#9cc8ff', 0.14); if (me(e.car)) { this.shake = Math.max(this.shake, 0.35); this.hurt = Math.max(this.hurt, 0.4); } break;
      case 'echange': for (const c of [e.a, e.b]) fx.add({ x: c.x, y: 1 + (c.el || 0), z: c.y, life: 0.45, s0: 7, s1: 1, cell: PT.RING, r: 0.6, g: 2.4, b: 3, a: 0.95, add: 1 }); break;
      case 'passe': fx.sparks(e.car.x, 2.4, e.car.y, 16, 7); break;
      case 'crevaison': fx.shards(e.car.x, 0.3, e.car.y, 8, [0.06, 0.06, 0.07], 8); if (me(e.car)) this.shake = Math.max(this.shake, 0.5); break;
      case 'evt': case 'tombe': case 'eclair': case 'flaque': this.vi.events(e); break;
      case 'touche': if (e.bon) { fx.sparks(e.x, 1.7, e.y, 9, 12, 0, 0, [9, 5, 1.2]); if (Math.random() < 0.5) fx.flame(e.x, 1.7, e.y, 0.9); if (Math.random() < 0.3) fx.shards(e.x, 1.7, e.y, 2, [0.4, 0.12, 0.06], 8); } else fx.sparks(e.x, 1.3, e.y, 2, 6, 0, 0, [1.6, 1.8, 2.2]); break;
      case 'jet': for (let i = 0; i < (e.gros ? 7 : 4); i++) fx.tire(e.x, e.y, e.car.vx * 0.5, e.car.vy * 0.5, this.dust, 0.5); this.shake = Math.max(this.shake, (e.gros ? 0.35 : 0.2) * near(e.x, e.y)); break;
      case 'defaut': if (e.k === 'reservoir') this.flash = Math.max(this.flash, 0.16 * near(e.car.x, e.car.y)); break;
      case 'points': case 'brique': case 'souffle': case 'lot': case 'rafale': case 'casse': case 'bosse': case 'rentre': case 'cible2': case 'batteur': case 'frappe': this.ex.sv?.effet(e, this, near); break;
      case 'engin': if (!e.muet) this.ex.av?.effet(e, this, near); this.refaire(e.car); break;
      case 'beep': world.setStart(e.n); break;
      case 'go': world.setStart(0); break;
    } if (this.ex.av && e.type !== 'engin') this.ex.av.effet(e, this, near); } fx.y0 = 0;
  }
  // une voiture change de carrosserie en pleine course
  refaire(c) { const v = this.cars[c.id], S = this.world.scene; if (!v) return; S.remove(v.g); if (v.tag) { S.remove(v.tag.s); v.tag.t.dispose(); v.tag.s.material.dispose(); } if (v.arrow) S.remove(v.arrow); v.u.dispose(); const n = this.makeCar(c, this.night); Object.assign(n, { x: v.x, z: v.z, a: v.a, y: v.y, vf0: v.vf0 }); this.cars[c.id] = n; if (this.world.ciel && n.beam) n.beam.visible = this.nk > 0.02; n.g.position.set(v.x, v.y, v.z); n.g.rotation.y = -v.a; }

  // lumière du moment : heure, pluie, brume ; et ce qui s'allume avec la nuit
  lumiere(dt, still) {
    const { race, world: w, fx } = this, V = race.vie, vi = this.vi; if (w.ciel) { if (V && V.heure !== null) w.ciel.a(V.heure); const k = (this.nk = smooth(0.25, 0.75, w.nk)); this.night = k > 0.5; fx.tint = [lerp(1.05, 0.42, k), lerp(1.02, 0.42, k), lerp(0.97, 0.55, k)]; if (this.bm) { this.bm.opacity = (w.phare ? 0.03 : 0.6) * k; this.bm.visible = k > 0.02; } } else if (this.bm) { this.bm.opacity = 0.6; this.bm.visible = true; }
    const pl = V?.genre ? V.pluie : 0, th = w.th.wet || 0, c = race.endu ? (race.endu.rain > 0.04 ? 'rain' : null) : V?.genre === 'sable' && V.force > 0.05 ? 'sable' : V?.genre === 'neige' && V.force > 0.05 ? 'blizzard' : pl > 0.04 || (race.wet > 0.3 && !V?.sky?.length && V?.genre !== 'orage') ? 'rain' : V?.genre === 'averses' || V?.genre === 'orage' ? null : w.th.weather;
    const br = vi.flou, oc = race.endu ? Math.max(clamp01(race.endu.rain * 1.6), race.wet * 0.5) : V && !V.fixe && V.genre ? Math.max(clamp01(pl * 1.6), race.wet * 0.5, V.genre === 'orage' ? V.force : br * 0.5) : race.wet > 0.3 ? 1 : 0; this.oc = this.oc === undefined || Math.abs(oc - this.oc) < 0.01 ? oc : damp(this.oc, oc, 0.8, dt); w.overcast(this.oc, V?.genre === 'orage' ? br * 0.5 : br * 0.85, vi.teinte);
    if (race.endu) w.wet.value = this.big ? race.wet : Math.max(race.wet, th); else if (V && !V.fixe && V.genre) w.wet.value = Math.max(race.wet, th);
    if (still || !this.q.weather || this.T.abri?.[this.li(this.moi.i)]) return; const kv = V && c === 'rain' && V.genre ? Math.min(1, pl * 1.3) : V ? V.force || 1 : 1; for (const q of this.partage?.L || [this]) fx.ambient(c, q.cx, q.cz, q.V * q.cam.aspect, q.V, dt, this.dust, V ? { x: V.vx, y: V.vy, k: kv } : null);
  }
  get piste() { return this.C ? this.race.track : this.T; }
  // la place sur le circuit affiché : dans un cumul, celle de la course compte les circuits d'avant
  // la voiture que l'on suit : celle qu'on regarde à la télé ou qu'on rejoue, sinon celle du joueur
  get moi() { const r = this.race; return r.revue ? r.revue.P[r.revue.f].c : (this.tv && this.watch) || r.player || r.cars[0]; }
  li(i) { return this.C ? this.C.loc[i] : i; }
  update(dt, alpha, still) {
    if (this.C && !still) this.suivreDecor();
    const { race, fx, world, T } = this, Tn = this.time = (this.time || 0) + dt; this.fete?.update(dt); let focus = null;
    for (const v of this.cars) {
      const { c, g, u } = v; if (c.out || c.loin) { if (!v.gone) { v.gone = true; g.visible = false; if (v.tag) v.tag.s.visible = false; if (v.arrow) v.arrow.visible = false; } continue; } if (v.gone) { v.gone = false; g.visible = true; v.last = null; } const x = lerp(c.px, c.x, alpha), z = lerp(c.py, c.y, alpha), a = angleLerp(c.pa, c.a, alpha), y = lerp(c.pz, c.z, alpha) + (c.el || 0), off = !!OFF[c.surf], dust = SPRAY[c.surf] || this.dust; v.x = x; v.z = z; v.a = a; v.y = y; const ca = Math.cos(a), sa = Math.sin(a);
      // suspension : tangage à l'accélération, roulis en virage
      const acc = (c.vf - (v.vf0 ?? c.vf)) / Math.max(dt, 1e-3); v.vf0 = c.vf; v.pitch = damp(v.pitch, clamp(-acc * 0.0016, -0.07, 0.07) + (c.air ? clamp(-c.vz * 0.022, -0.2, 0.2) : 0) - (world.T.ramps.length && c.z > 0.02 && !c.air ? 0.2 : 0), 9, dt); v.roll = damp(v.roll, clamp(c.w * c.vf * 0.0011, -0.11, 0.11), 8, dt); v.bob = damp(v.bob, 0, 9, dt);
      const ci = this.li(c.i), pn = T.pente ? T.pente[ci] : 0; let pa = pn ? pn * (ca * T.tx[ci] + sa * T.ty[ci]) : 0, pt = pn ? pn * (-sa * T.tx[ci] + ca * T.ty[ci]) : 0; if (T.libre) { T.sol(x, z, PG, c.el); const k = c.air || c.trou > 0 ? 0 : 1; v.pa = damp(v.pa ?? 0, k * (ca * PG[0] + sa * PG[1]), 14, still ? 1 : dt); v.pt = damp(v.pt ?? 0, k * (-sa * PG[0] + ca * PG[1]), 14, still ? 1 : dt); pa = v.pa; pt = v.pt; } g.position.set(x, y, z); if (c.ch) { g.rotation.set(c.ch.rz, -a, -c.ch.rx, 'YXZ'); const o = HAUT.set(0, 0.75, 0).applyEuler(g.rotation); g.position.set(x - o.x, y + 0.75 - o.y, z - o.z); } else if (T.pente || T.libre) g.rotation.set(-Math.atan(pt), -a, Math.atan(pa), 'YXZ'); else g.rotation.y = -a; const el = c.el || 0, yr = y - el, rough = off ? Math.sin(Tn * 47 + c.id) * 0.02 * clamp01(Math.abs(c.vf) / 14) : 0; if (v.beam && T.haut) this.epouser(v, c, pa, pt, ci); u.body.position.y = (u.lift || 0) + v.bob + rough + Math.sin(Tn * 60 + c.id * 2) * 0.004; u.body.rotation.set(v.roll, 0, -v.pitch); if (u.lean) { v.lean = damp(v.lean || 0, clamp(c.w * c.vf * -0.022, -0.82, 0.82), 7, dt); u.body.rotation.x = v.lean; } if (u.singe) u.singe.position.z = clamp(damp(u.singe.position.z, c.w * c.vf * -0.008, 6, dt), -0.4, 0.34); if (u.reel) u.reel.rotation.z -= (2.4 + Math.abs(c.vf) * 0.3) * dt; if (u.trail) { const k = clamp(Math.sin(a - v.ta || 0), -1, 1); v.ta ??= a; v.ta += clamp(c.vf, -8, 60) * k / 3.4 * dt; const e = clamp(wrapAngle(v.ta - a), -1.15, 1.15); v.ta = a + e; u.trail.rotation.y = -e; u.trail.rotation.x = v.roll * -1.4; }
      this.ex.av?.voiture(v, dt); if (race.extra?.o.tailles) g.scale.setScalar((c.ech || 1) * c.gab); if (v.cle) v.cle.rotation.y += dt * (c.dead ? 0 : 1.5 + c.vf * 0.22); if (u.anim && race.monstre) u.anim(race.monstre, dt, Tn); v.wheelA -= (c.vf / (u.wr * (c.ech || 1))) * dt; v.steer = damp(v.steer, c.ctl.steer * 0.42, 14, dt); if (u.helice) u.helice.rotation.x += dt * (c.dead ? 0 : 7 + 26 * Math.abs(c.ctl.gas) + c.vf * 0.5); for (const w of u.wheels) { if (w.front) w.p.rotation.y = w.rev ? v.steer : -v.steer; w.m.rotation.z = v.wheelA * (w.k || 1); }
      const f = clamp01(c.hp / c.hpMax); if (!c.dead) u.uD.value = damp(u.uD.value, clamp(1.05 - f * 1.1, u.usure || 0, 0.94), 6, dt); const br = c.ctl.brake > 0 && !c.dead; u.uTail.value = c.dead ? 0 : br ? 1.7 : 0.4; v.brake.visible = br && !c.dead; u.uHead.value = c.dead ? 0 : lerp(0.5, 1.6, this.nk);
      v.vis = false; if (still) continue; const vis = v.vis = this.partage?.split ? this.partage.vu(x, z) : this.large ? true : this.mode3 ? Math.hypot(x - this.cx, z - this.cz) < 85 : Math.abs(x - this.cx) < this.V * this.zf * this.cam.aspect * 0.62 + 6 && Math.abs(z - this.cz) < this.V * this.zf * 0.75 + 8;
      // traces et fumée des pneus arrière
      const slip = c.air || c.dead ? 0 : Math.max(c.slip, br && c.vf > 9 ? 0.5 : 0, c.ctl.gas && c.vf < 9 && c.vf > 0.5 && race.countdown <= 0 ? 0.55 : 0);  const pts = [2, 3, 0, 1].slice(off ? 0 : 2).map((i) => { const q = u.wheels[i].p.position, k = c.ech || 1, p = { x: q.x * k, z: q.z * k }; return [x + ca * p.x - sa * p.z, z + sa * p.x + ca * p.z, el + pa * p.x + pt * p.z]; }); fx.y0 = el;
      const str = off ? clamp01(Math.abs(c.vf) / 10) * 0.42 : slip > 0.12 ? slip * 0.62 : 0; if (v.last && v.last.length === pts.length && (str > 0 || v.ls > 0)) { const m = Math.hypot(pts[0][0] - v.last[0][0], pts[0][1] - v.last[0][1]); if (m > 0.45) { if (m < 4) pts.forEach((p, i) => fx.skid(v.last[i], p, 0.15, v.ls, str, off ? [dust[0] * 0.3, dust[1] * 0.3, dust[2] * 0.3] : [0.012, 0.011, 0.012])); v.last = pts; v.ls = str; } } else { v.last = pts; v.ls = str; }
      if (vis) {
        v.smokeT -= dt; if (v.smokeT <= 0) { v.smokeT = 0.035; const b = pts[pts.length - 2 + (Math.random() * 2 | 0)]; if (off && Math.abs(c.vf) > 5 && !c.air) fx.tire(b[0], b[1], c.vx, c.vy, dust, 0.42 * clamp01(Math.abs(c.vf) / 18)); else if (slip > 0.25) fx.tire(b[0], b[1], c.vx, c.vy, this.wetK ? [0.55, 0.62, 0.75] : [0.72, 0.72, 0.74], 0.36 * slip); else if (this.wetK && Math.abs(c.vf) > 10) fx.tire(b[0], b[1], c.vx, c.vy, [0.5, 0.58, 0.72], 0.17);
          if (c.dead) { if (Tn % 1 < 0.9) fx.smoke(x + ca * 0.6, 1, z + sa * 0.6, 1.4, 0.07); if (race.time - c.deadT < 9) fx.flame(x + ca * (0.5 + Math.random()), 0.8, z + sa * (0.5 + Math.random()), 0.9); } else if (c.sabote && race.countdown <= 0) fx.smoke(x + ca * c.len * 0.34, 1 + yr, z + sa * c.len * 0.34, 1.1, 0.16, c.vx * 0.35, c.vy * 0.35); else if (c.boss) { const M = race.monstre; if (f < 0.67) fx.smoke(x + ca * (0.5 - f) * c.len, 3.2, z + sa * (0.5 - f) * c.len, 1.3, lerp(0.4, 0.06, 1 - f), c.vx * 0.35, c.vy * 0.35); if (f < 0.34) fx.flame(x - ca * c.len * 0.2, 3, z - sa * c.len * 0.2, 1); if (M?.id === 'mille') for (const s of [-1, 1]) if (M.reservoirs[s] <= 0) fx.flame(x - sa * s * c.wid * 0.5, 1.3, z + ca * s * c.wid * 0.5, 0.8); if (M?.id === 'goliath' && M.ouvre > 0.3) fx.smoke(x - ca * 2, 2.6, z - sa * 2, 1, 0.7, c.vx * 0.3, c.vy * 0.3); } else if (f < 0.45) { const d = 0.5 - f; fx.smoke(x + ca * c.len * 0.34, 1 + yr, z + sa * c.len * 0.34, 0.75 + d, lerp(0.42, 0.07, clamp01(d * 2.6)), c.vx * 0.35, c.vy * 0.35); if (f < 0.2) fx.flame(x + ca * c.len * 0.34, 0.95 + yr, z + sa * c.len * 0.34, 0.55); } }
        if (c.ebul > 0.05 && !c.ch && Math.random() < 0.25 + c.ebul * 0.6) fx.smoke(x + ca * c.len * 0.42, 1 + yr, z + sa * c.len * 0.42, 0.9, 0.85, c.vx * 0.4, c.vy * 0.4); if (c.fume > 0.08 && br) for (const s of [-1, 1]) if (Math.random() < 0.3 + c.fume * 0.5) fx.smoke(x + ca * c.len * 0.3 - sa * s * c.wid * 0.5, 0.35 + yr, z + sa * c.len * 0.3 + ca * s * c.wid * 0.5, 0.5, 0.55, c.vx * 0.5, c.vy * 0.5);
        if (c.boosting && c.st.caisse) { if (Math.random() < 0.6) fx.tire(x - ca * 0.8, z - sa * 0.8, c.vx * 0.4, c.vy * 0.4, this.dust, 0.5); } else if (c.boosting) for (const s of [-1, 1]) { const e = u.exhaust; fx.boost(x + ca * e.x - sa * e.z * s, 0.45 + yr, z + sa * e.x + ca * e.z * s, c.vx, c.vy, ca, sa, world.vrai ? 0.5 : 1); }
      }
      fx.y0 = 0;
      if (v.arrow) focus = v;
    }
    if (!still && !this.partage?.split) this.etiquettes(); if (this.partage && !this.partage.split) focus = this.partage.repere();
    if (this.ghosts?.length) this.updateGhosts(dt);
    { const s = race.rules?.game?.suivi; if (s) focus = this.cars[s.id]; } focus ||= this.cars.find((v) => v.c === (this.watch || race.order[0])) || this.cars[0]; if (focus.c.dead && this.watch) focus = this.cars[this.watch.id]; if (this.tv && this.watch) focus = this.cars[this.watch.id];
    if (!still) {
      for (const f of world.flames) if (this.pres(f.x, f.y, 55)) fx.flame(f.x, f.z, f.y, 1.7);
      if (race.pickups !== this.pickSrc || race.pickups.length !== this.pickN) this.makePicks();
      race.pickups.forEach((p, i) => { const q = this.pick[i]; if (p.fixe && (Math.abs(p.x - this.cx) > 150 || Math.abs(p.y - this.cz) > 150)) { q.G.visible = false; return; } if (p.on) q.G.position.set(p.x, T.elAt && p.i !== undefined ? T.elAt(p.i, p.x, p.y) : 0, p.y); q.s = damp(q.s, p.on ? 1 : 0, 12, dt); q.G.visible = q.s > 0.02; if (q.G.visible) { q.m.rotation.y = Tn * 1.6 + i; q.m.position.y = 0.32 + Math.sin(Tn * 2.6 + i) * 0.14; q.m.scale.setScalar(q.s * (p.big && p.fixe ? 1.75 : 1.12)); q.r.scale.setScalar((p.big ? 6 : 4.6) * q.s * (1 + 0.1 * Math.sin(Tn * 4 + i))); } });
      for (const m of race.mines) if (!this.mines.has(m)) { const G = new THREE.Group(), b = new THREE.Mesh(this.mineG, pickupMat()), l = new THREE.Mesh(this.mineLG, this.mineL); b.castShadow = true; l.position.y = 0.36; G.add(b, l); G.position.set(m.x, m.el || 0, m.y); world.scene.add(G); this.mines.set(m, [G, l]); }
      for (const [m, [G, l]] of this.mines) { if (!race.mines.includes(m)) { world.scene.remove(G); this.mines.delete(m); } else l.visible = (Tn * (m.t < 0.45 ? 12 : 2.4)) % 1 < 0.5; }
    }
    if (world.feux) { const A = race.rules?.game, f = A?.feu || 0; world.feux.forEach((q, i) => q.m.color.copy(i < 3 ? (f > i && f < 4 ? q.on : q.off) : f === 4 ? q.on : q.off)); }
    this.reperes(Tn, alpha); this.lumiere(dt, still); this.ex.update(dt, alpha, still); this.vi.update(dt, alpha, still); this.pays?.update(dt, alpha, still); if (world.ville && (race.player || this.watch)) { const p = this.tv || race.revue ? focus.c : race.player || this.watch; world.uVo.value.set(lerp(p.px, p.x, alpha), 0.8, lerp(p.py, p.y, alpha), this.capot ? 0 : 1); } // en ville, ce qui cache la voiture se troue
    fx.update(dt); for (const b of race.bullets) fx.once(lerp(b.px, b.x, alpha), b.z + (b.el || 0), lerp(b.py, b.y, alpha), b.vx, b.vy, 0.13, 11, 9, 5.2, 1.7); fx.flush(); fx.flushSkids();
    if (this.partage?.split) { this.partage.suivre(dt); return; } world.centres = null;
    world.ouv?.suivre(dt, focus, this.mode3, this.camMode === 5 || (!!this.alp && !!world.vrai), this.li(focus.c.i ?? 0));
    this.camera(dt, focus); world.shadowR = this.large ? this.envergure || (this.T.arena.goal ? 68 : 74) : this.mode3 ? 62 : clamp(this.V * this.zf * Math.max(1, this.cam.aspect) * 0.5 + 9, 34, this.haut ? 150 : 72); if (T.col || world.vrai) world.situer(focus.c.el || 0, focus.c.i, focus, this.cars); world.viewR = this.tele ? 128 : this.capot || this.alp || this.perche ? 118 : this.mode3 ? 98 : this.V * this.zf * 0.62 * Math.hypot(1, this.cam.aspect) + 6; world.update(dt, { x: this.cx, z: this.cz });
    if (this.iris) this.ouvrirIris(dt); this.shake = Math.max(0, this.shake - dt * 2.1); this.flash = Math.max(0, this.flash - dt * 1.6); this.hurt = Math.max(0, this.hurt - dt * 1.5); this.aberr = damp(this.aberr, focus.c.boosting ? (this.haut ? 0.003 : world.vrai ? 0.006 : 0.02) : 0, 6, dt) ; 
  }

  // le décor déjà monté est-il celui que demandent les options ?
  memeRendu(T) { return !!this.world?.vrai === this.reel(T); }
  // le rendu réaliste, là où il existe ; ni dans un cumul de circuits, ni quand l'écran est coupé en deux
  reel(T) { return this.opts.rendu === 'vrai' && vraiPossible(T) && !this.race?.track?.cumul && (!!T.col || !this.partage?.split); }
  // où tombe un point de la piste sur l'écran, de -1 à 1 ; `devant` : la caméra regarde vers lui
  viser(x, y) { const T = this.T, c = this.cam, V = (this.vz ||= new THREE.Vector3()).set(x, (T.elAt ? T.elAt(T.nearestIdx(x, y), x, y) : 0) + 2.6, y).applyMatrix4(c.matrixWorldInverse), f = Math.tan((c.fov * Math.PI) / 360), z = Math.max(0.5, Math.abs(V.z)); return { x: V.x / (f * c.aspect * z), y: V.y / (f * z), devant: V.z < -0.5 }; }
  // 0 : vue du dessus fixe, 1 : vue du dessus tournante, 2 : poursuite, 3 : tout le terrain de jeu
  get wetK() { return this.race.wet > 0.15 || (!this.race.endu && this.world.th.wet); }
  // `tv` : les caméras de télé ; `vue` : une vue imposée, sans toucher au réglage du joueur
  get camMode() { return this.tv ? 7 : this.vue ?? this.opts[camCle(this.T)] ?? (this.big ? 2 : 0); }
  // d'où l'on entend : la caméra, ou la plus proche des caméras
  oreille(x, y) { let d = 1e9, dx = 0; for (const q of this.partage?.L || [this]) { const h = Math.hypot(x - q.cx, y - q.cz); if (h < d) { d = h; dx = x - q.cx; } } return [d, dx]; }
  // assez près pour qu'on y perde du temps : de la caméra, ou d'une des caméras
  pres(x, z, r = 70) { return this.partage?.split ? this.partage.vu(x, z, r) : Math.abs(x - this.cx) < r && Math.abs(z - this.cz) < r; }
  camera(dt, v) {
    if (v.c?.para) return planeur(this, dt, v); if (this.plane) quitterPlaneur(this);
    if (this.tele && this.camMode !== 7) quitterTele(this);
    if (this.capot && this.camMode !== 5) quitter(this); if (this.alp && (this.camMode !== 2 || !(this.T.col || this.world.vrai))) quitterAlpin(this); if (this.perche && this.camMode !== 6) { this.perche = false; if (this.ciel) this.ciel.visible = false; }
    if (this.partage && !this.partage.split && this.partage.camera(dt, v)) return; if (this.camMode === 7) { this.envergure = 0; return tele(this, dt, v); } const G = this.race.rules?.game, b = this.T.arena?.lane && G?.st === 'roule' && !G.ball.gone ? G.ball : null; if (b) v = { x: b.x, z: b.y, a: 0, c: { vx: b.vx * 0.6, vy: 0, vf: 14, w: 0, el: 0 } }; // au bowling, on suit la boule
    const md = this.camMode; if (this.T.def.sel && md !== 4 && md !== 5) return vueSel(this, dt, v); if (G?.cadre && !G.multi && (md === 3 || fixe(G) || this.partage)) return cadrer(this, dt, G); this.envergure = 0; if (md === 3 && (this.T.arena?.goal || this.T.arena?.lane)) return this.ensemble(dt, v, G); if (md === 4) { if (this.pano) { this.pano = 0; grandAir(this, 0); } return loin(this, dt, v); } if (md === 5) { capot(this, dt, v); if (this.T.col || this.world.vrai) brumer(this); else grandAir(this, dt, v); return; } this.large = this.haut = false; if (md === 2 || md === 6) { const bas = this.T.col || this.world.vrai; if (bas && md === 2) return alpin(this, dt, v); this.chase(dt, v); return bas ? percher(this, dt, v) : grandAir(this, dt, v); } if (this.pano) { this.pano = 0; grandAir(this, 0); } if (this.mode3) { this.mode3 = false; this.cam.fov = 34; this.cam.updateProjectionMatrix(); this.hh = undefined; this.lx = undefined; if (!md) this.yaw = 0; }
    const c = v.c, sp = clamp01(Math.abs(c.vf) / 55), cam = this.cam, follow = md === 1; const want = follow ? -(v.a + Math.PI / 2) : 0; this.yaw = angleLerp(this.yaw, want, 1 - Math.exp(-3.2 * dt));
    // au doigt, la voiture reste entre les panneaux du haut et les boutons du bas
    // sur les grands circuits la vue s'élargit avec la vitesse pour laisser le temps de freiner
    this.zf = damp(this.zf, this.big ? 1.2 + 0.68 * sp : this.race.monstre ? 1.24 : 1, 1.6, dt); const V = this.V * this.zf, asp = cam.aspect, look = (follow ? 0.2 : 0.36) * (this.big ? 1.5 : 1); let lx = c.vx * look, lz = c.vy * look; const safe = this.big && this.touch, mx = V * asp * (safe ? 0.2 : 0.29), mz = V * 0.29; if (!follow) { lx = clamp(lx, -mx, mx); lz = clamp(lz, safe ? -V * 0.2 : -mz, this.touch ? V * (asp < 1 ? 0.12 : 0.2) : mz); } else { const l = Math.hypot(lx, lz), m = V * (this.big ? (this.touch ? 0.24 : 0.34) : this.touch ? 0.22 : 0.26); if (l > m) { lx *= m / l; lz *= m / l; } if (l < 3) { lx += Math.cos(v.a) * 4; lz += Math.sin(v.a) * 4; } }
    this.lx = damp(this.lx ?? lx, lx, 2.6, dt); this.lz = damp(this.lz ?? lz, lz, 2.6, dt); this.cx = v.x + this.lx; this.cz = v.z + this.lz;
    if (this.intro > 0) this.intro = Math.max(0, this.intro - dt / 3.1); const e = this.intro ** 2 * (3 - 2 * this.intro);
    const h = (V * (1 + 0.16 * sp) * (1 + e * 1.5)) / (2 * Math.tan((cam.fov * Math.PI) / 360)); this.hh = damp(this.hh ?? h, h, e > 0 ? 30 : 2.2, dt); const tilt = 0.36 + e * 0.35, yw = this.yaw + e * 1.1;
    const s = this.shake ** 2 * 1.5, t = this.time, sx = Math.sin(t * 61) * s, sz = Math.sin(t * 53 + 2) * s; const bx = Math.sin(yw) * Math.sin(tilt) * this.hh, bz = Math.cos(yw) * Math.sin(tilt) * this.hh; cam.up.set(-Math.sin(yw), 0, -Math.cos(yw)); const el = this.T.libre || this.T.mont || this.T.denivele ? (this.ely = damp(this.ely ?? c.el ?? 0, c.el || 0, 3, dt)) : 0; cam.position.set(this.cx + bx + sx, Math.cos(tilt) * this.hh + el, this.cz + bz + sz); cam.lookAt(this.cx + sx, el, this.cz + sz); const f = this.world.scene.fog; f.near = this.hh * 1.25 + 10; f.far = this.hh * 2.4 + 60;
  }
  // au football vu de haut, chacun a son anneau : couleur de l'équipe, jaune pour toi, blanc pour le ballon
  reperes(t, al) {
    const G = this.race.rules?.game, on = this.large && G?.ball && !G.ang, S = this.world.scene; if (!on || !this.T.arena.goal) { for (const m of this.ann || []) m.visible = false; return; }
    if (!this.ann || this.annS !== S || this.ann.length !== this.cars.length + 1) { for (const m of this.ann || []) this.annS.remove(m); this.annS = S; const g = (this.annG ||= new THREE.RingGeometry(0.84, 1, 40).rotateX(-Math.PI / 2)); this.annM ||= Object.fromEntries(Object.entries({ bleu: [0.1, 0.45, 1.5], rouge: [1.6, 0.16, 0.06], moi: [1.9, 1.25, 0.1], balle: [1.7, 1.7, 1.7] }).map(([k, c]) => [k, new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), transparent: true, opacity: k === 'balle' ? 0.7 : 0.85, depthWrite: false })])); this.ann = Array.from({ length: this.cars.length + 1 }, () => { const m = new THREE.Mesh(g, this.annM.balle); m.renderOrder = 5; S.add(m); return m; }); }
    const k = clamp(this.zf * 0.5, 1, 1.7); this.ann.forEach((m, i) => { const v = this.cars[i]; if (i < this.cars.length) { m.visible = !v.c.out; m.material = this.annM[v.c.isPlayer && !this.partage ? 'moi' : v.c.team || 'rouge']; m.position.set(v.x, 0.06, v.z); m.scale.setScalar((v.c.len * 0.5 + 0.9) * Math.sqrt(k) * (v.c.isPlayer ? 1.08 : 1)); } else { const b = G.ball; m.visible = !b.gone; m.material = this.annM.balle; m.position.set(lerp(b.px, b.x, al), 0.07, lerp(b.py, b.y, al)); m.scale.setScalar((b.r + 0.9 + 0.35 * Math.sin(t * 5) ** 2) * k); } });
  }
  // vue d'ensemble : le terrain de foot tout entier, ou la voiture et les quilles dans le même cadre
  ensemble(dt, v, G) {
    const cam = this.cam, A = this.T.arena, debout = cam.aspect < 1, W = innerWidth, H = innerHeight, doigts = this.touch, net = !this.large, P2 = this.partage; this.large = true; if (this.mode3) { this.mode3 = false; cam.fov = 34; cam.updateProjectionMatrix(); this.hh = this.lx = undefined; }
    let x0, x1, z, tilt, t = 8, b = 8; if (A.goal) { x1 = A.goal[0] + 8.5; x0 = -x1; z = A.h + 0.5; tilt = 0.1; if (debout) { t = 130; b = doigts ? 210 : 60; } else if (!doigts) t = b = 14; }
    else if (!A.lane) { x1 = A.w + 3; x0 = -x1; z = A.h + 3; tilt = 0.12; }
    else { const L = A.lane, f = G?.st === 'roule', P = this.race.player, fin = L.pins + 15; x1 = fin; x0 = Math.min(f ? v.x - 14 : Math.min(v.x, G ? G.ball.x : 99) - 10, fin - 58); if (G?.st === 'compte') x0 = this.lx0 ?? x0; x0 = this.lx0 = damp(this.lx0 ?? x0, Math.max(x0, -A.w - 3), G?.st === 'elan' && this.lx0 > x0 + 30 ? 9 : 2.4, dt); z = A.h + 1; tilt = debout ? 0.3 : 0.62; t = debout ? 120 : 56; b = debout ? (doigts ? 210 : 40) : doigts ? 165 : 90; }
    if (P2) { const q = P2.marges(); t = q.t; b = q.b; if (P2.plat) tilt = 0.001; }
    const c = Math.cos(tilt), long = x1 - x0, large = z * 2, V = 1.05 * (debout ? Math.max((long * c) / (1 - (t + b) / H), large / cam.aspect) : Math.max((large * c) / (1 - (t + b) / H), long / (cam.aspect * 0.98))), yw = (this.yaw = debout ? -Math.PI / 2 : 0); if (this.intro > 0) this.intro = Math.max(0, this.intro - dt / 2.2); const e = this.intro ** 2 * (3 - 2 * this.intro);
    const h = (V / (2 * Math.tan((cam.fov * Math.PI) / 360))) * (1 + e * 0.35), s = this.shake ** 2, T = this.time, dy = (((b - t) / 2) / H) * V / c; this.hh = net || this.hh === undefined ? h : damp(this.hh, h, 5, dt); this.zf = V / this.V; this.cx = (x0 + x1) / 2; this.cz = 0; const px = this.cx - Math.sin(yw) * -dy, pz = Math.cos(yw) * dy, sx = Math.sin(T * 61) * s, sz = Math.sin(T * 53 + 2) * s; cam.up.set(-Math.sin(yw), 0, -Math.cos(yw)); cam.position.set(px + Math.sin(yw) * Math.sin(tilt) * this.hh + sx, Math.cos(tilt) * this.hh, pz + Math.cos(yw) * Math.sin(tilt) * this.hh + sz); cam.lookAt(px + sx, 0, pz + sz); const f = this.world.scene.fog; f.near = this.hh * 1.5 + 20; f.far = this.hh * 3 + 90;
  }
  // caméra de poursuite, haute et reculée : on voit venir les virages à trois cents à l'heure
  chase(dt, v) {
    if (this.T.arena?.drag) v = { ...v, z: v.z * 0.42 }; // entre les deux couloirs : on voit l'autre
    const c = v.c, cam = this.cam, sp = clamp01(Math.abs(c.vf) / 55), want = v.a + clamp(c.w * 0.12, -0.12, 0.12); if (!this.mode3) { this.mode3 = true; cam.fov = cam.aspect < 1 ? 66 : 48; cam.updateProjectionMatrix(); this.yw = want; this.kh = 16; } this.zf = 1;
    const k = 1 - Math.exp(-(c.pit ? 2 : 4.2) * dt); this.yw = angleLerp(this.yw, want, k); this.yaw = -(this.yw + Math.PI / 2); if (this.intro > 0) this.intro = Math.max(0, this.intro - dt / 3.1); const e = this.intro ** 2 * (3 - 2 * this.intro);
    const pt = cam.aspect < 1 ? 1.3 : 1, dg = this.T.arena?.drag; this.kh = damp(this.kh, (14.5 + 4.5 * sp + (c.boosting ? 1 : 0)) * pt, 1.8, dt); const pi = this.T.arena?.lane || this.T.arena?.drag, h = this.kh * (1 + e * 1.4) * (dg ? 0.66 : pi ? 0.62 : 1), back = dg ? (20 + 5 * sp + e * 14) * (pt > 1 ? 1.28 : 1) : h * (pi ? 1.7 : 0.9), ahead = dg ? 3 + 8 * sp : pi ? 24 : 5 + 5.2 * sp + e * 6, yw = this.yw + e * 1.3, dx = Math.cos(yw), dz = Math.sin(yw), el = (this.ely = Math.abs((this.ely ?? 1e9) - (c.el || 0)) > 25 ? c.el || 0 : damp(this.ely, c.el || 0, 4, dt));
    const s = this.shake ** 2 * 0.7 + (sp > 0.8 ? (sp - 0.8) * 0.1 : 0), t = this.time, sx = Math.sin(t * 61) * s, sy = Math.sin(t * 53 + 2) * s; cam.up.set(0, 1, 0); cam.position.set(v.x - dx * back + sx, h + el + sy, v.z - dz * back); cam.lookAt(v.x + dx * ahead, el, v.z + dz * ahead); this.cx = v.x + dx * 42; this.cz = v.z + dz * 42;
    const f = this.world.scene.fog, q = this.vi?.flou || 0, lg = pi ? 90 : 0; f.near = lerp(74 + h * 1.4, 16 + h * 0.6, Math.sqrt(q)) + lg; f.far = lerp(118 + h * 2.2, 62 + h * 1.2, Math.sqrt(q)) + lg;
  }
  render(extra = {}) { return this.partage?.split ? this.partage.rendu(extra) : this.image(extra); }
  image(extra) { const w = this.world; return this.post.render(w.scene, this.cam, { exposure: w.th.expo * (w.vrai ? lerp(1.16, 1, this.nk) : 1), ao: w.vrai && !w.leger && w.N.ao ? w.N.ao : 0, grade: w.th.grade, hurt: this.hurt, aberr: this.aberr, flash: this.flash, bloom: w.vrai ? lerp(0.1, 0.24, this.nk) : lerp(0.2, 0.34, this.nk), threshold: w.vrai ? lerp(1.6, 0.9, this.nk) : lerp(1.15, 0.85, this.nk), vignette: w.vrai ? 0.16 : 0.42, vrai: w.vrai ? 1 : 0, mini: this.T.table && !this.partage ? 1 : 0, film: this.film || 0, ...extra }); }
  dispose() { if (!this.world) return; this.cars ||= []; this.setGhosts([]); for (const v of this.cars) { v.u.dispose(); if (v.tag) { v.tag.t.dispose(); v.tag.s.material.dispose(); } } this.mines?.clear(); if (this.D) { this.cars = []; this.jeter(); return; } this.ex?.dispose(); this.ex = null; this.vi?.dispose(); this.vi = null; this.pays?.dispose(); this.pays = null; this.fx.dispose(); this.world.dispose(); this.world = null; }
}
Object.assign(RaceView.prototype, Enchaine);
export { WL, wrapAngle, smooth };
