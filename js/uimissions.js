// Écrans « Missions et permis » : la carte de la Côte de Fer, l'école de pilotage, les contrats.
import { GarageUI } from './uigarage.js';
import { mapSvg, helmet } from './ui.js';
import { esc, money, fmtTime } from './util.js';
import { racerById, CLASSES } from './data/race.js';
import { placeById } from './data/places.js';
import { DRIVERS } from './data/drivers.js';
import { GOALS, tell, cleanMix } from './mix.js';
import { TITRE } from './uiparties.js';
import { indice, nomPiece } from './atelier.js';
import * as S from './missions.js';
import * as E from './ecole.js';
import { carteSvg, ZONES_CARTE } from './data/carte.js';

const $ = (s, r = document) => r.querySelector(s), MED = ['Or', 'Argent', 'Bronze'], pl = (n, t) => `${n} ${t}${n > 1 ? 's' : ''}`;
const ONGLETS = [['missions', 'Missions'], ['ecole', 'Permis'], ['contrats', 'Contrats']];
const ETOILE = '<path d="M12 2.300l2.900 6.300 6.900.8-5.100 4.700 1.400 6.800L12 17.500l-6.100 3.400 1.400-6.800L2.200 9.400l6.900-.8z"/>';
const etoile = (on, neuf) => `<svg viewBox="0 0 24 24" class="et2 ${on ? 'on' : ''} ${neuf ? 'neuf' : ''}">${ETOILE}</svg>`, trois = (b, n = 0) => `<span class="trois" aria-label="${pl(S.bits(b), 'étoile')} sur 3">${[1, 2, 4].map((k) => etoile(b & k, n & k)).join('')}</span>`;
const CADENAS = '<svg viewBox="0 0 24 24" class="cad"><path d="M6 10V8a6 6 0 0 1 12 0v2h2v12H4V10zm3 0h6V8a3 3 0 0 0-6 0z"/></svg>';
const medaille = (m) => `<i class="mdl m${m}" aria-label="${m >= 0 ? MED[m] : 'Pas encore'}"></i>`;
const lePermis = (q) => `${q.requis ? 'la' : 'le'} ${q.nom.toLowerCase()}`;
const TYPE = { lecon: 'Pilotage', foot: 'Football', quilles: 'Quilles' };

export class MissionsUI extends GarageUI {
  constructor(app) { super(app); this.mi = { tab: 'missions', reg: null, m: null, permis: null, lecon: null, car: {} }; this.vueCarte = null; addEventListener('resize', () => { if (this.screen === 'missions') this.caler(false); }); }
  entete(tab) { return { tabs: this.onglets(ONGLETS, tab, 'mi-tab') }; }
  titreMi() { return `Missions et permis`; }
  ouvrir(tab = this.mi.tab) { this.mi.tab = tab; if (S.verifier(this.app.pro).length + S.reprendre(this.app.pro, this.app.career)) this.app.savePro(); if (tab === 'ecole') this.ecole(); else if (tab === 'contrats') this.contrats(); else this.missions(); }

