// Écrans des grands cols : choisir un col et son sens, courir un grand tour, lire le résultat.
import { VilleUI } from './uiville.js';
import { TITRE } from './uiparties.js';
import { esc, money, fmtTime, ordinal } from './util.js';
import { racerById, CAISSES, kmhDe } from './data/race.js';
import { savonOk, etapeTour, nouveauTour, general, medailleCol, faitsCols, orsCols, ROUTES, GROUPES_V, sensDe, mesures, cleanCols, partieCol, enSavon, pneusConseil, cleCol, colById, COLS, GROUPES, PARTIES, VIDES, METEOS, PNEUS, CARBUS, NIVEAUX, ADV, TOURS, MAILLOTS, EVEREST, reelDe } from './grandscols.js';
import { profilSvg, legendePente } from './profil.js';

TITRE.cols = 'Grands cols';
const MED = ['Or', 'Argent', 'Bronze'], pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, nb = (v) => Math.round(v).toLocaleString('fr-FR'), vir = (v, n = 1) => v.toFixed(n).replace('.', ','), TEMPS = { beau: '', pluie: 'sous la pluie', neige: 'neige en haut', nuit: 'de nuit' };
const med = (e, t) => `<i class="mcol ${e ? 'm' + e.m : ''}" title="${t}">${t[0]}</i>`, deltas = (d) => `${d <= 0 ? '−' : '+'}${vir(Math.abs(d), 2)}`;
// le maillot du tour, à sa couleur
export const maillot = (c, k = '') => `<svg class="maillot ${k}" viewBox="0 0 48 44" aria-hidden="true"><path d="M15 3 3 11l5 10 5-2v22h22V19l5 2 5-10L33 3c-2 5-16 5-18 0z" fill="${c}" stroke="#17181a" stroke-width="3" stroke-linejoin="round"/></svg>`;

export class ColsUI extends VilleUI {
  constructor(app) { super(app); this.x.cols = cleanCols((app.opts.parties || {}).cols); }
  relire() { super.relire(); if (this.s) this.x.cols = cleanCols(this.x.cols); }
  setup(m = this.m) {
    if (m !== 'cols') { const r = super.setup(m); if (m === 'cote') this.el.querySelector('.side h2')?.insertAdjacentHTML('afterend', `<button class="pickb multi" data-a="m-cols"><span><b>Les grands cols</b><small>Les vraies routes : l'Alpe d'Huez, le Tourmalet, le Stelvio, l'Angliru, Pikes Peak</small></span><em>Y aller</em></button>`); return r; }
    this.m = 'cols'; const s = this.x.cols; if (s.vue === 'tour') this.prepTour(s); else this.prepCol(s); }
  tetes(s) { return `<div class="chips onglets" role="group">${[['col', 'Un col'], ['route', 'Une vraie route de course'], ['tour', 'Un grand tour']].map(([k, n]) => `<button data-a="set" data-v="vue:${k}" aria-pressed="${s.vue === k}">${n}</button>`).join('')}</div>`; }

