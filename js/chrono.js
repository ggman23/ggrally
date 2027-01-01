// Chrono approfondi : moniteur, écarts virage par virage, secteurs, exercice sur un virage, analyse.
// Ces méthodes s'ajoutent à l'application (voir main.js).
import { placeById } from './data/places.js';
import { racerById, kmhDe } from './data/race.js';
import { makeProfile } from './ai.js';
import { Ghost } from './ghost.js';
import { gapTxt } from './uimodes.js';
import { vault } from './save.js';
import * as M from './modes.js';
import * as X from './telemetrie.js';
import { TON } from './vision.js';
import { brider } from './conduite.js';
import * as V from './vrais.js';

const $ = (s) => document.querySelector(s), LILAS = '#c9a2ff', OR = '#ffc21a';
// perdu ou gagné sur un petit bout de piste : secondes par cent mètres
export const teinte = (d) => (d > 0.006 ? TON.PERTE : d < -0.006 ? TON.GAIN : TON.NEUTRE);

export const Chrono = {
  // --- le moniteur : la même voiture, menée par un pilote artificiel. Gardé en mémoire, circuit par circuit.
  async moniteur(o) {
    const T = this.track(o.track, o.reverse), big = !!T.big, up = o.tuned ? M.tuneOf(this.pro, o.car) : {}, E = this.mine(o.car, up, big, { slot: 0 }); if (o.vrai) E.stats = V.caler(V.vraiById(o.vrai), T, E.stats); const k = [o.track, +!!o.reverse, T.len.toFixed(1), JSON.stringify(E.stats), M.optK(o)].join('|'), L = (this.monis ||= new Map()); if (L.has(k)) return L.get(k);
    const m = new X.Moniteur(T, E, undefined, o.boost === false, M.enSimu(o), !!o.portes); for (;;) { const t = performance.now(); let fin = false; while (!fin && performance.now() - t < 24) fin = m.avance(240); if (fin) break; await new Promise((r) => setTimeout(r, 0)); }
    let out = null; if (m.ok) { const f = [m.fantome(false), m.fantome(true)]; out = { T, tour: m.tour(false), depart: m.tour(true), f, Q: X.decouper(T, m.tour(false)), tiers: X.tiers(T, makeProfile(m.r.Tp, M.enSimu(o) ? brider(E.stats) : E.stats, 0.95)) }; } L.set(k, out); if (L.size > 8) L.delete(L.keys().next().value); return out;
  },
  // le relevé du meilleur tour connu ; à défaut, ce qu'on peut tirer de son fantôme
  async releve(o, T, rec, g) { if (!rec.lap) return null; const s = await vault.get(M.telKey(o)), x = s && X.decoder(s); if (X.memeCircuit(x, T) && Math.abs(x.time - rec.lap.t) < 0.02) return x; return g ? X.deFantome(g, T, rec.lap.t) : null; },

  // --- pendant l'essai
  async armTel(o, tt, lapG) {
    const r = this.race, T = r.track, s = this.ui.s[o.cent ? 'cent' : 'tt']; tt.tel = new X.Telem(r); tt.flash = s.flash; tt.fan = s.fantome; const mon = (tt.mon = await this.moniteur(o)); tt.Q = mon?.Q || null; tt.tiers = mon?.tiers || null; tt.recT = await this.releve(o, T, tt.rec, lapG); tt.kmh = kmhDe(r.player.car, T.big); await this.armIdeal(o, tt, s); this.viseRef(true);
  },
  // à qui se compare-t-on ? au record s'il existe et qu'on ne demande pas le moniteur
  viseRef(depart = false) { const tt = this.tt; if (!tt) return; const mon = tt.mon && (depart ? tt.mon.depart : tt.mon.tour); tt.ref = tt.fan === 'ideal' && tt.idl || !['moniteur', 'cent'].includes(tt.fan) && (tt.sesT || tt.recT) || mon || null; tt.parMon = tt.ref === mon; if (!tt.Q && tt.ref) tt.Q = X.decouper(this.race.track, tt.ref); tt.q = 0; tt.s = 0; tt.dQ = 0; tt.dS = 0; tt.kp = 0; },
  telStep(dt) { const tt = this.tt; if (this.boucle) { const e = this.boucle.step(dt); if (e) this.passe(e); return; } if (tt?.tel) tt.tel.step(dt); },
  // un tour de plus : le meilleur de la séance devient la référence
  telTour(e) { const tt = this.tt, x = tt?.tel?.tours[tt.tel.tours.length - 1]; if (!x) return; tt.dLast = x; if (e.best) tt.sesT = x; this.tourIdeal(x); if (tt.monG) { const g = new Ghost(tt.mon.f[0], this.race.track); if (g.ok) { tt.monG.ghost = g; const v = this.view.ghosts.find((q) => q.mon); if (v) v.ghost = g; } } this.viseRef(false); this.peindre(true); },
  // appelé à chaque image : secteur franchi, virage fini, carte peinte
  telHud() {
    const tt = this.tt, r = this.race, p = r.player; if (!tt?.ref || !tt.Q || r.countdown > 0 || p.finished) return; const x = tt.tel.x, k = tt.tel.k - 1; if (k < 1) return; const d = (i) => x.t[i] - tt.ref.t[i], T = r.track;
    if (tt.tiers && tt.flash !== 'rien' && tt.s < 2 && k * X.PAS >= tt.tiers[tt.s]) { const i = Math.round(tt.tiers[tt.s] / X.PAS), dd = d(i), a = tt.s ? Math.round(tt.tiers[tt.s - 1] / X.PAS) : 0, t = x.t[i] - (a ? x.t[a] : 0); this.secteur(tt.s + 1, t, !tt.s && x.arret !== tt.ref.arret ? null : dd - tt.dS); tt.dS = dd; tt.s++; }
    const q = tt.Q[tt.q]; if (q && k >= q.a) { const dd = d(q.a), e = dd - tt.dQ; tt.dQ = dd; tt.q++; if (tt.flash === 'virages' && !(q.de === 0 && x.arret !== tt.ref.arret)) this.feed(`${q.nom} : ${gapTxt(e)}`, Math.abs(e) < 0.035 ? '' : e < 0 ? 'good' : 'bad'); }
    if (this.tick % 6 === 0) this.peindre();
  },
  secteur(n, t, d) { const b = $('#lapbox'); b.innerHTML = `<div class="t"><small>Secteur ${n}</small><strong>${t.toFixed(2).replace('.', ',')}</strong>${d === null ? '' : `<b class="${d < 0 ? 'good' : 'bad'}">${gapTxt(d)}</b>`}</div>`; b.className = 'on'; clearTimeout(this.lt); this.lt = setTimeout(() => (b.className = ''), 2200); },
  // la petite carte se colore derrière la voiture : vert gagné, rouge perdu
  peindre(neuf = false) {
    const m = this.map, tt = this.tt, T = this.race.track; if (!m || !tt?.ref) return; if (!m.p) { m.p = document.createElement('canvas'); m.p.width = m.W; m.p.height = m.Ht; m.pg = m.p.getContext('2d'); m.pg.lineCap = 'round'; m.pg.lineJoin = 'round'; } if (neuf) { m.pg.clearRect(0, 0, m.W, m.Ht); tt.kp = 0; return; }
    const x = tt.tel.x, k = tt.tel.k - 1, P = 8, d = (i) => x.t[i] - tt.ref.t[i]; if (!tt.kp && x.arret !== tt.ref.arret) { if (k < 20) return; tt.kp = 20; } while (tt.kp + P <= k) { const a = tt.kp, b = (tt.kp += P), i0 = Math.round((a * X.PAS) / T.ds), i1 = Math.round((b * X.PAS) / T.ds); m.pg.strokeStyle = teinte(((d(b) - d(a)) * 100) / (P * X.PAS)); m.pg.lineWidth = T.big ? 6 : 9; m.pg.beginPath(); for (let i = i0; i <= i1; i++) m.pg.lineTo(T.px[i % T.n] * m.s + m.ox, T.py[i % T.n] * m.s + m.oy); m.pg.stroke(); }
  },
  // garde le relevé du meilleur tour avec son fantôme, et de quoi analyser l'essai
  telFin(o, rec) {
    const tt = this.tt, L = tt.tel?.tours; if (!L?.length) return null; const best = L.reduce((a, b) => (b.time < a.time ? b : a)); if (rec.lap) vault.put(M.telKey(o), X.coder(best));
    return { o: { track: o.track, reverse: !!o.reverse, car: o.car, tuned: !!o.tuned, boost: o.boost, conduite: o.conduite, portes: !!o.portes, laps: o.laps }, tours: L.filter((x, i) => x === best || i >= L.length - 59).map((x) => ({ id: 't' + x.n0, nom: `Tour ${x.n0 + 1}`, x })), rec: tt.recT ? { id: 'rec', nom: rec.lap ? 'Ancien record' : 'Record', x: tt.recT } : null, best: 't' + best.n0, idl: tt.idl && L.length + (tt.recT ? 1 : 0) > 1 ? { id: 'idl', nom: 'Tour idéal', x: tt.idl } : null };
  },

  // --- l'analyse
  // ouvre l'écran, le temps que le moniteur fasse son tour si besoin
  async analyser(d, retour) {
    const jeton = (this.anaJ = (this.anaJ || 0) + 1), T = this.track(d.o.track, d.o.reverse); this.ui.analyse({ ...d, T, attente: true }, retour); await new Promise((r) => setTimeout(r, 30)); const mon = await this.moniteur(d.o); if (jeton !== this.anaJ || this.ui.screen !== 'analyse') return; this.ui.analyse({ ...d, T, mon: mon && { id: 'mon', nom: 'Le moniteur', x: mon.tour, dep: mon.depart }, Q: mon?.Q, tiers: mon?.tiers }, retour);
  },
  async analyserRecord(o) { const T = this.track(o.track, o.reverse), rec = M.recOf(this.pro, o), s = await vault.get(M.ghostKey(o, 0)), g = s && new Ghost(s, T), x = await this.releve(o, T, rec, g?.ok ? g : null); if (!x) { this.ui.motTT('Ce record n\'a pas de fantôme sur cet appareil : il n\'y a rien à analyser.'); this.sound.ui('no'); return; } this.analyser({ o: { track: o.track, reverse: !!o.reverse, car: o.car, tuned: !!o.tuned, boost: o.boost, conduite: o.conduite, portes: !!o.portes, laps: o.laps }, tours: [], rec: { id: 'rec', nom: 'Record', x }, best: 'rec' }, 'setup'); },

  // --- travailler un virage, en boucle
  async startVirage(o) { const big = !!placeById(o.track).big, up = o.tuned ? M.tuneOf(this.pro, o.car) : {}; await this.launch({ ...o, kind: 'virage', laps: 999 }, [this.mine(o.car, up, big, { slot: 0 })], { mode: 'chrono', seed: 1, rubber: 0, countdown: 3, sansBoost: o.boost === false, simu: M.enSimu(o) }); },
  armBoucle(o) {
    const r = this.race, T = r.track, x = o.vx, car = racerById(o.car); this.boucle = new X.Boucle(r, x.q, x.ref, kmhDe(car, T.big)); const L = []; const f = x.moni && x.f ? new Ghost(x.f, T) : null; if (f?.ok) L.push({ ghost: f, car, color: LILAS, name: 'Moniteur', lap: true, ref: x.ref.time }); this.tt = { rec: { race: {} }, lines: [], par: 0, lap: L[0] || {}, virage: true }; this.view.setGhosts(L);
  },
  passe(e) { if (e.rate) { this.msg('On reprend', '', 700); return; } const n = this.boucle.L.length; this.msg(gapTxt(e.d), e.d < 0.035 ? 'gold' : 'bad', 1500); this.feed(e.dit, e.d < 0 ? 'good' : ''); this.sound.ui(e.rec ? 'buy' : 'click'); if (n % 5 === 0) this.input.buzz(30); },
  gapsVirage(row) { const b = this.boucle, t = b.top, e = b.ecart, s = (v) => v.toFixed(2).replace('.', ','); return row(LILAS, 'Référence', s(b.z.t)) + (t ? row(OR, 'Ton mieux', s(t.t), t.d < 0 ? 'good' : '') : '') + (e !== null ? row(this.race.player.color, 'Écart', gapTxt(e), e < 0.035 ? 'good' : 'bad') : ''); },
  finVirage() { const o = this.offer, b = this.boucle, v = { n: b.L.length, d: b.top?.d ?? null }; this.boucle = null; this.tt = null; this.swap(() => { this.ensureGarage(); this.previewPure(o.car); this.ui.m = 'tt'; this.ui.revenirAnalyse(o.vx.q, v); }); },
};
