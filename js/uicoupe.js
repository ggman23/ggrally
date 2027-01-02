// Écrans des championnats et des tournois où l'on se passe le téléphone : à qui le tour, les deux classements, les matchs, le tableau.
// Sert au contre-la-montre (m : 'tt') et aux autres épreuves (m : 'coupe', voir disciplines.js).
import { ReseauUI } from './uireseau.js';
import { TITRE } from './uiparties.js';
import { mapSvg } from './ui.js';
import { gapTxt } from './uimodes.js';
import { esc, fmtTime, ordinal } from './util.js';
import { racerById, raceStats } from './data/race.js';
import { placeById, placesOf, idCumul, soucisCumul } from './data/places.js';
import { mesureCumul } from './cumul.js';
import { exoById } from './data/adresse.js';
import * as M from './modes.js';
import * as K from './coupe.js';
import { jusqua } from './data/joueurs.js';
import { enCoursA, idA, pleine } from './attente.js';
import { enCoursM, sortirM } from './monument.js';
import { nomMonument } from './data/monuments.js';
import { COLS } from './grandscols.js';
import { profilSvg } from './profil.js';
import { DISC, DISCS, RONDES, EXOS, COTES, newCoupe, cleanOpts, lieuBonD, nomLieu, direD, duellistes } from './disciplines.js';

TITRE.coupe = 'Championnats et tournois';
// quand on l'a laissée
const quand = (d, t = new Date()) => { if (!(d > 1e12)) return ''; const a = new Date(d), j = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - new Date(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5); return j <= 0 ? '' : j === 1 ? 'laissée hier' : `laissée le ${a.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`; };
const pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, rond = (c) => `<i class="dot" style="background:${c}"></i>`, un = (v, L, d) => (L.includes(v) ? v : d), hasard = () => ((Math.random() * 1e9) | 0) || 1, PLURIEL = { 'Huitième de finale': 'Huitièmes de finale', 'Quart de finale': 'Quarts de finale', 'Demi-finale': 'Demi-finales', Finale: 'Finale' };
export const REGLE = { champ: 'Deux classements : aux points, et au cumul de toutes les manches. L\'ordre de passage est tiré au sort à chaque manche, et chacun ouvre à son tour.', tournoi: 'Un match, deux adversaires, un seul qui reste : qui gagne le plus de circuits. À égalité, le cumul départage ; s\'il est identique, le match se rejoue. Quand le compte n\'est pas rond, quelqu\'un est exempté du premier tour, ou les meilleurs perdants sont repêchés.' };
const REGLE_C = { champ: 'Une seule course chacun, sur le circuit géant : le temps total fait le classement, rien d\'autre. Dès le départ tu vois ta place parmi ceux qui sont déjà passés.', tournoi: 'Un match, une course chacun sur le circuit géant : le meilleur temps passe. Le second à partir voit en direct s\'il est en avance ou en retard.' };
// les tours d'un tableau, du premier à la finale : huitièmes, quarts, demies, finale
const LT = ['H', 'Q', 'D', 'F'], ETAPES = { H: ['Huitièmes de finale', 'Huitièmes'], Q: ['Quarts de finale', 'Quarts'], D: ['Demi-finales', 'Demies'], F: ['Finale', 'Finale'] }, etape = (n) => (n > 8 ? 'H' : n > 4 ? 'Q' : n > 2 ? 'D' : 'F');
export function cleanReglages(o) {
  const d = o && typeof o === 'object' ? o : {}, jeu = DISC[d.jeu] ? d.jeu : 'derive', D = DISC[jeu], L = (v, f, x) => (Array.isArray(v) && v.filter(f).length ? v.filter(f) : x);
  return { jeu, fmt: D.duel ? 'tournoi' : un(d.fmt, ['champ', 'tournoi'], 'tournoi'), joueurs: Math.max(D.duel ? 2 : 1, un(+d.joueurs, jusqua(), 4)), robots: un(+d.robots, [0, 4, 8, 16], 0), matchs: un(+d.matchs, [1, 2, 3], 1), parTour: d.parTour === true, vue: un(d.vue, LT, 'Q'), parT: Object.fromEntries(['cote', 'cols', 'adresse'].map((j) => [j, Object.fromEntries(LT.map((e) => [e, L(d.parT?.[j]?.[e], (id) => lieuBonD(j, id), [])]))])), rondes: un(+d.rondes, RONDES, 3), car: racerById(d.car) ? d.car : D.car, exos: L(d.exos, exoById, DISC.adresse.depart.slice()), cotes: L(d.cotes, (id) => lieuBonD('cote', id), DISC.cote.depart.slice()), cols: L(d.cols, (id) => lieuBonD('cols', id), DISC.cols.depart.slice()), ...cleanOpts(jeu, d) };
}

