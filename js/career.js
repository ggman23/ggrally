// Carrière : argent, réputation, affiches de course, résultats. Logique pure.
import { rng, clamp } from './util.js';
import { CARS, BOSS_CAR, UPGRADES, carById, carStats, carValue, upgradePrice, itemPrice, ARMOIRE } from './data/cars.js';
import { DRIVERS, BOSS } from './data/drivers.js';
import { TRACKS } from './data/tracks.js';
import { cleanLook } from './atelier.js';
import { tirage } from './vie.js';
import { neuves, cleanAff, engager, solder, MONSTRES } from './affaires.js';

export const TIERS = {
  1: { name: 'Petite série', prize: [900, 560, 360, 180, 90, 0], pts: [5, 3, 2, 1, 0, 0], unit: 45, kill: 250, need: 0 },
  2: { name: 'Série noire', prize: [2900, 1800, 1100, 550, 250, 0], pts: [9, 6, 4, 2, 1, 0], unit: 130, kill: 800, need: 14 },
  3: { name: 'Série royale', prize: [8200, 5000, 3000, 1500, 700, 0], pts: [15, 10, 6, 3, 1, 0], unit: 340, kill: 2200, need: 55 },
};
const PTS = 0.75; // échelle des points de départ des rivaux

export function newCareer(p = {}) {
  return {
    v: 1, t: Date.now(), name: p.name || 'Pilote', color: p.color || '#d9280f', color2: p.color2 || '#f3efe6', pattern: p.pattern || 'bandes', num: p.num ?? 9,
    cash: 350, car: 'puce', up: { engine: 0, tires: 0, armor: 0, gun: 0 }, health: 1, items: { mines: 0, spikes: false, fuel: false, kit: false, arme: 'mine', armes: {} },
    pts: 0, round: 0, seed: (Math.random() * 1e9) | 0, rivals: Object.fromEntries(DRIVERS.map((d) => [d.id, Math.round(d.pts * PTS)])),
    stats: { races: 0, wins: 0, kills: 0, earned: 0, wrecked: 0 }, best: {}, champion: 0, level: 0, seen: {}, aff: neuves(),
  };
}
// Décoration de la voiture : jante, néon, plaque et autocollants. Couleurs et numéro restent dans la carrière.
export const decor = (l) => { const { jante, neon, plaque, st } = cleanLook(l); return { jante, neon, plaque, st }; };
// Répare une sauvegarde incomplète ou ancienne plutôt que de la refuser.
export function sanitize(c) {
  if (!c || typeof c !== 'object' || !c.car) return null;
  const n = newCareer(), o = { ...n, ...c, up: { ...n.up, ...c.up }, items: { ...n.items, ...c.items }, rivals: { ...n.rivals, ...c.rivals }, stats: { ...n.stats, ...c.stats } };
  if (!CARS.some((k) => k.id === o.car)) o.car = 'puce';
  for (const k in UPGRADES) o.up[k] = clamp(o.up[k] | 0, 0, UPGRADES[k].max);
  for (const k of ['cash', 'pts', 'round', 'seed', 't', 'health']) if (!Number.isFinite(o[k])) o[k] = n[k];
  o.health = clamp(o.health, 0, 1); o.name = String(o.name).slice(0, 16); o.num = clamp(o.num | 0, 0, 99);
  for (const k of ['color', 'color2']) if (!/^#[0-9a-f]{6}$/i.test(o[k])) o[k] = n[k];
  if (o.look && typeof o.look === 'object') o.look = decor(o.look); else delete o.look;
  const I = o.items; I.mines = clamp(I.mines | 0, 0, 8); if (!ARMOIRE[I.arme]) I.arme = 'mine'; I.armes = Object.fromEntries(Object.entries(I.armes && typeof I.armes === 'object' ? I.armes : {}).filter(([k]) => ARMOIRE[k] && k !== 'mine').map(([k, v]) => [k, clamp(v | 0, 0, 8)]));
  o.aff = cleanAff(o.aff); return o;
}

export function standings(c) {
  const L = DRIVERS.map((d) => ({ id: d.id, name: d.name, pts: c.rivals[d.id] || 0, d })); L.push({ id: 'me', name: c.name, pts: c.pts, me: true });
  return L.sort((a, b) => b.pts - a.pts || (a.me ? -1 : b.me ? 1 : 0)).map((e, i) => ({ ...e, rank: i + 1 }));
}
export const rankOf = (c) => standings(c).find((e) => e.me).rank;
export const myStats = (c) => carStats(carById(c.car), c.up);
export const repairCost = (c) => { const car = carById(c.car); return Math.ceil(((1 - c.health) * (190 + car.price * 0.062 + (c.up.armor || 0) * car.upg * 0.09)) / 10) * 10; };
export const canDuel = (c) => c.champion <= c.level && rankOf(c) === 1;

// Trois affiches par manche, une par série ; le duel remplace tout au sommet.
export function offers(c) {
  const R = rng(c.seed + c.round * 7717), S = standings(c), me = S.find((e) => e.me).rank, out = [];
  for (const tier of [1, 2, 3]) {
    const pool = TRACKS.filter((t) => (tier === 1 ? t.tier === 1 || (t.tier === 2 && c.round > 5) : tier === 2 ? t.tier <= 2 || c.round > 14 : t.tier >= 2 || R.chance(0.4)));
    const prev = c.round ? offersTrack(c, c.round - 1, tier) : null, ch = pool.filter((t) => t.id !== prev && !out.some((o) => o.track === t.id)); const T = R.pick(ch.length ? ch : pool);
    // adversaires pris dans la zone du classement correspondant à la série
    const others = S.filter((e) => !e.me), lo = { 1: 8, 2: 4, 3: 0 }[tier], hi = { 1: 15, 2: 12, 3: 8 }[tier]; const riv = R.shuffle(others.slice(lo, hi)).slice(0, 5).map((e) => e.id);
    out.push({ tier, track: T.id, reverse: c.round > 3 && R.chance(0.35), laps: T.laps, rivals: riv, locked: c.pts < TIERS[tier].need && me > 6, need: TIERS[tier].need, contract: makeContract(R, tier, riv) });
  }
  return out;
}
function offersTrack(c, round, tier) { const R = rng(c.seed + round * 7717 + tier); return R.pick(TRACKS).id; }

function makeContract(R, tier, riv) {
  const k = TIERS[tier], t = R.pick(['target', 'cash', 'clean', 'hunter', 'lead', 'boost']);
  if (t === 'target') { const id = R.pick(riv); return { t, id, pay: Math.round(k.prize[0] * 0.55 / 10) * 10, text: `Envoyer ${DRIVERS.find((d) => d.id === id).name} à la casse` }; }
  if (t === 'cash') return { t, n: k.unit * 11, pay: Math.round(k.prize[0] * 0.3 / 10) * 10, text: `Ramasser ${k.unit * 11} ₣ en piste` };
  if (t === 'clean') return { t, pay: Math.round(k.prize[0] * 0.35 / 10) * 10, text: 'Finir avec plus de 70 % de blindage' };
  if (t === 'hunter') return { t, n: 2, pay: Math.round(k.prize[0] * 0.6 / 10) * 10, text: 'Démolir deux adversaires' };
  if (t === 'lead') return { t, pay: Math.round(k.prize[0] * 0.3 / 10) * 10, text: 'Signer le meilleur tour en course' };
  return { t, pay: Math.round(k.prize[0] * 0.3 / 10) * 10, text: 'Finir sur le podium avec plus de 60 % de nitro' };
}
export function contractDone(ct, me, race) {
  if (!ct) return false;
  switch (ct.t) {
    case 'target': return race.cars.some((c) => c.did === ct.id && c.dead && c.lastHitBy === me);
    case 'cash': return me.cash >= ct.n;
    case 'clean': return me.finished && me.hp > me.hpMax * 0.7;
    case 'hunter': return me.kills >= ct.n;
    case 'lead': return me.bestLap < Infinity && race.cars.every((c) => c === me || c.bestLap >= me.bestLap);
    case 'boost': return me.finished && me.pos <= 3 && me.nitro > 60;
  }
  return false;
}

// Rythme d'un adversaire : 1 = plein potentiel de la voiture.
export const paced = (st, k) => ({ ...st, vmax: st.vmax * k, acc: st.acc * k, grip: st.grip * k * k });

// Voitures des adversaires : suivent la série et l'avancée de la carrière.
export function rivalSetup(id, tier, c, i, R) {
  const d = DRIVERS.find((q) => q.id === id), pr = c.round + c.level * 12;
  const base = { 1: [0, 0, 1, 0, 0], 2: [1, 1, 2, 1, 2], 3: [3, 3, 4, 3, 4] }[tier][i % 5], bump = { 1: pr > 4 ? 1 : 0, 2: pr > 12 ? 1 : 0, 3: pr > 24 ? 1 : 0 }[tier];
  const car = CARS[Math.min(5, base + (R() < 0.6 ? bump : 0))]; const f = clamp((pr - { 1: 1, 2: 5, 3: 13 }[tier]) / 11, 0, 1) + c.level * 0.3, lv = (m, k) => clamp(Math.floor(R() * 1.4 + f * k), 0, m);
  const up = { engine: lv(4, 2.4), tires: lv(4, 2.4), armor: lv(4, 2), gun: lv(3, 1.6) };
  const stats = paced(carStats(car, up), { 1: 0.895 + 0.075 * clamp(pr / 9, 0, 1), 2: 0.925 + 0.06 * clamp((pr - 4) / 12, 0, 1), 3: 0.95 + 0.05 * clamp((pr - 12) / 14, 0, 1) }[tier]);
  return { did: id, name: d.name, color: d.color, color2: d.helmet[1], pattern: d.helmet[3], num: 11 + DRIVERS.indexOf(d) * 5, car, up, stats, skill: clamp(d.skill + c.level * 0.03 - (tier === 1 ? 0.03 : 0), 0.6, 1.05), aggr: d.aggr, mines: d.aggr > 0.6 ? tier : R() < 0.3 ? 1 : 0, spikes: d.aggr > 0.85 };
}
// charges de l'arme choisie : les mines gardent leur case d'origine, les autres ont chacune la leur
export const charges = (c, k = c.items.arme || 'mine') => (k === 'mine' ? c.items.mines : c.items.armes?.[k] || 0);
const ranger = (c, k, n) => { n = clamp(Math.round(n), 0, 8); if (k === 'mine') c.items.mines = n; else (c.items.armes ||= {})[k] = n; };
export const chooseArm = (c, k) => { if (!ARMOIRE[k]) return false; c.items.arme = k; c.t = Date.now(); return true; };
export function mySetup(c) {
  const car = carById(c.car); return { isPlayer: true, did: 'me', name: c.name, color: c.color, color2: c.color2, pattern: c.pattern, num: c.num, look: c.look, car, up: { ...c.up }, stats: carStats(car, c.up), health: Math.max(0.35, c.health), mines: charges(c), arme: c.items.arme || 'mine', spikes: c.items.spikes, fuel: c.items.fuel, kit: c.items.kit, skill: 0.9, aggr: 0.6 };
}
// `nu` : la grille telle que les parieurs la voient, sans sabotage ni neveux
export function entrants(c, offer, nu = false) {
  if (offer.boss) { const M = MONSTRES[offer.boss], k = 1 + 0.25 * c.level, st = carStats(M.car), v = 1 + 0.03 * c.level; return [{ did: offer.boss, npc: 'boss', boss: offer.boss, name: M.nom, color: M.color, color2: M.color2, pattern: 'uni', num: 0, car: M.car, up: {}, stats: { ...st, vmax: st.vmax * v, acc: st.acc * v, grip: st.grip * v, hp: M.hp * k }, skill: 0.92, aggr: 0.2, mines: 0, slot: 0 }, { ...mySetup(c), slot: 4 }]; }
  const R = rng(c.seed + c.round * 31 + offer.tier * 7), L = offer.duel ? [{ did: 'boss', name: BOSS.name, color: BOSS.color, color2: '#ffb000', pattern: 'rivets', num: 0, car: BOSS_CAR, up: { engine: 2 + c.level, tires: 2 + c.level, armor: Math.min(4, c.level), gun: 3 }, stats: carStats(BOSS_CAR, { engine: c.level, tires: c.level, armor: c.level, gun: 3 }), skill: 1, aggr: 1, mines: 6, spikes: true }] : offer.rivals.map((id, i) => rivalSetup(id, offer.tier, c, i, R));
  L.push(mySetup(c)); const G = L.map((e, i) => ({ ...e, slot: i })); return nu ? G : engager(c, offer, G);
}
// Les rivaux ménagent un peu les débutants.
export const heatOf = (c, o) => (o.duel ? 1 : clamp({ 1: 0.32, 2: 0.6, 3: 0.8 }[o.tier] + (o.boss ? 0.3 : c.round * 0.025) + c.level * 0.2, 0, 1));
// Réglages de la course elle-même, monstres compris
export const reglages = (o) => (o.boss ? { bonus: true, rubber: 0, rules: { goal: 'boss', boss: { tours: o.laps } } } : {});
// Piste vivante, au choix du joueur : heure, ciel et piste changent, la prime monte. Rien d'autre ne bouge.
export const VIF = 0.3;
export const vifDe = (c, o) => (c.vif && !o.duel && !o.boss ? tirage(c.seed + c.round * 31 + o.tier) : null);
export const duelOffer = () => ({ duel: true, tier: 3, track: 'bastion', reverse: false, laps: 5, rivals: ['boss'], contract: null });

// Applique le résultat d'une course ; renvoie le détail des gains.
export function applyResult(c, offer, race) {
  const T = TIERS[offer.tier], me = race.player, won = offer.boss ? !!race.rules?.done?.win && !me.dead : me.pos === 1 && !me.dead, place = offer.boss ? (won ? 1 : 2) : me.pos, out = { place, dead: me.dead, lines: [], pts: 0, total: 0, won };
  const add = (label, v) => { if (v) { out.lines.push([label, v]); out.total += v; } };
  if (offer.duel) { if (won) add('Bourse du champion', 60000 + 40000 * c.level); }
  else if (!offer.boss) { if (!me.dead) { add(`Prime de ${place === 1 ? 'victoire' : place + 'e place'}`, T.prize[place - 1] || 0); if (offer.vif) add('Piste vivante', Math.round(((T.prize[place - 1] || 0) * VIF) / 10) * 10); out.pts = T.pts[place - 1] || 0; } add(`Démolitions (${me.kills})`, me.kills * T.kill); }
  add('Billets ramassés', me.cash);
  if (offer.contract) { out.contract = { ...offer.contract, ok: contractDone(offer.contract, me, race) }; if (out.contract.ok) add('Contrat rempli', offer.contract.pay); }
  solder(c, offer, race, out, add);
  c.cash = Math.max(0, c.cash + out.total); c.pts += out.pts; c.health = me.dead ? 0 : clamp(me.hp / me.hpMax, 0, 1); ranger(c, c.items.arme || 'mine', race.triche?.munitions ? race.triche.m0 : me.mines); c.items = { ...c.items, spikes: false, fuel: false, kit: false };
  c.stats.races++; c.stats.kills += me.kills; c.stats.earned += Math.max(0, out.total); if (won) c.stats.wins++; if (me.dead) c.stats.wrecked++;
  const bk = offer.track + (offer.reverse ? '-inv' : ''); if (me.bestLap < Infinity && (!c.best[bk] || me.bestLap < c.best[bk])) { c.best[bk] = me.bestLap; out.record = me.bestLap; }
  // les autres pilotes marquent aussi, sur la piste ou ailleurs
  const R = rng(c.seed + c.round * 101); for (const d of DRIVERS) { const k = race.cars.find((q) => q.did === d.id); if (k) c.rivals[d.id] += k.dead ? 0 : Math.round((T.pts[k.pos - 1] || 0) * 0.7); else if (R() < 0.55) c.rivals[d.id] += R.int(0, Math.round(1 + d.skill * 3)); }
  if (offer.duel && won) { c.champion = c.level + 1; out.champion = true; }
  c.round++; c.t = Date.now(); return out;
}
// Nouvelle saison après le titre : rivaux remis à niveau, voiture conservée.
export function nextSeason(c) { c.level = c.champion; const top = Math.max(...Object.values(c.rivals)); for (const d of DRIVERS) c.rivals[d.id] = Math.round(d.pts * PTS * (1 + 0.15 * c.level)); c.pts = Math.round(c.pts * 0.25 * Math.min(1, 160 / Math.max(top, 1))); c.t = Date.now(); }

// --- achats -----------------------------------------------------------------
export function buyUpgrade(c, k) { const l = c.up[k]; if (l >= UPGRADES[k].max) return false; const p = upgradePrice(carById(c.car), k, l); if (c.cash < p) return false; c.cash -= p; c.up[k]++; c.t = Date.now(); return true; }
export const tradeIn = (c) => Math.max(0, carValue(carById(c.car), c.up) - Math.round(repairCost(c) * 0.5));
export function buyCar(c, id) { const car = carById(id), p = car.price - tradeIn(c); if (id === c.car || c.cash < p) return false; c.cash -= p; c.car = id; c.up = { engine: 0, tires: 0, armor: 0, gun: 0 }; c.health = 1; c.t = Date.now(); return true; }
export function repair(c, part = 1) { const full = repairCost(c); if (!full) return false; const want = Math.min(full * part, c.cash); if (want <= 0) return false; c.health = clamp(c.health + (1 - c.health) * (want / full), 0, 1); if (c.health > 0.995) c.health = 1; c.cash -= Math.round(want); c.t = Date.now(); return true; }
export function buyItem(c, k) { const p = itemPrice(k, carById(c.car)), a = ARMOIRE[k]; if (c.cash < p || (a ? charges(c, k) >= 8 : c.items[k])) return false; c.cash -= p; if (a) { ranger(c, k, charges(c, k) + a[1]); c.items.arme = k; } else c.items[k] = true; c.t = Date.now(); return true; }
