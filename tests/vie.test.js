// La piste vivante : heures, ciels, usure du sol, éboulements, trous, portes, train, et les réglages qui les commandent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race } from '../js/sim.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { TRACKS } from '../js/data/tracks.js';
import { placeById } from '../js/data/places.js';
import { DRIVERS } from '../js/data/drivers.js';
import { racerById, raceStats } from '../js/data/race.js';
import { HEURES, CIELS, PISTES, QUOI, ciel, decor, dire, lieu, portes, signe, tirage, vivant, voieFerree } from '../js/vie.js';
import { cleanMix, defMix, dailyMix, randomMix, buildMix, tell, nameMix, mixPrize } from '../js/mix.js';
import * as M from '../js/modes.js';
import * as C from '../js/career.js';

const H = 1 / 120, me = { name: 'Moi', color: '#ff0000', color2: '#ffffff', pattern: 'uni', num: 7 }, cache = {}, piste = (id) => (cache[id] ||= (placeById(id).big ? buildBig : buildTrack)(placeById(id), {}));
const engager = (car, big, n) => DRIVERS.slice(0, n).map((d, i) => ({ did: d.id, name: d.name, color: d.color, car: racerById(car), up: {}, stats: raceStats(racerById(car), {}, big), skill: d.skill, aggr: d.aggr * 0.5, slot: i, isPlayer: i === 2, mines: 0 }));
const course = (id, vie, { car = 'gtita', laps = 3, n = 5, seed = 7, ...x } = {}) => { const T = piste(id), r = new Race(T, engager(car, !!T.big, n), { mode: 'course', laps, seed, countdown: 0, vie: vie && { seed, ...vie }, ...x }); r.player.auto = true; return r; };
const rouler = (r, s = 400, stop = () => false) => { const ev = {}; for (let i = 0; i < s * 120 && !r.over && !stop(ev); i++) { r.step(H); for (const e of r.events) (ev[e.type] ||= []).push({ ...e, t: r.time }); r.events.length = 0; } return ev; };

