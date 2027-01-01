// À travers les époques : le même circuit en 1912, 1936, 1986 et 2026. Un lieu daté s'écrit « spa~1912 ».
export const EPOQUES = {
  1912: { an: 1912, nom: 'Les pionniers', car: 'gp12', pays: 'Chemin de terre, talus et chapeaux melon', regle: 'Ni frein à main, ni ceinture, ni bitume. Freine avant d\'y penser.', carton: ['Où l\'on voit huit messieurs très sérieux', 'conduire très vite des locomotives sans rails'], film: 1, vise: 125 },
  1936: { an: 1936, nom: 'Les géants', car: 'bolide36', pays: 'Du bitume bosselé, des haies et des bottes de paille', regle: 'Six cents chevaux sur des pneus de vélo : l\'arrière part avant toi.', carton: ['Actualités filmées', 'Trois cents à l\'heure, en casque de toile'], film: 2, vise: 140 },
  1986: { an: 1986, nom: 'Les turbos', car: 'turbo86', pays: 'Rails, bacs à graviers et caméra sur pied', regle: 'Mille chevaux et un levier. Le turbo est ton boost.', carton: ['En direct du circuit', 'Cassette numéro 4, ne pas effacer'], film: 3, vise: 150 },
  2026: { an: 2026, nom: 'Aujourd\'hui', car: 'mono', pays: 'Tout est lisse, tout est mesuré', regle: 'Plus elle va vite, plus elle colle. Freine deux fois plus tard qu\'en 1936.', carton: ['Haute définition', 'Tu es passé partout avant tout le monde'], film: 0, vise: 150 },
};
export const ANS = [1912, 1936, 1986, 2026], POINTS = [10, 7, 5, 4, 3, 2, 1, 0];
export const NOMS = { 1912: 'Terre battue', 1936: 'Bitume d\'avant-guerre', 1986: 'Années turbo', 2026: 'De nos jours' };
const memo = new Map();
// le même tracé, tel qu'on l'aurait trouvé cette année-là
export function dater(p, an) {
  const k = `${p.id}~${an}`; if (memo.has(k)) return memo.get(k); const d = { ...p, id: k, epoque: an, vieux: p.id };
  if (an === 1912) Object.assign(d, { terre: true, surf: 'terre', style: 'rally', run: 'herbe', hw: Math.min(5.6, p.hw * 0.92), mix: [['boue', 0.1, 150]] });
  else if (an === 1936) Object.assign(d, { style: 'route', run: 'herbe', hw: Math.min(5.8, p.hw * 0.95) });
  else if (an === 1986) Object.assign(d, { run: p.style === 'ville' ? p.run : 'gravier' });
  memo.set(k, d); return d;
}
// « spa~1912 » → le circuit daté ; undefined si la date ou le lieu n'existent pas
export function lieuDate(id, trouver) { if (typeof id !== 'string') return undefined; const i = id.indexOf('~'); if (i < 1) return undefined; const p = trouver(id.slice(0, i)), an = +id.slice(i + 1); return p && EPOQUES[an] && ['f1', 'legende', 'perdu'].includes(p.cat) ? dater(p, an) : undefined; }
// ce qui est gardé : le meilleur tour de chaque époque, circuit par circuit, et la meilleure série
export const cleanEpo = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {}).filter(([k, v]) => typeof k === 'string' && k.length < 40 && v && typeof v === 'object').slice(-60).map(([k, v]) => [k, { t: Object.fromEntries(ANS.filter((a) => Number.isFinite(v.t?.[a]) && v.t[a] > 0).map((a) => [a, v.t[a]])), p: Number.isFinite(v.p) ? Math.min(40, Math.max(0, v.p)) : 0, v: Number.isFinite(v.v) ? Math.max(0, v.v | 0) : 0 }]));
export const joindreEpo = (a = {}, b = {}) => { const o = { ...b }; for (const [k, e] of Object.entries(a)) { const q = o[k]; if (!q) { o[k] = e; continue; } const t = { ...q.t }; for (const [an, v] of Object.entries(e.t)) if (!(t[an] <= v)) t[an] = v; o[k] = { t, p: Math.max(q.p, e.p), v: Math.max(q.v, e.v) }; } return o; };
