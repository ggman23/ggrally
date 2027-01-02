// La cavale : la police aux trousses dans une vraie ville. Une façade, un pont ou un porche cachent vraiment la voiture.
// Mêmes rues, même circulation que la balade en ville (voir viree.js) ; aucun rendu ici.
import { clamp, wrapAngle, rng, money } from './util.js';
import { steerTo } from './cops.js';
import { pose, range } from './balade.js';
import { Viree, cherchables } from './viree.js';
import { FORMULES, delitById, cleCavale } from './data/ville.js';

export const NB_FLICS = 9, CACHE = 4; // voitures de police en tout ; secondes sans être vu pour que la planque s'ouvre
const N = [0, 2, 3, 4, 5, 6], CHAUD = [0, 26, 32, 38, 44, 1e9], VOIT = 100, GUET = 52;

const court = (s) => (s.length < 25 ? s : s.slice(0, 23).replace(/[\s,'-]+\S*$/, '') + '…');
// suivre la route qui mène à C, à l'allure des virages ; sert à la police, et aux essais
export function filer(r, c, C, dt, { allure = 1, turbo = false } = {}) {
  const T = r.track, v = Math.abs(c.vf), L = T.itineraire(C, T.nearestIdx(c.x, c.y), 14 + v * 1.1), i = L[Math.min(L.length - 1, Math.round((7 + v * 0.36) / 4))]; let vt = c.st.vmax * 1.1; for (let q = 0; q < L.length; q++) vt = Math.min(vt, Math.sqrt(26 / Math.max(0.002, T.lk[L[q]])) + q * 1.4); steerTo(r, c, dt, T.px[i], T.py[i], vt * allure, { turbo: turbo && vt > v + 4 });
}
// rien entre deux points : ni maison, ni immeuble (une tente ou un mobil-home ne cachent pas)
export function degage(T, ax, ay, bx, by) { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 4); for (let k = 1; k < n; k++) { const f = k / n, o = T.dansBati(ax + (bx - ax) * f, ay + (by - ay) * f); if (o && o.h > 2.6) return false; } return true; }
// à l'abri du ciel : sous un porche, ou sous un pont
export function couvert(T, x, y, el) { if (T.dansBati(x, y)) return true; let r = false; if (T.relief) T.near(x, y, (i) => { if (!r && T.zs[i] - el > 3.2 && Math.hypot(T.px[i] - x, T.py[i] - y) < T.hw[i] + 1) r = true; }); return r; }

export class Cavale extends Viree {
  // o.cav : { f: 'planque' | 'casse' | 'tenir', d: le délit, seed }
  debut() {
    super.debut(); const { f, d, seed } = this.o.cav, D = delitById(d), R = rng(seed ?? 1); this.apres = 0;
    this.cav = { f, D, R, t: 0, lvl: D.lvl, chaud: 0, vu: false, vt: 0, cache: 0, calme: false, zone: { x: this.P.x, y: this.P.y, r: 70 }, next: 2.5, arret: 0, barT: 14, bar: null, herses: [], tuyau: 0, butin: 0, pris: 0, semes: 0, barrages: 0, max: D.lvl, sacs: [], but: null, ct: 0 };
    this.stars = D.lvl; if (f === 'casse') this.cav.sacs = this.adresses(3); this.viserSuite(); this.emit('cavale', { k: 'depart', nom: FORMULES.find((q) => q[0] === f)[1] });
  }
  frontiere(dt) { if (!this.cav) super.frontiere(dt); }

  // --- où aller : de vraies adresses pour les sacs, une petite rue pour la planque
  adresses(n) {
    const { T, P, cav } = this, { R } = cav, out = []; let x = P.x, y = P.y; const L = T.repere.filter((l) => T.dedans(l.x, l.y)).map((l) => ({ nom: l.nom, i: T.acces(l) })); for (const q of cherchables(T)) L.push({ nom: q.nom, i: q.i, rue: true });
    while (out.length < n) { const loin = (q, a, b) => { const d = Math.hypot(T.px[q.i] - x, T.py[q.i] - y); return d > a && d < b && !out.some((o) => o.nom === q.nom || Math.hypot(T.px[o.i] - T.px[q.i], T.py[o.i] - T.py[q.i]) < 220); }; let C = L.filter((q) => !q.rue && loin(q, 320, 1100)); if (!C.length) C = L.filter((q) => loin(q, 260, 1300)); if (!C.length) C = L.filter((q) => loin(q, 90, 1e9)); const q = R.pick(C); out.push(q); x = T.px[q.i]; y = T.py[q.i]; } return out;
  }
  cachette() {
    const { T, P, cav } = this, { R } = cav, C = T.champ(P.x, P.y), L = T.A.filter((e) => !e.prive && e.len > 45 && e.nom && e.c <= 3 && e.ty.hw < 5 && e.t !== 't').map((e) => { const i = e.o + (e.n >> 1); return { i, e, d: T.reste(C, i) }; }).filter((q) => q.d < 1e8 && T.dedans(T.px[q.i], T.py[q.i])); let S = L.filter((q) => q.d > 1300 && q.d < 2400); if (!S.length) { L.sort((a, b) => b.d - a.d); S = L.slice(0, 12); } const q = R.pick(S); return { i: q.i, nom: T.nomEn(q.i), planque: true };
  }
  // le but suivant : un sac, puis la planque
  viserSuite() {
    const { T, cav, r } = this; r.marks = r.marks.filter((m) => m.kind !== 'planque'); if (cav.f === 'tenir') { cav.but = null; this.viser(null); return; } const q = cav.sacs[cav.pris] || this.cachette(); cav.but = q; cav.marque = { kind: 'planque', on: true, x: T.px[q.i], y: T.py[q.i], i: q.i, etat: q.planque ? 1 : 2 }; r.marks.push(cav.marque); this.viser({ x: T.px[q.i], y: T.py[q.i], nom: q.nom, r: -9 });
  }
  get ouverte() { const c = this.cav; return !!c?.but?.planque && !c.vu && (c.calme || c.cache >= CACHE); }

  // --- à chaque pas -----------------------------------------------------------------------
  step(dt) { super.step(dt); if (this.apres > 0 && (this.apres -= dt) <= 0) for (const c of this.flics) range(c); if (this.cav && !(this.P.trou > 0)) this.stepCavale(dt); }
  stepCavale(dt) {
    const { r, T, P, cav: c } = this; c.t += dt; if ((c.vt -= dt) <= 0) { c.vt = 0.15; c.vu = this.vue(); } const v = Math.hypot(P.vx, P.vy), Z = c.zone;
    if (c.vu) { if (c.calme) { c.calme = false; c.next = 0.5; this.emit('cavale', { k: 'repere', nom: T.nomEn(P.i) }); } c.cache = 0; Z.x = P.x; Z.y = P.y; Z.r = 70; c.chaud += dt; if (c.chaud > CHAUD[c.lvl] * (c.f === 'casse' ? 1.6 : 1) && c.lvl < c.D.max) this.monter(); c.parti = true; }
    else if (!c.calme) { if (!c.parti && c.t < 20) Z.x = P.x, Z.y = P.y; else { Z.r = Math.min(120 + c.lvl * 22, Z.r + 9 * dt); c.cache += dt * (Math.hypot(P.x - Z.x, P.y - Z.y) > Z.r ? 1.7 : 1); if (c.cache >= c.D.seme) this.semes(); } }
    else if ((c.tuyau -= dt) <= 0) { c.calme = false; c.cache = 0; Object.assign(Z, { x: P.x, y: P.y, r: 60 }); c.next = 0.5; this.emit('cavale', { k: 'tuyau', nom: T.nomEn(P.i) }); }
    if (!c.calme && c.f === 'tenir') c.butin += dt * (6 + 5 * c.lvl) * (c.vu ? 1 : 0.5);
    // à l'arrêt avec une patrouille collée : c'est fini
    let colle = 0; for (const k of this.flics) { if (k.out) continue; const d = Math.hypot(k.x - P.x, k.y - P.y); if (k.dead ? r.time - k.deadT > 5 : d > 210 || (c.calme && d > 95)) { if (!k.barre) { range(k); continue; } } if (d < 4.4 + (k.len + P.len) * 0.4 && !k.dead && Math.abs((k.el || 0) - (P.el || 0)) < 3) colle++; }
    c.arret = clamp(c.arret + (colle && v < 4.4 ? (0.1 + 0.07 * colle) * (0.8 + 0.1 * c.D.lvl) * dt : -0.5 * dt), 0, 1); if (c.arret >= 1) { this.finir(false, 'pris'); return; }
    this.renforts(dt); this.barrages(dt); this.herser(dt); this.helico(dt); this.arriver(v);
  }
  vue() { const { r, T, P, cav: c } = this, R = c.calme ? GUET : VOIT; for (const k of this.flics) { if (k.out || k.dead) continue; const d = Math.hypot(k.x - P.x, k.y - P.y); if (d > R || (Math.abs((k.el || 0) - (P.el || 0)) > 3.5 && d < 40 && T.relief && couvert(T, P.x, P.y, P.el || 0))) continue; if (c.calme && d > 16 && Math.abs(wrapAngle(Math.atan2(P.y - k.y, P.x - k.x) - k.a)) > 1.15) continue; if (d < 9 || degage(T, k.x, k.y, P.x, P.y)) return true; } const h = r.heli; return !!h && Math.hypot(h.x - P.x, h.y - P.y) < 42 && !couvert(T, P.x, P.y, P.el || 0); }
  monter() { const c = this.cav; if (c.lvl >= 5) return; c.lvl++; c.chaud = 0; c.max = Math.max(c.max, c.lvl); this.stars = c.lvl; this.emit('niveau', { n: c.lvl }); }
  semes() { const c = this.cav; c.calme = true; c.semes++; c.tuyau = c.D.tuyau * (0.8 + 0.5 * c.R()); c.chaud = 0; c.next = 5; if (c.lvl > 1) { c.lvl--; this.stars = c.lvl; } this.m.semes++; this.sale = true; if (c.f === 'tenir') c.butin += 250 * c.D.k; this.emit('seme', { prix: 0, cav: true }); }

  // --- la police ------------------------------------------------------------------------------
  // une patrouille arrive d'une rue qu'on ne voit pas
  renforts(dt) {
    const { T, P, cav: c } = this; if ((c.next -= dt) > 0) return; const n = this.flics.reduce((s, k) => s + (!k.out && !k.barre && !k.dead), 0); if (n >= (c.calme ? 2 : N[c.lvl])) { c.next = 0.5; return; } const k = this.flics.find((q) => q.out); if (!k) { c.next = 1; return; }
    c.next = 0.4; for (let g = 0; g < 5; g++) { const i = this.coin(c.calme ? 110 : c.parti ? 78 : 42, c.calme ? 200 : c.parti ? 140 : 90, (j) => T.A[T.ed[j]].c <= 3); if (i < 0 || !this.vide(T.px[i], T.py[i]) || (c.parti && degage(T, T.px[i], T.py[i], P.x, P.y))) continue; const a = Math.atan2(T.ty[i], T.tx[i]), w = Math.atan2(P.y - T.py[i], P.x - T.px[i]); pose(k, T, T.px[i], T.py[i], Math.abs(wrapAngle(w - a)) < 1.57 ? a : wrapAngle(a + Math.PI), c.calme ? 9 : 15, i); k.barre = false; k.role = 'chasse'; k.C = null; c.next = c.calme ? 6 : 3.5 - c.lvl * 0.3; return; }
  }
  // où mène la rue devant la voiture, tout droit aux carrefours : rend le point à d mètres
  devantSoi(d0) { const { T, P } = this, v = Math.hypot(P.vx, P.vy) || 1; let i = T.nearestIdx(P.x, P.y), e = T.A[T.ed[i]], s = (P.vx * T.tx[i] + P.vy * T.ty[i]) / v < 0 ? -1 : 1, d = 0; for (let g = 0; g < 40; g++) { const fin = s > 0 ? e.o + e.n - 1 : e.o; for (; i !== fin; i += s) { d += e.ds; if (d >= d0 && T.lk[i] < 0.014 && T.hw[i] > 2.7 && Math.min(Math.abs(i - e.o), Math.abs(fin - i)) * e.ds > 9) return { i, s, e, d }; if (d > d0 + 90) return null; } const k = s > 0 ? e.b : e.a, ax = T.tx[i] * s, ay = T.ty[i] * s; let b = null, m = 0.3; for (const [f, z] of T.par[k]) { if (f === e || f.prive || f.c > 3) continue; const j = z ? f.o + f.n - 1 : f.o, q = z ? -1 : 1, u = (T.tx[j] * ax + T.ty[j] * ay) * q; if (u > m) { m = u; b = [f, q, j]; } } if (!b) return null; [e, s, i] = b; } return null; }
  // des voitures en travers et juste la place de passer ; à partir de quatre étoiles, une herse barre le passage facile
  barrages(dt) {
    const { T, P, cav: c, r } = this, b = c.bar; if (b) { b.t += dt; const d = Math.hypot(b.x - P.x, b.y - P.y); b.d = Math.min(b.d, d); if (d < 14) b.vu = true; if ((b.vu && d > 17) || d > b.d + 60 || b.t > 30) { for (const k of b.C) { k.barre = false; k.role = 'chasse'; if (!b.vu) range(k); } if (b.vu) { c.barrages++; this.emit('cavale', { k: 'passe' }); } c.bar = null; c.barT = 24 - c.lvl * 2.5; } return; }
    if (c.lvl < 3 || c.calme || !c.vu || (c.barT -= dt) > 0 || P.vf < 9) return; c.barT = 2; const F = this.flics.filter((k) => k.out), q = this.devantSoi(118 + c.R() * 40); if (!q || !F.length || Math.hypot(T.px[q.i] - P.x, T.py[q.i] - P.y) < 95) return; const { i } = q, a = Math.atan2(T.ty[i] * q.s, T.tx[i] * q.s), w = T.hw[i], g = c.R() < 0.5 ? 1 : -1, C = F.slice(0, w > 5 ? 2 : 1), X = (o, u) => [T.px[i] - Math.sin(a) * o + Math.cos(a) * u, T.py[i] + Math.cos(a) * o + Math.sin(a) * u];
    C.forEach((k, n) => { const [x, y] = X(g * (w - 1.5 - n * 4.7), n ? 2.4 : 0); pose(k, T, x, y, a + Math.PI / 2 + (n ? 0.18 : -0.14), 0, i); k.barre = true; k.role = 'barrage'; k.C = null; }); for (const k of this.trafic) if (!k.out && Math.hypot(k.x - T.px[i], k.y - T.py[i]) < 45) range(k); c.bar = { x: T.px[i], y: T.py[i], C, t: 0, d: 1e9 };
    if (c.lvl >= 4) { const [x, y] = X(-g * w * 0.5, -7), h = { kind: 'herse', x, y, a, w: Math.min(2.4, w * 0.42), t: 30, i, el: T.elAt(i, x, y) }; c.herses.push(h); r.marks.push(h); } this.emit('barrage', { x: T.px[i], y: T.py[i] });
  }
  herser(dt) { const { r, cav: c } = this; for (let n = c.herses.length - 1; n >= 0; n--) { const h = c.herses[n]; if ((h.t -= dt) <= 0) { c.herses.splice(n, 1); r.marks = r.marks.filter((m) => m !== h); continue; } for (const k of r.cars) { if (k.out || k.air || k.flat > 0 || k.barre || Math.abs((k.el || 0) - h.el) > 2.5) continue; const dx = k.x - h.x, dy = k.y - h.y, u = dx * Math.cos(h.a) + dy * Math.sin(h.a), v = dy * Math.cos(h.a) - dx * Math.sin(h.a); if (Math.abs(u) < 1.6 && Math.abs(v) < h.w) { k.flat = 7; this.emit('crevaison', { car: k, x: k.x, y: k.y }); } } } }
  // cinq étoiles : l'hélicoptère, qui part faire le plein de temps en temps ; un pont ou un porche suffisent à le perdre
  helico(dt) {
    const { r, P, cav: c } = this, H = (c.hel ||= { t: 3, on: false }); if (c.lvl < 5 || c.calme) { if (H.on) { H.on = false; H.t = 12; r.heli = null; } return; } H.t -= dt; if (H.t <= 0) { H.on = !H.on; H.t = H.on ? 32 : 20; r.heli = H.on ? { x: P.x - 150, y: P.y - 120, px: P.x - 150, py: P.y - 120, a: 0, vx: 0, vy: 0 } : null; this.emit('cavale', { k: H.on ? 'helico' : 'plein' }); } const h = r.heli; if (!h) return;
    const q = c.vu ? [P.x + P.vx * 0.55, P.y + P.vy * 0.55] : [c.zone.x + Math.cos(c.t * 0.5) * c.zone.r * 0.6, c.zone.y + Math.sin(c.t * 0.5) * c.zone.r * 0.6]; h.vx += ((q[0] - h.x) * 1.3 - h.vx * 1.9) * dt; h.vy += ((q[1] - h.y) * 1.3 - h.vy * 1.9) * dt; const v = Math.hypot(h.vx, h.vy); if (v > 34) { h.vx *= 34 / v; h.vy *= 34 / v; } h.px = h.x; h.py = h.y; h.x += h.vx * dt; h.y += h.vy * dt; if (v > 4) h.a += wrapAngle(Math.atan2(h.vy, h.vx) - h.a) * Math.min(1, 2.5 * dt);
  }
  // vue : foncer dessus ; perdue : fouiller les rues du cercle ; semée : patrouiller au hasard
  chasser(k, dt) {
    const { r, T, P, cav: c } = this; if (!c && this.police) { super.chasser(k, dt); return; } if (!c || k.barre) { k.ctl.gas = k.ctl.steer = 0; k.ctl.brake = k.vf > 0.5 || k.barre ? 1 : 0; k.ctl.turbo = false; return; }
    const d = Math.hypot(P.x - k.x, P.y - k.y); if (c.vu) { k.C = null; if ((c.ct -= dt) <= 0 || !c.C) { c.ct = 0.5 * N[c.lvl]; c.C = T.champ(P.x, P.y); } if (d > 34 && T.bord(k.x, k.y) < 8) { filer(r, k, c.C, dt, { allure: c.D.allure, turbo: c.lvl > 1 }); return; } if (d < 60) { this.coller(k, d, dt); return; } }
    if (k.C && Math.hypot(k.C.x - k.x, k.C.y - k.y) < 16) k.C = null; if (!k.C) { if (c.fouT > r.time) { k.ctl.gas = 0; return; } c.fouT = r.time + 0.06; const Z = c.zone, R = c.calme ? 190 : Z.r; let b = -1; for (let g = 0; g < 8 && b < 0; g++) { const a = c.R() * 6.28, q = Math.sqrt(c.R()) * R * (g < 1 && !c.calme && c.cache < 2 ? 0.2 : 1), i = T.nearestIdx((c.calme ? P.x : Z.x) + Math.cos(a) * q, (c.calme ? P.y : Z.y) + Math.sin(a) * q); if (T.A[T.ed[i]].c <= 3) b = i; } if (b < 0) b = T.nearestIdx(Z.x, Z.y); k.C = T.champ(T.px[b], T.py[b], b); }
    filer(r, k, k.C, dt, { allure: c.calme ? 0.45 : c.D.allure * 0.86 });
  }
  coller(k, d, dt) {
    const { r, P, cav: c } = this, pv = Math.hypot(P.vx, P.vy), l = clamp(d / (Math.abs(k.vf) + 18), 0, 0.7), sd = k.id % 2 ? 1 : -1, ux = pv > 3 ? P.vx / pv : Math.cos(P.a), uy = pv > 3 ? P.vy / pv : Math.sin(P.a), fl = k.id % 3 && d > 7 ? 3 : 0, gx = P.x + P.vx * l - uy * fl * sd, gy = P.y + P.vy * l + ux * fl * sd;
    steerTo(r, k, dt, gx, gy, Math.min(k.st.vmax * 1.05 * c.D.allure, pv < 5 ? (d < 9 ? 5 : 17) : pv + 4 + c.lvl * 0.7 + Math.max(0, d - 12) * 0.5), { turbo: d > 26 && c.lvl > 1 });
  }

  // --- les sacs, la planque, la fin ----------------------------------------------------------------
  arriver(v) {
    const { T, P, cav: c } = this, b = c.but; if (!b) return; const o = b.planque ? (this.ouverte ? 0 : 1) : 2; if (c.marque.etat !== o) c.marque.etat = o; if (Math.hypot(T.px[b.i] - P.x, T.py[b.i] - P.y) > (b.planque ? 6.5 : 8)) { c.dit = false; return; }
    if (!b.planque) { c.pris++; this.emit('cavale', { k: 'sac', nom: b.nom, n: c.pris, sur: c.sacs.length }); if (c.lvl < c.D.max) this.monter(); this.viserSuite(); return; }
    if (!this.ouverte) { if (!c.dit) { c.dit = true; this.emit('cavale', { k: 'vu' }); } } else if (v < 14) this.finir(true, 'planque');
  }
  finir(win, k) {
    const { r, P, m, cav: c } = this, { f, D } = c, cle = cleCavale(f, D.id), old = m.rec[cle], base = f === 'casse' ? 2600 : 1100, butin = f === 'tenir' ? c.butin / 2 : win ? base * D.k + 200 * c.semes : 0, prime = Math.round(butin / 50) * 50, tenir = f === 'tenir'; let record = false;
    if (win || tenir) { record = !!old && (tenir ? c.t > old.t : c.t < old.t); if (!old || record) m.rec[cle] = { t: c.t, pos: 1, car: P.car.id, n: (old?.n || 0) + 1 }; else old.n++; } if (k === 'pris') m.pris++; if (prime) this.gagner(prime); this.sale = true; this.cav = null; this.stars = 0; this.apres = 3; r.heli = null; r.marks = r.marks.filter((q) => q.kind !== 'planque' && q.kind !== 'herse'); for (const q of this.flics) { q.barre = false; q.role = 'chasse'; } this.viser(null);
    this.emit('bilan', { cav: { f, d: D.id, k, max: c.max, semes: c.semes, barrages: c.barrages, pris: c.pris, sur: c.sacs.length, perdu: !win && !tenir ? Math.round((base * D.k) / 50) * 50 : 0 }, win, t: c.t, prime, pos: 1, n: 1, record, premiere: !old && (win || tenir), old: old ? { ...old } : null });
  }
  abandonner() { if (this.cav) { this.cav = null; this.stars = 0; this.apres = 0.01; this.r.heli = null; this.r.marks = this.r.marks.filter((q) => q.kind !== 'planque' && q.kind !== 'herse'); for (const q of this.flics) q.barre = false; } super.abandonner(); }
  sauver(c) { if (!this.cav || !c.isPlayer) return super.sauver(c); c.hp = Math.max(1, c.hpMax * 0.4); this.finir(false, 'epave'); return true; }
  remorquer(k) { if (this.cav) { this.finir(false, 'eau'); this.r.reset(this.P); return; } super.remorquer(k); }
  touch(A, B) { if (!this.cav) { super.touch(A, B); return; } for (const c of [A, B]) if (c.npc === 'trafic' && Math.abs(A.vf - B.vf) > 7) c.stun = 1.6; }

  hud() {
    const c = this.cav; if (!c) return super.hud(); const L = [], { P } = this; if (c.f === 'tenir') L.push({ t: money(Math.round(c.butin / 10) * 10), sub: c.calme ? 'personne ne te cherche' : 'butin', big: true }); else if (c.but) L.push({ t: c.but.planque ? (this.ouverte ? 'Planque ouverte' : 'Planque fermée') : court(c.but.nom), sub: c.but.planque ? (this.ouverte ? 'vas-y' : 'personne ne doit te voir') : `sac ${c.pris + 1} sur ${c.sacs.length}`, big: true }, { t: this.distance(), sub: 'par la route' });
    if (c.arret > 0.05) L.push({ t: 'Ils te bloquent', sub: 'accélère !', p: c.arret, warn: true }); else if (c.calme) L.push({ t: 'Semés', sub: 'pour l\'instant' }); else if (!c.vu && c.cache > 0.4) L.push({ t: Math.hypot(P.x - c.zone.x, P.y - c.zone.y) > c.zone.r ? 'Hors du cercle' : 'Ils te cherchent', p: c.cache / c.D.seme }); return L;
  }
  distance() { const d = this.reste ?? 0; return d >= 995 ? `${(d / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(d / 10) * 10} m`; }
}
