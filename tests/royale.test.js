// La vraie Ferraille Royale : le saut, les caisses, le blindage, le cercle, la casse, le colis, la fin, et ce qui se garde.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race } from '../js/sim.js';
import { buildMonde } from '../js/monde.js';
import { pose } from '../js/balade.js';
import { ARMS } from '../js/arms.js';
import { plateauR, ficheR, cleanRoyale, cleanRoyales, joindreR, noterR } from '../js/royale.js';
import { CERCLES, ARMES_R, COLIS_R, NB_R, RYTHMES, SAUTS_R, defRoyale, cleRoyale } from '../js/data/royale.js';
import { sanitizePro } from '../js/modes.js';
import { mergePro } from '../js/save.js';

const T = buildMonde(), H = 1 / 120, moi = { name: 'Moi', color: '#d9280f', color2: '#ffffff', num: 9, pattern: 'uni' };
function monter(x = {}, seed = 3) { const j = cleanRoyale({ ...defRoyale(), ...x }), E = plateauR(j, moi, seed), r = new Race(T, E, { mode: 'jeu', unarmed: false, special: true, countdown: 0, seed, rubber: 0, balade: { monde: ficheR(), royale: { ...j, seed } } }); return { r, P: r.player, K: r.rules, j }; }
const rouler = (r, s, fin = () => false) => { const V = []; for (let i = 0; i < s * 120; i++) { r.step(H); for (const e of r.events) V.push(e); r.events.length = 0; if (fin(V)) break; } return V; };
const poser = (c, i) => { c.guide = null; c.para = false; pose(c, T, T.px[i], T.py[i], Math.atan2(T.ty[i], T.tx[i]), 0, i); };
// tout le monde au sol et immobile, loin de tout
const calme = (r, K) => { r.racers.forEach((c, k) => { poser(c, K.point((x, y) => Math.hypot(x - 2000, y - 1200) < 900 && r.racers.every((o, q) => q >= k || Math.hypot(o.x - x, o.y - y) > 60))); c.brain = (q, a) => { a.ctl.gas = a.ctl.steer = 0; a.ctl.brake = 1; a.ctl.fire = a.ctl.mine = false; }; c.auto = true; }); r.pickups.forEach((p) => { p.on = false; p.t = 1e9; }); K.saut = false; };

test('les réglages, et trente pilotes tous différents', () => {
  for (const n of NB_R) { const L = plateauR(cleanRoyale({ n }), moi, 11); assert.equal(L.length, n); assert.equal(new Set(L.map((e) => e.name)).size, n); assert.ok(L.every((e) => e.arme === null && !e.mines)); }
  assert.deepEqual(cleanRoyale({ car: 'zzz', n: 99, rythme: 'x', saut: 'lune', lvl: 7 }), defRoyale()); assert.deepEqual(cleanRoyale(null), defRoyale()); for (const k of [...Object.keys(ARMES_R), ...Object.keys(COLIS_R)]) assert.ok(ARMS[k], k);
});

test('le saut : on tombe où on veut, et chacun sur la terre ferme', () => {
  const { r, P, K } = monter({ saut: 'desert' }); assert.ok(r.racers.every((c) => c.para && c.z > 50 && !c.ammo && !c.mines)); assert.equal(T.region(P.x, P.y), 'desert'); const [x0, y0, a0] = [P.x, P.y, P.a]; P.ctl.gas = 1; P.ctl.steer = 0; rouler(r, 4); const u = (P.x - x0) * Math.cos(a0) + (P.y - y0) * Math.sin(a0); assert.ok(u > 70, 'les gaz portent loin');
  P.ctl.gas = 0; P.ctl.steer = 1; rouler(r, 1); assert.ok(Math.abs(P.a - a0) > 0.5); P.ctl.steer = 0; const V = rouler(r, 9, () => !K.saut); assert.ok(!K.saut); assert.ok(V.some((e) => e.type === 'posee')); assert.ok(r.racers.every((c) => !c.para && Math.abs(c.z) < 2 && (T.terre(c.x, c.y) > 0 || c === P))); assert.ok(r.time < 12);
});

