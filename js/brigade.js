// La gendarmerie côté jeu : lancer un service, le finir, ranger ce qu'on a appris. S'ajoute à l'application (voir main.js).
import * as G from './gendarme.js';

const hasard = () => ((Math.random() * 1e9) | 0) || 1;
export const Brigade = {
  nouvelleBrigade() { this.pro.gend = G.nouvelle(hasard()); this.savePro(); },
  // i : le numéro du service au tableau, ou 'arret' quand un suspect est désigné
  servir(i) {
    const S = this.pro.gend, j = S && G.job(S, i); if (!j) return; const B = G.monter(S, j, { ...this.me(), did: 'me' });
    return this.launch({ kind: 'gendarme', gd: { i, type: j.type, k: j.k }, track: B.track, reverse: false, laps: 1, car: S.car, nuit: B.nuit }, B.E, B.opts);
  },
  finGendarme(o) {
    const S = this.pro.gend, r = this.race, p = r.player, d = r.rules?.done, ok = !!d?.win && !p.gone, st = this.pro.stats, g = r.rules?.game, det = { titre: p.gone ? 'Service abandonné' : d?.title || 'Fin du service', sub: p.gone ? '' : d?.sub || '', t: r.time, k: g?.k, faux: g?.faux, vie: g?.vie, sortis: g?.sortis, pris: r.rules?.runner?.k, etat: r.rules?.etat };
    const out = o.gd.type === 'arret' ? G.finArret(S, ok) : G.finService(S, o.gd.i, ok); st.pris += det.pris || 0; this.savePro(); this.ui.finGendarme(o, ok, det, out);
    this.suivre({ mode: 'gendarme', lieu: o.track, car: o.car, pos: ok ? 1 : 0, gagne: ok, fini: !p.gone, ...(out?.cas === 'resolue' ? { affaire: 1 } : {}) });
  },
};
