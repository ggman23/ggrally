// Une course de A à B : un grand col ou une course de côte, en montant ou en descendant. Ni tours ni boucle, une seule ligne d'arrivée.
// Sert au contre la montre et aux courses entre pilotes ; la pente, l'altitude et le vide sont ceux de grimpe.js.
import { Grimpe, COL_CALE } from './grimpe.js';
import { tempsCol, ARRET } from './col.js';
import { tempsCote, COTE_CALE } from './cote.js';
import { makeProfile, drive } from './ai.js';
import { allure } from './descente.js';

export const arriveeDe = (T) => (T.col || !T.mont.rev ? T.butS : T.len); // une côte à l'envers finit en bas, là où la boucle commence
export const departDe = (T) => T.mont.dep * T.ds;
// ce que met un bon pilote, du départ arrêté à l'arrivée
export function tempsLigne(T, st, skill = 0.95) { const k = 1 - 0.2 * (0.95 - skill); return T.col ? tempsCol(T, st, makeProfile(T, st, skill))[0] * COL_CALE[T.reverse ? 'descend' : 'monte'] * k : T.mont.rev ? allure(T, st, skill).T + 0.5 : tempsCote(T, st, skill)[0] * COTE_CALE; }

export class Ligne extends Grimpe {
  constructor(r) {
    const blanc = !!r.track.def.blanc, eau = r.wet > 0.3; super({ r, done: false, end() {} }, { meteo: blanc ? 'neige' : eau ? 'pluie' : 'beau', pneus: blanc ? 'clous' : eau ? 'pluie' : 'route', doux: true });
    this.but = arriveeDe(r.track); this.dep = departDe(r.track); this.long = this.but - this.dep;
    const T = r.track; if (!T.col && !T.mont.rev) { for (const c of r.racers) if (c.i > T.n / 2) { c.base = c.prog = (c.i - T.n) * T.ds; c.hk = 0; } r.rank(); } // au pied d'une côte, la grille est juste avant la ligne
  }
  // passé la ligne, on va se garer au bout de la route, les uns derrière les autres
  arret(r, c, dt) { drive(r, c, dt); c.ai.stuck = c.ai.wt = c.ai.rev = 0; const L = r.ligne, x = L.but + (r.track.col ? ARRET - 9 : 58) - (c.rang - 1) * 5.4 - c.prog, v = Math.max(0, c.vf); c.ctl.turbo = false; c.ctl.gas = v < 7 && x > 3 ? 0.5 : 0; c.ctl.brake = v > 0.6 && (x < 1 || x < (v * v) / 44 + 3) ? 0.9 : 0; }
  step(dt) { for (const c of this.r.racers) if (!c.dead && !c.out && !(c.trou > 0)) this.etat(c, dt); const P = this.P; if (P && !P.finished && !P.dead && !(P.trou > 0)) this.dit(P); }
  // ce qui reste, en vrais kilomètres
  // un robot coincé deux fois dans la même épingle repart à la sortie du virage
  degager(c) {
    const T = this.r.track; c.nCoin = Math.abs(c.prog - (c.pCoin ?? -1e9)) < 40 ? c.nCoin + 1 : 1; c.pCoin = c.prog; if (c.nCoin < 2) return; const m = Math.ceil(60 / T.ds); let d = 0; while (d < m && (d * T.ds < 8 || Math.abs(T.k[(c.i + d) % T.n]) > 0.035)) d++; if (c.prog + d * T.ds > this.but - 4) return; c.i = (c.i + d) % T.n; this.r.advance(c, d, 1 / 120);
  }
  reste(c) { return Math.max(0, (this.but - c.prog) / (this.r.track.col ? 0.62 : 1)); }
  avancee(c) { return Math.max(0, Math.min(1, (c.prog - this.dep) / this.long)); }
  texte(c) { const m = this.reste(c), a = this.r.track.mont.metres(c.el || 0); return { d: m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`, a: `${(Math.round(a / 5) * 5).toLocaleString('fr-FR')} m` }; }
}
