// À plusieurs au même endroit : même écran, écran partagé, téléphone posé à plat. Sans DOM.
import { TON } from './vision.js';
import { clamp, rng } from './util.js';
import { racerById, fightStats, raceStats } from './data/race.js';
import { placeById, placesOf } from './data/places.js';
import { adversaires, PREPA } from './pilotage.js';
import { EL } from './elec.js';

export const TEINTES = [['#e23a22', '#f3efe6', 'Rouge'], ['#2f7de0', '#f3efe6', 'Bleu'], ['#f2b21a', '#17181a', 'Jaune'], ['#2fa35a', '#f3efe6', 'Vert']];
// au football la couleur dit l'équipe : bleus et rouges, un ton par joueur
const BLEUS = [['#2f7de0', 'Bleu'], ['#8fd0ff', 'Bleu clair'], ['#1fb3a6', 'Turquoise'], ['#7f63e8', 'Violet']], ROUGES = [['#e23a22', 'Rouge'], ['#ff9a4d', 'Orange']];
export const teinte = (m, i) => { if (m.jeu !== 'foot') return i === 3 && TON.P4 ? [TON.P4, '#17181a', 'Blanc'] : TEINTES[i]; const [c, n] = m.camp === 'ensemble' ? BLEUS[i] : (i % 2 ? ROUGES : BLEUS)[i >> 1]; return [c, '#f3efe6', n]; };
// chaque jeu dit ce qu'il permet : nombre de joueurs, façon de regarder, lieux
export const JEUX_M = {
  manches: { nom: 'Manches', desc: 'Une seule caméra pour tout le monde. Celui qui sort de l\'écran perd la manche.', vues: ['meme'], n: [1, 4], cats: ['ferraille', 'dur', 'mini', 'perso'], place: 'port', bots: 3 },
  course: { nom: 'Course', desc: 'Chacun sa vue, chacun sa trajectoire, une seule ligne d\'arrivée.', vues: ['split'], n: [2, 4], cats: ['ferraille', 'dur', 'mini', 'f1', 'legende', 'perdu', 'rue', 'rallye', 'raid', 'glace', 'perso'], place: 'port', bots: 8 },
  foot: { nom: 'Football, hockey', desc: 'Les bleus contre les rouges, sur l\'herbe ou sur la glace.', vues: ['meme', 'split'], n: [2, 4], place: 'stade', bots: 0 },
  demo: { nom: 'Démolition', desc: 'Une arène, aucun sens de circulation. La dernière voiture qui roule gagne.', vues: ['meme', 'split'], n: [2, 4], cats: ['arene'], place: 'cuve', bots: 4 },
  accel: { nom: 'Accélération', desc: 'Deux couloirs, un feu. Le premier à deux passages gagnés.', vues: ['meme', 'split'], n: [2, 2], place: 'piste', bots: 0 },
  elec: { nom: 'Circuit électrique', desc: 'Quatre rails, et un seul bouton chacun : le courant. Trop de gaz dans le virage, et la voiture finit sous la table.', vues: ['meme'], n: [2, 4], cats: ['elec'], place: 'elec-salon', bots: 2 },
};
export const VUES = { meme: 'Même écran', split: 'Écran partagé' };
// touches par position, donc valables sur tous les claviers ; le nom affiché suit le clavier français
export const CMD = {
  fl: { nom: 'Flèches', k: { l: ['ArrowLeft'], r: ['ArrowRight'], gas: ['ArrowUp'], brake: ['ArrowDown'], fire: ['Enter', 'ControlRight', 'Numpad0'], turbo: ['ShiftRight', 'NumpadDecimal'], mine: ['Slash', 'Numpad1'] }, dit: 'nitro Maj droite, tir Entrée, mine « ! »' },
  zq: { nom: 'ZQSD', k: { l: ['KeyA'], r: ['KeyD'], gas: ['KeyW'], brake: ['KeyS'], fire: ['Space', 'KeyF'], turbo: ['ShiftLeft', 'KeyG'], mine: ['KeyC', 'KeyX'] }, dit: 'nitro Maj gauche, tir Espace, mine C' },
  ij: { nom: 'IJKL', k: { l: ['KeyJ'], r: ['KeyL'], gas: ['KeyI'], brake: ['KeyK'], fire: ['KeyO'], turbo: ['KeyU'], mine: ['KeyY'] }, dit: 'nitro U, tir O, mine Y' },
  m1: { nom: 'Manette 1', pad: 0 }, m2: { nom: 'Manette 2', pad: 1 }, m3: { nom: 'Manette 3', pad: 2 }, m4: { nom: 'Manette 4', pad: 3 },
};
export const PAD_DIT = 'stick ou croix, gâchettes pour accélérer et freiner, X nitro, A tir, B mine';
export const LVLS = ['Tranquilles', 'Appliqués', 'Féroces'];

