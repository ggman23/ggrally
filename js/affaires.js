// Affaires de la carrière : sponsors, paris, sabotage, usurière, monstres. Logique pure.
// Tout est au choix du joueur : sans y toucher, la carrière se déroule exactement comme avant.
import { rng, clamp } from './util.js';
import { TIERS, paced } from './career.js';
import { CARS, carStats } from './data/cars.js';
import { DRIVERS } from './data/drivers.js';
import { MONSTRES, BOSS_IDS, monstreDe } from './data/boss.js';
import { neveu } from './monstres.js';

export { MONSTRES, BOSS_IDS, monstreDe };
const d10 = (v) => Math.round(v / 10) * 10, num = (v, d = 0) => (Number.isFinite(v) ? v : d), pct = (v) => `${Math.round(v * 100)}\u00a0%`;
export const neuves = () => ({ cle: {}, vic: { 1: 0, 2: 0, 3: 0 }, chute: {}, tot: 0, spo: null, vus: 0, dette: null, doute: 0, sab: null, forme: [] });
export const affaires = (c) => (c.aff ||= neuves());
export function cleanAff(a) {
  const n = neuves(); if (!a || typeof a !== 'object') return n; const o = { ...n };
  for (const t of [1, 2, 3]) { if (a.cle?.[t]) o.cle[t] = 1; o.vic[t] = clamp(num(a.vic?.[t]) | 0, 0, 999); if (num(a.chute?.[t]) > 0) o.chute[t] = a.chute[t] | 0; } o.tot = Math.max(0, num(a.tot) | 0); o.vus = Math.max(0, num(a.vus) | 0); o.doute = clamp(num(a.doute), 0, 0.6);
  if (SPONSORS.some((s) => s.id === a.spo?.id)) o.spo = { id: a.spo.id, reste: clamp(num(a.spo.reste, 1) | 0, 1, DUREE), ok: clamp(num(a.spo.ok) | 0, 0, DUREE), ko: clamp(num(a.spo.ko) | 0, 0, 1), verse: Math.max(0, num(a.spo.verse)) };
  if (num(a.dette?.du) > 0) o.dette = { du: Math.round(a.dette.du), pris: Math.max(0, num(a.dette.pris)), reste: clamp(num(a.dette.reste) | 0, 0, DELAI), retard: clamp(num(a.dette.retard) | 0, 0, 99) };
  if (a.sab && DRIVERS.some((d) => d.id === a.sab.did)) o.sab = { round: num(a.sab.round, -1), tier: num(a.sab.tier, 1), did: a.sab.did, pris: !!a.sab.pris }; if (Array.isArray(a.forme)) o.forme = a.forme.filter((f) => TIERS[f?.t] && Number.isFinite(f.p)).slice(-12).map((f) => ({ t: f.t, p: f.p })); return o;
}

