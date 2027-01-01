// Écrans de la salle d'arcade : préparation, enchaînements (coupe, manches, monstres) et résultats. Tout vient de la fiche du mode.
import { SportsUI } from './uisports.js';
import { TITRE } from './uiparties.js';
import { mapSvg } from './ui.js';
import { esc, money, ordinal, fmtTime } from './util.js';
import { racerById, kmhDe, CLASSES, garageCars } from './data/race.js';
import { placeById, placesOf } from './data/places.js';
import { ARCADE, ARC_IDS, FORCES, OBJETS, COUPE } from './data/arcade.js';
import { MONSTRES } from './data/boss.js';
import { estArcade, cleanArcade, lieuxDe, enginsDe, cleArcade } from './salle.js';
import { profil } from './uiaffaires.js';

for (const [k, s] of Object.entries(ARCADE)) TITRE[k] = s.nom;
const pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, vir = (v, n = 1) => v.toFixed(n).replace('.', ','), MED = ['Or', 'Argent', 'Bronze'];
const CATS = { ferraille: 'Circuits courts', f1: 'F1 2026', legende: 'Légendes', perdu: 'Disparus', mini: 'Miniature', jouet: 'Sol du garage', kart: 'Karting', elec: 'Circuits électriques', arene: 'Arènes', quartier: 'Quartiers', cote: 'Montagnes', perso: 'Mes circuits' };
// entre deux parties, on garde les réglages mais jamais une coupe ou un parcours en cours
const propre = (k, o) => { const { jeu, ...r } = cleanArcade({ ...(o && typeof o === 'object' ? o : {}), jeu: k, k: 0, pts: null, manche: 0, reste: null, vie: 1, temps: 0, graine: 0, ...(k === 'karts' && o?.format === 'coupe' ? { place: o.place } : {}) }); void jeu; if (k === 'karts' && o?.place) r.place = cleanArcade({ ...o, jeu: k, format: 'course' }).place; return r; };
// ce qu'un mode a de particulier au tableau de bord
export const uneFois = (j) => j?.jeu === 'karts' && j.format === 'coupe' && j.k > 0 || j?.jeu === 'piege' && j.manche > 0 || j?.jeu === 'trois' && j.k > 0;

