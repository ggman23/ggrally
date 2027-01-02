// Simulation de course : physique, collisions, armes, bonus, classement.
// Pas de DOM ni de Three.js ici ; le rendu lit l'état et consomme `events`.
import { clamp, clamp01, smooth, wrapAngle, rng } from './util.js';
import { SURF } from './track.js';
import { drive, hunt, makeProfile, meuble } from './ai.js';
import { Endurance } from './endurance.js';
import { special, stepArms, wantsSpecial } from './arms.js';
import { stepThings } from './things.js';
import { Rules } from './rules.js';
import { Balade } from './balade.js';
import { Viree } from './viree.js';
import { Cavale } from './cavale.js';
import { Royale } from './royale.js';
import { Etape } from './enroute.js';
import { Traversee } from './traversee.js';
import { Vie, heurter, dist } from './vie.js';
import { Bord } from './bord.js';
import { ailleurs, ETAGE } from './ouvrages.js';
import { Merite, glisser } from './style.js';
import { Finesse } from './finesse.js';
import { rouler, piloter, tenue, REG } from './conduite.js';
import { obstacles } from './fourches.js';
import { Portes, portesDe } from './portes.js';
import { Tirs } from './biathlon.js';
import { Poursuite } from './poursuite.js';
import { Usure } from './usure.js';
import { Ligne } from './ligne.js';

const CIRC = [-1, 0, 1];               // trois cercles par voiture
const SURFACE = [
  { v: 1, g: 1 },                      // asphalte
  { v: 0.74, g: 0.8 },                 // bas-côté
  { v: 0.9, g: 0.82 },                 // raccourci
  { v: 1, g: 0.3 },                    // verglas, huile
  { v: 0.62, g: 0.56, off: 1 },        // herbe
  { v: 0.36, g: 0.5, off: 1 },         // bac à graviers
  { v: 0.98, g: 0.97 },                // dégagement bitumé
  { v: 1, g: 0.96 },                   // vibreur
  { v: 0.93, g: 0.68, off: 1 },        // piste en terre
  { v: 0.84, g: 0.6, off: 1 },         // sable
  { v: 0.9, g: 0.52, off: 1 },         // neige tassée
  { v: 0.96, g: 0.36, off: 1 },        // lac gelé
  { v: 0.74, g: 0.52, off: 1 },        // boue
  { v: 0.5, g: 0.55, off: 1 },         // dune molle
  { v: 0.46, g: 0.45, off: 1 },        // poudreuse
];
const PENTE = [0, 0];
export const HK = 10;                  // un repère de chronométrage tous les 10 mètres de jeu

export class Race {
  constructor(track, entrants, opts = {}) {
    { const P = opts.portes ? portesDe(track) : null; this.track = track; this.line = (P || track).line; this.Tp = P ? P.T : track; } // trajectoire : une piste vivante en suit sa propre copie, et des portes la déplacent
    this.laps = opts.laps || track.def.laps;
    this.R = rng(opts.seed || 1); this.seed0 = opts.seed || 1;
    this.time = 0;
    this.countdown = opts.countdown ?? 3.6;
    this.events = [];
    this.bullets = [];
    this.mines = [];
    this.cashUnit = opts.cashUnit || 40;
    this.missiles = []; this.slicks = []; this.smokes = []; this.things = track.fourches ? obstacles(track) : []; this.marks = [];
    this.pickups = track.pickups.map((p) => ({ ...p, on: true, t: 0 }));
    this.finishedCount = 0;
    this.over = false;
    // combat : la formule d'origine ; course et chrono : sans armes ; derby : dernier debout
    this.mode = opts.mode || 'combat'; this.pure = this.mode === 'course' || this.mode === 'chrono'; this.derby = this.mode === 'derby'; this.unarmed = this.pure || !!opts.unarmed;
    // « jeu » : pas de tours, le but vient des règles (poursuite, ballon, quilles, adresse) ; `soft` : la tôle ne souffre pas
    this.jeu = this.mode === 'jeu'; this.soft = !!opts.soft; this.special = opts.special ?? !this.unarmed; this.power = !!opts.power; this.aide = !!opts.aide; this.simu = !!opts.simu; this.glace = opts.glace ? 0.5 : 1; this.life = opts.life || 1;
    this.wet = opts.wet || 0; this.bandLen = track.big ? 320 : 140;
    if (track.big && !track.libre && !this.pure && opts.bonus !== false) this.pickups = this.bigPickups();
    if (this.pure || this.soft || (this.derby || opts.rules) && !opts.bonus) this.pickups = [];
    if (this.derby || opts.rules) { let k = 0; for (const p of this.pickups) { if (p.kind === 'cash') p.kind = ['fix', 'nitro', 'ammo'][k++ % 3]; if (this.unarmed && p.kind === 'ammo') p.kind = k++ % 2 ? 'fix' : 'nitro'; } }
    this.heatAt = this.derby ? opts.heatAt ?? 180 : Infinity; this.count = entrants.filter((e) => !e.npc).length;
    this.rubber = opts.rubber ?? 1; this.g = 32; this.triche = null;
    this.assist = opts.assist ?? 0; this.heat = opts.heat ?? 1; // acharnement sur le joueur
    this.ouverte = this.pure && !!track.mont && !opts.rules; if (this.ouverte) this.laps = 1;
    if (track.borner) track.borner(opts.rules?.col?.part || track.def.part); // un col : où l'on part, où l'on arrive
    this.cars = entrants.map((e, i) => this.makeCar(e, i));
    this.player = this.cars.find((c) => c.isPlayer) || null; this.humains = this.cars.filter((c) => c.isPlayer); // plusieurs au même endroit : tous sont des joueurs, le premier sert de repère
    this.racers = this.cars.filter((c) => !c.npc); this.order = this.racers.slice();
    this.tmp = { x: 0, y: 0 };
    this.lastBeep = 99;
    if (opts.endurance) this.endu = new Endurance(this, opts.endurance);
    if (opts.balade) this.rules = new (opts.balade.royale ? Royale : opts.balade.cav ? Cavale : opts.balade.ville ? Viree : opts.balade.trav ? Traversee : opts.balade.etape ? Etape : Balade)(this, opts.balade); else if (opts.rules) this.rules = new Rules(this, opts.rules);
    if (this.ouverte) this.ligne = new Ligne(this);
    this.sansBoost = !!opts.sansBoost; if (this.sansBoost) { for (const c of this.cars) c.nitro = 0; let k = 0; for (const p of this.pickups) if (p.kind === 'nitro') p.kind = this.unarmed || k++ % 2 ? 'fix' : 'ammo'; } else if (opts.merite) { this.merite = new Merite(this); for (const p of this.pickups) if (p.kind === 'nitro') p.kind = this.unarmed ? 'fix' : 'ammo'; }
    if (this.track.vide) this.bord = new Bord(this); if (opts.vie) this.vie = new Vie(this, { seed: opts.seed || 1, ...opts.vie });
    if (opts.fin && Object.values(opts.fin).some(Boolean) && !this.derby) this.fin = new Finesse(this, opts.fin);
    if (opts.portes && this.player) this.portes = new Portes(this); this.enfile = opts.enfile || null; if (opts.usure && !this.fin) this.usure = new Usure(this); if (opts.tir && this.pure && !this.endu) this.tirs = new Tirs(this, opts.tir); this.pours = opts.pours && this.pure ? new Poursuite(this, opts.pours) : null;
    this.rank();
  }

