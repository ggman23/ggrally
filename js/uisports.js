// Écrans des sports : préparation, joueurs, résultats. Tout vient de la fiche du sport (voir data/sports.js).
import { AideUI } from './uiaide.js';
import { TITRE } from './uiparties.js';
import { esc, money } from './util.js';
import { racerById } from './data/race.js';
import { SPORTS, FORCES_S } from './data/sports.js';
import { MATCH } from './jeux.js';
import { estSport, cleanSport, bareme, cleRecord, TEINTES } from './matchs.js';

for (const [k, s] of Object.entries(SPORTS)) TITRE[k] = s.court;
const MED = ['Or', 'Argent', 'Bronze'], pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, nbr = (n) => Math.round(n).toLocaleString('fr-FR'), HOCKEY = { car: 'mistral', n: 2, duree: 180, buts: 5, lvl: 1, mixte: false };
const unite = (S, v, duel) => (S.unite === 'coup' && !duel ? pl(v, 'coup') : `${nbr(v)} ${Math.abs(v) > 1 ? 'points' : 'point'}`), TABLES = ['golf', 'billard', 'flipper', 'briques'];
// ce qu'on garde d'une partie à l'autre : la fiche du sport, plus le nombre de joueurs
const propre = (k, o) => { if (k === 'hockey') return { ...HOCKEY, ...(o && typeof o === 'object' ? o : {}), car: racerById(o?.car) ? o.car : 'mistral' }; const { jeu, names, ...r } = cleanSport({ ...(o || {}), jeu: k, names: [] }); return { ...r, joueurs: SPORTS[k].joueurs.includes(o?.joueurs) ? o.joueurs : 1 }; };
export class SportsUI extends AideUI {
  constructor(app) { super(app); const o = app.opts.parties || {}; for (const k in SPORTS) this.x[k] = propre(k, o[k]); }
  relire() { super.relire(); if (this.s) for (const k in SPORTS) this.x[k] = propre(k, this.x[k]); }
  setup(m = this.m) { if (!SPORTS[m]) return super.setup(m); this.m = m; this.app.previewPure(this.cur.car); m === 'hockey' ? this.prepHockey(this.cur) : this.prepSport(m, this.cur); }
  prepHockey(s) {
    const S = SPORTS.hockey, f = this.fieldRow.bind(this), on = (k, L) => this.chips(k, L, s[k]);
    this.side('setup', S.nom, `<p>${S.intro}</p>${this.carBtn(s.car)}${f('Joueurs', on('n', [[1, '1 contre 1'], [2, '2 contre 2'], [3, '3 contre 3']]))}${f('Durée', on('duree', [[120, '2 min'], [180, '3 min'], [300, '5 min']]))}${f('Match en', on('buts', [[3, '3 buts'], [5, '5 buts'], [99, 'Au temps']]))}${f('Adversaires', on('lvl', MATCH.map((n, i) => [i, n])) + on('mixte', [[false, 'Même catégorie'], [true, 'Tout mélangé']]))}${this.camRow('camFoot')}`, this.acts(S.go));
  }
  prepSport(m, s) {
    const S = SPORTS[m], seul = s.joueurs === 1, bot = seul && S.vs && s.contre !== 'seul', j = { ...s, jeu: m, names: ['Moi'] }, M = seul ? bareme(j) : null, b = M && this.app.pro.best[cleRecord(j)], st = this.app.pro.sports?.[m];
    const opts = Object.entries(S.opts || {}).filter(([k]) => k !== 'contre' || seul).map(([k, [n, L]]) => this.fieldRow(n, this.chips(k, L, s[k]))).join('');
    this.side('setup', S.nom, `<p>${S.intro}</p>${this.carBtn(s.car)}${this.fieldRow('Joueurs', this.chips('joueurs', S.joueurs.map((n) => [n, n === 1 ? 'Seul' : n]), s.joueurs), !seul ? 'chacun son tour, on se passe le téléphone' : bot ? 'un robot joue en face' : '')}${seul ? '' : this.names(s.joueurs)}${opts}${bot ? this.fieldRow('Adversaire', this.chips('lvl', FORCES_S.map((n, i) => [i, n]), s.lvl)) : ''}${TABLES.includes(m) ? '' : this.camRow({ tir: 'camDrag', tirs: 'camFoot' }[m] || 'camSport')}<p class="petit">${S.garde}</p>${M ? `<div class="medals">${M.map((t, i) => `<span class="m${i} ${b && (S.moins ? b.v <= t : b.v >= t) ? 'on' : ''}"><b>${MED[i]}</b>${unite(S, t)}</span>`).join('')}</div>${b ? `<dl class="recs"><dt>Ton record</dt><dd>${unite(S, b.v)}</dd></dl>` : ''}` : st?.n && bot ? `<dl class="recs"><dt>Contre les robots</dt><dd>${pl(st.v, 'victoire')}<small>en ${pl(st.n, 'partie')}</small></dd></dl>` : ''}`, this.acts(S.go));
  }
  launchMode() {
    const m = this.m, s = this.cur, A = this.app; if (!SPORTS[m]) return super.launchMode(); A.sound.ui('click'); if (m === 'hockey') return A.startGame({ jeu: m, ...s });
    return A.startGame({ jeu: m, ...s, names: s.joueurs === 1 ? [A.me().name] : Array.from({ length: s.joueurs }, (_, i) => (A.pro.names[i] ?? '').trim() || `Joueur ${i + 1}`) });
  }
  loading(o) { super.loading(o); const S = SPORTS[o.jeu?.jeu]; if (!S) return; const h = this.el.querySelector('.load h1, .load h2'), t = this.el.querySelector('.load p + p'); if (h) h.textContent = S.nom; if (t && S.garde) t.textContent = S.garde; }

