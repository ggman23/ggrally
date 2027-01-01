// La simulation avec dégâts : la même conduite que la simulation, mais la voiture garde la trace des fautes.
// Un choc touche le moteur, une sortie de piste use les pneus : elle va de moins en moins vite, jusqu'à l'arrivée. Sans DOM.
import { clamp, clamp01 } from './util.js';

// ce que perd une voiture dont le moteur, ou les pneus, sont au plus bas : [vitesse, reprises, tenue, freins]
export const US = { mo: [0.2, 0.36, 0.03, 0], pn: [0.07, 0.08, 0.21, 0.18] };
const SEUIL = 2.5, FORCE = 42, HORS = [0.025, 0.06]; // choc : vitesse contre le mur ; sortie : par seconde, à l'arrêt puis à pleine vitesse
export const effets = (mo, pn) => [0, 1, 2, 3].map((k) => 1 - US.mo[k] * mo - US.pn[k] * pn);

export class Usure {
  constructor(r) { this.r = r; for (const c of r.racers) { c.us = { mo: 0, pn: 0, chocs: 0, sorties: 0, hors: 0, a: 0, cd: 0, tr: false }; c.fk = [1, 1, 1, 1]; } }
  // chaque nouvelle faute compte un peu moins que la précédente : la voiture finit toujours sa course
  user(c, k, v) { const U = c.us, a = U[k]; U[k] = a + (1 - a) * clamp01(v); const e = effets(U.mo, U.pn); for (let i = 0; i < 4; i++) c.fk[i] = e[i]; c.hp = c.hpMax * (1 - 0.72 * U.mo); return U[k] - a; }
  // hors de la route : l'herbe, les graviers, le bas-côté. Un raccourci ou la terre d'une spéciale, c'est encore la route
  dehors(c) { const T = this.r.track, s = c.surf; return !c.air && Math.abs(T.offsetAt(c.i, c.x, c.y)) > T.hw[c.i] + 0.25 && s !== 0 && s !== 2 && s !== 6 && s !== 7; }
  step(dt) {
    for (const c of this.r.racers) {
      if (c.finished || c.dead || !c.us) continue; const U = c.us; U.cd -= dt; if (c.trou > 0 !== U.tr) { U.tr = c.trou > 0; if (U.tr) this.noter(c, 'mo', 0.16, 'chute'); } const v = Math.hypot(c.vx, c.vy);
      if (v > 1.5 && !(c.trou > 0) && this.dehors(c)) { if (!U.hors) { U.a = U.pn; } U.hors += dt; this.user(c, 'pn', (HORS[0] + HORS[1] * clamp01(v / (this.r.track.big ? 52 : 32))) * dt); }
      else if (U.hors) { if (U.hors > 0.25) { U.sorties++; this.r.emit('usure', { car: c, k: 'pn', d: U.pn - U.a }); } U.hors = 0; }
    }
  }
  noter(c, k, v, why) { const d = this.user(c, k, v); c.us.chocs++; this.r.emit('usure', { car: c, k, d, why }); }
  // un même choc touche plusieurs fois en quelques centièmes : il ne compte qu'une fois
  choc(type, o) { const c = o.car; if (type !== 'scrape' || !c?.us || c.finished || c.dead) return; if (o.v < SEUIL || c.us.cd > 0) return; c.us.cd = 0.35; this.noter(c, 'mo', clamp((o.v - SEUIL) / FORCE, 0.01, 0.5), 'choc'); }
}
// l'état de la voiture, en parts : 1 comme neuve
export const etatU = (c) => (c?.us ? { mo: 1 - c.us.mo, pn: 1 - c.us.pn } : null);