  makeCar(e, i) {
    if (this.ouverte && this.track.mont.rev && !this.track.col) e = { ...e, haut: e.slot ?? i }; if (e.haut !== undefined && this.track.mont?.rev) { const T = this.track, k = e.haut; e = { ...e, s0: T.mont.dep * T.ds - k * 5.4, o0: (k % 2 ? 1 : -1) * Math.min(2.3, T.hw[T.mont.dep] * 0.5) }; } // départ du sommet
    const st = e.stats, ech = e.ech || 1, lg = e.car.len * ech, la = e.car.wid * ech, g = e.s0 !== undefined ? this.track.at(((e.s0 % this.track.len) + this.track.len) % this.track.len, e.o0 || 0) : e.at ? { i: this.track.nearestIdx(e.at.x, e.at.y), ...e.at } : this.derby ? this.ring(e.slot ?? i) : this.track.grid(e.slot ?? i, this.ouverte), gs = this.track.big ? 8 + (e.slot ?? i) * 6.6 : 7 + (e.slot ?? i) * 5.2;
    const c = {
      ...e, id: i, st, x: g.x, y: g.y, a: g.a, px: g.x, py: g.y, pa: g.a, vx: 0, vy: 0, w: 0, spin: 0,
      z: 0, vz: 0, air: false, pz: 0, i: g.i, prog: -gs, base: -gs, lap: 0, el: this.track.mont || this.track.denivele ? this.track.elAt(g.i, g.x, g.y) : 0, gm: 1, aff: Math.max(e.car.off || 0, e.stats?.off || 0), hist: new Float32Array(512), hk: 0, laps: [], draft: 0, pos: i + 1,
      hpMax: st.hp * (this.derby ? 2.4 + this.count * 0.06 : 1) * (e.life ?? 1), hp: st.hp * (this.derby ? 2.4 + this.count * 0.06 : e.health ?? 1) * (e.life ?? 1), nitro: 60, ammo: 100, mines: e.mines || 0, spikes: !!e.spikes,
      fuel: !!e.fuel, kit: !!e.kit, cd: 0, mineCd: 0, hitCd: 0, dead: false, finished: false, finishTime: 0,
      ech, len: lg, wid: la, r: la * 0.5, off: (lg - la) * 0.5,
      ctl: { steer: 0, gas: 0, brake: 0, fire: false, turbo: false, mine: false },
      kills: 0, cash: 0, lapStart: 0, bestLap: Infinity, dmgDealt: 0, dmgTaken: 0, lastHitBy: null, lastHitT: -9,
      vf: 0, vl: 0, surf: 0, boosting: false, slip: 0, muzzle: 0, wrong: 0, resetT: 0, topSpeed: 0, barrel: 0,
    };
    c.ai = { lane: 0, laneT: 0, stuck: 0, rev: 0, think: this.R() * 0.3, fireT: 0, prof: this.track.libre ? null : makeProfile(this.Tp, st, e.skill ?? 0.9), seed: this.R() };
    return c;
  }

  // démolition : en cercle face au centre, ou face à face le long de la piste
  ring(k) { const T = this.track; if (T.arena) { const p = T.at((k / this.count) * T.len, 0); p.a = Math.atan2(-p.y, -p.x); return p; } const p = T.at((k - this.count / 2) * 30, k % 2 ? 1.5 : -1.5); if (k % 2 === 0) p.a = wrapAngle(p.a); else p.a = wrapAngle(p.a + Math.PI); return p; }
  // grands circuits : de quoi réparer et recharger tous les cent cinquante mètres
  bigPickups() { const T = this.track, R = rng(T.seed * 31 + 5), K = ['nitro', 'fix', 'ammo'], n = Math.max(8, Math.round(T.len / 150)); return Array.from({ length: n }, (_, i) => { const s = (0.04 + (0.94 * (i + 0.4 * R())) / n) * T.len, j = Math.floor(s / T.ds) % T.n, m = T.hw[j] - 1.6, p = T.at(s, R.range(-m, m)); return { kind: K[i % 3], x: p.x, y: p.y, s, on: true, t: 0, i: j }; }); }
  friends(a, b) { return !!a.team && a.team === b.team; }
  smoked(x, y, el = 0) { return this.smokes.some((q) => (q.x - x) ** 2 + (q.y - y) ** 2 < q.r * q.r && Math.abs((q.el || 0) - el) < ETAGE); }
  // deux voitures à portée l'une de l'autre ? Pas si un tablier de pont les sépare
  separe(a, b) { if (!ailleurs(a, b)) return false; const T = this.track, d = Math.abs(a.i - b.i); return Math.min(d, T.n - d) * T.ds > 70; }
  // tient à jour l'étage d'un projectile ou d'un objet qui se déplace
  suivre(o) { const T = this.track; if (!T.el) return; o.i = o.i === undefined ? T.nearestIdx(o.x, o.y) : T.track(o.i, o.x, o.y, o.el); o.el = T.elAt(o.i, o.x, o.y, o.el); }
  mur(o) { const T = this.track; return T.murAt ? T.murAt(o.i, o.x, o.y) : T.wallAt(o.x, o.y); }
  emit(type, o = {}) { o.type = type; this.events.push(o); if (this.fin) this.fin.choc(type, o); if (this.usure) this.usure.choc(type, o); if (type === 'impact' && this.vie && !this.rules) this.vie.impact(o.x, o.y); if (this.merite && (type === 'crash' || type === 'scrape' && o.v > 4)) this.merite.choc(o.car); if (this.rules) { if (type === 'chute') this.rules.fell(o.q, o.car); else if (type === 'impact') this.rules.impact(o.x, o.y); else if (type === 'bump' || type === 'crash' || type === 'scrape' || type === 'land') this.rules.choc(type, o); } }