  // --- un col --------------------------------------------------------------------------------
  prepCol(s) {
    this.x.cols = s = cleanCols(s); const p = this.app.pro, c = colById(s.place), vr = !!c.route, plat = vr && !c.cote, SENS = sensDe(c), L = vr ? ROUTES.filter((q) => q.g === s.gv) : COLS.filter((q) => q.g === s.g), savon = enSavon(s), M = mesures(c, s.part), f = this.fieldRow.bind(this), ici = L.includes(c), k = cleCol(partieCol(s)), e = p.cols?.r[k], R = reelDe(`${c.cle}/${s.sens}/${s.part}`, s.car), nv = s.meteo;
    this.app.previewPure(savon ? s.caisse : s.car); const faits = [faitsCols(p, 'monte'), faitsCols(p, 'descend')], h = p.cols?.h || 0;
    const parts = Object.entries(PARTIES).filter(([q]) => q === 'tout' || q === 'final' && c.km > 6 || q === 'moitie' && c.km > 12), txt = { final: 'Le final', moitie: 'La moitié', tout: vr ? 'Toute la route' : 'Tout le col' };
    this.side('setup', vr ? 'Vraies routes de course' : 'Grands cols', `${this.tetes(s)}${vr ? this.chips('gv', Object.entries(GROUPES_V).map(([q, [n]]) => [q, n]), s.gv) : this.chips('g', Object.entries(GROUPES).map(([q, [n]]) => [q, n]), s.g)}<p class="petit">${vr ? GROUPES_V[s.gv][1] : GROUPES[s.g][1]}.</p>
      <div class="exos cols file">${L.map((q) => `<button data-a="col-ici" data-v="${q.id}" aria-pressed="${q.id === s.place}">${profilSvg(q, { petit: true, sens: s.sens })}<b>${esc(q.court || q.name)}</b><small>${q.route && !q.cote ? '' : `${nb(q.alt[1])} m, `}${vir(q.km)} km</small><span class="mcols">${med(medailleCol(p, q, 'monte'), q.route && !q.cote ? 'Aller' : 'Montée')}${med(medailleCol(p, q, 'descend'), q.route && !q.cote ? 'Retour' : 'Descente')}</span></button>`).join('')}</div>
      <div class="colv">${ici ? '' : '<p class="petit">Ton dernier choix :</p>'}<h3>${esc(c.name)} <small>${esc(c.pays)}</small></h3><p>${esc(c.blurb)}</p>${profilSvg(c, { part: s.part, sens: s.sens })}${legendePente()}</div>
      ${f('Sens', this.chips('sens', Object.entries(SENS), s.sens), plat ? (s.sens === 'monte' ? 'comme les pilotes' : 'personne ne la connaît dans ce sens') : s.sens === 'monte' ? 'la pente mange les chevaux, le moteur chauffe' : 'la pente pousse, les freins chauffent, et le vide est du bon côté')}
      ${parts.length > 1 ? f('Longueur', this.chips('part', parts.map(([q]) => [q, `${txt[q]}, ${vir(mesures(c, q).km, 0)} km`]), parts.some(([q]) => q === s.part) ? s.part : 'tout'), `${nb(M.den)} m ${plat ? 'à grimper en tout' : 'de dénivelé'}`) : ''}
      ${s.sens === 'descend' && !savonOk(s) ? f('Engin', '', 'ta voiture : la route remonte trop par endroits pour une caisse à savon') : s.sens === 'descend' ? f('Engin', this.chips('savon', [[false, 'Ta voiture'], [true, 'Caisse à savon']], s.savon), s.savon ? 'aucun moteur : la pente fait tout, tu te couches pour aller plus vite' : '') : ''}
      ${savon ? `<div class="exos arc">${CAISSES.map((q) => `<button data-a="set" data-v="caisse:${q.id}" aria-pressed="${q.id === s.caisse}"><b>${esc(q.name)}</b><small>${esc(q.maker)}</small></button>`).join('')}</div>` : this.carBtn(s.car)}
      ${f('Départ', this.chips('adv', Object.entries(ADV).map(([q, [n]]) => [q, n]), s.adv), ADV[s.adv][1].toLowerCase())}${f('Adversaires', this.chips('lvl', NIVEAUX.map((n, i) => [i, n]), s.lvl))}
      ${f('Le vide', this.chips('chute', Object.entries(VIDES).map(([q, [n]]) => [q, n]), s.chute), VIDES[s.chute][1].toLowerCase())}
      ${f('Temps', this.chips('meteo', Object.entries(METEOS), s.meteo), { pluie: 'la gomme tient moins, surtout en descente', neige: plat ? 'blanc sur les hauteurs' : 'blanc au-dessus de la mi-pente', nuit: 'les phares, et le noir au bord' }[nv] || '')}
      ${savon ? '' : `${this.reglagesCol(s, c)}${this.boostRow(s, 'Nitro')}`}${this.camRow(true)}
      ${vr ? '' : f('À plusieurs', '<div class="chips" role="group"><button data-a="cp-vers" data-v="cols:champ">Championnat</button><button data-a="cp-vers" data-v="cols:tournoi">Tournoi</button></div>', 'de 1 à 16 joueurs, chacun son tour, sur les cols de ton choix')}
      ${e || R ? `<dl class="recs">${e ? `<dt>Ton record</dt><dd>${fmtTime(e.t)}<small>${esc(racerById(e.car)?.name || '')}${e.m >= 0 ? `, ${MED[e.m].toLowerCase()} face aux ${NIVEAUX[e.l].toLowerCase()}` : ''}${e.av ? `. C'est ton ${fmtTime(e.av)} d'avant : la montagne est plus dure depuis la 7.7` : ''}</small></dd>` : ''}${R ? `<dt>${R.name.replace(' ', '\u00a0')}</dt><dd>${fmtTime(R.t)}<small>en vrai, ${R.car === s.car ? 'dans la même voiture que toi' : `en ${esc(R.sur || racerById(R.car).name)}`}</small></dd>` : ''}</dl>` : ''}
      <dl class="recs"><dt>Ton carnet${vr ? ' des cols' : ''}</dt><dd>${faits[0]} col${faits[0] > 1 ? 's' : ''} monté${faits[0] > 1 ? 's' : ''}, ${faits[1]} descendu${faits[1] > 1 ? 's' : ''} sur ${COLS.length}<small>${nb(h)} m grimpés${h > EVEREST / 2 ? `, soit ${vir(h / EVEREST)} Everest` : ''}${p.cols?.x ? `, ${pl(p.cols.x, 'chute')}, la pire de ${p.cols.b} m` : ''}${orsCols(p) ? `, ${orsCols(p)} en or` : ''}</small></dd></dl>
      <small class="credit">Routes : © les contributeurs d'OpenStreetMap. Relief : IGN, Mapzen. ${vr ? 'Les routes sont raccourcies' : 'Les cols sont raccourcis'} d'un tiers, en long comme en hauteur : les pentes restent les vraies${vr ? ', et les temps aussi' : ''}.</small>`, this.acts(plat ? 'Partir' : s.sens === 'monte' ? 'Monter' : 'Descendre')); const b = this.el.querySelector('.cols.file'), q = b?.querySelector('[aria-pressed=true]'); if (b) b.scrollLeft = q ? q.offsetLeft - (b.clientWidth - q.offsetWidth) / 2 : 0;
  }
  // ce qui se décide au pied : la carburation et les pneus
  reglagesCol(s, c) {
    const A = c.alt, h = [0.1, 0.5, 0.92].map((q) => A[0] + (A[1] - A[0]) * q), bon = pneusConseil(s.meteo); return `${this.fieldRow('Carburation', this.chips('carbu', CARBUS.map((n, i) => [i, `${n}, ${nb(Math.round(h[i] / 50) * 50)} m`]), s.carbu), 'le moteur donne tout à cette altitude, et s\'essouffle loin d\'elle')}${this.fieldRow('Pneus', this.chips('pneus', Object.entries(PNEUS).map(([q, [n]]) => [q, n]), s.pneus), s.pneus === bon ? PNEUS[s.pneus][1].toLowerCase() : `${PNEUS[s.pneus][1].toLowerCase()} : aujourd'hui, prends plutôt « ${PNEUS[bon][0]} »`)}`;
  }