  // --- la carte ------------------------------------------------------------------
  missions() {
    const p = this.app.pro, q = this.mi; q.tab = 'missions'; const reg = q.reg && S.regionById(q.reg), m = q.m && S.missionById(q.m), tot = S.totalEtoiles(p); let pins = '';
    if (!reg) pins = S.REGIONS.map((r) => { const [x, y] = ZONES_CARTE[r.id].nom, on = S.ouverte(p, r.id), n = S.MISSIONS.filter((k) => k.r === r.id).length * 3; return `<button class="reg ${on ? '' : 'lock'}" style="left:${x}px;top:${y + 20}px" data-a="mi-reg" data-v="${r.id}"><b>${r.nom}</b><small>${on ? `${etoile(true)}${S.totalEtoiles(p, r.id)}/${n}` : `${CADENAS}Fermé`}</small></button>`; }).join('');
    else pins = S.MISSIONS.filter((k) => k.r === reg.id).map((k) => { const b = S.etoiles(p, k.id), ok = S.dispo(p, k); return `<button class="pin ${b ? 'fait' : ''} ${ok ? '' : 'lock'} ${k.chef !== undefined ? 'chef' : ''} ${m?.id === k.id ? 'sel' : ''}" style="left:${k.x}px;top:${k.y + 20}px" data-a="mi-m" data-v="${k.id}" aria-label="${esc(k.nom)}">${ok ? (k.chef !== undefined ? '!' : S.MISSIONS.filter((z) => z.r === reg.id).indexOf(k) + 1) : CADENAS}${b ? trois(b) : ''}</button>`; }).join('');
    const corps = m ? this.ficheMission(m) : reg ? this.ficheRegion(reg) : this.ficheCarte(tot), bas = m ? this.basMission(m) : '';
    this.cadre('missions', this.titreMi(), `<div class="cb"><div class="feuille">${carteSvg()}${pins}</div>${reg ? '<button class="recul" data-a="mi-tout"><svg viewBox="0 0 24 24"><path d="M14.500 4 6.500 12l8 8 2.200-2.200L10.900 12l5.800-5.800z"/></svg>Toute la carte</button>' : ''}</div>`, corps, { ...this.entete('missions'), bas }); this.el.querySelector('.hub').classList.add('mi'); const top = $('.top .money', this.el); top.insertAdjacentHTML('beforebegin', `<div class="tot">${etoile(true)}${tot}/${S.MISSIONS.length * 3}</div>`); { const bk = $('.top .icon', this.el); if (reg) { bk.dataset.a = m ? 'mi-reg' : 'mi-tout'; if (m) bk.dataset.v = reg.id; bk.setAttribute('aria-label', 'Retour'); $('path', bk).setAttribute('d', 'M14.500 4 6.500 12l8 8 2.200-2.200L10.900 12l5.800-5.800z'); } } this.caler(true);
  }
  // approche la carte de la région choisie ; `doux` : le trajet se voit
  caler(doux) {
    const b = $('.cb', this.el), f = $('.feuille', this.el); if (!b) return; const w = b.clientWidth, h = b.clientHeight, z = this.mi.reg && ZONES_CARTE[this.mi.reg].cadre, [x, y, l] = z || [0, -4, 1000], H = z ? l * 0.62 : 612, k = Math.min(w / l, h / H), t = `translate(${(w / 2 - (x + l / 2) * k).toFixed(1)}px,${(h / 2 - (y + 20 + H / 2) * k).toFixed(1)}px) scale(${k.toFixed(4)})`;
    f.style.setProperty('--ik', (1 / k).toFixed(3)); if (doux && this.vueCarte && this.vueCarte !== t) { f.style.transition = 'none'; f.style.transform = this.vueCarte; f.getBoundingClientRect(); f.style.transition = ''; } else if (!doux) f.style.transition = 'none'; f.style.transform = t; this.vueCarte = t; if (!doux) { f.getBoundingClientRect(); f.style.transition = ''; }
  }
  ficheCarte(tot) {
    const p = this.app.pro, nx = S.MISSIONS.find((k) => S.dispo(p, k) && !S.etoiles(p, k.id)) || S.MISSIONS.find((k) => S.dispo(p, k) && S.etoiles(p, k.id) !== 7);
    return `<h2>La Côte de Fer</h2><p class="mot">${tot ? 'Des gens comptent sur toi. Certains t\'attendent même au tournant.' : 'Des missions d\'une à deux minutes, trois étoiles chacune. La voiture est fournie ; la tienne est la bienvenue quand elle respecte la limite.'}</p>${nx ? `<div class="row auto sel"><div><h3>${esc(nx.nom)}</h3><small>${S.regionById(nx.r).nom}, ${esc(nx.qui)}</small></div>${trois(S.etoiles(p, nx.id))}<button class="btn go" data-f data-a="mi-m" data-v="${nx.id}">Voir</button></div>` : '<p class="good">Toutes les étoiles sont à toi. La Côte de Fer te dit merci, à sa manière.</p>'}
      ${S.REGIONS.map((r) => { const on = S.ouverte(p, r.id), n = S.MISSIONS.filter((k) => k.r === r.id).length * 3; return `<div class="row auto ${on ? '' : 'lock'}"><div><h3>${r.nom}</h3><small>${on ? esc(r.mot) : `Ouvre avec ${lePermis(E.permisById(r.permis))}${r.permis === 'super' ? '' : ` ou ${r.etoiles} étoiles`}`}</small></div><div class="nb">${on ? `${S.totalEtoiles(p, r.id)}/${n}` : ''}</div><button class="btn ${on ? '' : 'alt'}" data-a="mi-reg" data-v="${r.id}">${on ? 'Y aller' : 'Voir'}</button></div>`; }).join('')}`;
  }
  ficheRegion(r) {
    const p = this.app.pro, on = S.ouverte(p, r.id), L = S.MISSIONS.filter((k) => k.r === r.id), q = r.permis && E.permisById(r.permis); let porte = ''; if (!on) { const fait = q.lecons.filter((l) => E.etatLecon(p, l.id) >= 0).length; porte = `<div class="porte">${CADENAS}<p>Il faut <b>${lePermis(q)}</b> (${fait}/${q.lecons.length} leçons)${r.permis === 'super' ? '.' : `, ou <b>${r.etoiles} étoiles</b> en tout. Tu en as ${S.totalEtoiles(p)}.`}</p><button class="btn go" data-f data-a="mi-permis" data-v="${q.id}">Passer le permis</button></div>`; }
    return `<h2>${r.nom}</h2><p class="mot">${esc(r.mot)}</p>${porte}${L.map((k) => { const ok = S.dispo(p, k); return `<button class="lm ${ok ? '' : 'lock'}" data-a="mi-m" data-v="${k.id}" ${ok && !S.etoiles(p, k.id) ? 'data-f' : ''}><span><b>${esc(k.nom)}</b><small>${ok || !on ? `${GOALS[S.butDe(k)]?.name || TYPE[S.butDe(k)]}, ${esc(k.qui)}` : S.ferme(p, k)}</small></span>${trois(S.etoiles(p, k.id))}</button>`; }).join('')}`;
  }
  tete(nom) { const d = DRIVERS.find((q) => q.name === nom); return d ? helmet(d.helmet) : `<span class="ini">${esc(nom.replace(/^(Les|Le|La|L'|Une?) ?/, '')[0].toUpperCase())}</span>`; }
  ficheMission(m) {
    const p = this.app.pro, b = S.etoiles(p, m.id), ok = S.dispo(p, m), L = S.engins(m), car = this.voitureDe(m), c = racerById(car), pr = m.mix ? tell(cleanMix({ ...m.mix, car })).filter((x) => !/^(Sans arme|Facile|Normal|Difficile)/i.test(x)) : [], id = m.mix?.place || m.lecon?.place || (m.jeu.jeu === 'foot' ? 'stade' : 'bowling');
    return `<div class="donneur">${this.tete(m.qui)}<div><h2>${esc(m.nom)}</h2><small>${esc(m.qui)}</small></div></div><blockquote>${esc(m.dit)}</blockquote>
      <ol class="crit">${m.e.map((e, i) => `<li class="${b & (1 << i) ? 'ok' : ''}">${etoile(b & (1 << i))}<span>${S.critere(e, m)}</span><em>${b & (1 << i) ? 'gagnée' : money(Math.round((m.prime * S.PART[i]) / 50) * 50)}</em></li>`).join('')}</ol>
      <div class="lieu2">${mapSvg(id)}<div><b>${esc(placeById(id).name)}</b><small>${esc([GOALS[S.butDe(m)]?.name || TYPE[S.butDe(m)], ...pr].join(', '))}</small></div></div>
      <div class="field"><span>Voiture${m.max ? ` <small>ou la tienne, indice ${m.max} au plus</small>` : ' <small>imposée</small>'}</span><div class="chips">${L.map((k) => `<button data-a="mi-car" data-v="${k}" aria-pressed="${k === car}">${esc(racerById(k).name)}${/^[gc]-/.test(k) ? ` <small>${indice(racerById(k))}</small>` : ''}</button>`).join('')}</div></div><p class="petit">${esc(CLASSES[c.cls].name)}, ${this.kmh(c)} km/h. ${ok ? '' : `Il manque : ${S.ferme(p, m)}.`}</p>`;
  }
  voitureDe(m) { const L = S.engins(m), k = this.mi.car[m.id]; return L.includes(k) ? k : m.cars[0]; }
  basMission(m) { return S.dispo(this.app.pro, m) ? '<button class="btn go" data-f data-a="mi-go">Partir</button><button class="btn alt" data-a="mi-reg" data-v="' + m.r + '">Retour</button>' : `<button class="btn" data-a="mi-reg" data-v="${m.r}">Retour</button>`; }