test('une caisse ne sert qu\'une fois ; l\'arme, puis des charges, puis du blindage', () => {
  const { r, P, K } = monter(); calme(r, K); const met = (kind, x = {}) => { const p = K.caisse(kind, P.x, P.y, P.i, x); r.pickups.push(p); rouler(r, 0.1); assert.ok(!p.on, kind); assert.ok(p.t > 1e6); return p; }; assert.ok(r.pickups.length > 200);
  met('boite', { a: 'missile' }); assert.equal(P.arme, 'missile'); assert.equal(P.mines, ARMES_R.missile[1]); met('boite', { a: 'huile' }); assert.equal(P.arme, 'missile'); assert.equal(P.mines, ARMES_R.missile[1] + 2); met('ammo'); assert.equal(P.ammo, 40); met('blindage'); assert.equal(P.bl, 50); met('blindage'); met('blindage'); assert.equal(P.bl, 100);
  const h = P.hp; r.damage(P, 30, r.racers[1], 'balle'); const sans = h - P.hp; P.bl = 0; const h2 = P.hp; r.damage(P, 30, r.racers[1], 'balle'); assert.ok(sans > 0 && sans < (h2 - P.hp) * 0.4, 'le blindage prend les deux tiers');
});

test('les cercles : chacun dans le précédent, et la rouille mord de plus en plus', () => {
  const { r, P, K } = monter({ rythme: 'court' }, 8); calme(r, K); for (const c of r.racers) c.invincible = true; let av = { x: K.z.x, y: K.z.y, r: K.z.r }, n = 0; const mal = []; for (let i = 0; i < CERCLES.length; i++) { const z = K.z; assert.equal(z.k, i); assert.ok(Math.hypot(z.x1 - av.x, z.y1 - av.y) + z.r1 <= av.r + 1); assert.ok(T.terre(z.x1, z.y1) > 0); rouler(r, 200, () => K.z.st === 'ferme'); mal.push(K.z.mal); rouler(r, 200, () => K.z.k > i || K.z.st === 'clos'); av = { x: z.x, y: z.y, r: z.r }; n++; if (K.z.st === 'clos') break; }
  assert.equal(n, 6); assert.equal(K.z.st, 'clos'); assert.ok(K.z.r < 1); assert.ok(mal.every((m, i) => !i || m > mal[i - 1])); assert.ok(r.time > 150 && r.time < 300, `${r.time}`); void P;
});

test('dehors, on rouille ; dedans, non ; et la rouille peut casser une voiture', () => {
  const { r, P, K } = monter(); calme(r, K); const z = K.z; Object.assign(z, { x: P.x, y: P.y, r: 200, r0: 200, x0: P.x, y0: P.y, st: 'attente', t: 99, mal: 0.03 }); const A = r.racers.filter((c) => c !== P && Math.hypot(c.x - P.x, c.y - P.y) > 220)[0]; const V = rouler(r, 4); assert.equal(P.hp, P.hpMax); assert.ok(A.hp < A.hpMax * 0.93); assert.ok(A.rouille && !P.rouille);
  const n = K.vivants; A.hp = 1; V.push(...rouler(r, 2)); assert.ok(A.dead); const e = V.find((q) => q.type === 'elimR' && q.car === A); assert.ok(e.rouille && !e.by); assert.equal(K.vivants, n - 1); assert.equal(A.rang, n);
  Object.assign(z, { x: P.x + 900, x0: P.x + 900 }); const W = rouler(r, 1); assert.ok(W.some((q) => q.type === 'rouille' && q.on)); assert.ok(K.dehors > 0 && K.gps && K.route?.length > 3, 'la route de l\'abri');
});

test('une épave laisse son arme, et celui qui l\'a cassée compte une voiture', () => {
  const { r, P, K } = monter(); calme(r, K); const A = r.racers[4], n = r.pickups.length; A.arme = 'onde'; A.mines = 2; A.ammo = 60; A.bl = 60; r.damage(A, 9999, P, 'balle'); const V = rouler(r, 0.1); assert.ok(A.dead); assert.equal(P.kills, 1); assert.ok(r.pickups.length >= n + 2); assert.ok(r.pickups.slice(n).some((p) => p.kind === 'boite' && p.a === 'onde')); assert.equal(V.find((e) => e.type === 'elimR').by, P);
});

