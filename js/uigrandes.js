// Écrans des grandes épreuves : l'inscription, la journée, le bivouac et les classements. Les règles sont dans grandes.js.
import { SagaUI } from './uisaga.js';
import { mapSvg } from './ui.js';
import { esc, money, ordinal, fmtTime } from './util.js';
import { racerById } from './data/race.js';
import { placeById } from './data/places.js';
import { TYRES } from './endurance.js';
import * as G from './grandes.js';

const pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, vir = (v, n = 1) => v.toFixed(n).replace('.', ','), CIEL = { sec: 'temps sec', pluie: 'pluie', averses: 'averses', brume: 'brume', tempete: 'tempête de sable' }, HEURE = { nuit: 'de nuit', soir: 'en fin de journée', aube: 'au petit matin', cycle: 'du jour à la nuit' };
const INTRO = {
  tauto: 'Une seule voiture, des circuits, des cols et des villes, et un seul classement : on additionne les temps. Sur circuit, vous partez tous ensemble. Ailleurs, chacun est seul contre la montre.',
  saison: 'Toute une saison, avec les voitures de l\'année et aucune autre. Les points sont ceux de l\'époque, et le temps qu\'il faisait aussi quand on s\'en souvient.',
  raid10: 'Dix jours dans le désert avec la même voiture. Ce qui casse reste cassé jusqu\'au bivouac, où les heures et les pièces sont comptées.',
};
const hhmm = (h) => h === 0.5 ? '30 min' : `${Math.floor(h)} h${h % 1 ? ' 30' : ''}`, duree = (t) => (t >= 3600 ? `${Math.floor(t / 3600)} h ${fmtTime(t % 3600)}` : fmtTime(t));

export class GrandesUI extends SagaUI {
  get gr() { return this.app.pro.gr?.[this.m] || null; }
  haut(m) { this.setup(m); const s = this.el.querySelector('.scroll'); if (s) s.scrollTop = 0; } // un nouvel écran se lit depuis le début
  saga_tauto(s) { this.grande(s); } saga_saison(s) { this.grande(s); } saga_raid10(s) { this.grande(s); }
  grande(s) { const o = this.gr; if (!o) return this.inscription(s); return o.dg && o.k && o.serv !== o.k && G.nuit(o) ? this.bivouac(o) : this.etapeG(o); }