  step(dt) {
    if (this.revue) { this.revue.step(dt); return; } // on rejoue des passages : plus rien n'est simulé
    if (this.track.vers) this.track.vers((this.player || this.cars[0]).i); // cumul : le circuit où l'on se trouve
    for (const c of this.cars) { c.px = c.x; c.py = c.y; c.pa = c.a; c.pz = c.z; }
    if (this.countdown > 0) {
      this.countdown -= dt; if (this.fin) this.fin.attente();
      const b = Math.ceil(this.countdown);
      if (b < this.lastBeep && b <= 3) { this.lastBeep = b; this.emit(b > 0 ? 'beep' : 'go', { n: b }); }
    } else this.time += dt;
    const live = this.countdown <= 0; if (live && this.fin) this.fin.step(dt);
    for (const c of this.cars) {
      if (c.out) continue;
      if (c.guide) { if (live) c.guide(this, c, dt); continue; } // la voiture est menée par un jeu, pas par la route
      if (!live) { c.ctl.gas = c.isPlayer ? c.ctl.gas : 1; continue; }
      if (c.pit) { this.endu.stepPit(c, dt); continue; }
      if (c.trou > 0) { (this.ligne || (this.rules?.sortir ? this.rules : this.rules?.game?.sortir ? this.rules.game : c.chu ? this.bord : this.vie)).sortir(c, dt); continue; }
      if (c.dead) { c.ctl.steer = 0; c.ctl.gas = 0; c.ctl.brake = 0; c.ctl.fire = c.ctl.turbo = c.ctl.mine = false; }
      else if (this.halt) { c.ctl.gas = c.ctl.steer = 0; c.ctl.brake = c.vf > 0.5 ? 1 : 0; c.ctl.fire = c.ctl.turbo = c.ctl.mine = false; }
      else if (!c.isPlayer || c.finished || c.auto) (c.brain || (this.derby ? hunt : this.simu && !c.st.caisse ? piloter : drive))(this, c, dt);
      this.stepCar(c, dt);
    }
    if (this.triche && this.player) { const P = this.player, t = this.triche; if (t.nitro && !this.sansBoost) P.nitro = 100; if (t.munitions) { P.ammo = 100; if (this.special) P.mines = Math.max(P.mines, 3); } if (t.invincible && !P.dead) P.hp = Math.max(P.hp, 1); }
    if (live) {
      if (this.endu) this.endu.step(dt); if (this.vie) this.vie.step(dt); if (this.bord && !this.elec) this.bord.step(); if (this.merite) this.merite.step(dt);
      if (this.time > this.heatAt) this.overheat(dt);
      this.collideCars();
      this.stepBullets(dt);
      this.stepMines(dt);
      stepArms(this, dt); if (this.things.length) stepThings(this, dt); if (this.rules) this.rules.step(dt); if (this.ligne) this.ligne.step(dt); if (this.portes) this.portes.step(); if (this.tirs) this.tirs.step(dt); if (this.enfile) this.enfile.step(this); if (this.usure) this.usure.step(dt);
      this.stepPickups(dt);
      this.rank();
    }
  }

  groundAt(x, y) {
    for (const r of this.track.ramps) {
      const c = Math.cos(r.a), s = Math.sin(r.a), dx = x - r.x, dy = y - r.y;
      const u = dx * c + dy * s, v = -dx * s + dy * c;
      if (Math.abs(u) < r.l / 2 && Math.abs(v) < r.w / 2 + 0.4) return r.bump ? r.h * Math.sin(Math.PI * (u / r.l + 0.5)) : ((u + r.l / 2) / r.l) * 1.5;
    }
    return 0;
  }

