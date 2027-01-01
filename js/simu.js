// Le pilotage poussé côté jeu : qui y a droit, quels réglages emporter, quoi dire et quoi montrer. S'ajoute à l'application (voir main.js).
import { FIN0, regler, cleanRegl, neutre, CASSE, abime } from './finesse.js';
import { racerById, raceStats } from './data/race.js';
import { placeById } from './data/places.js';
import { conseiller, estimer, caractere } from './finesse.js';
import { assembler, garder, relire, GhostTel, Coach } from './coach.js';
import * as K from './cent.js';
import * as V from './vrais.js';
import { parler } from './copilote.js';
import { vault } from './save.js';
import * as M from './modes.js';
import { money } from './util.js';
import { gapTxt } from './uimodes.js';

const $ = (s) => document.querySelector(s);
export const cleRegl = (track, car) => `${track}|${car}`;
const DEPART = { parfait: ['Départ parfait !', 'gold', 1500], bien: ['Bon départ', 'gold', 1100], tot: ['Un peu tôt', '', 1000], patine: ['Trop tôt, ça patine', 'bad', 1500] };

export const Simu = {
  // les options poussées ne touchent ni la carrière, ni les missions, ni le défi du jour, ni les parties à plusieurs
  finDe(o) {
    const f = this.opts.fin || FIN0, k = o.kind === 'qualif' ? 'qualif' : o.kind; if (o.multi) return null; if (o.kind === 'tt') return f.reglages && !o.vrai ? { ...FIN0, reglages: true } : null; if (k === 'qualif') return f.reglages ? { ...FIN0, reglages: true } : null;
    return ['gp', 'champ', 'endu'].includes(o.kind) || (o.kind === 'mix' && o.x?.from === 'libre' && !['derby', 'survie'].includes(o.mix.goal)) ? f : null;
  },
  voitureDe: (o) => o.car || o.mix?.car,
  reglDe(track, car) { return cleanRegl(this.pro.regl?.[cleRegl(track, car)]); },
  poserRegl(track, car, r) { const R = (this.pro.regl ||= {}), k = cleRegl(track, car); delete R[k]; if (!neutre(r)) R[k] = cleanRegl(r); const L = Object.keys(R); if (L.length > 150) delete R[L[0]]; this.savePro(); },
  // complète une course avant son départ : options de simulation, et molettes de la voiture du joueur
  armerFin(o, L, ro) { const f = this.finDe(o); if (!f) return [L, ro]; const car = this.voitureDe(o), r = f.reglages ? this.reglDe(o.track, car) : null; if (r && !neutre(r)) L = L.map((e) => (e.isPlayer ? { ...e, stats: regler(e.stats, r) } : e)); const { depart, pression, degats } = f; return [L, depart || pression || degats ? { ...ro, fin: { depart, pression, degats } } : ro]; },
  // ce que le mécano sait du circuit et de la voiture
  mecano(track, car, reverse = false, tuned = true) { const T = this.track(track, reverse), st = raceStats(racerById(car), tuned && !M.perso(car) ? M.tuneOf(this.pro, car) : {}, !!placeById(track).big); return { T, st, ref: estimer(T, st, [0, 0, 0]), conseil: conseiller(T, st), dit: caractere(T, st), temps: (r) => estimer(T, st, r) }; },

  finEvent(e) {
    const r = this.race, me = r.player; switch (e.type) {
      case 'depart': if (e.car === me) { const q = DEPART[e.q]; if (q) { this.msg(...q); this.input.buzz(e.q === 'patine' ? 160 : e.q === 'parfait' ? 45 : 20); } } break;
      case 'nerveux': if (Math.abs(e.car.pos - me.pos) < 3) this.feed(`${e.car.name} s'énerve`, 'good'); break;
      case 'craque': if (Math.abs(e.car.pos - me.pos) < 3) { this.msg(`${e.car.name.split(' ')[0]} craque !`, 'gold', 1300); this.input.buzz(30); } break;
      case 'piece': if (e.car === me) { this.msg(CASSE[e.k], 'bad', 2200); this.input.buzz(260); if (r.endu) this.feed('Un arrêt aux stands répare tout'); else if (r.pickups.some((p) => p.kind === 'fix')) this.feed('Une clé rouge répare la pièce'); } else if (Math.abs(e.car.pos - me.pos) < 4) this.feed(`${e.car.name} : ${CASSE[e.k].toLowerCase()}`); break;
    }
  },
  // la voiture vue de dessus, chaque pièce à sa couleur ; n'apparaît qu'au premier bobo
  degHud() {
    const E = $('#h-deg'), D = this.race?.player?.dg; if (!E) return; if (!D || !abime(this.race.player)) { if (this.degS) { this.degS = ''; E.setAttribute('hidden', ''); } return; }
    const k = (v) => (v >= 1 ? 'x' : v > 0.5 ? 'm' : 'b'), s = Object.values(D).map(k).join(''); if (s === this.degS) return; this.degS = s; E.removeAttribute('hidden'); for (const [q, v] of Object.entries(D)) for (const n of E.querySelectorAll('.' + q)) n.setAttribute('class', `${q} ${k(v)}`); E.setAttribute('aria-label', Object.entries(D).filter(([, v]) => v >= 1).map(([q]) => CASSE[q]).join(', ') || 'Voiture abîmée');
  },

  // --- tour idéal et cent temps : un fantôme de plus, tiré d'un relevé
  async armIdeal(o, tt, s) {
    const T = this.race.track; tt.idl = tt.Q ? relire(await vault.get(M.idlKey(o)), T) : null; if (tt.idl && tt.rec.lap && tt.rec.lap.t < tt.idl.time - 0.02 && tt.recT && tt.Q) tt.idl = assembler(tt.idl, tt.recT, tt.Q).x; tt.idl ||= tt.recT && !tt.recT.muet && tt.Q ? assembler(null, tt.recT, tt.Q).x : null; const car = racerById(o.car);
    if (o.vrai && tt.mon) { const v = V.vraiById(o.vrai), k = v.t / tt.mon.tour.time; tt.plusG = { ghost: new GhostTel(tt.mon.tour, T, k), car, color: '#ff9a5c', name: v.qui, lap: true, mon: true }; tt.mon = { ...tt.mon, tour: V.etirer(tt.mon.tour, k), depart: V.etirer(tt.mon.depart, k) }; tt.fan = 'cent'; } // le vrai pilote : même trajectoire que le moniteur, à son allure à lui
    else if (o.cent && tt.mon) { tt.fan = 'cent'; tt.parC = tt.mon.tour.time; tt.rg = this.pro.cent?.[o.track]?.r ?? K.N + 1; tt.rg0 = tt.rg; tt.plusG = this.rivalCent(o, tt); } else if (tt.fan === 'ideal') tt.plusG = { ghost: tt.idl ? new GhostTel(tt.idl, T) : null, car, color: '#8fe3a8', name: 'Tour idéal', lap: true, mon: true, vide: tt.idl ? '' : 'Tour idéal : après un tour' };
    tt.coach = s.coach && s.coach !== 'non' && tt.mon ? new Coach(T, { kmh: tt.kmh }) : null; tt.voix = s.coach === 'voix'; if (tt.coach) this.coachMot({ txt: 'Fais un tour, je regarde.', q: 'conseil' });
  },
  rivalCent(o, tt) { const r = K.cible(tt.rg), T = this.race.track; if (!r) return { ghost: new GhostTel(tt.mon.tour, T, (this.pro.cent[o.track].t || tt.parC) / tt.parC), car: racerById(o.car), color: '#ffc21a', name: 'Ton meilleur', lap: true, mon: true }; return { ghost: new GhostTel(tt.mon.tour, T, K.temps(r, tt.parC) / tt.parC), car: racerById(o.car), color: '#ff9a5c', name: `${r}. ${K.noms(o.track)[r - 1]}`, lap: true, mon: true }; },
  // un tour bouclé : le tour idéal s'améliore, l'échelle se gravit, l'entraîneur fait le point
  tourIdeal(x) {
    const tt = this.tt, o = this.offer, T = this.race.track; if (!tt.Q || !x) return; const a = assembler(tt.idl, x, tt.Q), neuf = !tt.idl; tt.idl = a.x; if (a.pris.length) vault.put(M.idlKey(o), garder(a.x));
    if (tt.fan === 'ideal' && a.pris.length) { this.placerPlus({ ...tt.plusG, ghost: new GhostTel(tt.idl, T), vide: '' }); if (!neuf && a.gain > 0.01) this.feed(`Tour idéal : ${gapTxt(-a.gain)}`, 'good'); }
    if (o.cent && tt.parC) { const c = K.inscrire(this.pro, o.track, x.time, tt.parC, o.car); if (c.mieux && c.r < c.old) { tt.rg = c.r; tt.gainC = (tt.gainC || 0) + c.gain; this.pro.cash += c.gain; this.savePro(); this.msg(c.r === 1 ? 'Premier sur cent !' : c.old > K.N ? `${c.r}e sur cent` : `${c.old} → ${c.r}`, 'gold', 2600); this.input.buzz(120); if (c.gain) { this.feed(`Palier ${c.paliers.map((p) => (p === 1 ? 'premier' : `top ${p}`)).join(', ')} : +${money(c.gain)}`, 'good'); this.sound.ui('buy'); } this.placerPlus(this.rivalCent(o, tt)); } else if (!c.mieux) this.feed(`${gapTxt(x.time - K.temps(Math.max(1, tt.rg - 1), tt.parC))} sur le ${Math.max(1, tt.rg - 1)}e`.replace(' 1e', ' premier')); }
    if (tt.coach && tt.mon) { const best = tt.sesT && tt.sesT.time < tt.mon.tour.time ? tt.idl : tt.mon.tour, t = tt.coach.bilan(x, best, tt.Q); this.coachMot({ txt: t, q: 'bilan' }, 4200); }
  },
  // un tour (ou une montée) contre un vrai temps : on dit où l'on en est, et on paie les paliers franchis
  tourVrai(t) {
    const o = this.offer, v = V.vraiById(o.vrai), c = V.noterV(this.pro, o.vrai, t), tt = this.tt; if (!c.rec) return; tt.gainV = (tt.gainV || 0) + c.gain; this.savePro(); const bat = c.paliers.includes(3);
    if (bat) { this.msg(`Plus vite que ${v.qui} !`, 'gold', 3600); this.input.buzz(200); this.sound.ui('buy'); } else if (c.paliers.length) { this.feed(`${V.DIT_V[c.paliers.at(-1)]} : +${money(c.gain)}`, 'good'); this.sound.ui('buy'); } if (!bat) this.feed(`${gapTxt(t - v.t)} sur ${v.qui}`, t < v.t ? 'good' : '');
  },
  placerPlus(q) { const tt = this.tt; tt.plusG = q; const G = [q, ...this.view.ghosts.filter((g) => !g.mon).map(({ ghost, car, color, name, lap, ref, mon }) => ({ ghost, car, color, name, lap, ref, mon }))]; this.view.setGhosts(G); tt.view = this.view.ghosts; },
  coachTick() { const tt = this.tt, r = this.race; if (!tt?.coach || !tt.tel || r.countdown > 0 || r.player.finished) return; const e = tt.coach.step(tt.tel, r.time); if (e) this.coachMot(e, e.q === 'conseil' ? 3600 : 1800); },
  coachMot(e, d = 3200) {
    const E = $('#h-coach'); if (!E) return; E.querySelector('span').textContent = e.txt; E.className = `on ${e.q}`; clearTimeout(this.coT); this.coT = setTimeout(() => (E.className = ''), d); if (this.tt?.voix && !this.opts.mute) parler(e.txt.replace(/^(\d+) à (\d+)/, '$1 à $2'), Math.min(1, this.opts.sfx * 1.1));
  },
};