export const defMulti = () => ({ jeu: 'manches', place: 'port', vue: 'meme', pose: 'droit', sens: 'cote', joueurs: 2, bots: 0, lvl: 1, tours: 3, points: 5, dist: 300, duree: 120, armes: false, boost: true, egal: true, gaz: true, auto: false, camp: 'contre', sol: 'pelouse', J: ['fl', 'zq', 'm1', 'm2'].map((cmd) => ({ cmd, car: 'mistral' })) });
export function cleanMulti(m) {
  const d = defMulti(), o = { ...d, ...(m && typeof m === 'object' ? m : {}) }, un = (v, L, x) => (L.includes(v) ? v : x), G = JEUX_M[(o.jeu = un(o.jeu, Object.keys(JEUX_M), 'manches'))];
  o.pose = un(o.pose, ['droit', 'plat'], 'droit'); o.vue = un(o.vue, G.vues, G.vues[0]); if (o.jeu === 'accel') o.vue = o.pose === 'plat' ? 'split' : 'meme'; o.sens = un(o.sens, ['cote', 'haut'], 'cote');
  o.joueurs = o.pose === 'plat' && o.jeu !== 'elec' ? 2 : clamp(Math.round(+o.joueurs) || 2, ...G.n); o.bots = clamp(Math.round(+o.bots) || 0, 0, o.jeu === 'manches' || o.jeu === 'elec' ? 4 - o.joueurs : G.bots); if (o.jeu === 'manches' && o.joueurs + o.bots < 2) o.bots = 1;
  o.lvl = un(+o.lvl, [0, 1, 2], 1); o.tours = un(+o.tours, [1, 2, 3, 5, 8], 3); o.points = un(+o.points, [3, 5, 7, 10], 5); o.dist = un(+o.dist, [200, 300, 400], 300); o.duree = un(+o.duree, [60, 120, 180, 300], 120); o.armes = !!o.armes && (o.jeu === 'manches' || o.jeu === 'course' || o.jeu === 'demo'); o.egal = !!o.egal; o.boost = o.boost !== false || !['manches', 'course', 'demo'].includes(o.jeu); if (o.jeu === 'elec' && o.tours < 3) o.tours = 5; o.gaz = !!o.gaz; o.auto = !!o.auto; o.camp = un(o.camp, ['contre', 'ensemble'], 'contre'); o.sol = un(o.sol, ['pelouse', 'glace'], 'pelouse');
  const p = placeById(o.place); if (!G.cats) o.place = o.jeu === 'foot' && o.sol === 'glace' ? 'glace' : G.place; else if (!p || !G.cats.includes(p.cat) || (o.jeu === 'manches' && p.big)) o.place = G.place;
  const pris = new Set(), libre = () => Object.keys(CMD).find((k) => !pris.has(k)); o.J = d.J.map((q, i) => { const e = Array.isArray(o.J) && o.J[i] ? o.J[i] : q; return { car: racerById(e.car) ? e.car : 'mistral', cmd: CMD[e.cmd] ? e.cmd : q.cmd }; }); for (const e of o.J) { if (pris.has(e.cmd)) e.cmd = libre(); pris.add(e.cmd); } return o;
}
// combien de vues à dessiner, et où : [x, y, largeur, hauteur] en parts d'écran, `tete` pour la vue d'en face
// les boutons des deux bouts du téléphone : la même hauteur pour l'image et pour les doigts
export const boutH = (H) => Math.round(clamp(H * 0.215, 120, 210));
export function decoupe(m, large = true, b = 0) {
  if (m.vue !== 'split') return null; const n = m.joueurs; if (m.pose === 'plat') return [{ r: [0, 0.5, 1, 0.5 - b], tete: false }, { r: [0, b, 1, 0.5 - b], tete: true }];
  if (n === 2) return m.sens === 'cote' && large ? [{ r: [0, 0, 0.5, 1] }, { r: [0.5, 0, 0.5, 1] }] : [{ r: [0, 0, 1, 0.5] }, { r: [0, 0.5, 1, 0.5] }]; return Array.from({ length: n }, (_, i) => ({ r: [i % 2 ? 0.5 : 0, i > 1 ? 0.5 : 0, 0.5, 0.5] }));
}

