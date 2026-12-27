// Ce qui se garde d'une partie à l'autre, côté jeu : contrats, carnet de la voiture, défis du circuit et succès.
import * as S from './missions.js';
import { gagner } from './carnet.js';
import { completer, compter, noterDefis, verifierT, vitesse } from './trophees.js';
import { Temoin } from './temoin.js';

export const Progres = {
  suivre(x) {
    const r = this.race, w = this.temoin, p = this.pro, o = this.offer || {}, L = S.avancer(p, S.fait(x), this.look()), vm = vitesse(x.car, w), f = completer(x, r); f.inv = !!(o.reverse ?? o.mix?.reverse ?? o.jeu?.reverse);
    const auto = /^g-/.test(String(x.car)) && p.cars.find((c) => c.id === x.car), xp = auto ? gagner(auto, f, w, vm) : null, triche = r?.triche && Object.entries(r.triche).some(([k, v]) => k !== 'm0' && v === true); let d = null, T = [];
    if (!triche) { compter(p, f, w, vm); d = noterDefis(p, f, w); T = verifierT(p, this.career); } this.temoin = this.enMonde && r?.player ? new Temoin(r) : null;
    if (L.length) this.ui.annoncer(L); this.savePro(); if (xp || d || T.length) { this.ui.progres({ auto, xp, d, T }); if (d || T.length || xp?.n1 > xp?.n0) this.sound.ui('buy'); }
  },
  // la carte libre n'a pas d'arrivée : on relève le compteur en partant
  releverMonde() { const w = this.temoin, r = this.race, car = this.offer?.car; if (!w || !r || w.km < 100) return; const f = { mode: 'monde', lieu: 'monde', car, fini: false, pos: 0 }, auto = p0(this.pro, car); compter(this.pro, completer(f, r), w, vitesse(car, w)); if (auto) gagner(auto, f, w, vitesse(car, w)); this.temoin = null; this.savePro(); },
};
const p0 = (p, id) => (/^g-/.test(String(id)) ? p.cars.find((c) => c.id === id) : null);