export class CoupeUI extends ReseauUI {
  constructor(app) { super(app); this.x.coupe = cleanReglages((app.opts.parties || {}).coupe); }
  relire() { super.relire(); if (this.s) this.x.coupe = cleanReglages(this.x.coupe); }
  cats() { return this.m === 'coupe' ? ['ferraille', 'dur', 'mini', 'f1', 'legende', 'perdu', 'rue', 'rallye', 'raid', 'glace', 'perso'] : super.cats(); }
  // --- préparer
  setup(m = this.m) { if (m !== 'coupe') { super.setup(m); if (DISC[m]) this.formuleRow(m); return; } this.m = m; this.x.coupe = cleanReglages(this.cur); this.prepCoupe(this.cur); }
  // dans l'écran de chaque épreuve : une partie simple, ou une coupe
  formuleRow(m) { const h = this.el.querySelector('.side h2'); if (this.screen !== 'setup' || !h) return; const F = [...this.el.querySelectorAll('.side .field')].find((e) => /^Joueurs/.test(e.textContent)), t = this.fieldRow('Formule', `<div class="chips" role="group"><button aria-pressed="true" data-a="setup">Une partie</button>${DISC[m].duel ? '' : `<button aria-pressed="false" data-a="cp-vers" data-v="${m}:champ">Championnat</button>`}<button aria-pressed="false" data-a="cp-vers" data-v="${m}:tournoi">Tournoi</button></div>`); if (F) F.insertAdjacentHTML('beforebegin', t); else this.el.querySelector('.side .pickb')?.insertAdjacentHTML('afterend', t); }
  // les lignes communes au chrono et aux autres épreuves
  coupeRows(s, n, fmt) {
    const T = [4, 8, 16].filter((q) => q > n), D = this.m === 'coupe' && DISC[s.jeu], t = fmt === 'tournoi';
    return `${D && !D.lieu ? (t ? this.fieldRow('Manches par match', this.chips('matchs', [[1, 'Une'], [2, 'Deux'], [3, 'Trois']], s.matchs)) : this.fieldRow('Manches', this.chips('rondes', RONDES.slice(1).map((q) => [q, q]), s.rondes))) : this.lieuxRows(s, t) + this.cumulRow(s, t)}${n > 1 && T.length && !D?.duel ? this.fieldRow('Pilotes artificiels', this.chips('robots', [[0, 'Aucun'], ...T.map((q) => [q, `Compléter à ${q}`])], s.robots > n ? s.robots : 0)) : ''}${t ? `<p><b>${this.compteS(s)}</b></p>` : ''}<p class="petit">${(this.enC(s) ? REGLE_C : REGLE)[fmt]}${n === 1 ? ' Seul, tu affrontes sept pilotes artificiels.' : ''}</p>`;
  }
  // --- cumul : tous les circuits d'une liste mis bout à bout, pour n'en faire qu'un
  enC(s) { return this.m === 'tt' && s.format !== 'un' && !!s.cumul; }
  lier(s, L) { return this.enC(s) && L.length > 1 ? [idCumul(L)] : L; }
  // ce qui empêche de partir, dit simplement
  soucisC(s) { if (!this.enC(s)) return ''; const T = s.format === 'tournoi' ? this.toursS(s) : [this.s.chrono.places]; if (!T.some((L) => L.length > 1)) return 'Un cumul demande au moins deux circuits.'; return T.filter((L) => L.length > 1).map((L) => soucisCumul(L)).find(Boolean) || ''; }
  cumulRow(s, tournoi) {
    if (this.m !== 'tt') return ''; const durs = placesOf('dur').map((q) => q.id), C = this.s.chrono.places, bad = this.soucisC(s), T = s.cumul && !bad ? (tournoi ? this.toursS(s) : [C]) : [], st = raceStats(racerById(s.car), s.tuned ? M.tuneOf(this.app.pro, s.car) : {}, T.length && !!placeById(T[0][0]).big), ste = s.voit === 'eng' && T.length ? (() => { const E = this.voitC(s).eng; return (id) => raceStats(racerById(E[id]), {}, !!placeById(id).big); })() : st;
    const E = tournoi ? this.etapesS(s) : [], G = [...new Map(T.map((L, k) => [L.join(), [L, k]])).values()], dit = G.map(([L, k]) => { const q = mesureCumul(L, ste), t = (q.t * s.laps) / 60, dure = t < 1.25 ? 'une minute' : t < 1.75 ? 'une minute et demie' : `${Math.round(t)} minutes`; if (G.length > 1) return `${ETAPES[E[k]][1]} : ${pl(L.length, 'circuit')}, environ ${dure} par personne.`; return `${pl(L.length, 'circuit')} d'affilée, ${q.km.toFixed(1).replace('.', ',')} km le tour : ${s.laps > 1 ? `${s.laps} tours, ` : ''}environ ${dure} par personne.`; });
    return `${this.fieldRow('Enchaînement', this.chips('cumul', [[false, 'Un circuit après l\'autre'], [true, 'Cumul : un seul circuit géant']], !!s.cumul), s.cumul ? 'chaque tour traverse tous les circuits, sans s\'arrêter' : '')}${s.cumul ? (bad ? `<p class="ko" role="alert"><b>${bad}</b></p>` : `<p><b>${dit.join('<br>')}</b></p>`) + (!s.parTour && C.join() !== durs.join() ? `<div class="acts"><button class="btn" data-a="cumul-durs">Les ${durs.length} circuits difficiles</button></div>` : '') : ''}`;
  }
  // --- les circuits : une seule liste, ou une par tour du tournoi
  inscrits(s) { const n = this.m === 'coupe' ? s.joueurs : s.players; return this.m === 'coupe' && DISC[s.jeu].duel ? n : n + this.robotsDe(s, n); }
  etapesS(s) { return K.effectifs(this.inscrits(s)).map(etape); }
  // la liste d'un tour, telle qu'elle est rangée ; vide : comme au tour d'avant
  propreT(s, e) { return this.m !== 'coupe' ? this.s['chrono' + e].places : s.jeu === 'derive' ? this.s['coupe' + e].places : s.parT[s.jeu][e]; }
  communs(s) { return this.m === 'coupe' ? this.lieuxC(s) : this.s.chrono.places; }
  toursS(s) { if (this.m === 'coupe' && !DISC[s.jeu].lieu) return this.etapesS(s).map(() => Array.from({ length: s.matchs }, () => '-')); let av = this.communs(s); return this.etapesS(s).map((e) => { const P = s.parTour ? this.propreT(s, e).filter((q) => this.m !== 'coupe' || lieuBonD(s.jeu, q)) : []; return (av = P.length ? P : av); }); }
  titreMulti(k) { const e = /^(chrono|coupe)([HQDF])$/.exec(k); return e && ETAPES[e[2]][0]; }
  lieuxRows(s, tournoi) {
    const nomme = (L) => esc(L.map((q) => placeById(q).name).join(', ')), bouton = (k, t, sous, vide) => `<button class="pickb multi" data-a="pick-multi" data-v="${k}"><span><b>${t}</b><small>${sous}</small></span><em>${vide ? 'Choisir' : 'Changer'}</em></button>`, piste = this.m !== 'coupe' || s.jeu === 'derive', cle = this.m === 'coupe' ? 'coupe' : 'chrono', C = this.communs(s), seul = () => bouton(cle, C.length ? pl(C.length, 'circuit') : 'Choisis les circuits', C.length ? nomme(C) : 'Autant que tu veux, dans l\'ordre voulu', !C.length);
    if (!tournoi) return piste ? seul() : this.cartesL(s, C);
    const E = this.etapesS(s), choix = E.length > 1 ? this.fieldRow('Circuits de chaque match', this.chips('parTour', [[false, 'Les mêmes à chaque tour'], [true, 'D\'autres à chaque tour']], s.parTour)) : ''; if (!s.parTour || E.length < 2) return choix + (piste ? seul() : this.cartesL(s, C));
    // le premier tour part de la liste commune
    const un = this.propreT(s, E[0]); if (!un.length) un.push(...C); if (piste) return choix + E.map((e, k) => { const L = this.propreT(s, e); return bouton(cle + e, L.length ? `${ETAPES[e][0]} : ${pl(L.length, 'circuit')}` : ETAPES[e][0], L.length ? nomme(L) : k ? 'Pas encore choisis : comme au tour d\'avant' : 'Choisis les circuits', !L.length); }).join('');
    if (!E.includes(s.vue)) s.vue = E[0]; const L = this.propreT(s, s.vue); return `${choix}${this.fieldRow('Tour', this.chips('vue', E.map((e) => [e, `${ETAPES[e][1]}${this.propreT(s, e).length ? ` : ${this.propreT(s, e).length}` : ''}`]), s.vue), L.length ? '' : 'rien de choisi : comme au tour d\'avant')}${this.cartesL(s, L)}`;
  }
  cartesL(s, L) { return `<div class="exos ${s.jeu === 'cote' ? 'monts' : s.jeu === 'cols' ? 'cols' : ''} num">${(s.jeu === 'cote' ? COTES : s.jeu === 'cols' ? COLS : EXOS).map((q) => { const k = L.indexOf(q.id); return `<button data-a="cp-lieu" data-v="${q.id}" aria-pressed="${k >= 0}">${s.jeu === 'cote' ? mapSvg(q.id) : s.jeu === 'cols' ? profilSvg(q, { petit: true, sens: s.sens }) : this.exoSvg(q)}<b>${esc(q.court || q.name)}</b>${k >= 0 ? `<em>${k + 1}</em>` : ''}</button>`; }).join('')}</div>`; }
  // ce que ça fait en tout, pour choisir en connaissance de cause
  compteS(s) {
    const T = this.toursS(s).map((L) => this.lier(s, L)), E = K.effectifs(this.inscrits(s)), M = E.map((n) => Math.floor(n / 2)), nb = M.reduce((a, b) => a + b, 0), D = this.m === 'coupe' && DISC[s.jeu], n = T[0].length, egal = T.every((L) => L.length === n), mot = D && !D.lieu ? 'manche' : 'circuit', tous = this.inscrits(s) === (this.m === 'coupe' ? s.joueurs : s.players), pas = M.reduce((a, q, k) => a + q * T[k].length * (D?.duel ? 1 : 2), 0); if (!n) return '';
    return `${!egal ? 'Chaque match se joue sur tous les circuits de son tour.' : n === 1 ? `Chaque match se joue sur ${mot === 'manche' ? 'une seule manche' : this.enC(s) ? 'une seule course' : 'un seul circuit'}.` : mot === 'manche' ? `Chaque match se joue en ${n} manches.` : `Chaque match se joue sur ${n} circuits, l'un après l'autre.`} En tout : ${pl(nb, 'match').replace(' ', '\u00a0')}${tous ? `, ${pl(pas, D?.duel ? 'partie' : 'passage').replace(' ', '\u00a0')}` : ''}.`;
  }
  robotsDe(s, n) { return n === 1 ? 7 : Math.max(0, (s.robots || 0) - n); }
  // tout ce qui attend sa suite : on reprend l'une, on efface l'autre, et on peut toujours en lancer une nouvelle
  reprise(k) {
    const p = this.app.pro, L = enCoursA(p, k), T = this.toutA ? L : L.slice(0, 2); if (!L.length) return '';
    return `<div class="attente"><h3>${L.length > 1 ? `${L.length} compétitions en cours` : 'Une compétition en cours'}</h3><p class="petit">Si tu en lances une autre, ${L.length > 1 ? 'celles-ci t\'attendent' : 'celle-ci t\'attend'} ici.</p>${T.map((c) => { const la = c === p[k], id = c.mon ? c.mon : idA(c), [t, d] = this.direA(c); return `<div class="att"><span><b>${esc(t)}</b><small>${esc(d)}</small></span><button class="btn go" data-a="att-go" data-v="${c.mon ? 'm' : la ? 'ici' : 'a'}:${id}">Reprendre</button><button class="btn alt" data-a="att-non" data-v="${c.mon ? 'm' : la ? 'ici' : 'a'}:${id}" aria-label="Effacer ${esc(t)}">Effacer</button></div>`; }).join('')}${L.length > 2 ? `<button class="btn alt" data-a="att-tout">${this.toutA ? 'Montrer moins' : L.length > 3 ? `Voir les ${L.length - 2} autres` : 'Voir l\'autre'}</button>` : ''}</div>`;
  }
  // ce qu'on joue, qui joue, et où l'on en est
  direA(c) {
    const n = c.places.length, N = c.players.map((e) => e.name), qui1 = N.length > 1 ? N[K.qui(c)] : '', dit = N.length > 4 ? `${N.slice(0, 3).join(', ')} et ${N.length - 3} autres` : N.join(', '), D = c.jeu && DISC[c.jeu.jeu], seul = !c.tn && !c.mon && n < 2;
    const t = c.mon ? nomMonument(c.mon) : `${D ? `${D.nom} : ` : ''}${c.tn ? 'tournoi' : seul ? (D && !D.lieu ? 'défi' : this.lieuDit(c)) : `championnat, ${n} ${D && !D.lieu ? 'manches' : 'circuits'}`}`, ou = c.mon ? `étape ${Math.min(c.round + 1, n)} sur ${n}` : c.tn || seul ? '' : `${c.round + 1} sur ${n}${D && !D.lieu ? '' : `, ${this.lieuDit(c)}`}`;
    return [t[0].toUpperCase() + t.slice(1), [dit, racerById(c.jeu ? c.jeu.car : c.car).name, !c.jeu && M.route(K.lieuC(c)) && seul ? (c.reverse ? 'en descente' : 'en montée') : '', ou, qui1 && !c.tn ? `à ${qui1} de passer` : '', quand(c.d)].filter(Boolean).join(' · ')];
  }
  prepCoupe(s) {
    const D = DISC[s.jeu], duel = D.duel, n = s.joueurs;
    this.app.previewPure(s.car); this.side('setup', 'Championnats et tournois', `${this.reprise('coupe')}<p>Chacun son tour, on se passe le téléphone. Le contre-la-montre a les mêmes formules, dans son propre écran.</p>${this.fieldRow('Épreuve', `<div class="chips" role="group"><button data-a="m-tt">Contre-la-montre</button>${DISCS.map((k) => `<button data-a="cp-jeu" data-v="${k}" aria-pressed="${k === s.jeu}">${esc(DISC[k].nom)}</button>`).join('')}</div>`, D.dit)}
      ${duel ? '' : this.fieldRow('Formule', this.chips('fmt', [['champ', 'Championnat'], ['tournoi', 'Tournoi']], s.fmt))}${this.joueursA(s, duel ? jusqua(16, 2) : jusqua())}${this.coupeRows(s, n, s.fmt)}${this.carBtn(s.car)}${Object.entries(D.opts).map(([k, [t, V]]) => this.fieldRow(t, this.chips(k, V, s[k]))).join('')}`, this.acts(s.fmt === 'champ' ? 'Ouvrir le championnat' : 'Tirer au sort'));
  }
  lieuxC(s) { return s.jeu === 'adresse' ? s.exos : s.jeu === 'cote' ? s.cotes : s.jeu === 'cols' ? s.cols : s.jeu === 'derive' ? this.s.coupe.places.filter((q) => lieuBonD('derive', q)) : Array.from({ length: s.fmt === 'champ' ? s.rondes : 1 }, () => '-'); }
  launchMode() {
    if (this.m !== 'coupe') return super.launchMode(); const A = this.app, s = cleanReglages(this.cur), places = this.lieuxC(s), tours = s.fmt === 'tournoi' ? this.toursS(s) : null; if (!(tours ? tours[0] : places).length) { A.sound.ui('no'); this.el.querySelector('.side h2')?.insertAdjacentHTML('afterend', '<p class="ko" role="alert"><b>Choisis d\'abord au moins un circuit.</b></p>'); return; }
    if (pleine(A.pro, 'coupe')) return this.tropA(); A.sound.ui('click'); A.libererCoupe(); A.pro.coupe = newCoupe({ jeu: s.jeu, car: s.car, opts: s, players: this.tables(s.joueurs).map((j) => j.nom), places, tours, robots: this.robotsDe(s, s.joueurs), seed: hasard() }); A.savePro(); this.debutC();
  }
  // un tournoi commence par son tableau, un championnat par le premier passage
  debutC() { return this.app.cc().tn ? this.tableauT(true) : this.turn(); }
  reprendreC() { const c = this.app.cc(); if (!c) return this.setup(); if (c.tn) return K.matchC(c).w === null ? this.turn() : this.app.apresMatch(); const P = K.passants(c), r = c.results[c.round] || []; return c.turn === P.length - 1 && P.every((i) => r[i]) ? this.chronoRound() : this.turn(); }