test('sans réglage, rien ne change', () => {
  assert.equal(vivant({ heure: 'lieu', ciel: 'sec', piste: 0 }, 1), undefined); assert.equal(vivant({}, 1), undefined); assert.equal(decor(undefined, false), null); assert.equal(signe(null), '');
  const m = cleanMix(defMix()); assert.equal(buildMix(m, false, me, 3).opts.vie, undefined); assert.ok(!M.mixKey(m).includes('lieu')); assert.equal(M.mixKey({ ...m, heure: undefined, piste: undefined }), M.mixKey(m));
  const r = course('port', undefined, { laps: 1 }); assert.equal(r.vie, undefined); assert.equal(r.blocs, undefined);
});
test('chaque lieu a son ciel, ses chutes et ses mots', () => {
  for (const t of TRACKS) { const l = lieu(t); assert.ok(QUOI[l.chute] && QUOI[l.coulee], t.id); assert.ok(ciel('tempete', t)[0].length > 3 && ciel('tempete', t)[1].length > 10); } for (const id of ['spa', 'suede', 'dunes', 'monaco', 'lac']) assert.ok(QUOI[lieu(placeById(id)).chute], id);
  assert.equal(ciel('tempete', placeById('col'))[0], 'Blizzard'); assert.equal(ciel('tempete', placeById('epaves'))[0], 'Tempête de sable'); assert.equal(ciel('tempete', placeById('port'))[0], 'Orage');
});
test('la voie ferrée coupe la piste franchement et laisse le départ tranquille', () => {
  let n = 0; for (const t of TRACKS) { const T = piste(t.id), v = voieFerree(T); if (!v) continue; n++; assert.ok(v.X.length >= 2 && v.X.length <= 4, t.id); for (const x of v.X) { const s = x.i * T.ds; assert.ok(s > 40 && s < T.len - 60, t.id); assert.ok(Math.abs(T.tx[x.i] * v.dy - T.ty[x.i] * v.dx) > 0.75, t.id); } } assert.ok(n >= 10); assert.equal(voieFerree(piste('spa')), null);
  assert.ok(portes(piste('port')).length >= 2); const r = course('bois', { piste: 2, train: false }); assert.equal(r.vie.voie, null);
});
test('ce qui tombe laisse toujours un passage, et prévient avant', () => {
  for (const id of ['port', 'carriere', 'epaves', 'raffinerie']) for (const seed of [1, 2]) {
    const r = course(id, { piste: 2 }, { seed }), T = r.track, ev = rouler(r); assert.ok(r.over, id); assert.ok((ev.evt || []).length >= 2, id); for (const c of r.racers) assert.ok(Number.isFinite(c.x + c.y + c.vf), id);
    for (const e of ev.evt) { if (e.ev.libre) continue; const a = ev.alerte.find((q) => q.ev === e.ev); assert.ok(a && e.t - a.t >= 0.35, `${id} ${e.ev.type}`); if (['chute', 'trou'].includes(e.ev.genre)) { assert.ok(e.t - a.t >= 1.2, e.ev.type); assert.ok(e.ev.o1 + T.hw[e.ev.i] >= 3.9, `${id} ${e.ev.type}`); } }
  }
});
test('même graine, même course ; autre graine, autre histoire', () => {
  const f = (seed) => { const r = course('carriere', { piste: 2, ciel: 'averses' }, { seed, laps: 2 }); rouler(r); return [r.player.finishTime, r.vie.evts.map((e) => e.type + e.i).join()].join('|'); }; assert.equal(f(4), f(4)); assert.notEqual(f(4), f(5));
});
test('le train passe, on l\'attend, et il ne pardonne pas', () => {
  let trains = 0, chocs = 0; for (const seed of [1, 2, 3]) { const ev = rouler(course('bois', { piste: 2 }, { seed, laps: 4 })); trains += (ev.train || []).length; chocs += (ev.crash || []).filter((e) => e.train).length; } assert.ok(trains >= 6, `${trains} trains`); assert.ok(chocs <= trains, `${chocs} chocs pour ${trains} trains`);
  const r = course('bois', { piste: 2 }, { mode: 'combat' }), p = r.player; const T = r.track, X = r.vie.voie.X, sur = () => r.vie.train.B?.map((b) => [b, X.find((x) => Math.hypot(T.px[x.i] - b.x, T.py[x.i] - b.y) < 2)]).find((q) => q[1]); rouler(r, 60, sur); r.pickups = []; p.hp = p.hpMax; const [b, x] = sur(), hp = p.hp, n = p.trains || 0; p.x = p.px = b.x; p.y = p.py = b.y; p.i = x.i; for (let i = 0; i < 20; i++) r.step(H); assert.ok(p.trains > n && p.hp < hp && Math.hypot(p.vx, p.vy) > 4, `${p.trains} ${p.hp}/${hp} ${Math.hypot(p.vx, p.vy)}`);
});
test('on tombe dans le trou, on en ressort devant', () => {
  let vu = 0; for (const seed of [3, 4, 5, 6]) { const r = course('taille', { piste: 2 }, { seed }), p = r.player; rouler(r, 300, () => r.vie.trous.length); const e = r.vie.trous[0]; if (!e) continue; vu++; const lap = p.lap; p.x = p.px = e.x; p.y = p.py = e.y; p.i = e.i; p.z = 0; p.air = false; p.prog = p.lap * r.track.len + e.i * r.track.ds; const ev = rouler(r, 2.4); assert.ok((ev.tombe || []).some((q) => q.car === p)); assert.equal(p.trou, 0); assert.ok(p.z > -0.1 && p.lap - lap <= 1); assert.ok(r.track.roadAt(p.x, p.y) < 0 || Math.abs(r.track.offsetAt(p.i, p.x, p.y)) < r.track.hw[p.i] + 1); } assert.ok(vu >= 1);
});
test('le détonateur : des rochers devant un rival, sans tout casser', () => {
  const r = course('port', { piste: 2 }, { mode: 'combat' }); rouler(r, 12); const n = r.things.length, dev = r.vie.pieger(r.player), L = r.things.slice(n); assert.ok(dev && dev !== r.player); assert.equal(L.length, 4); for (const q of L) assert.ok(q.fall > 1 && q.mort > r.time && q.deg < 0.5); rouler(r, 45); assert.ok(L.every((q) => q.gone || !r.things.includes(q)));
});
test('une coulée recouvre la chaussée sans laisser de rayures', () => {
  let vu = 0; for (const [id, seed] of [['raffinerie', 5], ['carriere', 4], ['col', 4], ['brands', 2], ['brands', 3], ['brands', 4]]) { const r = course(id, { piste: 2 }, { seed, laps: 5, n: 3 }), T = r.track, v = r.vie, e = v.evts.find((q) => q.genre === 'coulee'); if (!e) continue; r.player.auto = true; rouler(r, 300, () => e.etat === 2 && e.t > 5.5); if (e.etat !== 2) continue; vu++; let trous = 0, n = 0; const L = e.len / 2 - 14 > 2 ? e.len / 2 - 14 : 2; for (let u = -L; u <= L; u += 0.5) for (let o = -T.hw[e.i] + 1; o <= T.hw[e.i] - 1; o += 0.5) { const s = e.i * T.ds + u, i = ((Math.round(s / T.ds) % T.n) + T.n) % T.n, p = T.at(s, o), k = v.ou(i, p.x, p.y); if (k < 0) continue; n++; if (v.cou[k] < 0.15) trous++; } assert.ok(trous < n * 0.04, `${id} ${seed} : ${trous} vides sur ${n}`); } assert.ok(vu >= 3, `${vu}`);
});
test('la pluie mouille, la trajectoire sèche d\'abord', () => {
  const r = course('port', { ciel: 'averses', piste: 1 }, { laps: 8 }), v = r.vie, S = v.sky; assert.ok(S.length >= 1); let max = 0; rouler(r, 400, () => { max = Math.max(max, r.wet); return r.time > S[0][1] + 9; }); assert.ok(max > 0.4, `${max}`); let a = 0, b = 0, n = 0; const T = r.track; for (let i = 0; i < T.n; i += 3) { const at = (o) => v.eaux[v.ou(i, T.px[i] - T.ty[i] * o, T.py[i] + T.tx[i] * o)]; a += at(T.line[i]); b += Math.max(at(T.hw[i] - 1), at(1 - T.hw[i])); n++; } assert.ok(a < b * 0.9, `${a / n} ${b / n}`);
  const w = course('port', { ciel: 'averses' }); assert.equal(w.vie.prevision()[1], 'pluie'); assert.ok(w.vie.prevision()[0] > 3);
});
test('l\'heure avance avec la course', () => {
  for (const [k, a, b] of [['soir', 16.5, 22.6], ['aube', 4.2, 10.5]]) { const r = course('neon', { heure: k }, { laps: 2, n: 3 }); assert.ok(Math.abs(r.vie.heure - a) < 0.3, k); let h = r.vie.heure, ok = true; rouler(r, 300, () => { ok &&= r.vie.heure >= h - 1e-6; h = r.vie.heure; return false; }); assert.ok(ok && Math.abs(h - b) < 0.4, `${k} ${h}`); }
  assert.equal(decor({ heure: 'soir', piste: 2 }, false).voie, true); assert.equal(decor({ heure: 'soir', piste: 2 }, true).voie, false); assert.equal(decor({ piste: 2, train: false }, false).voie, false); assert.notEqual(signe(decor({ heure: 'soir' })), signe(decor({ heure: 'aube' })));
});
test('la gomme se dépose et les ornières se creusent', () => { const r = course('etang', { piste: 1 }, { laps: 4 }); rouler(r); assert.equal(r.vie.evts.length, 0); assert.ok(Math.max(...r.vie.use) > 0.35); for (const c of r.racers) assert.ok(c.finished || c.dead); });
test('grands circuits, rallye et endurance vivent aussi', () => {
  for (const [id, car, laps] of [['brands', 'mono', 3], ['galles', 'wrc', 1], ['dunes', 'raid4', 1]]) { const r = course(id, { piste: 2, ciel: 'tempete', heure: 'soir' }, { car, laps, n: 4 }), ev = rouler(r, 700); assert.ok(r.player.finished || r.player.dead, id); assert.ok((ev.evt || []).length >= 1, id); assert.equal(r.vie.voie, null); }
  const e = course('brands', { heure: 'cycle', piste: 1 }, { car: 'hyper', laps: 5, n: 4, endurance: { weather: 'variable', seed: 7, tyre: 'medium', fuel: 1 } }); rouler(e, 900); assert.ok(e.player.finished); assert.ok(e.vie.f > 0.95);
});
test('les nouveaux réglages d\'une partie se nettoient', () => {
  const c = (o) => cleanMix({ ...defMix(), ...o }); assert.equal(c({ heure: 'soir', nuit: true }).nuit, false); assert.equal(c({ nuit: true }).nuit, true); assert.equal(c({ heure: 'midi' }).heure, 'lieu'); assert.equal(c({ piste: 9 }).piste, 2); assert.equal(c({ piste: 'x' }).piste, 0); assert.equal(c({ goal: 'derby', place: 'cuve', piste: 2 }).piste, 1); assert.equal(c({ goal: 'jetons', place: 'docks', piste: 2 }).piste, 1);
  const m = c({ heure: 'soir', meteo: 'tempete', piste: 2, place: 'col' }), B = buildMix(m, false, me, 4); assert.deepEqual(B.opts.vie, { heure: 'soir', ciel: 'tempete', piste: 2, seed: 4 }); assert.ok(tell(m).includes('Blizzard') && tell(m).includes(HEURES.soir) && tell(m).includes('Piste vivante')); assert.ok(nameMix(m).includes('tempête')); assert.notEqual(M.mixKey(m), M.mixKey(c({ place: 'col', meteo: 'tempete' }))); assert.equal(buildMix(c({ ...m, goal: 'survie', vmin: true }), false, me, 4).opts.vie.train, false);
  const res = { player: { pos: 1 }, time: 100, rules: null }; assert.ok(mixPrize(m, res) > mixPrize({ ...m, piste: 0 }, res)); let v = 0; for (let s = 1; s < 60; s++) { const q = randomMix(s * 77); if (q.piste || q.heure !== 'lieu') v++; const o = randomMix(s * 77, { vif: false }); assert.equal(o.piste, 0); assert.equal(o.heure, 'lieu'); assert.deepEqual({ ...q, heure: 0, piste: 0, meteo: 0, nuit: 0 }, { ...o, heure: 0, piste: 0, meteo: 0, nuit: 0 }); } assert.ok(v > 20);
});
test('le défi du jour ne change pas après coup', () => { for (const k of ['2026-12-20', '2026-12-26', '2026-12-29']) { const m = dailyMix(k); assert.equal(m.piste, 0); assert.equal(m.heure, 'lieu'); assert.ok(['sec', 'pluie', 'verglas'].includes(m.meteo)); } const L = Array.from({ length: 20 }, (_, i) => dailyMix(`2027-01-${String(i + 1).padStart(2, '0')}`)); assert.ok(L.some((m) => m.piste) && L.some((m) => m.heure !== 'lieu')); });
test('carrière : la piste vivante est un choix, payé, et rien d\'autre ne bouge', () => {
  const c = C.newCareer({ name: 'Jo' }), O = C.offers(c); assert.equal(C.vifDe(c, O[0]), null); c.vif = true; assert.deepEqual(C.offers(c), O); assert.ok(C.vifDe(c, O[0]).piste >= 1); assert.equal(C.vifDe(c, C.duelOffer()), null); assert.deepEqual(C.vifDe(c, O[1]), C.vifDe(c, O[1])); assert.equal(C.sanitize(JSON.parse(JSON.stringify(c))).vif, true);
  const fin = (o) => { const k = C.newCareer({ name: 'Jo', seed: 5 }); return C.applyResult(k, o, { player: { pos: 1, dead: false, kills: 0, cash: 0, hp: 1, hpMax: 1, mines: 0, bestLap: 30 }, cars: [] }); }, a = fin({ ...O[0], contract: null }), b = fin({ ...O[0], contract: null, vif: true }); assert.equal(b.pts, a.pts); assert.equal(b.total - a.total, Math.round(C.TIERS[1].prize[0] * C.VIF / 10) * 10);
});
test('championnat : des conditions différentes à chaque manche, annoncées et tenues', () => { const L = Array.from({ length: 24 }, (_, i) => tirage(M.seedOf(99, i))); assert.deepEqual(L[3], tirage(M.seedOf(99, 3))); assert.ok(new Set(L.map((x) => x.heure)).size >= 3 && new Set(L.map((x) => x.weather)).size >= 4); for (const x of L) { assert.ok(x.heure === 'nuit' || HEURES[x.heure]); assert.ok(CIELS[x.weather] || ['sec', 'pluie'].includes(x.weather)); assert.ok(PISTES[x.piste]); assert.ok(dire(x, placeById('spa')).length >= 1); } });