  stepCar(c, dt) {
    const T = this.track, st = c.st, ctl = c.ctl;
    let ca = Math.cos(c.a), sa = Math.sin(c.a);
    let vf = c.vx * ca + c.vy * sa, vl = -c.vx * sa + c.vy * ca;
    const surf = T.surfaceAt(c.x, c.y, c.i); c.surf = surf;
    const zs = st.sols && st.sols[surf]; let S = zs || SURFACE[surf]; if (S.off && c.aff) S = { v: S.v + (1 - S.v) * 0.78 * c.aff, g: S.g + (1 - S.g) * 0.47 * c.aff };
    const hurt = c.hp < c.hpMax * 0.25 ? 0.93 : 1, abri = T.abri ? T.abri[c.i] : 0, gm = abri ? c.gm : c.gm * (1 - 0.16 * (c.eau ?? this.wet)) * (c.adh ?? 1);
    let vmax = st.vmax * S.v * hurt * (c.band || 1) * (abri ? 1 : c.vsol ?? 1), acc = st.acc, grip = st.grip * S.g * gm * (abri ? 1 : this.glace); const mb = T.rs && surf > 7 && !zs ? meuble(surf, c.aff) : null; if (mb) { vmax *= mb[0]; grip *= mb[1]; acc *= mb[2]; }
    if (T.mont) acc *= T.mont.air(c.el || 0); if (c.flat > 0) { vmax *= 0.72; grip *= 0.7; } if (c.oil > 0) grip *= 0.3; if (c.ram > 0) { vmax *= 1.18; acc *= 1.9; } const kx = c.kx; if (kx) { vmax *= kx[0]; acc *= kx[1]; grip *= kx[2]; } // ce que les règles font à cette voiture : [vitesse, reprises, tenue, freins]
    const fk = c.fk; if (fk) { vmax *= fk[0]; acc *= fk[1]; grip *= fk[2]; }
    if (st.df) grip *= 1 + st.df * Math.min(1.2, Math.max(0, vf) / st.vmax) ** 2;
    const cs = st.caisse, plat = cs && ctl.gas > 0 && vf > 6; if (plat) grip *= 0.86; // couché, on file ; assis, on tourne
    if (this.mode === 'course' || this.aspire) { // aspiration derrière une voiture
      let d = 0; const vd = cs ? 9 : 20; if (vf > vd && !c.finished) for (const o of this.cars) { if (o === c || o.pit || o.hors || o.out) continue; const dx = o.x - c.x, dy = o.y - c.y, u = dx * ca + dy * sa; if (u < 3 || u > 30) continue; if (Math.abs(-dx * sa + dy * ca) < 2.1 && o.vf > vd * 0.75) d = Math.max(d, 1 - u / 34); }
      c.draft += clamp(d - c.draft, -1.4 * dt, 2.2 * dt); vmax *= 1 + 0.05 * c.draft; acc *= 1 + 0.25 * c.draft;
    }
    if (c.tank !== undefined) { acc *= 1 - 0.1 * c.tank; if (c.tank <= 0) { vmax *= 0.34; acc *= 0.4; } }

    c.boosting = false; const simu = this.simu && !cs; if (simu && (surf === 1 || S.off)) grip *= REG.bord; // hors de la route, la simulation ne pardonne pas
    if (!c.air && !c.dead) {
      if (ctl.turbo && c.nitro > 0 && !c.finished) {
        c.boosting = true; c.nitro = Math.max(0, c.nitro - dt * (c.fuel ? 14 : 27) * (c.st.nit || 1));
        if (cs) vf += 5 * dt * clamp01(1.4 - vf / 20); // un coup de pied par terre
        else if (this.pure) { vmax *= 1.075; acc *= 1.4; } else { vmax *= 1.27; acc *= 1.75; }
        if (c.fuel && c.hp > c.hpMax * 0.15) c.hp -= dt * 1.1;
      } else if (!this.sansBoost && (!this.merite || c.npc)) c.nitro = Math.min(100, c.nitro + dt * (this.pure ? (ctl.brake > 0 && vf > 12 ? 13 : 3.4) : 1.6));
      const gas = c.boosting ? 1 : ctl.gas;
      if (cs) { if (gas > 0 && vf > -2 && vf < 7) vf += acc * cs[3] * gas * dt * (1 - vf / 7.5); vf -= Math.sign(vf) * Math.min(Math.abs(vf), (cs[0] * (1 + (1 - S.v) * (S.off ? 14 : 5)) + cs[plat ? 2 : 1] * vf * vf * (1 - 0.42 * c.draft)) * dt); }
      else if (simu) { const e = rouler(c, { vf, vl, grip: (grip * tenue(st)) / st.grip, acc, vmax, brk: (st.brk || 46) * S.g * gm * (st.df ? 1 + 0.5 * st.df * (vf / st.vmax) ** 2 : 1) * (kx ? kx[3] : 1) * (fk ? fk[3] : 1), gas, ctl }, dt); vf = e[0]; vl = e[1]; if (surf === 1 || S.off) vf -= vf * REG.herbe * dt; }
      else if (gas > 0 && vf < vmax) vf += acc * gas * dt * clamp01(1.12 - (Math.max(0, vf) / vmax) ** 2.2);
      if (vf > vmax && !simu) vf -= (vf - vmax) * 2.4 * dt;
      if (ctl.brake > 0) {
        if (vf > 0.6) { if (!simu) vf = Math.max(0, vf - (st.brk || 46) * S.g * (mb ? mb[1] : 1) * gm * (st.df ? 1 + 0.5 * st.df * (vf / st.vmax) ** 2 : 1) * ctl.brake * (kx ? kx[3] : 1) * (fk ? fk[3] : 1) * dt); }
        else if (vf > -11) vf -= acc * 0.7 * ctl.brake * dt;
      } else if (!gas && !cs && !simu) vf -= vf * 0.55 * (kx?.[5] ?? 1) * dt;
      if (!cs) vf -= vf * 0.04 * dt;
      if (T.col) { const p = T.grav * (cs ? T.gravC : 1) * T.pente[c.i] * (ca * T.tx[c.i] + sa * T.ty[c.i]); vf -= (p > 0 && !cs ? Math.min(p, acc * 0.7) : p > 0 && ctl.gas > 0 && vf < 6.5 ? Math.min(p, acc * cs[3] * 0.34) : p) * dt; } // en première, tout finit par monter
      else if (T.pente) vf -= (T.grav || 8) * (cs ? 3 : 1) * T.pente[c.i] * (ca * T.tx[c.i] + sa * T.ty[c.i]) * dt; // la rampe d'un pont se sent
      else if (T.libre) { T.sol(c.x, c.y, PENTE, c.el); vf -= (T.grav || 8) * (ca * PENTE[0] + sa * PENTE[1]) * dt; } // les côtes aussi
      // adhérence latérale : la voiture glisse un peu, puis franchement au-delà
      if (!simu) {
      const drift = ctl.brake > 0 && Math.abs(ctl.steer) > 0.3 && vf > 14 ? 0.72 : 1;
      const gl = this.derive && c.isPlayer && vf > 5 ? glisser(c, grip, vf, ctl, (c.gl ||= {}), dt) : null;
      if (gl) { // concours de dérapage : la trajectoire tourne vers le capot sans manger la vitesse
        const V = Math.hypot(vf, vl), b0 = Math.atan2(-vl, vf), b1 = b0 - Math.sign(b0) * Math.min(Math.abs(b0) * Math.min(1, 9.5 * dt), gl[0] * dt), v1 = V - V * Math.sin(Math.abs(b1)) * 0.16 * dt; vf = v1 * Math.cos(b1); vl = -v1 * Math.sin(b1);
      } else { vl += clamp(-vl * 9.5 * dt, -grip * drift * dt, grip * drift * dt); vf -= Math.abs(vl) * 0.42 * dt; }
      const yawMax = Math.min(3.15, (grip * 1.16) / Math.max(7, Math.abs(vf))) * (drift < 1 ? 1.22 : 1);
      const want = gl ? gl[1] * smooth(0.3, 6, Math.abs(vf)) * (vf < -0.3 ? -1 : 1) : (c.tire ? clamp(ctl.steer + c.tire, -1, 1) : ctl.steer) * yawMax * smooth(0.3, 6, Math.abs(vf)) * (vf < -0.3 ? -1 : 1);
      c.w += (want - c.w) * Math.min(1, 11 * dt);
      // aide du joueur : volant presque droit, la voiture se réaligne sur la piste qui vient
      }
      // simulation : nez contre un mur, au pas et gaz ouverts, la voiture pivote vers la piste ; la faute coûte déjà assez
      if (simu && c.colle > 0) { c.colle -= dt; if (ctl.gas > 0 && !ctl.brake && Math.hypot(vf, vl) < 5) { const d = wrapAngle(Math.atan2(T.ty[c.i], T.tx[c.i]) - c.a); c.a += Math.sign(d) * Math.min(Math.abs(d), REG.degage * dt); } }
      if (c.isPlayer && this.assist && !simu && !this.derby && !this.derive && (!this.jeu || this.aide) && !c.auto && vf > 9 && !c.finished) {
        const j = (c.i + Math.round((vf * 0.3) / T.ds)) % T.n, d = wrapAngle(Math.atan2(T.ty[j], T.tx[j]) - c.a), free = 1 - Math.min(1, Math.abs(ctl.steer) / 0.45);
        if (Math.abs(d) < 0.8) c.a += d * free * this.assist * dt;
        // braquer trop loin de l'axe de la piste devient progressivement plus dur
        if (Math.sign(d) !== Math.sign(ctl.steer) && Math.abs(d) > 0.42 && Math.abs(d) < 1.3) c.w *= 1 - Math.min(1, (Math.abs(d) - 0.42) * 7 * this.assist * dt);
      }
      // en balade, la route n'a pas de sens : on se cale sur celui où l'on roule, et seulement quand on la suit déjà
      if (T.libre && c.isPlayer && this.assist && vf > 9 && T.bord(c.x, c.y) < -0.3) { let d = wrapAngle(Math.atan2(T.ty[c.i], T.tx[c.i]) - c.a); if (Math.abs(d) > 1.5708) d = wrapAngle(d + Math.PI); if (Math.abs(d) < 0.4) c.a += d * (1 - Math.min(1, Math.abs(ctl.steer) / 0.35)) * this.assist * 0.6 * dt; }
    } else if (c.dead) { vf -= vf * 1.5 * dt; vl -= vl * 1.8 * dt; c.w *= 1 - 2 * dt; }
    c.spin *= Math.exp(-3.4 * dt);
    c.a = wrapAngle(c.a + (c.w + c.spin) * dt);
    c.vf = vf; c.vl = vl; c.topSpeed = Math.max(c.topSpeed, vf);
    c.slip = c.air ? 0 : clamp01((Math.abs(vl) - 2.6) / 7); if (simu && c.sm && !c.air && vf > 5) c.slip = clamp01(Math.max(c.slip, (Math.abs(c.sm.av) - 1.2) * 0.6, (Math.abs(c.sm.ar) - 1) * 0.8, c.sm.pat * 0.6)); // les pneus crient avant de lâcher : c'est ce qui renseigne
    // la vitesse est conservée dans l'ancien repère, puis l'adhérence la réaligne
    c.vx = vf * ca - vl * sa; c.vy = vf * sa + vl * ca;
    c.x += c.vx * dt; c.y += c.vy * dt;

    // hauteur : tremplins et chute
    const g = this.groundAt(c.x, c.y);
    if (!c.air) {
      const up = (g - c.z) / dt;
      if (g >= c.z - 0.02) { c.z = g; c.vz = clamp(up, 0, 11); }
      else if (c.z - g > 0.12) { c.air = true; c.vz = Math.min(c.vzr || c.vz, 11); this.emit('jump', { car: c }); }
      if (g > 0) c.vzr = Math.max(0, vf * 0.27);
    }
    if (c.air) {
      c.z += c.vz * dt; c.vz -= this.g * dt;
      if (c.z <= g) { this.emit('land', { car: c, x: c.x, y: c.y, v: -c.vz + (T.denivele ? c.vs || 0 : 0) }); c.vb = c.vs || 0; c.gb = 0; c.z = g; c.vz = 0; c.air = false; }
    }

    this.collideWall(c, dt);

    // progression sur le tour
    const ni = T.track(c.i, c.x, c.y, c.el);
    let di = ni - c.i; if (di > T.n / 2) di -= T.n; if (di < -T.n / 2) di += T.n;
    c.i = ni; if (T.vers) T.vers(ni); const vo = T.fourches ? (c.voie = T.sur) : null; if (T.el) { const e = c.el; c.el = T.elAt(ni, c.x, c.y, e); if (T.denivele) this.crete(c, c.el - e, dt); } this.advance(c, di, dt);
    if (!c.dead && !this.derby && (!this.jeu || this.aide)) {
      const fw = vo ? ca * vo.tx + sa * vo.ty : ca * T.tx[ni] + sa * T.ty[ni];
      if (fw < -0.35 && vf > 4) c.wrong += dt; else c.wrong = 0;
      // carrefour pris du mauvais côté : la place sur la piste ne bouge plus, on prévient puis on ramène
      if (T.ouv?.niveaux.length) { if (Math.hypot(c.x - T.px[ni], c.y - T.py[ni]) > 27 && T.dirtAt(c.x, c.y) > 1) { const e = c.egare || 0; c.egare = e + dt; if (c.isPlayer && e < 0.35 && c.egare >= 0.35) this.emit('egare', { car: c }); if (c.egare > 3) { c.egare = 0; this.reset(c); } } else c.egare = 0; }
    }

    c.cd -= dt; c.mineCd -= dt; c.hitCd -= dt; c.muzzle = Math.max(0, c.muzzle - dt * 14);
    if (c.dead || c.finished) return;
    if (ctl.fire) this.fire(c);
    if (ctl.mine) this.dropMine(c);
    if (c.kit && c.hp < c.hpMax * 0.35) { c.kit = false; c.hp += c.hpMax * 0.4; this.emit('kit', { car: c }); }
    if (c.hp <= 0) this.wreck(c);
  }