  // --- dire
  enClair(c, v) { return c.jeu ? direD(c, v) : v === null ? 'Pas de temps' : fmtTime(v); }
  ecart(c, v, ref) { return c.haut || c.jeu && DISC[c.jeu.jeu].u ? direD(c, v) : v === null ? this.enClair(c, v) : gapTxt(v - ref); }
  teinte(c, i) { return c.players[i]?.tint || '#777'; }
  nomC(c, i) { return K.everyone(c)[i]?.name || ''; }
  lieuDit(c, k = c.round) { return c.jeu ? nomLieu(c, k) : placeById(K.lieuC(c, k)).name; }
  ratT(c, e) { if (c.tir && e.time !== null) return `<small class="${e.fau ? 'ko' : 'good'}">${e.fau ? `${e.fau} faute${e.fau > 1 ? 's' : ''}` : 'sans faute'}</small>`; return c.portes && e.rat ? `<small class="ko">${e.rat} porte${e.rat > 1 ? 's' : ''} ratée${e.rat > 1 ? 's' : ''}</small>` : ''; }
  moiC(c, i) { return c.players.length === 1 && i === 0 ? 'me' : ''; }
  suiteTxt(c) { const P = K.passants(c); return c.turn + 1 < P.length ? `Au tour de ${esc(c.players[P[c.turn + 1]].name)}` : c.tn ? 'La suite du match' : 'Classement'; }

