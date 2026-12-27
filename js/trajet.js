// Ton trajet devient un circuit : lit le fichier d'une montre ou d'un téléphone, puis en fait une boucle où l'on peut courir. Logique pure.
import { clamp } from './util.js';
import { resample, crossings, rogner, placer, faults, largeur, pas, cleanTrack } from './trace.js';

const R_T = 6371008.8, RAD = Math.PI / 180, nb = (v) => { const x = parseFloat(v); return Number.isFinite(x) ? x : NaN; };
const texte = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, '\'').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(0x10ffff, +n))).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const bon = (p) => Math.abs(p[0]) <= 85 && Math.abs(p[1]) <= 180 && !(p[0] === 0 && p[1] === 0);
const attr = (s, k) => nb(new RegExp(`\\b${k}\\s*=\\s*["']([^"']+)`, 'i').exec(s)?.[1]);
// --- lecture : GPX, TCX, KML, GeoJSON, ou une simple liste « latitude, longitude »
function gpx(t) {
  const lire = (z, k) => { const L = []; for (const m of z.matchAll(new RegExp(`<(?:\\w+:)?${k}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${k}>)`, 'gi'))) { const e = /<(?:\w+:)?ele>([^<]+)/i.exec(m[2] || ''); L.push([attr(m[1], 'lat'), attr(m[1], 'lon'), e ? nb(e[1]) : NaN]); } return L; };
  // plusieurs pistes dans le même fichier : la plus longue l'emporte
  const T = [...t.matchAll(/<(?:\w+:)?trk\b[\s\S]*?<\/(?:\w+:)?trk>/gi)].map((m) => ({ z: m[0], P: lire(m[0], 'trkpt') })).sort((a, b) => b.P.length - a.P.length)[0]; let P = T?.P || [], z = T?.z || t; if (P.length < 2) P = lire(t, 'trkpt'); if (P.length < 2) P = lire(t, 'rtept'); if (P.length < 2) P = lire(t, 'wpt');
  return { P, nom: texte(/<(?:\w+:)?name>([\s\S]*?)<\/(?:\w+:)?name>/i.exec(z)?.[1] || /<(?:\w+:)?name>([\s\S]*?)<\/(?:\w+:)?name>/i.exec(t)?.[1] || '') };
}
function tcx(t) { const P = []; for (const m of t.matchAll(/<(?:\w+:)?Position>([\s\S]*?)<\/(?:\w+:)?Position>([\s\S]{0,160})/gi)) { const a = /LatitudeDegrees>([^<]+)/i.exec(m[1]), o = /LongitudeDegrees>([^<]+)/i.exec(m[1]), e = /AltitudeMeters>([^<]+)/i.exec(m[2]); P.push([nb(a?.[1]), nb(o?.[1]), e ? nb(e[1]) : NaN]); } return { P, nom: '' }; }
function kml(t) {
  const G = [...t.matchAll(/<gx:coord>([^<]+)/gi)].map((m) => { const [o, a, e] = m[1].trim().split(/\s+/).map(nb); return [a, o, e]; }), C = [...t.matchAll(/<coordinates>([\s\S]*?)<\/coordinates>/gi)].map((m) => m[1].trim().split(/\s+/).map((s) => { const [o, a, e] = s.split(',').map(nb); return [a, o, e ?? NaN]; })).sort((a, b) => b.length - a.length);
  return { P: G.length > (C[0]?.length || 0) ? G : C[0] || [], nom: texte(/<name>([\s\S]*?)<\/name>/i.exec(t)?.[1] || '') };
}
function geo(o) {
  const L = [], voir = (q, nom) => { if (!q || typeof q !== 'object') return; if (Array.isArray(q)) { q.forEach((e) => voir(e, nom)); return; } const n = q.properties?.name || q.name || nom, c = q.coordinates; if (Array.isArray(c)) { const s = (a) => { if (Array.isArray(a?.[0]) && typeof a[0][0] === 'number') L.push({ P: a.map((p) => [nb(p[1]), nb(p[0]), p[2] === undefined ? NaN : nb(p[2])]), nom: n }); else if (Array.isArray(a)) a.forEach(s); }; s(c); } for (const k of ['features', 'geometry', 'geometries']) if (q[k]) voir(q[k], n); }; voir(o, ''); const m = L.sort((a, b) => b.P.length - a.P.length)[0]; return { P: m?.P || [], nom: typeof m?.nom === 'string' ? texte(m.nom) : '' };
}
const liste = (t) => ({ P: t.split(/[\n;]+/).map((l) => /(-?\d+[.,]\d{3,})[\s,;]+(-?\d+[.,]\d{3,})/.exec(l)).filter(Boolean).map((m) => [nb(m[1].replace(',', '.')), nb(m[2].replace(',', '.')), NaN]), nom: '' });
export const ERREURS = { vide: 'Ce fichier est vide.', fit: 'C\'est un fichier de montre au format FIT. Exporte la même sortie en GPX : tous les sites le proposent.', rien: 'Aucun tracé là-dedans. Il faut un fichier GPX, TCX, KML ou GeoJSON.', court: 'Ce trajet est trop court : il faut au moins trois cents mètres.' };
// plusieurs tours du même parcours (une piste, un pâté de maisons) : un seul suffit
function unTour(M, D) {
  const S = [0]; for (let i = 1; i < M.length; i++) S.push(S[i - 1] + D(M[i], M[i - 1])); const L = S[S.length - 1], pres = clamp(L * 0.01, 14, 40), G = new Map(), K = (x, y) => `${Math.round(x / pres)}/${Math.round(y / pres)}`; if (L < 700) return null;
  for (let i = 1; i < M.length; i++) {
    if (S[i] < 240 || D(M[i], M[0]) > pres || D(M[i], M[0]) > D(M[Math.min(M.length - 1, i + 1)], M[0])) continue; if (L / S[i] < 1.8) return null; G.clear(); const nx = Math.max(1, Math.ceil(i / 4000)); for (let q = 0; q < i; q += nx) { const n = Math.max(1, Math.ceil(D(M[q], M[Math.min(i, q + nx)]) / pres)); for (let k = 0; k < n; k++) { const f = k / n, b = M[Math.min(i, q + nx)]; G.set(K(M[q][0] + (b[0] - M[q][0]) * f, M[q][1] + (b[1] - M[q][1]) * f), 1); } }
    let ok = 0; for (let q = i; q < M.length; q++) { const x = Math.round(M[q][0] / pres), y = Math.round(M[q][1] / pres); let v = false; for (let a = -1; a <= 1 && !v; a++) for (let b = -1; b <= 1 && !v; b++) v = G.has(`${x + a}/${y + b}`); if (v) ok++; } if (ok / (M.length - i) > 0.88) return { P: M.slice(0, i + 1), tours: Math.max(2, Math.round(L / S[i])) }; return null;
  } return null;
}
// rend { nom, P: [[est, sud, altitude]…] en mètres, m, haut, boucle } ou { err }
export function lireTrajet(t) {
  t = String(t || '').replace(/^\ufeff/, ''); if (!t.trim()) return { err: 'vide' }; if (t.slice(0, 16).includes('.FIT')) return { err: 'fit' }; if (t.length > 4e7) return { err: 'rien' };
  let o = null; if (/<(\w+:)?(trkpt|rtept|wpt)\b/i.test(t)) o = gpx(t); else if (/LatitudeDegrees/i.test(t)) o = tcx(t); else if (/<coordinates>|<gx:coord>/i.test(t)) o = kml(t); else if (/^\s*[{[]/.test(t)) { try { o = geo(JSON.parse(t)); } catch { /* pas du JSON */ } } o ||= liste(t);
  let P = o.P.filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]) && bon(p)); if (P.length < 3) return { err: 'rien' };
  if (P.length > 24000) { const k = Math.ceil(P.length / 24000); P = P.filter((_, i) => i % k === 0); }
  // à plat, en mètres : l'est à droite, le nord en haut
  const a0 = P.reduce((s, p) => s + p[0], 0) / P.length, o0 = P[0][1], c = Math.cos(a0 * RAD); let M = P.map((p) => { let d = p[1] - o0; if (d > 180) d -= 360; if (d < -180) d += 360; return [d * RAD * R_T * c, -(p[0] - a0) * RAD * R_T, p[2]]; });
  // un point aberrant part très loin et revient aussitôt
  const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); M = M.filter((p, i) => { const a = M[i - 1], b = M[i + 1]; if (!a || !b) return true; const d = D(a, b); return !(D(a, p) > 150 + 6 * d && D(p, b) > 150 + 6 * d); }).filter((p, i, L) => !i || D(p, L[i - 1]) > 0.5);
  const seul = unTour(M, D), tours = seul ? seul.tours : 1; if (seul) M = seul.P;
  let m = 0, haut = 0, h = NaN; for (let i = 1; i < M.length; i++) m += D(M[i], M[i - 1]); for (const p of M) { if (!Number.isFinite(p[2])) continue; if (!(Math.abs(p[2] - h) < 4)) { if (p[2] > h) haut += p[2] - h; h = p[2]; } } if (m < 300) return { err: 'court' };
  return { nom: (o.nom || 'Mon trajet').slice(0, 24).trim() || 'Mon trajet', P: M, m, haut: Math.round(haut), tours, boucle: D(M[0], M[M.length - 1]) < Math.max(60, m * 0.06) };
}

