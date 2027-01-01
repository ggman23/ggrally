// À plusieurs sur le même écran : une caméra commune, ou une vue par joueur (dont une retournée si le téléphone est à plat).
import * as THREE from '../../vendor/three.module.js';
import { clamp, clamp01, damp } from '../util.js';
import { decoupe, boutH } from '../plusieurs.js';

// tout ce qui appartient à un regard et non à la scène
const ETAT = ['cam', 'cx', 'cz', 'mode3', 'capot', 'cfov', 'tr', 'hh', 'lx', 'lz', 'lx0', 'large', 'zf', 'haut', 'yaw', 'yw', 'kh', 'ely', 'V', 'tagK', 'intro', 'shake', 'hurt', 'aberr', 'flash', 'fn', 'ff', 'shadowR', 'viewR', 'pano'];
export const estLarge = () => innerWidth >= innerHeight;
export class Partage {
  constructor(view, m) { this.v = view; this.m = m; this.plat = m.pose === 'plat'; this.decouper(); this.sm = {}; }
  decouper() { const D = decoupe(this.m, estLarge(), boutH(innerHeight) / innerHeight); if (!D) { this.L = null; return; } this.L = D.map((d, i) => ({ cx: 0, cz: 0, mode3: false, zf: 1, yaw: 0, shake: 0, hurt: 0, aberr: 0, flash: 0, intro: 0, V: 38, tagK: 1, kp: 0, kt: 0, ...this.L?.[i], r: d.r, tete: !!d.tete, cam: this.L?.[i]?.cam || new THREE.PerspectiveCamera(34, 1, 2, 420) })); }
  get split() { return !!this.L; }
  // --- mise en place : chacun regarde sa voiture
  poser(intro) {
    const v = this.v, H = v.race.humains; if (!this.L) { const G = v.race.rules?.game; if (G?.multi) { v.cx = G.x; v.cz = G.y; } return; }
    this.L.forEach((q, i) => { const c = (q.c = H[i] || H[0]); Object.assign(q, { cx: c.x, cz: c.y, mode3: false, capot: false, large: false, hh: undefined, lx: undefined, lz: undefined, lx0: undefined, ely: undefined, zf: 1, yaw: v.camMode ? -(c.a + Math.PI / 2) : 0, intro, shake: 0, hurt: 0, flash: 0 }); q.cam.fov = 34; q.cam.near = 2; });
  }
  resize() {
    this.decouper(); if (!this.L) return false; const v = this.v, b = v.r.getDrawingBufferSize(new THREE.Vector2()); for (const q of this.L) { const w = b.x * q.r[2], h = b.y * q.r[3], a = w / h, px = innerHeight * q.r[3]; q.cam.aspect = a; if (q.mode3) q.cam.fov = a < 1 ? 66 : 48; q.V = clamp(Math.max(a > 2.2 ? 26 : 33, 33 / a), 24, 70); q.tagK = clamp((q.V / px) * 15 / (q.V / 38), 0.8, 2.1); q.cam.updateProjectionMatrix(); } return true;
  }
  prendre(q) { const v = this.v; for (const k of ETAT) v[k] = q[k]; }
  rendre(q) { const v = this.v; for (const k of ETAT) q[k] = v[k]; }
  // un point est-il sous les yeux de quelqu'un ?
  vu(x, z, r = 0) { for (const q of this.L) { if (r ? Math.abs(x - q.cx) < r && Math.abs(z - q.cz) < r : q.large || (q.mode3 ? Math.hypot(x - q.cx, z - q.cz) < 85 : Math.abs(x - q.cx) < q.V * q.zf * q.cam.aspect * 0.62 + 6 && Math.abs(z - q.cz) < q.V * q.zf * 0.75 + 8)) return true; } return false; }
  vu1(q, x, z) { return q.large || Math.hypot(x - q.cx, z - q.cz) < (q.mode3 ? 85 : q.V * q.zf * Math.max(1, q.cam.aspect) * 0.6 + 6); }
  pres(x, y) { let d = 1e9; for (const q of this.L) d = Math.min(d, Math.hypot(x - q.cx, y - q.cz)); return clamp01(1 - d / 55); }
  // --- ce que chaque joueur ressent dans sa moitié d'écran
  secouer(ev) {
    for (const e of ev) for (const q of this.L) {
      const c = q.c, moi = e.car === c || e.a === c || e.b === c, x = e.x ?? e.car?.x ?? 0, y = e.y ?? e.car?.y ?? 0, n = clamp01(1 - Math.hypot(x - q.cx, y - q.cz) / 55); let s = 0;
      switch (e.type) {
        case 'bullethit': if (moi) { s = 0.14; q.hurt = Math.max(q.hurt, 0.25); } break; case 'bump': if (moi) s = clamp(e.v / 26, 0.08, 0.6); break; case 'scrape': if (moi) s = clamp(e.v / 40, 0, 0.4); break; case 'crash': if (moi) s = clamp(e.v / 28, 0.2, 0.7); break; case 'land': if (moi && e.v > 4) s = 0.4; break; case 'missile': if (moi) s = 0.25; break; case 'crevaison': if (moi) s = 0.5; break;
        case 'hurt': if (e.car === c && e.d > 3) q.hurt = Math.max(q.hurt, clamp(e.d / 22, 0.2, 0.75)); break; case 'boom': s = 0.75 * n; break; case 'wreck': s = 1.15 * n; q.flash = Math.max(q.flash, 0.28 * n); break; case 'onde': s = 0.5 * n; break; case 'impact': s = 0.7 * n; break; case 'elimine': s = 0.8 * n; break; case 'but': s = 0.5; break;
      } if (s) q.shake = Math.max(q.shake, s);
    }
  }
  // --- déplacement des caméras
  suivre(dt) {
    const v = this.v, f = v.world.scene.fog; for (const q of this.L) {
      const c = q.c, w = v.cars[c.id]; this.prendre(q); v.camera(dt, w); v.fn = f.near; v.ff = f.far; v.shadowR = v.large ? 74 : v.mode3 ? 62 : clamp(v.V * v.zf * Math.max(1, v.cam.aspect) * 0.5 + 9, 34, v.haut ? 130 : 72); v.viewR = v.capot ? 116 : v.mode3 ? 98 : v.V * v.zf * 0.62 * Math.hypot(1, v.cam.aspect) + 6;
      v.shake = Math.max(0, v.shake - dt * 2.1); v.flash = Math.max(0, v.flash - dt * 1.6); v.hurt = Math.max(0, v.hurt - dt * 1.5); v.aberr = damp(v.aberr, c.boosting ? (v.haut ? 0.003 : 0.02) : 0, 6, dt); this.rendre(q);
    }
    const W = v.world; W.viewR = Math.max(...this.L.map((q) => q.viewR)); W.centres = this.L.map((q) => ({ x: q.cx, z: q.cz })); this.dt = dt;
  }
  rendu(extra) {
    const v = this.v, W = v.world, f = W.scene.fog, O = W.ouv; let info = null; this.L.forEach((q, i) => {
      this.prendre(q); f.near = q.fn; f.far = q.ff; W.shadowR = q.shadowR; const dt = i ? 0 : this.dt || 0; W.update(dt, { x: q.cx, z: q.cz }); if (O) { O.kp = q.kp; O.kt = q.kt; O.suivre(this.dt || 0, v.cars[q.c.id], q.mode3, q.capot); q.kp = O.kp; q.kt = O.kt; }
      v.etiquettes(q); const o = v.image({ ...extra, vue: q.r, tete: q.tete }); info = info ? { calls: info.calls + o.calls, tris: info.tris + o.tris } : o;
    }); this.dt = 0; return info;
  }
  // --- caméra commune
  // pixels mangés par les boutons et les panneaux, en haut et en bas
  marges() { const H = innerHeight, b = boutH(H); return this.plat ? { t: b, b } : { t: H < 520 ? 52 : 84, b: 12 }; }
  camera(dt, v) {
    const V = this.v, G = V.race.rules?.game, T = V.T; if (G?.multi) { this.commune(dt, G); return true; } if (T.arena?.drag) { const [a, b] = V.race.humains, x = Math.min(a.x, b.x) + Math.abs(a.x - b.x) * 0.2; V.large = false; V.chase(dt, { ...v, x, z: 0, a: 0, c: { ...v.c, w: 0, vf: Math.max(a.vf, b.vf), boosting: a.boosting || b.boosting, el: 0, pit: null } }); return true; }
    if (T.arena) { V.ensemble(dt, v, G); return true; } return false;
  }
  // le cadre des manches : il ne tourne jamais, et ce qu'il montre est exactement ce qui compte
  commune(dt, G) {
    const V = this.v, cam = V.cam, H = innerHeight, M = this.marges(), a = cam.aspect, h = clamp(H < 520 && a > 1 ? 40 : 46, 42 / a, 96), utile = 1 - (M.t + M.b) / H; if (V.mode3) { V.mode3 = false; cam.fov = 34; cam.updateProjectionMatrix(); V.hh = undefined; } V.large = false; G.cadre.w = (h * a) / 2 - 1.2; G.cadre.h = (h * utile) / 2 - 1.2; if (V.intro > 0) V.intro = Math.max(0, V.intro - dt / 2.6);
    const e = V.intro ** 2 * (3 - 2 * V.intro), tilt = this.plat ? 0.001 : 0.2, hh = (h / (2 * Math.tan((cam.fov * Math.PI) / 360))) * (1 + e * 0.8), s = V.shake ** 2 * 1.1, t = V.time, sx = Math.sin(t * 61) * s, sz = Math.sin(t * 53 + 2) * s, z = G.y - ((M.t - M.b) / 2 / H) * h; V.hh = hh; this.px = H / h; V.zf = h / V.V; V.yaw = 0; V.cx = G.x; V.cz = z; cam.up.set(0, 0, -1); cam.position.set(G.x + sx, Math.cos(tilt) * hh, z + Math.sin(tilt) * hh + sz); cam.lookAt(G.x + sx, 0, z + sz); const f = V.world.scene.fog; f.near = hh * 1.3 + 10; f.far = hh * 2.5 + 60;
  }
  // la voiture qui sert de repère à la caméra commune
  repere() { const V = this.v, G = V.race.rules?.game, c = G?.multi ? (G.tete || G.dernier)?.c : null, w = V.cars[(c || V.race.humains.find((q) => !q.dead) || V.race.player).id]; return G?.multi ? { ...w, c: w.c, x: G.x, z: G.y, y: w.y } : w; }
  // le contour du cadre rougit quand il se resserre, ou quand on est sur le point d'en sortir
  bords() { const G = this.v.race.rules?.game; if (!G?.multi || G.st !== 'course') return null; return { k: G.k, L: G.dedans.map((e) => { const c = e.c, dx = (c.x - G.x) / (G.cadre.w * G.k), dy = (c.y - G.y) / (G.cadre.h * G.k), m = Math.max(Math.abs(dx), Math.abs(dy)); return m > 0.8 ? { c, dx, dy, m } : null; }).filter(Boolean) }; }
}