  // --- à qui le tour
  turn() {
    const c = this.app.cc(), P = K.passants(c), i = K.qui(c), who = c.players[i], multi = c.players.length > 1, t = c.tn, tt = !c.jeu, id = K.lieuC(c), vu = K.roundTable(c).filter((e) => e.time !== null && !e.bot && (!t || e.i === K.matchC(c).a || e.i === K.matchC(c).b)), rec = tt && M.recOf(this.app.pro, M.chronoOffer(c)), D = c.jeu && DISC[c.jeu.jeu], n = t ? K.manchesT(c) : c.places.length, k = t ? c.round - K.debutT(c) : c.round, avant = t ? K.etatM(c).L : []; const auto = tt ? M.voitureC(c) : c.jeu.car; this.app.previewPure(auto || c.gar[0], multi ? who.tint : null);
    const titre = c.duel ? duellistes(c).map((q) => esc(c.players[q].name)).join(' contre ') : multi ? `À toi, <span style="color:${who.tint};-webkit-text-stroke:1.5px #17181a;paint-order:stroke">${esc(who.name)}</span>` : t ? `Contre ${esc(this.nomC(c, K.matchC(c).a === i ? K.matchC(c).b : K.matchC(c).a))}` : c.mon ? `Étape ${c.round + 1} sur ${n}` : c.places.length > 1 ? `Manche ${c.round + 1} sur ${c.places.length}` : 'À toi de jouer';
    const svg = c.mon ? '' : tt || D.lieu === 'place' ? mapSvg(id) : D.lieu === 'exo' ? this.exoSvg(exoById(id)) : '', quoi = tt ? `${c.mon ? pl(placeById(id).cumul?.length || 1, 'circuit') : M.route(id) ? (c.reverse ? 'une descente' : 'une montée') : pl(c.laps, 'tour')}${M.direOpts(c).filter((t) => t !== 'sens inverse' || !M.route(id)).map((t) => `, <b>${t}</b>`).join('')}${c.eng ? `, <b>${M.enginsC(c) ? 'un engin par circuit' : esc(racerById(auto).name)}</b>` : ''}` : esc(D.lieu ? `${D.nom}, ${racerById(c.jeu.car).name}` : racerById(c.jeu.car).name), rang = n > 1 && !(c.mon && !multi) ? `, ${c.mon ? 'étape' : tt || D.lieu ? 'circuit' : 'manche'} ${k + 1} sur ${n}` : '';
    const ordre = !t && multi ? `<ol class="ordre">${P.map((q, x) => `<li class="${x < c.turn ? 'fait' : x === c.turn ? 'la' : ''}">${rond(this.teinte(c, q))}${esc(c.players[q].name)}</li>`).join('')}</ol>` : '';
    this.side('turn', titre, `${t ? this.affiche(c) : ''}<div class="where ${svg ? '' : 'seul'}">${svg}<div><h3>${esc(tt || D.lieu ? this.lieuDit(c) : D.nom)}</h3><p>${quoi}${rang}</p>${tt && placeById(id).cumul && !c.mon ? `<p class="petit">${esc(placeById(id).blurb)}</p>` : ''}</div></div>${ordre}${this.avantEtape(c)}${tt && c.gar ? this.choixG(c, i) : tt && M.enginsC(c) ? this.listeE(M.lieuxPlats([id]), c.eng) : ''}${vu.length ? `<table>${vu.map((e) => `<tr><td>${t ? '' : e.pos}</td><td>${rond(this.teinte(c, e.i))}</td><td>${esc(e.name)}${this.autoDe(c, e.i)}${this.ratT(c, e)}</td><td>${this.enClair(c, e.time)}</td></tr>`).join('')}</table>` : multi && !c.duel ? `<p>${t ? (c.turn ? `${esc(this.nomC(c, P[0]))} n'a rien marqué ici : va au bout, et le circuit est à toi.` : K.belle(c) === i ? 'Tu mènes : à toi d\'ouvrir le dernier circuit.' : 'Tu ouvres la piste : à toi de fixer la marque.') : c.turn ? 'Personne n\'a encore rien marqué ici : à toi.' : 'Personne n\'est encore passé ici : à toi de fixer la marque.'}</p>` : ''}${avant.length ? this.scoresT(c, avant) : ''}${rec && rec.race[c.laps] && !c.mon ? `<p>Record du circuit sur ${pl(c.laps, 'tour')} : ${fmtTime(rec.race[c.laps].t)}, par ${esc(rec.race[c.laps].n)}.</p>` : ''}${tt && vu.length && multi ? `<p>${vu.length > 1 ? 'Les fantômes des autres rouleront avec toi, chacun dans sa couleur.' : 'Son fantôme roulera avec toi.'}</p>` : ''}${c.duel ? `<p>${esc(D.dit)} ${esc(who.name)} commence.</p>` : ''}`,
      `<button class="btn go" data-f data-a="chrono-run" ${auto ? '' : 'disabled'}>${!auto ? 'Choisis ta voiture' : multi ? (c.duel ? 'On joue' : 'Je suis prêt') : tt ? 'Courir' : 'Je passe'}</button>${t ? '<button class="btn" data-a="cp-tab">Le tableau</button>' : ''}<button class="btn alt" data-a="title" data-back>Plus tard</button><button class="btn alt" data-a="cp-stop">Arrêter là</button>`);
  }
  avantEtape() { return ''; }

