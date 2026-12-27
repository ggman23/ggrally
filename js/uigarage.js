// Écrans du garage : mes voitures, occasions, ferrailleur, neuf, réserve, atelier et peinture.
import { PartiesUI } from './uiparties.js';
import { esc, money, clamp } from './util.js';
import * as A from './atelier.js';
import * as C from './career.js';
import { ALL, CLASSES, racerById, raceStats, fightStats, kmhDe } from './data/race.js';
import { MOTEURS, POSTES, RAYON, TEINTES, MOTIFS, JANTES, NEONS, AUTOCOLLANTS, ZONES } from './data/pieces.js';
import { carById } from './data/cars.js';
import { cleanMix } from './mix.js';
import { sticker } from './render/deco.js';

const $ = (s, r = document) => r.querySelector(s), pct = (u) => `${Math.max(1, Math.round(u * 100))}\u00a0%`, ton = (u) => (u < 0.35 ? 'low' : u < 0.7 ? 'mid' : '');
const vie = (u) => `<div class="life mince"><i class="${ton(u)}" style="width:${Math.round(u * 100)}%"></i></div>`, nb = (v) => v.toLocaleString('fr-FR');
const ONGLETS = [['voitures', 'Voitures'], ['occasions', 'Occasions'], ['casse', 'Ferrailleur'], ['neuf', 'Neuf'], ['reserve', 'Réserve']];
const REPONSES = {
  oui: ['Marché conclu. Tope là.', 'Bon. Prends-la avant que je change d\'avis.', 'Tu me ruines. D\'accord.'], contre: ['Je peux descendre un peu. Un peu.', 'On se rapproche.', 'Fais encore un effort.', 'Presque.'], non: ['Tu plaisantes ?', 'À ce prix-là, je te vends le klaxon.', 'Non. Et ne recommence pas.'], ferme: ['Dernier prix. À prendre ou à laisser.', 'Je ne bouge plus d\'un centime.'], parti: ['La discussion est terminée. La voiture n\'est plus à vendre.', 'Vexé, le vendeur a raccroché.'],
};
const ROULER = [['monde', 'La Côte de Fer'], ['tt', 'Chrono'], ['gp', 'Grand Prix'], ['champ', 'Championnat'], ['endu', 'Endurance'], ['libre', 'Combat libre'], ['derby', 'Démolition'], ['pour', 'Poursuite'], ['elim', 'Élimination'], ['soi', 'Contre soi-même'], ['adresse', 'Adresse'], ['foot', 'Football']];
const icones = {}; export const icone = (k, c = '#f3efe6') => (icones[k + c] ||= (() => { const q = document.createElement('canvas'); q.width = k === 'nom' ? 256 : 128; q.height = 128; const g = q.getContext('2d'); g.translate(q.width / 2, 64); sticker(g, k, c, 'NOM', q.width); return q.toDataURL(); })());

export class GarageUI extends PartiesUI {
  constructor(app) { super(app); this.g = { tab: 'voitures', sel: null, cls: 'route', mod: null }; }
  get sienne() { return this.app.pro.cars.find((c) => c.id === this.g.sel) || null; }
  // chiffres et barres d'une voiture ; `ref` : la même avant le changement
  chiffres(d) { return d.k?.ch ? `${nb(d.k.ch)} ch, ${nb(d.k.kg)} kg, ${this.kmh(d)} km/h` : `${this.kmh(d)} km/h`; }
  barres(d, ref) {
    const v = (c) => { const s = raceStats(c, {}, true), f = fightStats(c, {}, true); return [s.vmax * kmhDe(c, true) / 400, s.acc / 17.5, (s.grip * (1 + 0.35 * (s.df || 0))) / 27, s.brk / 58, Math.min(1, f.hp / 420), 0.06 + 0.94 * (s.off || 0)]; }, a = v(d), b = ref ? v(ref) : a;
    return `<div class="stats six">${['Vitesse', 'Reprises', 'Tenue', 'Freins', 'Solidité', 'Hors-piste'].map((n, i) => { const x = clamp(a[i], 0.03, 1) * 100, y = clamp(b[i], 0.03, 1) * 100; return `<span>${n}</span><u><b class="${x < y ? 'neg' : ''}" style="width:${Math.max(x, y)}%"></b><i style="width:${Math.min(x, y)}%"></i></u>`; }).join('')}</div>`;
  }
  fiche3(d, sous) { return `<div class="carname g"><h2>${esc(d.name)}</h2><p class="v">${sous}</p>${this.barres(d)}</div>`; }
  // cadre commun : barre du haut, voiture à gauche, panneau à droite
  cadre(nom, titre, gauche, corps, { tabs = '', back = 'title', bas = '' } = {}) {
    const maison = back === 'title'; this.app.garageShift(true); this.set(nom, `<div class="top"><button class="icon" data-a="${back}" data-back aria-label="${maison ? 'Menu principal' : 'Retour'}"><svg viewBox="0 0 24 24"><path d="${maison ? 'M12 3 2 12h3v8h5v-6h4v6h5v-8h3z' : 'M14.500 4 6.500 12l8 8 2.200-2.200L10.900 12l5.800-5.800z'}"/></svg></button><div class="who"><span>${titre}</span></div><div class="money">${money(this.app.pro.cash)}</div></div>${gauche}<div class="hub g">${tabs}<div class="plate"><div class="scroll">${corps}</div>${bas ? `<div class="acts bas">${bas}</div>` : ''}</div></div>`);
  }
  set(name, html, o) { if (name !== 'peinture') this.app.garage?.face(null); super.set(name, html, o); }
  onglets(L, k, a) { return `<div class="tabs" role="tablist">${L.map(([q, n]) => `<button role="tab" data-a="${a}" data-v="${q}" aria-selected="${q === k}">${n}</button>`).join('')}</div>`; }
  montre(c, doux) { const d = A.deriver(c); this.app.previewAuto(d, doux); return d; }

