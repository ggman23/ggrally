// Les saisons et les jours de fête : ce que dit le calendrier, et ce que le joueur en veut. Logique pure.
export const SAISONS = { printemps: 'Printemps', ete: 'Été', automne: 'Automne', hiver: 'Hiver' };
export const FETES = { halloween: 'Halloween', noel: 'Noël', avril: 'Premier avril', artifice: 'Feux d\'artifice' };
const jour = (d) => (d.getMonth() + 1) * 100 + d.getDate();
export const saisonDe = (d = new Date()) => { const m = d.getMonth() + 1; return m < 3 || m === 12 ? 'hiver' : m < 6 ? 'printemps' : m < 9 ? 'ete' : 'automne'; };
// les dates sont comptées un peu large : une fête commence avant le jour dit
export function feteDe(d = new Date()) { const j = jour(d); if (j >= 1024 && j <= 1102) return 'halloween'; if (j === 1231 || j === 101) return 'artifice'; if (j >= 1216 || j <= 102) return 'noel'; if (j === 401) return 'avril'; if (j === 713 || j === 714) return 'artifice'; return null; }
export const OPT_SAISON = [['date', 'Celle du calendrier'], ...Object.entries(SAISONS), ['non', 'Aucune, comme d\'origine']];
export const OPT_FETE = [['date', 'À leur date'], ['non', 'Jamais'], ...Object.entries(FETES).map(([k, n]) => [k, `Toujours : ${n.toLowerCase().replace('noël', 'Noël').replace('halloween', 'Halloween')}`])];
export const cleanSaison = (v) => (OPT_SAISON.some(([k]) => k === v) ? v : 'date'), cleanFete = (v) => (OPT_FETE.some(([k]) => k === v) ? v : 'date');
// l'air du temps : { saison, fete }, ou null pour chacun. À Noël il neige, sauf si les saisons sont coupées.
export function airDuTemps(o = {}, d = new Date(), force = null) {
  const s = cleanSaison(o.saison), f = cleanFete(o.fete), fete = force?.fete ?? (f === 'non' ? null : f === 'date' ? feteDe(d) : f); let saison = s === 'non' ? null : s === 'date' ? saisonDe(d) : s; if (saison && fete === 'noel') saison = 'hiver'; if (saison && fete === 'halloween') saison = 'automne'; if (force?.saison) saison = force.saison; return { saison, fete };
}
// les pays où il ne neige pas et où les feuilles ne tombent guère
const SANS = new Set(['desert', 'snow', 'cuisine', 'bureau', 'etabli', 'garage', 'tropical', 'savane', 'desertnuit', 'neige', 'rneige', 'rglace', 'rcol', 'ccol', 'cblanc', 'rsafari', 'rsable', 'rpierre', 'rnuit', 'cvolcan']), DOUX = new Set(['corniche', 'riviera', 'sec', 'dunes']);
// ce que la saison peut faire à un lieu : 0 rien, 1 un peu (jamais de neige au sol), 2 tout
export const prise = (def) => (!def || def.col || SANS.has(def.theme) || def.cat === 'mini' || def.cat === 'jouet' || def.sport || def.arena?.sport ? 0 : DOUX.has(def.theme) ? 1 : 2);
const AUSTRAL = { hiver: 'ete', ete: 'doux', printemps: 'automne', automne: 'printemps' };
export const saisonIci = (def, saison) => { if (def.climat && saison) return def.climat === 'chaud' ? 'ete' : def.climat === 'sud' ? AUSTRAL[saison] || saison : def.climat === 'doux' && saison === 'hiver' ? 'doux' : saison; const p = prise(def); return !saison || !p ? null : p === 1 && saison === 'hiver' ? 'doux' : saison; };
