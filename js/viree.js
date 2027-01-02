// Rouler dans la vraie ville : rues découvertes, « Trouve la rue », courses et tournées d'une adresse à l'autre.
// Reprend la balade du pays (circulation, guidage, gendarmes, dépanneuse) ; aucun rendu ici.
import { clamp, rng } from './util.js';
import { Balade, pose, distTxt } from './balade.js';
import { nomsLocaux, chezVoisin, passer } from './ville.js';
import { VILLES, villeById, epreuveById, NIVEAUX, NOMBRES, PEINE_AIDE, PRIME_RUE, FORMULES, DELITS, cleCavale } from './data/ville.js';

// --- ce qu'on garde d'une visite à l'autre ------------------------------------------
const memo = (fn) => { const M = {}; return (id) => (M[id] ||= fn(id)); }, n0 = (v, d = 0) => (Number.isFinite(v) ? v : d), ob = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
// une fiche par ville visitée : où est la voiture, les rues parcourues, les records
export const newFiche = () => ({ x: null, y: null, a: 0, h: 10, km: 0, rues: [], rec: {}, semes: 0, pris: 0 });
export const newVille = () => ({ car: 'mistral', ici: 'vaires', v: {} });
export const ficheDe = (o, id = o.ici) => (o.v[id] ||= newFiche());
export const cleRue = (niv, n) => `rue/${niv}/${n}`;
const CLES = memo((id) => new Set([...villeById(id).epreuves.flatMap((e) => (e.n ? [e.id, e.id + '/3'] : [e.id])), ...NIVEAUX.flatMap(([k]) => NOMBRES.map((n) => cleRue(k, n))), ...FORMULES.flatMap(([f]) => DELITS.map((d) => cleCavale(f, d.id)))]));
export function cleanFiche(id, m) {
  const n = newFiche(), o = ob(m), C = CLES(id); if (Number.isFinite(o.x) && Number.isFinite(o.y)) { n.x = o.x; n.y = o.y; n.a = n0(o.a); } n.h = ((n0(o.h, 10) % 24) + 24) % 24; n.km = Math.max(0, n0(o.km)); n.semes = Math.max(0, n0(o.semes) | 0); n.pris = Math.max(0, n0(o.pris) | 0);
  const L = Array.isArray(o.rues) ? o.rues.filter((v) => typeof v === 'string') : []; if (L.length) { const Z = nomsLocaux(id), S = Z && new Set(Z); n.rues = [...new Set(L)].filter((v) => (S ? S.has(v) : v.length < 90)).slice(0, 3000); } // un nom qui n'existe plus dans le relevé s'oublie
  for (const [k, v] of Object.entries(ob(o.rec))) if (C.has(k) && n0(v?.t) > 0) n.rec[k] = { t: v.t, car: typeof v.car === 'string' ? v.car : 'mistral', n: Math.max(1, n0(v.n) | 0), pos: clamp(n0(v.pos, 1) | 0, 1, 9) }; return n;
}
export function cleanVille(m, auto) {
  const n = newVille(), o = ob(m), avant = !o.v && (o.rues || o.rec || o.km); if (typeof o.car === 'string' && (!auto || auto(o.car))) n.car = o.car; if (villeById(o.ici)) n.ici = o.ici;
  const v = avant ? { vaires: o } : ob(o.v); for (const d of VILLES) if (v[d.id]) n.v[d.id] = cleanFiche(d.id, v[d.id]); return n; // avant la 7.1, il n'y avait que Vaires
}
// deux appareils : les rues s'additionnent, le meilleur de chaque épreuve reste, la position vient du plus récent
const joindreFiche = (a, b) => { if (!a || !b) return a || b; const rec = { ...a.rec }; for (const [k, v] of Object.entries(b.rec)) { const q = rec[k]; rec[k] = q ? { ...(v.pos < q.pos || (v.pos === q.pos && (k.startsWith('cav/tenir') ? v.t > q.t : v.t < q.t)) ? v : q), n: Math.max(q.n, v.n) } : v; } return { ...a, km: Math.max(a.km, b.km), rues: [...new Set([...a.rues, ...b.rues])], rec, semes: Math.max(a.semes, b.semes), pris: Math.max(a.pris, b.pris) }; };
export function joindreVille(a, b) { if (!a || !b) return a || b || newVille(); const v = {}; for (const id of new Set([...Object.keys(a.v), ...Object.keys(b.v)])) v[id] = joindreFiche(a.v[id], b.v[id]); return { ...a, v }; }

