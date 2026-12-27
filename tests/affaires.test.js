// Codes de triche, sponsors, paris, sabotage, usurière et monstres.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/career.js';
import * as A from '../js/affaires.js';
import { taper, CODES, EFFETS, aveugle, cleanCodes, codeDe, engages, tricher, officiel, normal, MAGOT } from '../js/codes.js';
import { newPro, sanitizePro } from '../js/modes.js';
import { REGIONS, MISSIONS, ouverte, dispo } from '../js/missions.js';
import { trackById } from '../js/data/tracks.js';
import { UPGRADES } from '../js/data/cars.js';
import { buildTrack } from '../js/track.js';
import { makeProfile } from '../js/ai.js';
import { Race } from '../js/sim.js';
import { chasseur } from './pilote.js';

const neuf = (x = {}) => { const c = C.newCareer({ name: 'Test' }); c.seed = 4242; return Object.assign(c, x); };
const ctx = (c = neuf()) => ({ c, p: newPro(), o: { codes: [] } });
// course jouée d'avance : il suffit de dire comment elle s'est finie
const jouee = (c, o, { place = 1, dead = false, kills = 0, cash = 0, hp = 1, nitro = 60, shots = 9, best = 30, cars = [] } = {}) => {
  const E = C.entrants(c, o), me = { ...E.find((e) => e.isPlayer), pos: place, dead, kills, cash, hp: hp * 100, hpMax: 100, nitro, shots, bestLap: best, finished: !dead, finishTime: 100, mines: 0, lastHitBy: null }; const L = E.filter((e) => !e.isPlayer && !e.npc).map((e, i) => ({ ...e, bestLap: 31 + i, dead: false, finished: i < place - 1, finishTime: 90 + i, pos: i < place - 1 ? i + 1 : i + 2 })); const ordre = [...L.slice(0, place - 1), me, ...L.slice(place - 1)];
  return { player: me, cars: [...ordre, ...cars], racers: ordre, order: ordre, rules: { done: { win: place === 1 } } };
};
const courir = (c, o, x) => C.applyResult(c, o, jouee(c, o, x));

