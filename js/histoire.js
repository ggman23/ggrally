// Journal des essais : chaque temps avec sa date, circuit par circuit, et les records qu'on y lit.
// Une ligne : [secondes depuis 1970, valeur, nom]. Une clé : genre|lieu|engin|détail.
export const GENRES = {
  t: { nom: 'Meilleur tour', quoi: 'séance' }, c: { nom: 'Essai complet', quoi: 'essai' }, g: { nom: 'Tour en course', quoi: 'course' }, k: { nom: 'Tour en carrière', quoi: 'course' },
  m: { nom: 'Montée', quoi: 'montée' }, a: { nom: 'Accélération', quoi: 'soirée' }, x: { nom: 'Parcours', quoi: 'essai' }, d: { nom: 'Dérapage', quoi: 'série', haut: true, u: 'pts' },
  v: { nom: 'Record de vitesse', quoi: 'tentative', haut: true, u: 'kmh' },
  s: { nom: 'Points', quoi: 'partie', haut: true, u: 'pts' }, n: { nom: 'Coups', quoi: 'partie', u: 'coups' },
};
export const PAR_CLE = 60, TOTAL = 2400;
const num = (v) => typeof v === 'number' && Number.isFinite(v), haut = (k) => !!GENRES[k[0]]?.haut;
export const cleH = (g, lieu, car, x = '', inverse = false) => `${g}|${lieu}${inverse ? '~i' : ''}|${car}|${x}`;
export const lireCle = (k) => { const [g, l, car, x] = k.split('|'); return { g, lieu: l.replace(/~i$/, ''), inverse: l.endsWith('~i'), car, x }; };
// les places où la série s'est améliorée, dans l'ordre
export function records(L, enHaut = false) { const R = []; let b = null; L.forEach((e, i) => { if (b === null || (enHaut ? e[1] > b + 1e-9 : e[1] < b - 1e-9)) { R.push(i); b = e[1]; } }); return R; }
// trop de lignes : on retire les plus vieilles, jamais un record
function tailler(L, max, enHaut) { if (L.length <= max) return L; const g = new Set(records(L, enHaut)); let n = L.length - max; return L.filter((_, i) => { if (n > 0 && !g.has(i)) { n--; return false; } return true; }).slice(-max * 2); }
export function noter(p, cle, v, nom = '', t = Date.now()) {
  if (!num(v) || v <= 0) return null; const H = (p.hist ||= {}), L = (H[cle] ||= []), e = [Math.round(t / 1000), Math.round(v * 1000) / 1000, String(nom).slice(0, 14)], R0 = records(L, haut(cle)), av = R0.length ? L[R0[R0.length - 1]][1] : null; L.push(e); H[cle] = tailler(L, PAR_CLE, haut(cle));
  let n = Object.values(H).reduce((s, q) => s + q.length, 0); if (n > TOTAL) for (const k of Object.keys(H).sort((a, b) => H[a].at(-1)[0] - H[b].at(-1)[0])) { if (k === cle) continue; n -= H[k].length; delete H[k]; if (n <= TOTAL) break; }
  return { av, rec: av === null || (haut(cle) ? e[1] > av : e[1] < av), n: H[cle].length };
}
export function cleanHist(h, lieuOk) { const R = {}; let n = 0; for (const [k, L] of Object.entries(h && typeof h === 'object' ? h : {})) { const q = lireCle(k + '|||'); if (!GENRES[q.g] || !q.car || !Array.isArray(L) || !lieuOk(q)) continue; const M = L.filter((e) => Array.isArray(e) && num(e[0]) && num(e[1]) && e[1] > 0).map((e) => [e[0] | 0, e[1], String(e[2] || '').slice(0, 14)]).sort((a, b) => a[0] - b[0]); if (!M.length || (n += M.length) > TOTAL * 1.2) continue; R[k] = tailler(M, PAR_CLE, haut(k)); } return R; }
// deux appareils : on garde les lignes de l'un et de l'autre
export function joindreHist(a = {}, b = {}) { const R = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const vu = new Set(), L = []; for (const e of [...(a[k] || []), ...(b[k] || [])]) { const c = `${e[0]}/${e[1]}`; if (!vu.has(c)) { vu.add(c); L.push(e); } } L.sort((x, y) => x[0] - y[0]); R[k] = tailler(L, PAR_CLE, haut(k)); } return R; }
// profil d'avant le journal : les records connus font les premiers points
export function semer(p) {
  const H = {}, met = (k, v, d, n) => { if (d > 0 && num(v) && v > 0) (H[k] ||= []).push([Math.round(d / 1000), Math.round(v * 1000) / 1000, String(n || '').slice(0, 14)]); };
  for (const [k, r] of Object.entries(p.rec || {})) { const [lieu, s, car, u] = k.split('|'), i = s === 'i'; if (r.lap) met(cleH('t', lieu, car, (u || '').replace('o', ''), i), r.lap.t, r.lap.d, r.lap.n); for (const [n, e] of Object.entries(r.race || {})) met(cleH('c', lieu, car, n + (u || '').replace('o', ''), i), e.t, e.d, e.n); }
  for (const [k, b] of Object.entries(p.best || {})) { const q = k.split('/'); if (q[0] === 'cote') met(cleH('m', q[1], q[2], q[3] ? 's' : ''), -b.v, b.d); else if (q[0] === 'accel') met(cleH('a', 'accel-' + q[1], q[2], q[3] ? 'auto' : ''), -b.v, b.d); else if (q[0] === 'derive') met(cleH('d', q[1], q[3], q[2]), b.v, b.d); }
  return H;
}
// --- lecture
export function lieuxH(p) { const M = new Map(); for (const [k, L] of Object.entries(p.hist || {})) { if (!L.length) continue; const { lieu } = lireCle(k), e = M.get(lieu) || { lieu, n: 0, der: 0, cles: [] }; e.n += L.length; e.der = Math.max(e.der, L.at(-1)[0]); e.cles.push(k); M.set(lieu, e); } for (const e of M.values()) e.cles.sort((a, b) => p.hist[b].at(-1)[0] - p.hist[a].at(-1)[0] || p.hist[b].length - p.hist[a].length); return [...M.values()].sort((a, b) => b.der - a.der); }
export const jourDe = (s) => { const d = new Date(s * 1000); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
export function bilanH(L, cle) { const h = haut(cle), R = records(L, h), i = R.at(-1), jours = new Set(L.map((e) => jourDe(e[0]))).size; return { haut: h, n: L.length, jours, rec: R, best: L[i][1], quand: L[i][0], nom: L[i][2], gain: Math.abs(L[i][1] - L[0][1]), pas: R.map((q, j) => ({ i: q, t: L[q][0], v: L[q][1], nom: L[q][2], g: j ? Math.abs(L[q][1] - L[R[j - 1]][1]) : 0 })).reverse(), depuis: L.length - 1 - i }; }
// échelle verticale : le record touche presque un bord, un essai raté ne l'écrase pas
export function bornes(L, h) { const V = L.map((e) => e[1]).sort((a, b) => a - b), lo = V[0], hi = V[V.length - 1], m = V[Math.floor(V.length / 2)]; if (h) return [Math.max(0, Math.min(lo, m) * 0.92), hi * 1.04]; const cap = Math.min(hi, lo + Math.max((m - lo) * 3, lo * 0.03)), e = Math.max(cap - lo, lo * 0.004); return [Math.max(0, lo - e * 0.14), cap + e * 0.1]; }