  // le sol vient de monter ou de descendre de `d` : en haut d'une côte prise trop vite, la route se dérobe et la voiture vole
  crete(c, d, dt) {
    if (Math.abs(d) > 3) { c.gb = c.vb = c.vs = 0; return; } const v = d / dt; if (c.air) { c.z = Math.max(0.001, c.z - d); c.vs = v; return; }
    c.gb = (c.gb || 0) + (c.vb || 0) * dt - d; c.vb = (c.vb || 0) - this.track.envol * dt; c.vs = (c.vs || 0) + (v - (c.vs || 0)) * Math.min(1, 30 * dt); if (c.gb <= 0 || c.npc || this.simu) { c.gb = 0; c.vb = Math.min(v, c.vs); } else if (c.gb > 0.14 && c.vf > 14 && !c.dead) { c.air = true; c.z = c.gb; c.vz = c.vb; c.gb = 0; this.emit('jump', { car: c }); }
  }

  // Progression continue et chronométrage interpolé entre deux pas de simulation.
  advance(c, di, dt) {
    const T = this.track, i = c.i, was = c.prog; c.base += di * T.ds;
    c.prog = c.base + clamp((c.x - T.px[i]) * T.tx[i] + (c.y - T.py[i]) * T.ty[i], -T.ds, T.ds); if (c.dead || c.finished || this.derby || this.jeu || c.npc) return;
    const at = (p) => this.time - dt * clamp((c.prog - p) / Math.max(1e-6, c.prog - was), 0, 1);
    while (c.prog >= c.hk * HK && c.hk <= (this.laps * T.len) / HK) { if (c.hk >= c.hist.length) { const h = new Float32Array(c.hist.length * 2); h.set(c.hist); c.hist = h; } c.hist[c.hk] = at(c.hk * HK); c.hk++; }
    if (this.ligne) { const L = this.ligne; if (c.prog < L.but) return; const t = at(L.but), pb = c.bestLap; c.lap = 1; c.lapStart = c.lastLap = c.bestLap = t; c.laps.push(t); this.finish(c, t); c.rang = this.finishedCount; c.brain = L.arret; if (this.mode === 'chrono') this.emit('lap', { car: c, lap: 1, time: t, prev: pb, last: true }); return; } // une seule ligne, au bout de la route
    const lap = Math.floor(c.prog / T.len); if (lap <= c.lap) return; if (this.tirs && this.mode === 'chrono' && lap < this.laps) { c.lap = lap; return; } // biathlon au chrono : un seul temps, du départ à l'arrivée
    const t = at(lap * T.len), lt = t - c.lapStart; c.lapStart = t; c.lap = lap; c.lastLap = lt; c.laps.push(lt); const pb = c.bestLap; if (lt < pb) c.bestLap = lt;
    if (lap >= this.laps || (this.mode === 'course' && this.finishedCount && !this.tirs)) { this.finish(c, t); if (this.mode === 'chrono') this.emit('lap', { car: c, lap, time: lt, prev: pb, last: true }); }
    else this.emit('lap', { car: c, lap, time: lt, prev: pb });
  }
  // Écart en secondes entre deux voitures, mesuré au dernier repère franchi par celle de derrière.
  gap(front, back) { const k = Math.min(back.hk, front.hk) - 1; return k < 0 ? null : Math.max(0, back.hist[k] - front.hist[k]); }