export function buildMulti(m, noms = [], seed = 1) {
  const place = placeById(m.place), big = !!place.big, armes = m.armes, pur = m.jeu === 'course' && !armes, up = pur ? { ...PREPA, gun: 0, armor: 0 } : { ...PREPA, gun: armes ? 2 : 0 }, S = (c) => (pur ? raceStats(c, up, big) : fightStats(c, up, big)), R = rng(seed);
  const J = m.J.slice(0, m.joueurs).map((j, i) => { const car = racerById(j.car) || racerById('mistral'); return { isPlayer: true, joueur: i, did: `j${i + 1}`, name: (noms[i] || '').trim() || `Joueur ${i + 1}`, color: teinte(m, i)[0], color2: teinte(m, i)[1], pattern: 'bandes', num: i + 1, car, up: { ...up }, stats: { ...S(car) }, skill: 0.92, aggr: 0.5, mines: armes ? 2 : 0 }; });
  // à armes égales : la voiture garde son allure et son poids, pas son avance
  if (m.egal) { const L = J.map((e) => e.stats), moy = Object.fromEntries(['vmax', 'acc', 'grip', 'hp'].map((q) => [q, L.reduce((s, e) => s + e[q], 0) / L.length])); for (const s of L) for (const q in moy) s[q] = s[q] * 0.15 + moy[q] * 0.85; }
  const B = m.bots ? adversaires(J[0].car, m.bots, m.lvl, seed, big).map((e) => { const s = pur ? raceStats(e.car, up, big) : e.stats; for (const q of ['vmax', 'acc', 'grip']) s[q] = s[q] * 0.25 + J[0].stats[q] * 0.75; return { ...e, up: { ...up }, stats: s, mines: armes ? 1 : 0 }; }) : [];
  if (m.jeu === 'elec') { // un rail par joueur, à sa couleur ; les robots prennent ce qui reste
    const C = ['gt9', 'gtv8', 'berlinette', 'rs'].map(racerById), E = [...J, ...adversaires(C[0], m.bots, m.lvl, seed)].map((e, i) => ({ ...e, car: C[i], stats: fightStats(C[i], PREPA), up: {}, color: teinte(m, i)[0], color2: '#f3efe6', robe: undefined, file: i, slot: i, ech: EL.ech }));
    return { track: m.place, E, opts: { seed, laps: m.tours, mode: 'course', unarmed: true, soft: true, special: false, sansBoost: true, countdown: 3.6, rules: { goal: 'course', arcade: { jeu: 'elec', lvl: m.lvl, tours: m.tours } } } };
  }
  let E = R.shuffle([...J, ...B]).map((e, i) => ({ ...e, slot: i })); E.sort((a, b) => (a.joueur ?? 9) - (b.joueur ?? 9)); const opts = { seed, laps: m.tours, unarmed: !armes, rubber: 0.5, countdown: 3.6, heat: 0.5, sansBoost: !m.boost };
  if (m.jeu === 'manches') Object.assign(opts, { mode: 'jeu', soft: !armes, bonus: armes || undefined, aide: true, rules: { goal: 'manches', manches: { points: m.points } } });
  else if (m.jeu === 'course') Object.assign(opts, { mode: pur ? 'course' : 'combat', wet: 0 });
  else if (m.jeu === 'demo') Object.assign(opts, { mode: 'derby', heatAt: 120 });
  else if (m.jeu === 'accel') { E = J.map((e, i) => ({ ...e, slot: i, at: { x: -205, y: i ? 4.1 : -4.1, a: 0 } })); Object.assign(opts, { mode: 'jeu', soft: true, countdown: 0, rules: { goal: 'accel', accel: { dist: m.dist, but: 'deux', auto: m.auto } } }); }
  else { // football : les joueurs se répartissent, ou se rangent tous du même côté face à des robots
    const L = [[], []]; J.forEach((e, i) => L[m.camp === 'ensemble' ? 0 : i % 2].push(e)); const n = Math.max(L[0].length, L[1].length), X = adversaires(J[0].car, 4, m.lvl, seed); for (const c of L) while (c.length < n) c.push({ ...X.pop(), skill: 0.8 + 0.08 * m.lvl });
    E = L.flatMap((c, t) => c.map((e, i) => ({ ...e, team: t ? 'rouge' : 'bleu', color: e.isPlayer ? e.color : t ? '#dd3d28' : '#2f7de0', at: { x: (t ? 1 : -1) * (24 + (i % 2) * 12), y: (i - (c.length - 1) / 2) * 14, a: t ? Math.PI : 0 } }))).map((e, i) => ({ ...e, slot: i })); Object.assign(opts, { mode: 'jeu', soft: true, rules: { goal: 'foot', foot: { duree: m.duree, buts: 7 } } });
  }
  return { track: m.place, E, opts };
}