test('le colis descend dans le prochain abri, et il est bien garni', () => {
  const { r, P, K } = monter(); calme(r, K); K.z.t = 0.01; const V = rouler(r, 0.1); assert.ok(V.some((e) => e.type === 'colisR' && e.k === 'vole')); const c = K.colis; assert.ok(Math.hypot(c.x - K.z.x1, c.y - K.z.y1) < K.z.r1); rouler(r, 14, () => c.pose); assert.ok(c.pose?.big); poser(P, c.i); P.hp = P.hpMax * 0.3; rouler(r, 0.2); assert.ok(COLIS_R[P.arme]); assert.equal(P.ammo, 100); assert.equal(P.bl, 100); assert.ok(P.hp > P.hpMax * 0.6); assert.equal(K.colis, null);
});

test('la dernière qui roule gagne ; et perdre donne sa place', () => {
  const { r, P, K } = monter({ n: 12 }); calme(r, K); for (const c of r.racers) if (c !== P) r.damage(c, 9999, P, 'balle'); const V = rouler(r, 5), f = V.find((e) => e.type === 'royale'); assert.ok(V.some((e) => e.type === 'victoireR')); assert.ok(f.run.win); assert.equal(f.run.pos, 1); assert.equal(f.run.k, 11); assert.equal(f.run.L.length, 12); assert.ok(f.run.L[0].moi); assert.ok(!P.dead); assert.equal(V.filter((e) => e.type === 'royale').length, 1);
  const q = monter({ n: 12 }); calme(q.r, q.K); for (const c of q.r.racers.slice(5)) q.r.damage(c, 9999, q.r.racers[1], 'balle'); rouler(q.r, 0.2); q.r.damage(q.P, 9999, q.r.racers[2], 'balle'); const g = rouler(q.r, 5).find((e) => e.type === 'royale').run; assert.ok(!g.win); assert.equal(g.pos, 5); assert.equal(g.par, q.r.racers[2].name); assert.equal(g.L[4].did, 'me'); assert.equal(g.L.filter((e) => e.vif).length, 4);
});

test('les robots seuls : ils fouillent, se battent, et il n\'en reste qu\'un', { timeout: 60000 }, () => {
  const { r, P, K } = monter({ n: 20, rythme: 'court' }, 21); P.auto = true; P.rb = { t: 0, k: '', p: null, dev: 0, td: 0 }; P.brain = (q, c, dt) => K.robot(c, dt); let pris = 0, par = 0, seuls = 0; rouler(r, 320, (V) => { for (const e of V) { if (e.type === 'pickup') pris++; if (e.type === 'elimR') e.by ? par++ : seuls++; } V.length = 0; return K.vivants <= 1; }); assert.equal(K.vivants, 1); assert.ok(pris > 35, `caisses ${pris}`); assert.ok(par > seuls, `${par} contre ${seuls}`); assert.ok(r.time > 60 && r.time < 300, `${r.time}`); assert.ok(r.cars.every((c) => Number.isFinite(c.x + c.y + c.hp)));
});

test('les records : par réglage, nettoyés, réunis entre deux appareils', () => {
  const j = cleanRoyale({}), R = {}, run = (pos, k) => ({ j, win: pos === 1, pos, k, t: 200, L: [] }), a = noterR(R, run(12, 2)); assert.ok(!a.record && a.prime > 0); const b = noterR(R, run(1, 1)); assert.ok(b.record && b.premiere && b.prime > a.prime); const k = cleRoyale(j); assert.deepEqual(R[k], { n: 2, v: 1, pos: 1, k: 2 }); noterR(R, run(20, 0)); assert.equal(R[k].pos, 1); assert.equal(R[k].n, 3);
  assert.deepEqual(cleanRoyales({ 'r/30/normal/9': { n: 1 }, 'x/30/normal/1': { n: 2 }, ...R }), R); assert.deepEqual(cleanRoyales('x'), {}); assert.deepEqual(joindreR({ [k]: { n: 2, v: 0, pos: 9, k: 5 } }, R)[k], { n: 3, v: 1, pos: 1, k: 5 });
  const p = sanitizePro({ royales: R, t: 5 }), q = sanitizePro({ t: 9 }); assert.deepEqual(mergePro(p, q).royales, R); assert.equal(Object.keys(RYTHMES).length * Object.keys(SAUTS_R).length, 21);
});
