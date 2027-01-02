// Championnats et tournois où l'on se passe le téléphone, côté jeu : qui passe, ce qu'il a fait, ce qui vient après.
// S'ajoute à l'application (voir main.js). La partie qu'on joue est dans pro.chrono (contre la montre) ou pro.coupe (une autre épreuve) ; celles qu'on a laissées attendent dans pro.attente (voir attente.js).
import * as K from './coupe.js';
import * as D from './disciplines.js';
import * as M from './modes.js';
import { racerById } from './data/race.js';
import { vault } from './save.js';
import { mettreDeCote, reprendreA, effacerA, noterFin } from './attente.js';

export const Tournois = {
  // la partie dont parle l'écran
  cc() { return this.ui.m === 'coupe' ? this.pro.coupe : this.pro.chrono; },
  mesure(c) { return c.jeu ? D.mesureD : M.mesureC([0.965, 1, 1.03][this.opts.diff]); },
  sKey(i, k = this.pro.chrono.round, c = this.pro.chrono) { return `s|${c.seed}|${k}|${i}`; },
  // l'épreuve d'une manche donnée
  offreC(c, k) { return M.chronoOffer({ ...c, round: k }); },
  oublierT(L) { const c = this.pro.chrono; if (c) for (const k of L) c.players.forEach((_, i) => vault.del(this.sKey(i, k))); },
  versC(k, ...x) { const m = this.ui.m; this.swap(() => { this.ensureGarage(); this.ui.m = m; this.ui[k](...x); }); },
  // le passage est noté, on passe à la suite
  nextTurn() { const c = this.cc(), k = c.round, r = K.suite(c, this.mesure(c)); this.savePro(); if (r.quoi === 'egal' && !c.jeu) this.oublierT(Array.from({ length: K.manchesT(c) }, (_, q) => c.round + q)); if (r.quoi === 'passe') this.versC('turn'); else if (r.quoi === 'manche') this.versC('chronoRound'); else this.versC('finMatch', r, k); },
  apresMatch() { const c = this.cc(), t = c.tn.t, r = K.prochain(c, this.mesure(c)); if (r !== 'passe' && !c.jeu) this.oublierT(Array.from({ length: K.manchesT(c, t) }, (_, q) => K.debutT(c, t) + q)); this.savePro(); this.ui[r === 'fin' ? 'finTournoi' : 'tableauT'](true); },
  nextRound() { this.etapeFaite(); this.savePro(); this.versC('turn'); },
  etapeFaite() { const c = this.cc(); if (!c.jeu) this.oublierT([c.round]); c.round++; c.ord = (c.ord ?? c.round - 1) + 1; c.turn = 0; },
  // une nouvelle tentative : tout le monde repasse, dans un autre ordre, et garde son meilleur essai
  againRound() { const c = this.cc(); if (c.mon) c.rep = (c.rep || 0) + 1; c.ord = (c.ord ?? c.round) + 1; c.turn = 0; this.savePro(); this.versC('turn'); },
  dropChrono() { const c = this.pro.chrono; if (c) this.oublierC(c); this.pro.chrono = null; },
  dropCoupe() { noterFin(this.pro, this.pro.coupe); this.pro.coupe = null; },
  // une compétition finie ou effacée : ses fantômes s'en vont avec elle
  oublierC(c) { noterFin(this.pro, c); if (!c.jeu) for (let k = Math.max(c.results.length, c.round + 1) - 1; k >= 0; k--) c.players.forEach((_, i) => vault.del(`s|${c.seed}|${k}|${i}`)); },
  // une autre partie commence : celle qu'on laisse attend son tour, sauf si elle est finie
  libererChrono() { if (!mettreDeCote(this.pro)) this.dropChrono(); },
  libererCoupe() { if (!mettreDeCote(this.pro, 'coupe')) this.dropCoupe(); },
  reprendrePartie(id) { const k = id[0] === 'j' ? 'coupe' : 'chrono'; if (!this.pro.attente.some((c) => id === (c.jeu ? 'j' : 'c') + c.seed)) return false; if (k === 'coupe') this.libererCoupe(); else this.libererChrono(); return reprendreA(this.pro, id); },
  effacerPartie(id) { const c = effacerA(this.pro, id); if (c) this.oublierC(c); return !!c; },
  endChrono() { if (this.ui.m === 'coupe') this.dropCoupe(); else this.dropChrono(); this.savePro(); this.toModes(this.ui.m); },
  startChrono() { return this.ui.m === 'coupe' ? this.startCoupe() : this.startTT(M.chronoOffer(this.pro.chrono)); },
  // un temps de référence par circuit : les pilotes artificiels s'y mesurent
  noterPar(c, race, o) { (c.pars ||= [])[c.round] = M.parDe(race.track, o, o.tuned ? M.tuneOf(this.pro, o.car) : undefined); if (race.portes) (c.nbp ||= [])[c.round] = race.portes.G.length; if (race.tirs) (c.nbt ||= [])[c.round] = race.tirs.n; },
  startCoupe() {
    const c = this.pro.coupe, i = K.qui(c), p = c.players[i], X = D.monterD(c, this.piloteDe({ nom: p.name, col: p.tint }, i, c.players.length), ((Math.random() * 1e9) | 0) || 1); this.busy = true; return this.launch({ ...X.offre, passe: { m: 'coupe', q: i }, engin: c.jeu.car }, X.E, X.opts);
  },
  noterCoupe() { const c = this.pro.coupe, L = D.mesurerD(c, this.race); if (c.bots.length) (c.reps ||= [])[c.round] = D.repere(c, this.race); for (const [i, v] of L) K.putRun(c, { time: v }, i); return { L, v: L[0][1] }; },
};