// --- manches : la même caméra pour tous ------------------------------------------
// Le cadre suit la tête de course. Une voiture qui en sort ne marque pas ; la dernière dans l'image gagne la manche.
export class Manches {
  constructor(R, o) {
    this.R = R; const r = (this.r = R.r), T = r.track; this.multi = true; this.but = o.points || 5; this.cadre = { w: 32, h: 20 }; this.st = 'course'; this.t = 0; this.n = 1; this.k = 1; this.journal = [];
    this.L = r.racers.map((c) => { const d = c.i > T.n / 2 ? c.i - T.n : c.i; return { c, pts: 0, s: d * T.ds, i: c.i, hors: false, dehors: 0, vie: c.st.hp, mines: c.mines }; }); const m = this.L.reduce((s, e) => [s[0] + e.c.x / this.L.length, s[1] + e.c.y / this.L.length], [0, 0]); this.x = m[0]; this.y = m[1]; r.multi = this;
  }
  get dedans() { return this.L.filter((e) => !e.hors); }
  get tete() { return this.dedans.reduce((a, b) => (!a || b.s > a.s ? b : a), null); }
  suivre(dt) {
    const A = this.dedans.length ? this.dedans : this.L.filter((e) => e === this.dernier), H = this.tete || this.dernier; if (!H) return; const n = A.length || 1, mx = A.reduce((s, e) => s + e.c.x, 0) / n, my = A.reduce((s, e) => s + e.c.y, 0) / n, C = this.cadre, f = this.k;
    const lx = clamp(H.c.vx * 0.55, -C.w * 0.62 * f, C.w * 0.62 * f), ly = clamp(H.c.vy * 0.55, -C.h * 0.62 * f, C.h * 0.62 * f), k = 1 - Math.exp(-(this.st === 'pret' ? 7 : 3.2) * dt); this.x += (H.c.x * 0.55 + mx * 0.45 + lx - this.x) * k; this.y += (H.c.y * 0.55 + my * 0.45 + ly - this.y) * k;
  }
  step(dt) {
    const r = this.r, T = r.track; this.t += dt; for (const e of this.L) { let d = e.c.i - e.i; if (d > T.n / 2) d -= T.n; else if (d < -T.n / 2) d += T.n; e.s += d * T.ds; e.i = e.c.i; }
    if (this.st === 'pret') { if (this.t > 1.5) { this.st = 'course'; this.t = 0; r.halt = false; r.emit('go', {}); } this.suivre(dt); return; }
    // personne ne craque : au bout de trente secondes, le cadre se resserre
    this.k = this.st === 'course' ? clamp(1 - (this.t - 30) * 0.015, 0.3, 1) : this.k; this.suivre(dt);
    if (this.st === 'fin') { if (this.t > 2.3) { if (this.gagnant) this.finir(); else this.placer(); } return; }
    const w = this.cadre.w * this.k + 1.2, h = this.cadre.h * this.k + 1.2; for (const e of this.dedans) { const c = e.c, o = Math.abs(c.x - this.x) > w || Math.abs(c.y - this.y) > h; e.dehors = o ? e.dehors + dt : 0; if (c.dead || e.dehors > 0.3 || e.dehors && (Math.abs(c.x - this.x) > w + 5 || Math.abs(c.y - this.y) > h + 5)) this.sortir(e); if (this.dedans.length < 2) break; }
    if (this.dedans.length < 2) this.conclure(this.dedans[0] || null);
  }
  sortir(e) { const r = this.r; if (this.st !== 'course') return; e.hors = true; this.dernier = e; e.rang = this.dedans.length + 1; if (!e.c.dead) { r.emit('manche', { k: 'hors', car: e.c, x: e.c.x, y: e.c.y }); e.c.out = true; } else r.emit('manche', { k: 'casse', car: e.c }); }
  conclure(e) { this.st = 'fin'; this.t = 0; if (e) { e.pts++; e.rang = 1; this.dernier = e; if (e.pts >= this.but) this.gagnant = e; } this.journal.push(e ? e.c.did : null); this.r.emit('manche', { k: this.gagnant ? 'match' : 'gagne', car: e?.c || null, pts: e?.pts || 0, n: this.n }); }
  // un endroit dégagé pour repartir côte à côte : ni bosse, ni pont, ni épingle
  depart(i) { const T = this.r.track, lib = (j) => T.hw[j] > 4.5 && Math.abs(T.k[j]) < 0.02 && !T.haut?.[j] && !T.abri?.[j] && T.ramps.every((q) => Math.hypot(q.x - T.px[j], q.y - T.py[j]) > 22); for (let d = 0; d * T.ds < 160; d++) { const j = (i + d) % T.n; if (lib(j)) return j; } return i; }
  placer() {
    const r = this.r, T = r.track, G = this.dernier, i = this.depart(((G?.c.i ?? 0) + Math.round(6 / T.ds)) % T.n), n = this.L.length, w = T.hw[i], ec = Math.min(3.6, (2 * w - 2.8) / Math.max(1, n - 1)), deux = ec < 2.5, s0 = i * T.ds; this.n++; const ordre = this.L.slice().sort((a, b) => a.pts - b.pts || (b.rang || 0) - (a.rang || 0));
    ordre.forEach((e, k) => { const c = e.c, rg = deux ? k >> 1 : 0, o = deux ? (k % 2 ? 1 : -1) * Math.min(2, w - 1.8) : (k - (n - 1) / 2) * ec, p = T.at((s0 - rg * 6 + T.len) % T.len, o); Object.assign(c, { x: p.x, y: p.y, a: p.a, px: p.x, py: p.y, pa: p.a, vx: 0, vy: 0, vf: 0, vl: 0, w: 0, spin: 0, z: 0, pz: 0, vz: 0, air: false, i: p.i, base: s0 - rg * 6, prog: s0 - rg * 6, wrong: 0, egare: 0, slip: 0, boosting: false, out: false, dead: false, elim: null, hp: c.hpMax, nitro: 60, ammo: 100, mines: e.mines, oil: 0, flat: 0, ram: 0, hook: null, band: 1 }); if (T.el) c.el = T.elAt(p.i, p.x, p.y); c.ai.stuck = c.ai.rev = 0; e.hors = false; e.dehors = 0; e.i = c.i; e.s = s0 - rg * 6; e.rang = 0; });
    r.mines.length = r.bullets.length = r.missiles.length = r.slicks.length = 0; r.halt = true; this.st = 'pret'; this.t = 0; this.k = 1; r.emit('manche', { k: 'pret', n: this.n });
  }
  finir() { const g = this.gagnant, b = this.L.filter((e) => e !== g).sort((x, y) => y.pts - x.pts)[0]; this.R.end(g.c === this.r.player, `${g.c.name} gagne !`, `${g.pts} manche${g.pts > 1 ? 's' : ''} à ${b?.pts ?? 0}`); }
  hud() { return []; }
}