  // --- entrée
  mongarage(tab = this.g.tab) {
    const g = this.g, app = this.app; g.tab = tab; g.ann = null; g.poste = null; g.back = null; if (!this.sienne && g.sel !== 'carriere') g.sel = app.pro.cars[0]?.id || (app.career ? 'carriere' : null);
    const [gauche, corps, bas] = this['g_' + tab](app.pro); this.cadre('garage', 'Mon garage', gauche, corps, { tabs: this.onglets(ONGLETS, tab, 'g-tab'), bas });
  }
  vide() { this.app.previewPure('clea'); return '<div class="carname g"><h2>Une place libre</h2></div>'; }
  g_voitures(p) {
    const c = this.sienne, k = this.app.career, kc = k && racerById('c-' + k.car); let gauche;
    if (c) gauche = this.fiche3(this.montre(c), A.roulante(c) ? this.chiffres(A.deriver(c)) : 'Ne roule pas encore'); else if (this.g.sel === 'carriere' && k) { this.app.refreshGarage(); gauche = this.fiche3(kc, `${this.kmh(kc)} km/h, ta voiture de carrière`); } else gauche = this.vide();
    const L = p.cars.map((q) => { const on = q.id === this.g.sel, d = A.deriver(q), e = A.etat(q), r = A.roulante(q); return `<div class="row auto ${on ? 'sel' : ''}"><div><h3>${esc(q.name)}</h3><small>${esc(racerById(q.m).name)}, ${r ? `indice ${A.indice(d)}` : 'à finir'}, état ${pct(e)}</small>${vie(e)}</div>${on ? `<div class="price">${money(A.reprise(q))}<small>à la revente</small></div><div class="acts tout">${r ? '<button class="btn go" data-f data-a="g-rouler">Rouler</button>' : ''}<button class="btn ${r ? '' : 'go'}" data-a="g-atelier">Atelier</button><button class="btn" data-a="g-peinture">Peinture</button><button class="btn alt" data-a="g-vendre">Vendre</button><button class="btn alt" data-a="g-demonter">Démonter</button></div>` : `<button class="btn" data-a="g-sel" data-v="${q.id}">Choisir</button>`}</div>`; }).join('');
    const car = k ? `<div class="row auto ${this.g.sel === 'carriere' ? 'sel' : ''}"><div><h3>${esc(carById(k.car).name)}</h3><small>Ta voiture de carrière, avec ses améliorations</small></div>${this.g.sel === 'carriere' ? '<div class="acts tout"><button class="btn go" data-a="g-rouler">Rouler</button><button class="btn" data-a="g-peinture">Peinture</button></div>' : '<button class="btn" data-a="g-sel" data-v="carriere">Choisir</button>'}</div>` : '';
    const vir = k && k.cash >= 100 ? `<div class="resume"><span>Caisse de carrière : ${money(k.cash)}. Tu peux en verser ici ; rien ne repart dans l'autre sens.</span><div class="chips">${[1000, 5000, 20000].filter((v) => v < k.cash).map((v) => `<button data-a="g-virer" data-v="${v}">${money(v)}</button>`).join('')}<button data-a="g-virer" data-v="tout">Tout</button></div></div>` : '';
    return [gauche, `${L || `<p class="mot">Aucune voiture à toi pour l'instant. Les trente-neuf engins du jeu restent prêtés dans tous les modes ; ici, tu achètes, tu montes et tu peins la tienne.</p><div class="acts"><button class="btn go" data-f data-a="g-tab" data-v="occasions">Voir les occasions</button><button class="btn" data-a="g-tab" data-v="casse">Le ferrailleur</button></div>`}${car}${vir}`];
  }

  // --- occasions
  ligneAnn(a, p) { const v = A.estVendue(p, a.id), parti = p.nego[a.id]?.fin === 'parti', e = a.dit ? this.annonce_etat(a, p) : A.etat(a.car), casse = a.v === 'casse', q = a.car.p, manque = [!q.moteur && 'moteur', !q.roues && 'roues'].filter(Boolean); return `<div class="row auto ${v || parti ? 'lock' : ''}"><div><h3>${esc(racerById(a.car.m).name)}</h3><small>${a.jour ? '<b class="jour">Arrivage du jour</b> ' : ''}${casse ? (manque.length ? `Sans ${manque.join(' ni ')}` : 'Complète, plus ou moins') : A.VENDEURS[a.v].name}${a.greffe ? `, ${A.nomPiece('moteur', q.moteur[0]).toLowerCase()}` : ''}, état ${casse ? '' : 'annoncé '}${pct(e)}</small></div><div class="price">${v ? 'Achetée' : parti ? 'Plus à vendre' : money(A.prixDe(p, a))}</div>${v || parti ? '' : `<button class="btn" data-a="g-ann" data-v="${a.id}">Voir</button>`}</div>`; }
  annonce_etat(a, p) { const vu = A.vuDe(p, a), L = [a.dit.tole, a.dit.tole, ...Object.entries(a.car.p).filter(([s, q]) => A.prixPiece(s, q[0])).map(([s, q]) => (vu ? q[1] : a.dit[s]))]; return L.reduce((x, y) => x + y, 0) / L.length; }
  g_occasions(p) { const L = A.annonces(), j = 7 - ((A.jourDe() + 3) % 7); this.app.previewAuto(A.deriver(L[0].car)); return [this.fiche3({ ...A.deriver(L[0].car), name: racerById(L[0].car.m).name }, 'Arrivage du jour'), `<p class="mot">Six annonces par semaine, une de plus chaque jour. Prochain renouvellement ${j === 1 ? 'demain' : `dans ${j} jours`}.</p>${L.map((a) => this.ligneAnn(a, p)).join('')}`]; }
  g_casse(p) {
    const { E, Q } = A.casse(), e = E.find((a) => !A.estVendue(p, a.id)) || E[0]; this.app.previewAuto(A.deriver(e.car));
    return [this.fiche3({ ...A.deriver(e.car), name: racerById(e.car.m).name }, 'Dans la cour, au fond'), `<h3 class="sub">Épaves de la semaine</h3>${E.map((a) => this.ligneAnn(a, p)).join('')}<h3 class="sub">Pièces en vrac</h3>${Q.map((q) => { const v = A.estVendue(p, q.id); return `<div class="row auto ${v ? 'lock' : ''}"><div><h3>${esc(A.nomPiece(q.s, q.k))}</h3><small>${POSTES[q.s]}${q.s === 'moteur' ? `, ${nb(MOTEURS[q.k][0])} ch` : ''}, état ${pct(q.u)}, neuf ${money(A.prixPiece(q.s, q.k))}</small></div>${v ? '<div class="price">Prise</div>' : `<button class="btn" data-a="g-piece" data-v="${q.id}" ${p.cash < q.prix || p.stock.length >= A.PLACES_STOCK ? 'disabled' : ''}>${money(q.prix)}</button>`}</div>`; }).join('')}`];
  }
  trouve(id) { return [...A.annonces(), ...A.casse().E].find((a) => a.id === id); }
  annonce(id, dit = '') {
    const p = this.app.pro, a = this.trouve(id); if (!a) { this.mongarage('occasions'); return; } this.g.ann = id; const c = a.car, casse = a.v === 'casse', vu = A.vuDe(p, a), q = p.nego[a.id] || {}, prix = A.prixDe(p, a), B = racerById(c.m), d = this.montre(c, true);
    const connu = casse || vu ? c : { ...c, p: Object.fromEntries(Object.entries(c.p).map(([s, e]) => [s, [e[0], a.dit[s]]])) }, plein = p.cars.length >= A.PLACES_GARAGE;
    const L = [['Tôlerie', c.tole, null], ...Object.entries(c.p).filter(([s, e]) => !e || A.prixPiece(s, e[0])).map(([s, e]) => [POSTES[s], e ? (vu ? e[1] : a.dit[s]) : null, e ? A.nomPiece(s, e[0]) : 'Manquant', vu && a.vices.includes(s)])];
    this.cadre('annonce', casse ? 'Ferrailleur' : 'Occasion', this.fiche3({ ...d, name: B.name }, A.roulante(c) ? this.chiffres(d) : 'Ne roule pas en l\'état'), `<p class="mot"><b>${casse ? 'Le ferrailleur' : A.VENDEURS[a.v].name} :</b> « ${esc(dit || a.mot)} »</p>
      <table class="etats">${L.map(([n, u, nom, vice]) => `<tr class="${vice ? 'vice' : ''}"><td>${n}</td><td>${nom ? esc(nom) : ''}${vice ? '<small>Vice caché !</small>' : ''}</td><td>${u === null ? '—' : pct(u)}</td></tr>`).join('')}</table>
      <dl class="recs"><dt>Neuve, d'origine</dt><dd>${money(A.neuf(c.m))}</dd><dt>${casse || vu ? 'Vraie valeur' : 'Valeur, si l\'annonce dit vrai'}</dt><dd>${money(A.cote(connu))}</dd><dt>${casse || vu ? 'Remise à neuf' : 'Remise à neuf, d\'après l\'annonce'}</dt><dd>${money(A.prixTotal(connu))}${casse && !A.roulante(c) ? ' + pièces' : ''}</dd></dl>
      ${casse ? '' : vu ? `<p class="${a.vices.length ? 'ko' : 'good'}">${a.vices.length ? 'Le contrôle a trouvé quelque chose. Le vendeur regarde ailleurs.' : 'Contrôle passé : l\'annonce disait vrai.'}</p>` : ''}
      ${A.peutOffrir(p, a) ? `<h3 class="sub">Marchander <em>${money(prix)}</em></h3><div class="chips">${[0.95, 0.9, 0.84, 0.76, 0.65].map((k) => Math.round((prix * k) / 10) * 10).map((v, i) => `<button data-a="g-offre" data-v="${v}">${money(v)}<small>−${[5, 10, 16, 24, 35][i]}\u00a0%</small></button>`).join('')}</div>` : q.fin === 'ferme' ? '<p>Le vendeur ne discute plus : c\'est son dernier prix.</p>' : q.fin === 'oui' ? '<p class="good">Prix accordé.</p>' : ''}${plein ? '<p class="ko">Ton garage est plein : vends ou démonte une voiture d\'abord.</p>' : ''}`,
    { back: 'g-retour', bas: `<button class="btn go" data-f data-a="g-achat" ${p.cash < prix || plein ? 'disabled' : ''}>Acheter ${money(prix)}</button>${casse || vu ? '' : `<button class="btn" data-a="g-ctrl" ${p.cash < A.prixControle(a) ? 'disabled' : ''}>Faire contrôler ${money(A.prixControle(a))}</button>`}` });
  }

  // --- neuf et réserve
  g_neuf(p) {
    const g = this.g, L = A.EN_VENTE.filter((c) => c.cls === g.cls).sort((a, b) => A.neuf(a.id) - A.neuf(b.id)), m = L.find((c) => c.id === g.mod) || L[0], plein = p.cars.length >= A.PLACES_GARAGE; this.app.previewPure(m.id); g.mod = m.id;
    return [this.fiche3(A.deriver(A.neuve(m.id)), `${this.kmh(m)} km/h, indice ${A.indice(m)}`), `<div class="chips cls">${Object.entries(CLASSES).filter(([k]) => k !== 'kart').map(([k, c]) => `<button data-a="g-cls" data-v="${k}" aria-pressed="${k === g.cls}">${c.name}</button>`).join('')}</div><p class="mot">Complète et neuve, ou châssis nu : à toi de choisir le moteur et les roues.${plein ? ' Ton garage est plein.' : ''}</p>${L.map((c) => { const on = c.id === m.id, v = A.neuf(c.id), n = A.chassis(c.id) + 200; return `<div class="row auto ${on ? 'sel' : ''}"><div><h3>${esc(c.name)}</h3><small>${esc(c.maker)}</small></div>${on ? `<div class="acts tout"><button class="btn go" data-a="g-complet" data-v="${c.id}" ${p.cash < v || plein ? 'disabled' : ''}>Complète ${money(v)}</button><button class="btn" data-a="g-nu" data-v="${c.id}" ${p.cash < n || plein ? 'disabled' : ''}>Châssis nu ${money(n)}</button></div>` : `<div class="price">${money(v)}</div><button class="btn" data-a="g-mod" data-v="${c.id}">Voir</button>`}</div>`; }).join('')}`];
  }
  g_reserve(p) {
    const c = this.sienne, d = c ? this.montre(c) : null; if (!c) this.vide();
    return [c ? this.fiche3(d, 'Prête à recevoir') : '<div class="carname g"><h2>Réserve</h2></div>', p.stock.length ? `<p class="mot">Les pièces démontées attendent ici. ${c ? `Elles se montent sur ${esc(c.name)} depuis l'atelier.` : ''}</p>${p.stock.map((q) => `<div class="row auto"><div><h3>${esc(A.nomPiece(q.s, q.k))}</h3><small>${POSTES[q.s]}${q.s === 'moteur' ? `, ${nb(MOTEURS[q.k][0])} ch` : ''}, état ${pct(q.u)}</small>${vie(q.u)}</div><button class="btn alt" data-a="g-vendq" data-v="${q.id}">Vendre ${money(Math.max(10, Math.round(A.valPiece(q.s, [q.k, q.u]) * 0.085) * 10))}</button></div>`).join('')}` : '<p class="mot">Rien en réserve. Les pièces que tu remplaces, achètes chez le ferrailleur ou récupères sur une voiture démontée arrivent ici.</p>'];
  }

  // --- atelier : une voiture, poste par poste
  atelierAuto(back) {
    const g = this.g, p = this.app.pro, c = this.sienne; if (!c) { this.mongarage('voitures'); return; } if (back !== undefined) g.back = back; g.poste = null; const d = this.montre(c, true), r = A.roulante(c), tot = A.prixTotal(c), v = A.prixTole(c), btn = (s, pr) => (pr ? `<button class="btn alt" data-a="g-retape" data-v="${s}" ${p.cash < pr ? 'disabled' : ''}>Refaire ${money(pr)}</button>` : '');
    this.cadre('poste0', 'Atelier', this.fiche3(d, r ? `${this.chiffres(d)}, indice ${A.indice(d)}` : 'Ne roule pas encore'), `<div class="row auto"><label class="field nomg"><input type="text" id="g-nom" maxlength="18" value="${esc(c.name)}" autocomplete="off" spellcheck="false" aria-label="Nom de la voiture"></label>${tot ? `<button class="btn" data-a="g-retape" data-v="tout" ${p.cash < tot ? 'disabled' : ''}>Tout refaire ${money(tot)}</button>` : '<div class="price good">Comme neuve</div>'}</div>
      <div class="row auto"><div><h3>Tôlerie</h3><small>${c.tole > 0.99 ? 'Impeccable' : `État ${pct(c.tole)}`}</small>${vie(c.tole)}</div>${btn('tole', v)}</div>
      ${A.postes(c.m).map((s) => { const q = c.p[s], paye = q && A.prixPiece(s, q[0]); return `<div class="row poste"><div><h3>${POSTES[s]} : ${q ? esc(A.nomPiece(s, q[0])) : 'à trouver'}</h3><small>${!q ? 'Sans cette pièce, la voiture reste sur cales.' : `${s === 'moteur' ? `${nb(MOTEURS[q[0]][0])} ch, ${MOTEURS[q[0]][1]} kg. ` : `${A.pieceDe(s, q[0]).desc} `}${paye ? `État ${pct(q[1])}.` : ''}`}</small>${paye ? vie(q[1]) : ''}</div><div class="acts">${q && paye ? btn(s, A.prixRemise(s, q)) : ''}<button class="btn ${q ? '' : 'go'}" data-a="g-poste" data-v="${s}">${q ? 'Changer' : 'Choisir'}</button></div></div>`; }).join('')}`,
    { back: g.back || 'garage', bas: `${r ? '<button class="btn go" data-f data-a="g-rouler">Rouler</button>' : ''}<button class="btn" data-a="g-peinture">Peinture</button>` });
  }
  // écarts entre deux montages, en clair
  ecarts(a, b) { const s = raceStats(a, {}, true), t = raceStats(b, {}, true), f = fightStats(a, {}, true), h = fightStats(b, {}, true), L = [], v = Math.round((t.vmax - s.vmax) * kmhDe(b, true)); if (Math.abs(v) >= 1) L.push([v, `${v > 0 ? '+' : '−'}${Math.abs(v)} km/h`]); const add = (n, x, y) => { const e = Math.round((y / x - 1) * 100); if (Math.abs(e) >= 1) L.push([e, `${n} ${e > 0 ? '+' : '−'}${Math.abs(e)}\u00a0%`]); }; add('reprises', s.acc, t.acc); add('tenue', s.grip * (1 + 0.35 * s.df), t.grip * (1 + 0.35 * t.df)); add('freins', s.brk, t.brk); add('solidité', f.hp, h.hp); const o = Math.round((t.off - s.off) * 100); if (Math.abs(o) >= 4) L.push([o, `hors-piste ${o > 0 ? '+' : '−'}${Math.abs(o)}`]); const n = Math.round((1 / t.nit / (1 / s.nit) - 1) * 100); if (n) L.push([n, `nitro ${n > 0 ? '+' : '−'}${Math.abs(n)}\u00a0%`]); return L.length ? `<span class="ecarts">${L.map(([k, x]) => `<i class="${k > 0 ? 'plus' : 'moins'}">${x}</i>`).join('')}</span>` : '<span class="ecarts"><i>aucun effet</i></span>'; }
  poste(s) {
    const g = this.g, p = this.app.pro, c = this.sienne; if (!c) { this.mongarage('voitures'); return; } g.poste = s; const d = this.montre(c, true), avec = (k, u) => A.deriver({ ...c, p: { ...c.p, [s]: [k, u] } }), q = c.p[s], base = c.p.moteur ? d : null;
    const ref = base || A.deriver({ ...c, p: { ...c.p, moteur: [c.m, 1] } }), cles = (s === 'moteur' ? Object.keys(MOTEURS) : Object.keys(RAYON[s])).sort((a, b) => A.prixPiece(s, a) - A.prixPiece(s, b)), ess = (k, u) => this.ecarts(ref, avec(k, u)), res = p.stock.filter((e) => e.s === s);
    const nom = (k) => `<h3>${esc(A.nomPiece(s, k))}</h3><small>${s === 'moteur' ? `${nb(MOTEURS[k][0])} ch, ${MOTEURS[k][1]} kg` : A.pieceDe(s, k).desc}`;
    this.cadre('poste1', POSTES[s], this.fiche3(d, A.roulante(c) ? this.chiffres(d) : 'Ne roule pas encore'), `${res.length ? `<h3 class="sub">Dans ta réserve</h3>${res.map((e) => `<div class="row auto"><div>${nom(e.k)}, état ${pct(e.u)}</small>${ess(e.k, e.u)}</div><button class="btn go" data-a="g-res" data-v="${e.id}">Monter</button></div>`).join('')}` : ''}<h3 class="sub">${s === 'moteur' ? 'Moteurs neufs' : 'Neuf'}</h3>
      ${cles.map((k) => { const on = q?.[0] === k, v = A.prixPiece(s, k); return `<div class="row auto ${on ? 'sel' : ''}"><div>${nom(k)}</small>${on ? '' : ess(k, 1)}</div>${on && q[1] > 0.995 ? '<div class="price">En place</div>' : `<button class="btn" data-a="g-neuve" data-v="${k}" ${p.cash < v ? 'disabled' : ''}>${v ? money(v) : 'Enlever'}</button>`}</div>`; }).join('')}`, { back: 'g-atelier' }); if (!res.length) $('.row.sel', this.el)?.scrollIntoView({ block: 'center' });
  }

  // --- peinture : voiture du garage ou de carrière
  get robe() { const c = this.sienne, k = this.app.career; return c ? c.look : k ? A.cleanLook({ ...(k.look || {}), c1: k.color, c2: k.color2, pat: k.pattern, num: k.num }) : null; }
  teindre(l, doux) {
    const c = this.sienne, k = this.app.career, app = this.app; l = A.cleanLook(l); if (c) { c.look = l; c.t = Date.now(); } else if (k) { k.color = l.c1; k.color2 = l.c2; k.pattern = l.pat; k.num = l.num; k.look = C.decor(l); }
    clearTimeout(this.pt); const go = () => (c ? this.montre(c, true) : app.refreshGarage(true)); if (doux) this.pt = setTimeout(go, 90); else go(); clearTimeout(this.ps); this.ps = setTimeout(() => (c ? app.savePro() : app.save()), 500);
  }
  peinture(tab = this.g.pt || 'couleur', back) {
    const g = this.g, c = this.sienne, l = this.robe; if (!l) { this.mongarage('voitures'); return; } if (back !== undefined) g.pback = back; g.pt = tab; const car = c ? A.deriver(c) : racerById('c-' + this.app.career.car); if (c) this.montre(c, true); else this.app.refreshGarage(true); if (l.st.length <= (g.st ?? 0)) g.st = Math.max(0, l.st.length - 1); g.st ??= 0; const s = l.st[g.st];
    this.app.garage.face(tab === 'stickers' && s ? { capot: 4.2, toit: 0.9, coffre: 1.1, flancs: 0.25 }[s.z] : tab === 'details' ? 0.7 : null);
    const sw = (k, L, v, a = 'g-look') => `<div class="sw">${L.map((q) => `<button data-a="${a}" data-v="${k}:${q}" class="${q ? '' : 'non'}" style="${q ? `background:${q}` : ''}" aria-label="${q ? 'Couleur ' + (JANTES[q] || NEONS[q] || q) : 'Aucun'}" aria-pressed="${v === q}"></button>`).join('')}</div>`, perso = (k, v) => `<label class="teinte"><input type="color" data-gc="${k}" value="${v}"><span>Autre teinte</span></label>`, f = this.fieldRow.bind(this);
    const T = {
      couleur: () => `${f('Carrosserie', sw('c1', TEINTES, l.c1) + perso('c1', l.c1))}${f('Couleur du motif', sw('c2', TEINTES, l.c2) + perso('c2', l.c2))}`,
      livree: () => `${f('Motif', `<div class="chips">${Object.entries(MOTIFS).map(([k, n]) => `<button data-a="g-look" data-v="pat:${k}" aria-pressed="${l.pat === k}">${n}</button>`).join('')}</div>`)}<label class="field"><span id="g-numt">Numéro ${l.num || 'aucun'}</span><input type="range" id="g-num" min="0" max="99" value="${l.num}"></label>`,
      details: () => `${f('Jantes', sw('jante', Object.keys(JANTES), l.jante))}${f('Néon sous la caisse', sw('neon', Object.keys(NEONS), l.neon), 'il éclaire surtout la nuit')}<label class="field"><span>Plaque <small>huit signes, à l'arrière</small></span><input type="text" id="g-plaque" maxlength="8" value="${esc(l.plaque)}" autocomplete="off" spellcheck="false" placeholder="CF·${String(l.num).padStart(3, '0')}"></label>`,
      stickers: () => `<div class="chips poses">${l.st.map((q, i) => `<button data-a="g-st" data-v="${i}" aria-pressed="${i === g.st}"><img src="${icone(q.k, q.c)}" alt="">${ZONES[q.z]}</button>`).join('')}${l.st.length < 6 ? `<button data-a="g-st-plus" class="plus">${l.st.length ? 'Ajouter' : 'Poser un autocollant'}</button>` : ''}</div>${!s ? '<p class="mot">Jusqu\'à six autocollants, où tu veux sur la voiture.</p>' : `<div class="planche">${Object.entries(AUTOCOLLANTS).map(([k, n]) => `<button data-a="g-stk" data-v="k:${k}" aria-pressed="${s.k === k}" title="${n}" aria-label="${n}"><img src="${icone(k, k === 'cible' ? '#d9280f' : undefined)}" alt=""></button>`).join('')}</div>${f('Endroit', `<div class="chips">${Object.entries(ZONES).map(([k, n]) => `<button data-a="g-stk" data-v="z:${k}" aria-pressed="${s.z === k}">${n}</button>`).join('')}</div>`)}<div class="deux"><label class="field"><span>Avant, arrière</span><input type="range" data-gs="d" min="-1" max="1" step="0.05" value="${s.d}"></label><label class="field"><span>Taille</span><input type="range" data-gs="t" min="0.5" max="1.6" step="0.05" value="${s.t}"></label></div>${f('Couleur', sw('c', TEINTES, s.c, 'g-stk'))}<div class="acts"><button class="btn alt" data-a="g-st-moins">Décoller</button></div>`}`,
    };
    this.cadre('peinture', 'Peinture', this.fiche3(car, 'La décoration ne change rien à la conduite'), `<div class="form">${T[tab]()}</div>`, { tabs: this.onglets([['couleur', 'Couleurs'], ['livree', 'Livrée'], ['details', 'Détails'], ['stickers', 'Autocollants']], tab, 'g-ptab'), back: g.pback || (c ? 'g-atelier' : 'garage') });
  }
  rouler() { const c = this.g.sel === 'carriere' ? racerById('c-' + this.app.career.car) : this.sienne; this.set('rouler', `<div class="modal dim"><div class="plate pz dix"><h2>${esc(c.name)}</h2>${ROULER.map(([k, n], i) => `<button class="btn ${i ? '' : 'go'}" ${i ? '' : 'data-f'} data-a="g-ici" data-v="${k}">${n}</button>`).join('')}<button class="btn alt" data-a="${this.g.poste === null && this.g.at ? 'g-atelier' : 'garage'}" data-back>Retour</button></div></div>`); }

  input(t, done) {
    if (t.id === 'g-nom') { const c = this.sienne; if (c) { c.name = t.value.trim().slice(0, 18) || racerById(c.m).name; c.t = Date.now(); const h = $('.carname h2', this.el); if (h) h.textContent = c.name; if (done) this.app.savePro(); } return; }
    if (t.id === 'g-num') { const l = this.robe; this.teindre({ ...l, num: +t.value }, true); $('#g-numt').textContent = `Numéro ${+t.value || 'aucun'}`; return; }
    if (t.id === 'g-plaque') { this.teindre({ ...this.robe, plaque: t.value }, true); return; }
    if (t.dataset?.gc) { this.teindre({ ...this.robe, [t.dataset.gc]: t.value }, true); return; }
    if (t.dataset?.gs) { const l = structuredClone(this.robe), s = l.st[this.g.st]; if (s) { s[t.dataset.gs] = +t.value; this.teindre(l, true); } return; }
    super.input(t, done);
  }
  async act(a, v, b) {
    const app = this.app, p = app.pro, g = this.g, snd = (k = 'click') => app.sound.ui(k), sure = (t) => { if (b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = t; snd(); return false; }, fait = (ok, s = 'buy') => { snd(ok ? s : 'no'); if (ok) app.savePro(); return ok; };
    switch (a) {
      case 'garage': snd(); g.at = false; app.swap(() => { app.ensureGarage(); this.mongarage(g.tab); }); return;
      case 'g-tab': snd('move'); this.mongarage(v); { const s = $('.scroll', this.el); if (s) s.scrollTop = 0; } return;
      case 'g-sel': snd(); g.sel = v; this.mongarage('voitures'); return; case 'g-retour': snd(); this.mongarage(this.trouve(g.ann)?.v === 'casse' ? 'casse' : 'occasions'); return;
      case 'g-ann': snd(); this.annonce(v); return;
      case 'g-offre': { const n = this.trouve(g.ann), r = A.offrir(p, n, +v), L = REPONSES[r.r]; snd(r.r === 'oui' ? 'buy' : r.r === 'contre' ? 'click' : 'no'); app.savePro(); this.annonce(g.ann, L[Math.floor(Math.random() * L.length)]); return; }
      case 'g-ctrl': fait(A.controler(p, this.trouve(g.ann)), 'wrench'); this.annonce(g.ann); return;
      case 'g-achat': { const c = A.acheter(p, this.trouve(g.ann)); if (!fait(c)) { this.annonce(g.ann); return; } g.sel = c.id; g.tab = 'voitures'; g.at = true; this.atelierAuto('garage'); return; }
      case 'g-piece': fait(A.acheterPiece(p, A.casse().Q.find((q) => q.id === v))); this.mongarage('casse'); return; case 'g-vendq': fait(A.vendrePiece(p, v)); this.mongarage('reserve'); return;
      case 'g-cls': snd('move'); g.cls = v; g.mod = null; this.mongarage('neuf'); return; case 'g-mod': snd(); g.mod = v; this.mongarage('neuf'); return;
      case 'g-complet': case 'g-nu': { const k = app.me(), c = A.commander(p, v, a === 'g-nu', { c1: k.color, c2: k.color2, pat: k.pattern, num: k.num }); if (!fait(c)) { this.mongarage('neuf'); return; } g.sel = c.id; g.tab = 'voitures'; g.at = true; this.atelierAuto('garage'); return; }
      case 'g-atelier': snd(); g.at = true; g.tab = 'voitures'; this.atelierAuto(); return; case 'g-poste': snd(); this.poste(v); return;
      case 'g-retape': fait(A.retaper(p, g.sel, v), 'wrench'); this.atelierAuto(); return;
      case 'g-neuve': fait(A.monterNeuf(p, g.sel, g.poste, v), 'wrench'); this.atelierAuto(); return; case 'g-res': fait(A.monterStock(p, g.sel, v), 'wrench'); this.atelierAuto(); return;
      case 'g-vendre': case 'g-demonter': { if (A.engagee(p, g.sel)) { snd('no'); b.textContent = 'Engagée en championnat'; return; } if (!sure(a === 'g-vendre' ? 'Vendre, sûr ?' : 'Démonter, sûr ?')) return; const cles = this.fantomes(g.sel); fait(a === 'g-vendre' ? A.vendre(p, g.sel) : A.demonter(p, g.sel)); app.oublier(cles); g.sel = null; this.relire(); this.keep(); this.mongarage('voitures'); return; }
      case 'g-virer': { const k = app.career, n = A.virer(k, p, v === 'tout' ? k.cash : +v); snd(n ? 'buy' : 'no'); if (n) { app.save(); app.savePro(); } this.mongarage('voitures'); return; }
      case 'g-peinture': snd(); if (v === 'carriere') g.sel = 'carriere'; this.peinture('couleur', v === 'carriere' ? 'hub' : g.at ? 'g-atelier' : 'garage'); return; case 'g-ptab': snd('move'); this.peinture(v); return;
      case 'g-look': { snd('move'); const i = v.indexOf(':'); this.teindre({ ...this.robe, [v.slice(0, i)]: v.slice(i + 1) }); this.peinture(); return; }
      case 'g-st': snd('move'); g.st = +v; this.peinture(); return; case 'g-st-plus': { snd(); const l = structuredClone(this.robe), libre = ['flancs', 'capot', 'toit', 'coffre'].find((z) => !l.st.some((s) => s.z === z)) || 'flancs'; l.st.push({ k: ['etoile', 'crane', 'nom', 'eclair', 'flamme', 'cible'][l.st.length], z: libre, c: '#f3efe6', t: 1, d: libre === 'flancs' ? -0.4 : 0 }); g.st = l.st.length - 1; this.teindre(l); this.peinture(); return; }
      case 'g-st-moins': { snd('no'); const l = structuredClone(this.robe); l.st.splice(g.st, 1); g.st = 0; this.teindre(l); this.peinture(); return; } case 'g-stk': { snd('move'); const l = structuredClone(this.robe), i = v.indexOf(':'), s = l.st[g.st]; if (s) s[v.slice(0, i)] = v.slice(i + 1); this.teindre(l); this.peinture(); return; }
      case 'g-rouler': snd(); this.rouler(); return;
      case 'g-ici': { snd(); const id = g.sel === 'carriere' ? 'c-' + app.career.car : g.sel; if (this.x[v]?.goal) this.x[v] = cleanMix({ ...this.x[v], car: id }); else if (this.x[v]) this.x[v].car = id; else this.s[v].car = id; this.keep(); this.carBack = null; app.toModes(v); return; }
      case 'pick-atelier': { snd(); const id = this.cur.car; g.sel = id.startsWith('g-') ? id : g.sel; g.at = true; this.atelierAuto(this.carBack === 'champ-hub' ? 'champ-hub' : 'pick-car'); return; }
    }
    return super.act(a, v, b);
  }
  fantomes(id) { return Object.entries(this.app.pro.rec).filter(([k]) => k.split('|')[2] === id).flatMap(([k, r]) => [k + '|t', k + '|a', k + '|i', ...Object.keys(r.race).map((l) => `${k}|c${l}`)]); }
}
