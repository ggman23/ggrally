// Un circuit dans les rues d'une vraie ville : la ville de cite.js, et au milieu la piste, ses barrières et ses tribunes.
// `this.T` est le circuit, comme partout ailleurs ; ce qui dessine la ville voit `this.ville` à la place.
import * as THREE from '../../vendor/three.module.js';
import { Cite } from './cite.js';
import { World2 } from './world2.js';
import { buildVille } from '../ville.js';
import { ouvrir, creuser, degage } from '../cloisons.js';

const SOL_PISTE = 2.5; // après les rues, avant les lignes peintes et les ombres
export class CiteCourse extends Cite {
  constructor(r, T, q, nuit = false, vif = null) { super(r, T, q, nuit, vif); this.ville = ouvrir(buildVille(T.def.cite), T); this.creux = creuser(this.ville, T); }
  // les rubans de la ville passent sous la piste
  carreau(g, m, x, y, r, o = 0, ombre = false) { return super.carreau(g, m, x, y, r, o * 0.5, ombre); }
  petits() { this.chez('petits'); this.ribbon(); this.bords(); this.buildStart(); this.spots(); }
  // ce qui dessine la ville ne voit qu'elle
  chez(k, ...a) { const t = this.T; this.T = this.ville; try { return this.creuse(() => Cite.prototype[k].apply(this, a)); } finally { this.T = t; } }
  // la ville sert aussi aux balades : son sol n'est mis au niveau de la piste que le temps de la dessiner
  creuse(fn) { const G = this.ville.grille, z = G?.z; if (!this.creux || z === this.creux) return fn(); G.z = this.creux; try { return fn(); } finally { G.z = z; } }
  heights() { this.chez('heights'); const H = this.H, T = this.T; this.H = (x, y) => { const i = this.creux ? T.close(x, y, 1) : -1; return i >= 0 && T.wallAt(x, y) < 3.5 ? T.el[i] : this.creuse(() => H(x, y)); }; }
  sol(x, y) { return this.creux ? this.H(x, y) : 0; }
  // ligne, cases et portique : à la hauteur de la piste, et dans sa pente
  buildStart() { const avant = new Set(this.scene.children); super.buildStart(); const { T } = this; if (!this.creux) return; const up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), q = new THREE.Quaternion(); for (const o of this.scene.children) { if (avant.has(o)) continue; const i = T.nearestIdx(o.position.x, o.position.z); o.position.y += T.elAt(i, o.position.x, o.position.z); if (o.isMesh) o.quaternion.premultiply(q.setFromUnitVectors(up, v.set(-T.pente[i] * T.tx[i], 1, -T.pente[i] * T.ty[i]).normalize())); } }
  ribbon() {
    const avant = new Set(this.scene.children); World2.prototype.ribbon.call(this); const m = this.M.road; m.transparent = true; m.depthWrite = false; m.blending = THREE.NoBlending; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -700;
    for (const q of this.scene.children) if (!avant.has(q) && q.material === m) { q.renderOrder = SOL_PISTE; q.position.y = 0.03; }
  }
  // tribunes, panneaux et public : seulement là où la ville laisse la place
  place(type, i, s, recul, l, p, o = {}) { const n = this.T.n; i = ((Math.round(i) % n) + n) % n; if (!degage(this.ville, this.T, i, s, recul, l, p)) return false; const [x, y, a] = this.side(i, s, recul + (o.centre ? p / 2 : 0)); if (this.occ.some((q) => (q[0] - x) ** 2 + (q[1] - y) ** 2 < (q[2] + l) ** 2)) return false; this.fix(type, x, y, a - Math.PI / 2, o.s || 1, { ...o, r: l }); return true; }
  bords() {
    const { T, R, th } = this, D = T.ds, nuit = th.night > 0.5;
    for (const c of T.notes) {
      const dehors = c.d > 0 ? 0 : 1, m = (c.s + c.e) / 2 / D; if (c.sev <= 3) for (const q of [m, c.e / D + 10, c.s / D - 14]) if (this.place('gstand', q, dehors, 2.4, 10, 7)) break; else if (this.place('bleach', q, dehors, 2, 6.6, 5)) break;
      for (let q = 0; q < 3; q++) this.place('fans', c.s / D + q * 6, R.int(0, 1), 1.9, 4, 1, { ao: 0 });
      for (let q = 1, br = c.sev <= 2 ? 3 : c.sev === 3 ? 2 : 0; q <= br; q++) { const [x, y, a] = this.side((((Math.round(c.s / D) - 4 - q * 11) % T.n) + T.n) % T.n, dehors, 0.3); this.fix('dist', x, y, a - Math.PI / 2 + (dehors ? 1 : -1) * 1.1, 0.9, { v: q - 1, h: 1 }); }
      this.place('marshal', c.s / D - 3, 1 - dehors, 1.7, 1, 1.6, { centre: true });
    }
    for (let q = -70; q < 40; q += 23) for (const s of [0, 1]) this.place('gstand', q / D, s, 2.4, 10, 7) || this.place('bleach', q / D, s, 2, 6.6, 5);
    for (let i = 12; i < T.n; i += R.int(8, 16)) { const s = R.int(0, 1); if (T.cn[s][i] > 0.35 || R.chance(0.6)) { const [x, y, a] = this.side(i, s, 0.95); this.fix('board', x, y, a - Math.PI / 2, 1, { v: R.int(0, 7), ao: 0 }); } }
    if (nuit || th.lamps > 0.3) for (let i = 6; i < T.n; i += 13) { const o = T.line[i] * 0.3; this.glow(T.px[i] - T.ty[i] * o, T.py[i] + T.tx[i] * o, 22, th.lampCol || '#ffe2b0', nuit ? 0.55 : 0.35); }
  }
}
// ce qui appartient à la ville : la piste n'y a pas son mot à dire
for (const k of ['lightCanvas', 'sols', 'solsVille', 'nommer', 'chaussees', 'aplats', 'voies', 'maisons', 'plaques', 'tile', 'cell', 'makePools', 'fermer']) CiteCourse.prototype[k] = function (...a) { return this.chez(k, ...a); };
