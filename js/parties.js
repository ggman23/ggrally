// Parties à règles et jeux : lancement, tableau de bord, fin, qualifications.
// Ces méthodes s'ajoutent à l'application (voir main.js).
import { ordreCat } from './plateaux.js';
import { SERVICES as GENDARME } from './data/gendarme.js';
import { courseFete, chapeauGagne } from './data/fetes.js';
import { clamp01, esc, hashStr, fmtTime } from './util.js';
import { placeById } from './data/places.js';
import { racerById } from './data/race.js';
import { buildMix, cleanMix, mixPrize, mixScore, dailyMix, dayKey, GOALS, ENGINS_NEUFS } from './mix.js';
import { buildGame, epreuve } from './jeux.js';
import * as S from './missions.js';
import { leconById, noter, recompenses, PRIME_LECON, permisById } from './ecole.js';
import { FAUTES } from './lecon.js';
import { exoById } from './data/adresse.js';
import { exoPar, exoMedals } from './games.js';
import { ARMS } from './arms.js';
import { WHY } from './rules.js';
import * as M from './modes.js';
import { Copilote, fleche, parler, taire } from './copilote.js';
import { QUOI, ciel } from './vie.js';
import { NOMS } from './balade.js';
import { PILOTAGE, bilanPilotage, graineCote, tableCote, partirCote } from './pilotage.js';
import { GAINS } from './style.js';
import { TIRAGES } from './accel.js';
import { estSport, bilanSport } from './matchs.js';
import { SPORTS } from './data/sports.js';
import { ARCADE, EQUIPES, OBJETS } from './data/arcade.js';
import { estArcade, bilanArcade } from './salle.js';
import { TOURS, sensCourt, preparerCol, finirCol, bilanCol, noterEtape, general, finTour } from './grandscols.js';

