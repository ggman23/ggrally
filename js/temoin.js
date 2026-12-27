// Le témoin : il regarde toute la course par-dessus l'épaule du joueur et note ce qui servira au bilan. Aucun rendu ici.
export class Temoin {
  constructor(r, p = r.player) { this.r = r; this.p = p; this.chocs = 0; this.touches = 0; this.sorties = 0; this.boost = 0; this.air = 0; this.sauts = 0; this.glisse = 0; this.vmax = 0; this.km = 0; this.nuit = 0; this.pos0 = p?.pos || 0; this.pire = 0; this.tete = 0; this.t = 0; this.propres = 0; this.deh = false; this.tour = { ch: 0, so: 0, bo: 0 }; this.marche = 0; this.tP = 0; }
  lire(ev) {
    const p = this.p; for (const e of ev) switch (e.type) {
      case 'crash': if (e.car === p) { this.chocs++; this.tour.ch++; } break; case 'bump': if ((e.a === p || e.b === p) && e.v > 7) { this.touches++; this.tour.ch++; } break;
      case 'land': if (e.car === p) this.sauts++; break; case 'lap': if (e.car === p) { if (!this.tour.ch && !this.tour.so) { this.propres++; this.tP = this.tP ? Math.min(this.tP, e.time) : e.time; } this.tour = { ch: 0, so: 0, bo: 0 }; } break;
    }
  }
  step(dt) {
    const p = this.p, r = this.r; if (!p || p.dead || p.finished || r.countdown > 0) return; this.t += dt; const v = Math.abs(p.vf); this.km += v * dt; if (v > this.vmax) this.vmax = v; if (p.boosting) { this.boost += dt; this.tour.bo += dt; } if (p.air) this.air += dt; if (Math.abs(p.vl) > 5 && v > 9) this.glisse += dt; if (p.vf < -2) this.marche += dt;
    const h = p.surf === 1 || p.surf === 4 || p.surf === 5 || p.surf > 12; if (h && !this.deh && v > 5) { this.sorties++; this.tour.so++; } this.deh = h; if (p.pos === 1) this.tete += dt; if (this.t > 8 && p.pos > this.pire) this.pire = p.pos;
  }
  get propre() { return !this.chocs && !this.touches; }
}
