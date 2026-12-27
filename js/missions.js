// Missions, étoiles, régions et contrats : tout ce qui relie les modes entre eux.
// Sans DOM ni rendu. Profil : `missions` (étoiles gagnées, un bit chacune), `contrats` (avancement).
import { racerById, garageCars } from './data/race.js';
import { placeById } from './data/places.js';
import { MISSIONS, REGIONS, CONTRATS, missionById, regionById, contratById } from './data/missions.js';
import { obtenu, medailleDe, offrir, permisById } from './ecole.js';
import { indice } from './atelier.js';
import { money } from './util.js';

export { MISSIONS, REGIONS, CONTRATS, missionById, regionById, contratById };
const mn = (s) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${String(s % 60).padStart(2, '0')}` : ''}`), pct = (v) => `${Math.round(v * 100)}\u00a0%`, s1 = (n, t) => `${n} ${t}${n > 1 ? 's' : ''}`;
const REUSSIR = { colis: 'Tout livrer à temps', butin: 'Livrer les trois sacs', semer: 'Semer la police', duel: 'Gagner le duel', police: 'Arrêter les trois fuyards', soi: 'Boucler tous les tours', derby: 'Être le dernier à rouler', course: 'Gagner', elim: 'Gagner', jetons: 'Remplir tes poches le premier', tenir: 'Tenir une minute, puis encaisser', foot: 'Gagner le match', lecon: 'Aller au bout' };
const MED = ['d\'or', 'd\'argent', 'de bronze'];
export const butDe = (m) => (m.mix ? m.mix.goal : m.jeu ? m.jeu.jeu : 'lecon');
export function critere(c, m) {
  const [k, v] = Object.entries(c)[0]; switch (k) {
    case 'win': return REUSSIR[butDe(m)]; case 'pos': return v === 1 ? 'Gagner' : `Finir dans les ${v} premiers`; case 't': return `En moins de ${mn(v)}`; case 'tient': return `Tenir ${mn(v)}`; case 'n': return s1(v, 'passage'); case 'vie': return `Garder ${pct(v)} de carrosserie`; case 'heurts': return v ? `Pas plus de ${s1(v, 'choc')}` : 'Sans un choc';
    case 'train': return 'Ne jamais toucher le train'; case 'etat': return `Contenu intact à ${pct(v)}`; case 'reste': return `Finir avec ${v} s d'avance`; case 'kills': return s1(v, 'démolition'); case 'jauge': return `Garder ${pct(v)} de ta jauge`; case 'ecart': return `Gagner de ${s1(v, 'but')}`; case 'encaisse': return 'Ne prendre aucun but'; case 'pts': return `${v} points`; case 'med': return `Médaille ${MED[v]}`; case 'loot': return `${money(v)} de butin`; case 'pris': return s1(v, 'arrestation'); case 'double': return 'Doubler la mise et tenir encore'; case 'vies': return v > 2 ? 'Garder tes trois vies' : `Garder ${v} vies`; default: return '';
  }
}
// o : { r: course, win, out: bilan du jeu, l: épreuve }
export function rempli(c, { r, win, out = {}, l }) {
  const [k, v] = Object.entries(c)[0], R = r.rules, p = r.player, t = R.done?.t ?? (p.finished ? p.finishTime : r.time); switch (k) {
    case 'win': return win; case 'pos': return !p.dead && p.pos <= v; case 't': return win && t <= v; case 'tient': return t >= v; case 'n': return R.passed >= v; case 'vie': return win && p.hp / p.hpMax >= v; case 'heurts': return (win || p.pos === 1) && R.heurts <= v; case 'train': return (win || p.finished) && !p.trains; case 'etat': return win && R.etat >= v; case 'reste': return win && R.clock >= v; case 'kills': return p.kills >= v; case 'jauge': return win && R.jp >= v;
    case 'ecart': return win && out.s[0] - out.s[1] >= v; case 'encaisse': return win && out.s[1] === 0; case 'pts': return (out.table?.[0]?.total ?? 0) >= v; case 'med': { const m = out.done ? medailleDe(l, out.t) : -1; return m >= 0 && m <= v; } case 'loot': return win && R.loot >= v; case 'pris': return (R.runner?.k || 0) >= v; case 'double': return win && R.mult >= 2; case 'vies': return win && R.soi.vies >= v; default: return false;
  }
}
export const bits = (n) => (n & 1) + ((n >> 1) & 1) + ((n >> 2) & 1);
export const etoiles = (p, id) => p.missions[id] || 0;
export const totalEtoiles = (p, r = null) => MISSIONS.reduce((s, m) => s + (r && m.r !== r ? 0 : bits(etoiles(p, m.id))), 0);
export function ouverte(p, id) { const q = regionById(id); return !q.permis || p.passe || obtenu(p, q.permis) || (q.permis !== 'super' && totalEtoiles(p) >= q.etoiles); }
export function dispo(p, m) { return ouverte(p, m.r) && (!m.chef || p.passe || totalEtoiles(p, m.r) >= m.chef); }
export const ferme = (p, m) => { const q = regionById(m.r); return !ouverte(p, m.r) ? `${permisById(q.permis).nom}${q.permis === 'super' ? '' : ` ou ${q.etoiles} étoiles`}` : m.chef && !p.passe && totalEtoiles(p, m.r) < m.chef ? `${m.chef} étoiles dans la région` : ''; };
// engins admis : ceux de la mission, puis tes voitures sous l'indice
export const engins = (m) => [...m.cars, ...(m.max ? garageCars().filter((c) => indice(c) <= m.max).map((c) => c.id) : [])];
export const PART = [0.4, 0.3, 0.3];
// Range les étoiles d'une partie ; paie celles qui sont nouvelles.
export function noterMission(p, m, ctx) {
  const ok = m.e.map((c) => !!rempli(c, ctx)), avant = etoiles(p, m.id), gain = ok[0] ? ok.reduce((s, b, i) => s | (b ? 1 << i : 0), 0) : 0, neuf = gain & ~avant, etaient = REGIONS.filter((q) => ouverte(p, q.id)).map((q) => q.id); let prime = 0; for (let i = 0; i < 3; i++) if (neuf & (1 << i)) prime += Math.round((m.prime * PART[i]) / 50) * 50;
  if (neuf) p.missions[m.id] = avant | gain; p.cash += prime; p.t = Date.now(); return { ok: ok[0] ? ok : [false, false, false], avant, neuf, prime, ouvre: REGIONS.filter((q) => !etaient.includes(q.id) && ouverte(p, q.id)).map((q) => q.id) };
}