// --- fin de partie ----------------------------------------------------------------
// tout le monde a fini, ou le premier attend depuis trop longtemps
export function finiMulti(m, r) {
  const H = r.humains; if (m.jeu === 'manches' || m.jeu === 'foot' || m.jeu === 'accel') return !!r.rules?.done && r.time - r.rules.done.t > 1.4; if (m.jeu === 'demo') { const v = r.racers.filter((c) => !c.dead); return (v.length < 2 && r.time - Math.max(...r.racers.map((c) => c.deadT || 0)) > 2.2) || (H.every((c) => c.dead) && r.time - Math.max(...H.map((c) => c.deadT || 0)) > 2.6); }
  const t = Math.min(...H.map((c) => (c.finished ? c.finishTime : 1e9))), F = H.every((c) => c.finished || c.dead), d = Math.max(...H.map((c) => (c.finished ? c.finishTime : c.dead ? c.deadT : 0))); return (F && r.time - d > 2.4) || r.time - t > 40;
}
export function bilanMulti(m, r) {
  const G = r.rules?.game, L = r.racers.filter((c) => c.team === undefined || c.isPlayer), nom = (c) => ({ did: c.did, name: c.name, color: c.color, joueur: c.joueur ?? null, car: c.car.name }); let T;
  if (m.jeu === 'manches') T = G.L.slice().sort((a, b) => b.pts - a.pts).map((e) => ({ ...nom(e.c), v: e.pts, t: `${e.pts} manche${e.pts > 1 ? 's' : ''}` }));
  else if (m.jeu === 'accel') { const p = G.points; T = G.deux.map((j, i) => ({ ...nom(j.c), v: p[i], best: Math.min(...G.res.map((q) => (i ? q.lui : q.t) || 99)) })).sort((a, b) => b.v - a.v).map((e) => ({ ...e, t: `${e.v} passage${e.v > 1 ? 's' : ''}`, sub: e.best < 99 ? `meilleur : ${e.best.toFixed(3).replace('.', ',')} s` : 'aucun passage valable' })); }
  else if (m.jeu === 'foot') { const [a, b] = G.s; T = L.map((c) => ({ ...nom(c), team: c.team, v: (c.team === 'bleu' ? a - b : b - a), buts: c.score || 0 })).sort((x, y) => y.v - x.v || y.buts - x.buts).map((e) => ({ ...e, t: `${e.buts} but${e.buts > 1 ? 's' : ''}`, sub: `équipe ${e.team === 'bleu' ? 'bleue' : 'rouge'}` })); }
  else { r.rank(); T = r.order.map((c) => ({ ...nom(c), v: -c.pos, fini: c.finished, temps: c.finishTime, tours: c.lap, mort: c.dead, ko: c.kills, tm: c.deadT, ...(m.jeu === 'elec' ? { sub: c.sorties ? `${c.sorties} sortie${c.sorties > 1 ? 's' : ''} de piste` : 'pas une sortie de piste' } : {}) })); if (m.jeu === 'demo') { T = r.racers.slice().sort((a, b) => (a.dead ? a.deadT : 1e9) < (b.dead ? b.deadT : 1e9) ? 1 : -1).map((c, i) => ({ ...nom(c), v: -i, t: c.dead ? `${Math.round(c.deadT)} s` : 'debout', sub: c.kills ? `${c.kills} démolie${c.kills > 1 ? 's' : ''}` : '' })); } }
  T.forEach((e, i) => { e.pos = i && T[i - 1].v === e.v ? T[i - 1].pos : i + 1; }); const g = T.filter((e) => e.pos === 1), nul = m.jeu === 'foot' && T[0].v === 0; const s = G?.s; return { table: T, gagnants: nul ? [] : g, nul, score: m.jeu === 'foot' ? s : null };
}
// la soirée : combien de parties chacun a gagnées, par nom
export const compter = (S, out) => { const s = { ...S }; for (const g of out.gagnants) if (g.joueur !== null) s[g.name] = (s[g.name] || 0) + 1; return s; };
export const lieuxM = (jeu) => (JEUX_M[jeu].cats || []).flatMap(placesOf);
