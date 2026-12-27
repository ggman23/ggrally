// En route : une étape du grand voyage. C'est la balade, avec un départ, une arrivée, des carrefours
// à ne pas manquer, un chrono qui compte et quatre rivaux qui roulent vraiment, chacun sur sa route.
import { Balade, pose, range, distTxt } from './balade.js';
import { rng, clamp } from './util.js';
import { PEINES } from './etapes.js';

export class Etape extends Balade {
  // o.etape : { nom, lvl, moi: { c: chemin, t: temps prévu }, X: [{ i, c, t, off, soin }], off, police, seed, suivi }
  constructor(r, o) {
    super(r, o); const e = (this.etape = o.etape), { T, P } = this, c = e.moi.c; P.aff = e.off; this.sous = 0; this.touches = this.caisses = this.flash = 0; this.peine = 0; this.pris = false; this.hp0 = P.hp;
    const X = e.X.map((x, k) => { const q = this.rivaux[k]; q.itin = x.c; q.va = x.c.len / x.t; q.vr = x.c.len / x.ref; q.rang = x.i; q.aff = x.off; q.soin = x.soin; return q; });
    this.course = { f: { id: null, nom: e.nom, lvl: e.lvl }, itin: c, ...c, va: c.len / e.moi.t, vr: c.len / e.moi.ref, vk: 0, t: 0, X, fini: 0, pos: X.length + 1, reste: c.len };
    [...X, P].forEach((q, k) => this.placer(q, 1 + (X.length - k) * 2, k % 2 ? 1 : -1)); for (const q of this.trafic) if (Math.hypot(q.x - P.x, q.y - P.y) < 110) range(q);
    r.pickups = this.semis(c, rng(e.seed * 3 + 11)); this.gps = { ...c.B, nom: e.nom, r: 14, C: c.C }; this.tr = 0; this.guider(1);
  }
  // pose une voiture sur son chemin, sans la réparer
  placer(q, k, cote = 0, v = 0) { const T = this.T, L = (q.itin || this.course).L, hp = q.hp, ni = q.nitro, n = clamp(k, 0, L.length - 2), i = L[n], a = Math.atan2(T.py[L[n + 1]] - T.py[L[Math.max(0, n - 1)]], T.px[L[n + 1]] - T.px[L[Math.max(0, n - 1)]]), o = cote * Math.min(2.2, T.hw[i] * 0.45); pose(q, T, T.px[i] - Math.sin(a) * o, T.py[i] + Math.cos(a) * o, a, v, i); q.hp = hp; q.nitro = ni; q.q = q.qm = n; q.qt = this.course.t; }
  // de quoi remplir la bourse et la bouteille, le long de sa route
  semis(c, R) { const T = this.T, out = [], K = ['cash', 'nitro', 'cash', 'fix', 'cash', 'gros']; let k = R.int(0, 5); for (let s = 130 + R() * 60; s < c.len - 90; s += 110 + R() * 70) { const q = c.cum.findIndex((v) => v >= s), i = c.L[q], m = T.hw[i] - 1.7, o = R.range(-m, m), g = K[k++ % 6]; out.push({ kind: g === 'gros' ? 'cash' : g, big: g === 'gros', x: T.px[i] - T.ty[i] * o, y: T.py[i] + T.tx[i] * o, i, on: true, t: 0 }); } return out; }
  prise(p, c, val) { if (c !== this.P) return; this.caisses++; if (p.kind === 'cash') this.sous += val; p.t = 1e6; }
  touch(A, B) { const { P } = this, o = A === P ? B : B === P ? A : null; for (const c of [A, B]) if (c.npc === 'trafic' && Math.abs(A.vf - B.vf) > 7) c.stun = 1.6; if (o?.npc === 'trafic' && !(this.t - this.touchT < 1.2)) { this.touchT = this.t; this.touches++; this.emit('touche', { n: this.touches }); } }
  emit(t, o) { if (t === 'flash') this.flash = Math.max(this.flash, o.k); else if (t === 'amende') this.pris = true; super.emit(t, o); }
  guider(dt) { if ((this.tr -= dt) > 0) return; this.tr = 0.35; const { T, P } = this, c = this.course, v = c.V[c.vk], sur = !c.hors && (P.q || 0) <= v.q + 3; this.route = sur ? c.L.slice(P.q || 0) : [...T.itineraire(v.C, T.nearestIdx(P.x, P.y)), ...c.L.slice(v.q)]; this.reste = c.reste; }
  stepCourse(dt) {
    const { T, P } = this, c = this.course; if (c.clos) return; c.t += dt; if (this.etape.police && c.t > 1.5 && !this.lance) { this.lance = true; if (!this.police) this.alerter(1); }
    for (const x of c.X) { if (x.arrive || x.out || x.dead) continue; const q = this.resteDe(x); x.reste = q.d; if (Math.hypot(x.x - c.B.x, x.y - c.B.y) < 12 && q.d < 40 || q.d < 6) { x.arrive = ++c.fini; x.tf = c.t; continue; } if (x.q > x.qm) { x.qm = x.q; x.qt = c.t; } else if (c.t - x.qt > 6 || q.loin > 32) this.placer(x, x.q + 1, 0, 7); }
    const v = c.V[c.vk], q = this.resteDe(P); if (Math.hypot(P.x - v.x, P.y - v.y) < 22 && c.vk < c.V.length - 1) { c.vk++; this.tr = 0; this.emit('passage', { v, n: c.vk }); } const w = c.V[c.vk];
    // hors du chemin prévu, on compte la distance par la route jusqu'au prochain carrefour imposé
    c.hors = q.loin > 16 || P.q > w.q + 3; if (c.hors) { const i = T.nearestIdx(P.x, P.y), k = c.L.indexOf(i); if (k >= 0) P.q = k; c.reste = T.reste(w.C, i) + Math.max(0, T.bord(P.x, P.y)) + c.len - c.cum[w.q]; c.rate = P.q > w.q + 3 && k >= 0; } else { c.reste = q.d; c.rate = false; }
    // d'une route à l'autre, on compare le temps qu'il reste, pas la distance
    const est = c.reste / c.vr; c.pos = 1 + c.X.filter((x) => x.arrive || (!x.out && !x.dead && (x.reste ?? x.itin.len) / x.vr < est)).length; if (c.vk === c.V.length - 1 && Math.hypot(P.x - c.B.x, P.y - c.B.y) < 14) this.finir();
  }
  // ceux qui roulent encore reçoivent le temps qu'ils auraient fait à cette allure
  finir() { const { P } = this, c = this.course; c.clos = true; this.fini = { t: 5 }; const X = c.X.map((x) => ({ i: x.rang, t: x.arrive ? x.tf : c.t + Math.max(0.4, x.reste / Math.max(x.va * 0.6, (x.itin.len - x.reste) / Math.max(8, c.t))), mort: !x.arrive && !!(x.dead || x.out), dm: 1 - x.hp / x.hpMax })); this.emit('etape', { run: { ...this.bilan(), X } }); }
  bilan() { const { P } = this; return { t: this.course.t + this.peine, vie: P.hp / P.hpMax, nitro: P.nitro / 100, perdu: Math.max(0, (this.hp0 - P.hp) / P.hpMax), touches: this.touches, caisses: this.caisses, flash: this.flash, pris: this.pris, sous: this.sous, panne: this.pannes || 0 }; }
  // pépins : le temps passe, l'argent reste
  punir(s) { this.peine += s; this.emit('peine', { s }); }
  sortir(c, dt) { if (c.isPlayer || c.npc !== 'rival') { super.sortir(c, dt); return; } c.trou -= dt; c.vx = c.vy = c.vf = 0; c.z = Math.max(-1.6, c.z - dt * 1.1); if (c.trou <= 0) { c.trou = 0; this.placer(c, c.q || 0); } }
  remorquer(k) { const { P, r } = this, hp = P.hp; r.reset(P); P.hp = k === 'plouf' ? Math.max(hp, P.hpMax * 0.12) : P.hpMax * 0.35; this.hp0 = Math.max(this.hp0, P.hp); if (k === 'panne') this.pannes = (this.pannes || 0) + 1; this.fuir(); this.punir(PEINES[k]); }
  hud() {
    const L = [], c = this.course, p = this.police; L.push({ t: `${c.pos}${c.pos > 1 ? 'e' : 'er'} sur ${c.X.length + 1}`, sub: c.f.nom, big: true, p: clamp(1 - c.reste / c.len, 0, 1) }); L.push(c.rate ? { t: 'Demi-tour', sub: 'carrefour manqué', warn: true } : { t: distTxt(c.reste), sub: 'arrivée' });
    if (p && !p.fin) { if (p.arret > 0.05) L.push({ t: 'Contrôle', sub: 'accélère !', p: p.arret, warn: true }); else if (p.perdu > 0.8) L.push({ t: 'Semés ?', p: p.perdu / 7 }); } const s = this.etape.suivi?.(this.bilan()); if (s) L.push(s); return L;
  }
}