// --- les rues à trouver : ni trop près, ni toutes du même côté ---------------------------
export const cherchables = (T) => T.locales.filter((q) => q.len >= 70 && !T.def.hors.includes(q.nom) && q.E.some((e) => !e.prive && e.t !== 'p' && e.t !== 't'));
export function tirerRues(T, x, y, n, seed) { const R = rng(seed), L = cherchables(T), out = []; while (out.length < n && out.length < L.length) { const S = L.filter((q) => !out.includes(q)), C = S.filter((q) => { const d = Math.hypot(q.x - x, q.y - y); return d > 260 && d < 1100; }), q = R.pick(C.length ? C : S); out.push(q); x = q.x; y = q.y; } return out; }

export class Viree extends Balade {
  // o : { monde, but, course: {id, seul}, rues: {niv, n, seed}, trafic }
  debut() {
    const { o, r, T } = this; this.nains = []; this.lus = new Set(this.m.rues); this.vu = []; this.nom = null; this.nomT = 0; this.reg = 'ville'; this.quete = null; this.horsT = 0; this.sur = null; this.plus = { aucun: -99, normal: 0, dense: 6 }[o.trafic] ?? 0; for (const c of this.trafic) c.v0 = 7.6 + r.R() * 3.2;
    if (this.m.x === null || !this.T.dedans(this.m.x, this.m.y)) this.deposer(this.T.depart.x, this.T.depart.y); else { const P = this.P, out = { x: 0, y: 0 }; if (T.hit(P.i, P.x, P.y, 1.2, out) > 0.1) { const i = T.nearestIdx(P.x, P.y); pose(P, T, T.px[i], T.py[i], Math.cos(Math.atan2(T.ty[i], T.tx[i]) - P.a) < 0 ? Math.atan2(-T.ty[i], -T.tx[i]) : Math.atan2(T.ty[i], T.tx[i]), 0, i); } if (o.elan) { P.vf = o.elan; P.vx = Math.cos(P.a) * o.elan; P.vy = Math.sin(P.a) * o.elan; } for (let k = 0; k < 8; k++) this.semer(true); }
    if (o.vers) { const l = this.adresse(o.vers); if (l) this.viser({ ...this.but(o.vers), nom: o.vers, r: 12, ...(l.k ? {} : { rue: l.n }) }); }
    if (o.but) this.viser(o.but); if (o.course) this.epreuve(o.course.id, o.course.seul); else if (o.rues) this.chercher(o.rues.niv, o.rues.n, o.rues.seed);
  }
  radar() {} sauter() {} glisser() {} nain() {}
  step(dt) { super.step(dt); if (this.r.countdown > 0) return; if (this.quete) this.stepQuete(dt); this.limites(dt); this.frontiere(dt); }
  // la commune d'à côté a sa propre carte : on y passe en roulant, sauf pendant une épreuve
  frontiere(dt) { if (this.passe || this.course || this.quete || (this.frT = (this.frT || 0) + dt) < 0.4) return; this.frT = 0; const { T, P } = this, v = chezVoisin(T.def.id, P.x, P.y); if (!v || P.trou > 0 || P.out) return; this.passe = true; this.emit('frontiere', { ...v, a: P.a, v: Math.max(0, P.vf), vers: this.gps?.suite || this.gps?.nom || null }); }
  // viser une adresse de la ville voisine : d'abord la frontière, par le chemin le plus court en tout
  viserVoisin(id, nom, x, y) { const { T, P } = this, [bx, by] = passer(id, T.def.id, x, y), C = T.champ(P.x, P.y); let m = 1e12, k = -1; for (const q of T.A) { if (q.c > 3 || q.prive) continue; for (let i = q.o; i < q.o + q.n; i += 6) { const d = T.reste(C, i) + Math.hypot(T.px[i] - bx, T.py[i] - by) * 1.25 + [0, 100, 200, 500][q.c]; if (d < m && chezVoisin(T.def.id, T.px[i], T.py[i])?.id === id) { m = d; k = i; } } } if (k < 0) return false; this.viser({ x: T.px[k], y: T.py[k], r: -9, nom, suite: nom }); return true; }
  // où suis-je ? le nom change quand on est vraiment dans la rue, pas quand on la coupe
  reperer(dt) {
    const { T, P, m } = this, e = T.A[T.ed[P.i]], sur = T.bord(P.x, P.y) < 1; if (!sur) return; this.sur = P.i; const n = e.nom; if (n === this.nom) { this.nomT = 0; return; } if (!n) { if ((this.nomT += dt) > 1.6) { this.nom = 0; this.nomT = 0; this.emit('rue', { nom: T.campEn(P.x, P.y)?.nom || '', n: 0 }); } return; }
    if ((this.nomT += dt) < 0.3 && this.nom !== null) return; this.nom = n; this.nomT = 0; const q = T.parNom[n], ici = T.locales.includes(q), neuve = ici && !this.lus.has(q.nom); if (neuve) { this.lus.add(q.nom); m.rues.push(q.nom); this.gagner(PRIME_RUE); this.sale = true; } this.emit('rue', { nom: q.nom, n, neuve, nb: m.rues.length, tot: T.locales.length, prix: PRIME_RUE });
    if (this.gps?.rue === n && !this.quete && !this.course) { this.emit('arrive', { b: this.gps, gps: true }); this.viser(null); }
  }
  // au bout du relevé, on fait demi-tour
  limites(dt) { const { T, P } = this; if (T.dedans(P.x, P.y)) { this.horsT = 0; if (T.bord(P.x, P.y) < 0) this.bon = [P.x, P.y, P.a]; return; } if (!this.horsT) this.emit('limite', {}); if ((this.horsT += dt) < 1.1 || !this.bon) return; this.horsT = 0; const i = T.nearestIdx(this.bon[0], this.bon[1]), a = Math.atan2(T.ty[i], T.tx[i]), d = Math.cos(a - this.bon[2]) > 0 ? a + Math.PI : a; pose(P, T, T.px[i], T.py[i], d, 6, i); this.emit('reset', { car: P, x: P.x, y: P.y }); }
  // la circulation suit le nombre demandé
  semer(debut) { return this.plus < -50 ? false : super.semer(debut); }

