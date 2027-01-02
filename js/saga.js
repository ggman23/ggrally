// Les modes à histoire côté jeu : le même circuit à quatre époques, les moments de légende, le vrai rallye et les routes
// à embranchements. S'ajoute à l'application (voir main.js) ; les règles vivent chacune dans leur fichier.
import { EPOQUES, ANS, POINTS } from './data/epoques.js';
import { momentById } from './data/moments.js';
import { engagesM, optionsM, poser, juger, noterM } from './moments.js';
import { Compte } from './fourches.js';
import { classer, PENALITE } from './rallycross.js';
import { Temoin } from './temoin.js';
import * as R from './rallye.js';
import * as G from './grandes.js';
import { chargerVille } from './ville.js';
import * as M from './modes.js';
import { DRIVERS } from './data/drivers.js';
import { racerById, raceStats, field } from './data/race.js';
import { placeById } from './data/places.js';
import { rng, clamp } from './util.js';
import { vivant } from './vie.js';
import { gapTxt } from './uimodes.js';

const $ = (s) => document.querySelector(s), H = 1 / 120, hasard = () => ((Math.random() * 1e9) | 0) || 1;
const vide = { n: 0 };
export const SAGAS = ['epoques', 'moments', 'rallye', 'fourche', 'rx', 'tauto', 'saison', 'raid10'];
export const sansReprise = (m) => m === 'rallye' || G.estGrande(m); // là où chaque étape ne se court qu'une fois
export const estSaga = (m) => SAGAS.includes(m);
const VENT = { sec: null, pluie: null, averses: 'averses', brume: 'brume', tempete: 'tempete' };

