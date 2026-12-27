// La filière côté jeu : monter la manche du jour, ses qualifications ou sa spéciale, puis rendre le résultat à la saison.
// S'ajoute à l'application (voir main.js) ; les règles vivent dans filiere.js.
import * as F from './filiere.js';
import * as M from './modes.js';
import { placeById } from './data/places.js';
import { vivant } from './vie.js';

const H = 1 / 120, hasard = () => ((Math.random() * 1e9) | 0) || 1, CIEL = { brume: 'brume', averses: 'averses' };
export const Parcours = {
  nouvelleFiliere() { this.pro.filiere = F.nouvelle(hasard()); this.savePro(); },
  // le joueur, aux couleurs de son écurie
  pilotF(S, big, x = {}) { const N = F.nivS(S), e = F.ecurieDe(S.voie, S.ec); return { ...this.mine(N.car, {}, big), color: e.col, color2: '#f3efe6', stats: F.statsMoi(S, big), ...x }; },
  // o : l'offre déjà montée, quand on revient des qualifications avec une grille
  courirFiliere(o = null) {
    const S = this.pro.filiere, N = F.nivS(S), m = F.manche(S), big = !!placeById(m.track).big; if (N.spe) return this.speFiliere(S, N, m); o ||= { kind: 'filiere', track: m.track, reverse: false, laps: m.laps, car: m.car, weather: m.ciel, heure: m.heure, seed: m.seed, qualif: this.ui.x.filiere.qualif };
    if (o.qualif && !o.grille) return this.qualifFiliere(o); const G = o.grille || F.grille(S), E = [...F.engages(S, big), this.pilotF(S, big)].sort((a, b) => G.indexOf(a.did) - G.indexOf(b.did)).map((e, i) => ({ ...e, slot: i }));
    return this.launch({ ...o, grille: undefined, seed: undefined }, E, { mode: 'course', seed: m.seed, wet: !N.stands && m.ciel === 'pluie' ? 0.75 : 0, endurance: N.stands ? { weather: m.ciel, seed: m.seed, tyre: 'medium', fuel: 1 } : null, vie: vivant({ heure: null, ciel: N.stands ? null : CIEL[m.ciel], piste: 0 }, m.seed) });
  },
  async qualifFiliere(o) {
    const S = this.pro.filiere, big = !!placeById(o.track).big, wet = o.weather === 'pluie' ? 0.75 : 0; await this.launch({ ...o, kind: 'qualif', of: 'filiere', laps: 2, but: o.laps }, [this.pilotF(S, big, { slot: 0 })], { mode: 'chrono', seed: o.seed, wet, rubber: 0, countdown: 3 }); this.tt = { quali: M.qualiTimes(this.race.track, F.engages(S, big), o.seed, wet), lines: [], lap: {}, par: 0 };
  },
  // une spéciale : seul sur la route, contre la feuille de temps des autres
  speFiliere(S, N, m) {
    const T = this.track(m.track, false), X = F.speciale(S, T); return this.launch({ kind: 'filiere', spe: true, track: m.track, reverse: false, laps: 1, car: m.car, weather: m.ciel, pneus: X.pneus, pose: () => { this.postes = [0.25, 0.5, 0.75].map((f) => f * T.len); this.feuille = X.feuille; this.parts = X.parts; this.kP = 0; } }, [this.pilotF(S, true, { slot: 0, stats: X.st })], { mode: 'chrono', seed: m.seed, rubber: 0, countdown: 3, wet: m.ciel === 'pluie' ? 0.75 : 0, vie: vivant({ heure: ['soir', 'aube'].includes(m.heure) ? m.heure : null, ciel: CIEL[m.ciel] }, m.seed) });
  },
  finFiliere(o) {
    const r = this.race, p = r.player, S = this.pro.filiere, st = this.pro.stats, fini = p.finished && !p.gone; let ordre, C = null;
    if (o.spe) { C = F.ordreSpe(S, this.feuille, fini ? p.finishTime : null); ordre = C.map((e) => e.id); if (fini) this.inscrire('t', o.track, o.car, p.finishTime, 'f'); }
    else { const t0 = performance.now(); if (!p.gone) for (let i = 0; i < 120 * 90 && !r.over && performance.now() - t0 < 900; i++) { r.step(H); r.events.length = 0; } r.rank(); if (p.gone) { r.order.splice(r.order.indexOf(p), 1); r.order.push(p); r.order.forEach((c, i) => (c.pos = i + 1)); } ordre = r.order.map((c) => c.did); if (p.laps?.length) this.inscrire('g', o.track, o.car, Math.min(...p.laps)); }
    const abandon = p.gone || o.spe && !fini, out = F.courue(S, ordre, abandon); st.races++; if (out.pos === 1) st.wins++; if (out.pos <= 3 && !abandon) st.podiums++; if (out.saison?.champion) st.titles++;
    this.savePro(); this.ui.finFiliere(o, r, { ...out, C, abandon }); this.suivre({ mode: 'filiere', lieu: o.track, car: o.car, pos: abandon ? 0 : out.pos, gagne: out.pos === 1 && !abandon, fini: !abandon, meteo: o.weather });
  },
};