  gameResults(o, r, out) {
    const j = o.jeu, S = SPORTS[j.jeu]; if (!S || j.jeu === 'hockey') { super.gameResults(o, r, out); if (S) { const h = this.el.querySelector('.res .head p'); if (h) h.textContent = `${S.nom}, ${h.textContent.replace(/^.*?, /, '')}`; } return; }
    const T = out.table, moi = out.moi, t = !out.fini ? 'Partie arrêtée' : out.med ? (out.m >= 0 ? `${MED[out.m]} !` : unite(S, moi.total)) : out.solo ? (out.nul ? 'Match nul' : out.win ? 'Gagné !' : T.length > 2 ? `${out.pos === 2 ? 'Deuxième' : `${out.pos}e`}` : 'Perdu') : T[0].total === T[1]?.total ? 'Égalité' : `${esc(T[0].name)} gagne !`;
    const L = `<table class="tlg">${T.map((e, k) => `<tr class="${out.solo && e.moi || !out.solo && !k && out.fini ? 'me' : ''}"><td>${k + 1}</td><td>${T.length > 1 ? `<i class="dot" style="background:${TEINTES[e.i ?? k] || '#777'}"></i> ` : ''}${esc(e.name)}${e.sub ? `<small>${esc(e.sub)}</small>` : ''}</td><td>${unite(S, e.total, S.vs && !out.med)}</td></tr>`).join('')}</table>`;
    const R = `${out.med ? `<div class="medals">${out.med.map((v, i) => `<span class="m${i} ${out.fini && out.m >= 0 && out.m <= i ? 'on' : ''}"><b>${MED[i]}</b>${unite(S, v)}</span>`).join('')}</div>` : ''}<dl>${out.med && out.fini ? (out.old !== undefined ? `<dt>${out.rec ? 'Ancien record' : 'Ton record'}</dt><dd>${unite(S, out.old)}</dd>` : '<dt>Record</dt><dd>Premier résultat ici</dd>') : ''}${out.prize ? `<dt>Prime</dt><dd>${money(out.prize)}</dd>` : ''}<dt>Engin</dt><dd>${esc(racerById(j.car).name)}</dd></dl>`;
    this.set('res', `<div class="res"><div class="head"><h2>${t}</h2><p>${S.nom}${out.rec ? ', record battu' : ''}</p></div><div class="plate scroll">${L}</div><div class="plate scroll">${R}<div class="acts" style="margin-top:12px"><button class="btn go" data-f data-a="redo">Rejouer</button><button class="btn" data-a="res-changer">Changer</button><button class="btn alt" data-a="title" data-back>Menu</button></div></div></div>`); this.plusHist();
  }
  // un sport n'a rien à « replacer » sur une piste : le bouton remet la visée, ou disparaît
  pause() { super.pause(); const j = this.app.offer?.jeu?.jeu; if (!estSport(j)) return; const b = this.el.querySelector('[data-a="replacer"]'); if (!b) return; if (this.app.race.rules.game.replacer && TABLES.includes(j)) b.textContent = 'Refaire la visée'; else b.remove(); }
}
