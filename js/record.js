// Record de vitesse : un lac salé, une ligne noire, deux passages en sens inverse. Ici, les vraies unités : newtons, watts, mètres par seconde.
import { clamp, clamp01, lerp, rng, smooth } from './util.js';
import { MOTEURS } from './data/pieces.js';
import { raceStats, kmhDe } from './data/race.js';
import { HEURES_SEL, PONTS, AEROS, PNEUS, JUS, RADIAS, UNITE, KM, MES, LIGNE, MOU, VRAIS_RECORDS, PREPA_SEL, cleanPrepa } from './data/sel.js';

const G = 9.81, RHO = 1.1, PILOTE = 80, BOUTEILLE = 6, VERTIGE = 0.5, PORTE = 9.5; // demi-largeur du portique, en mètres
export const CASSE = 1.14, ECLAT = 1.12, ROUGE_T = 1;
// ce que la voiture a dans le ventre : puissance, poids, et la traînée que sa vitesse de pointe trahit
export function fiche(car) {
  const v = (raceStats(car, {}, true).vmax * kmhDe(car, true)) / 3.6, ch0 = car.ch || MOTEURS[car.id]?.[0] || MOTEURS[car.base?.id || car.base || car.plain?.id]?.[0], kg = Math.round(car.kg || (car.mass || 1) * 1200), ch = Math.round(ch0 || (0.42 * v ** 3) / 632 + kg * G * 0.013 * v / 632), P = ch * 735.5 * 0.86;
  return { v, ch, kg, P, cda: car.cda || clamp((P / v - 0.013 * kg * G) / (0.6 * v * v), 0.09, 4), df: car.df || 0, len: car.len, elec: !!car.elec || /lectrique|atterie/.test(MOTEURS[car.id]?.[3] || ''), seul: car.seul === 'record', deux: car.len < 2.6 || /moto|sidecar/.test(car.body) };
}
// les choix permis : un engin de record a déjà sa carrosserie et son carburant, une électrique n'a que sa batterie
export function choixSel(car, k) { const f = fiche(car), L = PREPA_SEL[k][1]; return k === 'aero' && f.seul ? L.slice(0, 1) : k === 'jus' && (f.seul || f.elec) ? L.slice(0, 1) : L; }
export const prepaDe = (car, p) => { const o = cleanPrepa(p); for (const k of ['aero', 'jus']) if (!choixSel(car, k).some((q) => q[0] === o[k])) o[k] = choixSel(car, k)[0][0]; return o; };
// courbe du moteur : en dessous de 72 % du régime, on est encore sur un rapport plus court
const couple = (x) => (x >= 1 ? 0 : x < 0.72 ? 0.9 : 0.9 + 0.1 * Math.sin(Math.min(1, (x - 0.72) / 0.19) * Math.PI * 0.5) - (x > 0.95 ? (x - 0.95) * 1.4 : 0));
export class Lanceur { // une voiture préparée, de l'arrêt au bout du sel
  constructor(car, prepa) {
    const p = (this.p = prepaDe(car, prepa)), f = (this.f = fiche(car)), a = AEROS[p.aero], n = PNEUS[p.pneus], r = RADIAS[p.radia], h = (this.h = HEURES_SEL[p.heure]); this.m = f.kg + PILOTE + p.lest; this.P = f.P * JUS[p.jus][0]; this.cda = f.cda * a[0] * n[0] * r[0]; this.app = f.df * 1.6 * f.kg * G * a[1]; this.mu = h.mu * n[1]; this.prise = a[2]; this.stab = a[3]; this.vg = f.v * PONTS[p.pont]; this.fievre = JUS[p.jus][1]; this.frais = r[1]; this.gom = n[2] * h.gomme; this.raz();
  }
  raz() { Object.assign(this, { v: 0, s: 0, y: 0, psi: 0, b: 0, db: 0, pied: 0, slip: 0, T: this.h.amb + 0.1, Tp: 0.3, nitro: BOUTEILLE, boost: false, mort: false, tourne: 0, vmaxi: 0, lim: 1, x: 0, butee: 0, sortie: 0, acc: 0, q: 0 }); }
  charge(v = this.v) { return this.m * G + this.app * (v / 80) ** 2; }
  // ce que le moteur demande au sel, pied au plancher, et ce que le sel accepte
  pousse(v = this.v) { const x = v / this.vg; return (this.P * couple(x) * this.chaud * (this.boost ? 1.3 : 1)) / Math.max(v, this.vg * 0.13); }
  get chaud() { return this.mort ? 0 : this.T > ROUGE_T ? Math.max(0.4, 1 - (this.T - ROUGE_T) * 3) : 1; }
  limite(v = this.v) { return this.mu * 0.8 * this.charge(v) * (Math.abs(this.y) > MOU ? 0.6 : 1); }
  // cmd : { gaz, frein, volant, turbo } ; vent : [travers, de face] en m/s
  avance(dt, cmd, vent = [0, 0], R = null) {
    if (this.tourne) { this.tourne += dt; this.v = Math.max(0, this.v - this.mu * G * 0.8 * dt); this.b += this.db * dt; this.db *= 1 - 0.5 * dt; this.s += this.v * Math.cos(this.psi) * dt; this.y += this.v * Math.sin(this.psi) * dt; this.slip = this.v > 8 ? 1 : 0; this.pied = 0; this.boost = false; return; }
    const v = this.v, off = Math.abs(this.y) > MOU ? 2 : Math.abs(this.y) > LIGNE ? 1 : 0; this.sortie = off; this.pied = cmd.pied !== undefined ? cmd.pied : clamp01(this.pied + (cmd.gaz && !cmd.frein ? 0.5 * cmd.gaz : cmd.frein ? -5 : -1.5) * dt); this.boost = !!cmd.turbo && this.nitro > 0 && !this.mort && this.pied > 0.1; if (this.boost) this.nitro = Math.max(0, this.nitro - dt);
    const plein = this.pousse(), lim = this.limite(), F = plein * this.pied; this.lim = plein > 0 ? lim / plein : 9; const q = F / lim; if (q > 1) this.slip += Math.min(2.2, q - 1) * 1.5 * dt; else this.slip -= (1.25 - 0.8 * q) * dt; this.slip = clamp(this.slip, 0, 1.2); this.q = q;
    const tire = this.slip > 0.02 ? Math.min(F, lim * (1.03 - 0.42 * Math.min(1, this.slip))) : F, N = this.charge(), va = Math.max(0, v + vent[1]), roule = N * this.h.roule * (off === 2 ? 5.5 : off ? 2.2 : 1), air = 0.5 * RHO * this.cda * va * va, frein = cmd.frein ? this.mu * 0.72 * N + (v > 70 ? 0.5 * RHO * 2.4 * v * v : 0) : 0, x = v / this.vg, retenue = x > 1 ? (x - 1) * 40 * this.m : 0;
    let a = (tire - roule - air - frein - retenue - Math.abs(this.b) * this.mu * N * 0.7) / this.m; this.v = Math.max(0, v + a * dt); this.butee = x > 0.985 ? this.butee + dt : Math.max(0, this.butee - dt); this.x = x; this.acc = a;
    // la caisse : elle revient d'elle-même, sauf quand les roues patinent ; braquer dans le bon sens la rattrape
    const k = 9 * this.stab * (1 - 1.55 * this.slip), br = R ? R.bruit : 0; this.db += (-k * this.b - 3.1 * (1 - 0.6 * Math.min(1, this.slip)) * this.db + br * (0.35 + 4.2 * this.slip + off * 1.6) * smooth(8, 45, v) + (cmd.volant || 0) * (0.5 + 2.6 * this.slip)) * dt; this.b += this.db * dt;
    const large = 3.9 * Math.min(1, v / 14), vent1 = (0.5 * RHO * Math.max(v, 1) * vent[0] * this.f.len * 0.78 * this.prise) / this.m; this.psi += (((cmd.volant || 0) * large + vent1) / Math.max(7, v) - (cmd.aide || 0) * this.psi * (1 - Math.abs(cmd.volant || 0))) * dt + this.b * 0.3 * dt; this.psi = clamp(this.psi, -0.7, 0.7);
    this.s += this.v * Math.cos(this.psi) * dt; this.y += this.v * Math.sin(this.psi) * dt; this.vmaxi = Math.max(this.vmaxi, this.v);
    const u = (v / (this.f.v * 1.1)) * Math.min(1.1, v / 62) ** 0.34, C = (0.4 + 0.6 * Math.min(1.2, u)) / 30; this.T += (this.pied * couple(Math.min(x, 0.94)) * this.fievre * (this.boost ? 1.9 : 1) * 0.0222 * (this.mort ? 0 : 1) - (this.T - this.h.amb) * C * this.frais) * dt; this.Tp += ((0.0135 * u ** 3 + 0.05 * this.slip) * this.gom - (this.Tp - 0.2) * 0.0058) * dt;
    if (this.T > CASSE && !this.mort) this.mort = true; if (Math.abs(this.b) > VERTIGE || this.Tp > ECLAT) { this.pourquoi = this.Tp > ECLAT ? 'pneu' : 'tete'; this.tourne = 0.01; this.db = (Math.sign(this.b) || 1) * 3.6; }
  }
}
// un pilote parfait, sans vent : ce que vaut une préparation. Rend des km/h sur le kilomètre lancé.
export function ideal(car, prepa, pas = 1 / 20) {
  const L = new Lanceur(car, prepa), D = L.p.elan * 1000; let t0 = null, t = 0; for (let i = 0; i < 9000 && L.s < D + 1000; i++) { const turbo = L.s > D - L.v * 2 && L.T < 0.98; L.boost = turbo && L.nitro > 0; const lim = L.limite() / Math.max(1, L.pousse()), ch = L.T > 0.985 ? 0.6 : 1; const s = L.s; L.avance(pas, { pied: Math.min(1, lim * 0.985, ch), turbo }); t += pas; if (t0 === null && L.s >= D) t0 = t - (L.s - D) / Math.max(1, L.v); if (L.v < 1 && i > 200) return 0; if (L.s >= D + 1000) t -= (L.s - D - 1000) / Math.max(1, L.v); }
  return t0 === null || L.s < D + 1000 ? 0 : 3600 / (t - t0);
}
// la meilleure préparation, cherchée réglage par réglage ; l'élan reste celui du joueur
const vus = new Map();
export function meilleure(car, elan = 4.5) {
  const k = `${car.id}/${elan}`; if (vus.has(k)) return vus.get(k); let p = prepaDe(car, { elan, aero: 'carene', jus: 'methanol', pneus: 'larges', pont: 'long' }), v = ideal(car, p, 1 / 10); for (let n = 0; n < 2; n++) for (const q of ['pont', 'jus', 'radia', 'lest', 'heure', 'aero', 'pneus']) for (const [o] of choixSel(car, q)) { if (o === p[q]) continue; const e = { ...p, [q]: o }, w = ideal(car, e, 1 / 10); if (w > v + 0.05) { v = w; p = e; } }
  const base = ideal(car, { ...cleanPrepa({}), elan, pont: 'serie' }, 1 / 10), r = { v: ideal(car, p), p, base }; r.M = [lerp(base, r.v, 0.8), lerp(base, r.v, 0.5), lerp(base, r.v, 0.18)].map((z, i) => Math.round(z * (1 - 0.004 * (i + 1)))); vus.set(k, r); return r;
}
export const medailleSel = (car, elan, kmh) => { const i = meilleure(car, elan).M.findIndex((m) => kmh >= m); return i; };
export const rangVrai = (kmh) => { const b = VRAIS_RECORDS.filter((r) => r[0] <= kmh).at(-1) || null, h = VRAIS_RECORDS.find((r) => r[0] > kmh) || null; return { battu: b, suivant: h }; };
export const nbK = (v) => v.toFixed(1).replace('.', ',');

