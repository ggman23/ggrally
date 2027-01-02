// Les caméras de télé : des caméras posées au bord de la piste, à l'extérieur des virages, qui se passent la voiture de l'une à l'autre.
// Chacune la voit arriver, la suit en zoomant, puis la laisse à la suivante ; de temps en temps, l'hélicoptère.
import { clamp, clamp01, damp, lerp } from '../util.js';
import { ciel } from './capot.js';
import { brumer } from './alpin.js';
import { grandAir } from './panorama.js';

const gardes = new WeakMap(), SUITE = 0.34, HELICO = 6; // part de l'intervalle où l'on suit encore la voiture qui s'éloigne ; une prise de vue sur six vient du ciel
// où sont les caméras d'une piste : [{ s, x, y, h, air, de, a }], rangées dans l'ordre du tour
export function postes(T) {
  const vu = gardes.get(T); if (vu) return vu; const D = T.big || T.mont ? 150 : 74, n = T.n, ds = T.ds, w = (i) => ((i % n) + n) % n, r = Math.max(1, Math.round(9 / ds)), K = new Float32Array(n); let m = 0; for (let q = -r; q <= r; q++) m += T.k[w(q)]; for (let i = 0; i < n; i++) { K[i] = m / (2 * r + 1); m += T.k[w(i + r + 1)] - T.k[w(i - r)]; }
  // d'abord les virages, du plus serré au plus ouvert, puis de quoi combler les lignes droites
  const ecart = (a, b) => { const d = Math.abs(a - b); return T.col ? d : Math.min(d, T.len - d); }, S = []; for (const i of Array.from({ length: n }, (_, i) => i).filter((i) => Math.abs(K[i]) > 0.008 && Math.abs(K[i]) >= Math.abs(K[w(i - 1)]) && Math.abs(K[i]) > Math.abs(K[w(i + 1)])).sort((a, b) => Math.abs(K[b]) - Math.abs(K[a]))) if (S.every((q) => ecart(q.s, i * ds) > D * 0.62)) S.push({ s: i * ds, c: -Math.sign(K[i]) });
  if (!S.length) S.push({ s: 0, c: 1 }); S.sort((a, b) => a.s - b.s); const L = []; S.forEach((q, j) => { const v = j < S.length - 1 ? S[j + 1].s : T.len + (T.col ? 0 : S[0].s), g = v - q.s, k = Math.max(1, Math.round(g / D)); L.push(q); for (let z = 1; z < k; z++) L.push({ s: (q.s + (g * z) / k) % T.len, c: (j + z) % 2 ? 1 : -1 }); }); if (T.col && L[0].s > D) L.unshift({ s: L[0].s / 2, c: 1 }); L.sort((a, b) => a.s - b.s);
  const rue = !!(T.def.cite || T.ville); L.forEach((q, j) => {
    const i = w(Math.round(q.s / ds)), couvert = !!T.abri?.[i], bord = T.hw[i] + (couvert ? -1.1 : rue ? 0.4 : 1.6); let o = bord, p = T.at(q.s % T.len, q.c * o); while (rue && o > 1 && T.wallAt && T.wallAt(p.x, p.y) > 0.2) { o -= 0.6; p = T.at(q.s % T.len, q.c * o); }
    q.x = p.x; q.y = p.y; q.i = i; q.el = T.elAt ? T.elAt(i, p.x, p.y) : 0; q.h = q.el + (couvert ? 2.9 : 3 + ((j * 7) % 4) * 0.95); q.air = !couvert && j % HELICO === HELICO - 2; if (T.mont && !couvert) q.h = Math.max(q.h, T.mont.alt(p.x, p.y) + 1.7);
  });
  L.forEach((q, j) => { const a = L[(j + 1) % L.length]; q.g = Math.max(20, (a.s - q.s + T.len) % T.len || T.len); }); L.forEach((q, j) => { const v = L[(j + L.length - 1) % L.length]; q.de = v.s + v.g * SUITE; q.a = q.s + q.g * SUITE; if (q.de > q.s) q.de -= T.len; });
  // en montagne, la pente peut cacher la route : la caméra monte jusqu'à la voir
  if (T.mont) for (const q of L) { let h = q.h; for (let s = q.de; s < q.a; s += 12) { const p = T.at(((s % T.len) + T.len) % T.len, 0), e = T.elAt(p.i, p.x, p.y) + 1; for (const f of [0.25, 0.5, 0.75]) { const g = T.mont.alt(lerp(p.x, q.x, f), lerp(p.y, q.y, f)) + 0.8; h = Math.max(h, e + (g - e) / f); } } q.h = Math.min(h, q.h + 15); }
  gardes.set(T, L); return L;
}
// la caméra qui a la voiture, à la distance `s` du tour
export function poste(T, s) { const L = postes(T); for (const q of L) for (const d of [0, T.len, -T.len]) if (s + d >= q.de && s + d < q.a) return q; return L[0]; }

