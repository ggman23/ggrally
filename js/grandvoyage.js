// Le grand voyage dans l'application : départ d'une étape, tableau de bord, arrivée, bourse, retour au relais.
// Ces méthodes s'ajoutent à l'application (voir main.js) ; la conduite elle-même est dans enroute.js.
import { fmtTime, money, rng } from './util.js';
import { racerById, fightStats, EXTRA } from './data/race.js';
import { DRIVERS } from './data/drivers.js';
import { buildMonde } from './monde.js';
import { foule } from './voyage.js';
import * as E from './etapes.js';

export const pilote = (id) => [...DRIVERS, ...EXTRA].find((d) => d.id === id) || DRIVERS[0];
E.nommer(Object.fromEntries([...DRIVERS, ...EXTRA].map((d) => [d.id, d.name])));
export const GrandVoyage = {
  // en pleine étape ? rend le voyage en cours
  get etape() { return this.offer?.etape && this.enMonde ? this.pro.voyage : null; },
  nouveauVoyage(id, car, lvl) { this.pro.voyage = E.partir(id, car, lvl, (Math.random() * 1e9) | 0); this.savePro(); },
  // étape quittée en route, ou jeu fermé en plein milieu : le chrono a continué de tourner
  reprendreVoyage() { const V = this.pro.voyage; if (!V?.en) return false; V.en = false; V.t += E.PEINES.sortie; V.pen += E.PEINES.sortie; this.savePro(); return true; },
  startEtape() {
    if (this.paused) { this.paused = false; this.hush(); } this.reprendreVoyage(); const V = this.pro.voyage, e = E.monter(buildMonde(), V), c = racerById(V.car), st = E.statsV(V), R = rng(e.seed), at = { x: 0, y: 0, a: 0 }, m = this.pro.monde;
    const L = [{ isPlayer: true, did: 'me', ...this.me(c.id), car: c, up: V.up, stats: st, skill: 0.92, aggr: 0.4, arme: null, mines: 0, slot: 0, life: 1.4, health: V.vie, at }], npc = foule(L, st, R);
    for (const x of e.X) { const r = V.R[x.i], d = pilote(r.did), rc = racerById(r.car); npc('rival', { did: d.id, name: d.name, color: d.color, color2: d.helmet[1], pattern: d.helmet[3], num: 11 + R.int(0, 80), car: rc, up: {}, life: 1.4, health: 1 - 0.6 * r.dm, stats: { ...fightStats(rc, {}, true), ...x.st, mass: Math.min(1.7, Math.max(0.8, rc.mass || 1)), hp: st.hp }, skill: d.skill }); }
    V.en = true; this.busy = true; this.enRoute = false; this.savePro();
    return this.launch({ kind: 'monde', etape: V.k + 1, track: 'monde', reverse: false, laps: 1, car: c.id, nuit: false, x: { from: 'voyage' } }, L, { mode: 'jeu', unarmed: true, special: false, countdown: 3.6, seed: e.seed, rubber: 1, cashUnit: 60 + 15 * V.lvl, balade: { monde: m, etape: e, faits: { has: () => false } }, vie: { heure: 'cycle', dur: 1440, depart: V.h, seed: e.seed, ciel: E.cielEtape(V) } });
  },
  // la bourse du voyage : ce qu'on avait en partant, plus ce qu'on ramasse en route
  bourse(v = 0) { const V = this.etape, r = this.race, R = r.rules, g = (R.gain || 0) + v; R.gain = 0; if (R.course?.clos) { r.player.cash = V.argent; return; } R.sous = Math.max(-V.argent, R.sous + g); r.player.cash = V.argent + R.sous; },
  chronoEtape() { const R = this.race.rules, c = R.course; if (c) this.setText('#h-time', fmtTime(c.t + R.peine).replace(/\.\d+$/, '')); },
  etapeEvent(e) {
    const me = this.race.player; switch (e.type) {
      case 'passage': this.feed('Carrefour passé'); return true; case 'peine': this.feed(`Dépannage : +${e.s} s`, 'bad'); return true; case 'touche': return true;
      case 'reset': if (e.car === me && Math.hypot(e.x - this.view.cx, e.y - this.view.cz) > 90) this.view.recaler(); return true;
      case 'decouvert': case 'nain': case 'envol': case 'glissade': return false;
      case 'etape': {
        const V = this.pro.voyage, o = E.arriver(buildMonde(), V, e.run); this.bourse(); this.savePro(); this.msg(o.pos === 1 ? 'Étape gagnée !' : `${o.pos}e de l'étape`, o.pos === 1 ? 'gold' : '', 2600); this.input.buzz(120);
        this.suivre({ mode: 'mix', but: 'course', lieu: 'monde', car: V.car, pos: o.pos, gagne: o.pos === 1, fini: true }); this.verdictT = setTimeout(() => { if (this.enMonde && !this.done && !this.busy) { this.figer(); this.ui.finEtape(o); } }, 1700); return true; }
    } return false;
  },
  // retour au relais ; en pleine étape, cela coûte du temps
  quitterEtape() { clearTimeout(this.verdictT); this.reprendreVoyage(); this.enRoute = false; this.swap(() => { this.ensureGarage(); this.ui.setup('voyage'); }); },
  // au bout du voyage : la bourse et la prime vont dans la caisse
  solderVoyage() { const V = this.pro.voyage, o = E.solder(V, this.pro.voyages); o.V = V; this.pro.cash += o.total; this.pro.voyage = null; this.pro.stats.races++; if (o.pos === 1) this.pro.stats.wins++; if (o.pos < 4) this.pro.stats.podiums++; this.savePro(); return o; },
  // voyage abandonné : la moitié de la bourse revient
  lacherVoyage() { const V = this.pro.voyage, v = Math.round(V.argent / 2); this.pro.cash += v; this.pro.voyage = null; this.savePro(); return money(v); },
};