// --- sponsors : une promesse à tenir à chaque course, pendant quatre courses --------------
export const DUREE = 4;
export const SPONSORS = [
  { id: 'podium', nom: 'Pneus Rondache', slogan: 'Ça tourne, donc ça roule.', k: 0.16, txt: () => 'Finir sur le podium', ok: (m) => m.finished && m.pos <= 3 },
  { id: 'tole', nom: 'Assurances Pas-Vu', slogan: 'Tout est couvert, sauf vous.', k: 0.13, txt: () => 'Finir avec plus de 65\u00a0% de carrosserie', ok: (m) => m.finished && m.hp > m.hpMax * 0.65 },
  { id: 'casse', nom: 'Ferrailles Dubreuil', slogan: 'Envoyez-nous du monde.', k: 0.18, txt: () => 'Démolir au moins une voiture', ok: (m) => m.kills > 0 },
  { id: 'douceur', nom: 'Crèche Les Petits Pilotes', slogan: 'On partage, on ne pousse pas.', k: 0.13, txt: () => 'Finir sans avoir démoli personne', ok: (m) => m.finished && m.kills === 0 },
  { id: 'tour', nom: 'Montres Tictaque', slogan: 'À la seconde près, ou presque.', k: 0.16, txt: () => 'Signer le meilleur tour de la course', ok: (m, r) => m.bestLap < Infinity && r.racers.every((c) => c === m || c.bestLap >= m.bestLap) },
  { id: 'silence', nom: 'Bibliothèque de La Côte', slogan: 'Chut.', k: 0.2, txt: () => 'Finir sans un seul coup de mitrailleuse', ok: (m) => m.finished && !m.shots },
  { id: 'nitro', nom: 'Gaz Pfuit', slogan: 'La pression, on connaît.', k: 0.12, txt: () => 'Finir avec plus de 50\u00a0% de nitro', ok: (m) => m.finished && m.nitro > 50 },
  { id: 'billets', nom: 'Banque du Coin', slogan: 'Vos sous, nos sous.', k: 0.13, txt: (t) => `Ramasser ${TIERS[t].unit * 8} ₣ en piste`, ok: (m, r, t) => m.cash >= TIERS[t].unit * 8 },
];
export const sponsorById = (id) => SPONSORS.find((s) => s.id === id);
export const primeSponsor = (id, tier) => d10(sponsorById(id).k * TIERS[tier].prize[0]);
// trois enseignes à la porte du garage ; elles changent quand un contrat se termine
export function offresSponsor(c) { const R = rng(c.seed + 4001 + affaires(c).vus * 977); return R.shuffle(SPONSORS).slice(0, 3).map((s) => s.id); }
export function signer(c, id) { const a = affaires(c); if (a.spo || !offresSponsor(c).includes(id)) return false; a.spo = { id, reste: DUREE, ok: 0, ko: 0, verse: 0 }; c.t = Date.now(); return true; }
export function rompre(c) { const a = affaires(c); if (!a.spo) return false; a.spo = null; a.vus++; c.t = Date.now(); return true; }

// --- paris ----------------------------------------------------------------------------------
// Force d'un engagé. Poids ajustés sur 392 courses simulées : une chance annoncée de 70 % se réalise sept fois sur dix.
const force = (e) => { const s = e.stats, l = Math.log; return 1.3 * l(s.vmax) + 7.4 * l(s.acc) + 4.9 * l(s.grip) + 14.6 * l(0.62 + 0.36 * (e.skill ?? 0.9)) + 4.1 * l(s.hp) + 1.9 * l(s.gunDmg * s.gunRate) + 1.6 * (e.aggr ?? 0.5) + 0.32 * (e.slot || 0); };
const NET = 0.85, MARGE = 0.9;
export const plafond = (c, tier) => Math.min(Math.max(0, Math.floor(c.cash / 10) * 10), TIERS[tier].prize[0]);
// L. entrants → [{ did, name, p, cote, moi }], du favori au tocard. La cote des autres suppose que tu lèves le pied :
// perdre exprès après avoir misé sur un rival ne rapporte donc rien.
export function cotes(c, tier, L) {
  const E = L.filter((e) => !e.npc), F = E.map((e) => force(e) * NET), m = Math.max(...F), w = F.map((f) => Math.exp(f - m)), tout = w.reduce((s, v) => s + v, 0), im = E.findIndex((e) => e.isPlayer), autres = tout - w[im];
  const forme = affaires(c).forme.filter((f) => f.t === tier).slice(-6), g = forme.filter((f) => f.p === 1).length, p = clamp((g + 2.5 * (w[im] / tout)) / (forme.length + 2.5), 0.09, 0.8);
  return E.map((e, i) => { const q = i === im ? p : w[i] / autres; return { did: e.did, name: e.name, moi: i === im, p: i === im ? p : q * (1 - p), cote: clamp(Math.round((MARGE / q) * 10) / 10, 1.1, i === im ? 9 : 15) }; }).sort((a, b) => b.p - a.p);
}
export function parier(c, tier, L, did, mise) { const q = cotes(c, tier, L).find((e) => e.did === did), v = Math.floor(mise / 10) * 10; return !q || v < 10 || v > plafond(c, tier) ? null : { did, name: q.name, moi: q.moi, cote: q.cote, mise: v }; }

