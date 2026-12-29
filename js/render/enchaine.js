// Cumul : tous les décors sont bâtis avant le départ, un seul est montré. Quand on passe d'un circuit au suivant,
// la voiture, les fantômes et la caméra changent de décor ; l'ancienne image s'ouvre en rond autour de la voiture.
import * as THREE from '../../vendor/three.module.js';
import { setWorldLight } from './lit.js';

// ce qui appartient à un décor, et non à la vue
const PAR = ['T', 'world', 'fx', 'ex', 'vi', 'fete', 'night', 'nk', 'dust', 'oc', 'wetLoaded', 'ciel', 'cielS'], P = new THREE.Vector3(), DUREE = 0.38;

export const Enchaine = {
  // bâtit tous les décors l'un après l'autre
  async batirTous(race, progress = () => {}, nuit, vif) {
    const C = (this.C = race.track.cumul), q = this.q; this.D = []; this.dk = 0; if (C.N > 4) this.q = { ...q, bake: Math.min(q.bake, 1280) }; // beaucoup de décors : des sols un peu moins fins, pour la mémoire
    try { for (let k = 0; k < C.N; k++) { this.ciel = this.cielS = undefined; await this.batir(C.subs[k], race, (p, t) => progress(((k + p) / C.N) * 0.94, `${C.subs[k].def.name}, ${k + 1} sur ${C.N}. ${t}`), nuit, vif); if (k) this.world.setStart(0); this.dk = k; this.D[k] = {}; this.ranger(); } } finally { this.q = q; }
  },
  ranger() { const d = this.D[this.dk]; for (const k of PAR) d[k] = this[k]; },
  // chaque décor est affiché une fois avant le départ : rien à préparer quand on y arrive
  async chauffer(progress = () => {}) { for (let k = this.C.N - 1; k >= 0; k--) { this.montrer(k); progress(0.94 + 0.05 * (1 - k / this.C.N), 'Chauffe des moteurs'); this.update(1 / 60, 1, true); if (this.r.compileAsync) await this.r.compileAsync(this.world.scene, this.cam); this.image({}); await new Promise((r) => setTimeout(r, 0)); } },
  montrer(k) {
    const av = this.world; if (this.D[this.dk]) this.ranger(); for (const c of PAR) this[c] = this.D[k][c]; this.dk = k; const w = this.world, S = w.scene; if (av && av !== w && av.sun.shadow.map) { w.sun.shadow.map?.dispose(); w.sun.shadow.map = av.sun.shadow.map; av.sun.shadow.map = null; } // une seule carte d'ombres pour tous
    for (const v of this.cars) { S.add(v.g); if (v.tag) S.add(v.tag.s); if (v.arrow) S.add(v.arrow); v.last = null; v.ls = 0; if (v.beam) { v.beam.visible = this.night; if (v.plie) { const y = v.beam.geometry.attributes.position; for (let i = 0; i < y.count; i++) y.setY(i, 0); y.needsUpdate = true; v.plie = 0; } } } for (const g of this.ghosts || []) S.add(g.g, g.s); w.worldLight?.(); if (this.ciel) this.ciel.visible = !!this.capot;
  },
  // le circuit où se trouve une voiture ; tant qu'elle n'a pas franchi la ligne au départ, c'est toujours le premier
  circuitDe(i, avant) { const C = this.C; return avant ? 0 : C.segs[C.segOf[i]].s; },
  suivreDecor() { const c = this.race.player || this.race.cars[0], k = this.circuitDe(c.i, c.prog < 3); if (k === this.dk) return; this.capturer(); this.montrer(k); this.surDecor?.(k); },
  relancer(race) { this.montrer(0); for (const d of this.D) { d.ex.reset(race); d.vi.reset(race); d.oc = undefined; } this.oc = undefined; if (this.voile) this.voile.hidden = true; this.iris = 0; },
  // les décors attendent le prochain joueur : le garage reprend sa propre lumière
  dormir() { setWorldLight(null, 0, 0, 1, 1, 0); if (this.voile) this.voile.hidden = true; this.iris = 0; },
  jeter() { for (const d of this.D) { d.ex.dispose(); d.vi.dispose(); d.fx.dispose(); d.ciel?.geometry.dispose(); d.ciel?.material.dispose(); d.world.dispose(); } this.ex = this.vi = this.world = this.ciel = null; this.D = null; this.C = null; if (this.voile) this.voile.hidden = true; this.iris = 0; },

  // --- l'ouverture en rond
  capturer() {
    const c = (this.voile ||= document.querySelector('#voile')); if (!c || !this.cars.length) return; this.image({}); const g = this.r.domElement; c.width = Math.max(2, g.width >> 1); c.height = Math.max(2, g.height >> 1); const x = (this.vx = c.getContext('2d')); x.globalCompositeOperation = 'copy'; x.drawImage(g, 0, 0, c.width, c.height); x.globalCompositeOperation = 'destination-out'; c.hidden = false; this.iris = 1e-4;
  },
  ouvrirIris(dt) {
    if (!this.iris) return; const c = this.voile, v = this.cars[(this.race.player || this.race.cars[0]).id]; this.iris += dt / DUREE; if (this.iris >= 1) { this.iris = 0; c.hidden = true; return; }
    P.set(v.x, (v.y || 0) + 0.5, v.z).project(this.cam); const W = c.width, H = c.height, x = ((P.x + 1) / 2) * W, y = ((1 - P.y) / 2) * H, k = this.iris ** 1.7, r = Math.hypot(Math.max(x, W - x), Math.max(y, H - y)) * 1.05 * k + 2, g = this.vx.createRadialGradient(x, y, r * 0.86, x, y, r); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); this.vx.fillStyle = g; this.vx.beginPath(); this.vx.arc(x, y, r, 0, 7); this.vx.fill();
  },
};