  // --- courses et tournées -----------------------------------------------------------------
  adresse(nom) { return this.T.repere.find((l) => l.nom === nom) || this.T.parNom.find((q) => q.nom === nom); } // un lieu, ou une rue
  epreuve(id, seul = false) {
    const { T } = this, f = epreuveById(T.def.id, id), a = this.adresse(f.de), e0 = T.A[T.ed[T.rueProche(a.x, a.y)]], v = Math.hypot(T.nx[e0.a] - a.x, T.ny[e0.a] - a.y) < Math.hypot(T.nx[e0.b] - a.x, T.ny[e0.b] - a.y) ? e0.a : e0.b; this.quete = null; this.fini = null; const B = this.but(f.via[0]);
    this.lancer({ ...f, n: seul ? 0 : f.n, seul: seul || !f.n, lvl: f.lvl ?? 1 }, B, T.par[v].filter(([e, z]) => !(e.s && e.s !== (z ? -1 : 1)) && !e.prive).concat(T.par[v]).slice(0, 4)); this.course.k = 0; this.course.fait = 0; this.course.tot = f.m; this.viser({ ...B, nom: f.via[0], r: 14 });
  }
  deposer(x, y, l) { const { T } = this, i = l?.k ? T.acces(l) : T.rueProche(x, y); super.deposer(T.px[i], T.py[i]); }
  but(nom) { const { T } = this, l = this.adresse(nom), i = l.k ? T.acces(l) : T.rueProche(l.x, l.y); return { x: T.px[i], y: T.py[i] }; }
  conclure(c) {
    const { T, P } = this, f = c.f; if (c.k < f.via.length - 1) { // adresse suivante
      c.k++; c.fait += c.len; const nom = f.via[c.k], B = this.but(nom), C = T.champ(B.x, B.y), L = T.itineraire(C, T.nearestIdx(P.x, P.y)), cum = [0]; for (let q = 1; q < L.length; q++) cum.push(cum[q - 1] + Math.hypot(T.px[L[q]] - T.px[L[q - 1]], T.py[L[q]] - T.py[L[q - 1]])); Object.assign(c, { B, C, L, cum, len: cum[cum.length - 1] || 1 }); P.q = 0; this.emit('escale', { nom: f.via[c.k - 1], k: c.k, n: f.via.length, suite: nom }); this.viser({ ...B, nom, r: 14 }); return; }
    const pos = c.fini + 1, k = f.seul || !f.n ? f.id : `${f.id}/3`; this.solder(k, { f, pos, n: c.X.length + 1, win: pos === 1, t: c.t, prime: Math.round((f.m * (f.n ? [0.5, 0.7, 0.9][f.lvl] * [1, 0.45, 0.2, 0.1][pos - 1] : 0.45)) / 50) * 50 }); this.course = null; this.fini = { t: 5 }; this.viser(null);
  }
  solder(k, o) { const { m } = this, old = m.rec[k], mieux = !old || o.pos < old.pos || (o.pos === old.pos && o.t < old.t); if (mieux) m.rec[k] = { t: o.t, pos: o.pos, car: this.P.car.id, n: (old?.n || 0) + 1 }; else old.n++; this.gagner(o.prime); this.sale = true; this.emit('bilan', { ...o, k, old: old ? { ...old } : null, record: !!old && mieux, premiere: !old }); }

