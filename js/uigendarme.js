// Écrans de la gendarmerie : le tableau des services, le dossier des suspects, le magasin, les états de service.
import { FiliereUI } from './uifiliere.js';
import { TITRE } from './uiparties.js';
import { esc } from './util.js';
import { racerById } from './data/race.js';
import { placeById } from './data/places.js';
import * as G from './gendarme.js';

Object.assign(TITRE, { gendarme: 'Gendarmerie' });
const pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, T = (k, v) => G.TRAITS[k].v[v][0];
// --- un portrait par personne, toujours le même : peau, coiffure, et ce qu'on remarque en premier
const PEAU = ['#f0c7a2', '#d9a27a', '#b97a52', '#8a5636'], POIL = ['#2a211c', '#6d4526', '#c98f3c', '#b9b4aa', '#8c2f1c', '#1d2330'], FOND = ['#dcd2b8', '#c9d6d8', '#e2c9c0', '#cfd8bd'];
export function trombine(id) {
  const n = Math.max(0, G.GENS.findIndex((g) => g[0] === id)), p = PEAU[(n * 7 + 1) % 4], h = POIL[(n * 5 + 2) % 6], f = FOND[n % 4], K = '#17181a', C = [
    `<path d="M20 35c-3-20 6-27 20-27s23 7 20 27c-3-9-6-13-11-14-9 3-20 3-24 1-3 3-4 7-5 13z" fill="${h}"/>`, `<circle cx="40" cy="8" r="8" fill="${h}"/><path d="M20 34c-1-16 7-23 20-23s21 7 20 23c-5-8-10-12-20-12s-15 4-20 12z" fill="${h}"/>`, `<path d="M19 32c0-4 1-8 2-10l3 3-4 14zM61 32c0-4-1-8-2-10l-3 3 4 14z" fill="${h}"/>`,
    `<path d="M16 58c-5-34 4-49 24-49s29 15 24 49l-7 1c3-17 1-26-4-32-8 3-20 2-26-2-5 7-6 17-4 34z" fill="${h}"/>`, `<path d="M17 27h46v-4c-3-10-11-15-23-15s-20 5-23 15z" fill="#355d7a"/><path d="M13 27h34v5H13z" fill="#274459"/>`, `<path d="M19 33l3-19 6 5 5-11 7 9 8-9 4 11 7-4 2 18c-4-8-9-12-21-12s-17 4-21 12z" fill="${h}"/>`][G.GENS[n][3]], Z = ['', `<path d="M29 53c4-4 8-3 11-1 3-2 7-3 11 1-4 3-8 3-11 1-3 2-7 2-11-1z" fill="${h}"/>`, `<g fill="none" stroke="${K}" stroke-width="2.4"><circle cx="31" cy="39" r="6.5"/><circle cx="49" cy="39" r="6.5"/><path d="M37.5 38h5"/></g>`, `<path d="M22 48c2 16 9 22 18 22s16-6 18-22c-4 5-9 7-18 7s-14-2-18-7z" fill="${h}"/>`][G.GENS[n][4]];
  return `<svg class="tromb" viewBox="0 0 80 92" aria-hidden="true"><path d="M0 0h80v92H0z" fill="${f}"/><path d="M8 92c2-17 14-22 32-22s30 5 32 22z" fill="${['#c3271b', '#2a62c9', '#5b6d3a', '#e6b91e', '#4a3d5c'][n % 5]}"/><path d="M33 60h14v13c-4 5-10 5-14 0z" fill="${p}" style="filter:brightness(.88)"/><ellipse cx="40" cy="42" rx="19.5" ry="25" fill="${p}"/><circle cx="31" cy="40" r="2.3" fill="${K}"/><circle cx="49" cy="40" r="2.3" fill="${K}"/><path d="M27 33.500l8-1M53 33.500l-8-1" stroke="${K}" stroke-width="2"/><path d="M40 42l-3 7h5" fill="none" stroke="${K}" stroke-opacity=".45" stroke-width="2"/>${Z}<path d="M34 ${57 + (n % 2)}q6 ${[3, -2, 0][n % 3]} 12 0" fill="none" stroke="${K}" stroke-width="2.2"/>${C}</svg>`;
}
const pastille = (v) => `<i class="dot" style="background:${G.TRAITS.coul.v[v][1]}"></i>`;

export class GendarmeUI extends FiliereUI {
  constructor(app) { super(app); this.ge = { j: 0 }; }
  setup(m = this.m) { if (m !== 'gendarme') return super.setup(m); this.m = m; const S = this.app.pro.gend; return S ? this.brigadeG(S) : this.debutG(); }
  voitureG(S) { this.app.previewPure(S?.car || 'patrouille', '#f1f2f4', ''); }

