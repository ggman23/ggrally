// Le confort : vibrations, journal des temps, couleurs lisibles, boutons à sa main.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vibre, LOIN, rythme, duree, echantillon, tout_ou_rien, enTexte, sentir, DITS } from '../js/vibre.js';
import { cleH, lireCle, noter, records, cleanHist, joindreHist, semer, lieuxH, bilanH, bornes, PAR_CLE, TOTAL } from '../js/histoire.js';
import { ecart, matrice, jeuDe, choisirVision, TON } from '../js/vision.js';
import { BOUTONS, cleanTouches, placer, relever, tailler, chevauche, enPaire, PETIT, GRAND } from '../js/touches.js';
import { newPro, sanitizePro, putRecord } from '../js/modes.js';
import { mergePro } from '../js/save.js';
import { TEINTES, teinte } from '../js/plusieurs.js';

const boucle = (v, s, q) => { for (let t = 0; t < s; t += 1 / 60) v.pas(1 / 60, q); };
const compter = (q, s = 6) => { const L = [], v = new Vibre((M) => L.push(M)); boucle(v, s, q); return L; };

test('vibrations : le cœur accélère quand la police approche, et se tait loin d\'elle', () => {
  const loin = compter({ glisse: 0, flic: LOIN + 5 }), mi = compter({ glisse: 0, flic: 45 }), pres = compter({ glisse: 0, flic: 7 }); assert.equal(loin.length, 0); assert.equal(compter({ glisse: 0, flic: null }).length, 0);
  assert.ok(mi.length >= 5 && pres.length > mi.length * 1.6, `${mi.length} puis ${pres.length}`); assert.ok(pres[2][0][1] > mi[2][0][1], 'plus fort de près'); assert.ok(rythme(1) < rythme(0));
});
test('vibrations : la glisse frémit de plus en plus serré, une petite secousse ne compte pas', () => {
  const peu = compter({ glisse: 0.3, flic: null }, 2), fort = compter({ glisse: 0.95, flic: null }, 2); assert.ok(fort.length > peu.length * 1.4 && fort[3][0][1] > peu[3][0][1]); assert.equal(compter({ glisse: 0.12, flic: null }, 2).length, 0);
});
test('vibrations : un choc couvre le reste, un tour en avance ne ressemble pas à un tour en retard', () => {
  const L = [], v = new Vibre((M) => L.push(M)); v.choc(300); v.tour(-0.4); boucle(v, 0.2, { glisse: 1, flic: 8 }); assert.equal(L.length, 1); boucle(v, 0.2, { glisse: 1, flic: 8 }); assert.ok(L.length > 1);
  const a = [], w = new Vibre((M) => a.push(M)); w.tour(-0.2); w.t += 1; w.tour(0.2); w.t += 1; w.tour(0); assert.equal(a.length, 2); assert.ok(a[0].filter((e) => e[1]).length === 2 && a[1].filter((e) => e[1]).length === 1);
});
test('vibrations : les réglages sont respectés', () => {
  const L = [], v = new Vibre((M) => L.push(M)); v.niveau = 'chocs'; boucle(v, 2, { glisse: 1, flic: 5 }); v.tour(-1); assert.equal(L.length, 0); v.choc(80); assert.equal(L.length, 1); v.niveau = 'non'; v.t += 1; v.choc(80); assert.equal(L.length, 1);
});
test('vibrations : tout motif se dit à un vieux moteur et au téléphone', () => {
  for (const k in DITS) { const M = echantillon(k), T = tout_ou_rien(M); assert.ok(T.every((x) => x > 0 && Number.isInteger(x)), k); assert.ok(Math.abs(T.reduce((a, b) => a + b, 0) - duree(M)) <= M.at(-1)[0], k); assert.match(enTexte(M), /^(\d+:\d+)(,\d+:\d+)*$/); }
});
test('vibrations : on ne sent la police que si elle te court après', () => {
  const me = { x: 0, y: 0, vf: 20, slip: 0.6, ctl: {}, car: {} }, f = { npc: 'police', x: 30, y: 0 }, r = { countdown: 0, cars: [me, f, { npc: 'police', x: 5, y: 0, dead: true }] }; assert.deepEqual(sentir(r, me), { glisse: 0.6, flic: 30 });
  assert.equal(sentir({ ...r, rules: { runner: {} } }, me).flic, null); assert.equal(sentir({ ...r, countdown: 1 }, me).glisse, 0); assert.equal(sentir(r, { ...me, air: true }).glisse, 0);
});