  // --- un grand tour --------------------------------------------------------------------------
  prepTour(s) {
    const p = this.app.pro, t = p.cols?.cours, G = TOURS[t ? t.id : s.tour], f = this.fieldRow.bind(this), me = this.app.me(t ? t.car : s.car); this.app.previewPure(t ? t.car : s.car); if (t) return this.prepEtape(s, t, G, me);
    const e = p.cols?.t[s.tour]; this.side('setup', 'Grands cols', `${this.tetes(s)}<p>Une étape par col, un seul classement : celui du temps. Onze pilotes te suivent du début à la fin.</p>
      <div class="exos sem tours">${Object.entries(TOURS).map(([k, q]) => `<button data-a="set" data-v="tour:${k}" aria-pressed="${k === s.tour}">${maillot(q.col, p.cols?.t[k]?.v ? 'on' : '')}<b>${esc(q.nom)}</b><small>${esc(q.t)}</small></button>`).join('')}</div>${this.etapesT(G, null, s.tour)}
      ${this.carBtn(s.car)}${f('Adversaires', this.chips('lvl', NIVEAUX.map((n, i) => [i, n]), s.lvl))}${f('Le vide', this.chips('chute', Object.entries(VIDES).map(([q, [n]]) => [q, n]), s.chute), s.chute === 'filet' ? 'une chute, et l\'étape compte comme hors délai' : VIDES[s.chute][1].toLowerCase())}${this.boostRow(s, 'Nitro')}${this.camRow(true)}
      ${e ? `<dl class="recs"><dt>Ton meilleur résultat</dt><dd>${ordinal(e.p)}<small>face aux ${NIVEAUX[e.l].toLowerCase()}, ${pl(e.n, 'tour')} couru${e.n > 1 ? 's' : ''}${e.v ? `, ${pl(e.v, 'victoire')}` : ''}</small></dd></dl>` : ''}`, this.acts('Prendre le départ'));
  }
  prepEtape(s, t, G, me) {
    const E = etapeTour(t), c = colById(E.place), L = general(t, me), f = this.fieldRow.bind(this); this.side('setup', esc(G.nom), `<div class="colv"><h3>Étape ${t.k + 1} : ${esc(c.name)} <small>${sensDe(c)[E.sens].toLowerCase()}${TEMPS[E.meteo] ? `, ${TEMPS[E.meteo]}` : ''}</small></h3><p>${esc(c.blurb)}</p>${profilSvg(c, { part: E.part, sens: E.sens })}${legendePente()}</div>${this.reglagesCol({ ...s, meteo: E.meteo }, c)}${this.camRow(true)}
      ${this.etapesT(G, t)}${L.length ? `<h3 class="sub">Classement général</h3>${this.tableT(L, G.col)}<p>${['monte', 'descend'].map((q) => [MAILLOTS[q], general(t, me, q)[0]]).filter((q) => q[1]).map(([n, e]) => `Meilleur ${n.toLowerCase()} : <b>${esc(e.name)}</b>.`).join(' ')}</p>` : ''}<p class="petit">${esc(racerById(t.car).name)}, face aux ${NIVEAUX[t.lvl].toLowerCase()}. Une étape sans arrivée compte une minute de plus que le dernier.</p>`, `<button class="btn go" data-f data-a="launch">Étape ${t.k + 1}</button><button class="btn" data-a="col-stop">Abandonner le tour</button><button class="btn alt" data-a="title" data-back>Retour</button>`);
  }
  etapesT(G, t = null) { return `<ol class="etp colt">${G.E.map((e, i) => { const c = colById(e.place); return `<li class="${t && i === t.k ? 'on' : t && i < t.k ? 'fait' : ''}">${profilSvg(c, { petit: true, sens: e.sens })}<b>${esc(c.court || c.name)}</b><small>${e.sens === 'monte' ? 'Montée' : 'Descente'}${TEMPS[e.meteo] ? `, ${TEMPS[e.meteo]}` : ''}</small>${t && i < t.k ? `<em>${fmtTime(t.moi[i])}</em>` : ''}</li>`; }).join('')}</ol>`; }
  tableT(L, col, max = 12) { const i = L.findIndex((e) => e.moi), V = L.length <= max ? L : [...L.slice(0, max - 1), ...(i >= max - 1 ? [L[i]] : [L[max - 1]])]; return `<table class="tlg fil">${V.map((e) => `<tr class="${e.moi ? 'me' : ''}"><td>${e.pos}</td><td>${e.pos === 1 ? maillot(col) : ''}</td><td>${esc(e.name)}</td><td>${e.pos === 1 ? fmtTime(e.t) : `+${e.d >= 60 ? fmtTime(e.d) : vir(e.d, 2)}`}</td></tr>`).join('')}</table>`; }