// --- du trajet au circuit -------------------------------------------------------------------------
const total = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0), doux = (P, w) => P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length]; return [p[0] + ((a[0] + b[0]) / 2 - p[0]) * w, p[1] + ((a[1] + b[1]) / 2 - p[1]) * w]; });
// deux routes qui se coupent : on tourne au lieu de continuer tout droit, et la boucle se défait toute seule
function denouer(P) { for (let k = 0; k < 90; k++) { const X = crossings(P); if (!X.length) return P; const [i, j] = X.reduce((b, q) => (q[1] - q[0] < b[1] - b[0] ? q : b)); P = [...P.slice(0, i + 1), ...P.slice(i + 1, j + 1).reverse(), ...P.slice(j + 1)]; } return P; }
// deux morceaux trop proches se repoussent, comme deux aimants
function ecarter(P, st, d, it) {
  const n = P.length, gap = Math.ceil((d * 2.6) / st); let A = P.map((p) => p.slice()); for (let k = 0; k < it; k++) {
    const F = A.map(() => [0, 0]), G = new Map(), K = (x, y) => `${Math.floor(x / d)}/${Math.floor(y / d)}`; A.forEach((p, i) => { const q = K(p[0], p[1]); (G.get(q) || G.set(q, []).get(q)).push(i); }); let mal = 0;
    for (let i = 0; i < n; i++) { const [x, y] = A[i]; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const j of G.get(K(x + u * d, y + v * d)) || []) { const e = Math.abs(i - j); if (Math.min(e, n - e) < gap) continue; const dx = x - A[j][0], dy = y - A[j][1], l = Math.hypot(dx, dy) || 0.01; if (l < d) { mal++; const f = ((d - l) / l) * 0.3; F[i][0] += dx * f; F[i][1] += dy * f; } } }
    if (!mal) break; A = A.map((p, i) => { const l = Math.hypot(...F[i]), m = l > d * 0.4 ? (d * 0.4) / l : 1; return [p[0] + F[i][0] * m, p[1] + F[i][1] * m]; }); A = doux(A, 0.34); if (k % 6 === 5) A = resample(A, n);
  } return A;
}
export const longueurs = (m) => { const L = [2000, 3500, 5500, 8000, 12000].filter((v) => v < m * 0.92 || v === 2000); if (m >= 1200 && m <= 13500) L.push(Math.round(m)); return L; };
export const parDefaut = (m) => (m >= 1200 && m <= 6500 ? Math.round(m) : m < 1200 ? 2000 : 5500);
// un aller simple revient par une route parallèle, ou tout droit s'il a déjà presque bouclé
export function boucler(t, sens = 1) {
  const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), P = t.P.map((p) => [p[0], p[1]]); if (sens < 0) P.reverse(); const a = P[0], z = P[P.length - 1], e = D(a, z); if (t.boucle || e < t.m * 0.34) return P; void e; return [...P, ...P.slice(1, -1).reverse()];
}
// Rend { P, faute, long } : une boucle à la bonne longueur, prête pour l'éditeur.
export function versCircuit(t, { long = parDefaut(t.m), route = 'normal', sens = 1 } = {}) {
  const B = boucler(t, sens); let res = null; for (const [mul, lar] of [[1, route], [1.18, route], [1.18, 'etroit'], [1.45, 'etroit']]) {
    const L = clamp(long * mul, 900, 14000), n = pas(L), hw = largeur('grand', lar), d = 2 * hw + 9; let P = B, l = total(P), k = L / l; P = P.map((p) => [p[0] * k, p[1] * k]); P = resample(P, Math.min(1600, Math.max(n * 2, 500))); for (let q = 0; q < 6; q++) P = doux(P, 0.5);
    P = resample(P, n); { const m = P.length; P = P.map((p, i) => { const a = P[(i + m - 2) % m], b = P[(i + 2) % m], u = b[0] - a[0], v = b[1] - a[1], w = Math.hypot(u, v) || 1; return [p[0] - (v / w) * d * 0.5, p[1] + (u / w) * d * 0.5]; }); } // chacun sur sa droite : l'aller et le retour se séparent
    P = rogner(resample(P, n)); if (P.length < 20) continue; P = resample(P, n);
    for (let r = 0; r < 7; r++) { P = denouer(P); const st = total(P) / P.length; P = resample(ecarter(P, st, d, 46), n); P = doux(doux(P, 0.5), 0.5); if (!crossings(P).length && !faults(P, 'grand', hw).length) break; }
    l = total(P); k = L / l; if (k < 1) k = Math.max(k, 0.94); P = P.map((p) => [p[0] * k, p[1] * k]); if (crossings(P).length > 1) P = denouer(P); const cx = P.reduce((s, p) => s + p[0], 0) / n, cy = P.reduce((s, p) => s + p[1], 0) / n; P = placer(P.map((p) => [p[0] - cx, p[1] - cy]), total(P) / n, 'grand'); const F = faults(P, 'grand', hw); res = { P, faute: F[0] || null, long: Math.round(total(P)), route: lar }; if (!F.length) return res;
  } return res;
}
// la fiche du circuit, telle qu'on l'enregistre
export function circuitDe(t, o = {}) { const r = versCircuit(t, o); return r && cleanTrack({ id: o.id || 'p-essai', name: o.name || t.nom, taille: 'grand', route: r.route, decor: o.decor || 'campagne', sauts: 0, raw: r.P, seed: o.seed || 1 + (Math.round(t.m) % 9000), trajet: { m: t.m, long: r.long } }); }