// --- sabotage : un rival part diminué, sauf si quelqu'un a regardé sous le capot ---------
export const prixSabotage = (tier) => d10(TIERS[tier].prize[0] * 0.35);
export const amende = (tier) => d10(TIERS[tier].prize[0] * 0.6);
export const risque = (c) => clamp(0.18 + affaires(c).doute, 0.18, 0.78);
export const sabotage = (c, tier) => { const s = affaires(c).sab; return s && s.round === c.round && s.tier === tier ? s : null; };
export function saboter(c, offer, did) {
  const a = affaires(c), p = prixSabotage(offer.tier); if (offer.boss || offer.duel || sabotage(c, offer.tier) || c.cash < p || !offer.rivals.includes(did)) return false; c.cash -= p; const R = rng(c.seed + c.round * 613 + offer.tier * 41 + 9); R(); a.sab = { round: c.round, tier: offer.tier, did, pris: R() < risque(c) }; a.doute = clamp(a.doute + 0.15, 0, 0.6); c.t = Date.now(); return true;
}
// --- usurière : Tata Crochet prête vite, reprend cher, et ses neveux conduisent ----------
export const DELAI = 5, TAUX = 0.3;
export const niveau = (c) => (c.pts >= TIERS[3].need ? 3 : c.pts >= TIERS[2].need ? 2 : 1);
export const prets = (c) => ({ 1: [800, 1600, 3200], 2: [3000, 6000, 12000], 3: [12000, 25000, 50000] }[niveau(c)]).map((v) => ({ v, du: Math.round(v * (1 + TAUX)) }));
export function emprunter(c, i) { const a = affaires(c), q = prets(c)[i]; if (a.dette || !q) return false; a.dette = { du: q.du, pris: q.v, reste: DELAI, retard: 0 }; c.cash += q.v; c.t = Date.now(); return true; }
export function rembourser(c) { const a = affaires(c), v = Math.min(c.cash, a.dette?.du || 0); if (!(v > 0)) return false; c.cash -= v; a.dette.du -= v; if (a.dette.du <= 0) a.dette = null; c.t = Date.now(); return true; }
export const neveux = (c, offer) => { const d = affaires(c).dette; return d && d.retard > 0 && !offer.boss && !offer.duel ? Math.min(2, d.retard) : 0; };

// --- monstres : un par série ---------------------------------------------------------------
const SEUIL = { 1: 22, 2: 62, 3: 115 }, GAGNER = 3;
export const cleMonstre = (c, t) => { const a = affaires(c), v = a.vic[t]; return { ouvert: !!a.cle[t] || v >= GAGNER || c.pts >= SEUIL[t] || !!a.chute[t], reste: Math.max(0, GAGNER - v), battu: (a.chute[t] || 0) > c.level }; };
export const primeMonstre = (c, t) => TIERS[t].prize[0] * (cleMonstre(c, t).battu ? 1 : 3);
export const offreMonstre = (t) => { const M = monstreDe(t); return { boss: M.id, tier: t, track: M.piste, reverse: false, laps: M.tours, rivals: [], contract: null }; };

// --- la grille : ce que les affaires changent aux engagés ----------------------------------
export function engager(c, offer, L) {
  const tier = offer.tier, s = sabotage(c, tier); let E = L;
  if (s && !offer.boss && !offer.duel) E = E.map((e) => (e.did !== s.did ? e : s.pris ? { ...e, stats: paced(e.stats, 1.02), aggr: 1, vendetta: true } : { ...e, stats: { ...paced(e.stats, 0.94), acc: e.stats.acc * 0.88 }, health: 0.55, sabote: true }));
  const n = neveux(c, offer); for (let i = 0; i < n; i++) { const car = CARS[[2, 3, 5][tier - 1]], up = { engine: tier - 1, tires: tier, armor: tier - 1, gun: tier > 1 ? 1 : 0 }, st = carStats(car, up); E = [...E, { npc: 'neveu', did: 'neveu' + i, name: i ? 'L\'Autre Neveu' : 'Le Neveu', color: '#17181b', color2: '#8a1f2b', pattern: 'uni', num: 0, car, up, stats: { ...st, gunDmg: st.gunDmg * 0.6, mass: st.mass * 0.8 }, life: 0.95, skill: 0.95, aggr: 1, mines: 0, slot: E.length, brain: neveu }]; } return E;
}
// Ce qui se joue en plus de la place : à montrer au chargement et en pause.
export function enjeux(c, o) {
  const a = affaires(c), L = []; if (o.contract) L.push(`Contrat : ${o.contract.text}`); if (a.spo && !o.boss && !o.duel) L.push(`${sponsorById(a.spo.id).nom} : ${sponsorById(a.spo.id).txt(o.tier).toLowerCase()}`); if (o.pari) L.push(`Pari : ${o.pari.moi ? 'toi' : o.pari.name} vainqueur, ${o.pari.mise} ₣ à ${String(o.pari.cote).replace('.', ',')}`); if (neveux(c, o)) L.push(neveux(c, o) > 1 ? 'Les neveux de Tata Crochet sont en piste' : 'Le neveu de Tata Crochet est en piste'); if (o.boss) L.push(MONSTRES[o.boss].conseil); return L;
}
// Vainqueur de la course, joueur compris ; s'il n'y a pas encore d'arrivée, celui qui mène.
export const vainqueur = (race) => race.racers.filter((c) => c.finished && !c.perdu).sort((x, y) => x.finishTime - y.finishTime)[0] || race.order.find((c) => !c.dead) || null;