  launchMode() {
    if (this.m !== 'cols') return super.launchMode(); const A = this.app, s = (this.x.cols = cleanCols(this.x.cols)); this.keep(); A.sound.ui('click'); if (s.vue !== 'tour') return A.startGame(this.partieC(s));
    A.pro.cols.cours ||= nouveauTour(s.tour, s, (Math.random() * 1e9) | 0); A.savePro(); return A.startGame(etapeTour(A.pro.cols.cours, s));
  }
  // un col court n'a pas de « moitié » : on prend ce qui existe
  partieC(s) { const c = colById(s.place), part = s.part === 'moitie' && c.km <= 12 ? 'final' : s.part; return partieCol({ ...s, part: part === 'final' && c.km <= 6 ? 'tout' : part }); }

  // --- en route --------------------------------------------------------------------------------
  loading(o) {
    super.loading(o); const j = o.jeu; if (j?.jeu !== 'cols') return; const c = colById(j.place), M = mesures(c, j.part); this.set('load', `<div class="load ldcol"><div><h2>${esc(c.name)}</h2><p>${esc(c.blurb)}</p><p>${j.tour ? `${esc(TOURS[j.tour].nom)}, étape ${j.k + 1}. ` : ''}${sensDe(c)[j.sens]}, ${vir(M.km)} km, ${nb(M.den)} m ${c.route && !c.cote ? 'à grimper' : 'de dénivelé'}${TEMPS[j.meteo] ? `, ${TEMPS[j.meteo]}` : ''}.</p></div>${profilSvg(c, { part: j.part, sens: j.sens })}<div class="step" id="l-t">On ouvre la route</div><div class="bar2"><i id="l-b" style="width:2%"></i></div></div>`);
  }
  pause() { super.pause(); if (!this.app.offer?.jeu?.tour) return; this.el.querySelector('[data-a="redo"]')?.remove(); const h = this.el.querySelector('.pz h2'); h?.insertAdjacentHTML('afterend', '<p class="rap">Étape d\'un grand tour : pas de nouveau départ. Si tu quittes, tu la reprendras au pied du col.</p>'); }

