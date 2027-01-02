// Écrans de la vraie Ferraille Royale : réglages, chargement, pause, résultats.
import { PapierUI } from './uipapier.js';
import { esc, money, fmtTime } from './util.js';
import { carteSvg } from './data/carte.js';
import { ECH } from './data/monde.js';
import { NB_R, RYTHMES, SAUTS_R, FORCES_R, CAISSES_R, cleRoyale } from './data/royale.js';
import { cleanRoyale } from './royale.js';
import { COUL_R } from './granderoyale.js';

const N = ' ', e1 = (n) => (n === 1 ? '1er' : `${n}e`), mn = (t) => fmtTime(t).replace(/\.\d+$/, ''), pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`;
export class RoyaleUI extends PapierUI {
  constructor(app) { super(app); this.x.royale = cleanRoyale((app.opts.parties || {}).royale); }
  relire() { super.relire(); if (this.s) this.x.royale = cleanRoyale(this.x.royale); }
  setup(m = this.m) { if (m !== 'royale') return super.setup(m); this.m = m; this.prepRoyale(this.cur); }
  prepRoyale(s) {
    const H = this.app.pro.royales || {}, r = H[cleRoyale(s)]; this.app.previewPure(s.car);
    this.side('setup', 'La vraie Ferraille Royale', `<p>${s.n} voitures sautent en parachute sur la Côte de Fer. Personne n'a d'arme : tout est dans les caisses. La rouille ferme le pays, cercle après cercle. La dernière qui roule gagne.</p>
      <dl class="caisses">${Object.entries(CAISSES_R).map(([k, [n, t]]) => `<dt style="--te:${COUL_R[k]}">${n}</dt><dd>${esc(t)}</dd>`).join('')}</dl>
      ${this.carBtn(s.car)}${this.fieldRow('Voitures', this.chips('n', NB_R.map((n) => [n, String(n)]), s.n))}${this.fieldRow('Partie', this.chips('rythme', Object.entries(RYTHMES).map(([k, v]) => [k, v[0]]), s.rythme), { court: 'environ quatre minutes', normal: 'environ six minutes', long: 'environ neuf minutes' }[s.rythme])}${this.fieldRow('Où tu sautes', this.chips('saut', Object.entries(SAUTS_R), s.saut))}${this.fieldRow('Les autres', this.chips('lvl', FORCES_R.map((n, i) => [i, n]), s.lvl), ['ils fouillent plus qu\'ils ne tirent', 'ils savent se servir de ce qu\'ils trouvent', 'ils te cherchent'][s.lvl])}${this.camRow(true)}
      ${r ? `<dl class="recs"><dt>Meilleure place</dt><dd>${e1(r.pos)} sur ${s.n}</dd><dt>Épaves, au mieux</dt><dd>${r.k}</dd><dt>Victoires</dt><dd>${r.v} sur ${pl(r.n, 'partie')}</dd></dl>` : ''}<p class="petit">Toutes les voitures ont à peu près la même force : la tienne change surtout la conduite. Hors des routes, une voiture de terre passe mieux.</p>`, this.acts('Sauter'));
  }
  launchMode() { if (this.m !== 'royale') return super.launchMode(); this.app.sound.ui('click'); return this.app.startRoyale(this.cur); }
  // la grande carte : la zone rouillée, l'abri, le prochain cercle, le colis
  carteRouille(R, moi) {
    const z = R.z, c = (x) => (x / ECH).toFixed(1), q = R.colis;
    return `<div class="cb wm vm" id="w-carte"><div class="feuille libre">${carteSvg()}<svg class="routes ronds" viewBox="0 -20 1000 640" aria-hidden="true"><path class="rouille" fill-rule="evenodd" d="M0 -20H1000V620H0z M${c(z.x - z.r)} ${c(z.y)}a${c(z.r)} ${c(z.r)} 0 1 0 ${c(z.r * 2)} 0a${c(z.r)} ${c(z.r)} 0 1 0 ${c(-z.r * 2)} 0z"/><circle class="bord" cx="${c(z.x)}" cy="${c(z.y)}" r="${c(z.r)}"/>${z.st !== 'clos' ? `<circle class="suite" cx="${c(z.x1)}" cy="${c(z.y1)}" r="${Math.max(3, z.r1 / ECH).toFixed(1)}"/>` : ''}</svg>${q ? `<i class="vp but" style="left:${c(q.x)}px;top:${(q.y / ECH + 20).toFixed(1)}px"><b>?</b><span>Colis</span></i>` : ''}<i class="moi" style="left:${c(moi.x)}px;top:${(moi.y / ECH + 20).toFixed(1)}px;--a:${((moi.a * 180) / Math.PI + 90).toFixed(0)}deg"><svg viewBox="0 0 24 24"><path d="M12 1 21 22 12 17 3 22z"/></svg></i></div>
      <div class="zoom"><button data-a="w-zoom" data-v="1.6" aria-label="Agrandir">+</button><button data-a="w-zoom" data-v="0.625" aria-label="Réduire">−</button></div></div>`;
  }
  loading(o) { if (!o.royale) { super.loading(o); return; } const j = o.royale; this.set('load', `<div class="load pays"><div><h2>La vraie Ferraille Royale</h2><p>${j.n} voitures, un seul vainqueur. Saut : ${SAUTS_R[j.saut].toLowerCase()}.</p></div><div class="mini wm">${carteSvg()}</div><div class="step" id="l-t">On plie les parachutes</div><div class="bar2"><i id="l-b" style="width:2%"></i></div></div>`); }
  pause() {
    const A = this.app, j = A.offer?.royale; if (!j || !A.enMonde) { super.pause(); return; } const p = A.race.player, R = A.race.rules, z = R.z; if (!['pause', 'options', 'help', 'touches', 'panneaux'].includes(this.screen)) { this.w.vue = null; this.viserVue(p.x, p.y, 1.5); }
    this.set('pause', `<div class="wpause"><div class="top"><button class="icon" data-a="resume" data-back aria-label="Reprendre"><svg viewBox="0 0 24 24"><path d="M14.500 4 6.500 12l8 8 2.200-2.200L10.900 12l5.800-5.800z"/></svg></button><div class="who"><span>La vraie Ferraille Royale</span></div><div class="money">${pl(R.vivants, 'voiture')}</div></div>${this.carteRouille(R, p)}<div class="hub g mi"><div class="plate"><div class="scroll"><dl class="wd"><dt>Cercle</dt><dd>${z.k + 1} sur 6${z.st === 'ferme' ? ', il se ferme' : z.st === 'clos' ? ', fermé' : `, se ferme dans ${mn(Math.max(0, z.t))}`}</dd><dt>Jusqu'à l'abri</dt><dd>${R.dehors ? `${Math.round(R.dehors)}${N}m` : 'tu y es'}</dd><dt>Tes épaves</dt><dd>${p.kills}</dd><dt>Carrosserie</dt><dd>${Math.round((p.hp / p.hpMax) * 100)}${N}%</dd><dt>Blindage</dt><dd>${Math.round(p.bl)}${N}%</dd></dl><p>En blanc, le prochain abri. Ce qui est teinté rouille te ronge la tôle.</p></div><div class="acts bas deux"><button class="btn go" data-f data-a="resume">Reprendre</button><button class="btn" data-a="v-refaire">Recommencer</button>${this.camBtn()}<button class="btn" data-a="options">Options</button><button class="btn" data-a="help">Commandes</button><button class="btn alt" data-a="quit">Abandonner</button></div></div></div></div>`); this.tenir();
  }
  finRoyale(o) {
    const r = o.old, j = o.j, n = j.n, vifs = o.L.filter((q) => q.vif).length, L = [['Temps de survie', mn(o.t)], ['Épaves', o.k], ['Prime', money(o.prime)]], i0 = o.L.findIndex((q) => q.moi), dix = o.L.map((q, i) => [q, i]).filter(([, i]) => i < 5 || Math.abs(i - i0) < 2);
    const mot = o.win ? (o.premiere ? 'Ta première victoire à ce réglage.' : 'Encore une. Ils vont finir par te viser en premier.') : o.rouille ? 'La rouille ne se bat pas, elle attend. Pars plus tôt vers le prochain cercle.' : o.par ? `${o.par} t'a eu.` : 'Un mur, un ravin, et plus personne au volant.';
    this.set('lieu', `<div class="modal dim"><div class="plate wlieu ve"><div class="vh"><small>La vraie Ferraille Royale, ${n} voitures, ${FORCES_R[j.lvl].toLowerCase()}</small><h2>${o.win ? 'La dernière qui roule, c\'est la tienne' : `${e1(o.pos)} sur ${n}`}</h2></div><div class="scroll rroy"><div><dl class="wd">${L.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><p class="${o.win ? 'good' : 'mot'}">${esc(mot)}</p>${o.record && !o.premiere ? `<p class="good">${o.pos < r.pos ? `Ta meilleure place : tu étais à ${e1(r.pos)}.` : `Ton record d'épaves : ${o.k}.`}</p>` : ''}
      ${o.win || vifs < 2 ? '' : `<p class="petit">Les ${vifs} dernières voitures se battent encore.</p>`}</div><table><thead><tr><th></th><th>Pilote</th><th>Épaves</th><th>Fin</th></tr></thead><tbody>${dix.map(([q, i], k) => `${k && dix[k - 1][1] < i - 1 ? '<tr class="trou"><td colspan="4">…</td></tr>' : ''}<tr class="${q.moi ? 'me' : ''}"><td>${q.vif && !o.win ? '·' : i + 1}</td><td style="--c:${q.col}">${esc(q.nom)}</td><td>${q.k}</td><td>${q.vif ? (o.win ? 'gagne' : 'roule encore') : `${mn(q.t)}${q.par ? `, ${esc(q.par)}` : ''}`}</td></tr>`).join('')}</tbody></table></div><div class="acts"><button class="btn go" data-f data-a="v-refaire">Ressauter</button><button class="btn" data-a="r-changer">Changer les réglages</button><button class="btn alt" data-back data-a="r-menu">Menu principal</button></div></div></div>`);
  }
  act(a, v, b) {
    const A = this.app, snd = (k = 'click') => A.sound.ui(k); switch (a) {
      case 'm-royale': snd(); this.carBack = null; if (A.mode === 'garage') this.setup('royale'); else A.toModes('royale'); return;
      case 'r-changer': snd(); A.quitterRoyale(); return; case 'r-menu': snd(); A.enRoute = false; A.toTitle(); return;
    } return super.act(a, v, b);
  }
}