// --- contrats -------------------------------------------------------------------
// Ce qu'on retient d'une partie, quel que soit le mode : { mode, but, lieu, cat, car, classe, perso, pos, gagne, medaille, meteo, colis }
export function fait(x) { const pl = placeById(x.lieu), c = racerById(x.car); return { ...x, cat: pl?.cat, classe: c?.cls, car: c?.base || x.car, perso: /^g-/.test(x.car) ? 1 : 0 }; }
const colle = (a, v) => (Array.isArray(a) ? a.includes(v) : a === v);
export function convient(c, f) { return !!c && !f.abandon && Object.entries(c).every(([k, v]) => (k === 'pos' ? f.pos > 0 && f.pos <= v : k === 'medaille' ? f.medaille >= 0 && f.medaille <= v : k === 'gagne' || k === 'fini' || k === 'reussi' ? !!f[k] : k === 'mode' && colle(v, 'mission') && f.mission ? true : colle(v, f[k]))); }
export const contrat = (p, id) => { const c = contratById(id), e = p.contrats[id] || {}; return { c, ouvert: !!e.o, fini: e.f || 0, n: c.buts.map((b, i) => Math.min(b[2] || 1, e.n?.[i] || 0)) }; };
export function verifier(p) { const L = []; for (const c of CONTRATS) if (c.permis && !p.contrats[c.id]?.o && obtenu(p, c.permis)) { p.contrats[c.id] = { o: Date.now(), n: c.buts.map(() => 0), f: 0 }; L.push({ k: 'ouvert', c }); } return L; }
// Exploits d'avant les contrats : ce que la sauvegarde a retenu ouvre déjà les siens.
export function reprendre(p, k) { let n = 0; for (const [id, v] of [['carbone', p.stats.derby], ['livreur', p.stats.cavales], ['ballon', p.stats.foot], ['rue', k?.stats?.wins]]) if (v && !p.contrats[id]) { p.contrats[id] = { o: Date.now(), n: contratById(id).buts.map(() => 0), f: 0 }; n++; } return n; }
// Fait avancer les contrats ; rend la liste de ce qui a changé, à montrer après la partie.
export function avancer(p, f, look) {
  const L = verifier(p); for (const c of CONTRATS) {
    let e = p.contrats[c.id]; if (e?.f) continue; if (!e?.o) { if (convient(c.cle[1], f)) { p.contrats[c.id] = { o: Date.now(), n: c.buts.map(() => 0), f: 0 }; L.push({ k: 'ouvert', c }); } continue; }
    let bouge = null; c.buts.forEach((b, i) => { const n = b[2] || 1; if (e.n[i] < n && convient(b[1], f)) { e.n[i]++; bouge = [b[0], e.n[i], n]; } }); if (!bouge) continue;
    if (e.n.every((v, i) => v >= (c.buts[i][2] || 1))) { e.f = Date.now(); p.cash += c.prime; L.push({ k: 'fini', c, prime: c.prime, don: offrir(p, c.don, look) }); } else L.push({ k: 'avance', c, txt: bouge[0], n: bouge[1], of: bouge[2] });
  } if (L.length) p.t = Date.now(); return L;
}

