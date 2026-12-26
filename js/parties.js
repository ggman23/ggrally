// Parties à règles et jeux : lancement, tableau de bord, fin, qualifications.
// Ces méthodes s'ajoutent à l'application (voir main.js).
import { clamp01, esc, hashStr } from './util.js';
import { placeById } from './data/places.js';
import { racerById } from './data/race.js';
import { buildMix, cleanMix, mixPrize, mixScore, dailyMix, dayKey, GOALS } from './mix.js';
import { buildGame } from './jeux.js';
import { exoById } from './data/adresse.js';
import { exoPar, exoMedals } from './games.js';
import { ARMS } from './arms.js';
import { WHY } from './rules.js';
import * as M from './modes.js';
import { Copilote, fleche, parler, taire } from './copilote.js';

const $ = (s) => document.querySelector(s), H = 1 / 120, hasard = () => (Math.random() * 1e9) | 0;
const EPREUVE = { tenir: 'Cavale', semer: 'Cavale', butin: 'Braquage', police: 'Patrouille', temps: 'Sablier', survie: 'Survie', jetons: 'Jetons' };
export const Parties = {
  // --- parties à règles : { mix, x: { from, id, defi, hasard } }
  startMix(mix, x = {}) {
    const m = cleanMix(mix), big = !!placeById(m.place).big, seed = x.defi ? hashStr('grille/' + x.defi) >>> 1 : hasard(), B = buildMix(m, big, this.me(m.car), seed); this.busy = true;
    return this.launch({ kind: 'mix', track: m.place, reverse: m.rev, laps: B.opts.laps, mix: m, x, nuit: B.nuit, inverse: B.inverse }, B.E, B.opts);
  },
  startDefi() { const k = dayKey(); return this.startMix(dailyMix(k), { from: 'defi', defi: k }); },
  endMix(o) {
    const r = this.race, m = o.mix, p = r.player, pro = this.pro, d = r.rules.done || {}; if (!r.jeu && !p.gone && (m.goal === 'course' || m.goal === 'derby')) { const t0 = performance.now(); for (let i = 0; i < 120 * 60 && !r.over && performance.now() - t0 < 700; i++) { r.step(H); r.events.length = 0; } r.rank(); }
    const win = p.gone ? false : m.goal === 'tenir' ? r.rules.bank > 0 && d.win : ['course', 'derby', 'elim'].includes(m.goal) ? p.pos === 1 && !p.dead : !!d.win, score = mixScore(m, r), key = M.mixKey(m), old = pro.best[key] || null, rec = p.gone ? null : M.putBest(old, score, win); if (rec) { pro.best[key] = rec; const L = Object.keys(pro.best); if (L.length > 200) delete pro.best[L[0]]; }
    const prize = p.gone ? 0 : mixPrize(m, r), out = { win, score, old, rec: !!rec, prize }; pro.cash += prize; const st = pro.stats; st.races++; if (win) { st.wins++; if (GOALS[m.goal].cop) st.cavales++; } if (m.goal === 'police') st.pris += r.rules.runner?.k || 0; if (m.goal === 'derby' && win) st.derby++;
    const q = M.findMix(pro, m); if (q && !p.gone) { q.n++; const b = M.putBest(q.best, score, win); if (b) q.best = b; }
    if (o.x.defi && !p.gone) { const z = pro.defi, hier = dayKey(new Date(Date.now() - 864e5)); if (z?.key === o.x.defi) { z.n++; const b = M.putBest(z.best, score, win); if (b) z.best = b; } else pro.defi = { key: o.x.defi, best: M.putBest(null, score, win), n: 1, suite: z && z.key === hier ? z.suite + 1 : 1 }; }
    this.savePro(); this.ui.mixResults(o, r, out);
  },
  // le temps est tenu : encaisser, ou remettre la mise en jeu
  palier() { this.paused = true; this.input.enabled = false; this.input.clear(); this.touchMode(this.input.isTouch); this.sound.ui('buy'); const m = this.offer.mix, v = Math.round((mixPrize(m, { ...this.race, player: this.race.player, rules: { ...this.race.rules, done: { win: true }, bank: this.race.rules.bank } })) / 50) * 50; this.ui.palier(v, this.race.rules); },
  encaisser() { const R = this.race.rules; R.ask = false; R.end(true, 'Encaissé !', `après ${Math.floor(this.race.time / 60)} min ${Math.floor(this.race.time % 60)} s de cavale`); this.resume(); },
  doubler() { this.race.rules.more(); this.resume(); this.msg('Quitte ou double', 'gold', 1500); },

  // --- jeux : football, quilles, adresse
  startGame(j) { const g = { ...j }, B = buildGame(g, this.me(g.car), hasard()); this.busy = true; return this.launch({ kind: 'jeu', track: B.track, reverse: false, laps: 1, jeu: g }, B.E, B.opts); },
  endGame(o) {
    const r = this.race, g = r.rules.game, p = r.player, pro = this.pro, j = o.jeu, out = {}; if (!p.gone) {
      if (j.jeu === 'adresse') { const e = exoById(j.exo), par = exoPar(e, p.st, p.car), m = exoMedals(par); out.done = !!r.rules.done?.win; out.t = g.total; out.pen = g.pen; out.medals = m; out.old = pro.adr[`${j.exo}|${j.car}`] || null; out.m = out.done ? m.findIndex((q) => out.t <= q) : -1; if (out.done) { out.rec = M.putExo(pro, j.exo, j.car, out.t, out.pen, out.m); const was = out.old?.m ?? -1; if (out.m >= 0 && (was < 0 || out.m < was)) { out.prize = [2500, 1500, 800][out.m] - (was >= 0 ? [2500, 1500, 800][was] : 0); pro.cash += out.prize; } } }
      else if (j.jeu === 'quilles') { out.table = g.table(); const k = `quilles/${j.carreaux}`; if (r.rules.done && j.names.length === 1) { const b = M.putBest(pro.best[k], { v: out.table[0].total, t: 'points' }, true); out.old = pro.best[k]?.v; if (b) { pro.best[k] = b; out.rec = true; } } }
      else { out.s = g.s.slice(); out.win = g.s[0] > g.s[1]; if (r.rules.done) { out.prize = Math.round((out.win ? 1800 : 500) * (0.7 + 0.3 * (j.lvl ?? 1)) * (0.8 + 0.2 * j.n) / 50) * 50; pro.cash += out.prize; if (out.win) pro.stats.foot++; } } }
    this.savePro(); this.ui.gameResults(o, r, out);
  },

  // --- qualifications : deux tours seul en piste, puis la grille
  async startQualif(o) {
    const seed = o.seed || hasard(), big = !!placeById(o.track).big, q = { ...o, seed, kind: 'qualif', of: o.kind, laps: 2, but: o.laps }, wet = o.weather === 'pluie' ? 0.75 : 0; await this.launch(q, [this.mine(o.car, M.tuneOf(this.pro, o.car), big, { slot: 0 })], { mode: 'chrono', seed, wet, rubber: 0, countdown: 3 });
    const L = M.pureField(this.pro, { ...o, seed }); this.tt = { quali: M.qualiTimes(this.race.track, L, seed, wet), lines: [], lap: {}, par: 0 };
  },
  endQualif(o) { const p = this.race.player, t = p.laps.length ? Math.min(...p.laps) : null, L = [...this.tt.quali.map((e) => ({ ...e })), { did: 'me', me: true, name: this.me().name, color: this.me().color, car: racerById(o.car), time: t }].sort((a, b) => (a.time ?? 1e9) - (b.time ?? 1e9)); this.tt = null; this.ui.grille(o, L); },
  startGrid(o, L) { const k = { ...o, kind: o.of, laps: o.but, grille: L.map((e) => e.did) }; delete k.of; delete k.but; return this.startPure(k); },

  // --- tableau de bord des règles
  hudParty() {
    const r = this.race, R = r.rules, B = document.body.classList, solo = r.racers.length < 2 || r.mode === 'jeu' && !r.scored, p = r.player; B.toggle('solo', solo || r.mode === 'chrono'); B.toggle('noguns', r.unarmed); B.toggle('nomine', !r.special || p.arme === null || (r.unarmed && !p.arme)); B.toggle('soft', r.soft); B.toggle('regles', !!R); B.toggle('nocash', this.offer.kind !== 'career');
    this.armName = ARMS[p.arme || 'mine'].court; $('#touch .mine').textContent = this.armName; $('#h-rules').innerHTML = ''; $('#h-note').className = ''; $('#h-of').textContent = '/' + r.racers.length; const o = this.opts, T = r.track, on = o.copilote === 2 || (o.copilote === 1 && T.rally); this.cop = on && !T.arena && !r.jeu && !this.offer.mix?.inverse ? new Copilote(r) : null; this.note = null;
  },
  lapText() { const r = this.race, o = this.offer, R = r.rules; if (o.kind === 'jeu') return { foot: 'Match', quilles: 'Bowling', adresse: exoById(o.jeu.exo)?.name || 'Adresse' }[o.jeu.jeu]; if (r.jeu) return EPREUVE[R.goal] || GOALS[R.goal]?.name || 'Partie'; if (R?.goal === 'elim') return `${r.racers.filter((c) => !c.dead).length} en course`; return null; },
  chips() {
    const r = this.race, R = r.rules; if (!R || r.countdown > 0 && !r.jeu) return ''; let h = ''; if (R.police && this.offer.mix?.goal !== 'police') h += `<div class="et" aria-label="Niveau de recherche ${R.stars}">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= R.stars ? 'on' : ''}"></i>`).join('')}</div>`;
    for (const c of R.hud()) h += `<div class="ch ${c.big ? 'big' : ''} ${c.warn ? 'warn' : ''}"><b>${c.col ? esc(c.t).split(' – ').map((t, i) => `<span style="color:${c.col[i]}">${t}</span>`).join(' – ') : esc(c.t)}</b>${c.sub ? `<small>${esc(c.sub)}</small>` : ''}${c.p !== undefined ? `<u><i style="width:${Math.round(clamp01(c.p) * 100)}%"></i></u>` : ''}</div>`; return h;
  },
  copStep() {
    const c = this.cop, e = $('#h-note'); if (!c) return; const q = c.read(); if (!q) { if (this.note) { this.note = null; e.className = ''; } return; } const m = Math.max(0, Math.round(q.d / 10) * 10), key = `${q.n.s}/${q.chain?.s}`; if (this.note !== key) { this.note = key; e.innerHTML = `${fleche(q.n)}<b>${q.n.saut ? '' : q.n.sev}</b>${q.chain ? fleche(q.chain, 'puis') : ''}<span></span>`; e.className = `on s${q.n.sev}`; }
    const s = m ? `${m} m` : ''; if (this.noteD !== s) { this.noteD = s; const x = e.lastChild; if (x) x.textContent = s; } if (q.say && this.opts.voix && !this.opts.mute) parler(q.say, clamp01(this.opts.sfx * 1.1));
  },
  hush() { taire(); },
  // messages propres aux nouvelles parties
  partyEvent(e) {
    const r = this.race, me = r.player, S = (t, k = '', d = 1500) => this.msg(t, k, d); switch (e.type) {
      case 'elimine': if (e.car === me) { S(WHY[e.why] || 'Éliminé', 'bad', 2400); this.input.buzz(300); } else this.feed(`${e.car.name} est éliminé`); break;
      case 'niveau': S(`Niveau de recherche ${e.n}`, 'bad'); this.input.buzz(80); break; case 'barrage': S('Barrage devant', 'gold', 1400); break; case 'crevaison': if (e.car === me) { S('Pneus crevés !', 'bad'); this.input.buzz(200); } else this.feed(`${e.car.name} a crevé`); break;
      case 'fuyard': if (r.time > 0.5 || e.n > 1) S(`Fuyard ${e.n} : ${e.car.name}`, 'gold', 1700); break; case 'pris': S('Arrêté !', 'gold'); break; case 'livre': if (e.n < e.of) S(`Sac ${e.n} sur ${e.of} livré`, 'gold'); break; case 'pickup': if (e.car === me && e.kind === 'sac') S('À la planque !', 'gold', 1200); break;
      case 'amorce': S(e.car === me ? 'Tu as la bombe !' : `Bombe : ${e.car.name}`, e.car === me ? 'bad' : '', 1300); if (e.car === me) this.input.buzz(150); break; case 'passe': if (e.car === me) { S('Tu as la bombe !', 'bad', 1200); this.input.buzz(150); } else if (e.by === me) S('Bombe refilée !', 'gold', 1100); break; case 'tic': if (e.car === me) this.input.buzz(30); break;
      case 'passage': this.feed(`Passage ${e.n} : +${e.add.toFixed(1).replace('.', ',')} s`); break; case 'palier': this.palier(); break; case 'morsure': S('Ton fantôme t\'a eu', 'bad', 1200); this.input.buzz(220); break;
      case 'but': { const n = !e.car ? '' : e.csc ? `, contre son camp` : ''; S(e.k ? `But des rouges${n}` : `But !${n}`, e.k ? 'bad' : 'gold', 2200); if (e.car) this.feed(`${e.car.name} marque`); this.slow = 0.4; this.input.buzz(e.k ? 60 : 200); break; } case 'or': S('Égalité : le prochain but gagne', 'gold', 2400); break;
      case 'quilles': S(e.fault ? 'Ligne mordue : zéro' : e.strike ? 'Strike !' : e.spare ? 'Réserve !' : e.d ? `${e.d} quille${e.d > 1 ? 's' : ''}` : 'Rien', e.strike || e.spare ? 'gold' : e.fault || !e.d ? 'bad' : '', 1900); if (e.strike) this.input.buzz(180); break; case 'rigole': S('Dans la rigole', 'bad', 1100); break; case 'atoi': if (r.rules.game.names.length > 1) S(`À toi, ${e.name}`, '', 1300); break;
      case 'penalite': S('Cône : +2 s', 'bad', 700); this.input.buzz(40); break; case 'vide': this.feed('Personne à portée'); break; case 'pret': this.feed(`${this.armName} : prêt`); break; case 'harpon': if (e.o === me) this.feed(`${e.car.name} t'a harponné`); break;
      case 'fin': if (e.title && !me.dead) S(e.title, e.win ? 'gold' : 'bad', 2600); break;
    }
  },
  previewMix(m) { if (this.mode !== 'garage') return; this.garage.show(racerById(m.car), { ...this.me(m.car), up: m.arms ? { engine: 2, tires: 2, armor: 2, gun: 2 } : {}, pure: false }); },
};
