// Les parties où l'on se passe le téléphone, côté jeu : lancer le passage de quelqu'un, relever sa mesure, tenir la ligue à jour.
// S'ajoute à l'application (voir main.js) ; les règles vivent dans amis.js et epreuves.js.
import * as A from './amis.js';
import { monter, mesurer, engin } from './epreuves.js';
import { buildMix, cleanMix } from './mix.js';
import { placeById } from './data/places.js';

const hasard = () => ((Math.random() * 1e9) | 0) || 1;
export const Tablee = {
  // pilote du moment : son nom et sa couleur, sur la voiture de l'épreuve
  piloteDe(j, i, n) { const m = this.me(); return n === 1 ? { ...m, look: undefined } : { ...m, look: undefined, name: j.nom, color: j.col, color2: '#17181a', num: i + 1 }; },
  startPasse(m) {
    const p = this.pro, seed = hasard(); if (m === 'deca') { const d = p.deca, q = A.quiD(d), id = d.L[d.k], X = monter(id, this.piloteDe(d.J[q], q, d.J.length), { seed, auto: d.auto }); this.busy = true; return this.launch({ ...X.offre, passe: { m, id, q }, engin: engin(id) }, X.E, X.opts); }
    if (m === 'cap') { const c = p.cap, q = A.quiC(c), { id, corse } = c.defi, X = monter(id, this.piloteDe(c.J[q], q, 2), { seed, corse, auto: c.auto }); this.busy = true; return this.launch({ ...X.offre, passe: { m, id, q, corse }, engin: engin(id, corse) }, X.E, X.opts); }
    const n = p.nous, q = A.quiN(n), x = cleanMix({ goal: 'soi', place: n.place, car: n.car, laps: 1, sens: n.sens, boost: n.boost, bonus: false, lvl: 1 }), B = buildMix(x, !!placeById(n.place).big, this.piloteDe(n.J[q], q, 2), seed); B.opts.rules.nous = { T: n.T, J: n.J, q }; this.busy = true;
    return this.launch({ kind: 'mix', track: x.place, reverse: false, laps: B.opts.laps, mix: x, x: {}, nuit: B.nuit, inverse: B.inverse, passe: { m, q }, engin: n.car }, B.E, B.opts);
  },
  // la course est finie, ou abandonnée : on note, on range, on montre
  finPasse(o) {
    const r = this.race, x = o.passe, p = this.pro; let out, v = null;
    if (x.m === 'nous') { const D = r.rules.soi, n = p.nous, t = r.rules.done?.win ? D.J[0]?.t ?? null : null; v = t; out = A.passerN(n, { t, S: D.S, contacts: D.C2.map((c) => ({ ...c })) }); if (out.fin) { const T = A.tableN(n); this.liguer('nous', T); } }
    else if (x.m === 'coupe') { out = this.noterCoupe(); v = out.v; }
    else { v = mesurer(x.id, r); if (x.m === 'deca') { const d = p.deca; out = A.passerD(d, v); out.rec = A.noterRecordsD(p.decas, d, out); if (out.fin) this.liguer('deca', A.general(d).filter((e) => !e.bot)); } else { const c = p.cap; out = A.jouerC(c, v); if (c.fini) this.liguer('cap', A.podiumC(c)); } }
    p.stats.races++; this.savePro(); this.ui.finPasse(o, out); if (o.engin) this.suivre({ mode: x.m, lieu: o.track, car: o.engin, pos: 0, gagne: false, fini: v !== null });
  },
  // vers l'écran suivant d'une partie en cours, dans le garage
  versPasse(m) { this.swap(() => { this.ensureGarage(); this.ui.m = m; this.ui.passe(m); }); },
  // une partie entre gens qui ont un nom compte pour la ligue. L : [{ nom, pos, col }]
  liguer(jeu, L) { const p = this.pro, H = L.filter((e) => e.nom), G = H.length > 1 ? A.enregistrer(p.ligue, jeu, H) : null; this.derLigue = G; if (G) this.savePro(); return G; },
};