  // --- quelles voitures : la même partout, une par circuit, ou un lot où chacune ne sert qu'une fois
  listeP(s) { return [...new Set(s.format === 'tournoi' ? this.toursS(s).flat() : this.s.chrono.places)]; }
  voitC(s) { const v = s.format === 'un' || s.format === 'mon' ? 'une' : s.voit, L = v === 'une' ? [] : this.listeP(s); return v === 'eng' && L.length ? { eng: M.completer(L, s.eng) } : v === 'gar' && s.format === 'champ' && !this.enC(s) && L.length > 1 ? { gar: M.garage(L, s.gar) } : {}; }
  listeE(L, E) { return `<ol class="lotv">${L.map((id) => `<li><span>${esc(placeById(id).name)}</span><b>${esc(racerById(E[id])?.name || '')}</b></li>`).join('')}</ol>`; }
  voitRow(s) {
    const L = this.listeP(s), garOk = s.format === 'champ' && !this.enC(s) && L.length > 1, v = s.voit === 'gar' && !garOk ? 'une' : s.voit, X = this.voitC(s), t = this.fieldRow('Voitures', this.chips('voit', [['une', 'La même partout'], ['eng', 'Un engin par circuit'], ...(garOk ? [['gar', 'Chacune une seule fois']] : [])], v), { eng: this.enC(s) ? 'elle change à l\'entrée de chaque circuit, sans t\'arrêter' : 'tout le monde prend la même, et elle change à chaque circuit', gar: `${pl(L.length, 'circuit')}, ${pl(L.length, 'voiture')} : à toi de décider laquelle va où` }[v] || '');
    if (v === 'une' || !L.length) return t + this.carBtn(s.car); const rang = (k, a, h, c) => `<li><button data-a="${a}" data-v="${k}"><span>${h}</span><b>${esc(racerById(c).name)}</b><em>Changer</em></button></li>`;
    return `${t}<ol class="lotv">${X.eng ? L.map((id) => rang(id, 'voit-eng', esc(placeById(id).name), X.eng[id])).join('') : X.gar.map((c, i) => rang(i, 'voit-gar', `Voiture ${i + 1}`, c)).join('')}</ol><div class="acts"><button class="btn" data-a="voit-has">Au hasard</button><button class="btn" data-a="voit-bon">Les mieux adaptées</button></div>`;
  }
  // on choisit une voiture du lot avec l'écran ordinaire : la voiture du réglage est mise de côté le temps du choix
  prendre4(s, k, id, car) { this.place4 = { k, id, garde: s.car, t: s.voit }; s.car = car; this.s.cls = (id && M.adaptees([id]).length ? 'ici' : racerById(car).cls); this.pickCar(); }
  poser4() { const q = this.place4, s = this.s.tt; if (!q) return; this.place4 = null; if (q.t === 'eng') s.eng = { ...M.completer(this.listeP(s), s.eng), [q.k]: s.car }; else { const G = M.garage(this.listeP(s), s.gar), j = G.indexOf(s.car); if (j >= 0) G[j] = G[q.k]; G[q.k] = s.car; s.gar = G; } s.car = q.garde; this.keep(); }
  // à toi : quelle voiture pour ce circuit, avec ce que vaut chacune ici
  choixG(c, i) {
    const R = M.reste(c, i), v = M.voitureC(c, i), fige = !!c.results[c.round]?.[i], o = M.chronoOffer(c), P = M.parsGar(c, this.app.track(o.track, o.reverse), o); if (fige) return `<p>Ta voiture ici : <b>${esc(racerById(v).name)}</b>. Elle est engagée, elle ne change plus.</p>`;
    return `<h3 class="sub">${R.length > 1 ? 'Laquelle mets-tu ici ?' : 'Il ne te reste qu\'elle'}</h3><div class="exos arc gar1">${R.slice().sort((a, b) => P[a] - P[b]).map((id) => `<button data-a="voit-ici" data-v="${id}" aria-pressed="${id === v}"><b>${esc(racerById(id).name)}</b><small>Un bon tour ici : ${fmtTime(P[id])}</small></button>`).join('')}</div>${R.length > 1 ? `<p class="petit">Une fois prise, elle ne resservira plus. ${pl(c.places.length - c.round - 1, 'circuit')} à suivre : ${c.places.slice(c.round + 1).map((q) => esc(placeById(q).name)).join(', ')}.</p>` : ''}`;
  }
  autoDe(c, i) { const id = !c.gar ? null : i < c.players.length ? c.choix?.[i]?.[c.round] : c.bots[i - c.players.length]?.g?.[c.round]; return id ? `<small>${esc(racerById(id)?.name || '')}</small>` : ''; }
  // un match, circuit par circuit, et le cumul
  scoresT(c, L, e = K.etatM(c)) { const m = K.matchC(c), cas = (v, g) => `<td class="${g ? 'g' : ''}">${this.enClair(c, v)}</td>`; return `<table class="mduo"><thead><tr><th></th>${[m.a, m.b].map((i) => `<th>${rond(this.teinte(c, i))}${esc(this.nomC(c, i))}</th>`).join('')}</tr></thead>${L.map((q) => `<tr><td>${esc(this.lieuDit(c, q.k))}</td>${cas(q.va, q.g === m.a)}${cas(q.vb, q.g === m.b)}</tr>`).join('')}${L.length > 1 ? `<tr class="ttl"><td>Cumul</td>${cas(e.ta, 0)}${cas(e.tb, 0)}</tr>` : ''}</table>`; }
  // les deux adversaires du match en cours, et le compte
  affiche(c) { const t = c.tn, m = K.matchC(c), e = K.etatM(c), q = (i) => `<b class="${this.moiC(c, i)}">${rond(this.teinte(c, i))}${esc(this.nomC(c, i))}</b>`; return `<div class="vs"><small>${K.nomTour(K.effectif(t.T[t.t]))}${m.r ? ', match rejoué' : ''}</small><div>${q(m.a)}<em>${K.manchesT(c) > 1 ? `${e.pa} – ${e.pb}` : 'contre'}</em>${q(m.b)}</div></div>`; }