// --- profil ---------------------------------------------------------------------
export function cleanSuivi(o) {
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), num = (v) => (Number.isFinite(v) ? v : 0), ecole = {}, missions = {}, contrats = {}, recus = {}; for (const [k, e] of Object.entries(obj(o.ecole))) if (/^[a-z]\d$/.test(k) && num(e?.t) > 1) ecole[k] = { t: e.t, pen: num(e.pen) };
  for (const m of MISSIONS) { const v = num(obj(o.missions)[m.id]) & 7; if (v) missions[m.id] = v; } for (const [k, v] of Object.entries(obj(o.recus))) if (/^[a-z]+\/[pao]$/.test(k) && num(v)) recus[k] = v;
  for (const c of CONTRATS) { const e = obj(o.contrats)[c.id]; if (e?.o) contrats[c.id] = { o: num(e.o), n: c.buts.map((b, i) => Math.max(0, Math.min(b[2] || 1, Math.round(num(e.n?.[i]))))), f: num(e.f) }; } return { ecole, missions, contrats, recus };
}
export function joindreSuivi(a, b) {
  const ecole = { ...b.ecole }, missions = { ...b.missions }, contrats = { ...b.contrats }; for (const [k, e] of Object.entries(a.ecole || {})) if (!ecole[k] || e.t < ecole[k].t) ecole[k] = e; for (const [k, v] of Object.entries(a.missions || {})) missions[k] = (missions[k] || 0) | v;
  for (const [k, e] of Object.entries(a.contrats || {})) { const q = contrats[k]; contrats[k] = q ? { o: Math.min(q.o, e.o), n: e.n.map((v, i) => Math.max(v, q.n[i] || 0)), f: q.f && e.f ? Math.min(q.f, e.f) : q.f || e.f } : e; } return { ecole, missions, contrats, recus: { ...b.recus, ...a.recus } };
}