  gameResults(o, r, out) {
    const j = o.jeu; if (j.jeu !== 'cols') return super.gameResults(o, r, out); const c = colById(j.place), T = out.table, un = T[0], ref = T.find((e) => !e.moi && !e.reel && e.L), g = r.rules.game, t = out.tour, cs = racerById(j.car)?.caisse, dl = [], D = (a, b) => dl.push(`<dt>${a}</dt><dd>${b}</dd>`), bas = j.sens === 'descend', plat = c.route && !c.cote;
    const titre = out.t ? (out.reel ? `Plus vite que ${(j.qui || 'Loeb').split(',')[0]} !` : out.m >= 0 ? `${MED[out.m]} !` : `${ordinal(out.pos)}`) : g.perdu ? 'Au fond du ravin' : r.player.dead ? 'Épave' : 'Hors course', sub = `${c.name}, ${sensDe(c)[j.sens].toLowerCase()}, ${c.route && j.part === 'tout' ? 'toute la route' : PARTIES[j.part][0].toLowerCase()}, ${racerById(j.car).name}`;
    const gauche = `<table>${T.map((e, i) => `<tr class="${e.moi ? 'me' : ''} ${e.reel ? 'reel' : ''}"><td>${e.t ? i + 1 : '—'}</td><td>${e.moi ? this.myHelm() : e.reel ? '★' : this.helmFor(e.did, e.color)}</td><td>${esc(e.name)}<small>${esc(e.moi ? racerById(j.car).name : e.car?.name || '')}</small></td><td>${e.t ? (i && un.t ? `+${vir(e.t - un.t, 2)}` : fmtTime(e.t)) : 'Abandon'}</td></tr>`).join('')}</table>`;
    if (out.t) D(plat ? 'Ton temps' : bas ? 'Ta descente' : 'Ta montée', fmtTime(out.t)); if (out.old) D(out.rec ? 'Ancien record' : 'Ton record', fmtTime(out.old.t)); else if (out.rec) D('Record', 'Premier temps ici'); D('Vitesse de pointe', `${nb(out.top * kmhDe(r.player.car, true))} km/h`); if (out.t) if (!plat) D(bas ? 'Dénivelé avalé' : 'Dénivelé grimpé', `${nb(out.M.den)} m`);
    D('Chutes', out.chutes ? `${out.chutes}, ${out.profond} m au plus profond` : 'Aucune'); if (!cs) { if (bas) D('Freins au plus chaud', out.brule > 0.95 ? 'Brûlés' : out.brule > 0.74 ? 'Très chauds' : 'Tièdes'); else D('Moteur au plus chaud', out.chaud > 1 ? 'À bout' : out.chaud > 0.86 ? 'Très chaud' : 'Dans le vert'); } if (out.prize) D('Prime', money(out.prize));
    const post = out.postes.length && ref ? `<h3 class="sect">En route, face à ${esc(ref.name)}</h3><table class="post tlg">${['Un quart', 'Moitié', 'Trois quarts'].map((n, i) => (out.postes[i] ? `<tr><td>${n}</td><td>${fmtTime(out.postes[i])}</td><td class="${out.postes[i] <= ref.L[i] ? 'good' : 'ko'}">${deltas(out.postes[i] - ref.L[i])}</td></tr>` : '')).join('')}</table>` : '', mot = this.conseilCol(j, out);
    let L2 = '', acts = `<button class="btn go" data-f data-a="redo">${bas && !plat ? 'Redescendre' : 'Recommencer'}</button><button class="btn" data-a="col-sens">${plat ? 'Dans l\'autre sens' : bas ? 'Le remonter' : 'Le redescendre'}</button><button class="btn" data-a="res-changer">${c.route ? 'Changer de route' : 'Changer de col'}</button>`, tt = titre;
    if (t) {
      const G = TOURS[t.id], me = t.L.find((e) => e.moi); L2 = `<h3 class="sect">${t.der ? 'Classement final' : `Général après ${pl(t.k + 1, 'étape')}`}</h3>${this.tableT(t.L, G.col)}`; if (t.der) { const q = t.fin; tt = q.pos === 1 ? `${G.maillot} !` : `${ordinal(q.pos)} du tour`; D('Prime du tour', money(q.prize)); if (q.M.length) D('Maillots', q.M.map((k) => MAILLOTS[k]).join(', ')); acts = '<button class="btn go" data-f data-a="res-changer">Un autre tour</button>'; }
      else { D('Au général', `${ordinal(me.pos)}${me.pos > 1 ? `, à ${vir(me.d, 2)} s` : `, ${vir(t.L[1].d, 2)} s d'avance`}`); const nx = TOURS[t.id].E[t.k + 1]; acts = `<button class="btn go" data-f data-a="res-changer">Étape ${t.k + 2} : ${esc(colById(nx.place).court || colById(nx.place).name)}</button>`; }
    }
    this.set('res', `<div class="res"><div class="head"><h2>${tt}</h2><p>${esc(t ? `Étape ${t.k + 1} : ${sub}` : sub)}${out.rec && out.old ? ', record battu' : ''}</p></div><div class="plate scroll">${L2}${L2 ? '<h3 class="sect">L\'étape</h3>' : ''}${gauche}</div><div class="plate scroll">${mot}<dl>${dl.join('')}</dl>${post}<div class="acts" style="margin-top:12px">${acts}<button class="btn alt" data-a="title" data-back>Menu</button></div></div></div>`); this.plusHist?.();
  }
  // un seul conseil, sur ce qui a coûté le plus
  conseilCol(j, o) {
    const bas = j.sens === 'descend', t = o.chutes ? 'Le vide coûte six ou sept secondes, et de la tôle. Freine en ligne droite, avant l\'épingle, jamais dedans.' : o.brule > 0.9 ? 'Tes freins ont fumé : un seul coup, fort et tôt, chauffe moins que trois petits.' : o.chaud > 0.95 ? `Ton moteur a bouilli${bas ? '' : ' : garde la nitro pour les replats, l\'air y est le même et la pente moins dure'}.` : j.meteo === 'neige' && j.pneus !== 'clous' ? 'Sur la neige, les clous changent tout.' : j.meteo === 'pluie' && j.pneus !== 'pluie' ? 'Sous la pluie, prends les pneus pluie.' : ''; return t ? `<p class="mot">${t}</p>` : '';
  }

  async act(a, v, b) {
    const A = this.app, s = this.x.cols, snd = (k = 'click') => A.sound.ui(k); if (a === 'col-ici') { snd('move'); s.place = v; if (!(s.part === 'tout')) s.part = colById(v).km <= 6 ? 'tout' : s.part; this.keep(); this.setup('cols'); return; }
    if (a === 'set' && this.m === 'cols') { const r = super.act(a, v, b); if (v.startsWith('meteo:')) { s.pneus = pneusConseil(s.meteo); this.keep(); this.setup(); } return r; }
    if (a === 'm-routes' || a === 'm-cols') { const r = a === 'm-routes'; if (r !== (s.vue === 'route')) { s.vue = r ? 'route' : 'col'; this.x.cols = cleanCols(s); } return super.act('m-cols', v, b); }
    if (a === 'col-stop') { if (!this.sureStop) { snd('no'); this.sureStop = true; b.textContent = 'Vraiment abandonner ?'; setTimeout(() => (this.sureStop = false), 3500); return; } this.sureStop = false; snd(); A.pro.cols.cours = null; A.savePro(); this.setup('cols'); return; }
    if (a === 'col-sens') { snd(); s.sens = A.offer.jeu.sens === 'monte' ? 'descend' : 'monte'; this.keep(); const c = racerById(A.offer.jeu.car); return A.startGame({ ...A.offer.jeu, sens: s.sens, car: c.caisse ? s.car : A.offer.jeu.car, boost: c.caisse ? s.boost : A.offer.jeu.boost, table: [] }); }
    return super.act(a, v, b);
  }
}