  finish(c, t = this.time) {
    c.finished = true; c.finishTime = t + (c.pena || 0); this.finishedCount++;
    this.emit('finish', { car: c, place: this.finishedCount });
  }

  collideWall(c, dt) {
    const T = this.track, ca = Math.cos(c.a), sa = Math.sin(c.a), n = this.tmp;
    let hit = 0, hx = 0, hy = 0;
    for (const o of CIRC) {
      const ox = ca * c.off * o, oy = sa * c.off * o, x = c.x + ox, y = c.y + oy;
      const pen = T.big ? T.hit(c.i, x, y, c.r, n, c.el) : (T.murAt ? T.murAt(c.i, x, y) : T.wallAt(x, y)) + c.r;
      if (pen <= 0 || (T.garde && (this.ligne || this.rules?.game)?.passe?.(c, n, pen))) continue;
      if (!T.big) if (T.murAt) T.murNormal(c.i, x, y, n); else T.wallNormal(x, y, n);
      c.x -= n.x * pen; c.y -= n.y * pen; if (this.simu) c.colle = 0.5;
      const vn = c.vx * n.x + c.vy * n.y;
      if (vn > 0) {
        const e = c.dead ? 0.1 : 0.32;
        c.vx -= n.x * vn * (1 + e); c.vy -= n.y * vn * (1 + e);
        const tx = -n.y, ty = n.x, vt = c.vx * tx + c.vy * ty, f = Math.min(Math.abs(vt), vn * (this.simu ? 0.22 + (REG.mur - 0.22) * clamp01((Math.abs(vt) - 4) / 10) : 0.22)) * Math.sign(vt); // en simulation, le mur ne sert plus de guide ; au pas, il laisse repartir
        c.vx -= tx * f; c.vy -= ty * f;
        c.spin -= clamp(((ox * n.y - oy * n.x) * vn) * 0.055, -2.6, 2.6);
        if (vn > hit) { hit = vn; hx = x + n.x * c.r; hy = y + n.y * c.r; }
      }
    }
    if (this.blocs?.length) heurter(this, c);
    if (hit > 1.5) {
      this.emit('scrape', { x: hx, y: hy, v: hit, car: c });
      if (hit > 9 && c.hitCd <= 0 && !c.dead) { c.hitCd = 0.25; this.damage(c, (hit - 9) * 0.55, null, 'mur'); this.emit('crash', { x: hx, y: hy, v: hit, car: c }); }
    }
  }

