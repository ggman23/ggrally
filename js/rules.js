// Règles combinables : chacune s'ajoute à une course, à une poursuite ou à une survie.
// Un seul « but » décide de la fin ; tout le reste met des bâtons dans les roues.
import { clamp, wrapAngle } from './util.js';
import { thing } from './things.js';
import { Police, Traffic, Runner, Streets, clear } from './cops.js';
import { Foot, Quilles, Adresse } from './games.js';
import { Lecon } from './lecon.js';
import { Doubles, Nous } from './doubles.js';
import { Monstre } from './monstres.js';
import { Derive } from './style.js';
import { Record } from './record.js';
import { Accel } from './accel.js';
import { Cote } from './cote.js';
import { Descente, Avalanche } from './descente.js';
import { Grimpe } from './grimpe.js';
import { Manches } from './plusieurs.js';
import { JEUX_S } from './sports.js';
import { Briques } from './briques.js';
import { JEUX_A } from './arcade.js';
import { Elec } from './elec.js';
import { Piege } from './piege.js';
import { JEUX_G } from './services.js';
import { Guide } from './visite.js';
import { Extra, EXTRA_K } from './extra.js';
JEUX_S.briques = Briques;

const mmss = (t) => { t = Math.max(0, t); return `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; };
export const WHY = { arrete: 'Arrêté', bombe: 'Explosé avec la bombe', lent: 'Trop lent, boum', temps: 'Temps écoulé', dernier: 'Éliminé', chasseur: 'Rattrapé par ton fantôme', soi: 'Rattrapé par toi-même', perdu: 'Perdu', casse: 'Colis en miettes', neige: 'Enseveli', nuee: 'Avalé par la nuée' };

const o0 = (R) => !!(R.o.service || R.o.guide);
export class Rules {
  // o : { goal, dur, tic, need, bags, n, police:{…}, bombe, vmin, chasseur, pieges, turbo, contre, foot, quilles, adresse }
  constructor(r, o) {
    this.r = r; this.o = o; this.P = r.player; this.goal = o.goal || 'course'; this.done = null; this.mult = 1; this.bank = 0; r.rules = this;
    if (r.cars.some((c) => c.npc === 'trafic')) this.traffic = new Traffic(r, { contre: o.contre });
    if (r.cars.some((c) => c.npc === 'police')) this.police = new Police(r, { lvl: 1, ...o.police });
    if (r.cars.some((c) => c.npc === 'fuyard')) this.runner = new Runner(r, r.cars.filter((c) => c.npc === 'fuyard'), o.lvl);
    if (o.foot) this.game = new Foot(this, o.foot); if (o.quilles) this.game = new Quilles(this, o.quilles); if (o.adresse) this.game = new Adresse(this, o.adresse); if (o.lecon) this.game = new Lecon(this, o.lecon); if (o.derive) this.game = new Derive(this, o.derive); if (o.accel) this.game = new Accel(this, o.accel); if (o.record) this.game = new Record(this, o.record); if (o.cote) this.game = new Cote(this, o.cote); if (o.col) this.game = new Grimpe(this, o.col); if (o.manches) this.game = new Manches(this, o.manches); if (o.sport) this.game = new JEUX_S[o.sport.sport](this, o.sport); if (o.arcade) { const k = o.arcade.jeu; this.game = new ({ ...JEUX_A, elec: Elec, piege: Piege, descente: Descente, avalanche: Avalanche }[k])(this, o.arcade); if (this.game.brain && k !== 'piege') for (const c of r.racers) if (!c.isPlayer) c.brain = (_, v, dt) => this.game.brain(v, dt); } if (o.guide) this.game = new Guide(this); if (o.service) this.game = new JEUX_G[o.service.type](this, o.service); if (o.boss) this.monstre = new Monstre(this, o.boss); this.heurts = 0;
    const P = this.P, T = r.track, prof = P.ai.prof; let m = 0; for (let i = 0; i < T.n; i++) m += prof[i]; m /= T.n; this.avg = m;
    if (o.vmin) { this.vmin = Math.min(m * 0.56, P.st.vmax * 0.5); for (const c of r.racers) c.slow = 0; }
    if (this.goal === 'temps') { const n = clamp(Math.round(T.len / (T.big ? 520 : 150)), 2, 40); this.gates = Array.from({ length: n }, (_, k) => Math.floor(((k + 1) * T.n) / n) % T.n); this.g = 0; this.passed = 0; this.clock = this.seg(0, this.gates[0]) * 1.5 + 5; this.mark(); }
    if (this.goal === 'elim') { this.tic = o.tic || 0; this.el = 1; this.next = this.tic ? this.tic + 6 : 0; }
    if (this.goal === 'jetons') { r.scored = true; this.need = o.need || 12; for (const c of r.racers) c.score = 0; for (let k = 0; k < Math.max(7, Math.min(16, Math.round(T.len / 40))); k++) { const p = { kind: 'jeton', on: true, t: 0 }; this.lay(p, (k + 0.6) / 16); r.pickups.push(p); } }
    if (this.goal === 'butin') { this.bags = o.bags || 3; this.got = 0; this.cargo = 0; this.stash = { kind: 'planque', x: 0, y: 0 }; this.bag = { kind: 'sac', on: true, t: 0, x: 0, y: 0 }; r.pickups.push(this.bag); this.spot(this.bag, 60, 130); }
    if (this.goal === 'colis') { this.stops = o.stops || 3; this.got = 0; this.loot = 0; this.etat = 1; this.clock = 4; this.dest = { kind: 'planque', on: true, x: P.x, y: P.y }; r.marks.push(this.dest); this.adresse(); }
    if (this.goal === 'duel') { this.rival = r.racers.find((c) => c !== P); this.jp = this.jr = 1; }
    if (this.goal === 'soi') this.soi = o.nous ? new Nous(this, { tours: 1, sens: o.sens, lvl: o.lvl, nous: o.nous }) : new Doubles(this, { tours: o.stops, sens: o.sens, lvl: o.lvl });
    if (o.chasseur) { this.path = [{ x: P.x, y: P.y, a: P.a, s: 0 }]; this.hs = -40; this.hk = 0; this.heat = 0.74; }
    if (o.bombe) this.bt = 5; this.trap = 6; if (o.pieges) this.traps = []; if (EXTRA_K.some((k) => o[k])) this.extra = new Extra(this, o);
  }
  seg(a, b) { const T = this.r.track, p = this.P.ai.prof; let t = 0; for (let i = a; i !== b; i = (i + 1) % T.n) t += T.ds / Math.max(6, p[i]); return t; }
  mark() { const r = this.r, T = r.track, i = this.gates[this.g]; r.marks = r.marks.filter((m) => m.kind !== 'porte'); r.marks.push({ kind: 'porte', on: true, x: T.px[i], y: T.py[i], a: Math.atan2(T.ty[i], T.tx[i]), w: T.hw[i] * 2, i }); }
  lay(p, u) { const r = this.r, T = r.track, j = Math.floor((((u % 1) + 1) % 1) * T.n), m = Math.max(0.5, T.hw[j] - 2.2), q = T.at(j * T.ds, T.arena ? 0 : r.R.range(-m, m)); p.x = q.x; p.y = q.y; p.i = j; if (T.arena) for (let k = 0; k < 40; k++) { const A = T.arena, x = r.R.range(-A.w, A.w) * 0.9, y = r.R.range(-A.h, A.h) * 0.9; if (T.wallAt(x, y) < -3) { p.x = x; p.y = y; break; } } }
  // un endroit atteignable, à bonne distance du joueur
  spot(p, a, b) { const r = this.r, T = r.track, P = this.P; if (T.arena) { const st = (r.streets ||= new Streets(T)), f = st.field(P.x, P.y); for (let k = 0; k < 200; k++) { const e = st.cells[Math.floor(r.R() * st.cells.length)]; if (f[e] < a * 0.9 || f[e] > b * 1.7) continue; const [x, y] = st.xy(e); if (T.wallAt(x, y) > -3) continue; p.x = x; p.y = y; return; } } const T1 = T.len, d = Math.min(T1 * 0.4, r.R.range(a, b) * (T.big ? 3 : 1.6)), q = T.at((((P.i * T.ds + (r.R() < 0.65 ? d : -d)) % T1) + T1) % T1, 0); p.x = q.x; p.y = q.y; p.i = q.i; }
  // route la plus courte jusqu'à un point : par les rues, ou le long de la piste
  route(p) { const r = this.r, T = r.track, P = this.P; if (T.arena) { const st = (r.streets ||= new Streets(T)); return st.field(P.x, P.y)[st.cell(p.x, p.y)]; } const d = Math.abs((p.i ?? T.nearestIdx(p.x, p.y)) - P.i) * T.ds; return Math.min(d, T.len - d); }
  adresse() { const T = this.r.track, f = [1.8, 1.45, 1.22, 1.06][this.o.lvl ?? 1], v = T.arena ? clamp(this.P.st.vmax * 0.5, 9, 17) : Math.max(7, this.avg * (T.big ? 0.66 : 0.8)); this.spot(this.dest, 80, 170); this.dist = this.route(this.dest); this.clock += (this.dist / v) * f + 3; }
  // tout ce qui cogne : compte les chocs du joueur et abîme un colis fragile
  choc(k, o) { this.extra?.choc(k, o); const P = this.P, r = this.r; if (this.game instanceof Derive && (k === 'scrape' || k === 'crash') && o.car === P) this.game.choc(o.v); if (o.car !== P && o.a !== P && o.b !== P || r.time < 0.3) return; const v = o.v; if ((k === 'bump' && v > 2.5 || k === 'crash') && !(this.hc > r.time)) { this.hc = r.time + 0.5; this.heurts++; if (k === 'crash' && this.goal === 'duel') this.jp = Math.max(0, this.jp - 0.04); } if (this.goal !== 'colis' || this.o.colis !== 'fragile' || this.done || this.fc > r.time) return; const d = k === 'land' ? (v - 6) * 0.014 : (v - 3) * 0.013; if (d <= 0) return; this.fc = r.time + 0.25; this.etat = Math.max(0, this.etat - d); r.emit('fele', { car: P, d }); if (this.etat <= 0) this.end(false, WHY.casse, 'Il ne reste que l\'étiquette'); }
  get target() { if (this.goal === 'colis') return this.dest; if (o0(this)) return this.game.target; if (this.game instanceof Lecon) return this.game.o.cibles ? this.game.but : null; if (this.goal === 'butin') return this.cargo ? this.stash : this.bag.on ? this.bag : null; if (this.runner) return this.runner.cur; if (this.game?.gates) return this.game.gates[this.game.k]; if (this.game?.ball && this.game instanceof Foot) return this.game.ball; if (this.o.arcade && this.game.target) return this.game.target; return null; }

  end(win, title, sub = '') { if (this.done) return; const r = this.r, P = this.P; this.done = { win, title, sub, t: r.time }; if (r.jeu) { r.halt = true; r.player = P; } if (win && !P.dead && !P.finished) r.finish(P); else if (!P.dead) { P.finished = true; P.finishTime = r.time; if (r.racers.length > 1) P.perdu = true; } r.emit('fin', this.done); }
  // quitte ou double, une fois le temps tenu
  more() { this.mult *= 2; this.o.dur += this.o.dur0 ||= this.o.dur; this.ask = false; if (this.police) { this.police.max = 5; if (this.police.lvl < 5) this.police.up(); } }

  touch(A, B) {
    this.game?.touch?.(A, B); this.extra?.touch(A, B);
    if (this.bomb && this.bt > 0) { const H = this.bomb, o = H === A ? B : H === B ? A : null; if (o && !o.dead && !o.npc && this.r.time > this.bi) { this.bomb = this.r.bomb = o; this.bi = this.r.time + 0.9; this.r.emit('passe', { car: o, by: H }); } }
    for (const [c, o] of [[A, B], [B, A]]) { if (c.npc === 'trafic') c.stun = 1.4; if (c.role === 'barrage' && !o.npc) c.hitT = 1; if (c.npc === 'fuyard' && (o.isPlayer || o.npc === 'collegue')) { const v = Math.hypot(c.vx - o.vx, c.vy - o.vy); if (v > 2.5 && !(c.hc > this.r.time)) { c.hc = this.r.time + 0.35; c.arrest = Math.min(1, c.arrest + Math.min(0.28, 0.06 + v * 0.014) * (this.o.prise || 1) * (o.isPlayer ? 1 : 0.35)); } } }
  }
  prise(p, c, val) { this.game?.prise?.(p, c, val); }
  fell(q, c) { if (this.game?.fell && (!c || c === this.P)) this.game.fell(q); } // un cône couché par un passant ne coûte rien
  impact(x, y) { for (const c of this.r.cars) if (!c.out && !c.dead && c.z < 1 && Math.hypot(c.x - x, c.y - y) < 2.6) this.r.damage(c, c.hpMax * 0.14, null, 'rocher'); }
  take(p, c) { if (this.game?.take) return this.game.take(p, c); const r = this.r; if (p.kind === 'jeton') { c.score = (c.score || 0) + 1; this.lay(p, r.R()); p.t = 0.6; if (c.score >= this.need) { if (c === this.P) this.end(true, 'Tous les jetons !', `${c.score} jetons en ${mmss(r.time)}`); else if (!this.done) { c.win = true; this.end(false, `${c.name} a rempli ses poches`, `${this.P.score} jetons pour toi`); } } return c.score; } if (p.kind === 'sac') { p.t = 1e9; if (c !== this.P) return 0; this.cargo = 1000; this.spot(this.stash, 70, 150); r.marks.push(Object.assign(this.stash, { kind: 'planque', on: true })); return 0; } return 0; }

  step(dt) {
    const r = this.r, o = this.o, P = this.P, T = r.track; if (this.traffic) this.traffic.step(dt);
    if (o.turbo && !r.sansBoost) for (const c of r.racers) c.nitro = 100; if (o.sport) for (const c of r.cars) c.hp = c.hpMax;
    for (const c of r.racers) if (c.elim && !c.isPlayer && !c.out && r.time - c.deadT > 1.6) c.out = true;
    this.extra?.step(dt); if (this.done) { this.game?.apres?.(dt); return; } if (this.game?.multi) { this.game.step(dt); return; } if (P.dead) { this.done = { win: false, title: WHY[P.elim] || 'Épave', sub: this.goal === 'survie' || this.goal === 'temps' || this.goal === 'tenir' ? `Tu as tenu ${mmss(r.time)}` : '', t: r.time, why: P.elim || 'epave' }; r.emit('fin', this.done); return; }
    if (P.finished) { this.done = { win: P.pos === 1, title: '', sub: '', t: r.time }; return; }
    if (this.police) this.police.step(dt); if (this.game) this.game.step(dt); if (this.runner) this.stepRunner(dt); if (this.done || P.dead) return;
    if (o.bombe) this.stepBomb(dt); if (this.vmin) this.stepSlow(dt); if (this.path) this.stepHunter(dt); if (this.traps) this.stepTraps(dt);
    this['go_' + this.goal]?.(dt); const m = o.plafond; if (m && !this.done && (r.time >= (m.tient ?? 1e9) || this.passed >= (m.n ?? 1e9))) this.end(true, 'Objectif rempli', '');
  }
  go_elim() {
    const r = this.r, L = r.racers.filter((c) => !c.dead && !c.finished); if (L.length < 2) return; const last = L.reduce((a, b) => (b.prog < a.prog ? b : a)); this.last = last;
    if (this.tic) { if (r.time >= this.next) { this.next += this.tic; r.expel(last, 'dernier'); } } else { const late = L.filter((c) => c.lap < this.el); if (late.length <= 1) { this.el++; if (late.length) r.expel(late[0], 'dernier'); } }
  }
  go_temps(dt) {
    const r = this.r, P = this.P, T = r.track; this.clock -= dt; const i = this.gates[this.g], u = (P.x - T.px[i]) * T.tx[i] + (P.y - T.py[i]) * T.ty[i], w = (P.px - T.px[i]) * T.tx[i] + (P.py - T.py[i]) * T.ty[i];
    if (w <= 0 && u > 0 && Math.hypot(P.x - T.px[i], P.y - T.py[i]) < T.hw[i] + 14) { this.passed++; const n = (this.g + 1) % this.gates.length, f = Math.max(0.68, 1.42 - this.passed * (T.big ? 0.042 : 0.016)), add = this.seg(i, this.gates[n]) * f + 0.6; this.g = n; this.clock += add; this.mark(); r.emit('passage', { n: this.passed, add }); }
    if (this.clock <= 0) { this.clock = 0; r.expel(P, 'temps'); }
  }
  go_tenir() { if (this.ask) return; const t = this.o.dur - this.r.time; if (t <= 0) { this.ask = true; this.bank++; this.r.emit('palier', { t: this.o.dur, k: this.bank }); } }
  go_semer() { const p = this.police; if (p && (p.saw || 0) > 2 && p.unseen > 7) this.end(true, 'Semés !', `en ${mmss(this.r.time)}`); }
  go_butin() { const r = this.r, P = this.P, s = this.stash; if (!this.cargo) return; const h = P.dmgTaken; if (h > (this.dm ?? h)) this.cargo = Math.max(200, this.cargo - (h - this.dm) * 9); this.dm = h; if (Math.hypot(P.x - s.x, P.y - s.y) < 5.5) { this.loot = (this.loot || 0) + Math.round(this.cargo); this.cargo = 0; this.got++; r.marks.splice(r.marks.indexOf(s), 1); r.emit('livre', { n: this.got, of: this.bags, x: s.x, y: s.y }); if (this.got >= this.bags) return this.end(true, 'Le compte y est', `${this.loot} $ de butin`); if (this.police && this.police.lvl < 5) this.police.up(); this.spot(this.bag, 70, 150); this.bag.on = true; } }
  // livraison : s'arrêter à l'adresse avant la fin du compte à rebours
  go_colis(dt) { const r = this.r, P = this.P, q = this.dest; this.clock -= dt; if (Math.hypot(P.x - q.x, P.y - q.y) < 6.5 && Math.hypot(P.vx, P.vy) < 5) { this.got++; const v = Math.round((600 * this.etat * (this.o.colis === 'illegal' ? 1.5 : 1)) / 10) * 10; this.loot += v; r.emit('livre', { n: this.got, of: this.stops, x: q.x, y: q.y, colis: true, v }); if (this.got >= this.stops) return this.end(true, this.o.mots?.[0] || 'Tout est livré', this.o.mots?.[1] || `${this.loot} ₣ de commandes`); this.adresse(); } else if (this.clock <= 0) { this.clock = 0; this.end(false, 'Trop tard', `${this.got} livraison${this.got > 1 ? 's' : ''} sur ${this.stops}`); } }
  // duel à la distance : l'avance de l'un fait fondre la jauge de l'autre, de plus en plus vite
  go_duel(dt) { const r = this.r, P = this.P, V = this.rival; if (!V) return; if (V.dead) return this.end(true, 'Il n\'en reste rien', V.name); const g = P.prog - V.prog, d0 = r.track.big ? 14 : 9, k = clamp((Math.abs(g) - d0) / 50, 0, 1) * 0.055 * (1 + r.time / 50) * dt; this.gap = g; if (g > d0) this.jr = Math.max(0, this.jr - k); else if (g < -d0) this.jp = Math.max(0, this.jp - k); if (this.jr <= 0) this.end(true, 'Distancé !', `${V.name} a lâché prise en ${mmss(r.time)}`); else if (this.jp <= 0) this.end(false, 'Distancé', `${V.name} est trop loin devant`); }
  go_soi(dt) { this.soi.step(dt); }
  go_boss(dt) { this.monstre.step(dt); }
  go_police() { if (this.r.time > this.o.dur) this.end(false, 'Il s\'est envolé', `${this.runner.k} arrestation${this.runner.k > 1 ? 's' : ''} sur ${this.runner.L.length}`); }
  stepRunner(dt) {
    const r = this.r, P = this.P, c = this.runner.cur; if (!c || c.out) { if (this.rt > 0 && (this.rt -= dt) <= 0) this.runner.next(); return; }
    const d = Math.hypot(P.x - c.x, P.y - c.y); if (d < 9 && Math.hypot(c.vx, c.vy) < 5) c.arrest = Math.min(1, c.arrest + 0.42 * dt * (this.o.tenue || 1)); else if (c.arrest < 1) c.arrest = Math.max(0, c.arrest - (d > 40 ? 0.05 : 0.012) * dt);
    if (c.arrest >= 1) { c.out = true; r.emit('pris', { car: c, x: c.x, y: c.y, n: this.runner.k + 1, of: this.runner.L.length }); if (this.runner.k + 1 >= this.runner.L.length) { this.runner.k++; this.end(true, 'Tout le monde au poste', `en ${mmss(r.time)}`); } else { this.rt = 2.2; this.o.dur += 30; } }
  }
  stepBomb(dt) {
    const r = this.r; this.bt -= dt; if (!this.bomb) { if (this.bt > 0) return; const L = r.racers.filter((c) => !c.dead && !c.finished); if (!L.length) return; this.bomb = r.bomb = L[Math.floor(r.R() * L.length)]; this.bt = this.o.meche || 20; this.bi = r.time + 1; r.emit('amorce', { car: this.bomb }); return; }
    if (this.bomb.dead || this.bomb.finished) { this.bomb = r.bomb = null; this.bt = 3; return; } const s = Math.ceil(this.bt); if (s !== this.bs && s <= 5 && s > 0) { this.bs = s; r.emit('tic', { n: s, car: this.bomb }); } if (this.bt <= 0) { const c = this.bomb; this.bomb = r.bomb = null; this.bt = 4; c.lastHitBy = null; r.emit('boom', { x: c.x, y: c.y, big: true }); if (r.soft) r.expel(c, 'bombe'); else { c.elim = 'bombe'; r.wreck(c); if (!c.dead) c.elim = null; } }
  }
  stepSlow(dt) { const r = this.r; if (r.time < 5) return; for (const c of r.racers) { if (c.dead || c.finished) continue; const lim = this.vmin * (c.isPlayer ? 1 : 0.7), v = Math.hypot(c.vx, c.vy); c.slow = clamp(c.slow + (v < lim ? dt / 3.6 : -dt / 2.4), 0, 1); if (c.isPlayer && c.slow > 0.4 && Math.floor(c.slow * 9) !== c.sb) { c.sb = Math.floor(c.slow * 9); r.emit('tic', { n: 9 - c.sb, car: c }); } if (c.slow >= 1) { r.emit('boom', { x: c.x, y: c.y, big: true }); c.elim = 'lent'; r.wreck(c); if (!c.dead) { c.elim = null; c.slow = 0; } } } }
  stepHunter(dt) {
    const r = this.r, P = this.P, L = this.path, q = L[L.length - 1], d = Math.hypot(P.x - q.x, P.y - q.y); if (d > 0.8) L.push({ x: P.x, y: P.y, a: P.a, s: q.s + d, i: P.i }); if (r.time < 6) return; this.heat = Math.min(1.14, this.heat + dt * 0.003); const S = L[L.length - 1].s; this.hv = (this.hv || 0) + clamp(P.ai.prof[P.i] * this.heat - (this.hv || 0), -30 * dt, 16 * dt); this.hs += this.hv * dt; if (S - this.hs > 130) this.hs = S - 130;
    if (this.hs < 0) return; while (this.hk < L.length - 2 && L[this.hk + 1].s < this.hs) this.hk++; while (this.hk > 0 && L[this.hk].s > this.hs) this.hk--; const a = L[this.hk], b = L[this.hk + 1] || a, f = clamp((this.hs - a.s) / ((b.s - a.s) || 1), 0, 1), h = (r.hunter ||= { x: a.x, y: a.y, a: a.a }); h.px = h.x; h.py = h.y; h.pa = h.a; h.x = a.x + (b.x - a.x) * f; h.y = a.y + (b.y - a.y) * f; h.a = a.a + wrapAngle(b.a - a.a) * f; h.d = S - this.hs; h.i = a.i ?? 0;
    if (Math.hypot(h.x - P.x, h.y - P.y) < P.len * 0.75 && h.d < 40) { this.hs -= 75; this.hv = 0; this.heat = Math.max(0.74, this.heat - 0.05); r.emit('morsure', { x: P.x, y: P.y, car: P }); P.spin += (r.R() - 0.5) * 5; if (r.soft || r.unarmed && P.st.hp < 1) r.expel(P, 'chasseur'); else { P.hp -= P.hpMax * 0.34; if (P.hp <= 0) { P.elim = 'chasseur'; r.wreck(P); } } }
    if (L.length > 9000) { L.splice(0, 3000); this.hk = Math.max(0, this.hk - 3000); }
  }
  stepTraps(dt) {
    const r = this.r, P = this.P, T = r.track; this.trap -= dt; for (let i = this.traps.length - 1; i >= 0; i--) { const q = this.traps[i]; if (Math.hypot(q.x - P.x, q.y - P.y) > 190) { this.traps.splice(i, 1); const k = r.things.indexOf(q); if (k >= 0) r.things.splice(k, 1); } } if (this.trap > 0) return; this.trap = 1.5 + r.R() * 1.8; if (this.traps.length > 26) return;
    let x, y, ix; if (T.arena) { x = P.x + P.vx * 1.4 + (r.R() - 0.5) * 22; y = P.y + P.vy * 1.4 + (r.R() - 0.5) * 22; if (T.wallAt(x, y) > -2) return; } else { const v = Math.max(16, Math.abs(P.vf)), j = (P.i + Math.round((v * (1.5 + r.R() * 1.3)) / T.ds)) % T.n, m = T.hw[j] - 1.4, q = T.at(j * T.ds, (r.R() * 2 - 1) * m); x = q.x; y = q.y; ix = q.i; if (T.abri?.[ix]) return; }
    const k = r.R(); if (k < 0.25) { r.slicks.push({ x, y, r: 2.6, t: 30, by: null, own: 0, i: ix, el: T.el && ix !== undefined ? T.elAt(ix, x, y) : 0 }); return; } const q = thing(k < 0.6 ? 'rocher' : 'fut', x, y, { fall: 1.15, z: 50, i: ix }); r.things.push(q); this.traps.push(q);
  }

  // éléments affichés à l'écran : texte, sous-texte, jauge, alerte
  hud() {
    const r = this.r, L = [], P = this.P; if (this.game) L.push(...[this.game.hud()].flat()); if (this.monstre) L.push(this.monstre.hud());
    if (this.goal === 'tenir') L.push({ t: mmss(Math.ceil(this.o.dur - r.time)), sub: this.mult > 1 ? `Tenir, gains ×${this.mult}` : 'Tenir', big: true });
    if (this.goal === 'temps') L.push({ t: this.clock.toFixed(1).replace('.', ','), sub: `${this.passed} passage${this.passed > 1 ? 's' : ''}`, warn: this.clock < 5, big: true });
    if (this.goal === 'semer') L.push(this.police.seen || !(this.police.saw > 2) ? { t: 'Sème-les', sub: 'Sors de leur vue' } : { t: `Hors de vue ${Math.max(0, 7 - this.police.unseen).toFixed(0)}`, sub: 'Reste caché', p: this.police.unseen / 7 });
    if (this.goal === 'butin') L.push({ t: this.cargo ? `Butin ${Math.round(this.cargo)} ₣` : 'Va au sac', sub: `Livré ${this.got}/${this.bags}` });
    if (this.goal === 'colis') { L.push({ t: this.clock.toFixed(1).replace('.', ','), sub: `Adresse ${Math.min(this.stops, this.got + 1)}/${this.stops}`, warn: this.clock < 8, big: true }); if (this.o.colis === 'fragile') L.push({ t: 'Colis', p: this.etat, warn: this.etat < 0.45 }); }
    if (this.soi) L.push(...this.soi.hud());
    if (this.goal === 'duel') L.push({ t: 'Toi', p: this.jp, warn: this.jp < 0.35 }, { t: this.rival?.name || 'Rival', p: this.jr, sub: this.gap === undefined ? '' : `${this.gap >= 0 ? '+' : '−'}${Math.abs(Math.round(this.gap))} m` });
    if (this.goal === 'police') { const c = this.runner.cur; L.push({ t: mmss(this.o.dur - r.time), sub: `Fuyard ${Math.min(this.runner.L.length, this.runner.k + 1)}/${this.runner.L.length}`, big: true }); if (c && !c.out) L.push({ t: 'Arrestation', p: c.arrest }); }
    if (this.goal === 'elim' && this.last && !this.done) L.push(this.tic ? { t: `${Math.max(0, Math.ceil(this.next - r.time))}`, sub: this.last === P ? 'Tu es dernier !' : `Dernier : ${this.last.name}`, warn: this.last === P, big: true } : { t: this.last === P ? 'Tu es dernier !' : 'Élimination au tour', sub: this.last === P ? 'Remonte avant la ligne' : `Dernier : ${this.last.name}`, warn: this.last === P });
    if (this.goal === 'jetons') L.push({ t: `${P.score}/${this.need}`, sub: 'Jetons', big: true });
    if (this.goal === 'survie') L.push({ t: mmss(r.time), sub: 'Survie', big: true });
    if (this.bomb) L.push({ t: `${Math.ceil(this.bt)}`, sub: this.bomb === P ? 'Tu as la bombe !' : `Bombe : ${this.bomb.name}`, warn: this.bomb === P }); if (this.vmin && !P.dead) L.push({ t: 'Vitesse mini', p: P.slow, warn: P.slow > 0.35 }); if (r.hunter && r.hunter.d < 60) L.push({ t: 'Ton fantôme', sub: `${Math.round(r.hunter.d * 1)} m`, warn: r.hunter.d < 18 });
    if (this.extra) L.push(...this.extra.hud()); if (this.police && this.police.arrest > 0.02) L.push({ t: 'Arrestation', p: this.police.arrest, warn: true }); return L;
  }
  get stars() { return this.police ? this.police.lvl : 0; }
}
export { clear };