test('journal : les records se lisent dans l\'ordre, avec leur date', () => {
  const p = newPro(), k = cleH('t', 'spa', 'mono'), J = 86400000; [92, 91, 91.5, 90.2, 93, 90.1].forEach((v, i) => noter(p, k, v, 'Ana', 1.7e12 + i * J)); const b = bilanH(p.hist[k], k);
  assert.deepEqual(b.rec, [0, 1, 3, 5]); assert.equal(b.best, 90.1); assert.equal(b.quand, Math.round((1.7e12 + 5 * J) / 1000)); assert.equal(b.jours, 6); assert.ok(Math.abs(b.gain - 1.9) < 1e-9); assert.equal(b.pas[0].v, 90.1); assert.equal(b.depuis, 0);
  const d = cleH('d', 'port', 'mistral', 2); [100, 80, 150].forEach((v, i) => noter(p, d, v, '', 1.7e12 + i)); assert.equal(bilanH(p.hist[d], d).best, 150); assert.deepEqual(records([[0, 3], [0, 3]]), [0]);
});
test('journal : il reste petit et ne perd jamais un record', () => {
  const p = newPro(), k = cleH('t', 'spa', 'mono'); noter(p, k, 100, '', 1e12); noter(p, k, 80, '', 1e12 + 1000); for (let i = 0; i < 200; i++) noter(p, k, 90 + (i % 7), '', 1e12 + 2000 + i * 1000); assert.ok(p.hist[k].length <= PAR_CLE); assert.equal(bilanH(p.hist[k], k).best, 80);
  for (let c = 0; c < 80; c++) for (let i = 0; i < 50; i++) noter(p, cleH('t', 'monza', 'v' + c), 100 - i * 0.1, '', 1.1e12 + c * 1e6 + i); assert.ok(Object.values(p.hist).reduce((s, L) => s + L.length, 0) <= TOTAL); assert.equal(noter(p, k, 0), null); assert.equal(noter(p, k, NaN), null);
});
test('journal : un ancien profil commence avec ses records datés, un profil abîmé ne casse rien', () => {
  const p = newPro(); putRecord(p, { track: 'spa', car: 'mono', laps: 3, reverse: true }, { time: 300, best: 95, name: 'Bob' }); p.best['cote/c-vignes/mistral'] = { v: -88, t: 'chrono', d: 1.7e12, ok: true }; delete p.hist; const q = sanitizePro(p);
  assert.equal(q.hist[cleH('t', 'spa', 'mono', '', true)][0][1], 95); assert.equal(q.hist[cleH('c', 'spa', 'mono', 3, true)][0][2], 'Bob'); assert.equal(q.hist[cleH('m', 'c-vignes', 'mistral')][0][1], 88); assert.deepEqual(sanitizePro(q).hist, q.hist);
  const s = sanitizePro({ ...newPro(), hist: { 'z|spa|mono|': [[1, 2]], 't|nulle-part|mono|': [[1, 2, '']], 't|spa|mono|': [[5, 90, 'A'], 'x', [4, -1], [3, 91]], t: 3 } }); assert.deepEqual(Object.keys(s.hist), ['t|spa|mono|']); assert.deepEqual(s.hist['t|spa|mono|'], [[3, 91, ''], [5, 90, 'A']]);
});
test('journal : deux appareils réunissent leurs essais', () => {
  const a = newPro(), b = newPro(), k = cleH('t', 'spa', 'mono'); a.t = 5; b.t = 9; noter(a, k, 90, 'A', 1e12); noter(b, k, 90, 'A', 1e12); noter(b, k, 88, 'A', 2e12); noter(a, k, 89, 'A', 1.5e12); const m = mergePro(a, b); assert.deepEqual(m.hist[k].map((e) => e[1]), [90, 89, 88]); assert.equal(joindreHist(a.hist, {})[k].length, 2);
});
test('journal : la liste des lieux va du plus récent au plus ancien, l\'échelle résiste à un essai raté', () => {
  const p = newPro(); noter(p, cleH('t', 'spa', 'mono'), 90, '', 1e12); noter(p, cleH('t', 'monza', 'mono', '', true), 80, '', 2e12); noter(p, cleH('c', 'monza', 'mono', 3), 250, '', 3e12); const L = lieuxH(p); assert.deepEqual(L.map((e) => e.lieu), ['monza', 'spa']); assert.equal(L[0].cles[0][0], 'c'); assert.ok(lireCle(L[0].cles[1]).inverse);
  const V = [[0, 90], [1, 89], [2, 89.4], [3, 200], [4, 88.8]], [lo, hi] = bornes(V, false); assert.ok(lo < 88.8 && lo > 85 && hi < 100, `${lo} ${hi}`); const [a, b] = bornes([[0, 90]], false); assert.ok(b > a);
});

