// Écrans du jeu à plusieurs : préparation et résultats.
import { PilotageUI } from './uipilotage.js';
import { esc, ordinal } from './util.js';
import { racerById, CLASSES } from './data/race.js';
import { placeById } from './data/places.js';
import { NATIVE } from './save.js';
import { JEUX_M, VUES, CMD, PAD_DIT, LVLS, teinte, cleanMulti } from './plusieurs.js';
import { padsLa } from './commandes.js';

const COINS = { 2: ['en bas à droite', 'en face, à gauche'], 3: ['en bas à droite', 'en bas à gauche', 'en face, à gauche'], 4: ['en bas à droite', 'en bas à gauche', 'en face, à gauche', 'en face, à droite'] }; // vu du joueur 1
const pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`;
export class MultiUI extends PilotageUI {
  constructor(app) { super(app); this.jm = 0; const o = app.opts.parties?.multi; this.poser(o || { pose: app.input.isTouch ? 'plat' : 'droit' }); }
  // la voiture à changer est celle du joueur qu'on a touché
  poser(o) { const s = cleanMulti(o); Object.defineProperty(s, 'car', { get: () => s.J[this.jm].car, set: (v) => { s.J[this.jm].car = v; }, enumerable: false }); this.x.multi = s; }
  relire() { super.relire(); if (this.s && this.x.multi) this.poser(this.x.multi); }
  cats() { return this.m === 'multi' ? JEUX_M[this.x.multi.jeu].cats || [] : super.cats(); }
  setup(m = this.m) { if (m !== 'multi') return super.setup(m); this.m = m; this.poser(this.x.multi); this.jm = Math.min(this.jm, this.x.multi.joueurs - 1); this.app.previewPure(this.cur.car, teinte(this.cur, this.jm)[0]); this.prepMulti(this.cur); }

  prepMulti(s) {
    const G = JEUX_M[s.jeu], tac = this.app.input.isTouch, plat = s.pose === 'plat', p = this.app.pro, on = (k, L) => this.chips(k, L, s[k]), f = this.fieldRow.bind(this), seul = s.joueurs === 1, L = [];
    L.push(`${this.chips('jeu', Object.entries(JEUX_M).map(([k, g]) => [k, g.nom]), s.jeu)}<p>${G.desc}</p>`);
    L.push(f('On joue comment ?', on('pose', [['droit', 'Écran devant nous'], ['plat', 'Téléphone à plat']]), plat && s.jeu === 'elec' ? 'couché entre vous, un gros bouton par joueur' : plat ? 'un joueur à chaque bout, chacun ses boutons' : tac ? 'avec des manettes ou un clavier' : 'clavier et manettes, 2 à 4 joueurs'));
    if ((!plat || s.jeu === 'elec') && G.n[1] > G.n[0]) L.push(f('Joueurs', this.chips('joueurs', Array.from({ length: G.n[1] - G.n[0] + 1 }, (_, i) => [G.n[0] + i, G.n[0] + i === 1 ? 'Seul' : G.n[0] + i]), s.joueurs)));
    L.push(`<div class="jm">${s.J.slice(0, s.joueurs).map((j, i) => { const c = racerById(j.car); return `<div class="jr" style="--c:${teinte(s, i)[0]}"><label><i></i><input type="text" maxlength="14" data-name="${i}" value="${esc(p.names[i] ?? (seul ? this.app.me().name : `Joueur ${i + 1}`))}" autocomplete="off" spellcheck="false" aria-label="Nom du joueur ${i + 1}"></label>${s.jeu === 'elec' ? '' : `<button class="btn alt" data-a="mj-car" data-v="${i}"><b>${esc(c.name)}</b><small>${esc(CLASSES[c.cls].name)}</small></button>`}${plat ? `<span class="ou">${s.jeu === 'elec' ? COINS[s.joueurs][i] : i ? 'en haut, tête-bêche' : 'en bas'}</span>` : seul ? '' : `<select data-mcmd="${i}" aria-label="Commandes du joueur ${i + 1}">${Object.entries(CMD).map(([k, q]) => `<option value="${k}" ${k === j.cmd ? 'selected' : ''}>${q.nom}</option>`).join('')}</select>`}${plat || seul ? '' : `<small class="kk">${CMD[j.cmd].k ? `${CMD[j.cmd].nom}, ${CMD[j.cmd].dit}` : PAD_DIT}</small>`}</div>`; }).join('')}</div>`);
    const pads = s.J.slice(0, s.joueurs).filter((j) => CMD[j.cmd].pad !== undefined).length; if (!plat && !seul && pads) { const n = padsLa(); if (n < pads) L.push(`<p class="ko sec">${n ? `${pl(n, 'manette')} vue${n > 1 ? 's' : ''} sur ${pads}` : 'Aucune manette vue pour l\'instant'} : branche-la, puis appuie sur un de ses boutons.</p>`); }
    if (G.cats) L.push(this.placeBtn(s.place));
    if (G.vues.length > 1 && s.jeu !== 'accel') L.push(f('Image', this.chips('vue', G.vues.map((k) => [k, VUES[k]]), s.vue), s.vue === 'split' ? 'une vue par joueur, deux fois plus de calcul' : 'tout le terrain, la même vue pour tous'));
    if (s.vue === 'split' && !plat && s.joueurs === 2) L.push(f('Partage', on('sens', [['cote', 'Côte à côte'], ['haut', 'L\'un au-dessus de l\'autre']])));
    if (s.jeu === 'manches') L.push(f('Gagne le premier à', on('points', [3, 5, 7, 10].map((n) => [n, pl(n, 'manche')]))));
    if (s.jeu === 'elec') L.push(f('Tours', on('tours', [3, 5, 8].map((n) => [n, n])))); if (s.jeu === 'course') L.push(f('Tours', on('tours', [1, 2, 3, 5, 8].map((n) => [n, n]))));
    if (s.jeu === 'foot') { L.push(f('Terrain', on('sol', [['pelouse', 'Pelouse et ballon'], ['glace', 'Glace et palet']]))); L.push(f('Durée', on('duree', [[60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min']]))); L.push(f('Équipes', on('camp', [['contre', 'Les uns contre les autres'], ['ensemble', 'Tous ensemble, contre des robots']]))); }
    if (s.jeu === 'accel') { L.push(f('Distance', on('dist', [[200, '200 m'], [300, '300 m'], [400, '400 m']]))); L.push(f('Boîte de vitesses', on('auto', [[false, 'À la main'], [true, 'Automatique']]), s.auto ? '' : plat ? 'bouton « Vitesse », à gauche' : 'la touche de tir passe les vitesses')); }
    const mb = s.jeu === 'manches' || s.jeu === 'elec' ? 4 - s.joueurs : G.bots; if (mb > 0) L.push(f('Robots en plus', this.chips('bots', (s.jeu === 'manches' || s.jeu === 'elec' ? Array.from({ length: mb + 1 }, (_, i) => i).slice(seul ? 1 : 0) : s.jeu === 'demo' ? [0, 1, 2, 4] : [0, 2, 4, 6, 8]).map((n) => [n, n || 'Aucun']), s.bots)));
    if (s.bots || (s.jeu === 'foot' && (s.camp === 'ensemble' || s.joueurs === 3))) L.push(f('Les robots', this.chips('lvl', LVLS.map((n, i) => [i, n]), s.lvl)));
    if (['manches', 'course', 'demo'].includes(s.jeu)) L.push(f('Armes', this.chips('armes', [[false, 'Carrosserie seule'], [true, 'Mitrailleuses et mines']], s.armes)));
    if (['manches', 'course', 'demo'].includes(s.jeu)) L.push(this.boostRow(s, 'Nitro'));
    if (!seul && s.jeu !== 'elec') L.push(f('Voitures', this.chips('egal', [[true, 'À armes égales'], [false, 'Chacune sa force']], s.egal), s.egal ? 'mêmes performances, quelle que soit la carrosserie' : 'une monoplace reste une monoplace'));
    if (plat && s.jeu !== 'accel' && s.jeu !== 'elec') L.push(f('Accélérateur', this.chips('gaz', [[true, 'Tout seul'], [false, 'Au pouce']], s.gaz), s.gaz ? 'on dirige, on freine, on lance la nitro' : ''));
    if (s.vue === 'split' && s.jeu !== 'accel') L.push(this.camRow(G.cats ? !!placeById(s.place).big : 'camFoot')); if (plat && !NATIVE && s.jeu !== 'elec') L.push('<p class="sec">Tiens le téléphone debout, lance la partie, puis pose-le entre vous.</p>');
    this.side('setup', 'À plusieurs', L.join(''), this.acts('Jouer'), 'multi');
  }
  launchMode() { if (this.m !== 'multi') return super.launchMode(); this.app.sound.ui('click'); return this.app.startMulti({ ...this.x.multi }); }
  retour(o) { if (o.multi) { this.setup('multi'); return; } super.retour(o); }
  loading(o) { super.loading(o); if (!o.multi) return; const m = o.multi, t = this.el.querySelector('.load p + p'); if (t) t.textContent = `${JEUX_M[m.jeu].nom}, ${pl(m.joueurs, 'joueur')}${m.bots ? `, ${pl(m.bots, 'robot')}` : ''}. ${m.pose === 'plat' ? 'Pose le téléphone entre vous.' : m.jeu === 'manches' ? 'Ne sors pas de l\'image.' : ''}`; }
  pause() {
    super.pause(); const m = this.app.multi; if (!m) return; if (m.vue !== 'split') this.el.querySelector('[data-a="cam-next"]')?.remove(); const h = this.el.querySelector('.pz h2'); if (m.pose !== 'plat' && m.joueurs > 1) h.insertAdjacentHTML('afterend', `<ul class="rap qui">${m.J.slice(0, m.joueurs).map((j, i) => `<li style="--c:${teinte(m, i)[0]}"><i></i><b>${esc(this.app.race.humains[i].name)}</b> ${CMD[j.cmd].k ? `${CMD[j.cmd].nom}, ${CMD[j.cmd].dit}` : `${CMD[j.cmd].nom}, ${PAD_DIT}`}</li>`).join('')}</ul>`);
  }

  multiResults(o, out, S) {
    const m = o.multi, g = out.gagnants, un = g[0], T = out.table, H = T.filter((e) => e.joueur !== null), f = (e) => e.t || (e.mort ? 'Épave' : e.fini ? this.tempsM(e.temps, T) : `Tour ${Math.min(e.tours + 1, m.tours)}`), t = out.nul ? 'Match nul' : g.length > 1 ? `${g.filter((e) => e.joueur !== null).map((e) => esc(e.name)).join(' et ') || 'Les robots'} ${g.length > 1 ? 'gagnent' : 'gagne'} !` : `${esc(un.name)} gagne !`, tot = Object.entries(S).sort((a, b) => b[1] - a[1]);
    this.set('res', `<div class="res"><div class="head"><h2>${t}</h2><p>${JEUX_M[m.jeu].nom}, ${esc(placeById(o.track).name)}${out.score ? `, ${out.score[0]} – ${out.score[1]}` : ''}</p></div><div class="plate scroll"><table class="tlg">${T.map((e) => `<tr class="${e.pos === 1 && !out.nul ? 'me' : ''}"><td>${out.nul ? '' : m.jeu === 'foot' ? '' : e.pos}</td><td><span class="pion" style="--c:${e.color}">${e.joueur !== null ? e.joueur + 1 : ''}</span></td><td>${esc(e.name)}<small>${esc(e.sub || e.car)}</small></td><td>${f(e)}</td></tr>`).join('')}</table></div>
      <div class="plate scroll"><h3 class="sect">La soirée</h3>${tot.length ? `<table class="tlg">${tot.map(([n, v], i) => `<tr class="${i ? '' : 'me'}"><td>${ordinal(1 + tot.filter((q) => q[1] > v).length)}</td><td>${esc(n)}</td><td>${pl(v, 'victoire')}</td></tr>`).join('')}</table>` : '<p>Aucune victoire pour l\'instant : la prochaine compte.</p>'}<div class="acts" style="margin-top:12px"><button class="btn go" data-f data-a="redo">La revanche</button><button class="btn" data-a="res-changer">Changer</button>${tot.length ? '<button class="btn alt" data-a="m-zero">Remettre à zéro</button>' : ''}<button class="btn alt" data-a="title" data-back>Menu</button></div></div></div>`); this.fin = { o, out, H };
  }
  tempsM(t, T) { const un = T[0].temps, v = (x) => `${Math.floor(x / 60)}:${(x % 60).toFixed(2).padStart(5, '0').replace('.', ',')}`; return t === un ? v(t) : `+${(t - un).toFixed(2).replace('.', ',')} s`; }

  async act(a, v, b) {
    const A = this.app, snd = (k = 'click') => A.sound.ui(k); switch (a) {
      case 'm-multi': snd(); this.carBack = null; if (A.mode === 'garage') this.setup('multi'); else A.toModes('multi'); return;
      case 'mj-car': snd(); this.jm = +v; this.s.cls = racerById(this.cur.car).cls; A.previewPure(this.cur.car, teinte(this.cur, this.jm)[0]); this.pickCar(); return;
      case 'm-zero': snd('no'); A.soiree = {}; this.multiResults(this.fin.o, this.fin.out, {}); return;
    } return super.act(a, v, b);
  }
  input(t, done) { if (t.dataset?.mcmd !== undefined) { if (done) this.commandeDe(+t.dataset.mcmd, t.value); return; } super.input(t, done); }
  // une liste déroulante par joueur ; deux joueurs n'ont jamais les mêmes touches, ils les échangent
  commandeDe(i, cmd) { const s = this.x.multi, k = s.J.findIndex((q) => q.cmd === cmd); if (k >= 0 && k !== i) s.J[k].cmd = s.J[i].cmd; s.J[i].cmd = cmd; this.keep(); this.setup(); }
}