export class Record {
  // o : { prepa }
  constructor(R, o) {
    this.R = R; const r = (this.r = R.r); this.P = r.player; r.soft = true; r.sel = true; this.rng = rng(r.seed0 || 11); this.L = new Lanceur(this.P.car, o.prepa); this.D = this.L.p.elan * 1000; this.passes = []; this.cote = 1; this.lat = (this.rng() < 0.5 ? -1 : 1) * this.rng.range(0.8, 1.15); this.ph = [this.rng() * 9, this.rng() * 9, this.rng() * 9]; this.bruit = 0; this.P.guide = (q, c, dt) => this.mener(dt); this.P.sel = this.L; this.placer(1);
  }
  get prepa() { return this.L.p; }
  placer(k) { const L = this.L; L.raz(); this.sens = k; this.st = 'place'; this.t = 0; this.t0 = null; this.borne = 0; this.bornes = []; this.poser(true); const c = this.P; c.ctl.steer = 0; this.r.emit('sel', { k: 'place', n: this.passes.length + 1 }); }
  // du repère de la voiture à celui du lac : au retour, tout est à l'envers
  poser(net) { const c = this.P, L = this.L, a0 = this.sens > 0 ? 0 : Math.PI, d = (-this.D - 500) * UNITE + L.s * UNITE, x = this.sens * d, y = this.sens * L.y * UNITE, a = a0 + L.psi + L.b, V = L.v * UNITE, p = a0 + L.psi; if (net) Object.assign(c, { px: x, py: y, pa: a, z: 0, air: false, spin: 0 }); c.x = x; c.y = y; c.a = Math.atan2(Math.sin(a), Math.cos(a)); c.vx = V * Math.cos(p); c.vy = V * Math.sin(p); c.vf = V * Math.cos(L.b); c.vl = -V * Math.sin(L.b); c.w = L.db; c.slip = L.tourne ? 1 : clamp01(L.slip * 1.2); c.boosting = L.boost; c.nitro = (L.nitro / BOUTEILLE) * 100; c.topSpeed = Math.max(c.topSpeed || 0, V); c.i = net ? this.r.track.nearestIdx(x, y) : this.r.track.track(c.i, x, y); }
  souffle(t) { const [b, g] = this.L.h.vent, [p, q, r] = this.ph, raf = Math.max(0, Math.sin(t * 0.37 + p) * Math.sin(t * 0.91 + q)) ** 1.4; return this.lat * this.sens * (b + g * raf * 1.6) + Math.sin(t * 2.3 + r) * b * 0.25; }
  commande() {
    const c = this.P, k = c.ctl, L = this.L; if (!c.auto) return { gaz: k.gas, frein: k.brake, volant: k.steer, turbo: k.turbo, aide: 0.55 * (this.r.assist ?? 0.5) };
    const lim = L.lim, fait = L.s > this.D + 1000, v = clamp(-(L.y * 0.11 + L.psi * 9 + (this.ventV || 0) * 0.11 * RHO * L.v * L.f.len * L.prise / L.m) - L.b * 5 * (L.slip > 0.1 ? 1 : 0), -1, 1); return { gaz: !fait && L.pied < lim * 0.95 && L.T < 0.99 ? 1 : 0, frein: fait ? 1 : 0, volant: v, turbo: L.s > this.D - L.v * 2 && L.T < 0.98 && !fait, aide: 0.3 }; // le robot des essais
  }
  mener(dt) {
    const L = this.L, r = this.r; if (this.R.done) { L.avance(dt, { gaz: 0, frein: 1, volant: 0, aide: 1 }, [0, 0]); this.poser(); return; } this.t += dt; if (this.st === 'place') { this.ventV = this.souffle(r.time); if (this.t > 2.2) { this.st = 'elan'; this.t = 0; r.emit('go', {}); } this.poser(); return; } if (this.st === 'demi') { if (this.t > 2.6 || (this.t > 0.9 && this.P.ctl.gas > 0.5 && !this.P.auto)) this.placer(-this.sens); return; }
    this.bruit += (-this.bruit * 2.2 + (this.rng() - 0.5) * 16 * Math.sqrt(1 / 120 / dt)) * dt; const s0 = L.s, mort = L.mort; this.ventV = this.souffle(r.time); L.avance(dt, this.commande(), [this.ventV, this.L.h.vent[0] * 0.5 * this.sens * Math.sign(this.lat)], this); this.poser(); if (L.mort && !mort) r.emit('sel', { k: 'casse' });
    const D = this.D, franchi = (d) => s0 < d && L.s >= d, a = (d) => this.t - (L.s - d) / Math.max(1, L.v); if ((franchi(D) || (franchi(D + 1000) && this.t0 !== null)) && Math.abs(L.y) > PORTE) return this.rater('cote'); if (franchi(D)) { this.t0 = a(D); this.ve = L.v; r.emit('sel', { k: 'entree', v: L.v * 3.6 }); this.st = 'mesure'; } if (franchi(D + 1000) && this.t0 !== null) this.sortir(a(D + 1000) - this.t0);
    const b = Math.floor((L.s - (D % 1000)) / 1000); if (L.s < D && b > this.borne) { this.borne = b; this.bornes.push(L.v * 3.6); const q = this.passes[0]?.bornes[this.bornes.length - 1]; r.emit('sel', { k: 'borne', v: L.v * 3.6, d: q ? L.v * 3.6 - q : null, reste: Math.round((D - L.s) / 1000) }); }
    if (L.tourne && this.st !== 'fin' && !this.dit) { this.dit = true; r.emit('sel', { k: L.pourquoi }); } if (L.tourne && L.v < 1 && this.st !== 'fin') return this.rater(L.pourquoi); if (this.st !== 'fin' && this.t > 12 && L.v < 2.5) return this.rater(L.mort ? 'casse' : 'arret'); if (this.t > 420) return this.rater('arret'); if (Math.abs(L.y) > 48 && this.st !== 'fin') return this.rater('hors');
    if (this.st === 'fin' && this.t - this.tf > 4.2) { if (this.passes.length > 1) this.finir(); else { this.st = 'demi'; this.t = 0; this.r.emit('sel', { k: 'demi' }); } }
  }
  sortir(t) { const v = 3600 / t, L = this.L; this.passes.push({ t, v, maxi: L.vmaxi * 3.6, bornes: this.bornes, T: L.T, Tp: L.Tp, butee: L.butee > 1.2, x: L.x, lim: L.lim, mort: L.mort }); this.st = 'fin'; this.tf = this.t; this.r.emit('sel', { k: 'passe', v, n: this.passes.length, moy: this.moyenne }); }
  // le règlement prend la moyenne des temps, pas celle des vitesses
  get moyenne() { const L = this.passes; return L.length > 1 ? 7200 / (L[0].t + L[1].t) : null; }
  finir() { const v = this.moyenne; this.R.end(true, `${nbK(v)} km/h`, 'moyenne des deux sens'); }
  rater(k) { this.echec = k; this.R.end(false, { tete: 'Tête-à-queue', pneu: 'Pneu éclaté', casse: 'Moteur cassé', arret: 'Arrêté sur le sel', hors: 'Hors de la piste', cote: 'Passé à côté du portique' }[k], this.passes.length ? `un seul passage, à ${nbK(this.passes[0].v)} km/h : pas homologué` : 'aucun passage mesuré'); }
  step() {}
  conseil() {
    const q = this.passes.at(-1), L = this.L; if (this.echec === 'tete') return 'Quand l\'arrière part, lâche les gaz d\'abord, contre-braque ensuite. Garde la pédale juste sous le trait : au-delà, les roues patinent et la caisse ne se tient plus.'; if (this.echec === 'casse') return 'Le moteur a cuit : ouvre l\'entrée d\'air, passe au méthanol, ou lève le pied avant la mesure pour le laisser souffler.'; if (this.echec === 'pneu') return 'La gomme a lâché : des pneus larges, un élan plus court ou un départ à l\'aube la ménagent.'; if (this.echec === 'hors' || this.echec === 'cote') return 'Le vent pousse sans prévenir : corrige par petites touches, avant que la ligne noire ne s\'éloigne. La dérive aide à tenir le cap.'; if (!q) return '';
    if (q.butee) return 'Tu as fini moteur en butée : avec un pont plus long, elle irait encore plus vite.'; if (q.x < 0.8) return 'Le moteur n\'est jamais monté dans ses tours : ce pont est trop long pour lui.'; if (q.T > ROUGE_T) return 'Le moteur a perdu de la puissance à cause de la chaleur : ouvre un peu plus l\'entrée d\'air, ou garde la bouteille pour la mesure.'; if (q.lim < 1.02) return 'À l\'entrée du kilomètre, les roues patinaient encore : du lest ou des appuis t\'aideraient plus que des chevaux.'; if (L.nitro > 2) return 'Il te restait de la bouteille : ouvre-la deux secondes avant le kilomètre mesuré.'; return '';
  }
  hud() {
    const L = this.L, d = this.D - L.s, n = `Passage ${Math.min(2, this.passes.length + (this.st === 'fin' || this.st === 'demi' ? 0 : 1))} sur 2`; if (this.st === 'place') return [{ t: this.passes.length ? 'Retour' : 'Aller', sub: n, big: true }]; if (this.st === 'demi') return [{ t: 'Demi-tour', sub: 'on refroidit, et on repart dans l\'autre sens', big: true }]; if (this.st === 'fin') return [{ t: `${nbK(this.passes.at(-1).v)} km/h`, sub: this.passes.length > 1 ? `moyenne ${nbK(this.moyenne)}` : n, big: true, or: true }]; if (this.st === 'mesure') return [{ t: 'Kilomètre lancé', sub: n, big: true, or: true, p: clamp01(-d / 1000) }];
    return [{ t: d > 1000 ? `${(d / 1000).toFixed(1).replace('.', ',')} km` : `${Math.max(0, Math.round(d / 10) * 10)} m`, sub: `avant la mesure, ${n.toLowerCase()}`, big: true }];
  }
  jauges() { const L = this.L; return { pied: L.pied, lim: clamp(L.lim, 0, 1.3), slip: L.slip, v: L.v * 3.6, x: L.x, T: L.T, Tp: L.Tp, vent: this.ventV || 0, prise: L.prise, y: L.y, nitro: L.nitro / BOUTEILLE, b: L.b, mort: L.mort, st: this.st }; }
}
export const HORS = { LIGNE, MOU, MES, KM };