// une sortie inventée, pour essayer sans fichier : un départ de village, une vallée, un détour par le lac, et retour par la même route
export function exemple() {
  const E = [[0, 0], [0.4, 0.3], [1.1, 0.4], [1.7, 1.0], [2.6, 1.2], [3.1, 1.9], [4.2, 2.1], [4.9, 2.9], [5.0, 4.0], [5.9, 4.6], [7.1, 4.4], [8.0, 5.1], [8.3, 6.4], [7.4, 7.2], [6.1, 7.0], [5.2, 7.7], [3.9, 7.4], [3.0, 6.4], [3.4, 5.3], [4.4, 4.7], [5.0, 4.0], [4.9, 2.9], [4.2, 2.1], [3.1, 1.9], [2.2, 2.7], [1.0, 2.5], [0.2, 1.6], [0, 0]], P = []; for (let i = 0; i < E.length - 1; i++) { const p = E[Math.max(0, i - 1)], a = E[i], b = E[i + 1], c = E[Math.min(E.length - 1, i + 2)]; for (let k = 0; k < 14; k++) { const t = k / 14, f = (q) => 0.5 * (2 * a[q] + (b[q] - p[q]) * t + (2 * p[q] - 5 * a[q] + 4 * b[q] - c[q]) * t * t + (3 * a[q] - p[q] - 3 * b[q] + c[q]) * t ** 3); P.push([44.9 + f(1) / 111.2 + Math.sin(i * 5 + k) * 2e-5, 5.6 + f(0) / 78.8 + Math.cos(i * 3 + k * 2) * 2e-5, 420 + 40 * f(0) + 18 * Math.sin(f(1) * 2)]); } } P.push([44.9, 5.6, 420]);
  return `<gpx><trk><name>Le tour du lac à vélo</name><trkseg>${P.map((p) => `<trkpt lat="${p[0].toFixed(6)}" lon="${p[1].toFixed(6)}"><ele>${p[2].toFixed(1)}</ele></trkpt>`).join('')}</trkseg></trk></gpx>`;
}
