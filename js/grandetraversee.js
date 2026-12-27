// La grande traversée dans l'application : départ, tableau de bord, relais, arrivée. S'ajoute à l'application (voir main.js) ;
// les règles sont dans traversee.js.
import { money, rng, fmtTime } from './util.js';
import { racerById, fightStats } from './data/race.js';
import { HEURES_T } from './data/traversees.js';
import { traverseeById, noterT } from './traversee.js';
import { foule } from './voyage.js';

const V = (s, d = 1) => s.toFixed(d).replace('.', ','), sec = (s) => (s % 1 > 0.04 && s % 1 < 0.96 ? V(s) : String(Math.round(s)));
export const GrandeTraversee = {
  // j : { id, car, lvl, dep, boost }
  startTraversee(j) {
    if (this.paused) { this.paused = false; this.hush(); } const t = traverseeById(j.id), seed = (Math.random() * 1e9) | 0, R = rng(seed), c = racerById(j.car), st = fightStats(c, {}, true), L = [{ isPlayer: true, did: 'me', ...this.me(c.id), car: c, up: {}, stats: st, skill: 0.92, aggr: 0.4, arme: null, mines: 0, slot: 0, life: 1.4, at: { x: 0, y: 0, a: 0 } }]; foule(L, st, R, 14); const h = HEURES_T[j.dep] ?? t.h, x = R(); this.busy = true; this.enRoute = false;
    return this.launch({ kind: 'monde', trav: { ...j }, track: 'monde', reverse: false, laps: 1, car: c.id, nuit: false, x: { from: 'traversee' } }, L, { mode: 'jeu', unarmed: true, special: false, countdown: 3.6, seed, rubber: 1, sansBoost: j.boost === false, balade: { monde: this.pro.monde, trav: { id: j.id, lvl: j.lvl, seed }, faits: { has: () => false } }, vie: { heure: 'cycle', dur: 1440, depart: h, seed, ciel: x < 0.2 ? 'averses' : x < 0.3 ? 'brume' : null } });
  },
  traverseeEvent(e) {
    const me = this.race.player, buzz = (n) => this.input.buzz(n); switch (e.type) {
      case 'bonusT': this.feed(`${{ face: 'Croisement au ras', frole: 'Frôlée', barrage: 'Barrage franchi' }[e.k]} : +${sec(e.v)} s`, 'good'); if (e.k === 'barrage') this.msg('Barrage franchi !', 'gold', 1700); buzz(20); return true;
      case 'relaisT': this.msg(`${e.nom} : +${Math.round(e.v)} s`, 'gold', 2600); this.sound.ui('buy'); buzz(60); return true; case 'tictac': this.sound.play?.('beep'); buzz(25); return true;
      case 'barrage': this.msg('Barrage devant', 'bad', 2200); this.sound.ui('no'); buzz(120); return true; case 'peineT': this.feed(`Dépannage : −${e.s} s`, 'bad'); return true; case 'touche': return true;
      case 'seme': this.msg(`Semés ! +${e.v} s`, 'gold', 2200); return true; case 'amende': this.msg(`Contrôle : −${e.v} s`, 'bad', 2600); buzz(200); return true; case 'region': case 'decouvert': return false;
      case 'reset': if (e.car === me && Math.hypot(e.x - this.view.cx, e.y - this.view.cz) > 90) this.view.recaler(); return true;
      case 'traversee': { const o = noterT((this.pro.traversees ||= {}), e.run); this.pro.cash += o.prime; this.caisse(); this.pro.stats.races++; if (o.ok) this.pro.stats.wins++; this.savePro(); this.msg(o.ok ? 'Arrivé !' : 'Temps écoulé', o.ok ? 'gold' : 'bad', 2600); this.sound.ui(o.ok ? 'buy' : 'no'); buzz(o.ok ? 120 : 300); this.verdictT = setTimeout(() => { if (this.enMonde && !this.done && !this.busy) { this.figer(); this.ui.finTraversee(o); this.suivre({ mode: 'mix', but: 'course', lieu: 'monde', car: this.offer.car, pos: o.ok ? 1 : 2, gagne: o.ok, fini: o.ok }); } }, 1700); return true; }
    } return false;
  },
  chronoTraversee() { const R = this.race.rules, c = R.course; if (c) this.setText('#h-time', fmtTime(c.t + R.peine).replace(/\.\d+$/, '')); },
  quitterTraversee() { clearTimeout(this.verdictT); this.enRoute = false; this.swap(() => { this.ensureGarage(); this.ui.setup('traversee'); }); },
};
export { money };