// appelée à chaque image ; `v` est la voiture suivie
export function tele(V, dt, v) {
  const { cam, T } = V, c = v.c, i = V.li(c.i ?? 0), q = c.trou > 0 && V.tl ? V.tl : poste(T, i * T.ds), net = !V.tele || q !== V.tl || V.tc !== c || Math.hypot(v.x - (V.tx ?? v.x), v.z - (V.tz ?? v.z)) > 30; if (!V.tele) { V.tele = true; V.mode3 = true; V.large = V.haut = false; V.zf = 1; cam.near = 0.5; cam.up.set(0, 1, 0); } V.tl = q; V.tc = c; ciel(V).visible = true; V.intro = 0;
  const sp = clamp01(Math.abs(c.vf) / 60), y = v.y + 0.7, portrait = cam.aspect < 1; let X = q.x, Y = q.h, Z = q.y, large = 8.5;
  if (q.air) { const a = (V.ha = net ? v.a + 0.5 : V.ha + 0.05 * dt), r = 15 + 5 * sp; X = v.x - Math.cos(a) * r; Z = v.z - Math.sin(a) * r; Y = v.y + 27 + 6 * sp; if (!net) { X = damp(cam.position.x, X, 4, dt); Z = damp(cam.position.z, Z, 4, dt); Y = damp(cam.position.y, Y, 2, dt); } if (T.mont) Y = Math.max(Y, T.mont.alt(X, Z) + 6); large = 21; }
  // le cadre s'élargit pour garder à l'image ceux qui se battent avec elle
  let e = 0; for (const o of V.cars) if (o !== v && !o.c.out && !o.c.dead) { const d = Math.hypot(o.x - v.x, o.z - v.z); if (d < 26) e = Math.max(e, d); } V.tw = net ? e : damp(V.tw || 0, e, 1.6, dt); const S = Math.max(large, 7 + V.tw * 0.55) * (portrait ? 1.75 : 1);
  // le cadreur anticipe un peu, et n'est jamais tout à fait parfait
  const av = q.air ? 0.1 : 0.05, lx = v.x + c.vx * av, lz = v.z + c.vy * av, k = net ? 1 : 1 - Math.exp(-13 * dt); V.tx = v.x; V.tz = v.z; V.vx1 = lerp(V.vx1 ?? lx, lx, k); V.vz1 = lerp(V.vz1 ?? lz, lz, k); V.vy1 = lerp(V.vy1 ?? y, y, k); const d = Math.hypot(V.vx1 - X, V.vy1 - Y, V.vz1 - Z), fov = clamp((Math.atan(S / 2 / Math.max(2, d)) * 360) / Math.PI, 5.5, portrait ? 78 : 62); V.tf = net ? fov : damp(V.tf, fov, 4.5, dt);
  if (Math.abs(cam.fov - V.tf) > 0.02 || net) { cam.fov = V.tf; cam.near = 0.5; cam.updateProjectionMatrix(); } const t = V.time, tr = d * 0.0011 * Math.min(1, V.tf / 20); cam.up.set(0, 1, 0); cam.position.set(X, Y, Z); cam.lookAt(V.vx1 + Math.sin(t * 1.7) * tr, V.vy1 + Math.sin(t * 2.3 + 1) * tr * 0.7, V.vz1 + Math.cos(t * 1.9) * tr);
  const ux = (v.x - X) / Math.max(1, d), uz = (v.z - Z) / Math.max(1, d); V.yaw = -(Math.atan2(uz, ux) + Math.PI / 2); V.yw = v.a; V.cx = v.x + ux * 34; V.cz = v.z + uz * 34; V.td = d;
  if (V.T.col || V.world.vrai) brumer(V); else { grandAir(V, dt, null); const f = V.world.scene.fog, p = Math.sqrt(V.vi?.flou || 0); f.near = lerp(d + 30, 14, p); f.far = lerp(d + 128, 90, p); }
}
export function quitterTele(V) { V.tele = V.mode3 = false; V.tl = V.tc = null; V.cam.near = 2; V.cam.fov = 34; V.cam.updateProjectionMatrix(); V.hh = V.lx = V.lz = undefined; if (V.ciel) V.ciel.visible = false; }
