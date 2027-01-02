// Les panneaux de course déplacés : la place retenue, ce qu'elle devient sur un autre écran, les réglages abîmés.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PANNEAUX, FIXES, PROPS, KMAX, ancrer, style, glisser, touche, cleanPanneaux, cleanPanneau } from '../js/panneaux.js';

const lu = (s, w, h, W, H) => { const n = (v) => parseFloat(v), x = s.left === 'auto' ? W - n(s.right) - w : s.translate === '-50% 0' ? n(s.left) - w / 2 : n(s.left), y = s.top === 'auto' ? H - n(s.bottom) - h : n(s.top); return { x, y, w, h }; };
test('chaque panneau existe dans la page', () => { const H = readFileSync(new URL('../index.html', import.meta.url), 'utf8'); for (const [k, [n, s]] of Object.entries(PANNEAUX)) { assert.ok(n, k); const q = s.split(' ').pop(); assert.ok(q[0] === '#' ? H.includes(`id="${q.slice(1)}"`) : new RegExp(`class="${q.slice(1)}[" ]`).test(H), s); } });
test('un panneau posé revient exactement là, partout sur l\'écran', () => {
  for (const [W, H] of [[915, 412], [412, 915], [1280, 800]]) for (const [w, h] of [[128, 100], [188, 56], [40, 30]]) for (let x = 4; x <= W - w - 4; x += 37) for (let y = 4; y <= H - h - 4; y += 29) { const q = glisser({ x, y, w, h }, W, H), b = cleanPanneau('plan', ancrer(q, W, H)), r = lu(style(b, W, H), w, h, W, H); assert.ok(Math.abs(r.x - q.x) < 1.2 && Math.abs(r.y - q.y) < 1.2, `${W}×${H} ${x},${y} → ${JSON.stringify([q, r, b])}`); }
});
test('accroché au bord le plus proche : il y reste quand l\'écran change de taille, sans jamais en sortir', () => {
  const b = ancrer({ x: 915 - 150 - 12, y: 412 - 60 - 10, w: 150, h: 60 }, 915, 412); assert.deepEqual([b.a, b.v], ['d', 'b']); const r = lu(style(b, 1280, 720), 150, 60, 1280, 720); assert.ok(1280 - r.x - 150 < 30 && 720 - r.y - 60 < 30);
  assert.equal(ancrer({ x: 380, y: 6, w: 155, h: 50 }, 915, 412).a, 'm'); const q = glisser({ x: 2000, y: -50, w: 100, h: 40 }, 915, 412); assert.deepEqual([q.x, q.y], [811, 4]); assert.equal(glisser({ x: 365, y: 9, w: 180, h: 40 }, 915, 412).x, 367.5, 'le milieu attire');
  for (const x of [0, 1.2, 2]) for (const a of ['g', 'd']) { const s = style({ a, v: 'h', x, y: 2, k: 1 }, 412, 915); assert.ok(parseFloat(a === 'g' ? s.left : s.right) <= 206 && parseFloat(s.top) <= 458); }
});
test('taille, panneau caché, et la pause qui reste toujours là', () => {
  assert.equal(style({ k: 1.3 }, 900, 400).scale, '1.3'); assert.equal(style({ k: 1, c: true }, 900, 400).visibility, 'hidden'); assert.equal(style({ k: 1, c: true }, 900, 400).position, undefined, 'caché sans avoir bougé'); for (const b of [{ k: 1.3, a: 'm', v: 'b', x: 0, y: 0.1, c: true }]) for (const p in style(b, 900, 400)) assert.ok(PROPS.includes(p), p);
  for (const k of FIXES) { assert.equal(cleanPanneau(k, { c: true }), null); assert.ok(cleanPanneau(k, { k: 0.1 }).k >= 0.85); } assert.equal(cleanPanneau('plan', { k: 9 }).k, KMAX); assert.ok(touche({ x: 0, y: 0, w: 10, h: 10 }, { x: 9, y: 9, w: 5, h: 5 })); assert.ok(!touche({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 5, h: 5 }));
});
test('une disposition par caméra et par sens ; tout ce qui est abîmé disparaît', () => {
  const b = { k: 1, a: 'g', v: 'h', x: 0.1, y: 0.2 }, o = cleanPanneaux({ paysage: { 2: { plan: b, zut: b, pos: { k: 1 } }, 9: { plan: b }, 0: { plan: { ...b, x: NaN } } }, portrait: 'non', autre: { 1: { plan: b } } }); assert.deepEqual(o, { paysage: { 2: { plan: b } } }); assert.deepEqual(cleanPanneaux(JSON.parse(JSON.stringify(o))), o); for (const mal of [null, 3, 'x', [], { paysage: [null, 4] }]) assert.deepEqual(cleanPanneaux(mal), {}); assert.deepEqual(cleanPanneau('plan', { ...b, x: 99, y: -4, a: 'd' }), { k: 1, a: 'd', v: 'h', x: 2, y: 0 }); assert.equal(cleanPanneau('plan', { ...b, a: 'gm' }), null);
});