  // --- fin d'une manche de championnat : la manche, puis les deux classements
  chronoRound() {
    const c = this.app.cc(), T = K.roundTable(c), G = K.chronoTable(c), H = K.cumulTable(c), last = c.round >= c.places.length - 1, multi = c.players.length > 1, champ = c.places.length > 1, ref = T[0].time, D = c.jeu && DISC[c.jeu.jeu], cumul = D ? D.total : 'Temps cumulé', cl = (L) => { const V = L.filter((e) => e.pos === 1); return V.length > 1 ? 'Égalité en tête' : esc(V[0].name); };
    const t = !champ ? `${esc(T[0].name)} l'emporte` : !last ? `Manche ${c.round + 1}` : multi ? (G[0].i === H[0].i && cl(G) === cl(H) ? `${cl(G)} gagne tout !` : 'Championnat terminé') : G[0].i === 0 ? 'Champion !' : `${ordinal(G.find((e) => e.i === 0).pos)} au final`;
    const sub = champ && last && !(G[0].i === H[0].i) ? `Aux points : ${cl(G)}. ${D && c.haut ? 'Au total' : 'Au cumul'} : ${cl(H)}.` : `${D ? `${D.nom}${D.lieu ? `, ${esc(this.lieuDit(c))}` : ''}` : `${[esc(this.lieuDit(c)), pl(c.laps, 'tour'), ...M.direOpts(c)].join(', ')}`}`, rang = (L, f) => `<table>${L.map((e) => `<tr class="${this.moiC(c, e.i) || (multi && last && e.pos === 1 ? 'me' : '')}"><td>${e.pos}</td><td>${rond(this.teinte(c, e.i))}</td><td>${esc(e.name)}</td><td>${f(e)}</td></tr>`).join('')}</table>`;
    this.set('round', `<div class="res ${champ ? 'cla3' : ''}"><div class="head"><h2>${t}</h2><p>${sub}</p></div>
      <div class="plate scroll">${champ ? `<h3 class="sect">${esc(this.lieuDit(c))}</h3>` : ''}<table>${T.map((e) => `<tr class="${this.moiC(c, e.i)}"><td>${e.pos}</td><td>${rond(this.teinte(c, e.i))}</td><td>${esc(e.name)}${this.autoDe(c, e.i)}${e.best && !D && !c.tir ? `<small>tour en ${fmtTime(e.best)}</small>` : ''}${this.ratT(c, e)}</td><td>${e.pos === 1 && e.time !== null ? this.enClair(c, e.time) : this.ecart(c, e.time, ref)}${champ ? `<small>${e.pts} pts</small>` : ''}</td></tr>`).join('')}</table></div>
      ${champ ? `<div class="plate scroll"><h3 class="sect">Aux points</h3>${rang(G, (e) => `${e.pts} pts`)}</div><div class="plate scroll"><h3 class="sect">${cumul}</h3>${rang(H, (e) => `${e.pos === 1 ? this.enClair(c, e.time) : this.ecart(c, e.time, H[0].time)}${e.nul ? '*' : ''}`)}${H.some((e) => e.nul) ? `<p class="petit">* ${c.haut ? 'Un passage raté compte zéro.' : `Un passage raté compte le plus mauvais résultat de la manche, plus ${c.jeu ? c.pen : 60} ${D?.u ? `${D.u}s` : 'secondes'}.`}</p>` : ''}</div>` : ''}
      <div class="plate pied"><div class="acts">${last ? '<button class="btn go" data-f data-a="chrono-end">Terminer</button>' : `<button class="btn go" data-f data-a="chrono-next">${D && !D.lieu ? 'Manche suivante' : 'Circuit suivant'}</button>`}<button class="btn" data-a="chrono-again">${multi ? 'Nouvelle tentative pour tous' : 'Une nouvelle tentative'}</button></div></div></div>`);
  }
  // --- après un passage, hors chrono (le chrono a son propre écran, avec les tours)
  fin_coupe(o, x) {
    const c = this.app.pro.coupe, D = DISC[c.jeu.jeu], P = c.tn && K.matchC(c), T = K.roundTable(c).filter((e) => !e.bot && c.results[c.round]?.[e.i] && (!P || e.i === P.a || e.i === P.b)), i = x.L[0][0], duo = c.duel && x.L.map(([, v]) => v), t = c.duel ? (duo[0] === null ? 'Partie arrêtée' : duo[0] === duo[1] ? 'Égalité' : `${esc(this.nomC(c, duo[0] > duo[1] ? x.L[0][0] : x.L[1][0]))} gagne la manche`) : x.v === null ? 'Rien du tout' : this.enClair(c, x.v);
    this.set('res', `<div class="res"><div class="head"><h2>${t}</h2><p>${c.duel ? '' : `${esc(this.nomC(c, i))}, `}${esc(D.nom)}${D.lieu ? `, ${esc(this.lieuDit(c))}` : ''}</p></div><div class="plate scroll"><table>${T.map((e, q) => `<tr class="${e.i === i && !c.duel ? 'me' : ''}"><td>${q + 1}</td><td>${rond(this.teinte(c, e.i))}</td><td>${esc(e.name)}</td><td>${this.enClair(c, e.time)}</td></tr>`).join('')}</table></div>
      <div class="plate scroll">${P ? this.affiche(c) : `<p class="grosp">${c.places.length > 1 ? `Manche ${c.round + 1} sur ${c.places.length}, passage` : 'Passage'} ${c.turn + 1} sur ${c.players.length}.</p>`}<div class="acts" style="margin-top:12px"><button class="btn go" data-f data-a="chrono-done">${this.suiteTxt(c)}</button></div></div></div>`);
  }

