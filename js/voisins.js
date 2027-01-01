// Les parties entre appareils voisins, côté jeu : le salon, le départ commun, la télé et ses manettes. S'ajoute à l'application (voir main.js).
import { Lien, ici, peutOuvrir } from './lien.js';
import * as N from './reseau.js';
import { Virtuelle, virtuelles, manettes } from './manettes.js';
import { VERSION } from './version.js';
import { NATIVE } from './save.js';
import { placeById } from './data/places.js';
import { ordinal, fmtTime, clamp } from './util.js';
import { kmhDe } from './data/race.js';

const code4 = () => String(1000 + Math.floor(Math.random() * 9000)), NON = { code: 'Ce n\'est pas le bon code.', plein: 'La partie est complète.', version: 'Vous n\'avez pas la même version du jeu. Rejoins plutôt par le navigateur : l\'adresse est affichée sur l\'autre téléphone.', coupe: 'La liaison est coupée. Vérifiez que les appareils sont sur le même Wi-Fi.', ferme: 'La partie a été fermée.' };
export const Voisins = {
  peutOuvrir, ici,
  // --- ouvrir, rejoindre, partir
  ouvrirSalon(type) {
    const w = this.ui.x.wifi, L = new Lien((de, o) => this.recuSalon(de, o)), code = code4(), nom = N.cleanNom(w.nom), r = L.ouvrir({ jeu: 'ferraille', v: VERSION, type, nom }, `${type}|${nom}|${VERSION}`, code); if (!r) { this.ui.dit = 'Le téléphone n\'a pas voulu ouvrir la partie. Vérifie qu\'il est relié au Wi-Fi, ou qu\'il partage sa connexion.'; return false; }
    this.salon = { L, type, role: type === 'tele' ? 'manette' : 'joueur', hote: true, code, port: r.port, adr: r.adr || [], J: [], etat: 'salon', n: 0, der: null, ecran: null, T: null }; this.salon.J = [this.moiSalon(1)]; return true;
  },
  joindreSalon({ hote, port, code, type = 'course', role }) { const L = new Lien((de, o) => this.recuSalon(de, o)); this.salon = { L, type, role: role || (type === 'tele' ? 'manette' : 'joueur'), hote: false, code, port, adr: [hote], J: [], etat: 'attente', n: 0, ecran: null, T: null }; L.joindre(hote, port, code); clearTimeout(this.att0); this.att0 = setTimeout(() => { if (this.salon?.L === L && !L.la) this.perduSalon('coupe'); }, 7000); },
  moiSalon(id) { const w = this.ui.x.wifi; return { ...N.cleanJ({ id, nom: w.nom || this.career?.name, col: w.col, car: w.car }, id - 1), id }; },
  quitterSalon() { const s = this.salon; this.salon = null; this.convoi = null; if (s?.type === 'tele' && s.hote) NATIVE?.tele?.(false); s?.L.fermer(); for (let i = virtuelles.length; i--; ) if (virtuelles[i].salon) virtuelles.splice(i, 1); this.bandeau(); },
  perduSalon(why) { const s = this.salon; if (!s) return; this.ui.dit = NON[why] || NON.coupe; const tele = s.type === 'tele', course = this.offer?.kind === 'wifi' && this.mode === 'race', mode = this.mode; this.quitterSalon(); if (s.role === 'ecran') { location.reload(); return; } this.offer = course ? { ...this.offer, D: null } : this.offer; this.ui.m = tele ? 'tele' : 'wifi'; if (mode === 'manette') this.mode = null; this.hud(false); this.swap(() => { this.done = true; this.ensureGarage(); this.ui.setup(tele ? 'tele' : 'wifi'); }); },

  // --- le courrier
  diffuser() { const s = this.salon; if (!s?.hote) return; s.reg = N.cleanReg({ ...this.ui.x.wifi, tours: this.ui.x.wifi.tours }); N.teindre(s.J); s.L.dire(0, { k: 'etat', J: s.J, reg: s.reg, etat: s.etat, ecran: s.ecran, type: s.type }); },
  // le salon se redessine souvent : on n'annonce que ce qui a vraiment bougé
  majSi() { const s = this.salon, w = this.ui.x.wifi, k = JSON.stringify([w.nom, w.col, w.car, N.cleanReg(w)]); if (!s?.L.la || s.dit === k) return; s.dit = k; this.majSalon(); },
  // mes réglages ont changé : l'hôte les annonce, l'invité les envoie
  majSalon() { const s = this.salon; if (!s) return; if (s.hote) { s.J[0] = { ...this.moiSalon(1), col: this.ui.x.wifi.col }; this.diffuser(); } else if (s.L.la) s.L.dire(1, { k: 'moi', v: VERSION, role: s.role, ...this.moiSalon(s.L.id) }); if (s.type === 'tele' && s.role === 'manette' && s.ecran) this.saluer(); },
  saluer() { const s = this.salon, j = s.J.find((q) => q.id === s.L.id) || this.moiSalon(s.L.id); s.L.dire(s.ecran, { k: 'manette', nom: j.nom, col: j.col }); },
  recuSalon(de, o) {
    const s = this.salon; if (!s) return; const h = s.hote;
    if (de === 0) switch (o.k) {
      case 'toi': if (!h) { s.L.battre(); s.etat = 'salon'; if (s.role === 'ecran') { s.L.dire(1, { k: 'ecran', v: VERSION }); this.poserEcran(); } else this.majSalon(); } this.voirSalon(); return;
      case 'non': this.perduSalon(o.why); return; case 'coupe': case 'ferme': this.perduSalon(o.k); return;
      case 'sort': this.parti(o.id); return; default: return;
    }
    switch (o.k) {
      // chez l'hôte
      case 'moi': if (!h) return; if (o.v !== VERSION) { s.L.dire(de, { k: 'version', v: VERSION }); return; } { const j = { ...N.cleanJ(o, s.J.length), id: de }, i = s.J.findIndex((q) => q.id === de); if (i >= 0) s.J[i] = j; else if (s.J.length < N.MAX_R) { s.J.push(j); this.sound.ui('buy'); } this.diffuser(); this.voirSalon(); } return;
      case 'ecran': if (!h || s.ecran) return; if (o.v !== VERSION) { s.L.dire(de, { k: 'version', v: VERSION }); return; } s.ecran = de; s.J = s.J.filter((j) => j.id !== de); this.diffuser(); this.saluer(); this.poserManette(); return;
      case 'pret': if (h && o.n === s.n) { s.prets.add(de); this.donnerDepart(); } return;
      // chez les invités
      case 'version': if (de === 1) this.perduSalon('version'); return;
      case 'etat': if (de !== 1 || !Array.isArray(o.J)) return; { const av = s.ecran; s.J = o.J.slice(0, N.MAX_R).map(N.cleanJ); s.reg = N.cleanReg(o.reg); s.etat = o.etat === 'course' ? 'course' : 'salon'; s.type = o.type === 'tele' ? 'tele' : 'course'; s.ecran = Number.isInteger(o.ecran) ? o.ecran : null; const j = s.J.find((q) => q.id === s.L.id); if (j) this.ui.x.wifi.col = j.col; if (s.role === 'manette' && s.ecran && s.ecran !== av) { this.saluer(); this.poserManette(); } else if (s.role === 'manette' && !s.ecran && this.mode === 'manette') this.oterManette(); this.voirSalon(); } return;
      case 'depart': { const D = de === 1 && s.role === 'joueur' && N.cleanDepart(o.D); if (D) { s.n = D.n; s.reg = D.reg; if (D.J.some((j) => j.id === s.L.id)) this.demarrer(D); } } return;
      case 'go': if (de === 1 && o.n === s.n && Number.isFinite(o.t)) this.convoi?.partir(o.t); return;
      case 'bilan': if (de === 1 && o.n === s.n) this.conclu(N.cleanTable(o.T)); return;
      case 'aban': this.sorti(de); return;
      // la télé et ses manettes
      case 'manette': if (s.role === 'ecran') this.nouvelleManette(de, o); return;
      case 'p': if (s.role === 'ecran') virtuelles.find((v) => v.id === de)?.poser(o.b | 0, +o.x); return;
      case 'v': if (s.role === 'manette' && de === s.ecran) { const d = clamp(Math.round(+o.d) || 0, 0, 400), f = clamp(+o.f || 0, 0, 1); if (this.opts.haptique !== false) try { if (NATIVE?.vibrer) NATIVE.vibrer(`${d}:${Math.round(f * 255)}`); else navigator.vibrate?.(d); } catch { /* sans vibreur */ } } return;
      case 'info': if (s.role === 'manette' && de === s.ecran) this.ui.infoManette(o); return;
    }
    if (this.convoi) { const r = this.convoi.recevoir(o, de); if (r?.fin && this.done) this.voirBilan(); }
  },
  parti(id) { const s = this.salon; if (id === 1 && !s.hote) { this.perduSalon('ferme'); return; } this.sorti(id); s.J = s.J.filter((j) => j.id !== id); if (s.role === 'ecran') { const i = virtuelles.findIndex((v) => v.id === id); if (i >= 0) { this.feed(`${virtuelles[i].nom} a posé sa manette`); virtuelles.splice(i, 1); this.accorderManettes(); } } if (s.hote) { if (s.ecran === id) { s.ecran = null; if (this.mode === 'manette') this.oterManette(); } s.prets?.delete(id); this.diffuser(); this.donnerDepart(); } this.voirSalon(); },
  sorti(id) { const c = this.convoi?.quitter(id); if (!c) return; if (this.mode === 'race' && !this.done) this.feed(`${c.name} a quitté la course`); else if (this.done) this.voirBilan(); },
  voirSalon() { if (this.salon && this.ui.screen === 'setup' && ['wifi', 'tele'].includes(this.ui.m) && !this.busy) this.ui.setup(); },

  // --- la course
  lancerWifi() { const s = this.salon; if (!s?.hote || s.etat === 'course') return; const D = N.depart({ n: ++s.n, reg: s.reg || this.ui.x.wifi, J: s.J, der: s.der, seed: ((Math.random() * 1e9) | 0) || 1 }); s.prets = new Set(); s.D = D; s.etat = 'course'; this.diffuser(); s.L.dire(0, { k: 'depart', D }); this.demarrer(D); clearTimeout(this.att1); this.att1 = setTimeout(() => { if (this.salon === s && s.n === D.n) this.donnerDepart(true); }, 40000); },
  async demarrer(D) {
    const s = this.salon, { E, opts } = N.plateau(D, s.L.id); s.T = null; this.flou = false; this.convoi = null; await this.launch({ kind: 'wifi', track: D.reg.place, reverse: D.reg.sens, laps: D.reg.tours, boost: D.reg.boost, D }, E, opts); if (this.salon !== s || s.n !== D.n || !this.convoi) return;
    if (s.go?.n === D.n) this.convoi.partir(s.go.t); else this.msg('On attend les autres', '', 6000); if (s.hote) { s.prets.add(1); this.donnerDepart(); } else s.L.dire(1, { k: 'pret', n: D.n });
  },
  donnerDepart(force) { const s = this.salon; if (!s?.hote || s.etat !== 'course' || s.parti === s.n || !s.prets.has(1)) return; if (!force && s.D.J.some((j) => !s.prets.has(j.id) && s.J.some((q) => q.id === j.id))) return; s.parti = s.n; clearTimeout(this.att1); const t = s.L.heure + 4300; s.L.dire(0, { k: 'go', n: s.n, t }); this.convoi?.partir(t); },
  poserWifi(r) { this.convoi = new N.Convoi(r, this.offer.D, this.salon.L.id, () => this.salon?.L.heure ?? performance.now()); },
  // à chaque image : l'heure commune, ma position, et la fin pour tout le monde
  battreConvoi(dt) {
    const c = this.convoi, s = this.salon; if (!s) return; c.caler(); for (const o of c.sortir(dt)) s.L.dire(0, o); if (!s.hote || s.etat !== 'course' || c.go === null) return; const H = c.r.cars.slice(0, c.D.J.length), un = H.filter((q) => q.finished).map((q) => q.finishTime); if (c.tousFini) { c.fini0 = (c.fini0 || 0) + dt; if (c.fini0 > 1.2) this.conclure(); } else if (un.length && c.temps - Math.min(...un) > N.ATTENTE) this.conclure();
  },
  conclure() { const s = this.salon, T = N.cleanTable(this.convoi.table()); if (s.etat !== 'course') return; s.etat = 'salon'; s.der = T.map((e) => e.i); s.L.dire(0, { k: 'bilan', n: s.n, T }); this.conclu(T); this.diffuser(); },
  conclu(T) { const s = this.salon; s.T = T; s.etat = 'salon'; const H = T.filter((e) => !e.bot); if (!s.compte || s.compte !== s.n) { s.compte = s.n; s.vic = s.vic || {}; if (H.length > 1 && !H[0].parti) s.vic[H[0].nom] = (s.vic[H[0].nom] || 0) + 1; this.liguer('wifi', H.map((e, i) => ({ nom: e.nom, col: e.col, pos: i + 1 }))); this.pro.stats.races++; const m = this.offer?.D?.J.findIndex((j) => j.id === s.L.id), moi = T.find((e) => e.i === m); if (moi && !moi.parti && T.length > 1) this.suivre({ mode: 'wifi', lieu: this.offer.track, car: this.offer.D.J[m].car, pos: moi.pos, gagne: moi.pos === 1, fini: moi.t !== null }); this.savePro(); } if (this.offer?.kind !== 'wifi') return; if (this.mode === 'race' && !this.done) this.finishRace(); else if (this.done && this.ui.screen === 'res') this.voirBilan(); else this.voirSalon(); },
  finWifi() { this.flou = false; this.voirBilan(); },
  voirBilan() { const s = this.salon; if (this.convoi) this.ui.bilanWifi(s?.T || N.cleanTable(this.convoi.table()), !!s?.T); },
  // je sors de la course ; si c'est moi qui reçois, elle s'arrête pour tout le monde
  quitterWifi() { const s = this.salon; this.flou = false; if (!s) { this.toTitle(); return; } if (s.hote) { if (s.etat === 'course') this.conclure(); else this.versSalon(); return; } if (this.convoi) { s.L.dire(0, { k: 'aban' }); this.convoi.quitter(s.L.id); } this.versSalon(); },
  versSalon() { this.done = true; this.swap(() => { this.hud(false); this.ensureGarage(); this.convoi = null; this.ui.setup('wifi'); }); },

  // --- la télé : elle fait tourner le jeu entier, les téléphones ne sont plus que des manettes
  poserEcran() { this.input.setTouch(false); this.opts0 = true; this.bandeau(); if (this.ui.screen !== 'title') this.toTitle(); },
  nouvelleManette(id, o) { let v = virtuelles.find((q) => q.id === id); const nom = N.cleanNom(o.nom, virtuelles.length), col = /^#[0-9a-f]{6}$/i.test(o.col) ? o.col : N.TEINTES_R[0]; if (v) Object.assign(v, { nom, col }); else { v = new Virtuelle(id, nom, col, (m) => this.salon?.L.dire(id, m)); v.salon = true; virtuelles.push(v); virtuelles.sort((a, b) => a.id - b.id); this.sound.ui('buy'); } this.accorderManettes(); },
  // les parties « même écran » suivent les manettes : autant de joueurs, dans l'ordre, avec leurs noms
  accorderManettes() { const n = virtuelles.length, m = this.ui.x.multi; this.infoT = null; if (m && n) { m.joueurs = clamp(n, 2, 4); m.J = m.J.map((j, i) => ({ ...j, cmd: `m${i + 1}` })); m.pose = 'droit'; virtuelles.forEach((v, i) => { this.pro.names[i] = v.nom; }); if (this.ui.screen === 'setup' && this.ui.m === 'multi') this.ui.setup(); } this.bandeau(); },
  bandeau() { this.ui.bandeauTele(this.salon?.role === 'ecran' ? { V: virtuelles, code: this.salon.code, adr: this.salon.adr[0], port: this.salon.port } : null); },
  // dans les menus, n'importe quelle manette navigue : croix, A pour valider, B pour revenir ; en course, Start pour la pause et Y pour se replacer
  naviguer(dt) {
    const P = manettes(); this.nav ||= {}; const course = this.mode === 'race' && !this.paused && !this.done && !this.flou; P.forEach((p, i) => { const e = (this.nav[p.id ?? i] ||= { b: 0, r: 0 }); let b = 0; for (const k of [0, 1, 3, 9, 12, 13, 14, 15]) if (p.buttons[k]?.value > 0.4 || p.coup >> k & 1) b |= 1 << k; if (p.coup) p.coup = 0; const [x, y] = p.axes; if (!course) { if (x > 0.6) b |= 1 << 15; if (x < -0.6) b |= 1 << 14; if (y > 0.6) b |= 1 << 13; if (y < -0.6) b |= 1 << 12; }
      const neuf = b & ~e.b, fl = b & 0xf000; e.r = fl && fl === (e.b & 0xf000) ? e.r + dt : 0; const rep = e.r > 0.42; if (rep) e.r -= 0.13; e.b = b; const K = (k) => this.key(k, { preventDefault() {}, key: k }, rep); if (course) { if (neuf & 512) K('Escape'); else if (neuf & 8 && !i && !this.multi) K('KeyR'); return; } if (this.mode === 'race' && this.paused && neuf & 512) { this.resume(); return; } if (neuf) document.body.classList.add('padnav');
      for (const [k, n] of [[12, 'ArrowUp'], [13, 'ArrowDown'], [14, 'ArrowLeft'], [15, 'ArrowRight']]) if ((neuf | (rep ? fl : 0)) >> k & 1) K(n); if (neuf & 1) { const a = document.activeElement; if (a && this.ui.el.contains(a) && a.matches('button,input')) a.click(); else K('ArrowDown'); } if (neuf & 2) K('Escape'); });
  },
  // ce que chaque manette affiche : où j'en suis, et quels boutons servent
  informer(dt) {
    if ((this.infoT = (this.infoT ?? 0) - dt) > 0) return; this.infoT = 0.25; const r = this.race, course = this.mode === 'race' && !this.paused && !this.done; virtuelles.forEach((v, i) => { const c = course && (this.multi ? r.humains[i] : i ? null : r.player), o = { k: 'info', m: course ? 'course' : 'menu' }; if (c) { o.p = r.jeu || r.derby ? '' : c.dead ? 'Épave' : r.racers.length > 1 ? ordinal(c.pos) : ''; o.t = r.jeu ? '' : c.finished ? fmtTime(c.finishTime) : r.derby ? '' : `Tour ${clamp(c.lap + 1, 1, r.laps)}/${r.laps}`; o.s = Math.round(Math.abs(c.vf) * kmhDe(c.car, r.track.big)); o.a = !r.unarmed && !r.soft ? 1 : 0; o.b = r.sansBoost ? 0 : 1; o.x = r.manuel ? 1 : 0; o.n = Math.round(c.nitro || 0); } else if (course) o.m = 'attente'; v.vibrationActuator && this.salon?.L.dire(v.id, o); });
  },
  // le téléphone devient une manette : plus d'image à calculer, seulement des boutons
  poserManette() { if (this.mode === 'manette') return; this.sound.music(null); this.swapManette(true); },
  swapManette(on) { const f = async () => { this.busy = true; await this.fade(true); this.hud(false); this.mode = on ? 'manette' : null; if (on) this.ui.manette(); this.busy = false; this.fade(false); }; f(); },
  oterManette() { this.mode = null; this.swap(() => { this.ensureGarage(); this.ui.setup('tele'); }); },
  // la page vient d'un téléphone voisin : on propose tout de suite de le rejoindre
  async voisin() { const q = await ici(); if (!q) return; const h = new URLSearchParams(location.hash.slice(1)); this.chezLui = { ...q, code: h.get('c') || '', ecran: h.has('ecran') }; if (placeById('port')) this.ui.arrivee(); },
};