export const Saga = {
  // --- à travers les époques -------------------------------------------------------------
  // j : { place, format: 'serie' | année, lvl, film }
  startEpoques(j) { const an = j.format === 'serie' ? ANS[0] : +j.format; this.epo = { ...j, k: 0, L: [], graine: hasard(), noms: null }; return this.courirEpoque(an); },
  courirEpoque(an) {
    const E = this.epo, ep = EPOQUES[an], track = an === 2026 ? E.place : `${E.place}~${an}`, car = racerById(ep.car), big = true, T = this.track(track, false), st = raceStats(car, {}, big), par = M.parLap(T, car), laps = clamp(Math.round(ep.vise / par), 1, 4), G = rng(E.graine), D = field(DRIVERS, 7, G), k = [0.945, 0.972, 1][E.lvl ?? 1];
    const L = D.map((d) => { const s = { ...st }; for (const q of ['vmax', 'acc', 'grip']) s[q] *= k * G.range(0.985, 1.015); return { did: d.id, name: d.name, color: d.color, color2: d.helmet[1], pattern: d.helmet[3], num: 11 + G.int(0, 80), car, up: {}, stats: s, skill: 0.84 + 0.13 * G(), aggr: 0.4 }; });
    return this.launch({ kind: 'saga', saga: { m: 'epoques', an, par }, track, reverse: false, car: ep.car, laps, film: E.film === false ? 0 : ep.film }, this.gridUp(L, this.mine(ep.car, {}, big), 0.6), { mode: 'course', seed: E.graine + an, sansBoost: an < 1950, rubber: 0.7 });
  },
  epoqueSuivante() { const E = this.epo, i = ANS.indexOf(this.offer.saga.an); if (E?.format === 'serie' && ANS[i + 1]) { E.k = i + 1; return this.courirEpoque(ANS[i + 1]); } return this.toModes('epoques'); },
  finEpoque(o, r) {
    const E = this.epo, an = o.saga.an, p = r.player, tour = p.laps.length ? Math.min(...p.laps) : null, fini = p.finished && !p.gone, T = r.order.map((c, i) => ({ did: c.did, name: c.name, color: c.color, moi: c === p, pos: i + 1, t: c.finished ? c.finishTime : null, best: c.laps.length ? Math.min(...c.laps) : null, pts: c === p && !fini ? 0 : POINTS[i] || 0 }));
    E.L = E.L.filter((e) => e.an !== an); E.L.push({ an, pos: fini ? p.pos : T.length, tour, pts: fini ? POINTS[p.pos - 1] || 0 : 0, T }); const rec = ((this.pro.epo ||= {})[E.place] ||= { t: {}, p: 0, v: 0 }), old = rec.t[an] || null; if (tour && (!old || tour < old)) rec.t[an] = tour;
    const out = { an, T, tour, old, prize: fini ? [1500, 1000, 700, 500, 300, 200, 100, 100][p.pos - 1] || 0 : 0 }; if (E.format === 'serie') { const C = new Map(); for (const e of E.L) for (const q of e.T) { const c = C.get(q.did) || { did: q.did, name: q.name, color: q.color, moi: q.moi, pts: 0 }; c.pts += q.pts; C.set(q.did, c); } out.C = [...C.values()].sort((a, b) => b.pts - a.pts || b.moi - a.moi); out.der = an === 2026; if (out.der) { out.rang = out.C.findIndex((c) => c.moi) + 1; const pts = out.C.find((c) => c.moi).pts; if (pts > rec.p) rec.p = pts; if (out.rang === 1) rec.v++; out.prize += [4000, 2000, 1000][out.rang - 1] || 0; } }
    if (tour) this.inscrire('g', o.track, o.car, tour, '', false); this.pro.cash += out.prize; return out;
  },

  // --- moments de légende --------------------------------------------------------------------
  startMoment(id, menu = 'moments') {
    const m = momentById(id), big = !!placeById(m.lieu).big, seed = hasard(), car = racerById(m.car), L = engagesM(m, this.mine(m.car, {}, big), seed), i = m.av.length; L.forEach((e, k) => { if (k !== i) e.color ||= '#888'; });
    return this.launch({ kind: 'saga', saga: { m: 'moments', id, menu }, track: m.lieu, reverse: !!m.rev, car: m.car, laps: m.tours, nuit: m.heure === 'nuit', film: placeById(m.lieu).epoque ? EPOQUES[placeById(m.lieu).epoque].film : 0, pose: (r) => poser(r, m) }, L, { ...optionsM(m, seed), wet: m.pluieS || (m.meteo === 'pluie' ? 0.75 : 0), vie: vivant({ heure: ['soir', 'aube'].includes(m.heure) ? m.heure : null, ciel: VENT[m.meteo] }, seed) });
  },

  // --- vrai rallye --------------------------------------------------------------------------------
  trR(k = this.pro.rallye.k) { const s = R.speciale(this.pro.rallye, k); return this.track(s.track, s.reverse); },
  nouveauRallye(j) { this.pro.rallye = R.nouveau(j.id, j.car, j.lvl, hasard()); this.savePro(); },
  startSpeciale() {
    const o = this.pro.rallye, s = R.speciale(o), T = this.track(s.track, s.reverse), seed = o.seed + o.k, st = R.statsR(o.car, o.pneus, T, s.weather);
    return this.launch({ kind: 'saga', saga: { m: 'rallye', k: o.k }, track: s.track, reverse: s.reverse, car: o.car, laps: 1, nuit: s.heure === 'nuit', pose: (r) => { Object.assign(r.player.dg, o.dg); this.postes = [0.25, 0.5, 0.75].map((f) => f * T.len); this.feuille = R.chronos(o, T).sort((a, b) => a.t - b.t); this.parts = R.parts(T, st); this.kP = 0; } }, [{ ...this.mine(o.car, {}, true, { slot: 0 }), stats: st }], { mode: 'chrono', seed, rubber: 0, countdown: 3, wet: s.weather === 'pluie' ? 0.75 : 0, fin: { degats: true }, vie: vivant({ heure: ['soir', 'aube'].includes(s.heure) ? s.heure : null, ciel: VENT[s.weather] }, seed) });
  },
  // au quart, à la moitié et aux trois quarts : l'écart avec le meilleur
  posteR() { const p = this.race.player, f = this.feuille; if (!f || this.kP > 2 || p.prog < this.postes[this.kP]) return; const q = this.parts[this.kP], t = this.race.time, d = t - f[0].t * q, pl = 1 + f.filter((e) => e.t * q < t).length; this.kP++; this.msg(`${gapTxt(d)}, ${pl}${pl === 1 ? 'er' : 'e'}`, d < 0 ? 'gold' : '', 1900); this.input.buzz(d < 0 ? 50 : 20); },

  // --- les grandes épreuves : Tour de France automobile, saisons d'époque, grand raid ------------------
  nouvelleGrande(m, j) { (this.pro.gr ||= {})[m] = G.nouvelle(j.id, j, hasard()); this.savePro(); },
  trG(m) { const e = G.etape(this.pro.gr[m]); return this.track(e.lieu, !!e.rev); },
  async startGrande(m) {
    const o = this.pro.gr[m], e = G.etape(o), v = placeById(e.lieu).cite; if (v) await chargerVille(v); const T = this.trG(m), seed = (o.seed + o.k * 97) | 0, ciel = o.ciel[o.k], heure = e.heure || 'lieu', me = this.mine(o.car, {}, true, { slot: 0 }), st = me.stats;
    const offre = { kind: 'saga', saga: { m, k: o.k }, track: e.lieu, reverse: !!e.rev, car: o.car, laps: G.tours(o, T, e), nuit: heure === 'nuit' }, comm = { seed, sansBoost: !o.boost, wet: !e.endu && ciel === 'pluie' ? 0.75 : 0, ...(o.dg ? { fin: { degats: true } } : {}), vie: vivant({ heure: ['soir', 'aube', 'cycle'].includes(heure) ? heure : null, ciel: e.endu ? null : VENT[ciel] }, seed) };
    if (e.t === 'c') return this.launch(offre, this.gridUp(G.plateau(o), me, G.grille(o)), { ...comm, mode: 'course', rubber: 0.6, endurance: e.endu ? { weather: e.endu, seed, tyre: 'medium', fuel: 1 } : null });
    return this.launch({ ...offre, pose: (r) => { if (o.dg) Object.assign(r.player.dg, o.dg); this.postes = G.postes(T); this.feuille = G.chronos(o, T).filter((c) => c.t).sort((a, b) => a.t - b.t); this.parts = G.parts(T, st); this.kP = 0; } }, [me], { ...comm, mode: 'chrono', rubber: 0, countdown: 3 });
  },
  finGrande(o, r) {
    const p = r.player, s = o.saga, g = this.pro.gr[s.m], e = G.etape(g), la = p.finished && !p.gone; let L; if (e.t === 'c') { r.rank(); L = G.arrivee(r); if (p.laps.length) this.inscrire('g', o.track, o.car, Math.min(...p.laps), '', !!o.reverse); } else { L = [{ did: 'moi', t: la ? p.finishTime : null }, ...G.chronos(g, r.track)]; if (la) this.inscrire('t', o.track, o.car, p.finishTime, 'r', !!o.reverse); }
    const out = G.finEtape(g, L, p.dg); out.e = e; out.fin = G.fini(g) ? G.cloturer(this.pro, g) : null; out.o = g; out.prize = out.fin?.prize || 0; return out;
  },

  // --- routes à embranchements ------------------------------------------------------------------------
  startFourche(j) {
    const seed = hasard(), big = false, L = M.pureField(this.pro, { car: j.car, track: j.place, size: j.size, pace: [0.965, 1, 1.03][j.lvl ?? 1], seed }), wet = j.weather === 'pluie' ? 0.75 : 0;
    return this.launch({ kind: 'saga', saga: { m: 'fourche', ...j }, track: j.place, reverse: !!j.reverse, car: j.car, laps: j.laps }, this.gridUp(L, this.mine(j.car, M.tuneOf(this.pro, j.car), big)), { mode: 'course', seed, sansBoost: j.boost === false, wet });
  },
  // --- rallycross : six au départ, un détour obligatoire
  startRx(j) {
    const seed = hasard(), L = M.pureField(this.pro, { car: j.car, track: j.place, size: j.size, pace: [0.965, 1, 1.03][j.lvl ?? 1], seed }), wet = j.weather === 'pluie' ? 0.75 : 0;
    return this.launch({ kind: 'saga', saga: { m: 'rx', ...j }, track: j.place, reverse: false, car: j.car, laps: j.laps, pose: (r) => { r.joker = true; } }, this.gridUp(L, this.mine(j.car, M.tuneOf(this.pro, j.car), false)), { mode: 'course', seed, sansBoost: j.boost === false, wet });
  },
  // le panneau avant l'embranchement, puis le verdict quand les routes se rejoignent
  fourcheHud() {
    const z = this.compte, p = this.race.player, e = $('#h-note'); if (!z || p.finished) return; const q = p.voie ? null : z.devant(p, 110); const k = q ? `${q.F.k}` : ''; if (k !== this.foK) { this.foK = k; if (!q) { e.className = ''; } else { const F = q.F, jk = this.race.joker, C = jk ? [vide, vide] : z.S[F.k].moi, m = (s) => (s.n ? `${(s.t / s.n).toFixed(1).replace('.', ',')} s` : ''); e.innerHTML = `<div class="fo ${F.cote > 0 ? 'd' : 'g'}"><svg viewBox="0 0 48 48" aria-hidden="true"><path class="l" d="M${F.cote > 0 ? '28 46V30Q28 18 12 10' : '20 46V30Q20 18 36 10'}"/><path class="c" d="M${F.cote > 0 ? '28 32Q29 16 40 7' : '20 32Q19 16 8 7'}"/></svg><p><b>${F.nom}</b><small>${jk ? (p.jokers ? 'Déjà pris : reste sur la grande route' : p.lap >= this.race.laps - 1 ? 'Dernière chance de le prendre !' : F.dit) : F.dit}</small>${jk ? '' : C[0].n || C[1].n ? `<em>${C[0].n ? `Court ${m(C[0])}` : ''}${C[0].n && C[1].n ? ' · ' : ''}${C[1].n ? `Long ${m(C[1])}` : ''}</em>` : `<em>${Math.round(F.len)} m au lieu de ${Math.round(F.long)}</em>`}</p></div>`; e.className = 'on fou'; } }
  },
  fourchePas(dt) { const e = this.compte?.step(dt); if (!e) return; if (this.race.track.def.joker) { if (this.race.joker && e.court) this.msg(this.race.player.jokers > 1 ? `Un joker de trop : ${PENALITE} secondes` : 'Joker pris', this.race.player.jokers > 1 ? '' : 'gold', 1800); return; } const t = `${e.court ? 'Petite route' : 'Grande route'} : ${e.t.toFixed(1).replace('.', ',')} s`; if (e.d === null) this.feed(t); else this.msg(`${t}, ${gapTxt(e.d)}`, e.d < 0 ? 'gold' : '', 1800); },

  // --- le tronc commun ---------------------------------------------------------------------------------
  // appelé par `lancer`, une fois la course construite et avant que la caméra ne s'en empare
  poserSaga(o, race) { o.pose?.(race); this.compte = race.track.fourches ? new Compte(race) : null; this.temoin = new Temoin(race); this.foK = ''; },
  sagaHud() { const m = this.offer?.saga?.m; if (this.compte) this.fourcheHud(); if (m === 'rallye' || (G.estGrande(m) && this.race.cars.length === 1)) this.posteR(); },
  sagaLap() { const o = this.offer, r = this.race, p = r.player; if (o.saga.m === 'moments') { const m = momentById(o.saga.id); if (m.but.temps && m.tours === 1) return m.rev ? 'La descente' : 'La montée'; return m.sur > 1 ? `Tour ${clamp(m.sur - m.tours + p.lap + 1, 1, m.sur)}/${m.sur}` : 'Fin de spéciale'; } if (o.saga.m === 'rx') return `Tour ${clamp(p.lap + 1, 1, r.laps)}/${r.laps}${p.jokers ? '' : '\njoker à prendre'}`; if (o.saga.m === 'rallye') return `Spéciale ${o.saga.k + 1}/${R.NB}`; if (G.estGrande(o.saga.m) && r.cars.length === 1) return `Étape ${o.saga.k + 1}/${G.etapes(this.pro.gr[o.saga.m]).length}`; return null; },
  refaireSaga() { const s = this.offer.saga; if (s.m === 'epoques') return this.courirEpoque(s.an); if (s.m === 'moments') return this.startMoment(s.id, s.menu); if (s.m === 'fourche') return this.startFourche(s); if (s.m === 'rx') return this.startRx(s); },
  quitterSaga() { const s = this.offer.saga; if (sansReprise(s.m)) { this.race.player.gone = true; this.finishRace(); return; } this.race.player.gone = true; this.toModes(s.menu || s.m); },
  finSaga(o) {
    const r = this.race, p = r.player, s = o.saga, st = this.pro.stats; let out, x = { mode: s.m, lieu: o.track, car: o.car, fini: p.finished && !p.gone };
    if (s.m === 'rallye') { const R0 = this.pro.rallye, T = r.track; out = R.finSpeciale(R0, T, p.finished && !p.gone ? p.finishTime : null, p.dg); if (p.finished && !p.gone) this.inscrire('t', o.track, o.car, p.finishTime, 'r', !!o.reverse); out.fin = R0.k >= R.NB ? R.cloturer(this.pro, R0) : null; out.o = R0; st.races++; if (out.fin?.pos === 1) st.wins++; x = { ...x, pos: out.fin ? out.fin.pos : 0, gagne: out.fin?.pos === 1 }; }
    else {
      const t0 = performance.now(); if (!p.gone) for (let i = 0; i < 120 * 90 && !r.over && performance.now() - t0 < 900; i++) { r.step(H); if (this.compte) this.compte.step(H); r.events.length = 0; } r.rank(); const rx = s.m === 'rx' ? classer(r) : null;
      if (G.estGrande(s.m)) out = this.finGrande(o, r); else if (s.m === 'epoques') out = this.finEpoque(o, r); else if (s.m === 'moments') { const m = momentById(s.id), ok = p.gone ? [false, false] : juger(m, r, this.temoin); out = { m, ok, ...noterM(this.pro, s.id, ok) }; out.prize = out.gain; } else { out = { rx, bilan: this.compte.bilan(), prize: p.gone || !p.finished ? 0 : M.prize(p.pos, r.cars.length, (r.track.len * r.laps * 4.6) / 3600, false) }; this.pro.cash += out.prize; const b = p.laps.length ? Math.min(...p.laps) : null; if (b) this.inscrire('g', o.track, o.car, b, '', !!o.reverse); }
      st.races++; const pos = G.estGrande(s.m) ? out.place : p.pos; if (pos === 1 && p.finished) st.wins++; if (pos <= 3 && p.finished) st.podiums++; x = { ...x, pos: p.finished && !p.gone ? pos : 0, gagne: s.m === 'moments' ? out.ok[0] : pos === 1 && p.finished && !p.gone };
    }
    this.savePro(); this.ui.sagaResults(o, r, out); this.suivre(x);
  },
};