export class ArcadeUI extends SportsUI {
  constructor(app) { super(app); const o = app.opts.parties || {}; for (const k of ARC_IDS) this.x[k] = propre(k, o[k]); }
  relire() { super.relire(); if (this.s) for (const k of ARC_IDS) this.x[k] = propre(k, this.x[k]); }
  setup(m = this.m) {
    if (!estArcade(m)) return super.setup(m); this.m = m; const s = this.cur, S = ARCADE[m];
    // la première fois, c'est la voiture du joueur qui rétrécit : celle de son garage, sinon celle de sa carrière
    if (m === 'jouet' && !this.app.pro.arcade?.jouet?.n && !this.jv) { this.jv = true; const L = garageCars(), q = L.find((c) => c.pieces) || L.find((c) => c.id === 'c-' + this.app.career?.car); if (q) s.car = q.id; }
    if (m === 'monstre') this.app.previewMonstre(s.car); else this.app.previewPure(s.car || { elec: 'gt9', relais: 'moto' }[m] || 'mistral'); this.prepArcade(m, s, S);
  }
  cats() { return estArcade(this.m) && ARCADE[this.m].cats ? ARCADE[this.m].cats : super.cats(); }
  // petites cartes à choisir : karts, monstres, circuits électriques
  cartes(k, L, v) { return `<div class="exos arc">${L.map(([x, nom, sub, svg]) => `<button data-a="set" data-v="${k}:${x}" aria-pressed="${x === v}">${svg || ''}<b>${esc(nom)}</b><small>${esc(sub)}</small></button>`).join('')}</div>`; }
  prepArcade(m, s, S) {
    const f = this.fieldRow.bind(this), p = this.app.pro, coupe = m === 'karts' && s.format === 'coupe', L = enginsDe(m), st = p.arcade?.[m];
    const cartes = S.cars === 'kart' || S.cars === 'caisse', engin = cartes ? f(m === 'karts' ? 'Ton kart' : 'Ta caisse', this.cartes('car', L.map((id) => { const c = racerById(id); return [id, c.name, c.maker]; }), s.car), racerById(s.car).blurb) : m === 'monstre' ? f('La bête', this.cartes('car', L.map((id) => { const M = MONSTRES[id.slice(5)]; return [id, M.nom, { broyeur: 'Largue des fûts', mille: 'Sème des rochers', goliath: 'Tire des missiles' }[M.id] || '', profil(M.id)]; }), s.car)) : S.cars === 'aucun' ? '' : this.carBtn(s.car);
    const lieu = m === 'elec' ? this.cartes('place', placesOf('elec').map((q) => [q.id, q.name, '', mapSvg(q.id)]), s.place) + `<p>${esc(placeById(s.place).blurb)}</p>` : S.cats && !coupe ? this.placeBtn(s.place) : coupe ? `<ol class="etp q">${COUPE.map((id) => `<li>${mapSvg(id)}<b>${esc(placeById(id).name)}</b></li>`).join('')}</ol>` : m === 'piege' ? `<ol class="etp">${S.manches.map((n, i) => `<li><b>${n}</b><small>${['De 16 à 8 voitures', 'De 8 à 4', 'De 4 à une seule'][i]}</small></li>`).join('')}</ol>` : `<ol class="etp">${['broyeur', 'mille', 'goliath'].map((id) => `<li>${profil(id)}<b>${esc(MONSTRES[id].nom)}</b><small>${esc(placeById(MONSTRES[id].piste).name)}</small></li>`).join('')}</ol>`;
    const opts = Object.entries(S.opts).map(([k, [n, V]]) => f(n, this.chips(k, V, s[k]))).join(''), cle = cleArcade({ ...s, jeu: m }), b = cle && p.best[cle], q = placeById(s.place);
    this.side('setup', S.nom, `<p>${esc(S.intro)}</p>${lieu}${engin}${opts}${f(S.opts.n ? 'Leur niveau' : 'Adversaires', this.chips('lvl', FORCES.map((n, i) => [i, n]), s.lvl))}${this.camRow(m === 'elec' ? 'camElec' : m === 'piege' ? 'camera' : S.cats ? !!q?.big && !coupe : 'camera')}<p class="petit">${esc(S.garde)}</p>${b || st?.n ? `<dl class="recs">${b ? `<dt>Ton record ici</dt><dd>${this.valeur(m, b.v)}</dd>` : ''}${st?.n ? `<dt>Bilan</dt><dd>${pl(st.v, 'victoire')}<small>en ${pl(st.n, 'partie')}</small></dd>` : ''}</dl>` : ''}`, this.acts(S.go));
  }
  valeur(m, v) { return m === 'radars' ? `${v.toLocaleString('fr-FR')} km/h cumulés` : m === 'avalanche' ? `${vir(v)} s d'avance` : m === 'peinture' ? `${vir(v)}\u00a0% du sol` : fmtTime(v); }
  launchMode() { const m = this.m; if (!estArcade(m)) return super.launchMode(); this.app.sound.ui('click'); return this.app.startGame({ jeu: m, ...propre(m, this.cur), graine: 0 }); }

  // on ne propose que les lieux et les engins qui vont avec le mode
  pickPlace(multi = null) {
    if (multi || !estArcade(this.m)) return super.pickPlace(multi); this.multi = null; const m = this.m, cats = this.cats(), here = this.lieu; if (!cats.includes(this.s.cat)) this.s.cat = placeById(here)?.cat || cats[0]; if (!cats.includes(this.s.cat)) this.s.cat = cats[0]; const cat = this.s.cat, L = cat === 'perso' ? placesOf('perso') : lieuxDe(m).filter((q) => q.cat === cat);
    this.set('places', `<div class="plate picker"><div class="whead"><h2>Où ?</h2><div class="acts"><button class="btn alt" data-a="setup" data-back>Retour</button></div></div><div class="tabs">${cats.map((k) => `<button data-a="cat" data-v="${k}" aria-selected="${k === cat}">${CATS[k]}</button>`).join('')}</div><div class="scroll grid">${cat === 'perso' ? '<button class="card neuf" data-a="ed-new"><b>Dessiner un circuit</b><small>Au doigt, au stylet ou à la souris</small></button>' : ''}${L.map((q) => `<button class="card" data-a="place" data-v="${q.id}" aria-pressed="${q.id === here}" ${q.id === here ? 'data-f' : ''}>${mapSvg(q.id)}<b>${esc(q.name)}</b><small>${esc(q.pays || q.blurb?.split('.')[0] || '')}</small></button>`).join('')}</div></div>`);
  }
  pickCar() { super.pickCar(); if (!estArcade(this.m)) return; const L = enginsDe(this.m); this.el.querySelectorAll('.chips.cls button').forEach((b) => { const k = b.dataset.v; if (k === 'kart' || k === 'perso' && this.m !== 'jouet' || L && k !== 'ferraille') b.remove(); }); void CLASSES; }

