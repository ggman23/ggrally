// Revoir une course ou les essais de tout le monde, et regarder la fin à la télé : ce qui s'ajoute à l'application (voir main.js).
// Chaque voiture d'une course est filmée en continu ; un contre-la-montre garde déjà le passage de chacun.
import * as M from './modes.js';
import { Revue, fantomeCalcule, etendue } from './revue.js';
import { Recorder } from './ghost.js';
import { vault } from './save.js';
import { everyone, lieuC } from './coupe.js';
import { voitureC, enginsC } from './engins.js';
import { racerById, raceStats } from './data/race.js';
import { placeById } from './data/places.js';
import { DRIVERS } from './data/drivers.js';
import { pasDeTir, ANNEAU, MINUTE, CIBLES } from './biathlon.js';
import { portesDe, RATEE } from './portes.js';
import { rng } from './util.js';

const $ = (s) => document.querySelector(s), FILMEES = ['gp', 'biat', 'champ', 'endu'], TELE = ['career', 'gp', 'biat', 'champ', 'endu', 'filiere'];
export const VUES = [['tv', 'Télé'], [2, 'Derrière'], [1, 'Dessus'], [4, 'De très haut'], [5, 'Pilote']];
// les secondes qu'un pilote artificiel a laissées à ses arrêts, réparties le long du parcours
export function arretsBot(S, fau, regle, R, rat = 0, D = 0) { const F = S.map(() => 0); for (let k = 0; k < fau && S.length; k++) { const L = F.map((f, i) => i).filter((i) => F[i] < CIBLES); if (L.length) F[R.pick(L)]++; } const A = S.map((g, i) => [g.s, 13 + F[i] * (regle === 'minute' ? MINUTE : ANNEAU)]); for (let k = 0; k < rat; k++) A.push([D * (0.04 + 0.9 * R()), RATEE]); return A; }