test('money donne cent mille à chaque saisie, en carrière et au garage', () => {
  const q = ctx(), a = q.c.cash, b = q.p.cash; for (let i = 1; i <= 3; i++) { const r = taper(' MoNeY ', q); assert.ok(r.ok); assert.equal(q.c.cash, a + i * MAGOT); assert.equal(q.p.cash, b + i * MAGOT); }
  const seul = { c: null, p: newPro(), o: { codes: [] } }; assert.ok(taper('argent', seul).ok); assert.equal(seul.p.cash, 6000 + MAGOT); assert.ok(!taper('orage', seul).ok, 'sans carrière, pas de voiture de carrière');
});
test('les codes : voitures, améliorations, soute, classement, laissez-passer', () => {
  const q = ctx(); assert.ok(taper('léviathan', q).ok); assert.equal(q.c.car, 'leviathan'); assert.ok(!taper('leviathan', q).ok); assert.ok(taper('tuning', q).ok); for (const k in UPGRADES) assert.equal(q.c.up[k], UPGRADES[k].max);
  q.c.health = 0.2; assert.ok(taper('répare', q).ok); assert.equal(q.c.health, 1); taper('arsenal', q); assert.equal(C.charges(q.c, 'missile'), 8); assert.equal(C.charges(q.c, 'mine'), 8); assert.ok(q.c.items.kit);
  assert.ok(!C.canDuel(q.c)); taper('champion', q); assert.equal(C.rankOf(q.c), 1); assert.ok(C.canDuel(q.c)); assert.ok(!C.offers(q.c).some((o) => o.locked));
  assert.ok(REGIONS.some((r) => !ouverte(q.p, r.id))); taper('carte', q); assert.ok(REGIONS.every((r) => ouverte(q.p, r.id)) && MISSIONS.every((m) => dispo(q.p, m))); assert.ok(sanitizePro(JSON.parse(JSON.stringify(q.p))).passe);
  taper('boss', q); for (const t of [1, 2, 3]) assert.ok(A.cleMonstre(q.c, t).ouvert); assert.ok(!taper('nimportequoi', q).ok); assert.ok(!taper('', q).ok); assert.ok(C.sanitize(JSON.parse(JSON.stringify(q.c))));
});
test('les effets s\'allument, se cumulent et se coupent', () => {
  const q = ctx(); for (const k in EFFETS) { assert.ok(taper(k, q).ok); assert.ok(q.o.codes.includes(k)); } taper('nitro', q); assert.ok(!q.o.codes.includes('nitro')); taper('normal', q); assert.deepEqual(q.o.codes, []); assert.deepEqual(cleanCodes(['nitro', 'faux', 'nitro', 3]), ['nitro']); assert.deepEqual(cleanCodes('x'), []);
  const mots = CODES.flatMap((k) => [k.mot, ...(k.alias || [])]); assert.equal(new Set(mots).size, mots.length, 'aucun mot en double'); for (const m of mots) { assert.equal(normal(m), m); assert.ok(codeDe(m)); }
  let b = '', vu = null; for (const ch of 'xxmoney') { [b, vu] = aveugle(b, ch); } assert.equal(vu, 'money'); assert.equal(b, ''); assert.ok(officiel({ kind: 'tt' }) && officiel({ kind: 'jeu', jeu: { jeu: 'adresse' } }) && !officiel({ kind: 'career' }) && !officiel({ kind: 'mix' }));
});
test('en course, les effets font ce qu\'ils disent', () => {
  const c = neuf(), o = C.offers(c)[0], T = buildTrack(trackById(o.track), {}), tour = (E) => { const r = new Race(T, engages(C.entrants(c, o), E), { seed: 3, laps: 2 }); tricher(r, E); return r; }, r = tour(['invincible', 'nitro', 'munitions', 'mini']), P = r.player;
  P.ctl.gas = 1; P.ctl.fire = P.ctl.turbo = true; for (let i = 0; i < 120 * 10; i++) { P.ctl.steer = 0; r.step(1 / 120); r.events.length = 0; } assert.equal(P.nitro, 100); assert.equal(P.ammo, 100); assert.ok(P.shots > 10); assert.ok(P.mines >= 3); r.damage(P, 9999, null, 'mine'); r.wreck(P); assert.ok(!P.dead && P.hp > 0);
  const rival = r.cars.find((q) => !q.isPlayer); assert.ok(rival.len < rival.car.len * 0.6 && rival.r < rival.car.wid * 0.3); const g = tour(['geant']).player; assert.ok(g.len > g.car.len * 1.4 && g.st.mass > C.mySetup(c).stats.mass * 2.9); assert.equal(tour(['lune']).g, 10); assert.equal(tour([]).triche, null);
  c.items.mines = 2; const s = C.applyResult(c, o, r); assert.ok(s); assert.equal(c.items.mines, 0, 'les charges gratuites ne se gardent pas');
});
test('sans y toucher, la carrière reste la même', () => {
  const c = neuf(), o = C.offers(c)[0]; assert.deepEqual(C.entrants(c, o), C.entrants(c, o, true)); assert.deepEqual(C.reglages(o), {}); const r = courir(c, o, { place: 2 }); assert.deepEqual(r.notes, []); assert.ok(r.lines.every(([, v]) => v > 0)); assert.equal(r.total, r.lines.reduce((s, l) => s + l[1], 0));
  const vieux = { ...neuf(), aff: undefined }; assert.deepEqual(C.sanitize(vieux).aff, A.neuves()); assert.deepEqual(C.sanitize({ ...neuf(), aff: { spo: { id: 'inconnu' }, dette: { du: 'x' }, vic: null, doute: 99, sab: { did: 'x' }, forme: 'x' } }).aff, { ...A.neuves(), doute: 0.6 });
});
test('sponsor : promesses tenues payées, fidélité au bout, rupture après deux manquées', () => {
  const c = neuf(), L = A.offresSponsor(c); assert.equal(new Set(L).size, 3); assert.ok(!A.signer(c, A.SPONSORS.find((s) => !L.includes(s.id)).id)); assert.ok(A.signer(c, L[0])); assert.ok(!A.signer(c, L[1]));
  c.aff.spo = { id: 'podium', reste: 4, ok: 0, ko: 0, verse: 0 }; let tout = 0; for (let i = 0; i < 4; i++) { const r = courir(c, C.offers(c)[0], { place: i === 1 ? 5 : 2 }); assert.equal(r.sponsor.ok, i !== 1); tout += r.lines.filter(([n]) => n.includes('Rondache')).reduce((s, l) => s + l[1], 0); if (i === 3) assert.ok(r.lines.some(([n]) => n.startsWith('Fidélité'))); } assert.equal(c.aff.spo, null); const v = A.primeSponsor('podium', 1); assert.equal(tout, 3 * v + Math.round(1.5 * v / 10) * 10); assert.notDeepEqual(A.offresSponsor(c), L);
  c.aff.spo = { id: 'podium', reste: 4, ok: 0, ko: 0, verse: 0 }; courir(c, C.offers(c)[0], { place: 6 }); assert.ok(c.aff.spo); const r = courir(c, C.offers(c)[0], { dead: true }); assert.equal(c.aff.spo, null); assert.match(r.notes[0], /rompt/);
  for (const s of A.SPONSORS) for (const t of [1, 2, 3]) { assert.ok(s.txt(t).length > 5); const o = { ...C.offers(c)[0], tier: t }, bon = jouee(c, o, { place: 1, kills: s.id === 'casse' ? 1 : 0, cash: 1e6, nitro: 90, shots: 0, best: 20 }), nul = jouee(c, o, { place: 6, kills: s.id === 'douceur' ? 1 : 0, hp: 0.1, nitro: 5, shots: 50, best: 99 }); assert.ok(s.ok(bon.player, bon, t), s.id); assert.ok(!s.ok(nul.player, nul, t), s.id); }
});
test('paris : cotes cohérentes, mise plafonnée, gain et perte exacts', () => {
  const c = neuf({ cash: 5000 }), o = C.offers(c)[0], L = C.entrants(c, o, true), Q = A.cotes(c, 1, L); assert.equal(Q.length, 6); assert.ok(Math.abs(Q.reduce((s, q) => s + q.p, 0) - 1) < 1e-9); const riv = Q.filter((q) => !q.moi); for (let i = 1; i < riv.length; i++) assert.ok(riv[i].cote >= riv[i - 1].cote);
  assert.equal(A.plafond(c, 1), 900); assert.equal(A.parier(c, 1, L, 'me', 5000), null); assert.equal(A.parier(c, 1, L, 'personne', 100), null); const moi = A.parier(c, 1, L, 'me', 500); assert.equal(moi.mise, 500);
  const a = c.cash, r = courir(c, { ...o, pari: moi }, { place: 1 }); assert.ok(r.pari.ok); assert.ok(r.lines.some(([n, v]) => n.startsWith('Pari gagné') && v === Math.round(500 * (moi.cote - 1) / 10) * 10)); assert.equal(c.cash, a + r.total); const b = c.cash, o2 = C.offers(c)[0], p2 = A.parier(c, 1, C.entrants(c, o2, true), 'me', 900), s = courir(c, { ...o2, pari: p2 }, { dead: true }); assert.ok(!s.pari.ok); assert.equal(c.cash, Math.max(0, b + s.total)); assert.ok(s.lines.some(([n, v]) => n === 'Pari perdu' && v === -900));
  // plus on gagne, moins on rapporte
  const d = neuf({ cash: 9000 }), cote = () => { const e = C.offers(d)[0]; return A.cotes(d, 1, C.entrants(d, e, true)).find((q) => q.moi).cote; }; d.aff.forme = Array(6).fill({ t: 1, p: 6 }); const haut = cote(); d.aff.forme = Array(6).fill({ t: 1, p: 1 }); assert.ok(cote() < haut); assert.ok(cote() >= 1.1);
});
test('sabotage : le rival baisse, ou l\'amende tombe', () => {
  let pris = 0, n = 0; for (let k = 0; k < 400; k++) { const c = neuf({ seed: 1000 + k * 37, cash: 4000 }), o = C.offers(c)[0], did = o.rivals[2]; assert.ok(!A.saboter(c, o, 'me')); assert.ok(A.saboter(c, o, did)); assert.ok(!A.saboter(c, o, o.rivals[1]), 'un seul par course'); assert.equal(c.cash, 4000 - A.prixSabotage(1)); const nu = C.entrants(c, o, true).find((e) => e.did === did), e = C.entrants(c, o).find((q) => q.did === did), s = A.sabotage(c, 1); n++; if (s.pris) { pris++; assert.ok(e.stats.vmax > nu.stats.vmax && e.vendetta); } else assert.ok(e.stats.vmax < nu.stats.vmax * 0.95 && e.health < 0.6); const r = courir(c, o, { place: 1 }); assert.equal(r.lines.some(([q]) => q.startsWith('Amende')), s.pris); assert.equal(A.sabotage(c, 1), null); }
  assert.ok(pris / n > 0.12 && pris / n < 0.25, `pris ${pris}/${n}`); const c = neuf(), r0 = A.risque(c); c.cash = 9000; A.saboter(c, C.offers(c)[0], C.offers(c)[0].rivals[0]); assert.ok(A.risque(c) > r0);
});
test('usurière : prêt, échéance, retard, neveux, solde', () => {
  const c = neuf(), P = A.prets(c); assert.ok(A.emprunter(c, 1)); assert.ok(!A.emprunter(c, 0)); assert.equal(c.cash, 350 + P[1].v); assert.equal(c.aff.dette.du, Math.round(P[1].v * 1.3)); c.cash = 99999; assert.ok(A.rembourser(c)); assert.equal(c.aff.dette, null);
  // remboursement automatique quand la bourse suffit
  A.emprunter(c, 0); for (let i = 0; i < 5; i++) courir(c, C.offers(c)[0], { place: 1 }); assert.equal(c.aff.dette, null);
  // sinon elle se sert, et envoie du monde
  const d = neuf({ cash: 0 }); A.emprunter(d, 2); d.cash = 0; for (let i = 0; i < 5; i++) { assert.equal(A.neveux(d, C.offers(d)[0]), 0); courir(d, C.offers(d)[0], { place: 6 }); d.cash = 0; } assert.ok(d.aff.dette.retard === 1 && d.aff.dette.du > 4160); const o = C.offers(d)[0], E = C.entrants(d, o); assert.equal(E.filter((e) => e.npc === 'neveu').length, 1); const av = d.aff.dette.du, me = {}, r = jouee(d, o, { place: 6 }); r.cars.push({ npc: 'neveu', dead: true, lastHitBy: r.player }); void me; const s = C.applyResult(d, o, r); assert.ok(d.aff.dette.du < av); assert.match(s.notes.join(' '), /casse/); assert.ok(d.cash >= 0);
  assert.equal(A.neveux(d, C.offers(d)[0]), 2); assert.equal(A.neveux(d, A.offreMonstre(1)), 0);
});
test('les neveux courent après toi sans fausser la course', () => {
  const c = neuf(); c.aff.dette = { du: 5000, pris: 3000, reste: 0, retard: 3 }; const o = C.offers(c)[0], T = buildTrack(trackById(o.track), { reverse: o.reverse }), r = new Race(T, C.entrants(c, o), { seed: 5, laps: o.laps, heat: 0.4 }), P = r.player; P.auto = true; P.ai.prof = makeProfile(T, P.st, 0.9); assert.equal(r.racers.length, 6); let pres = 0, n = 0; while (!P.finished && !P.dead && r.time < 160) { r.step(1 / 60); r.events.length = 0; if (r.time > 15) { n++; if (r.cars.some((q) => q.npc && !q.dead && Math.hypot(q.x - P.x, q.y - P.y) < 26)) pres++; } } assert.ok(pres / n > 0.04, `à portée ${(100 * pres / n).toFixed(0)} % du temps`); const v = r.cars.find((q) => q.npc && !q.dead); if (v) { const k = P.kills; r.damage(v, 1e5, P, 'balle'); assert.ok(v.dead); assert.equal(P.kills, k, 'pas de prime de démolition'); }
});
const EQUIPE = { 1: ['mistral', 1], 2: ['taureau', 2], 3: ['orage', 2] };
for (const t of [1, 2, 3]) test(`${A.monstreDe(t).nom} : prenable du bon côté, coriace ailleurs, et il finit par filer`, () => {
  const M = A.monstreDe(t), [car, l] = EQUIPE[t], c = neuf({ car, up: { engine: l, tires: l, armor: l, gun: l } }), o = A.offreMonstre(t), T = buildTrack(trackById(o.track), {}), lance = () => { const r = new Race(T, C.entrants(c, o), { seed: 7, laps: o.laps, ...C.reglages(o) }); r.playerDmg = 0.75; r.player.auto = true; r.player.ai.prof = makeProfile(T, r.player.st, 0.92); return r; };
  const r = lance(), B = r.monstre.B; r.player.brain = chasseur; assert.equal(B.len, M.car.len); let gd = 0; while (!r.rules.done && r.time < 260) { r.step(1 / 90); r.events.length = 0; gd = Math.max(gd, Math.abs(T.offsetAt(B.i, B.x, B.y)) + B.wid / 2 - T.hw[B.i]); } assert.ok(r.rules.done?.win, `battu en ${r.time.toFixed(0)} s, reste ${(B.hp / B.hpMax).toFixed(2)}`); assert.ok(r.time > 28 && r.time < 200); assert.ok(gd < 1.5, `il tient sur la piste (${gd.toFixed(1)})`); assert.equal(r.player.kills, 0);
  const a = c.cash, x = C.applyResult(c, o, r); assert.ok(x.won); assert.ok(x.lines.some(([n, v]) => n === `Tête ${M.de}` && v === 3 * C.TIERS[t].prize[0])); assert.ok(x.pts > 0); assert.ok(c.cash > a); assert.ok(A.cleMonstre(c, t).battu); const y = courir(c, A.offreMonstre(t), { place: 1 }); assert.ok(y.lines.some(([, v]) => v === C.TIERS[t].prize[0])); assert.equal(y.pts, 0);
  // au mauvais endroit, les balles rebondissent ; personne ne l'arrête : il boucle ses tours
  const q = lance(), D = q.monstre.B; q.monstre.ph = 'dur'; const h = D.hp; q.damage(D, 10, q.player, 'balle', D.x + Math.cos(D.a) * 3.9, D.y + Math.sin(D.a) * 3.9); assert.ok(h - D.hp < 2); q.player.brain = (z, k) => { k.ctl.gas = 0; k.ctl.brake = 0; k.ctl.fire = false; }; D.brain = (z, k, dt) => { q.monstre.conduire(k, dt); k.band = 1.1; }; while (!q.rules.done && q.time < 400) { q.step(1 / 60); q.events.length = 0; } assert.ok(q.rules.done && !q.rules.done.win); assert.match(q.rules.done.title, /filé|Épave/);
});