  debutG() {
    this.voitureG(); this.side('setup', TITRE.gendarme, `<p>Première affectation : une brigade de la côte, quatre bureaux, une cafetière. Tu commences adjoint. Le bureau du colonel est au bout du couloir, et du jeu.</p>
      <p>Chaque affaire a six suspects, et un seul coupable. Chaque service réussi fait parler un témoin. Un service raté aussi, mais il se souvient moins bien.</p><p>Tu as ${G.JOURS} services pour comprendre. Ensuite, il faut donner un nom, et rattraper la personne qui le porte.</p>
      <p>Les points de dotation paient le matériel : radio, pare-buffle, grappin, hélicoptère. Ni ton argent ni ta carrière ne bougent.</p>`, '<button class="btn go" data-f data-a="gd-debut">Prendre son service</button><button class="btn alt" data-a="title" data-back>Retour</button>');
  }
  teteG(S) { const n = G.suite(S); return `<div class="cotef"><span class="jfil"><small>${G.GRADES[G.grade(S)][0]}</small><u><i style="width:${n ? Math.round(n.p * 100) : 100}%"></i></u></span><p>${n ? `${pl(n.reste, 'point')} avant ${n.nom.toLowerCase()}` : 'Il n\'y a plus de grade au-dessus'}<b>${pl(S.dot, 'point')} de dotation</b></p></div>`; }
  suspect(A, s, i, fige) {
    const g = G.gens(s.g), x = A.out.includes(i); return `<${fige ? 'div' : `button data-a="gd-sus" data-v="${i}" aria-pressed="${x}" aria-label="${esc(g.nom)}, ${x ? 'hors de cause' : 'suspect'}"`} class="sus ${x ? 'non' : ''}">${trombine(s.g)}<span><b>${esc(g.nom)}</b><small>${esc(g.mot)}</small><em>${pastille(s.coul)}${T('engin', s.engin)}, ${T('coul', s.coul).toLowerCase()}</em><em>${T('lieu', s.lieu)}</em><em>${T('signe', s.signe)}</em></span></${fige ? 'div' : 'button'}>`;
  }
  indices(A) { return A.ind.length ? `<ul class="temo">${A.ind.map((d) => `<li class="${d.oui ? 'oui' : ''}"><small>${G.TRAITS[d.k].nom}</small>${esc(G.dit(d))}</li>`).join('')}</ul>` : '<p class="petit">Aucun témoin pour l\'instant. Réussis un service, et quelqu\'un parlera.</p>'; }
  brigadeG(S) {
    const A = S.aff; A.acc = null; const a = G.affaire(A.id), L = G.restants(A), n = G.possibles(A).length, J = A.jobs; this.voitureG(S); if (this.ge.j >= J.length) this.ge.j = 0; const seul = L.length === 1, sel = J[this.ge.j], c = racerById(S.car);
    this.side('setup', TITRE.gendarme, `${this.teteG(S)}<div class="contrat" style="--c:#2a62c9"><b>Affaire ${S.faits.length + 1} : ${esc(a.nom)}</b><small>${esc(a.t)}</small></div>
      ${J.length ? `<h3 class="sub">Au tableau <small>service ${A.jour + 1} sur ${G.JOURS}</small></h3><div class="exos sem ga">${J.map((j, i) => `<button data-a="gd-job" data-v="${i}" aria-pressed="${!seul && i === this.ge.j}"><b>${G.SERVICES[j.type].nom}</b><small>${esc(placeById(j.place).name)}${j.nuit ? ', de nuit' : ''}</small>${j.k ? `<em>Témoin : ${G.TRAITS[j.k].nom.toLowerCase()}</em>` : ''}</button>`).join('')}</div><p class="petit">${G.SERVICES[sel.type].t}</p>` : '<p class="note">Les six services sont passés. Le juge veut un nom : écarte tous les suspects, sauf un.</p>'}
      <h3 class="sub">Les témoins</h3>${this.indices(A)}
      <h3 class="sub">Les suspects <small>touche ceux que tu écartes</small></h3><div class="suss">${A.sus.map((s, i) => this.suspect(A, s, i)).join('')}</div><p class="petit">${A.ind.some((d) => d.v) ? `D'après les témoins, ${n > 1 ? `${n} personnes restent possibles` : 'une seule personne reste possible'}.` : ''}</p>
      <button class="mag" data-a="gd-mat"><b>${esc(c.name)}</b><small>${Object.keys(S.mat).length ? Object.keys(S.mat).map((k) => G.MATERIEL[k][0].toLowerCase()).join(', ') : 'aucun équipement'}</small><em>Magasin</em></button>${this.camRow(false)}`,
      `${seul || !J.length ? `<button class="btn go" data-f data-a="gd-accuse" ${seul ? '' : 'disabled'}>${seul ? `Arrêter ${esc(G.gens(A.sus[L[0]].g).nom)}` : `Encore ${L.length} suspects`}</button>` : ''}${J.length ? `<button class="btn ${seul ? '' : 'go'}" ${seul ? '' : 'data-f'} data-a="gd-go">Partir en service</button>` : ''}<button class="btn" data-a="gd-etats">Archives</button><button class="btn alt" data-a="title" data-back>Retour</button>`);
  }
  // --- le magasin de la brigade
  magasinG() {
    const S = this.app.pro.gend, ligne = (genre, id, nom, t) => { const a = G.possede(S, genre, id), p = G.prix(genre, id), on = genre === 'parc' && S.car === id; return `<button class="mag ${a ? 'eu' : ''}" data-a="${genre === 'parc' && a ? 'gd-prendre' : 'gd-achat'}" data-v="${genre}/${id}" ${genre === 'parc' ? `aria-pressed="${on}"` : ''} ${a ? (genre === 'parc' ? '' : 'disabled') : S.dot < p ? 'disabled' : ''}><b>${esc(nom)}</b><small>${esc(t)}</small><em>${on ? 'En service' : a ? (genre === 'parc' ? 'Prendre' : 'Monté') : pl(p, 'point')}</em></button>`; };
    this.voitureG(S); this.side('setup', 'Le magasin', `${this.teteG(S)}<p class="petit">Un point par service réussi, trois ou plus par affaire résolue, trois par galon.</p><h3 class="sub">Véhicules</h3>${Object.keys(G.PARC).map((k) => ligne('parc', k, racerById(k).name, G.PARC[k][1])).join('')}<h3 class="sub">Matériel</h3>${Object.entries(G.MATERIEL).map(([k, m]) => ligne('mat', k, m[0], m[2])).join('')}`, '<button class="btn go" data-f data-back data-a="gd-retour">Retour</button>');
  }
  etatsG() {
    const S = this.app.pro.gend, b = G.bilan(S); this.side('setup', 'États de service', `${this.teteG(S)}<dl class="recs"><dt>Services</dt><dd>${b.services}</dd><dt>Réussis</dt><dd>${b.reussis}</dd><dt>Affaires résolues</dt><dd>${b.resolues} sur ${b.affaires}</dd></dl>${S.faits.length ? `<h3 class="sub">Affaires classées</h3><ul class="faits">${S.faits.slice().reverse().map((f) => { const a = G.affaire(f.id); return `<li class="${f.ok ? 'ok' : ''}">${trombine(f.qui)}<span><b>${esc(a.nom)}</b><small>${f.ok ? `${esc(G.gens(f.qui).nom)}, en ${pl(f.j, 'service')}. ${esc(a.fin)}` : `C'était ${esc(G.gens(f.qui).nom)}. Parti sans laisser d'adresse.`}</small></span></li>`; }).join('')}</ul>` : '<p>Aucune affaire bouclée. Les archives sont vides, on y range le café.</p>'}`,
      '<button class="btn go" data-f data-back data-a="gd-retour">Retour</button><button class="btn alt" data-a="gd-zero">Tout recommencer</button>');
  }

  // --- au retour
  finGendarme(o, ok, d, out) {
    const S = this.app.pro.gend, arr = o.gd.type === 'arret', a = arr ? G.affaire(out.id) : G.affaire(S.aff.id), g = arr ? G.gens(out.s.g) : null, F = { radar: d.k !== undefined && [`Excès relevés`, d.k], escorte: d.sortis !== undefined && ['Importuns écartés', d.sortis], patrouille: d.pris !== undefined && ['Arrestations', d.pris], urgence: d.etat !== undefined && ['État de la glacière', `${Math.round(d.etat * 100)}\u00a0%`] }[o.gd.type];
    const t = arr ? { resolue: 'Affaire résolue !', innocent: 'Fausse piste', enfui: 'Envolé' }[out.cas] : d.titre, dl = `<dl>${F ? `<dt>${F[0]}</dt><dd>${F[1]}</dd>` : ''}<dt>Avancement</dt><dd class="${out.xp > 0 ? 'good' : 'ko'}">${out.xp < 0 ? '−' : '+'}${Math.abs(out.xp)}</dd>${out.dot ? `<dt>Dotation</dt><dd class="good">+${out.dot}</dd>` : ''}</dl>`;
    const promo = out.promo ? `<p class="note"><b>Te voilà ${out.promo.toLowerCase()}.</b> ${out.neufs.length ? `Nouveau service : ${out.neufs.map((s) => G.SERVICES[s].nom.toLowerCase()).join(', ')}.` : 'Le café est toujours aussi mauvais, mais on te le sert.'}</p>` : '';
    const gauche = arr ? `<div class="pris">${trombine(out.s.g)}<div><b>${esc(g.nom)}</b><p>${{ resolue: esc(a.fin), innocent: 'Il y avait bien une raison de fuir : le contrôle technique, périmé depuis neuf ans. Rien à voir avec l\'affaire.', enfui: 'Dernière trace : un nuage de poussière, et une main qui dit au revoir.' }[out.cas]}</p>${out.fin && out.cas !== 'resolue' ? `<p>L'affaire est classée. C'était ${esc(G.gens(out.vrai).nom)}, tout le monde le sait maintenant.</p>` : ''}</div></div>`
      : `<h3 class="sub">${out.d ? G.TRAITS[out.d.k].nom : 'Au rapport'}</h3><blockquote class="chef">${out.d ? esc(G.dit(out.d)) : 'Rien de neuf pour l\'enquête, mais le service est fait.'}<cite>${out.d ? (out.d.oui ? 'Un témoin, sûr de lui' : 'Un témoin, un peu flou') : 'Le major'}</cite></blockquote><p class="petit">${out.d?.v ? (out.d.oui ? 'Écarte tous ceux à qui ça ne ressemble pas.' : 'Un service réussi donne une réponse franche.') : ''}</p><div class="suss">${S.aff.sus.map((s, i) => this.suspect(S.aff, s, i)).join('')}</div>`;
    this.set('res', `<div class="res"><div class="head"><h2 ${t.length > 20 ? 'class="lg"' : ''}>${esc(t)}</h2><p>${arr ? esc(a.nom) : `${G.SERVICES[o.gd.type].nom}, ${esc(placeById(o.track).name)}${d.sub ? `${/^[a-zà-ÿ0-9]/.test(d.sub) ? ',' : '.'} ${esc(d.sub)}` : ''}`}</p></div><div class="plate scroll">${gauche}</div><div class="plate scroll">${this.teteG(S)}${promo}${dl}<div class="acts" style="margin-top:10px"><button class="btn go" data-f data-a="gd-suite">${arr && out.fin ? 'Affaire suivante' : 'Au dossier'}</button><button class="btn alt" data-a="title" data-back>Menu</button></div></div></div>`);
  }
  loading(o) {
    super.loading(o); if (o.kind !== 'gendarme') return; const S = this.app.pro.gend, A = S.aff, P = this.el.querySelectorAll('.load p'), s = G.SERVICES[o.gd.type]; if (P[0]) P[0].textContent = o.gd.type === 'arret' ? `Arrestation de ${G.gens(A.sus[A.acc].g).nom}` : s.nom; if (P[1]) P[1].textContent = s.t;
  }
  pause() { super.pause(); if (this.app.offer?.kind !== 'gendarme') return; this.el.querySelector('[data-a="redo"]')?.remove(); const q = this.el.querySelector('[data-a="quit"]'); if (q) q.textContent = 'Rentrer à la brigade'; this.el.querySelector('.pz h2')?.insertAdjacentHTML('afterend', '<p class="rap">Un service abandonné compte comme un service raté.</p>'); }

  act(a, v, b) {
    const A = this.app, S = A.pro.gend, snd = (k = 'click') => A.sound.ui(k); switch (a) {
      case 'm-gendarme': snd(); this.carBack = null; if (A.mode === 'garage') this.setup('gendarme'); else A.toModes('gendarme'); return; case 'gd-debut': snd('buy'); A.nouvelleBrigade(); this.ge.j = 0; return this.setup('gendarme');
      case 'gd-job': snd('move'); this.ge.j = +v; return this.setup('gendarme'); case 'gd-sus': snd('move'); G.ecarter(S, +v); A.savePro(); if (this.screen === 'res') { const x = S.aff.out.includes(+v); b.classList.toggle('non', x); b.setAttribute('aria-pressed', x); return; } return this.setup('gendarme'); case 'gd-go': snd(); return A.servir(this.ge.j);
      case 'gd-accuse': if (!G.accuser(S)) return snd('no'); snd('buy'); A.savePro(); return A.servir('arret'); case 'gd-mat': snd(); return this.magasinG(); case 'gd-etats': snd(); return this.etatsG(); case 'gd-retour': snd(); return this.setup('gendarme'); case 'gd-suite': snd(); this.ge.j = 0; return A.toModes('gendarme');
      case 'gd-achat': { const [g, id] = v.split('/'); if (!G.acheter(S, g, id)) return snd('no'); snd('wrench'); A.savePro(); return this.magasinG(); } case 'gd-prendre': G.prendre(S, v.split('/')[1]); snd('move'); A.savePro(); return this.magasinG();
      case 'gd-zero': if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Vraiment tout effacer ?'; return snd(); } A.pro.gend = null; A.pro.gone.gend = Date.now(); A.savePro(); snd(); return this.setup('gendarme');
    } return super.act(a, v, b);
  }
}