// Après la course : `out` est le bilan de career.applyResult, `add` y ajoute une ligne d'argent.
export function solder(c, offer, race, out, add) {
  const a = affaires(c), me = race.player, tier = offer.tier, T = TIERS[tier], notes = (out.notes = []), simple = !offer.boss && !offer.duel;
  if (simple) {
    if (out.won) a.vic[tier]++; a.forme = [...a.forme, { t: tier, p: me.dead ? 9 : me.pos }].slice(-12);
    if (a.spo) {
      const S = sponsorById(a.spo.id), ok = !me.dead && !!S.ok(me, race, tier), v = primeSponsor(S.id, tier); a.spo.reste--; if (ok) { a.spo.ok++; a.spo.verse += v; add(S.nom, v); } else a.spo.ko++; out.sponsor = { nom: S.nom, txt: S.txt(tier), ok };
      if (a.spo.ko > 1) { notes.push(`${S.nom} rompt le contrat : deux promesses manquées.`); a.spo = null; a.vus++; } else if (a.spo.reste <= 0) { const b = d10(a.spo.verse * 0.5); add(`Fidélité, ${S.nom}`, b); notes.push(`Contrat terminé avec ${S.nom}. De nouvelles enseignes t'attendent.`); a.spo = null; a.vus++; }
    }
    const p = offer.pari; if (p) { const w = vainqueur(race), ok = !!w && w.did === p.did && !(p.moi && me.dead); out.pari = { ...p, ok }; add(ok ? `Pari gagné à ${String(p.cote).replace('.', ',')}` : 'Pari perdu', ok ? d10(p.mise * (p.cote - 1)) : -p.mise); }
    const s = sabotage(c, tier); if (s?.pris) { const v = Math.min(amende(tier), Math.max(0, c.cash + out.total)); add('Amende pour sabotage', -v); } a.sab = null; a.doute = Math.max(0, a.doute - 0.05);
  }
  if (offer.boss) { const k = cleMonstre(c, tier), M = MONSTRES[offer.boss]; if (out.won) { add(`${k.battu ? 'Prime pour la tête' : 'Tête'} ${M.de}`, primeMonstre(c, tier)); if (!k.battu) out.pts = T.pts[0] * 2; a.chute[tier] = c.level + 1; a.tot++; } }
  const d = a.dette; if (d) {
    const n = race.cars.filter((q) => q.npc === 'neveu' && q.dead && q.lastHitBy === me).length; if (n) { d.du = d10(d.du * 0.85 ** n); notes.push(`${n > 1 ? 'Deux neveux' : 'Un neveu'} à la casse : la dette baisse à ${d.du} ₣.`); }
    if (d.reste > 0) d.reste--; if (d.reste <= 0) { const bourse = Math.max(0, c.cash + out.total); if (bourse >= d.du) { add('Tata Crochet reprend son dû', -d.du); notes.push('Dette soldée. Tata Crochet te fait la bise.'); a.dette = null; } else { const v = d10(Math.max(0, out.total) * 0.5); add('Retenue de Tata Crochet', -v); d.du = d10((d.du - v) * 1.1); d.retard++; notes.push(d.du > 0 ? `Dette en retard : ${d.du} ₣. ${d.retard > 1 ? 'Ses deux neveux seront' : 'Son neveu sera'} sur la grille de la prochaine course.` : 'Dette soldée.'); if (d.du <= 0) a.dette = null; } }
  }
  return out;
}
export { pct };