  // --- tournoi : fin d'un match
  finMatch(r, k) {
    const c = this.app.cc(), t = c.tn, m = K.matchC(c), e = r.e, egal = r.quoi === 'egal', n = [m.a, m.b].map((i) => esc(this.nomC(c, i))), fin = K.effectif(t.T[t.t]) === 2, w = m.w === m.a ? 0 : 1, moi = c.players.length === 1, S = [e.pa, e.pb], C = [e.ta, e.tb], man = c.jeu && !DISC[c.jeu.jeu].lieu ? 'manche' : 'circuit';
    const titre = egal ? 'Égalité parfaite' : moi ? (m.w === 0 ? (fin ? 'Tu gagnes la finale !' : 'Tu passes !') : 'Éliminé') : fin ? `${n[w]} gagne la finale !` : `${n[w]} passe !`, dit = egal ? 'Rien ne les sépare, pas même le cumul. Le match se rejoue.' : e.par === 'cumul' ? `${e.pa ? `${pl(e.pa, man)} partout` : 'Aucune manche gagnée'} : le cumul départage, ${this.enClair(c, C[w])} contre ${this.enClair(c, C[1 - w])}.` : K.manchesT(c) > 1 ? `${S[w]} ${man}${S[w] > 1 ? 's' : ''} à ${S[1 - w]}.` : c.haut || C[0] === C[1] ? '' : `Avec ${c.jeu && DISC[c.jeu.jeu].u ? `${direD(c, Math.abs(C[0] - C[1]))}` : `${Math.abs(C[0] - C[1]).toFixed(c.prec === 1000 ? 3 : 2).replace('.', ',')} s`} d'avance.`;
    this.set('res', `<div class="res"><div class="head"><h2>${titre}</h2><p>${K.nomTour(K.effectif(t.T[t.t]))}${c.jeu ? `, ${esc(DISC[c.jeu.jeu].nom)}` : ''}</p></div><div class="plate scroll">${this.scoresT(c, e.L, e)}</div>
      <div class="plate scroll">${dit ? `<p class="grosp">${dit}</p>` : ''}${K.manchesT(c) > 1 || egal ? '' : `<p>${esc(this.lieuDit(c, k))}</p>`}<div class="acts" style="margin-top:12px"><button class="btn go" data-f data-a="${egal ? 'cp-turn' : 'cp-suite'}">${egal ? 'On rejoue' : fin ? 'Le palmarès' : 'Le tableau'}</button></div></div></div>`);
  }
  // le tableau : une colonne par tour
  dessinT(c) {
    const t = c.tn, li = (i, v, k) => `<span class="${k} ${this.moiC(c, i)}">${rond(this.teinte(c, i))}<b>${esc(this.nomC(c, i))}</b>${v === '' ? '' : `<em>${v}</em>`}</span>`, court = (v) => (v === null ? '–' : c.jeu && DISC[c.jeu.jeu].u ? Math.round(v).toLocaleString('fr-FR') : this.enClair(c, v));
    return `<div class="tableau">${K.tableauT(c).map((R, k) => `<div class="tour"><h3>${R.L.length > 1 ? PLURIEL[R.nom] : R.nom}</h3><div class="cases">${R.L.map((x) => `<div class="case">${x.vide ? '<div class="mt vide"><span>?</span><span>?</span></div>' : 'ex' in x ? `<div class="mt un">${li(x.ex, '', '')}<small>exempté</small></div>` : 'rep' in x ? `<div class="mt un ${x.rep === null ? 'vide' : ''}">${x.rep === null ? '<span>Un des meilleurs perdants</span>' : `${li(x.rep, '', '')}<small>repêché</small>`}</div>` : ((m, e) => { const v = (q, s) => (!e.L.length ? '' : K.manchesT(c, k) > 1 ? s : court(e.L[0][q])), f = (i) => (m.w === null ? '' : m.w === i ? 'g' : 'p'); return `<div class="mt ${k === t.t && x.j === t.j && m.w === null ? 'la' : ''}">${li(m.a, v('va', e.pa), f(m.a))}${li(m.b, v('vb', e.pb), f(m.b))}</div>`; })(x.M, x.e)}</div>`).join('')}</div></div>`).join('')}</div>`;
  }
  tableauT() {
    const c = this.app.cc(), t = c.tn, T = t.T[t.t], m = K.matchC(c), P = [m.a, m.b].map((i) => esc(this.nomC(c, i))), R = K.repsT(T).map((i) => esc(this.nomC(c, i))), ex = T.ex !== null, nom = K.nomTour(K.effectif(T)), C = [...new Set(Array.from({ length: K.manchesT(c) }, (_, q) => this.lieuDit(c, K.debutT(c) + q)))];
    this.set('res', `<div class="res seul"><div class="head"><h2>${T.M.length > 1 ? PLURIEL[nom] : nom}</h2><p>${c.jeu ? esc(DISC[c.jeu.jeu].nom) : 'Contre-la-montre'}${c.jeu && !DISC[c.jeu.jeu].lieu ? '' : `, ${esc(C.join(', '))}`}${R.length > 1 ? `. Repêchés : ${R.join(', ')}` : R.length ? `. ${R[0]} est le meilleur perdant, et revient` : ex ? `. ${esc(this.nomC(c, T.ex))} est exempté` : ''}</p></div><div class="plate scroll">${this.dessinT(c)}</div>
      <div class="plate pied"><div class="acts"><button class="btn go" data-f data-a="cp-turn">${P[0]} contre ${P[1]}</button><button class="btn alt" data-a="title" data-back>Plus tard</button><button class="btn alt" data-a="cp-stop">Arrêter là</button></div></div></div>`);
    const s = this.el.querySelector('.scroll'), la = s?.querySelector('.mt.la'); if (la) { const a = s.getBoundingClientRect(), b = la.getBoundingClientRect(); if (b.bottom > a.bottom - 12) s.scrollTop += b.top - a.top - (a.height - b.height) / 2; } // à seize, le match à jouer peut être plus bas que l'écran
  }
  finTournoi(neuf) {
    const c = this.app.cc(), L = K.rangsT(c), v = L[0], moi = c.players.length === 1, J = c.jeu?.jeu || 'chrono'; if (neuf) this.app.liguer(J, this.placesH(L).map((e) => ({ nom: e.name, col: this.teinte(c, e.i), pos: e.pos })));
    this.set('res', `<div class="res tnf"><div class="head"><h2>${moi && v.i === 0 ? 'Le tournoi est à toi !' : `${esc(v.name)} gagne le tournoi !`}</h2><p>${c.jeu ? esc(DISC[c.jeu.jeu].nom) : 'Contre-la-montre'}${moi && v.i ? `, tu finis ${ordinal(L.find((e) => !e.i).pos)}` : ''}</p></div><div class="plate scroll">${this.dessinT(c)}</div>
      <div class="plate scroll"><table>${L.map((e) => `<tr class="${e.pos === 1 && !moi ? 'me' : this.moiC(c, e.i)}"><td>${e.pos}</td><td>${rond(this.teinte(c, e.i))}</td><td>${esc(e.name)}</td><td><small>${e.pos === 1 ? '' : e.n === 2 ? 'finaliste' : e.n > 8 ? 'en huitième' : e.n > 4 ? 'en quart' : 'en demie'}</small></td></tr>`).join('')}</table>${this.ligueTxt()}<div class="acts" style="margin-top:12px"><button class="btn go" data-f data-a="cp-revanche">Nouveau tirage</button><button class="btn" data-a="chrono-end">Changer</button><button class="btn alt" data-a="cp-menu" data-back>Menu</button></div></div></div>`);
  }
  // entre joueurs seulement : les places sans les pilotes artificiels
  placesH(L) { const H = L.filter((e) => !e.bot); return H.map((e) => ({ ...e, pos: H.filter((q) => q.pos < e.pos).length + 1 })); }
  finChrono() { const c = this.app.cc(); if (!c || c.players.length < 2 || c.tn) return; const G = this.placesH(c.mon ? K.cumulTable(c) : K.chronoTable(c)); if (G.some((e) => e.pts)) this.app.liguer(c.jeu?.jeu || 'chrono', G.map((e) => ({ nom: e.name, col: this.teinte(c, e.i), pos: e.pos }))); }
  // en tournoi, un passage ne se recommence pas
  pause() { super.pause(); if (this.app.offer?.kind !== 'chrono' || !this.app.pro.chrono?.tn) return; this.el.querySelector('[data-a="redo"]')?.remove(); const q = this.el.querySelector('[data-a="quit"]'); if (q) q.textContent = 'Abandonner ce passage'; }

