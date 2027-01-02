// Codes de triche. Sans DOM : on tape un mot, on reçoit un effet et une phrase à afficher.
// Les coups de pouce valent une fois à chaque saisie ; les effets restent allumés jusqu'à ce qu'on les coupe.
import { CARS, UPGRADES, ARMOIRE } from './data/cars.js';
import { tradeIn, standings } from './career.js';
import { affaires, BOSS_IDS } from './affaires.js';

export const MAGOT = 100000;
const mille = (v) => v.toLocaleString('fr-FR').replace(/\s/g, '\u00a0');
export const normal = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

// effets durables : appliqués au départ de chaque partie, sauf là où un record compte
export const EFFETS = {
  invincible: { nom: 'Invincible', dit: 'Plus rien n\'entame ta tôle.' },
  nitro: { nom: 'Nitro sans fin', dit: 'La jauge ne descend plus.' },
  munitions: { nom: 'Munitions sans fin', dit: 'Balles et arme spéciale à volonté.' },
  geant: { nom: 'Voiture géante', dit: 'Une fois et demie plus grande, trois fois plus lourde.' },
  mini: { nom: 'Rivaux miniatures', dit: 'Tous les autres roulent en modèles réduits.' },
  lune: { nom: 'Sauts lunaires', dit: 'La pesanteur est en congé : les tremplins t\'envoient loin.' },
};
// `k` : carrière nécessaire. `f` reçoit { c : carrière, p : profil, o : options } et rend la phrase, ou un refus commençant par « ! ».
const auto = (car) => ({ mot: car.id, nom: `${car.name} offerte`, dit: car.price ? 'À la place de ta voiture de carrière, qui t\'est reprise à son prix.' : 'Retour à la première voiture. L\'autre t\'est reprise à son prix.', k: 1, f: ({ c }) => { if (c.car === car.id) return `!Tu conduis déjà une ${car.name}.`; const v = tradeIn(c); c.cash += v; c.car = car.id; c.up = { engine: 0, tires: 0, armor: 0, gun: 0 }; c.health = 1; return `${car.name} livrée au garage${v ? `, ${mille(v)}\u00a0₣ de reprise` : ''}.`; } });
export const CODES = [
  { mot: 'money', alias: ['argent', 'fric', 'cash'], nom: `${mille(MAGOT)}\u00a0₣`, dit: 'Dans la poche de ton pilote et dans la caisse du garage. Autant de fois que tu veux.', f: ({ c, p }) => { if (c) c.cash += MAGOT; p.cash += MAGOT; return `+${mille(MAGOT)}\u00a0₣${c ? ' en carrière, et autant dans la caisse du garage.' : ' dans la caisse du garage.'}`; } },
  ...CARS.map(auto),
  { mot: 'tuning', alias: ['amelioration', 'ameliorations'], nom: 'Améliorations au maximum', dit: 'Moteur, pneus, blindage et mitrailleuse de ta voiture de carrière.', k: 1, f: ({ c }) => { for (const u in UPGRADES) c.up[u] = UPGRADES[u].max; c.health = 1; return 'Tout est monté au maximum.'; } },
  { mot: 'repare', alias: ['reparer', 'reparation'], nom: 'Carrosserie neuve', dit: 'Ta voiture de carrière ressort comme au premier jour.', k: 1, f: ({ c }) => { if (c.health >= 1) return '!Elle est déjà comme neuve.'; c.health = 1; return 'Carrosserie remise à neuf.'; } },
  { mot: 'arsenal', alias: ['armes'], nom: 'Soute pleine', dit: 'Huit charges de chaque arme, plus l\'éperon, le kérosène et le kit de secours.', k: 1, f: ({ c }) => { const I = c.items; I.mines = 8; I.armes = Object.fromEntries(Object.keys(ARMOIRE).filter((a) => a !== 'mine').map((a) => [a, 8])); I.spikes = I.fuel = I.kit = true; return 'La soute déborde.'; } },
  { mot: 'champion', alias: ['classement'], nom: 'Premier au classement', dit: 'Toutes les séries s\'ouvrent et le duel final t\'attend.', k: 1, f: ({ c }) => { const m = Math.max(...standings(c).filter((e) => !e.me).map((e) => e.pts)); if (c.pts > m) return '!Tu es déjà premier.'; c.pts = m + 10; return 'Te voilà premier au classement.'; } },
  { mot: 'boss', alias: ['monstres'], nom: 'Les trois monstres', dit: 'Leurs défis s\'ouvrent tout de suite, dans l\'onglet Affaires de la carrière.', k: 1, f: ({ c }) => { const a = affaires(c); if (BOSS_IDS.every((_, i) => a.cle[i + 1])) return '!Les trois défis sont déjà ouverts.'; a.cle = { 1: 1, 2: 1, 3: 1 }; return 'Le Broyeur, Mille-Tonnes et Goliath t\'attendent dans l\'onglet Affaires.'; } },
  { mot: 'carte', alias: ['missions', 'laissezpasser'], nom: 'Laissez-passer', dit: 'Toutes les régions et toutes les missions sont ouvertes, sans permis ni étoiles.', f: ({ p }) => { if (p.passe) return '!Tout est déjà ouvert.'; p.passe = true; return 'Toutes les régions et toutes les missions sont ouvertes.'; } },
  ...Object.entries(EFFETS).map(([mot, e]) => ({ mot, alias: { invincible: ['dieu', 'god'], munitions: ['balles'], geant: ['geante'], lune: ['moon'] }[mot] || [], nom: e.nom, dit: e.dit, effet: true, f: ({ o }) => { const on = !o.codes.includes(mot); o.codes = on ? [...o.codes, mot] : o.codes.filter((q) => q !== mot); return on ? `${e.nom} : activé. Retape le code pour couper.` : `${e.nom} : coupé.`; } })),
  { mot: 'normal', alias: ['stop', 'aucun'], nom: 'Tout couper', dit: 'Coupe les effets allumés. L\'argent et les voitures restent.', f: ({ o }) => { if (!o.codes.length) return '!Aucun effet n\'est allumé.'; o.codes = []; return 'Tous les effets sont coupés.'; } },
];
const MOTS = new Map(CODES.flatMap((q) => [q.mot, ...(q.alias || [])].map((m) => [m, q])));
export const codeDe = (s) => MOTS.get(normal(s)) || null;
export const MOT_MAX = Math.max(...[...MOTS.keys()].map((m) => m.length));
export const cleanCodes = (L) => (Array.isArray(L) ? [...new Set(L.filter((k) => Object.hasOwn(EFFETS, k)))] : []);
// Tape un code. Rend { ok, code, txt } ; `ok` est faux si le mot est inconnu ou sans effet.
export function taper(s, ctx) {
  const q = codeDe(s); if (!q) return { ok: false, code: null, txt: normal(s) ? `« ${String(s).trim().slice(0, 20)} » ne fait rien. La liste est juste en dessous.` : 'Tape un mot d\'abord.' };
  ctx.o.codes = cleanCodes(ctx.o.codes); if (q.k && !ctx.c) return { ok: false, code: q.mot, txt: 'Ce code sert en carrière : commence-la d\'abord.' }; const t = q.f(ctx), ok = !t.startsWith('!'); if (ok) { if (ctx.c) ctx.c.t = Date.now(); ctx.p.t = Date.now(); } return { ok, code: q.mot, txt: ok ? t : t.slice(1) };
}
// Au clavier, un code tapé à l'aveugle dans un menu marche aussi : on garde les dernières lettres.
export function aveugle(buf, ch) { const t = normal(ch); if (!t) return ['', null]; const b = (buf + t).slice(-MOT_MAX); for (let i = 0; i <= b.length - 4; i++) if (MOTS.has(b.slice(i))) return ['', b.slice(i)]; return [b, null]; }

// Là où un chrono ou une médaille se garde, les effets restent au vestiaire.
export const officiel = (o) => !!o.passe || ['tt', 'chrono', 'virage', 'qualif', 'multi', 'saga', 'wifi', 'filiere', 'gendarme', 'visite'].includes(o.kind) || (o.kind === 'jeu' && (['adresse', 'derive', 'accel', 'cote', 'record'].includes(o.jeu?.jeu) || !!o.jeu?.lecon));
// Prépare les engagés, puis la course elle-même.
const taille = (e, k, m) => ({ ...e, ech: (e.ech || 1) * k, stats: { ...e.stats, mass: e.stats.mass * m } });
export function engages(L, E) { if (!E.length) return L; return L.map((e) => (e.isPlayer ? (E.includes('geant') ? taille(e, 1.5, 3) : e) : E.includes('mini') && !e.boss ? taille(e, 0.55, 0.35) : e)); }
export function tricher(r, E) {
  const P = r.player; if (!P || !E.length) return; r.triche = { invincible: E.includes('invincible'), nitro: E.includes('nitro'), munitions: E.includes('munitions'), m0: P.mines }; if (r.triche.invincible) r.playerDmg = 0; if (E.includes('lune')) r.g = 10;
}