  loading(o) {
    super.loading(o); const j = o.jeu, S = ARCADE[j?.jeu]; if (!S) return; const h = this.el.querySelector('.load h2'), P = this.el.querySelectorAll('.load p'), n = j.jeu === 'karts' && j.format === 'coupe' ? `Coupe, course ${j.k + 1} sur 4` : j.jeu === 'piege' ? `Manche ${j.manche + 1} : ${S.manches[j.manche]}` : j.jeu === 'trois' ? `${j.k + 1}e monstre : ${MONSTRES[['broyeur', 'mille', 'goliath'][j.k]].nom}`.replace('1e ', '1er ') : S.nom;
    if (h) { h.textContent = n; h.classList.toggle('lg', n.length > 16); } if (P[0]) P[0].textContent = placeById(o.track).name; if (P[1]) P[1].textContent = S.garde;
  }
  pause() {
    super.pause(); const j = this.app.offer?.jeu; if (!estArcade(j?.jeu)) return; const b = this.el.querySelector('[data-a="replacer"]'); if (b && ['elec', 'piege'].includes(j.jeu)) b.remove(); if (uneFois(j)) { const r = this.el.querySelector('[data-a="redo"]'); if (r) r.remove(); }
  }

  // --- résultats
  gameResults(o, r, out) {
    const j = o.jeu, S = ARCADE[j.jeu]; if (!S) return super.gameResults(o, r, out); const me = r.player, p = this.app.pro, T = out.table, dl = [], D = (a, b, k = '') => dl.push(`<dt>${a}</dt><dd class="${k}">${b}</dd>`), nx = out.suite; let t = !out.fini ? 'Partie arrêtée' : me.dead ? 'Épave' : out.pos === 1 ? 'Victoire !' : out.pos <= 3 ? `Podium, ${ordinal(out.pos)}` : ordinal(out.pos), sub = S.nom, L, go = 'Continuer';
    const casq = (e) => (e.moi ? this.myHelm() : this.helmFor(e.did, e.col)), rangs = (val, petit = () => '') => `<table>${T.map((e, i) => `<tr class="${e.moi ? 'me' : ''} ${e.dead ? 'dead' : ''}"><td>${i + 1}</td><td>${casq(e)}</td><td>${esc(e.name)}${petit(e) ? `<small>${esc(petit(e))}</small>` : ''}</td><td>${val(e, i)}</td></tr>`).join('')}</table>`, temps = (e, i) => (e.t ? (i ? `+${vir(e.t - T[0].t, 2)} s` : fmtTime(e.t)) : e.dead ? 'Épave' : 'En piste');
    if (j.jeu === 'karts') {
      L = rangs(temps, (e) => [e.car, e.touches ? pl(e.touches, 'touche') : ''].filter(Boolean).join(', ')); if (out.fini) D('Karts mis en toupie', out.touches);
      if (out.coupe) { sub = `Coupe, course ${out.k + 1} sur 4 : ${placeById(o.track).name}`; L = `<table class="tlg cpe">${out.coupe.map((e, i) => `<tr class="${e.moi ? 'me' : ''}"><td>${i + 1}</td><td><i class="dot" style="background:${e.col}"></i> ${esc(e.name)}</td><td>${e.p} pts<small>${e.d ? `+${e.d}` : ''}</small></td></tr>`).join('')}</table>`; D('Cette course', ordinal(out.pos)); if (out.der) { t = out.rang === 1 ? 'La coupe est à toi !' : `${ordinal(out.rang)} de la coupe`; } else go = `Course ${out.k + 2} : ${placeById(COUPE[out.k + 1]).name}`; }
    } else if (['peinture', 'zones', 'drapeau'].includes(j.jeu)) {
      const E = out.equipes, d = r.rules.done, u = (v) => (j.jeu === 'peinture' ? `${vir(v)}\u00a0%` : j.jeu === 'zones' ? pl(v, 'point') : `${v} drapeau${v > 1 ? 'x' : ''}`); if (out.fini) t = E ? (out.win ? 'Gagné !' : E[0].s === E[1].s ? 'Match nul' : 'Perdu') : out.win ? 'Victoire !' : t; if (d?.sub && out.fini) sub = `${S.nom}, ${d.sub}`;
      L = `${E ? `<div class="duelx">${E.map((e) => `<div style="--c:${e.col}" class="${e.moi ? 'on' : ''}"><b>${u(e.s)}</b><span>${e.nom}</span></div>`).join('')}</div>` : ''}${E && j.jeu === 'peinture' ? '' : rangs((e) => (j.jeu === 'zones' && E ? '' : u(j.jeu === 'peinture' ? e.score : Math.floor(e.score))), (e) => (E ? E[e.camp].nom : e.car)).replace(/<svg/g, '<svg')}`;
    } else if (j.jeu === 'radars') { L = rangs((e) => e.score.toLocaleString('fr-FR'), (e) => e.car); if (out.fini) L += `<h3 class="sub">Radar par radar</h3><table class="tlg">${out.radars.map((q, i) => `<tr class="${q.qui === 'Toi' ? 'me' : ''}"><td>${i + 1}</td><td>${q.moi ? `${q.moi} km/h` : 'Pas flashé'}</td><td>${q.best}<small>${esc(q.qui || '')}</small></td></tr>`).join('')}</table>`;
    } else if (j.jeu === 'descente') { L = rangs(temps, (e) => e.car); if (out.fini) { D('Vitesse de pointe', `${out.top} km/h`); D('Sorties dans le décor', out.sorties || 'Aucune'); }
    } else if (j.jeu === 'avalanche') {
      const v = !!r.rules.game.nuee; t = !out.fini && !me.dead ? 'Partie arrêtée' : out.win ? (out.avance > 12 ? 'Semée !' : out.avance > 5 ? 'Sorti d\'affaire' : 'D\'un cheveu !') : v ? 'Avalé par la nuée' : 'Enseveli'; sub = `${placeById(j.place).name}, ${v ? 'devant la nuée' : 'devant l\'avalanche'}`; L = rangs((e) => (e.t ? fmtTime(e.t) : e.dead ? (v ? 'Dans la cendre' : 'Sous la neige') : 'Encore en route'), (e) => e.car); if (out.fini || me.dead) { if (out.win) D('Avance à l\'arrivée', `${vir(out.avance)} s`); else D('Descente parcourue', `${Math.round(out.part * 100)}\u00a0%`); if (out.mini < 90) D('Au plus près', `${vir(out.mini)} s`, out.mini < 3 ? 'ko' : ''); if (r.racers.length > 1) D('Rattrapés', `${out.pris} sur ${r.racers.length - 1}`); }
    } else if (j.jeu === 'jouet') { L = rangs(temps, (e) => e.car); if (out.fini) { if (T.find((e) => e.moi).best) D('Ton meilleur tour', fmtTime(T.find((e) => e.moi).best)); if (j.ressort) D('Tours de clé', out.cles || 'Aucun'); }
    } else if (j.jeu === 'relais') { L = rangs(temps); if (out.fini) L += `<h3 class="sub">Tes engins</h3><table class="tlg">${out.engins.map((e, i) => `<tr><td>${i + 1}</td><td>${esc(e.nom)}</td><td>${e.t ? fmtTime(e.t) : '—'}</td></tr>`).join('')}</table>`;
    } else if (j.jeu === 'elec') { L = rangs(temps, (e) => (e.sorties ? pl(e.sorties, 'sortie') : 'Sans une sortie')); if (out.fini && T.find((e) => e.moi).best) D('Ton meilleur tour', fmtTime(T.find((e) => e.moi).best)); if (out.fini) D('Sorties de piste', out.sorties);
    } else if (j.jeu === 'piege') {
      t = !out.fini ? 'Partie arrêtée' : out.win ? 'Le dernier debout !' : out.passe ? 'Qualifié !' : 'Éliminé'; sub = `Manche ${j.manche + 1}, ${S.manches[j.manche]}`; const G = r.rules.game, V = out.fini ? [...G.places, ...T.map((e) => r.racers.find((c) => c.did === e.did))].filter((c, i, A) => A.indexOf(c) === i) : r.racers, Q = new Set(G.pris || []), O = [...V.filter((c) => Q.has(c.did)), ...V.filter((c) => !Q.has(c.did))]; L = `<table>${O.map((c, i) => `<tr class="${c === me ? 'me' : ''} ${Q.has(c.did) ? '' : 'dead'}"><td>${i + 1}</td><td>${c === me ? this.myHelm() : this.helmFor(c.did, c.color)}</td><td>${esc(c.name)}<small>${esc(c.car.name)}</small></td><td>${Q.has(c.did) ? (j.manche === 2 ? 'Vainqueur' : 'Qualifié') : 'Éliminé'}</td></tr>`).join('')}</table>`; if (nx) go = `Manche ${j.manche + 2} : ${S.manches[j.manche + 1]}`; if (out.fini && !out.win && !out.passe) D('Ta place', ordinal(out.rang));
    } else if (j.jeu === 'monstre') { t = !out.fini ? 'Partie arrêtée' : me.dead ? 'Le monstre est à terre' : out.m === 0 ? 'Il ne reste personne !' : out.m === 1 ? 'La bête a gagné' : 'Tu en sors vivant'; sub = `${racerById(j.car)?.name || MONSTRES[j.car.slice(5)].nom}, ${placeById(o.track).name}`; const n = r.racers.length - 1; L = `${out.fini ? `<div class="medals">${[`Les ${n} épaves`, `${Math.ceil(n / 2)} épaves`, 'Finir entier'].map((q, i) => `<span class="m${i} ${out.m >= 0 && out.m <= i ? 'on' : ''}"><b>${MED[i]}</b>${q}</span>`).join('')}</div>` : ''}<table>${r.racers.filter((c) => c !== me).map((c) => `<tr class="${c.dead ? 'dead' : ''}"><td></td><td>${this.helmFor(c.did, c.color)}</td><td>${esc(c.name)}<small>${esc(c.car.name)}</small></td><td>${c.dead ? 'Écrasé' : 'Roule encore'}</td></tr>`).join('')}</table>`; if (out.fini) D('Épaves', `${out.tues} sur ${n}`);
    } else if (j.jeu === 'trois') { const M = ['broyeur', 'mille', 'goliath']; t = !out.fini ? 'Partie arrêtée' : out.win ? (out.der ? 'Les trois sont tombés !' : `${MONSTRES[M[j.k]].nom} est tombé`) : 'Le monstre a gagné'; sub = `Monstre ${j.k + 1} sur 3`; L = `<ol class="etp rs">${M.map((id, i) => `<li class="${i < j.k || i === j.k && out.win ? 'ok' : i === j.k ? 'ko' : ''}">${profil(id)}<b>${esc(MONSTRES[id].nom)}</b><small>${i < j.k || i === j.k && out.win ? 'À terre' : i === j.k ? 'Encore debout' : 'Il attend'}</small></li>`).join('')}</ol>`; if (out.fini) { D('Ta voiture', `${Math.round(out.vie * 100)}\u00a0%`, out.vie < 0.3 ? 'ko' : ''); D('Temps cumulé', fmtTime(out.temps)); } if (nx) go = `Affronter ${MONSTRES[M[j.k + 1]].nom}`; }
    if (out.val !== undefined && (out.old !== undefined || out.fini)) D(out.rec ? 'Nouveau record' : out.old !== undefined ? 'Ton record' : 'Premier record', this.valeur(j.jeu, out.rec || out.old === undefined ? out.val : out.old), out.rec ? 'good' : ''); if (out.prize) D('Prime', money(out.prize)); if (['karts', 'radars', 'relais', 'jouet'].includes(j.jeu) && out.fini) D('Vitesse maxi', `${Math.round(me.topSpeed * kmhDe(me.car, r.track.big))} km/h`); D('Primes en caisse', money(p.cash));
    this.suiteA = nx; const encore = uneFois(j) ? 'Tout recommencer' : nx ? 'Refaire celle-ci' : 'Rejouer';
    this.set('res', `<div class="res"><div class="head"><h2>${t}</h2><p>${esc(sub)}</p></div><div class="plate scroll">${L}</div><div class="plate scroll"><dl>${dl.join('')}</dl><div class="acts" style="margin-top:12px">${nx ? `<button class="btn go" data-f data-a="arc-suite">${esc(go)}</button>` : ''}<button class="btn ${nx ? '' : 'go'}" ${nx ? '' : 'data-f'} data-a="${uneFois(j) ? 'arc-tout' : 'redo'}">${encore}</button><button class="btn" data-a="res-changer">Changer</button><button class="btn alt" data-a="title" data-back>Menu</button></div></div></div>`); if (cleArcade(j)) this.plusHist?.();
  }
  async act(a, v, b) {
    const A = this.app; if (a === 'arc-suite') { A.sound.ui('click'); if (this.suiteA) A.startGame(this.suiteA); return; }
    if (a === 'd-rail') { this.poser({ ...this.x.multi, jeu: 'elec', pose: A.input.isTouch ? 'plat' : 'droit' }); return super.act('m-multi', v, b); }
    if (a === 'arc-tout') { A.sound.ui('click'); const j = A.offer.jeu; A.startGame({ ...propre(j.jeu, j), jeu: j.jeu, graine: 0 }); return; }
    return super.act(a, v, b);
  }
}
void OBJETS;