  // --- l'école -------------------------------------------------------------------
  ecole() {
    const p = this.app.pro, q = this.mi; q.tab = 'ecole'; const P = q.permis && E.permisById(q.permis); this.app.previewPure((P || E.permisById('ville')).car); const c = racerById((P || E.permisById('ville')).car), or = P && p.recus[`${P.id}/o`];
    const gauche = `<div class="carname g"><h2>${esc(c.name)}</h2><p class="v">${or ? 'Gagnée, elle est à toi' : `À gagner : tout en or ${P?.requis ? 'à la' : 'au'} ${(P || E.permisById('ville')).nom.toLowerCase()}`}</p></div>`;
    this.cadre('ecole', this.titreMi(), gauche, P ? this.fichePermis(P) : this.listePermis(), { ...this.entete('ecole'), bas: P ? '<button class="btn alt" data-a="mi-permis" data-v="" data-back>Tous les permis</button>' : '' });
  }
  cartePermis(q) {
    const p = this.app.pro, n = E.niveau(p, q.id), acc = E.accessible(p, q.id); return `<button class="permis n${n} ${acc ? '' : 'lock'}" data-a="mi-permis" data-v="${q.id}" ${acc ? '' : 'disabled'}><span class="ph">${this.myHelm()}</span><span><b>${q.nom}</b><small>${acc ? esc(q.prof) : `Il faut ${q.requis} permis, tu en as ${E.nbPermis(p)}`}</small><span class="mds">${q.lecons.map((l) => medaille(E.etatLecon(p, l.id))).join('')}</span></span>${n >= 0 ? `<em class="tampon">${['Major', 'Mention', 'Reçu'][n]}</em>` : acc ? '' : CADENAS}</button>`;
  }
  listePermis() { return `<p class="mot">Cinq leçons par permis, moins d'une minute chacune. Un permis ouvre une région de la carte ; tout en argent, tu gagnes une pièce ; tout en or, une voiture.</p><div class="permisL">${E.PERMIS.map((q) => this.cartePermis(q)).join('')}</div>`; }
  fichePermis(q) {
    const p = this.app.pro, L = q.lecons, der = this.mi.lecon && L.some((l) => l.id === this.mi.lecon) ? this.mi.lecon : (L.find((l) => E.etatLecon(p, l.id) < 0) || L[0]).id, reg = S.REGIONS.find((r) => r.permis === q.id), don = [['p', 'Permis obtenu', `${money(q.requis ? 20000 : 6000)}${reg ? `, et ${reg.nom.toLowerCase().replace(/^l'/, 'l\'')} sur la carte` : ''}`], ['a', 'Tout en argent', nomPiece(...q.piece)], ['o', 'Tout en or', racerById(q.car).name]];
    return `<div class="donneur"><span class="ini">${esc(q.prof.replace(/^(Mme|M\.|Dr|Capitaine|Sergent) /, '')[0])}</span><div><h2>${q.nom}</h2><small>${esc(q.prof)}</small></div></div><blockquote>${esc(q.mot)}</blockquote>
      ${L.map((l, i) => { const m = E.etatLecon(p, l.id), e = p.ecole[l.id], on = l.id === der; return `<div class="lec ${on ? 'on' : ''}"><button class="lm" data-a="mi-lec" data-v="${l.id}" aria-expanded="${on}"><i class="no">${i + 1}</i><span><b>${esc(l.nom)}</b><small>${e ? fmtTime(e.t) : esc(racerById(l.car).name)}</small></span>${medaille(m)}</button>${on ? `<div class="ld"><p>${esc(l.but)}</p><p class="dit">« ${esc(l.dit)} »</p><div class="medals">${E.medailles(l).map((t, k) => `<span class="m${k} ${m >= 0 && m <= k ? 'on' : ''}"><b>${MED[k]}</b>${fmtTime(t)}</span>`).join('')}</div><div class="acts"><button class="btn go" data-f data-a="mi-lecgo" data-v="${l.id}">Commencer</button><small>${esc(racerById(l.car).name)}, ${esc(placeById(l.place || l.mix.place).name)}${l.nuit || l.mix?.nuit ? ', de nuit' : ''}</small></div></div>` : ''}</div>`; }).join('')}
      <h3 class="sub">À gagner</h3><dl class="dons">${don.map(([k, a, b]) => `<dt class="${p.recus[`${q.id}/${k}`] ? 'ok' : ''}">${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`;
  }

  // --- les contrats ----------------------------------------------------------------
  don(c) { return [money(c.prime), c.don.piece ? nomPiece(...c.don.piece) : '', c.don.car ? racerById(c.don.car).name : ''].filter(Boolean).join(' et '); }
  contrats() {
    const p = this.app.pro; this.mi.tab = 'contrats'; const L = S.CONTRATS.map((c) => S.contrat(p, c.id)), A = L.filter((e) => e.ouvert && !e.fini), B = L.filter((e) => !e.ouvert), F = L.filter((e) => e.fini), bout = L.find((e) => e.ouvert && !e.fini && e.c.don.car)?.c.don.car; this.app.previewPure(bout || p.cars[0]?.id || 'groupec');
    const carte = (e) => `<article class="ctr ${e.fini ? 'fini' : ''}"><header><h3>${esc(e.c.nom)}</h3><small>${esc(e.c.de)}</small></header><p class="dit">« ${esc(e.c.mot)} »</p><ul>${e.c.buts.map(([t, , n = 1], i) => `<li class="${e.n[i] >= n ? 'ok' : ''}"><i></i>${esc(t)}${n > 1 ? ` <b>${e.n[i]}/${n}</b>` : ''}</li>`).join('')}</ul><footer><span>${this.don(e.c)}</span>${e.fini ? '<em class="tampon">Honoré</em>' : `<button class="btn" data-a="mi-aller" data-v="${e.c.id}">Y aller</button>`}</footer></article>`;
    this.cadre('contrats', this.titreMi(), `<div class="carname g"><h2>${pl(F.length, 'contrat')} sur ${L.length}</h2><p class="v">${F.length ? `honoré${F.length > 1 ? 's' : ''} jusqu'ici` : 'Un exploit dans un mode en ouvre un autre'}</p></div>`, `<p class="mot">Réussis quelque chose quelque part, et quelqu'un d'autre t'appelle. Tout compte, dans tous les modes, sans rien activer.</p>${A.map(carte).join('')}${A.length ? '' : '<p><b>Aucun contrat en cours.</b> Le premier exploit de la liste ouvre le sien.</p>'}<h3 class="sub">Pour en décrocher d'autres</h3>${B.map((e) => `<div class="row auto"><div><h3 class="p">${esc(e.c.cle[0])}</h3><small>Au bout : ${this.don(e.c)}</small></div></div>`).join('') || '<p>Ils sont tous signés.</p>'}${F.length ? `<h3 class="sub">Honorés</h3>${F.map(carte).join('')}` : ''}`, this.entete('contrats'));
  }
  // ouvre le mode du premier but qui reste, déjà réglé
  aller(id) {
    const { c, n } = S.contrat(this.app.pro, id), [, k] = c.buts[Math.max(0, c.buts.findIndex((b, i) => n[i] < (b[2] || 1)))], un = (v) => (Array.isArray(v) ? v[0] : v), but = un(k.but), mode = un(k.mode), lieu = un(k.lieu), cat = un(k.cat), pers = this.app.pro.cars.find((q) => racerById(q.id))?.id; if (mode === 'mission') { this.ouvrir('missions'); return; }
    let m = mode && mode !== 'mix' ? mode : but ? { semer: 'pour', tenir: 'pour', butin: 'pour', police: 'pour', elim: 'elim', derby: 'derby', soi: 'soi' }[but] || 'libre' : cat === 'arene' ? 'derby' : cat === 'quartier' ? 'pour' : 'gp'; if (m === 'champ') m = 'gp'; const auto = k.perso ? pers : k.car || (k.classe && Object.values(CLASSES).length ? this.unDe(k.classe) : null), place = lieu || (cat ? this.lieuDe(cat) : null);
    if (this.x[m]?.goal) this.x[m] = cleanMix({ ...this.x[m], ...(but && m !== 'elim' && m !== 'derby' && m !== 'soi' ? { goal: but } : {}), ...(k.colis ? { colis: k.colis } : {}), ...(auto ? { car: auto } : {}), ...(place ? { place } : {}), ...(k.meteo ? { meteo: un(k.meteo) } : {}) }); else if (this.s[m]) { if (place) this.s[m].track = place; if (auto) this.s[m].car = auto; } this.keep(); this.app.toModes(m);
  }
  unDe(cls) { return { f1: 'mono', epoque: 'bolide36', camion: 'tracteur' }[cls] || null; }
  lieuDe(cat) { return { f1: 'monza', legende: 'brands', rallye: 'finlande', raid: 'oued', ferraille: 'port', quartier: 'docks', arene: 'cuve' }[cat]; }
  // boîte glissée dans l'écran de résultats
  annoncer(L) {
    const a = [...this.el.querySelectorAll('.res .plate .acts')].pop() || [...this.el.querySelectorAll('.plate .acts')].pop(); if (!a) return; a.insertAdjacentHTML('beforebegin', L.slice(0, 3).map((e) => `<div class="ann ${e.k}"><b>${{ ouvert: 'Nouveau contrat', avance: 'Contrat', fini: 'Contrat honoré' }[e.k]} : ${esc(e.c.nom)}</b><span>${e.k === 'fini' ? `${money(e.prime)}${e.don?.piece ? `, ${nomPiece(...e.don.piece)}` : e.don?.txt ? `, ${esc(e.don.txt)}` : ''}` : e.k === 'ouvert' ? esc(e.c.buts[0][0]) : `${esc(e.txt)} ${e.of > 1 ? `${e.n}/${e.of}` : ''}`}</span></div>`).join('')); if (L.some((e) => e.k === 'fini')) this.app.sound.ui('buy');
  }

  // --- résultats -------------------------------------------------------------------
  leconResults(o, r, out) {
    const l = out.l, q = l.permis, L = (typeof q === 'string' ? E.permisById(q) : q).lecons, nx = L[L.findIndex((e) => e.id === l.id) + 1], d = r.rules.done || {}, T = E.medailles(l), ok = out.t !== null, t = !ok ? d.title || 'Raté' : out.m >= 0 ? `${MED[out.m]} !` : 'Trop lent', sub = ok ? `${l.nom}, ${fmtTime(out.t)}` : d.sub || l.nom; this.mi.permis = E.permisById(typeof q === 'string' ? q : q.id).id; this.mi.lecon = nx && out.m >= 0 ? nx.id : l.id;
    this.set('res', `<div class="res"><div class="head"><h2>${esc(t)}</h2><p>${esc(sub)}</p></div><div class="plate scroll"><div class="medals">${T.map((v, k) => `<span class="m${k} ${out.m >= 0 && out.m <= k ? 'on' : ''}"><b>${MED[k]}</b>${fmtTime(v)}</span>`).join('')}</div><p class="dit grand">« ${esc(this.verdict(out, l))} »</p><p class="petit">${esc(E.permisById(this.mi.permis).prof)}</p>${(out.gains || []).map((g) => `<div class="ann fini"><b>${esc(g.titre)}</b><span>${g.prime ? money(g.prime) : g.piece ? `${nomPiece(...g.piece)}, dans ta réserve` : esc(g.txt || '')}</span></div>`).join('')}</div>
      <div class="plate scroll"><dl>${ok ? `<dt>Temps de roulage</dt><dd>${fmtTime(out.t - out.pen)}</dd><dt>Fautes</dt><dd>${out.pen ? `+${out.pen} s` : 'Aucune'}</dd><dt>Total</dt><dd>${fmtTime(out.t)}</dd>` : ''}${out.old ? `<dt>${out.rec ? 'Ancien record' : 'Ton record'}</dt><dd>${fmtTime(out.old.t)}</dd>` : ''}${out.prize ? `<dt>Prime</dt><dd>${money(out.prize)}</dd>` : ''}${ok && out.m > 0 ? `<dt>Il manque pour ${out.m === 1 ? 'l\'or' : 'l\'argent'}</dt><dd>${(out.t - T[out.m - 1]).toFixed(2).replace('.', ',')} s</dd>` : ''}</dl>
      <div class="acts" style="margin-top:12px">${nx && out.m >= 0 ? `<button class="btn go" data-f data-a="mi-lecgo" data-v="${nx.id}">Leçon suivante</button><button class="btn" data-a="redo">Recommencer</button>` : '<button class="btn go" data-f data-a="redo">Recommencer</button>'}<button class="btn alt" data-a="mi-retour" data-back>L'école</button></div></div></div>`);
  }
  verdict(out, l) { return out.t === null ? 'On respire, et on recommence.' : out.m === 0 ? (out.pen ? 'Très bien. Malgré le cône.' : 'Je n\'ai rien à redire. C\'est agaçant.') : out.m === 1 ? 'Propre. Il reste un peu de temps à trouver.' : out.m === 2 ? 'C\'est reçu. De justesse, mais reçu.' : out.pen > 4 ? 'Moins de cônes, et ça passe.' : 'La bonne trajectoire, mais il faut y aller plus fort.'; }
  missionResults(o, r, out) {
    const m = out.m, n = S.bits(out.ok.reduce((s, b, i) => s | (b ? 1 << i : 0), 0)), d = r.rules.done || {}, p = this.app.pro, tot = S.etoiles(p, m.id), t = n === 3 ? 'Parfait !' : n ? pl(n, 'étoile') : r.player.dead ? 'Épave' : 'Raté', L = S.MISSIONS, nx = L.find((k) => k.r === m.r && S.dispo(p, k) && !S.etoiles(p, k.id)); this.mi.reg = m.r; this.mi.m = m.id;
    this.set('res', `<div class="res"><div class="head"><h2>${t}</h2><p>${esc(m.nom)}${d.title ? ` : ${esc(d.title.replace(/ ?!$/, ''))}${d.sub ? `, ${esc(d.sub)}` : ''}` : ''}</p></div><div class="plate scroll"><ol class="crit">${m.e.map((e, i) => `<li class="${out.ok[i] ? 'ok' : ''}">${etoile(out.ok[i], out.neuf & (1 << i))}<span>${S.critere(e, m)}</span><em>${out.ok[i] ? (out.neuf & (1 << i) ? 'nouvelle' : 'déjà gagnée') : out.avant & (1 << i) ? 'gagnée avant' : ''}</em></li>`).join('')}</ol>${!out.ok[0] && (out.win || n) ? '<p class="petit">La première étoile commande les autres.</p>' : ''}${out.ouvre.map((k) => `<div class="ann fini"><b>${S.regionById(k).nom}</b><span>Nouvelle région sur la carte</span></div>`).join('')}</div>
      <div class="plate scroll"><dl>${out.prime ? `<dt>Prime</dt><dd>${money(out.prime)}</dd>` : ''}<dt>Primes en caisse</dt><dd>${money(p.cash)}</dd><dt>Étoiles, cette mission</dt><dd>${S.bits(tot)}/3</dd><dt>Étoiles en tout</dt><dd>${S.totalEtoiles(p)}/${L.length * 3}</dd><dt>Voiture</dt><dd>${esc(racerById(out.car).name)}</dd></dl>
      <div class="acts" style="margin-top:12px">${n === 3 && nx ? `<button class="btn go" data-f data-a="mi-suite" data-v="${nx.id}">Mission suivante</button><button class="btn" data-a="redo">Rejouer</button>` : `<button class="btn go" data-f data-a="redo">Rejouer</button>${n && nx ? `<button class="btn" data-a="mi-suite" data-v="${nx.id}">Suivante</button>` : ''}`}<button class="btn alt" data-a="mi-retour" data-back>La carte</button></div></div></div>`);
  }
  retour(o) { const x = o.jeu || o.x || {}; if (o.x?.mission || o.jeu?.mission) { const m = S.missionById(o.x?.mission || o.jeu.mission); this.mi.reg = m.r; this.mi.m = m.id; this.missions(); } else if (o.x?.lecon || x.lecon) { const l = E.leconById(o.x?.lecon || x.lecon); this.mi.permis = typeof l.permis === 'string' ? l.permis : l.permis.id; this.mi.lecon = l.id; this.ecole(); } else super.retour(o); }
  consigne(o) { const mi = o?.x?.mission || o?.jeu?.mission, le = o?.x?.lecon || o?.jeu?.lecon; if (mi) { const m = S.missionById(mi); return { t: m.nom, d: `${m.qui} : « ${m.dit} »`, L: m.e.map((e) => S.critere(e, m)), m }; } if (le) { const l = E.leconById(le); return { t: l.nom, d: l.but, L: [`Or : ${fmtTime(E.medailles(l)[0])}`, racerById(l.car).name], l }; } return null; }
  loading(o) { const c = this.consigne(o); if (!c) { super.loading(o); return; } this.set('load', `<div class="load"><div><h2 class="${c.t.length > 16 ? 'lg' : ''}">${esc(c.t)}</h2><p>${esc(c.d)}</p>${c.m ? `<ol class="crit clair">${c.L.map((x) => `<li>${etoile(true)}<span>${x}</span></li>`).join('')}</ol>` : `<p>${esc(c.L.join(', '))}</p>`}</div>${c.l?.exo && !c.l.exo.fixe ? this.exoSvg(c.l.exo) : mapSvg(o.track)}<div class="step" id="l-t">Ouverture des grilles</div><div class="bar2"><i id="l-b" style="width:2%"></i></div></div>`); }
  pause() { const c = this.consigne(this.app.offer); super.pause(); if (!c) return; const h = $('.pz h2', this.el); h.nextElementSibling?.matches('.rap') && h.nextElementSibling.remove(); h.insertAdjacentHTML('afterend', c.m ? `<ol class="crit rap">${c.L.map((x, i) => `<li class="${S.etoiles(this.app.pro, c.m.id) & (1 << i) ? 'ok' : ''}">${etoile(S.etoiles(this.app.pro, c.m.id) & (1 << i))}<span>${x}</span></li>`).join('')}</ol>` : `<p class="rap">${esc(c.d)} ${esc(c.L[0])}.</p>`); }

  // --- actions ---------------------------------------------------------------------
  async act(a, v, b) {
    const A = this.app, q = this.mi, snd = (k = 'click') => A.sound.ui(k), haut = () => { const s = $('.scroll', this.el); if (s) s.scrollTop = 0; }, garage = (f) => (A.mode === 'garage' ? f() : A.swap(() => { A.ensureGarage(); f(); })); switch (a) {
      case 'missions': snd(); q.reg = q.m = null; this.vueCarte = null; garage(() => this.ouvrir()); return; case 'mi-tab': snd('move'); if (v === q.tab && v === 'missions') q.reg = q.m = null; if (v === 'ecole' && q.tab === 'ecole') q.permis = null; this.ouvrir(v); haut(); return;
      case 'mi-tout': snd(); q.reg = q.m = null; this.missions(); haut(); return; case 'mi-reg': snd(); q.reg = v || q.reg; q.m = null; this.missions(); haut(); return; case 'mi-m': snd(); q.m = v; q.reg = S.missionById(v).r; this.missions(); haut(); return;
      case 'mi-car': snd('move'); q.car[q.m] = v; this.missions(); return; case 'mi-go': snd(); A.startMission(q.m, this.voitureDe(S.missionById(q.m))); return; case 'mi-suite': snd(); garage(() => { q.m = v; q.reg = S.missionById(v).r; this.missions(); }); return;
      case 'mi-permis': snd(); q.permis = v || null; q.lecon = null; this.ecole(); haut(); if (innerHeight < 480 && v) $('.lec.on', this.el)?.scrollIntoView({ block: 'start' }); return; case 'mi-lec': snd('move'); q.lecon = v; this.ecole(); $('.lec.on', this.el)?.scrollIntoView({ block: 'nearest' }); return; case 'mi-lecgo': snd(); A.startLecon(v); return;
      case 'mi-retour': snd(); garage(() => this.retour(A.offer)); return; case 'mi-aller': snd(); this.aller(v); return;
    } return super.act(a, v, b);
  }
}
export { TITRE };