test('couleurs : gain et perte, vie, et joueurs se distinguent pour chaque daltonisme', () => {
  const yeux = { rv: ['protan', 'deutan'], bj: ['tritan'] }; for (const v of ['rv', 'bj']) { const j = jeuDe(v), T = [...TEINTES.slice(0, 3).map((t) => t[0]), j.P4]; for (const o of yeux[v]) { assert.ok(ecart(j.GAIN, j.PERTE, o) > 15, `${v} ${o} gain`); for (const [a, b] of [[j.BON, j.MOYEN], [j.MOYEN, j.BAS], [j.BON, j.BAS]]) assert.ok(ecart(a, b, o) > 14, `${v} ${o} vie ${a} ${b} ${ecart(a, b, o)}`); for (let i = 0; i < 4; i++) for (let k = i + 1; k < 4; k++) assert.ok(ecart(T[i], T[k], o) > 14, `${v} ${o} joueurs ${i} ${k}`); } }
  assert.ok(ecart('#7fe05e', '#ff8a70', 'deutan') < 8, 'le problème de départ');
});
test('couleurs : le filtre de l\'image sépare ce que l\'œil mélange, sans toucher aux gris', () => {
  for (const [v, o, a, b] of [['rv', 'deutan', '#2f8a3b', '#b8492f'], ['rv', 'protan', '#5a8f3a', '#b0702f'], ['bj', 'tritan', '#2f7de0', '#2fa35a']]) { const M = matrice(v); assert.ok(ecart(a, b, o, M) > ecart(a, b, o) * 1.25, `${v} ${o} ${ecart(a, b, o)} ${ecart(a, b, o, M)}`); for (let l = 0; l < 3; l++) assert.ok(Math.abs(M[l * 3] + M[l * 3 + 1] + M[l * 3 + 2] - 1) < 0.02); } assert.equal(matrice('normale'), null);
  choisirVision('rv'); assert.equal(TON.GAIN, jeuDe('rv').GAIN); assert.equal(teinte({ jeu: 'course' }, 3)[0], '#f4f1ea'); choisirVision('normale'); assert.equal(teinte({ jeu: 'course' }, 3)[0], TEINTES[3][0]);
});

const base = () => ({ l: { x: 66, y: 330, d: 96 }, r: { x: 178, y: 330, d: 96 }, gas: { x: 770, y: 250, d: 102 }, brake: { x: 680, y: 330, d: 76 }, fire: { x: 660, y: 230, d: 84 }, turbo: { x: 720, y: 150, d: 74 }, mine: { x: 580, y: 310, d: 62 } });
test('boutons : une place enregistrée se retrouve, et suit la taille de l\'écran', () => {
  const P = base(), L = relever(P, 832, 384), Q = placer(cleanTouches({ paysage: L }).paysage, 832, 384); for (const k in BOUTONS) assert.ok(Math.abs(Q[k].x - P[k].x) < 1 && Math.abs(Q[k].y - P[k].y) < 1 && Math.abs(Q[k].d - P[k].d) <= 1, k);
  for (const [W, H] of [[640, 320], [1280, 800], [932, 430]]) { const R = placer(L, W, H); for (const k in BOUTONS) { const q = R[k]; assert.ok(q.x - q.d / 2 >= 0 && q.x + q.d / 2 <= W && q.y - q.d / 2 >= 0 && q.y + q.d / 2 <= H, k); assert.equal(q.x > W / 2, P[k].x > 416, k); } }
});
test('boutons : taille bornée, chevauchement vu, réglage abîmé ignoré', () => {
  const P = base(); for (let i = 0; i < 30; i++) tailler(P, 'gas', 1.1, 832, 384); assert.equal(P.gas.d, Math.round(102 * GRAND)); assert.ok(chevauche(P).includes('gas')); for (let i = 0; i < 60; i++) tailler(P, 'gas', 0.9, 832, 384); assert.equal(P.gas.d, Math.round(102 * PETIT)); assert.deepEqual(chevauche(base()), []);
  assert.deepEqual(cleanTouches({ paysage: { l: { x: 1, y: 1, k: 1 } }, portrait: 3 }), {}); assert.deepEqual(cleanTouches(null), {});
  const R = (x, y, d = 90) => ({ left: x, right: x + d, top: y, bottom: y + d, width: d, height: d }); assert.ok(enPaire(R(10, 200), R(110, 210))); assert.ok(!enPaire(R(10, 200), R(700, 200))); assert.ok(!enPaire(R(10, 60), R(20, 200)));
});