export const Revoir = {
  // --- filmer
  filmer(o, r) { this.films = FILMEES.includes(o.kind) && r.pure && !o.multi && r.player ? r.cars.map((c) => new Recorder(c)) : null; },
  tourner(r, dt) { if (this.films && r.countdown <= 0) for (const f of this.films) f.step(r.time, dt); },

  // --- après l'arrivée : la fin de la course, à la télé. Vrai quand il est temps de passer aux résultats
  finie(r, raw) {
    const p = r.player; if (this.paused || this.offer.royale) return false; if (!p || !(p.finished || p.dead)) { this.finT = 0; return false; } const F = this.fint; this.finT += raw;
    if (!F) { if (this.finT < (p.dead ? 2.2 : 1.1)) return false; if (TELE.includes(this.offer.kind) && !r.derby && !r.jeu && !r.track.cumul && !this.multi && this.opts.teleFin !== false && this.restants(r).length) { this.ouvrirTele(r); return false; } return this.finT > (p.dead ? 2.4 : 2.6); }
    if (F.sortir) return true; F.t += raw; const L = this.restants(r); if (F.reste && !F.t0 && !L.length) F.t0 = F.t; this.realiser(r, L, raw); if (!F.reste) return F.t > 4.6 || !L.length; return F.t0 !== undefined && F.t - F.t0 > 3.2;
  },
  restants(r) { return r.racers.filter((c) => c !== r.player && !c.finished && !c.dead && !c.out); },
  ouvrirTele(r) { this.fint = { t: 0, reste: false, c: null, n: 0 }; this.input.enabled = false; this.input.clear(); this.hud(false); $('#touch').hidden = true; this.view.tv = true; this.realiser(r, this.restants(r), 0); this.ui.telefin(); },
  // le réalisateur : le premier de ceux qui roulent encore, et on reste avec lui jusqu'à ce qu'il ait passé la ligne
  realiser(r, L, raw) { const F = this.fint; if (F.c && F.c.finished && !F.main) { F.apres = (F.apres || 0) + raw; if (F.apres < 1.3) { this.view.watch = F.c; return; } } if (!F.c || F.c.finished || F.c.dead || F.c.out) { F.apres = 0; F.main = false; const q = r.order.find((c) => L.includes(c)); if (q) F.c = q; } this.view.watch = F.c; if (this.ui.screen !== 'telefin') this.ui.telefin(); else if (F.n++ % 12 === 0) this.ui.teleMaj(r); },
  regarder() { const F = this.fint; if (F) { F.reste = true; this.ui.telefin(); } },
  fermerTele() { this.fint = null; this.finT = 0; this.view.tv = false; this.view.vue = undefined; },

  // --- qui revoir
  // un participant : sa voiture, ses couleurs, et son passage (un fantôme gardé, ou un temps dont on invente la course)
  quiC(c, i, k, big) {
    const n = c.players.length, bot = i >= n, eng = enginsC(c, k), id = eng ? eng[0] : bot ? c.gar ? c.bots[i - n].g?.[k] || c.car : c.car : voitureC(c, i, k) || c.car, up = c.tuned && !bot ? M.tuneOf(this.pro, id) : {}, car = racerById(id), st = raceStats(car, up, big); if (!bot) { const e = this.mine(id, up, big, { name: c.players[i].name, color: c.players[i].tint }); return { ...e, isPlayer: false, did: `j${i}`, eng: eng?.map(racerById) }; }
    const b = c.bots[i - n], d = DRIVERS.find((q) => q.id === b.id); return { name: b.name, did: b.id, color: d?.color || '#8a8f94', color2: d?.helmet?.[1], pattern: d?.helmet?.[3], num: 11 + i * 9, car, up, stats: st, skill: b.skill, aggr: 0.4, eng: eng?.map(racerById) };
  },
  // tous ceux qui sont passés sur la manche `k` d'un contre-la-montre
  async passagesC(c, k = c.round, sauf = -1) {
    const big = !!placeById(lieuC(c, k)).big, R = c.results[k] || [], L = []; for (let i = 0; i < everyone(c).length; i++) { const e = R[i]; if (!e?.time || i === sauf) continue; const bot = i >= c.players.length, str = bot ? null : await vault.get(this.sKey(i, k, c)); if (bot || str) L.push({ nom: everyone(c)[i].name, teinte: null, str, calc: bot ? { rat: e.rat || 0, fau: e.fau || 0, seed: c.seed * 7 + k * 131 + i * 17, skill: c.bots[i - c.players.length].skill } : null, time: e.time, E: this.quiC(c, i, k, big) }); } return L;
  },
  // l'essai qu'on vient de finir, contre ce qu'on a de mieux à lui opposer
  async passagesTT(o) {
    const big = !!placeById(o.track).big, P = this.passage, c = o.kind === 'chrono' ? this.pro.chrono : null, up = o.tuned ? M.tuneOf(this.pro, o.car) : {}, eng = o.engins?.map(racerById), fait = (nom, color, x) => ({ nom, time: x.time, str: x.str, calc: x.calc, E: { ...this.mine(o.car, up, big, { name: nom, color }), isPlayer: false, did: nom, eng } }); if (c) { const L = await this.passagesC(c, c.round, P.i); return [{ ...fait(P.nom, c.players[P.i].tint, P) }, ...L]; }
    const L = [fait(P.nom, this.mine(o.car, up, big).color, P)]; for (const q of this.tt?.lines || []) if (q.ghost?.str) L.push(fait(q.name, q.color, { time: q.ref, str: q.ghost.str })); const or = M.medals(P.par)[0], t = M.route(o.track) || o.tir ? or : or * o.laps + 2.2; if (!o.engins && !o.tir) L.push(fait('Médaille d\'or', '#ffc21a', { time: t, calc: { rat: 0, fau: 0, seed: 77, skill: 0.95 } })); return L;
  },
  // toutes les voitures d'une course
  passagesGP(r) {
    const S = r.tirs?.S; return r.cars.map((c, i) => ({ c, f: this.films[i] })).filter((q) => q.f.n > 3).map(({ c, f }) => ({ nom: c.name, str: f.race(), time: c.finished ? c.finishTime : null, pen: S && r.tirs.regle === 'minute' ? c.tir.L.map((n, k) => [S[k].s, n * MINUTE]).filter((e) => e[1]) : [], E: { name: c.name, did: c.did, color: c.color, color2: c.color2, pattern: c.pattern, num: c.num, look: c.look, car: c.car, up: c.up, stats: c.st, skill: c.skill, aggr: c.aggr } }));
  },

  // --- ouvrir la revue. D : { o : l'épreuve, L : les participants, moi : le rang de celui qu'on suit d'abord (ou -1), titre, retour }
  async revoir(D) {
    if (this.busy || !D.L?.length) return; const o = { ...D.o, kind: 'revue', rv: D, tir: 0, portes: false, multi: null, passe: null, contract: null, pari: null }, E = D.L.map((q, i) => ({ ...q.E, slot: i })); D.avant = this.offer; await this.launch(o, E, { mode: 'chrono', rubber: 0, seed: 1, ...D.ro, countdown: 0, merite: false, endurance: null, tir: null, portes: false, usure: false, enfile: null, simu: false });
  },
  // la course est bâtie : on lui donne les passages à rejouer
  poserRevue(o, r) {
    const D = o.rv, T = r.track, laps = r.laps, [a, b] = etendue(T, laps), v = D.o, S = v.tir ? pasDeTir(T, laps, v.tir, r.ligne) : []; const L = D.L.map((q, i) => { const e = D.L[i].E; let str = q.str; if (!str) { const R = rng(q.calc.seed || 1); str = fantomeCalcule(T, e.stats, laps, q.time, { seed: q.calc.seed, skill: q.calc.skill, portes: !!v.portes, arrets: arretsBot(S, q.calc.fau, v.regle, R, q.calc.rat, b - a) }); } return { str, nom: q.nom, teinte: e.color, time: q.time, pen: q.pen, eng: e.eng }; });
    D.R = new Revue(r, L, { laps, suivi: D.moi ?? -1, course: !!D.course }); const vus = new Set(); r.marks = S.filter((g) => !vus.has(g.i) && vus.add(g.i) && !T.cumul).map((g) => { const p = T.at(g.i * T.ds, 0); return { kind: 'tir', x: p.x, y: p.y, a: p.a, i: g.i, w: T.hw[g.i] * 2, cote: g.cote, on: true, pose: g.pose }; }); D.G = v.portes && !T.cumul ? portesDe(T).G : null; D.gk = -1;
  },
  ouvrirRevue(o) { const D = o.rv; this.ui.clear(); this.mode = 'revue'; this.rv = D; this.paused = false; this.done = true; this.busy = false; this.input.enabled = false; this.view.intro = 0; this.view.watch = null; D.vue ??= this.derVue ?? 0; this.hud(false); document.body.classList.toggle('vrai', !!this.view.world?.vrai); this.drawMapBase(); this.vueRevue(D.vue); this.ui.revue(D); this.last = performance.now(); },
  vueRevue(k) { const D = this.rv, q = VUES[(D.vue = this.derVue = ((k % VUES.length) + VUES.length) % VUES.length)]; this.view.tv = q[0] === 'tv'; this.view.vue = q[0] === 'tv' ? undefined : q[0]; return q[1]; },
  // les portes qui arrivent devant la voiture suivie
  portesRevue(D) { const R = D.R, T = R.T, G = D.G, n = G.length; let k = 0; const s = Math.max(0, R.sf); while (k < n * R.laps && G[k % n].s + Math.floor(k / n) * T.len < s) k++; if (k === D.gk) return; D.gk = k; this.race.marks = [0, 1, 2].filter((d) => k + d < n * R.laps).map((d) => ({ ...G[(k + d) % n], kind: 'porte', tt: true, on: !d, next: !!d })); },
  imageRevue(raw) {
    const r = this.race, D = this.rv, R = D.R, w = R.joue ? R.vit : 0; r.step(raw); if (D.G) this.portesRevue(D); this.view.watch = R.P[R.f].c; if (r.events.length) { this.view.events(r.events); r.events.length = 0; } this.view.update(raw * (w || (this.view.tv ? 0.4 : 1)), 1); this.view.render(); this.sound.update(r, this.view, R.joue && R.vit <= 1 && !document.hidden); this.ui.revueMaj(raw);
  },
  // l'image est remontée d'autant que le panneau du bas en cache
  cadrerRevue(e) { const c = this.view.cam, W = innerWidth, H = innerHeight, d = e ? H - e.getBoundingClientRect().top : 0; if (d > 0) c.setViewOffset(W, H, 0, Math.round(d * 0.42), W, H); else c.clearViewOffset(); },
  fermerRevue() { const D = this.rv; if (!D) return; this.rv = null; D.R.joue = false; this.view.tv = false; this.view.vue = undefined; this.view.watch = null; this.cadrerRevue(null); this.sound.update(null, null, false); this.offer = D.avant; this.mode = 'race'; this.done = true; D.retour(); },
};
