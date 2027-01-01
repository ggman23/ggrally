// Accueil : quatre grandes portes, des familles de modes qui ouvrent chacune leur écran, et les derniers modes joués.
import { DefisUI } from './uidefis.js';
import { VRAIS, battus } from './vrais.js';
import { EXPLOITS } from './data/exploits.js';
import { TOURS, COLS, faitsCols } from './grandscols.js';
import { DISC } from './disciplines.js';
import { enCoursA } from './attente.js';
import { feteDe, FETES } from './saisons.js';
import { COURSES_FETE } from './data/fetes.js';
import { esc, money, ordinal } from './util.js';
import * as C from './career.js';
import * as E from './etapes.js';
import { VERSION } from './version.js';
import { NATIVE } from './save.js';
import { MISSIONS, totalEtoiles, contrat, CONTRATS } from './missions.js';
import { nbPermis } from './ecole.js';
import { etatMonde } from './balade.js';
import { dayKey } from './mix.js';
import { EXOS } from './data/adresse.js';
import { TABLES } from './data/tables.js';
import { FAMILLES, modeDe, ACTIONS, image } from './data/accueil.js';
import { SUCCES } from './data/trophees.js';
import { nbSucces } from './trophees.js';
import { MOMENTS } from './data/moments.js';
import { GRADES, grade } from './gendarme.js';

const pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, NB = 4;
// ce qui change d'un jour à l'autre passe devant la phrase de la fiche
const ETAT = {
  'm-pour': (p) => p.stats.cavales && `${p.stats.cavales} fois échappé`, 'm-champ': (p) => p.champ && `En cours, course ${Math.min(p.champ.round + 1, p.champ.places.length)}/${p.champ.places.length}`, 'm-foot': (p) => p.stats.foot && `${pl(p.stats.foot, 'match')} gagné${p.stats.foot > 1 ? 's' : ''}`,
  'm-tt': (p, u, f) => { const L = enCoursA(p).filter((c) => (f === 'multi') === (c.players.length > 1)), c = L[0], k = c && `${Math.min(c.round + 1, c.places.length)}/${c.places.length}`; return L.length > 1 ? `${L.length} compétitions en cours` : c ? (c.mon ? `Monument, étape ${k}` : c.tn ? 'Tournoi en cours' : `En cours, manche ${k}`) : ''; }, 'm-coupe': (p) => { const L = enCoursA(p, 'coupe'), c = L[0]; return L.length > 1 ? `${L.length} compétitions en cours` : c && `${DISC[c.jeu.jeu].nom} : ${c.tn ? 'tournoi' : 'championnat'} en cours`; }, 'm-adresse': (p, u) => { const n = Object.values(u.medailles()).filter((m) => m >= 0).length; return n && `${n}/${EXOS.length} parcours réussis`; },
  'd-mini': (p) => { const n = Object.values(p.tables).filter((v) => v === 1).length; return n && `${n}/${TABLES.length} tables gagnées`; }, 'd-voyage': (p) => { const V = p.voyage, n = Object.values(p.voyages).filter((r) => r.v).length; return V ? `En route : étape ${Math.min(V.k + 1, E.voyageById(V.id).E.length)} sur ${E.voyageById(V.id).E.length}` : n && `${n}/${E.VOYAGES.length} voyages gagnés`; },
  'm-multi': (p, u) => { const s = u.app.soiree, n = s ? Object.values(s).reduce((a, b) => a + b, 0) : 0; return n && `${pl(n, 'partie')} ce soir`; }, monde: (p) => p.monde.km > 0.5 && `${Math.floor(etatMonde(p.monde).tout * 100)}\u00a0% exploré`, 'm-ville': (p) => { const F = Object.values(p.ville.v).filter((f) => f.rues.length), n = F.reduce((s, f) => s + f.rues.length, 0); return n && `${pl(n, 'rue')} parcourue${n > 1 ? 's' : ''}${F.length > 1 ? ` dans ${F.length} villes` : ''}`; }, missions: (p) => { const e = totalEtoiles(p); return e && `${e}/${MISSIONS.length * 3} étoiles`; },
  trophees: (p) => { const n = nbSucces(p); return n && `${n} sur ${SUCCES.length} succès`; }, 'm-moments': (p) => { const n = MOMENTS.filter((q) => p.moments?.[q.id] & 1).length; return n && `${n}/${MOMENTS.length} réussis`; }, 'm-vrai': (p) => battus(p) && `${battus(p)}/${VRAIS.length} battus`, 'm-exploits': (p) => { const n = EXPLOITS.filter((q) => p.moments?.[q.id] & 1).length; return n && `${n}/${EXPLOITS.length} réussis`; }, 'm-rallye': (p) => p.rallye && `En cours, spéciale ${p.rallye.k + 1} sur 6`,
  'm-cols': (p) => { const t = p.cols?.cours, n = faitsCols(p, 'monte') + faitsCols(p, 'descend'); return t ? `${TOURS[t.id].nom} : étape ${t.k + 1} sur ${TOURS[t.id].E.length}` : n && `${n} sur ${COLS.length * 2} montées et descentes`; },
  'm-fete': (p) => { const n = Object.keys(p.fetes || {}).length, f = feteDe(); return f ? `C'est ${f === 'avril' ? 'le premier avril' : f === 'artifice' ? 'soir de feu d\'artifice' : FETES[f]} !` : n && `${n}/${COURSES_FETE.length} gagnées`; },
  'm-filiere': (p) => { const S = p.filiere; return S && (S.etat === 'saison' ? `Année ${S.an}, course ${S.k + 1}` : S.cv.length ? 'L\'hiver, et des propositions' : ''); }, 'm-gendarme': (p) => p.gend && `${GRADES[grade(p.gend)][0]}, affaire ${p.gend.faits.length + 1}`, visite: (p) => p.visite && !p.visite.fini && p.visite.k && `Étape ${p.visite.k + 1} sur 5`,
  defi: (p) => p.defi?.key === dayKey() && p.defi.best?.ok && 'Réussi, reviens demain', formules: (p) => (p.mixes.length ? `${pl(p.mixes.length, 'gardée')}` : 'Aucune pour l\'instant'), atelier: (p) => p.tracks.length && `${pl(p.tracks.length, 'dessiné')}`,
};
export class AccueilUI extends DefisUI {
  constructor(app) { super(app); this.fa = null; this.versFa = null; }
  dire(m, f) { return ETAT[m.a]?.(this.app.pro, this, f) || m.t; }
  tuile(m, x = '', f = null) { return `<button class="tile v v-${image(m.a)} ${x}" data-a="${m.a}"><b>${m.nom}</b><span>${this.dire(m, f)}</span></button>`; }
  title() {
    if (this.versFa) { const f = this.versFa; this.versFa = null; if (!this.panne) return this.famille(f); }
    const c = this.app.career, p = this.app.pro, e = totalEtoiles(p), permis = nbPermis(p), fe = this.app.opts.fete === 'non' ? null : feteDe(), n = CONTRATS.filter((q) => { const k = contrat(p, q.id); return k.ouvert && !k.fini; }).length, der = [...(fe ? ['m-fete'] : []), ...(this.app.opts.recents || []).filter((a) => ACTIONS.includes(a) && !(fe && a === 'm-fete'))].slice(0, NB); this.fa = null;
    this.set('title', `<div class="title t3"><div class="tl1"><h1 class="logo"><b>Ferraille</b><i>Royale</i></h1><p>${c ? `${esc(c.name)}, ${ordinal(C.rankOf(c))} au classement, ${money(c.cash)} en poche.` : 'Du combat, des sirènes, des Grands Prix, et une boule de pétanque à quatre roues.'}</p>${this.panne ? `<p class="panne" role="alert">Un problème a interrompu cet écran, te revoilà à l'accueil. Tes sauvegardes sont intactes.<small>${esc(this.panne)}, version ${VERSION}</small></p>` : ''}<p class="cloud" id="cloud">${this.cloudTxt || ''}</p></div>
      <div class="fams acc scroll">${!c && !p.visite?.k && !p.stats.races && !(this.app.opts.recents || []).some((m) => m !== 'visite') ? '<button class="bienv wide" data-a="visite"><b>Première fois ici ?</b><span>Dix minutes au volant, et tu sauras tout faire. On t\'accompagne.</span><em>Visite guidée</em></button>' : ''}<div class="duo trio wide"><button class="tile go" data-f data-a="${c ? 'hub' : 'new'}"><b>Carrière</b><span>${c ? 'Reprendre' : 'Commencer'} : armes, billets, duels</span></button><button class="tile pays" data-a="monde"><b>La Côte de Fer</b><span>${p.monde.km > 0.5 ? `Rouler librement, ${Math.floor(etatMonde(p.monde).tout * 100)}\u00a0% exploré` : 'Tout le pays à parcourir, sans barrières'}</span></button><button class="tile mis" data-a="missions"><b>Missions et permis</b><span>${e ? `${e}/${MISSIONS.length * 3} étoiles, ` : ''}${permis ? `${permis} permis` : e ? 'aucun permis' : 'Une carte, une école, des contrats'}${n ? `, ${pl(n, 'contrat')}` : ''}</span></button><button class="tile gar" data-a="garage"><b>Mon garage</b><span>${p.cars.length ? `${pl(p.cars.length, 'voiture')}, ` : 'Occasions, pièces, peinture, '}${money(p.cash)}</span></button></div>
      <h3 class="wide">Choisis ton genre</h3><div class="wide six">${FAMILLES.map((f) => `<button class="tile v fa v-f-${f.id}" data-a="famille" data-v="${f.id}"><b>${f.nom}</b><span>${f.t}</span><i>${f.modes.length}</i></button>`).join('')}</div>
      ${der.length ? `<h3 class="wide">${!fe ? 'Tes derniers modes' : der.length > 1 ? 'En ce moment, et tes derniers modes' : 'En ce moment'}</h3><div class="wide der">${der.map((a) => this.tuile(modeDe(a), 'p')).join('')}</div>` : ''}</div>
      <div class="menu"><button class="btn alt" data-a="options">Options</button><button class="btn alt" data-a="files">Ma partie</button><button class="btn alt" data-a="help">Commandes</button><button class="btn alt" data-a="codes">Codes</button>${NATIVE ? '<button class="btn alt" data-a="exit">Quitter</button>' : '<button class="btn alt" data-a="full">Plein écran</button>'}<span class="ver">Version ${VERSION}</span></div></div>`); this.panne = null;
    this.el.querySelector('.menu [data-a="files"]')?.insertAdjacentHTML('beforebegin', `<button class="btn alt" data-a="trophees">Trophées${nbSucces(p) ? ` ${nbSucces(p)}/${SUCCES.length}` : ''}</button><button class="btn alt" data-a="hist">Progression</button>`);
  }
  // une famille ouverte : ses modes, et le chemin du retour
  famille(id) {
    const f = FAMILLES.find((q) => q.id === id) || FAMILLES[0], k = FAMILLES.indexOf(f), nx = FAMILLES[(k + 1) % FAMILLES.length], pv = FAMILLES[(k + FAMILLES.length - 1) % FAMILLES.length]; this.fa = f.id;
    this.set('famille', `<div class="famv"><div class="whead"><div><h2>${f.nom}</h2><p>${f.t}</p></div><div class="acts"><button class="btn alt" data-a="famille" data-v="${pv.id}" aria-label="Famille précédente : ${pv.nom}">‹ ${pv.nom}</button><button class="btn alt" data-a="famille" data-v="${nx.id}" aria-label="Famille suivante : ${nx.nom}">${nx.nom} ›</button><button class="btn" data-a="acc" data-back>Accueil</button></div></div><div class="scroll gr">${f.modes.map((m, i) => this.tuile(m, '', f.id).replace('<button', i ? '<button' : '<button data-f')).join('')}</div></div>`);
  }
  ici(nom = this.screen) { return nom === 'famille' ? { sports: 'sports', multi: 'plusieurs' }[this.fa] || 'accueil' : super.ici(nom); }
  noterMode(a) { if (!ACTIONS.includes(a)) return; const o = this.app.opts, L = [a, ...(o.recents || []).filter((q) => q !== a)].slice(0, NB); o.recents = L; this.app.applyOptions(); }
  async act(a, v, b) {
    const snd = () => this.app.sound.ui('click');
    if (a === 'famille') { snd(); this.famille(v); return; } if (a === 'acc') { snd(); this.title(); return; }
    // en quittant un mode, on retombe sur la famille d'où l'on venait
    if (a === 'title' && this.fa) this.versFa = this.fa;
    if ((this.screen === 'title' || this.screen === 'famille') && ACTIONS.includes(a)) this.noterMode(a);
    return super.act(a, v, b);
  }
}