  // --- trouve la rue --------------------------------------------------------------------
  chercher(niv, n, seed) { const { T, P, r } = this; this.fuir(); this.abandonner(); const L = tirerRues(T, P.x, P.y, n, seed); this.quete = { niv, seed, L, k: 0, t: 0, pen: 0, t0: 0, aide: false, res: [] }; this.viser(null); this.fini = null; r.countdown = 3.6; r.lastBeep = 99; this.emit('depart', { f: { nom: L[0].nom }, quete: true }); }
  stepQuete(dt) { const { T, P } = this, q = this.quete; q.t += dt; const c = q.L[q.k], e = T.A[T.ed[P.i]]; if (e.nom !== c.n || T.bord(P.x, P.y) > 0.6) return; const d = q.t - q.t0; q.res.push({ nom: c.nom, t: d, aide: q.aide }); q.t0 = q.t; q.aide = false; q.k++; this.viser(null); this.emit('trouvee', { nom: c.nom, k: q.k, n: q.L.length, t: d, suite: q.L[q.k]?.nom }); if (q.k < q.L.length) return; this.quete = null; this.solder(cleRue(q.niv, q.L.length), { quete: q, pos: 1, n: 1, win: true, t: q.t + q.pen, prime: q.L.length * (q.niv === 'memoire' ? 500 : 300) }); }
  // montrer le chemin, contre du temps
  souffler() { const q = this.quete; if (!q || q.aide) return false; q.aide = true; q.pen += PEINE_AIDE; const c = q.L[q.k]; this.viserRue(c.n); return true; }
  viserRue(n) { const { T, P } = this, q = T.parNom[n]; let b = null, bd = 1e9; for (const e of q.E) { const i = e.o + (e.n >> 1), d = Math.hypot(T.px[i] - P.x, T.py[i] - P.y) - e.len * 0.2; if (d < bd) { bd = d; b = i; } } this.viser({ x: T.px[b], y: T.py[b], r: 6, nom: q.nom, rue: n }); }
  abandonner() { this.quete = null; super.abandonner(); this.viser(null); }
  // pas de gendarmes pendant une épreuve
  touch(A, B) { if (this.quete) { for (const c of [A, B]) if (c.npc === 'trafic' && Math.abs(A.vf - B.vf) > 7) c.stun = 1.6; return; } super.touch(A, B); }

  hud() {
    const q = this.quete, c = this.course; if (q) { const t = q.L[q.k], P = this.P, d = Math.hypot(t.x - P.x, t.y - P.y), L = [{ t: t.nom, sub: `rue ${q.k + 1} sur ${q.L.length}`, big: true, p: q.k / q.L.length }]; if (q.aide) L.push({ t: distTxt(this.reste ?? d), sub: 'par la route' }); else if (q.niv === 'boussole') L.push({ t: distTxt(d), sub: 'à vol d\'oiseau' }); return L; }
    if (c && !c.X.length) return [{ t: c.f.via[c.k], sub: c.f.via.length > 1 ? `adresse ${c.k + 1} sur ${c.f.via.length}` : c.f.nom, big: true, p: clamp((c.fait + c.len - c.reste) / Math.max(1, c.tot), 0, 1) }, { t: distTxt(c.reste), sub: 'encore' }]; return super.hud();
  }
}
