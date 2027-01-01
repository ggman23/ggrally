// Copilote : lit la route devant la voiture et l'annonce, en flèches et à voix haute.
import { clamp } from './util.js';
import { NATIVE } from './save.js';

// virages d'un circuit : ceux que le tracé connaît déjà, sinon calculés sur place
export function notesOf(T) {
  if (T.carnet) return T.carnet; const N = []; if (T.arena) return (T.carnet = N);
  if (T.notes) for (const n of T.notes) N.push({ s: n.s, e: n.e, d: n.d, sev: n.sev });
  else { const c = (i) => { let s = 0; for (let q = -2; q <= 2; q++) s += T.k[(i + q + T.n) % T.n]; return s / 5; }; let i = 0; while (i < T.n) { const v = c(i); if (Math.abs(v) > 0.016) { const g = Math.sign(v); let j = i, m = 0, a = 0; while (j < T.n && c(j) * g > 0.01) { m = Math.max(m, Math.abs(c(j))); a += T.k[j] * T.ds; j++; } if (Math.abs(a) > 0.3) N.push({ s: i * T.ds, e: j * T.ds, d: g, sev: m > 0.105 ? 1 : m > 0.072 ? 2 : m > 0.046 ? 3 : m > 0.03 ? 4 : 5 }); i = Math.max(j, i + 1); } else i++; } }
  for (const r of T.ramps || []) N.push({ s: r.s, e: r.s + 8, saut: true, sev: 3, d: 0 });
  if (T.ouv) { const L = T.len, w = (s) => ((s % L) + L) % L; for (const t of T.ouv.tunnels) N.push({ s: t.a * T.ds, e: t.a * T.ds + 14, mot: 'tunnel', sev: 5, d: 0 }); for (const q of T.ouv.ponts) { const s = w(q.h * T.ds - q.r + 6); N.push({ s, e: s + 20, mot: 'pont', sev: 5, d: 0 }); } for (const q of T.ouv.niveaux) for (const i of [q.i, q.j]) { const s = w(i * T.ds - T.hw[i] - 4); N.push({ s, e: s + 12, mot: 'croisement', sev: 2, d: 0 }); } }
  N.sort((a, b) => a.s - b.s); return (T.carnet = N);
}
const DIRE = ['', 'épingle', 'serré', 'moyen', 'rapide', 'à fond'], COTE = (n) => (n.d > 0 ? 'droite' : 'gauche');
export const dire = (n) => (n.mot ? n.mot : n.saut ? 'saut' : n.sev === 1 ? `épingle ${COTE(n)}` : `${COTE(n)} ${DIRE[n.sev]}`);
export class Copilote {
  constructor(race) { this.r = race; this.N = notesOf(race.track); this.last = null; this.free = 0; }
  // prochaine note, sa distance, celle qui s'enchaîne, et ce qu'il faut dire maintenant
  read() {
    const { r, N } = this, p = r.player, T = r.track; if (!N.length || !p || p.dead || p.finished || p.pit || r.countdown > 0) return null;
    const at = (((p.prog % T.len) + T.len) % T.len), ahead = (n) => { const d = n.s - at; return d < -0.5 * T.len ? d + T.len : d; }; let best = null, bd = 1e9, k = -1; N.forEach((n, i) => { let d = ahead(n); if (d < 0 && n.e - at > (n.e - n.s) * 0.45 && n.e > at) d = 0; if (d < 0) d += T.col ? 1e9 : T.len; if (d < bd) { bd = d; best = n; k = i; } });
    const v = Math.max(12, Math.abs(p.vf)), look = clamp(v * 3.4, 45, 260); if (bd > look * 1.5) return null; const nx = N[(k + 1) % N.length], gap = (((nx.s - best.e) % T.len) + T.len) % T.len, chain = gap < Math.max(26, v * 1.1) && nx !== best ? nx : null; let say = null; const key = Math.floor((p.prog + bd) / T.len) + '/' + k;
    if (bd < look && key !== this.last) { if (this.next !== key) say = dire(best) + (chain ? `, puis ${dire(chain)}` : ''); this.last = key; this.next = chain ? Math.floor((p.prog + bd + gap) / T.len) + '/' + ((k + 1) % N.length) : null; }
    return { n: best, d: bd, chain, say, loud: best.sev <= 2 };
  }
}
let voix = null, pretes = false;
const choisir = () => { const S = globalThis.speechSynthesis; if (!S) return; const L = S.getVoices(); if (L.length) { pretes = true; voix = L.find((v) => /^fr/i.test(v.lang) && v.localService) || L.find((v) => /^fr/i.test(v.lang)) || null; } };
// dit une phrase ; la suivante coupe la précédente, comme un vrai copilote pressé
export function parler(t, vol = 1) {
  try { if (NATIVE) { NATIVE.parler?.(t, vol); return; } const S = globalThis.speechSynthesis; if (!S) return; if (!pretes) { choisir(); S.onvoiceschanged = choisir; } if (S.speaking) S.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'fr-FR'; if (voix) u.voice = voix; u.rate = 1.28; u.volume = vol; S.speak(u); } catch { /* pas de voix ici : les flèches suffisent */ }
}
export function taire() { try { if (NATIVE) NATIVE.taire?.(); else globalThis.speechSynthesis?.cancel(); } catch { /* rien à couper */ } }
// flèche dessinée selon la sévérité : plus c'est serré, plus elle se replie
const TOUR = [0, 176, 118, 84, 54, 26];
export function fleche(n, cls = '') {
  if (n.saut) return `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true"><path d="M5 40h13l12-16h13" fill="none" stroke="currentColor" stroke-width="6"/><path d="M8 25Q22 4 37 11" fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray="6 4"/><path d="m33 3 11 9-13 6z" fill="currentColor"/></svg>`;
  if (n.mot) return `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true">${{ tunnel: '<path d="M4 42V24a20 18 0 0 1 40 0v18h-9V26a11 11 0 0 0-22 0v16z" fill="currentColor"/><path d="M24 41v-5M24 32v-4" stroke="currentColor" stroke-width="4"/>', pont: '<path d="M3 25q21-19 42 0" fill="none" stroke="currentColor" stroke-width="7"/><path d="M10 42V24M24 42V17M38 42V24" stroke="currentColor" stroke-width="4"/>', croisement: '<path d="M7 7l34 34M41 7 7 41" stroke="currentColor" stroke-width="8"/>' }[n.mot]}</svg>`;
  const a = (TOUR[n.sev] * Math.PI) / 180, R = n.sev === 1 ? 9 : n.sev === 2 ? 11 : 15, y0 = 43, y1 = n.sev === 1 ? 18 : 25, x0 = n.sev < 3 ? 15 : 19, P = []; for (let i = 0; i <= 10; i++) { const t = (a * i) / 10; P.push([x0 + R * (1 - Math.cos(t)), y1 - R * Math.sin(t)]); } const e = P[10], dx = Math.sin(a), dy = -Math.cos(a), L = n.sev === 1 ? 9 : 5, bx = e[0] + dx * L, by = e[1] + dy * L, f = (v) => v.toFixed(1);
  return `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true" ${n.d < 0 ? 'style="transform:scaleX(-1)"' : ''}><path d="M${x0} ${y0}V${y1}${P.map((p) => `L${f(p[0])} ${f(p[1])}`).join('')}L${f(bx)} ${f(by)}" fill="none" stroke="currentColor" stroke-width="6.5" stroke-linejoin="round"/><path d="M${f(bx + dx * 10)} ${f(by + dy * 10)}L${f(bx - dy * 8.5)} ${f(by + dx * 8.5)}L${f(bx + dy * 8.5)} ${f(by - dx * 8.5)}z" fill="currentColor"/></svg>`;
}
