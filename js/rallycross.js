// Ce que le rallycross ajoute aux circuits courts : deux sols dans le même tour, et le tour joker. Aucun rendu ici.
const TERRE = 2;
export const PENALITE = 30; // secondes, pour qui oublie son joker
// appelé par buildTrack : la part du tour en terre passe du champ « route » au champ « terre », avec une frontière nette
export function poserSols(T) {
  const { def, n, ds, gw, gh, cell, x0, y0, near, road, dirt, px, py, tx, ty, reverse } = T, rs = (T.rs = new Uint8Array(n)), s = new Float32Array(n).fill(1e6), w = (i) => ((i % n) + n) % n; T.brut = Float32Array.from(road);
  for (let i = 0; i < n; i++) { const f = (reverse ? (n - i) % n : i) / n; if (def.terre.some(([a, b]) => f >= a && f < b)) rs[i] = TERRE; }
  // distance, le long de la route, jusqu'au changement de sol : positive sur le goudron
  for (const pas of [1, -1]) { let d = 1e6; for (let k = 0; k < 2 * n; k++) { const i = w(pas * k); d = rs[i] !== rs[w(i - pas)] ? 0 : d + ds; s[i] = Math.min(s[i], d + ds / 2); } } for (let i = 0; i < n; i++) if (rs[i]) s[i] = -s[i];
  const J = T.cuts.map((c, k) => { const L = [0]; for (let i = 1; i < c.pts.length; i++) L.push(L[i - 1] + Math.hypot(c.pts[i][0] - c.pts[i - 1][0], c.pts[i][1] - c.pts[i - 1][1])); return { c, L, b: (def.fourches[k].bitume ?? 0) * L[L.length - 1] }; });
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const id = j * gw + i, x = x0 + i * cell, y = y0 + j * cell, a = near[id], r = road[id], u = (x - px[a]) * tx[a] + (y - py[a]) * ty[a], z = s[a] + (s[w(a + 1)] - s[w(a - 1)]) / (2 * ds) * u; let go = Math.max(r, -z), te = Math.max(r, z);
    for (const { c, L, b } of J) { let d = 1e9, q = 0; for (let k = 0; k < c.pts.length - 1; k++) { const [ax, ay] = c.pts[k], dx = c.pts[k + 1][0] - ax, dy = c.pts[k + 1][1] - ay, l2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), e = Math.hypot(x - ax - dx * t, y - ay - dy * t); if (e < d) { d = e; q = L[k] + t * Math.sqrt(l2); } } d -= c.w; go = Math.min(go, Math.max(d, q - b)); te = Math.min(te, Math.max(d, b - q)); }
    road[id] = go; dirt[id] = te;
  }
}
// le tour où chacun prendra son joker : les uns tout de suite pour s'échapper du paquet, les autres à la fin
export const tourJoker = (r, c) => (c.ai.jl ??= Math.max(0, Math.min(r.laps - 2, Math.floor(r.R() * r.laps))));
export const veutJoker = (r, c) => !!r.joker && !c.jokers && c.lap >= tourJoker(r, c);
// le classement, joker compris : celui qui l'a oublié, ou pris deux fois, prend trente secondes
export function classer(r) {
  const fin = (c) => { if (c.finished) return c.finishTime; const v = Math.max(8, c.prog / Math.max(1, r.time)); return r.time + Math.max(0, r.laps * r.track.len - c.prog) / v; };
  const L = r.order.map((c) => ({ c, pen: !c.gone && !c.dead && (c.jokers || 0) !== 1 ? PENALITE : 0, hors: !!(c.gone || c.dead) })).map((e) => ({ ...e, t: fin(e.c) + e.pen })).sort((a, b) => a.hors - b.hors || a.t - b.t); L.forEach((e, i) => { e.c.pos = i + 1; }); r.order = L.map((e) => e.c); return L;
}