  inscription(s) {
    const p = this.app.pro, m = this.m, g = G.grandeById(s.id), h = p.grH?.[g.id], L = g.autos ? Object.keys(g.autos) : null, cale = s.court && g.court ? g.court.map((i) => g.E[i]) : g.E; if (L && !L.includes(s.car)) s.car = L[0]; this.app.previewPure(s.car);
    this.side('setup', G.GENRES[m], `<p>${INTRO[m]}</p>${G.grandesDe(m).length > 1 ? `<div class="exos arc">${G.grandesDe(m).map((q) => { const z = p.grH?.[q.id]; return `<button data-a="set" data-v="id:${q.id}" aria-pressed="${q.id === s.id}">${mapSvg(q.E[q.an === 1970 ? 7 : q.an === 1988 ? 1 : Math.min(3, q.E.length - 1)].lieu)}<b>${esc(q.nom)}</b><small>${z?.m ? `Meilleure place : ${ordinal(z.m)}` : pl(q.E.length, 'étape')}</small></button>`; }).join('')}</div>` : ''}<p>${esc(g.txt)}</p>
      <ol class="etp rs ral gr">${cale.map((e) => `<li><b>${esc(G.nomEtape(e))}</b><small>${e.t === 'c' ? 'en peloton' : 'contre la montre'}${HEURE[e.heure] ? `, ${HEURE[e.heure]}` : ''}</small></li>`).join('')}</ol>
      ${g.court ? this.fieldRow('Calendrier', this.chips('court', [[false, `Les ${g.E.length}`], [true, `Les ${g.court.length} principales`]], s.court)) : ''}
      ${L ? `<h3 class="sub">Les voitures de ${g.an}</h3><div class="exos arc">${L.map((id) => { const c = racerById(id); return `<button data-a="set" data-v="car:${id}" aria-pressed="${id === s.car}"><b>${esc(c.name)}</b><small>${c.ch} ch, ${c.kg} kg</small></button>`; }).join('')}</div><p class="petit">${esc(racerById(s.car).blurb)} Les autres gardent la moitié de l'écart réel : la plus lente reste la plus lente, mais elle a sa chance.</p>` : this.carBtn(s.car)}
      ${this.nivRow(s, G.NIVEAUX)}${this.boostRow(s)}${this.camRow(true)}${h?.n ? `<dl class="recs"><dt>Courus</dt><dd>${h.n}${h.v ? `, ${pl(h.v, 'victoire')}` : ''}</dd></dl>` : ''}<p class="petit">Le premier touche ${money(G.primeDe(g, s.lvl, s.court))}. Tout est gardé : tu peux t'arrêter après n'importe quelle étape.</p>`, this.acts('S\'inscrire'));
  }
  listeG(o) { return `<ol class="etp rs ral gr">${G.etapes(o).map((e, k) => { const t = o.t[k], q = t === undefined ? null : G.surEtape(o, k).find((c) => c.moi); return `<li class="${k < o.k ? 'ok' : k === o.k ? 'on' : ''}"><b>${esc(G.nomEtape(e))}</b><small>${CIEL[o.ciel[k]]}</small>${q ? `<em>${ordinal(q.pos)}${q.pts ? `, ${pl(q.pts, 'point')}` : ''}</em>` : ''}</li>`; }).join('')}</ol>`; }
  // un classement, en temps ou en points ; `etape` : celui du jour
  tableG(o, L, etape = false) {
    const pts = !!G.grandeById(o.id).bareme, auto = !!G.grandeById(o.id).autos; return `<table>${L.map((e) => { const hs = !etape && e.hs !== null && e.hs !== undefined, note = hs ? `${e.note || 'Abandon'}, étape ${e.hs + 1}` : e.note || (e.pen ? `${e.pen} s de pénalité` : auto ? racerById(e.car)?.name : ''); return `<tr class="${e.moi ? 'me' : ''}"><td>${hs ? '' : e.pos}</td><td>${e.moi ? this.myHelm() : this.helmFor(e.did, e.color)}</td><td>${esc(e.moi ? this.app.me().name : e.name)}${note ? `<small>${esc(note)}</small>` : ''}</td><td>${hs ? 'Abandon' : pts && !etape ? pl(e.p, 'pt') : `${e.pos === 1 ? duree(e.t) : `+${vir(e.d, 2)}`}${etape && e.pts ? `<small>${pl(e.pts, 'pt')}</small>` : ''}`}</td></tr>`; }).join('')}</table>`;
  }
  marquesG(o) { const L = G.marques(o); return L.length ? `<h3 class="sub">Par voiture <small>la mieux classée de chaque modèle marque</small></h3><table class="tlg">${L.map((e, i) => `<tr class="${e.moi ? 'me' : ''}"><td>${i + 1}</td><td>${esc(racerById(e.car).name)}</td><td>${pl(e.p, 'pt')}</td></tr>`).join('')}</table>` : ''; }
  etatG(o) { const L = Object.keys(G.TR).filter((q) => o.dg[q] > 0.04); return L.length ? L.map((q) => `${G.TR[q][0].toLowerCase()} ${o.dg[q] >= 1 ? 'cassé' : `${Math.round(o.dg[q] * 100)}\u00a0%`}`).join(', ') : 'intacte'; }

  etapeG(o) {
    const g = G.grandeById(o.id), e = G.etape(o), p = placeById(e.lieu), N = G.etapes(o).length, seul = e.t === 't', mar = o.dg && o.k < N - 1 && !e.bivouac; this.app.previewPure(o.car);
    this.side('setup', g.nom, `${this.listeG(o)}<div class="where">${mapSvg(e.lieu)}<div><h3>${esc(G.nomEtape(e))} <small>étape ${o.k + 1} sur ${N}</small></h3><p>${esc(p.name)}${e.rev ? ', à l\'envers' : ''}. ${seul ? 'Seul contre la montre' : `En peloton, ${pl(o.E.length + 1, 'voiture')}`}${HEURE[e.heure] ? `, ${HEURE[e.heure]}` : ''}, ${e.endu ? 'temps changeant' : CIEL[o.ciel[o.k]]}.</p><p>${esc(p.blurb)}</p></div></div>
      ${e.endu ? `<p>Il faudra t'arrêter aux stands : pneus et essence comptent. Départ en gommes ${TYRES.medium.name.toLowerCase()}, réservoir plein.</p>` : ''}${mar ? '<p class="bad">Étape marathon : pas de mécano ce soir. Ce que tu casses aujourd\'hui, tu l\'auras encore demain.</p>' : ''}${o.dg && o.k ? `<dl class="recs"><dt>La voiture</dt><dd>${this.etatG(o)}</dd></dl>` : ''}${this.camRow(true)}${o.k ? `<h3 class="sub">${g.bareme ? 'Championnat' : 'Classement général'}</h3>${this.tableG(o, G.general(o))}${g.autos ? this.marquesG(o) : ''}` : ''}`, `<button class="btn go" data-f data-a="g-partir">Prendre le départ</button><button class="btn alt" data-a="g-abandon">Abandonner</button><button class="btn alt" data-a="title" data-back>Retour</button>`);
  }
  bivouac(o) {
    this.app.previewPure(o.car); if (this.bv?.k !== o.k || this.bv.s !== o.seed) this.bv = { k: o.k, s: o.seed, F: G.conseilG(o) }; const F = this.bv.F, d = G.devisG(o, F), L = Object.keys(G.TR).filter((q) => G.heuresDe(o.dg, q)), R = G.general(o), i = R.findIndex((e) => e.moi), long = G.nuit(o) > 10;
    this.side('setup', long ? 'Journée de repos' : `Bivouac, ${ordinal(o.k)} soir`, `<p>${long ? 'Une journée entière pour tout remettre en état. Il n\'y en aura pas d\'autre.' : 'Les mécanos travaillent jusqu\'au départ.'} Tu as <b>${hhmm(G.nuit(o))}</b>. Dépasser retarde ton départ : vingt secondes par heure.</p><div class="assi"><u><i style="width:${Math.min(100, (d.h / d.max) * 100)}%" class="${d.trop ? 'ko' : ''}"></i></u><b class="${d.trop ? 'bad' : ''}">${hhmm(d.h)} sur ${hhmm(d.max)}${d.trop ? `, ${d.pen} s de pénalité` : ''}</b></div>
      ${L.length ? L.map((q) => { const gros = o.dg[q] >= G.GROS, n = o.pieces[q]; return `<button class="row rep" data-a="g-fix" data-v="${q}" aria-pressed="${F.includes(q)}"><span><b>${G.TR[q][0]}</b><small>${o.dg[q] >= 1 ? 'Cassé' : `Abîmé à ${Math.round(o.dg[q] * 100)}\u00a0%`}. ${gros ? (n ? `Pièce neuve, il en reste ${n}` : 'Plus de pièce : du fil de fer, et 30\u00a0% de dégâts qui restent') : 'Un coup de marteau suffit'}</small></span><em>${hhmm(G.heuresDe(o.dg, q))}</em><i>${F.includes(q) ? 'On répare' : 'On laisse'}</i></button>`; }).join('') : '<p class="good">Rien à réparer. Tout le monde va dormir.</p>'}
      <p class="petit">Dans le camion : ${Object.keys(G.TR).map((q) => `${o.pieces[q]} ${{ pg: 'train gauche', pd: 'train droit', mo: 'moteur', ai: 'carrosserie' }[q]}${o.pieces[q] > 1 ? 's' : ''}`).join(', ').replace(/trains? (gauche|droit)s/g, 'trains $1s')}.</p><h3 class="sub">Classement général <small>${ordinal(i + 1)}</small></h3>${this.tableG(o, R)}`, `<button class="btn go" data-f data-a="g-serv">${d.trop ? `Partir en retard, ${d.pen} s` : 'Au matin'}</button><button class="btn alt" data-a="title" data-back>Retour</button>`);
  }

  launchMode() { const m = this.m, A = this.app; if (!G.estGrande(m)) return super.launchMode(); A.sound.ui('click'); A.nouvelleGrande(m, this.cur); this.bv = null; return this.haut(m); }
  act(a, v, b) {
    const A = this.app, o = this.gr, snd = (k = 'click') => A.sound.ui(k); switch (a) {
      case 'g-partir': snd(); return A.startGrande(this.m); case 'g-fix': { snd('wrench'); const F = this.bv.F, i = F.indexOf(v); if (i < 0) F.push(v); else F.splice(i, 1); return this.setup(this.m); } case 'g-serv': snd('wrench'); G.reparerG(o, this.bv.F); this.bv = null; A.savePro(); return this.haut(this.m);
      case 'g-abandon': if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Vraiment abandonner ?'; return snd(); } A.pro.gr[this.m] = null; A.savePro(); snd(); return this.haut(this.m);
    } return super.act(a, v, b);
  }
  loading(o) {
    super.loading(o); const m = o.saga?.m; if (!G.estGrande(m)) return; const g = this.app.pro.gr[m], e = G.etape(g), h = this.el.querySelector('.load h2'), P = this.el.querySelectorAll('.load p'), t = G.nomEtape(e); h.textContent = t; h.classList.toggle('lg', t.length > 16); P[0].textContent = `Étape ${g.k + 1} sur ${G.etapes(g).length}, ${placeById(e.lieu).name}`; if (P[1]) P[1].textContent = `${e.t === 'c' ? `${pl(o.laps, 'tour')}, ${g.E.length + 1} voitures` : 'Seul contre la montre'}. ${placeById(e.lieu).blurb}`;
  }
  pause() { super.pause(); if (!G.estGrande(this.app.offer?.saga?.m)) return; this.el.querySelector('[data-a="redo"]')?.remove(); const q = this.el.querySelector('[data-a="quit"]'); if (q) q.textContent = 'Abandonner l\'étape'; this.el.querySelector('.pz h2')?.insertAdjacentHTML('afterend', '<p class="rap">Chaque étape ne se court qu\'une fois. L\'abandonner donne le plus mauvais temps, et une pénalité.</p>'); }

  sagaResults(o, r, out) {
    const m = o.saga.m; if (!G.estGrande(m)) return super.sagaResults(o, r, out); const q = out.o, g = G.grandeById(q.id), k = o.saga.k, N = G.etapes(q).length, F = out.fin, R = F ? F.G : G.general(q), pos = R.findIndex((e) => e.moi) + 1, pts = !!g.bareme, p = this.app.pro;
    const t = F ? (F.pos === 1 ? (pts ? `Champion ${g.an} !` : m === 'raid10' ? 'Raid gagné !' : 'Tour gagné !') : `${ordinal(F.pos)} ${pts ? 'du championnat' : m === 'raid10' ? 'du raid' : 'du Tour'}`) : out.abandon ? 'Étape abandonnée' : out.place === 1 ? (out.e.t === 'c' ? 'Victoire !' : 'Meilleur temps !') : `${ordinal(out.place)}${out.e.t === 'c' ? '' : ' temps'}`;
    const L = `<h3 class="sub">${esc(G.nomEtape(out.e))}</h3>${this.tableG(q, G.surEtape(q, k), true)}${out.e.fait ? `<p class="fait"><b>En ${g.an}.</b> ${esc(out.e.fait)}</p>` : ''}`, D = `<h3 class="sub">${pts ? 'Championnat' : 'Classement général'}${F ? ' final' : ''}</h3>${this.tableG(q, R)}${g.autos ? this.marquesG(q) : ''}${F && g.vrai ? `<p class="fait"><b>En vrai.</b> ${esc(g.vrai)}</p>` : ''}<dl>${F ? `<dt>Prime</dt><dd>${money(F.prize)}</dd><dt>Primes en caisse</dt><dd>${money(p.cash)}</dd>` : `<dt>${pts ? 'Au championnat' : 'Au général'}</dt><dd>${ordinal(pos)}</dd>`}${q.dg && !F ? `<dt>La voiture</dt><dd class="${Object.values(q.dg).some((v) => v >= 1) ? 'ko' : ''}">${this.etatG(q)}</dd>` : ''}</dl>`;
    this.set('res', `<div class="res"><div class="head"><h2>${t}</h2><p>${esc(`${g.nom}, étape ${k + 1} sur ${N}`)}</p></div><div class="plate scroll">${L}</div><div class="plate scroll">${D}<div class="acts" style="margin-top:12px"><button class="btn go" data-f data-a="saga-menu">${F ? 'Une autre épreuve' : q.dg && G.nuit(q) ? 'Au bivouac' : 'Étape suivante'}</button><button class="btn alt" data-a="title" data-back>Menu</button></div></div></div>`); this.plusHist?.();
  }
}