  async act(a, v, b) {
    const A = this.app, p = A.pro, snd = (k = 'click') => A.sound.ui(k); switch (a) {
      case 'm-coupe': snd(); this.carBack = null; if (A.mode === 'garage') this.setup('coupe'); else A.toModes('coupe'); return;
      case 'cp-vers': { snd('move'); const [jeu, fmt] = v.split(':'), s = this.cur; this.x.coupe = cleanReglages({ ...this.x.coupe, ...s, jeu, fmt, joueurs: s.joueurs > 1 ? s.joueurs : Math.max(2, this.x.coupe.joueurs), car: s.car }); if (jeu === 'derive' && s.place && !this.s.coupe.places.includes(s.place) && lieuBonD('derive', s.place)) this.s.coupe.places.unshift(s.place); if (jeu === 'cols' && lieuBonD('cols', s.place) && !this.x.coupe.cols.includes(s.place)) this.x.coupe.cols = [s.place]; this.keep(); this.setup('coupe'); return; }
      case 'cp-jeu': snd('move'); this.x.coupe = cleanReglages({ ...this.x.coupe, jeu: v, car: DISC[v].car }); this.keep(); this.setup(); return;
      case 'cp-lieu': { snd('move'); const s = this.x.coupe, T = s.fmt === 'tournoi' && s.parTour && this.etapesS(s).length > 1, L = T ? this.propreT(s, s.vue) : this.lieuxC(s), i = L.indexOf(v); if (i < 0) L.push(v); else if (T || L.length > 1) L.splice(i, 1); this.keep(); this.setup(); return; }
      case 'chrono-go': snd(); this.reprendreC(); return;
      case 'att-tout': snd('move'); this.toutA = !this.toutA; this.setup(); return;
      case 'att-go': { snd(); const [k, id] = v.split(':'); if (this.m !== 'coupe') this.m = 'tt'; if (k === 'm') sortirM(p, id); else if (k === 'a') A.reprendrePartie(id); A.savePro(); this.reprendreC(); return; }
      case 'att-non': { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Vraiment ?'; snd(); return; } snd('no'); const [k, id] = v.split(':'); if (k === 'a') A.effacerPartie(id); else if (k === 'm') { const c = enCoursM(p, id); if (c === p.chrono) A.dropChrono(); else if (c) { A.oublierC(c); delete p.monus[id]; } } else if (this.m === 'coupe') A.dropCoupe(); else A.dropChrono(); A.savePro(); this.setup(); return; } case 'cp-turn': snd(); this.turn(); return; case 'cp-tab': snd(); this.tableauT(); return; case 'cp-suite': snd(); A.apresMatch(); return;
      case 'cumul-durs': snd(); this.s.chrono.places = placesOf('dur').map((q) => q.id); this.s.cat = 'dur'; this.keep(); this.setup(); return;
      case 'voit-eng': { snd(); const s = this.s.tt; return this.prendre4(s, v, v, this.voitC(s).eng[v]); } case 'voit-gar': { snd(); const s = this.s.tt; return this.prendre4(s, +v, null, this.voitC(s).gar[+v]); }
      case 'voit-has': case 'voit-bon': { snd('move'); const s = this.s.tt, L = this.listeP(s), N = a === 'voit-bon' ? M.adaptees(L) : M.auHasard(L, hasard()); if (s.voit === 'eng') s.eng = Object.fromEntries(L.map((id, i) => [id, N[i]])); else s.gar = [...new Set(N)]; this.keep(); return this.garder ? this.garder(() => this.setup()) : this.setup(); }
      case 'voit-ici': { const c = A.cc(); if (!M.choisir(c, v)) return snd('no'); snd('buy'); A.savePro(); return this.turn(); }
      case 'cp-revanche': { snd(); const c = A.cc(), P = c.players.map((j) => j.name); if (c.jeu) p.coupe = newCoupe({ jeu: c.jeu.jeu, car: c.jeu.car, opts: c.jeu, players: P, tours: K.toursC(c), robots: c.bots.length, seed: hasard() }); else { A.dropChrono(); p.chrono = M.newChrono({ ...c, mon: null, players: P, robots: c.bots.length, tours: K.toursC(c), boost: c.boost !== false, seed: hasard() }); } A.savePro(); this.debutC(); return; }
      case 'cp-menu': snd(); if (this.m === 'coupe') A.dropCoupe(); else A.dropChrono(); A.savePro(); A.toTitle(); return;
      case 'cp-stop': if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Vraiment arrêter ?'; snd(); return; } snd('no'); if (this.m === 'coupe') A.dropCoupe(); else A.dropChrono(); A.savePro(); this.setup(); return;
    } return super.act(a, v, b);
  }
}