  collideCars() {
    const C = this.cars; if (this.elec) return; // chacun son rail
    for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
      const A = C[i], B = C[j];
      if (A.out || B.out || A.trou > 0 || B.trou > 0 || Math.abs(A.z - B.z) > 1.2 || ailleurs(A, B) || A.pit || B.pit || A.hors || B.hors || (this.ligne && A.finished !== B.finished)) continue;
      const dx = B.x - A.x, dy = B.y - A.y;
      if (dx * dx + dy * dy > Math.max(40, ((A.len + B.len) * 0.5 + 0.6) ** 2)) continue;
      const ca = Math.cos(A.a), sa = Math.sin(A.a), cb = Math.cos(B.a), sb = Math.sin(B.a), rr = A.r + B.r;
      let best = 0, nx = 0, ny = 0, cx = 0, cy = 0;
      for (const p of CIRC) for (const q of CIRC) {
        const ax = A.x + ca * A.off * p, ay = A.y + sa * A.off * p, bx = B.x + cb * B.off * q, by = B.y + sb * B.off * q;
        const ex = bx - ax, ey = by - ay, d = Math.hypot(ex, ey), pen = rr - d;
        if (pen > best) { best = pen; nx = d ? ex / d : 1; ny = d ? ey / d : 0; cx = ax + nx * A.r; cy = ay + ny * A.r; }
      }
      if (!best) continue;
      if (this.rules) this.rules.touch(A, B);
      const mA = A.dead ? 0.6 : A.st.mass * (A.ram > 0 ? 3 : 1), mB = B.dead ? 0.6 : B.st.mass * (B.ram > 0 ? 3 : 1), im = 1 / mA + 1 / mB;
      A.x -= nx * best * (1 / mA) / im; A.y -= ny * best * (1 / mA) / im;
      B.x += nx * best * (1 / mB) / im; B.y += ny * best * (1 / mB) / im;
      const vn = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
      if (vn >= 0) continue;
      const J = (-1.35 * vn) / im;
      A.vx -= (J / mA) * nx; A.vy -= (J / mA) * ny; B.vx += (J / mB) * nx; B.vy += (J / mB) * ny;
      A.spin = clamp(A.spin - ((cx - A.x) * ny - (cy - A.y) * nx) * (J / mA) * 0.1, -4, 4);
      B.spin = clamp(B.spin + ((cx - B.x) * ny - (cy - B.y) * nx) * (J / mB) * 0.1, -4, 4);
      const v = -vn;
      if (v > 2) this.emit('bump', { x: cx, y: cy, v, a: A, b: B });
      if (v > 4.5) {
        const fa = ca * nx + sa * ny, fb = -(cb * nx + sb * ny); // qui frappe avec l'avant ?
        const base = (v - 4.5) * (this.derby ? 1.15 : 0.62);
        const give = (X, f) => (f > 0.6 ? (X.spikes ? 2.6 : X.ram > 0 ? 2.4 : 1.25) : 0.8) * Math.sqrt(X.st.mass);
        if (!B.dead) this.damage(B, base * give(A, fa) * (fb > 0.6 ? 0.8 : 1) * (B.ram > 0 ? 0.25 : 1), A.dead ? null : A, 'choc', cx, cy);
        if (!A.dead) this.damage(A, base * give(B, fb) * (fa > 0.6 ? 0.55 : 1) * (A.ram > 0 ? 0.25 : 1), B.dead ? null : B, 'choc', cx, cy);
      }
    }
  }

  // x, y : le point touché, quand il compte (monstres blindés)
  damage(c, d, by, how, x, y) {
    if (c.blinde && !c.dead && d > 0) d = c.blinde(d, how, x, y, by);
    if (c.dead || c.finished || c.out || d <= 0 || (by && by !== c && this.friends(c, by))) return; if (this.soft) { this.rules?.game?.frappe?.(c, how, by, d); this.emit('hurt', { car: c, d: d * 0.3, by, how }); return; }
    // en course pure la tôle ne tue pas ; en endurance elle s'abîme et se répare aux stands
    if (this.pure) { if (this.endu || this.rules?.game?.tole) c.hp = Math.max(c.hpMax * 0.12, c.hp - d * 0.5); this.emit('hurt', { car: c, d: d * 0.4, by, how }); return; }
    if (this.derby && how === 'mur') d *= 0.35;
    if (c.isPlayer) d *= this.playerDmg ?? 1;
    c.hp -= d; c.dmgTaken += d;
    if (by && by !== c) { c.lastHitBy = by; c.lastHitT = this.time; by.dmgDealt += d; }
    this.emit('hurt', { car: c, d, by, how });
    if (c.hp <= 0) this.wreck(c);
  }

  // passé le temps réglementaire, les moteurs chauffent : tout le monde perd le même pourcentage
  overheat(dt) { if (!this.hot) { this.hot = true; this.emit('overheat'); } const f = 0.011 + (this.time - this.heatAt) * 0.0003; for (const c of this.racers) { if (c.dead || c.finished) continue; c.hp -= c.hpMax * f * dt; if (c.hp <= 0) { this.wreck(c); if (this.racers.filter((o) => !o.dead).length < 2) break; } } }

  wreck(c) {
    if (c.dead || this.rules?.sauver?.(c)) return; if (c.isPlayer && this.triche?.invincible) { c.hp = Math.max(1, c.hp); return; } if (this.derby && !c.npc && !this.racers.some((o) => o !== c && !o.dead)) { c.hp = Math.max(1, c.hp); return; } // il en reste toujours un
    c.dead = true; c.hp = 0; c.deadT = this.time;
    const by = c.lastHitBy && this.time - c.lastHitT < 6 ? c.lastHitBy : null;
    if (by && c.npc !== 'neveu' && c.npc !== 'boss') by.kills++;
    this.emit('wreck', { car: c, by, x: c.x, y: c.y });
    for (const o of this.cars) if (o !== c && !o.out) this.blast(o, c.x, c.y, 6, 14, null, c.el);
  }
  // sortie sans explosion : éliminé, arrêté, hors délai
  expel(c, why) { if (c.dead || c.finished) return; c.dead = true; c.elim = why; c.deadT = this.time; this.emit('elimine', { car: c, why, x: c.x, y: c.y }); }

  blast(o, x, y, R, pow, by, el = 0) {
    if (Math.abs((o.el || 0) - (el || 0)) > ETAGE) return;
    const dx = o.x - x, dy = o.y - y, d = Math.hypot(dx, dy);
    if (d > R || d < 0.01) return;
    const f = 1 - d / R;
    o.vx += (dx / d) * pow * f / o.st.mass; o.vy += (dy / d) * pow * f / o.st.mass;
    o.spin += (this.R() - 0.5) * 7 * f;
    if (by !== undefined && by !== null) return f;
    this.damage(o, 7 * f, null, 'souffle');
    return f;
  }

  fire(c) {
    if (this.unarmed) return;
    if (c.cd > 0 || c.ammo <= 0) { if (c.ammo <= 0 && c.cd <= 0 && c.isPlayer) { c.cd = 0.3; this.emit('empty', { car: c }); } return; }
    c.cd = 1 / c.st.gunRate; c.shots = (c.shots || 0) + 1; c.ammo = Math.max(0, c.ammo - 1);
    c.barrel ^= 1; c.muzzle = 1;
    const side = c.st.gun === 0 || c.st.gun === 3 ? 0 : (c.barrel ? 0.45 : -0.45);
    const a = c.a + (this.R() - 0.5) * 0.035, ca = Math.cos(c.a), sa = Math.sin(c.a);
    const x = c.x + ca * c.len * 0.52 - sa * side, y = c.y + sa * c.len * 0.52 + ca * side;
    this.bullets.push({ x, y, px: x, py: y, vx: Math.cos(a) * 135 + c.vx * 0.6, vy: Math.sin(a) * 135 + c.vy * 0.6, t: 0.42, by: c, d: c.st.gunDmg, z: 0.8 + c.z, i: c.i, el: c.el });
    this.emit('shot', { car: c, x, y, a });
  }

  stepBullets(dt) {
    const T = this.track;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i]; b.t -= dt; b.px = b.x; b.py = b.y;
      let gone = b.t <= 0;
      const sub = 3, h = dt / sub;
      for (let s = 0; s < sub && !gone; s++) {
        b.x += b.vx * h; b.y += b.vy * h; if (T.el) this.suivre(b);
        if (this.mur(b) > 0.4 || (this.blocs?.length && this.blocs.some((q) => q.on && dist(q, b.x, b.y) < q.r))) { this.emit('ricochet', { x: b.x, y: b.y, el: b.el }); gone = true; break; }
        for (const c of this.cars) {
          if (c === b.by || c.out || c.z > 1.6 || ailleurs(c, b) || this.friends(c, b.by)) continue;
          const ca = Math.cos(c.a), sa = Math.sin(c.a);
          for (const o of CIRC) if ((b.x - c.x - ca * c.off * o) ** 2 + (b.y - c.y - sa * c.off * o) ** 2 < (c.r + 0.15) ** 2) {
            gone = true; this.emit('bullethit', { x: b.x, y: b.y, el: b.el, car: c, by: b.by });
            this.damage(c, b.d * (0.85 + this.R() * 0.3), b.by, 'balle', b.x, b.y); break;
          }
          if (gone) break;
        }
      }
      if (gone) this.bullets.splice(i, 1);
    }
  }

  dropMine(c) { const G = this.rules?.game; if (G?.utiliser) G.utiliser(c); else if (this.special) special(this, c); }

  stepMines(dt) {
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i]; m.t += dt;
      if (m.t < 0.45) continue;
      const hit = this.cars.find((c) => !c.dead && !c.out && c.z < 0.7 && !(c !== m.by && this.friends(c, m.by)) && (c !== m.by || m.t > 2) && !ailleurs(c, m) && (c.x - m.x) ** 2 + (c.y - m.y) ** 2 < 4.4);
      if (!hit) continue;
      this.mines.splice(i, 1);
      this.emit('boom', { x: m.x, y: m.y, el: m.el, big: false });
      for (const c of this.cars) {
        if (c.out) continue; const f = this.blast(c, m.x, m.y, 6.5, 17, m.by, m.el);
        if (f) { this.damage(c, 36 * f, m.by, 'mine', m.x, m.y); }
      }
    }
  }

  stepPickups(dt) {
    for (const p of this.pickups) {
      if (!p.on) { p.t -= dt; if (p.t <= 0) p.on = true; continue; } if (this.track.el && !p.fixe) p.el = this.track.elAt((p.i ??= this.track.nearestIdx(p.x, p.y)), p.x, p.y);
      for (const c of this.cars) {
        if (c.dead || c.finished || c.out || (c.npc && !c.loot) || c.z > 1.3 || ailleurs(c, p) || (c.x - p.x) ** 2 + (c.y - p.y) ** 2 > 6) continue;
        p.on = false; p.t = p.big ? 26 : p.kind === 'cash' ? 15 : 11;
        let val = 0;
        if (p.kind === 'cash') { val = Math.round(this.cashUnit * (p.big ? 3 : 1) * (0.8 + this.R() * 0.5) / 5) * 5; c.cash += val; }
        else if (p.kind === 'fix') { this.fin?.reparer(c); val = c.hpMax * 0.22; c.hp = Math.min(c.hpMax, c.hp + val); }
        else if (p.kind === 'ammo') c.ammo = Math.min(100, c.ammo + 40);
        else if (p.kind === 'nitro') c.nitro = Math.min(100, c.nitro + 50);
        else if (p.kind === 'deton') { p.t = 24; this.vie.pieger(c); }
        else if (this.rules) val = this.rules.take(p, c) || 0;
        this.rules?.prise?.(p, c, val);
        this.emit('pickup', { x: p.x, y: p.y, el: p.el, kind: p.kind, car: c, val, big: p.big });
        break;
      }
    }
  }

  rank() {
    const fini = this.jeu && this.rules?.done; if (this.tirs) { for (const c of this.racers) c.cle = (c.dead && !c.finished ? 1e6 - c.deadT : 0) + this.tirs.prevu(c); this.order.sort((a, b) => a.cle - b.cle); } else this.order.sort((a, b) => {
      if (this.scored === 2) return (b.score || 0) - (a.score || 0) || b.prog - a.prog; // seul le total compte, pas l'ordre d'arrivée
      if (fini && this.scored) return (b.score || 0) - (a.score || 0) || b.prog - a.prog; if (a.perdu !== b.perdu) return a.perdu ? 1 : -1;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished) return b.lap - a.lap || a.finishTime - b.finishTime;
      if (a.dead !== b.dead) return a.dead ? 1 : -1;
      if (a.dead) return b.deadT - a.deadT;
      if (this.scored) return (b.score || 0) - (a.score || 0) || b.prog - a.prog;
      if (this.derby || this.jeu) return b.kills - a.kills || b.hp - a.hp;
      return b.prog - a.prog;
    });
    this.order.forEach((c, i) => { c.pos = i + 1; }); if (this.humains.length > 1) this.meneur = this.order.find((c) => c.isPlayer && !c.dead && !c.out) || null;
    const alive = this.racers.filter((c) => !c.dead && !c.finished);
    if (!this.koDone && !this.jeu && this.racers.length > 1 && alive.length === 1 && !this.finishedCount) {
      this.koDone = true; this.emit('lastman', { car: alive[0] }); this.finish(alive[0]);
    }
    this.over = !alive.length && (!this.jeu || !!this.rules?.done);
  }

  // Remet une voiture au milieu de la piste (touche « replacer » ou IA bloquée).
  reset(c) {
    if (c.dead) return;
    if (this.track.libre) { const T = this.track, i = T.nearestIdx(c.x, c.y); let a = Math.atan2(T.ty[i], T.tx[i]), o = T.hw[i] * 0.42; if (Math.abs(wrapAngle(a - c.a)) > 1.5708) { a = wrapAngle(a + Math.PI); o = -o; } Object.assign(c, { x: T.px[i] - T.ty[i] * o, y: T.py[i] + T.tx[i] * o, a, vx: 0, vy: 0, w: 0, spin: 0, z: 0, vz: 0, air: false, i, vf: 0, vl: 0, trou: 0 }); c.px = c.x; c.py = c.y; c.pa = a; c.pz = 0; c.el = T.elAt(i, c.x, c.y); this.emit('reset', { car: c, x: c.x, y: c.y }); return; }
    if (this.ligne && !c.isPlayer) this.ligne.degager(c);
    const [ri, ro] = this.vie ? this.vie.abri(c.i) : [c.i, 0], p = c.home ? { ...c.home, i: c.i } : this.track.at(ri * this.track.ds, ro); if (this.track.arena && !this.track.arena.loop && !c.home) { let g = 0; while (this.derby && g++ < 9 && this.cars.some((o) => o !== c && Math.hypot(o.x - p.x, o.y - p.y) < 5)) Object.assign(p, this.track.at(p.i * this.track.ds + 12, 0)); p.a = Math.atan2(-p.y, -p.x); }
    c.x = c.px = p.x; c.y = c.py = p.y; c.a = c.pa = p.a; c.vx = c.vy = c.w = c.spin = 0; c.z = c.vz = 0; c.air = false;
    this.emit('reset', { car: c, x: p.x, y: p.y });
  }

  // Y a-t-il une cible dans l'axe ? (tir automatique et IA)
  targetFor(c, range = 48, tol = 0.075) {
    let best = null, bd = range;
    for (const o of this.cars) {
      if (o === c || o.dead || o.out || o.npc === 'trafic' || (o.npc === 'neveu' && !c.isPlayer) || this.friends(o, c) || this.separe(o, c)) continue;
      const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy);
      if (d > bd || (this.smokes.length && this.smoked(o.x, o.y, o.el))) continue;
      const e = Math.abs(wrapAngle(Math.atan2(dy, dx) - c.a));
      if (e < tol + 1.1 / Math.max(d, 4)) { best = o; bd = d; }
    }
    return best;
  }
}
export { SURF, wantsSpecial };
