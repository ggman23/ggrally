// Petites fonctions mathématiques partagées par la simulation et le rendu.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const wrapAngle = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const angleLerp = (a, b, t) => a + wrapAngle(b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const dist2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;

// Générateur pseudo-aléatoire reproductible (mulberry32).
export function rng(seed) {
  let s = seed >>> 0;
  const f = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => Math.floor(a + (b - a + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.chance = (p) => f() < p;
  f.shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  return f;
}

export function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const hash2 = (x, y, s) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// Bruit de valeur 2D ; `per` rend le motif répétable (0 = non répété).
export function vnoise(x, y, seed = 0, per = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const w = (n) => (per ? ((n % per) + per) % per : n);
  const a = hash2(w(xi), w(yi), seed), b = hash2(w(xi + 1), w(yi), seed);
  const c = hash2(w(xi), w(yi + 1), seed), d = hash2(w(xi + 1), w(yi + 1), seed);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
export function fbm(x, y, oct = 4, seed = 0, per = 0) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x, y, seed + i * 17, per); n += a;
    a *= 0.5; x *= 2; y *= 2; per *= 2;
  }
  return s / n;
}

export const money = (v) => Math.round(v).toLocaleString('fr-FR').replace(/[\u202f ]/g, '\u00a0') + '\u00a0₣';
export const ordinal = (n) => (n === 1 ? '1er' : n + 'e');
// un long cumul se lit en heures
export const fmtLong = (t) => (t >= 3600 ? `${Math.floor(t / 3600)} h ${fmtTime((t % 3600) + 1e-6).padStart(8, '0')}` : fmtTime(t));
export function fmtTime(t) {
  if (t == null || !isFinite(t)) return '—';
  const m = Math.floor(t / 60), s = Math.floor(t % 60), c = Math.floor((t * 100) % 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
}
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// le réglage de caméra qui vaut pour cette piste
export const camCle = (T) => (T.arena?.goal ? 'camFoot' : T.arena?.sport ? (['golf', 'billard', 'flipper', 'briques'].includes(T.arena.sport) ? 'camTable' : T.arena.sport === 'tir' ? 'camDrag' : 'camSport') : T.arena?.lane ? 'camQuil' : T.arena?.drag ? 'camDrag' : T.arena?.piege && T.arena.piege !== 'ruee' ? 'camArene' : T.def?.cat === 'elec' ? 'camElec' : T.def?.sel ? 'camSel' : T.big ? 'camBig' : 'camera');
