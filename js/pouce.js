// Conduite à un pouce : les gaz sont automatiques, un seul doigt fait le reste.
// Sur un circuit il choisit la file ; ailleurs (arènes, rues, pays) il tient le volant.
import { clamp, wrapAngle } from './util.js';

export const POUCE = [['non', 'Non'], ['couche', 'Téléphone couché'], ['debout', 'Téléphone debout']];
const CRAN = 44, TAPE = 0.24;
// épreuves qui gardent leurs boutons : levier à la main, rail, boules et queues de billard, et la conduite simulation, où l'on dose les gaz
export const pouceOk = (r) => !!r && !r.manuel && !r.sel && !r.elec && !r.simu && r.rules?.goal !== 'sport';
// une piste à suivre dans un sens : on choisit sa file. Sinon le pouce braque.
export function enFile(r) { const T = r.track, G = r.rules?.game; return !T.arena && !T.libre && !r.derby && !r.derive && (!G || ['course', 'cote', 'col'].includes(r.rules.goal)) && !!r.player?.ai?.prof; }

export class Pouce {
  constructor() { this.inv = false; this.raz(); }
  raz() { this.d = null; this.o = null; this.tape = 0; this.bloc = 0; this.rec = 0; this.r = null; }
  // un seul doigt compte : le premier posé. `now` en secondes
  toucher(L, now) {
    const d = this.d; if (!d) { const t = L[0]; if (t) this.d = { id: t.id, x0: t.x, y0: t.y, x: t.x, y: t.y, t: now, o0: this.o ?? 0, loin: 0 }; return; }
    const t = L.find((q) => q.id === d.id); if (!t) { if (now - d.t < TAPE && d.loin < 14) this.tape = 0.16; this.d = null; if (L.length) this.toucher(L, now); return; }
    d.x = t.x; d.y = t.y; d.loin = Math.max(d.loin, Math.hypot(d.x - d.x0, d.y - d.y0));
  }
  get dy() { return this.d ? this.d.y - this.d.y0 : 0; }
  get haut() { return this.dy < -CRAN; }
  get bas() { return this.dy > CRAN; }
  // remplit les commandes ; `large` : combien de pixels de glisse pour traverser la piste
  lire(ctl, r, c, dt, large = 190) {
    if (this.r !== r) { const d = this.d; this.raz(); this.r = r; this.d = d; if (d) d.o0 = 0; } const d = this.d, vf = c.vf || 0; ctl.turbo = this.haut; ctl.mine = this.tape > 0; if (this.tape > 0) this.tape -= dt; ctl.fire = false;
    if (!enFile(r)) { if (d) { const x = d.x - d.x0; if (Math.abs(x) > 78) d.x0 = d.x - Math.sign(x) * 78; } const s = d ? clamp((d.x - d.x0) / 60, -1, 1) : 0; ctl.steer = Math.sign(s) * Math.abs(s) ** 1.25 * (this.inv ? -1 : 1); ctl.brake = this.bas ? 1 : 0; ctl.gas = this.bas ? 0 : 1; r.pouce = null; return; }
    const T = r.track, i = c.i, n = T.n, P = c.ai.prof, m = Math.max(0.6, T.hw[i] - 1.5); this.o ??= clamp(T.offsetAt(i, c.x, c.y), -m, m); if (d) { if (d.o0 === 0 && d.pose === undefined) { d.pose = 1; d.o0 = this.o; } const v = d.o0 + ((d.x - d.x0) / large) * 2 * m * (this.inv ? -1 : 1); this.o = clamp(v, -m, m); if (v !== this.o) d.x0 += ((v - this.o) / (2 * m)) * large * (this.inv ? -1 : 1); }
    const j = (i + Math.floor((5.5 + Math.max(0, vf) * 0.36) / T.ds)) % n, l = Math.max(0.6, T.hw[j] - 1.5), o = clamp((this.o / m) * l, -l, l), gx = T.px[j] - T.ty[j] * o, gy = T.py[j] + T.tx[j] * o, err = wrapAngle(Math.atan2(gy - c.y, gx - c.x) - c.a); r.pouce = { x: gx, y: gy, i: j, a: Math.atan2(T.ty[j], T.tx[j]) };
    // la voiture lève le pied d'elle-même avant les virages, un peu tôt : couper par la bonne file fait gagner le reste
    let vt = 1e9; for (let q = 0, h = Math.max(1, Math.round((vf * 0.12) / T.ds)); q <= h + 1; q++) vt = Math.min(vt, P[(i + q) % n]); const gm = (c.gm || 1) * (1 - 0.16 * (c.eau ?? r.wet)) * (c.adh ?? 1); vt *= 0.97 * Math.min(1.02, Math.sqrt(gm)); if (r.frein) vt *= r.frein[(i + 3) % n]; if (c.kx) vt *= c.kx[4] ?? Math.sqrt(c.kx[2] * Math.min(1, c.kx[3])); if (Math.abs(err) > 0.5) vt = Math.min(vt, 13); if (this.bas) vt = Math.min(vt, 0);
    // contre un mur : un peu de marche arrière, sans rien demander
    if (r.countdown > 0 || c.finished || c.dead) this.bloc = 0; else if (Math.abs(vf) < 1.6 && !this.bas) this.bloc += dt; else this.bloc = Math.max(0, this.bloc - dt); if (this.bloc > 1) { this.rec = 0.9; this.bloc = 0; }
    if (this.rec > 0) { this.rec -= dt; Object.assign(ctl, { steer: clamp(-err * 2, -1, 1), gas: 0, brake: 1, turbo: false }); return; }
    ctl.steer = clamp(err * 3.4, -1, 1); ctl.brake = this.bas ? 1 : vf > vt + 1.5 ? clamp((vf - vt) / 5, 0.25, 1) : 0; ctl.gas = !this.bas && vf < vt ? 1 : 0;
  }
}