const $ = (s) => document.querySelector(s), H = 1 / 120, hasard = () => (Math.random() * 1e9) | 0;
const EPREUVE = { tenir: 'Cavale', semer: 'Cavale', butin: 'Braquage', police: 'Patrouille', temps: 'Sablier', survie: 'Survie', jetons: 'Jetons', colis: 'Livraison', duel: 'Duel', soi: 'Contre toi', balade: 'La Côte de Fer' }, NOTE = (r) => (r.racers.length > 3 ? r.player.pos : 0);
const o0cols = (o) => (o.jeu?.sens === 'descend' ? 'En bas ! ' : 'Au sommet ! ');
export const Parties = {
  // --- parties à règles : { mix, x: { from, id, defi, hasard } }
  startMix(mix, x = {}) {
    const m = cleanMix({ ...mix, merite: mix.merite || (this.opts.nitro === 'merite' && !x.mission && !x.lecon && !x.defi) }), big = !!placeById(m.place).big, seed = x.defi ? hashStr('grille/' + x.defi) >>> 1 : hasard(), B = buildMix(m, big, this.me(m.car), seed, !!x.defi && x.defi < ENGINS_NEUFS), mi = x.mission && S.missionById(x.mission); if (mi && ['temps', 'survie'].includes(m.goal)) { B.opts.rules.plafond = mi.e[2]; if (B.opts.vie) B.opts.vie.dur = (mi.e[2].n || 20) * 6; } this.busy = true;
    return this.launch({ kind: 'mix', track: m.place, reverse: m.rev, laps: B.opts.laps, mix: m, x, nuit: B.nuit, inverse: B.inverse, air: x.air || null }, B.E, B.opts);
  },
  startDefi() { const k = dayKey(); return this.startMix(dailyMix(k), { from: 'defi', defi: k }); },
  endMix(o) {
    const r = this.race, m = o.mix, p = r.player, pro = this.pro, d = r.rules.done || {}; if (!r.jeu && !p.gone && (m.goal === 'course' || m.goal === 'derby')) { const t0 = performance.now(); for (let i = 0; i < 120 * 60 && !r.over && performance.now() - t0 < 700; i++) { r.step(H); r.events.length = 0; } r.rank(); }
    const win = p.gone ? false : m.goal === 'tenir' ? r.rules.bank > 0 && d.win : ['course', 'derby', 'elim'].includes(m.goal) ? p.pos === 1 && !p.dead : !!d.win; if (o.x.mission) { this.endMission(o, win); return; } if (o.x.lecon) { this.endLecon(o, win ? d.t ?? r.time : null, 0); return; } const score = mixScore(m, r), key = M.mixKey(m), old = pro.best[key] || null, rec = p.gone ? null : M.putBest(old, score, win); if (rec) { pro.best[key] = rec; const L = Object.keys(pro.best); if (L.length > 200) delete pro.best[L[0]]; }
    const prize = p.gone ? 0 : mixPrize(m, r), out = { win, score, old, rec: !!rec, prize }; pro.cash += prize; const st = pro.stats; st.races++; if (win) { st.wins++; if (GOALS[m.goal].cop) st.cavales++; } if (m.goal === 'police') st.pris += r.rules.runner?.k || 0; if (m.goal === 'derby' && win) st.derby++;
    if (placeById(m.place).cat === 'mini' && m.goal === 'course' && m.n > 2 && !p.gone && !p.dead) pro.tables[m.place] = Math.min(pro.tables[m.place] || 99, p.pos);
    const q = M.findMix(pro, m); if (q && !p.gone) { q.n++; const b = M.putBest(q.best, score, win); if (b) q.best = b; }
    if (o.x.defi && !p.gone) { const z = pro.defi, hier = dayKey(new Date(Date.now() - 864e5)); if (z?.key === o.x.defi) { z.n++; const b = M.putBest(z.best, score, win); if (b) z.best = b; } else pro.defi = { key: o.x.defi, best: M.putBest(null, score, win), n: 1, suite: z && z.key === hier ? z.suite + 1 : 1 }; }
    if (o.x.fete && win) { const f = courseFete(o.x.fete), avant = chapeauGagne(pro.fetes, f.fete); pro.fetes[f.id] = 1; if (!avant && chapeauGagne(pro.fetes, f.fete)) { out.chapeau = f.fete; if (this.opts?.chapeaux === 'tous') pro.chapeau = f.fete; } }
    this.savePro(); this.ui.mixResults(o, r, out); this.suivre({ mode: 'mix', but: m.goal, lieu: m.place, car: m.car, pos: this.rangDe(m.goal, win), gagne: win, fini: !p.gone, meteo: m.meteo, heure: m.heure, vif: +(m.piste > 1), colis: m.colis });
  },
  // le temps est tenu : encaisser, ou remettre la mise en jeu
  palier() { if (this.offer.passe) { this.race.rules.ask = false; this.race.rules.end(true, 'Deux minutes !', 'On te laisse partir'); return; } this.paused = true; this.input.enabled = false; this.input.clear(); this.touchMode(this.input.isTouch); this.sound.ui('buy'); const m = this.offer.mix, v = Math.round((mixPrize(m, { ...this.race, player: this.race.player, rules: { ...this.race.rules, done: { win: true }, bank: this.race.rules.bank } })) / 50) * 50; this.ui.palier(v, this.race.rules); },
  encaisser() { const R = this.race.rules; R.ask = false; R.end(true, 'Encaissé !', `après ${Math.floor(this.race.time / 60)} min ${Math.floor(this.race.time % 60)} s de cavale`); this.resume(); },
  doubler() { this.race.rules.more(); this.resume(); this.msg('Quitte ou double', 'gold', 1500); },

  // --- jeux : football, quilles, adresse
  startGame(j) {
    const g = { ...j }; let seed = hasard(); if (g.jeu === 'cote') { seed = graineCote(this.pro, g); g.table = tableCote(this.track(g.place, false), racerById(g.car), g, seed); if (this.unique(g)) { partirCote(this.pro, g); this.savePro(); } }
    if (g.jeu === 'cols') seed = preparerCol(this.pro, g, this.track(g.place + (g.meteo === 'neige' ? '~neige' : ''), g.sens === 'descend'));
    const B = buildGame(g, this.me(g.car), seed); this.busy = true; return this.launch({ kind: 'jeu', track: B.track, reverse: !!B.reverse, laps: B.laps || 1, jeu: g, nuit: B.nuit, x: {} }, B.E, B.opts);
  },
  // une montée officielle ne se recommence pas
  unique(j) { return j?.jeu === 'cote' && !j.essai && !(j.names?.length > 1); },
  endGame(o) {
    const r = this.race, g = r.rules.game, p = r.player, pro = this.pro, j = o.jeu, out = {}; if (j.mission) { const l = j.jeu === 'lecon'; this.endMission(o, l ? !!r.rules.done?.win : j.jeu === 'foot' ? !!r.rules.done && g.s[0] > g.s[1] : !!r.rules.done, l ? { done: !!r.rules.done?.win, t: g.total } : j.jeu === 'foot' ? { s: g.s.slice() } : { table: g.table() }); return; } if (j.jeu === 'lecon') { this.endLecon(o, r.rules.done?.win ? g.total : null, epreuve(j).exo ? g.pen * 2 : g.pen); return; }
    if (estArcade(j.jeu)) { this.endArcade(o); return; } if (j.jeu === 'cols') { this.endCol(o); return; }
    if (estSport(j.jeu)) { const b = bilanSport(pro, j, g, !!r.rules.done && !p.gone); pro.stats.races++; if (b.win && !b.med) pro.stats.wins++; if (b.fini && b.solo && b.med) this.inscrire(SPORTS[j.jeu].moins ? 'n' : 's', o.track, j.car, b.moi.total, j.trous || j.billes || ''); this.savePro(); this.ui.gameResults(o, r, b); this.suivre({ mode: j.jeu, lieu: o.track, car: j.car, pos: b.pos || 0, gagne: !!b.win, fini: b.fini, medaille: b.m }); return; }
    if (PILOTAGE.includes(j.jeu)) { const b = bilanPilotage(pro, j, g, !!r.rules.done && !p.gone); pro.stats.races++; if (b.win) pro.stats.wins++; if (!(j.names?.length > 1)) this.inscrire(...(j.jeu === 'record' ? ['v', 'sel', j.car, b.v || 0, `${j.prepa.elan}`] : j.jeu === 'derive' ? ['d', j.place, j.car, b.fini ? b.table[0].total : 0, j.tours] : j.jeu === 'accel' ? ['a', `accel-${j.dist}`, j.car, b.t, j.auto ? 'auto' : ''] : ['m', j.place, j.car, b.t, j.boost === false ? 's' : ''])); this.savePro(); this.ui.gameResults(o, r, b); this.suivre({ mode: j.jeu, lieu: o.track, car: j.car, pos: j.jeu === 'cote' && b.t ? b.pos : 0, gagne: !!b.win, fini: b.fini && (j.jeu !== 'cote' || !!b.t), medaille: b.m ?? -1 }); return; } if (!p.gone) {
      if (j.jeu === 'adresse') { const e = exoById(j.exo), par = exoPar(e, p.st, p.car), m = exoMedals(par); out.done = !!r.rules.done?.win; out.t = g.total; out.pen = g.pen; out.medals = m; out.old = pro.adr[`${j.exo}|${j.car}`] || null; out.m = out.done ? m.findIndex((q) => out.t <= q) : -1; if (out.done) { this.inscrire('x', j.exo, j.car, out.t); out.rec = M.putExo(pro, j.exo, j.car, out.t, out.pen, out.m); const was = out.old?.m ?? -1; if (out.m >= 0 && (was < 0 || out.m < was)) { out.prize = [2500, 1500, 800][out.m] - (was >= 0 ? [2500, 1500, 800][was] : 0); pro.cash += out.prize; } } }
      else if (j.jeu === 'quilles') { out.table = g.table(); const k = `quilles/${j.carreaux}`; if (r.rules.done && j.names.length === 1) { const b = M.putBest(pro.best[k], { v: out.table[0].total, t: 'points' }, true); out.old = pro.best[k]?.v; if (b) { pro.best[k] = b; out.rec = true; } } }
      else { out.s = g.s.slice(); out.win = g.s[0] > g.s[1]; if (r.rules.done) { out.prize = Math.round((out.win ? 1800 : 500) * (0.7 + 0.3 * (j.lvl ?? 1)) * (0.8 + 0.2 * j.n) / 50) * 50; pro.cash += out.prize; if (out.win) pro.stats.foot++; } } }
    this.savePro(); this.ui.gameResults(o, r, out); this.suivre({ mode: j.jeu, lieu: o.track, car: j.car, gagne: !!out.win, fini: !!r.rules.done, medaille: out.m ?? -1 });
  },

  // un col fini : le carnet, puis l'étape si c'est celle d'un grand tour
  endCol(o) {
    const r = this.race, p = r.player, j = o.jeu, pro = this.pro, fini = p.finished && !p.dead && !p.gone; if (j.adv === 'peloton') finirCol(r, H); const b = bilanCol(pro, j, r, fini), t = j.tour && pro.cols.cours, me = this.me(j.car); pro.stats.races++; if (b.win) pro.stats.wins++;
    if (t && t.id === j.tour && t.k === j.k) { noterEtape(t, b.table, b.t); t.x += b.chutes; b.tour = { id: t.id, t, k: j.k, L: general(t, me), der: t.k >= TOURS[t.id].E.length }; if (b.tour.der) { b.tour.fin = finTour(pro, t, me); if (b.tour.fin.pos === 1) pro.stats.titles++; } }
    if (b.t) this.inscrire('m', j.place, j.car, b.t, j.part[0] + (j.boost === false ? 's' : ''), j.sens === 'descend'); this.savePro(); this.ui.gameResults(o, r, b); this.suivre({ mode: 'cols', lieu: j.place, car: j.car, pos: b.pos, gagne: b.win, fini: b.fini, medaille: b.m, meteo: j.meteo === 'pluie' ? 'pluie' : undefined });
  },

  // une partie d'arcade : les courses se terminent pour tout le monde, puis on compte
  endArcade(o) {
    const r = this.race, p = r.player, j = o.jeu, pro = this.pro, t0 = performance.now(); if (!p.gone && ['karts', 'radars', 'relais', 'elec', 'descente', 'avalanche', 'jouet'].includes(j.jeu)) { for (let i = 0; i < 120 * 90 && !r.over && r.racers.some((c) => !c.finished && !c.dead) && performance.now() - t0 < 800; i++) { r.step(H); r.events.length = 0; } r.rank(); }
    const b = bilanArcade(pro, j, r); pro.stats.races++; if (b.win) pro.stats.wins++; if (b.fini && ['karts', 'radars', 'elec', 'jouet'].includes(j.jeu) && p.bestLap < 1e9) this.inscrire(...(j.jeu === 'radars' ? ['s', o.track, 'radars', b.val, j.tours] : ['k', o.track, j.jeu === 'elec' ? 'elec' : p.car.id, p.bestLap, '']));
    this.savePro(); this.ui.gameResults(o, r, b); this.suivre({ mode: j.jeu, lieu: o.track, car: j.car, pos: ['karts', 'radars', 'relais', 'elec', 'descente', 'jouet'].includes(j.jeu) ? this.rangDe('course', false) : 0, gagne: !!b.win, fini: b.fini, medaille: b.m ?? -1 });
  },

  // --- école et missions
  startLecon(id) { const l = leconById(id); return l.mix ? this.startMix({ ...l.mix, car: l.car }, { from: 'ecole', lecon: id }) : this.startGame({ jeu: 'lecon', lecon: id, car: l.car }); },
  startMission(id, car) { const m = S.missionById(id), c = S.engins(m).includes(car) ? car : m.cars[0]; return m.mix ? this.startMix({ ...m.mix, car: c }, { from: 'mission', mission: id }) : this.startGame({ ...m.jeu, jeu: m.jeu?.jeu || 'lecon', names: [this.me().name], car: c, mission: id }); },
  look() { const k = this.me(); return { c1: k.color, c2: k.color2, pat: k.pattern, num: k.num }; },
  // la place ne compte que face à trois adversaires au moins, ou quand on gagne
  rangDe(goal, win) { return win ? 1 : ['course', 'derby', 'elim', 'jetons'].includes(goal) ? NOTE(this.race) : 0; },
  endLecon(o, t, pen) {
    const id = o.jeu?.lecon || o.x.lecon, l = leconById(id), pro = this.pro, out = { l, t, pen }; if (t !== null) { Object.assign(out, noter(pro, id, t, pen)); if (out.m >= 0 && (out.avant < 0 || out.m < out.avant)) { out.prize = PRIME_LECON[out.m] - (out.avant >= 0 ? PRIME_LECON[out.avant] : 0); pro.cash += out.prize; } out.gains = recompenses(pro, permisById(l.permis).id, this.look()); } else out.m = -1;
    pro.stats.races++; this.savePro(); this.ui.leconResults(o, this.race, out); if (out.gains?.length) this.sound.ui('buy'); this.suivre({ mode: 'ecole', but: l.mix?.goal, lieu: o.track, car: l.car, medaille: out.m, fini: t !== null });
  },
  endMission(o, win, res = {}) {
    const r = this.race, pro = this.pro, x = o.jeu || o.x, m = S.missionById(x.mission), car = o.jeu ? o.jeu.car : o.mix.car, out = S.noterMission(pro, m, { r, win, out: res, l: m.lecon }), st = pro.stats; st.races++; if (win) st.wins++; if (o.mix?.goal === 'semer' && win || o.mix?.goal === 'tenir' && win) st.cavales++; if (o.mix?.goal === 'police') st.pris += r.rules.runner?.k || 0; if (o.jeu?.jeu === 'foot' && win) st.foot++;
    this.savePro(); this.ui.missionResults(o, r, { ...out, m, win, car, res }); this.suivre({ mode: o.mix ? 'mix' : o.jeu.jeu, but: o.mix?.goal, lieu: o.track, car, pos: this.rangDe(o.mix?.goal, win), gagne: win && o.jeu?.jeu !== 'quilles', reussi: out.ok[0], fini: true, meteo: o.mix?.meteo, heure: o.mix?.heure, vif: +(o.mix?.piste > 1), colis: o.mix?.colis, mission: true });
  },
  // après chaque partie, quel que soit le mode : les contrats avancent

  // --- qualifications : deux tours seul en piste, puis la grille
  async startQualif(o) {
    if (o.kind === 'filiere') return this.qualifFiliere(o);
    const seed = o.seed || hasard(), big = !!placeById(o.track).big, q = { ...o, seed, kind: 'qualif', of: o.kind, laps: 2, but: o.laps }, wet = o.weather === 'pluie' ? 0.75 : 0; await this.launch(q, M.lester(o.champ, [this.mine(o.car, M.tuneOf(this.pro, o.car), big, { slot: 0 })]), { mode: 'chrono', seed, wet, rubber: 0, countdown: 3, sansBoost: o.boost === false });
    const L = M.lester(o.champ, M.pureField(this.pro, { ...o, seed })); this.tt = { quali: M.qualiTimes(this.race.track, L, seed, wet), lines: [], lap: {}, par: 0 };
  },
  endQualif(o) { const p = this.race.player, t = p.laps.length ? Math.min(...p.laps) : null, L = [...this.tt.quali.map((e) => ({ ...e })), { did: 'me', me: true, name: this.me().name, color: this.me().color, car: racerById(o.car), time: t }].sort((a, b) => (a.time ?? 1e9) - (b.time ?? 1e9)); this.tt = null; this.ui.grille(o, L); },
  startGrid(o, L) { const k = { ...o, kind: o.of, laps: o.but, grille: L.map((e) => e.did) }; delete k.of; delete k.but; return this.startPure(k); },

  // --- tableau de bord des règles
  hudParty() {
    const r = this.race, R = r.rules, B = document.body.classList, solo = r.racers.length < 2 || r.mode === 'jeu' && !r.scored, p = r.player; B.toggle('solo', solo || r.mode === 'chrono'); B.toggle('noguns', r.unarmed); const ja = this.offer.jeu?.jeu, karts = ja === 'karts' && this.offer.jeu.objets !== false; B.toggle('nomine', !karts && (!r.special || p.arme === null || (r.unarmed && !p.arme))); B.toggle('soft', r.soft); B.toggle('regles', !!R); B.toggle('nocash', !['career', 'monde'].includes(this.offer.kind) || !!this.offer.royale); B.toggle('rouille', !!r.player?.rouille);
    this.armName = karts ? 'Objet' : r.rules?.game?.pouvoir || ARMS[p.arme || 'mine'].court; $('#touch .mine').textContent = this.armName; $('#h-rules').innerHTML = ''; $('#h-note').className = ''; $('#h-of').textContent = r.player?.cat ? '/' + ordreCat(r, r.player.cat).length : '/' + r.racers.length; const o = this.opts, T = r.track, on = o.copilote === 2 || (o.copilote === 1 && (T.rally || T.col)); this.cop = on && !T.arena && (!r.jeu || ['lecon', 'duel', 'soi'].includes(R?.goal)) && !this.offer.mix?.inverse ? new Copilote(r) : null; this.note = null;
  },
  lapText() { const r = this.race, o = this.offer, R = r.rules; if (o.kind === 'saga') return this.sagaLap(); if (o.spe) return 'Spéciale'; if (o.kind === 'gendarme') return GENDARME[o.gd.type].nom; if (o.vi?.m === 'ecole') return 'Leçon'; if (o.trav) return 'Traversée'; if (o.royale) return R.saut ? 'Parachute' : `Cercle ${R.z.k + 1}/6`; if (SPORTS[o.jeu?.jeu]) return SPORTS[o.jeu.jeu].court; if (ARCADE[o.jeu?.jeu]) return r.jeu || r.track.mont ? ARCADE[o.jeu.jeu].court : o.jeu.jeu === 'trois' && r.monstre ? `Tour ${r.monstre.tour}/${r.monstre.tours}` : null; if (o.kind === 'jeu') return { foot: 'Match', quilles: 'Bowling', adresse: exoById(o.jeu.exo)?.name || 'Adresse', lecon: o.jeu.lecon ? 'Leçon' : 'Mission', derive: 'Dérapage', accel: TIRAGES[r.rules.game.tour] || 'Essai libre', record: 'Record', cote: o.jeu.essai ? 'Montée d\'essai' : 'Course de côte', cols: o.jeu.tour ? `Étape ${o.jeu.k + 1}/${TOURS[o.jeu.tour].E.length}` : sensCourt(o.jeu) }[o.jeu.jeu]; if (o.kind === 'ville') return R.cav ? 'Cavale' : R.quete ? 'Trouve la rue' : R.course ? R.course.f.nom : r.track.def.court; if (o.kind === 'monde') return o.etape ? `Étape ${o.etape}` : R.course ? 'Course' : NOMS[R.reg] || 'La Côte de Fer'; if (r.jeu) return o.passe?.m === 'nous' ? 'Contre nous' : EPREUVE[R.goal] || GOALS[R.goal]?.name || 'Partie'; if (r.monstre) return `Tour ${r.monstre.tour}/${r.monstre.tours}`; if (R?.goal === 'elim') return `${r.racers.filter((c) => !c.dead).length} en course`; return null; },
  chips() {
    const r = this.race, R = r.rules; if (!R || r.countdown > 0 && !r.jeu) return ''; let h = ''; if ((R.police || R.cav) && this.offer.mix?.goal !== 'police') h += `<div class="et" aria-label="Niveau de recherche ${R.stars}">${[1, 2, 3, 4, 5].map((k) => `<i class="${k <= R.stars ? 'on' : ''}"></i>`).join('')}</div>`;
    for (const c of R.hud()) h += `<div class="ch ${c.big ? 'big' : ''} ${c.warn ? 'warn' : ''} ${c.boss ? `geant ${c.vif ? "cible" : ""}` : ''} ${c.or ? 'dore' : ''}" ${c.teinte ? `style="--te:${c.teinte}"` : ''}>${c.sur ? `<em aria-hidden="true">${Array.from({ length: c.sur }, (_, i) => `<i class="${i < c.vies ? 'on' : ''}"></i>`).join('')}</em>` : ''}<b>${c.col ? esc(c.t).split(' – ').map((t, i) => `<span style="color:${c.col[i]}">${t}</span>`).join(' – ') : esc(c.t)}</b>${c.sub ? `<small>${esc(c.sub)}</small>` : ''}${c.p !== undefined ? `<u><i style="width:${Math.round(clamp01(c.p) * 100)}%"></i></u>` : ''}</div>`; return h;
  },
  copStep() {
    const c = this.cop, e = $('#h-note'); if (!c) return; const q = c.read(); if (!q) { if (this.note) { this.note = null; e.className = ''; } return; } const m = Math.max(0, Math.round(q.d / 10) * 10), key = `${q.n.s}/${q.chain?.s}`; if (this.note !== key) { this.note = key; e.innerHTML = `${fleche(q.n)}<b>${q.n.saut ? '' : q.n.sev}</b>${q.chain ? fleche(q.chain, 'puis') : ''}<span></span>`; e.className = `on s${q.n.sev}`; }
    const s = m ? `${m} m` : ''; if (this.noteD !== s) { this.noteD = s; const x = e.lastChild; if (x) x.textContent = s; } if (q.say && this.opts.voix && !this.opts.mute) parler(q.say, clamp01(this.opts.sfx * 1.1));
  },
  hush() { taire(); },
  // --- la piste vivante : l'heure et le ciel en haut à gauche, ce qui s'est passé sur la carte
  heureTxt(v) { if (!v || v.heure === null) return ''; const h = Math.floor(v.heure), m = Math.floor((v.heure - h) * 12) * 5; return `${h} h ${String(m).padStart(2, '0')}, `; },
  vieHud(v) {
    const r = this.race, c = this.hudCache, def = r.track.def, k = v.o.ciel; if (r.countdown > 0) return;
    if (v.pluie > 0.08 !== !!c.pl) { c.pl = v.pluie > 0.08; if (!r.endu && v.genre === 'averses') this.feed(c.pl ? 'Il se met à pleuvoir' : 'La pluie s\'arrête'); } if (v.genre && v.genre !== 'averses' && !c.temp && (v.force > 0.22 || (v.genre === 'brume' && v.brume > 0.5))) { c.temp = true; this.msg(v.genre === 'brume' ? 'La brume s\'épaissit' : ciel(k, def)[0], 'bad', 1900); }
    if (v.heure !== null) { const n = v.heure > 21 || v.heure < 5.6; if (c.nuit !== undefined && c.nuit !== n) this.feed(n ? 'La nuit tombe' : 'Le jour se lève'); c.nuit = n; } if (r.endu || r.derby) return;
    const f = v.prevision(), s = f && Math.max(5, Math.round(f[0] / 5) * 5), t = f && f[0] < 40 ? (f[1] === 'pluie' ? `averse dans ${s} s` : `fin de la pluie dans ${s} s`) : v.pluie > 0.1 && v.genre === 'averses' ? 'pluie' : v.force > 0.22 || v.genre === 'brume' ? ciel(k, def)[0].toLowerCase() : v.eau > 0.3 ? 'piste humide' : ''; const h = this.heureTxt(v), T = h + t; this.setText('#h-wx', T ? (T[0].toUpperCase() + T.slice(1)).replace(/, $/, '') : '');
  },
  vieMap(v, dot) { const cl = (this.tick >> 3) % 2, C = { chute: '#ff7a2e', trou: '#17181a', huile: '#4a4f58', coulee: '#d9b36a', grille: '#ffc21a' }; for (const e of v.evts) if (!e.libre && (e.etat === 2 || (e.etat === 1 && cl))) dot(e.x, e.y, e.etat === 1 ? 9 : 6, C[e.genre], e.genre === 'trou' || e.genre === 'huile' ? '#ff7a2e' : '#17181a', 2.5); if (v.train?.B) for (const b of v.train.B) dot(b.x, b.y, 5, '#e9ecff', '#17181a', 1.5); },
  // messages propres aux nouvelles parties
  partyEvent(e) {
    if (this.enMonde) { this.mondeEvent(e); return; }
    const r = this.race, me = r.player, S = (t, k = '', d = 1500) => this.msg(t, k, d); switch (e.type) {
      case 'alerte': { const [n, t] = QUOI[e.ev.type]; if (e.ev.libre) S(n, e.ev.type === 'ouvre' ? 'gold' : '', 1700); else { S(`${n} devant`, 'bad', 1900); this.input.buzz(70); if (this.cop && this.opts.voix && !this.opts.mute) parler(`Attention, ${n.toLowerCase()}`, clamp01(this.opts.sfx * 1.1)); } this.feed(t); break; }
      case 'train': { const T = r.track, d = Math.min(...r.vie.voie.X.map((x) => ((((x.i - me.i) % T.n) + T.n) % T.n) * T.ds)); if (d < 190) S('Un train arrive', 'bad', 1700); else this.feed('Un train traverse la piste'); break; } case 'crash': if (e.train) { if (e.car === me) { S('Renversé par le train', 'bad', 1900); this.input.buzz(320); } else this.feed(`Le train emporte ${e.car.name}`); } break;
      case 'verse': if (e.car === me) { S('Par terre !', 'bad', 1500); this.input.buzz(240); } else if (e.by === me) { S(`${e.car.name}, par terre !`, 'gold', 1500); this.input.buzz(60); } else this.feed(e.by ? `${e.by.name} pousse ${e.car.name} dans le vide` : e.trou ? `${e.car.name} est tombé` : `${e.car.name} tombe de la table`); break;
      case 'tombe': if (e.car === me) { S('Au fond du trou', 'bad', 1500); this.input.buzz(240); } else this.feed(`${e.car.name} tombe dans le trou`); break; case 'flaque': if (e.car === me && !(r.time - this.aqua < 7 && r.time > this.aqua)) { this.aqua = r.time; this.feed('Aquaplanage !'); this.input.buzz(50); } break;
      case 'piege': if (e.car === me) S('Éboulement déclenché', 'gold', 1300); else if (e.cible === me) { S('Ça tombe sur toi !', 'bad', 1300); this.input.buzz(150); } else this.feed(`${e.car.name} piège ${e.cible.name}`); break;
      case 'elimine': if (e.car === me) { S(WHY[e.why] || 'Éliminé', 'bad', 2400); this.input.buzz(300); } else this.feed(`${e.car.name} est éliminé`); break;
      case 'niveau': S(`Niveau de recherche ${e.n}`, 'bad'); this.input.buzz(80); break; case 'barrage': S('Barrage devant', 'gold', 1400); break; case 'crevaison': if (e.car === me) { S('Pneus crevés !', 'bad'); this.input.buzz(200); } else this.feed(`${e.car.name} a crevé`); break;
      case 'consigne': this.sound.ui('move'); break; case 'geste': if (e.ok) { S(['Bien !', 'Voilà !', 'Parfait !', 'Joli !'][e.k % 4], 'gold', 1100); this.sound.ui('buy'); this.input.buzz(40); } break;
      case 'dit': if (e.t) S(e.t, e.k || '', e.d || 1500); if (e.k === 'bad') this.input.buzz(60); break; case 'controle': S(e.vite ? `${e.kmh} km/h : au rapport` : `${e.kmh} km/h : en règle, −4 s`, e.vite ? 'gold' : 'bad', 1400); this.input.buzz(e.vite ? 50 : 120); this.sound.ui(e.vite ? 'buy' : 'no'); break;
      case 'fuyard': if (r.time > 0.5 || e.n > 1) S(`Fuyard ${e.n} : ${e.car.name}`, 'gold', 1700); break; case 'pris': S('Arrêté !', 'gold'); break; case 'livre': if (e.n < e.of) S(e.colis ? `Livré, encore ${e.of - e.n}` : `Sac ${e.n} sur ${e.of} livré`, 'gold'); break; case 'fele': S(r.rules.etat < 0.35 ? 'Il ne reste presque rien' : 'Attention, fragile !', 'bad', 1000); this.input.buzz(90); break; case 'cible': if (e.n < e.of) S(`Cible ${e.n} sur ${e.of}`, 'gold', 1000); break; case 'faute': S(`${FAUTES[e.k][1]} : +${FAUTES[e.k][0]} s`, 'bad', 900); this.input.buzz(60); break; case 'pickup': if (e.car === me && e.kind === 'sac') S('À la planque !', 'gold', 1200); break;
      case 'defaut': { const M = r.monstre; if (!M) break; if (e.k === 'ouvert') { S(M.id === 'broyeur' ? 'Trémie ouverte : tire !' : 'Surchauffe : tire !', 'gold', 1500); this.input.buzz(40); } else if (e.k === 'verrou') { S('Missiles !', 'bad', 1100); this.input.buzz(120); } else if (e.k === 'benne') S('Benne levée : écarte-toi', 'bad', 1300); else if (e.k === 'reservoir') { S(M.B.hp > M.B.hpMax * 0.12 ? 'Réservoir vidé, change de côté' : 'Réservoir vidé', 'gold', 2200); this.slow = 0.5; this.input.buzz(200); } break; }
      case 'pole': S(e.k > 0 ? 'Les voitures s\'attirent' : 'Les voitures se repoussent', '', 1200); break; case 'savon': if (e.on) { S('Ça glisse !', 'bad', 1100); this.input.buzz(60); } break; case 'taille': if (e.car === me) { S(e.k < 0.7 ? 'Tout petit !' : e.k < 1 ? 'Petit' : e.k === 1 ? 'Taille normale' : e.k < 1.5 ? 'Gros' : 'Énorme !', e.k === 1 ? '' : 'gold', 1200); } break;
      case 'echange': if (e.a === me || e.b === me) { const o = e.a === me ? e.b : e.a; S(`Tu prends la place de ${o.name}`, me.prog > o.prog ? 'gold' : 'bad', 1700); this.input.buzz(120); } else this.feed(`${e.a.name} et ${e.b.name} échangent leur place`); break; case 'decharge': if (e.car === me) { S('Décharge !', 'bad', 700); this.input.buzz(110); } break;
      case 'amorce': S(e.car === me ? 'Tu as la bombe !' : `Bombe : ${e.car.name}`, e.car === me ? 'bad' : '', 1300); if (e.car === me) this.input.buzz(150); break; case 'passe': if (e.car === me) { S('Tu as la bombe !', 'bad', 1200); this.input.buzz(150); } else if (e.by === me) S('Bombe refilée !', 'gold', 1100); break; case 'tic': if (e.car === me) this.input.buzz(30); break;
      case 'double': if (e.nom) { S(e.moi ? 'Ton propre double : +2 s' : `${e.nom} : +2 s`, 'bad', 1300); this.input.buzz(180); break; } S(e.k === 'temps' ? 'Trop lent' : `Ton tour ${e.tour} t'a eu`, 'bad', 1500); this.input.buzz(240); if (e.n > 0) this.feed(e.n > 1 ? `Encore ${e.n} vies` : 'Dernière vie', 'bad'); break;
      case 'vie': this.feed(`${e.tour} tours : une vie de plus`, 'good'); this.sound.ui('buy'); break;
      case 'tourdouble': { const d = e.d; if (!d) break; if (e.n === 1) S(d.sens < 0 ? 'Ton premier tour arrive de face' : 'Ton premier tour est devant toi', '', 2300); else this.feed(`Ton tour ${e.n} entre en piste${d.sens < 0 ? ', à contresens' : ''}`); this.input.buzz(40); break; }
      case 'passage': this.feed(`Passage ${e.n} : +${e.add.toFixed(1).replace('.', ',')} s`); break; case 'palier': this.palier(); break; case 'morsure': S('Ton fantôme t\'a eu', 'bad', 1200); this.input.buzz(220); break;
      case 'but': { if (e.muet) { this.slow = 0.5; this.input.buzz(e.k ? 60 : 180); break; } const n = !e.car ? '' : e.csc ? `, contre son camp` : ''; S(e.k ? `But des rouges${n}` : `But !${n}`, e.k ? 'bad' : 'gold', 2200); if (e.car) this.feed(`${e.car.name} marque`); this.slow = 0.4; this.input.buzz(e.k ? 60 : 200); break; } case 'or': S('Égalité : le prochain but gagne', 'gold', 2400); break;
      case 'quilles': S(e.fault ? 'Ligne mordue : zéro' : e.strike ? 'Strike !' : e.spare ? 'Réserve !' : e.d ? `${e.d} quille${e.d > 1 ? 's' : ''}` : 'Rien', e.strike || e.spare ? 'gold' : e.fault || !e.d ? 'bad' : '', 1900); if (e.strike) this.input.buzz(180); break; case 'rigole': S('Dans la rigole', 'bad', 1100); break; case 'atoi': if ((r.rules.game.noms || r.rules.game.names).length > 1) S(`À toi, ${e.name}`, '', 1300); break;
      case 'penalite': S('Cône : +2 s', 'bad', 700); this.input.buzz(40); break; case 'vide': this.feed('Personne à portée'); break; case 'pret': this.feed(`${this.armName} : prêt`); break; case 'harpon': if (e.o === me) this.feed(`${e.car.name} t'a harponné`); break;
      case 'style': if (e.car === me) { this.style(e); this.sound.ui('move'); } break;
      case 'derape': if (e.rate) { S(e.k === 'mur' ? `Mur : ${e.n} points perdus` : `Tête-à-queue : ${e.n} points perdus`, 'bad', 1300); this.input.buzz(130); } else { S(`+${e.n}${e.liens > 1 ? ', enchaîné' : ''}`, e.n > 900 ? 'gold' : '', 1100); this.sound.ui(e.n > 900 ? 'buy' : 'move'); } break; case 'enchaine': this.input.buzz(25); break; case 'touchette': this.feed('Mur touché : multiplicateur réduit'); this.input.buzz(50); break; case 'sifflet': S('C\'est à toi', 'gold', 800); break;
      case 'poste': { if (e.alt && e.d === null) break; const v = (Math.abs(e.d ?? 0) < 10 ? 2 : 1), d = e.d === null ? '' : `${e.d > 0 ? '+' : '−'}${Math.abs(e.d).toFixed(v).replace('.', ',')} s`; S(d ? `${d}, ${e.pl === 1 ? 'en tête' : `${e.pl}e temps`}` : `Poste ${e.k}`, d ? (e.d <= 0 ? 'gold' : 'bad') : '', 2100); this.input.buzz(e.d !== null && e.d <= 0 ? 90 : 40); this.sound.ui(e.d !== null && e.d <= 0 ? 'buy' : 'move'); break; }
      case 'sel': { const K = (v) => v.toFixed(1).replace('.', ','); if (e.k === 'borne') S(`${Math.round(e.v)} km/h${e.d === null ? '' : `, ${e.d >= 0 ? '+' : '−'}${Math.abs(e.d).toFixed(0)}`}`, e.d === null ? '' : e.d >= 0 ? 'gold' : 'bad', 900); else if (e.k === 'entree') { S('Kilomètre lancé', 'gold', 900); this.input.buzz(40); } else if (e.k === 'passe') { S(`${K(e.v)} km/h`, 'gold', 2600); this.input.buzz(90); } else if (e.k === 'casse') { S('Moteur cassé', 'bad', 1800); this.input.buzz(260); } else if (e.k === 'tete' || e.k === 'pneu') { S(e.k === 'pneu' ? 'Un pneu éclate !' : 'Tête-à-queue !', 'bad', 1800); this.input.buzz(300); } break; }
      case 'accel': if (e.k === 'chauffe') { if (e.tour) S(TIRAGES[e.tour], '', 1500); } else if (e.k === 'faux') S(e.car === me ? 'Faux départ !' : `${e.car.name} part trop tôt`, e.car === me ? 'bad' : 'gold', 1700); else if (e.car === me && e.k === 'depart') { S(e.q === 'parfait' ? 'Départ parfait' : e.q === 'patine' ? 'Ça patine !' : 'Le moteur s\'étouffe', e.q === 'parfait' ? 'gold' : 'bad', 900); this.input.buzz(e.q === 'parfait' ? 40 : 160); } else if (e.car === me && e.k === 'vitesse') { S(e.q === 2 ? 'Parfait' : e.q ? 'Bien' : e.tard ? 'Trop tard' : 'Trop tôt', e.q === 2 ? 'gold' : e.q ? '' : 'bad', 600); this.input.buzz(e.q === 2 ? 25 : 60); } else if (e.car === me && e.k === 'arrivee') S(`${e.t.toFixed(3).replace('.', ',')} s`, 'gold', 2200); break;
      case 'sport': if (e.t) S(e.t, e.k, e.d); if (e.fil) this.feed(e.fil); if (e.buzz) this.input.buzz(e.buzz); break; case 'bosse': this.input.buzz(18); break; case 'batteur': if (e.fort) this.input.buzz(25); break; case 'frappe': this.input.buzz(30); break; case 'rentre': this.input.buzz(90); break;
      // les grands cols
      case 'chauffe': if (e.car === me) { S(e.k === 'moteur' ? 'Le moteur chauffe !' : 'Les freins fument !', 'bad', 1700); this.feed(e.k === 'moteur' ? 'Lève le pied deux secondes, ou coupe la nitro' : 'Freine moins souvent, plus fort et plus tôt', 'bad'); this.input.buzz(110); } break;
      case 'ravin': if (e.car === me) { S(e.casse ? `À travers ${e.casse === 'rail' ? 'la glissière' : 'le parapet'} !` : 'Dans le ravin !', 'bad', 2200); this.slow = 0.42; this.input.buzz(260); } else this.feed(`${e.car.name} est tombé dans le ravin`); break; case 'tonneau': if (e.car === me) this.input.buzz(Math.min(220, 50 + e.v * 9)); break;
      case 'sommet': if (r.track.col) S(`${o0cols(this.offer)}${fmtTime(e.t)}`, 'gold', 2400); this.input.buzz(150); break;
      // la salle d'arcade
      case 'objet': if (e.car === me) { this.armName = e.k ? OBJETS[e.k].nom.split(' ').pop().replace(/^t/, 'T') : 'Objet'; this.hudCache.mines = null; $('#touch .mine').textContent = this.armName; if (e.k) this.input.buzz(25); } break;
      case 'talonne': S(this.race.rules.game?.nuee ? 'La nuée est sur toi !' : 'Elle est sur toi !', 'bad', 1100); this.input.buzz(130); break; case 'eclateboule': if (e.car === me) { S(e.nuee ? 'Bombe de lave !' : 'Boule de neige !', 'bad', 900); this.input.buzz(160); } break; case 'enseveli': if (e.car !== me) this.feed(`${e.car.name} ${e.nuee ? 'disparaît dans la cendre' : 'disparaît sous la neige'}`); else this.input.buzz(400); break;
      case 'toupie': if (e.car === me) { S('En toupie !', 'bad', 1100); this.input.buzz(240); } else if (e.by === me) { S(`${e.car.name} en toupie`, 'gold', 1100); this.input.buzz(40); } break; case 'eclate': if (e.car === me) this.feed('Ta bulle a pris le coup'); break;
      case 'orage': S(e.car === me ? 'Orage sur les autres !' : `Orage de ${e.car.name}`, e.car === me ? 'gold' : 'bad', 1400); if (e.car !== me) this.input.buzz(150); break; case 'fusee': if (e.car === me && !e.fin) S('Remorqueur !', 'gold', 1300); else if (!e.fin) this.feed(`${e.car.name} se fait remorquer`); break;
      case 'zone': if (r.time > 1) S('La zone a bougé', '', 1200); break;
      case 'drapeau': { const n = me.camp === e.camp, eq = EQUIPES[e.camp][1].toLowerCase(); if (e.k === 'marque') { S(e.car === me ? 'Drapeau rapporté !' : n ? `${e.car.name} marque pour toi` : 'Ils ont marqué', n ? 'gold' : 'bad', 1900); this.input.buzz(n ? 160 : 60); } else if (e.k === 'pris') { if (e.car === me) { S('Rentre à ta base !', 'gold', 1600); this.input.buzz(90); } else if (n) S(`${e.car.name} vole ton drapeau`, 'bad', 1500); else this.feed(`${e.car.name} a leur drapeau`); } else if (e.k === 'lache') { if (e.car === me) { S('Drapeau perdu !', 'bad', 1300); this.input.buzz(200); } else this.feed(`${e.car.name} lâche le drapeau des ${eq}`); } else this.feed(`Le drapeau des ${eq} est rentré`); break; }
      case 'radar': if (e.car === me) { S(`${e.v} km/h`, e.rec ? 'gold' : '', 1100); this.input.buzz(e.rec ? 60 : 25); } else if (e.rec && r.time > 5) this.feed(`${e.car.name} : ${e.v} km/h au radar ${e.k + 1}`); break;
      case 'engin': if (e.car === me && this.offer?.engins && this.tt) { this.view.setGhosts(this.view.ghosts.map(({ g, s, t, u, wa, ...q }) => ({ ...q, car: me.car }))); this.tt.view = this.view.ghosts; } if (e.car === me && !e.muet) { S(me.car.name, 'gold', 1500); this.input.buzz(80); this.hudCache.spd = null; } break;
      case 'detendu': S('Ressort à plat', 'bad', 1300); this.input.buzz(120); break; case 'cle': if (e.car === me) this.input.buzz(30); break;
      case 'derail': if (e.car === me) { S('Dans le décor !', 'bad', 1400); this.input.buzz(280); } else this.feed(`${e.car.name} sort du rail`); break; case 'cogne': if (e.car === me) this.input.buzz(e.dur ? 160 : 60); break; case 'pot': if (e.car === me) S('Splash !', 'gold', 900); break;
      case 'fin': if (e.title && !me.dead) S(e.title, e.win ? 'gold' : 'bad', 2600); break;
    }
  },
  // turbo mérité : ce qui vient de le remplir, sans boucher la vue
  style(e) { this.feed(`Nitro +${e.n} : ${GAINS[e.k] || e.k}`, 'good'); },
  previewMix(m) { if (this.mode !== 'garage') return; this.garage.show(racerById(m.car), { ...this.me(m.car), up: m.arms ? { engine: 2, tires: 2, armor: 2, gun: 2 } : {}, pure: false }); },
};
