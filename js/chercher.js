// Chercher un nom sans se soucier des accents, des petits mots ni d'une faute de frappe.
export const sobre = (t) => t.replace(/[œŒ]/g, 'oe').replace(/[æÆ]/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’-]/g, ' ').toLowerCase().trim();
const PETITS = new Set(['le', 'la', 'les', 'l', 'de', 'du', 'des', 'd', 'au', 'aux', 'a', 'et', 'en', 'sur']);
// une faute de frappe au plus (deux dans un mot long), sur le début d'un mot
export function presque(a, b) { const m = a.length > 7 ? 2 : a.length > 3 ? 1 : 0; if (!m) return b.startsWith(a); let P = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const Q = [i]; for (let j = 1; j <= b.length; j++) Q.push(Math.min(Q[j - 1] + 1, P[j] + 1, P[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))); P = Q; } return Math.min(...P.slice(Math.max(0, a.length - m))) <= m; }
// note d'un nom pour une recherche : 3 tous les mots, 2 tous sauf les petits mots, 1 à une faute près, 0 rien
export function noter(t, nom) { const M = sobre(t).split(/\s+/).filter(Boolean), s = ` ${sobre(nom)}`, V = s.trim().split(/\s+/), G = M.filter((q) => !PETITS.has(q)); if (!M.length) return 0; if (M.every((q) => s.includes(' ' + q))) return 3; if (G.length && G.every((q) => s.includes(q.length > 3 ? q : ' ' + q))) return 2; return G.length && G.every((q) => V.some((v) => presque(q, v))) ? 1 : 0; }
