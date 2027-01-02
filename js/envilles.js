// La vraie ville dans l'application : départ, tableau de bord, plaque de rue, petit plan, événements.
// Ces méthodes s'ajoutent à l'application, à côté de celles de la balade (voir voyage.js).
import { rng, fmtTime } from './util.js';
import { racerById, fightStats } from './data/race.js';
import { rivalsFor } from './mix.js';
import { foule } from './voyage.js';
import { rues, nomsLocaux } from './ville.js';
import { ficheDe } from './viree.js';
import { dessinerPlan, enseigne } from './plan.js';
import { PEINE_AIDE, villeById } from './data/ville.js';
import { NB_FLICS } from './cavale.js';

const $ = (s) => document.querySelector(s), hasard = () => (Math.random() * 1e9) | 0, DEMI = 330, VIT = { aucun: 0, normal: 12, dense: 18 };
export const HEURES_VILLE = [['vraie', 'L\'heure qu\'il est'], ['suite', 'Là où tu l\'as laissée'], ['8', 'Matin'], ['14', 'Après-midi'], ['20', 'Soir'], ['23', 'Nuit']];
export const CIELS_VILLE = [['beau', 'Beau temps'], ['averses', 'Averses'], ['brume', 'Brume']];
export const heureVille = (k, m, d = new Date()) => (k === 'vraie' ? d.getHours() + d.getMinutes() / 60 : k === 'suite' ? m.h : +k);
export const EnVille = {
  // la ville où l'on roule, ou la dernière choisie, et ce qu'on y a fait
  get villeId() { return this.pro.ville.ici; }, get ficheV() { return ficheDe(this.pro.ville); }, get nomV() { return villeById(this.pro.ville.ici).name; },
  // x : { course: {id, seul}, rues: {niv, n, seed}, but } ; les réglages viennent de la fiche
  // x.h : l'heure à garder, x.elan : la vitesse, x.vers : l'adresse visée (on arrive de la ville voisine)
  startVille(x = {}) {
    if (this.paused) { this.paused = false; this.hush(); } const s = this.ui.x.ville, V = this.pro.ville, m = this.ficheV, seed = hasard(), R = rng(seed), c = racerById(V.car) || racerById('mistral'), up = {}; V.car = c.id; if (x.rues) x = { ...x, rues: { ...x.rues, seed: x.rues.seed ?? seed } }; if (x.cav) x = { ...x, cav: { ...x.cav, seed } };
    const st = fightStats(c, up, true), E = [{ isPlayer: true, did: 'me', ...this.me(c.id), car: c, up, stats: st, skill: 0.92, aggr: 0.4, arme: null, mines: 0, slot: 0, life: x.cav ? 2 : 1.4, at: { x: m.x ?? 0, y: m.y ?? 0, a: m.a || 0 } }], npc = foule(E, st, R, VIT[s.trafic] ?? 12, x.cav ? NB_FLICS : 3); if (!x.cav) for (const e of rivalsFor({ car: c.id, opp: 'cat', n: 3, lvl: 1, arms: false, arme: 'aucune' }, true, R, st)) npc('rival', e);
    this.busy = true; this.enRoute = false; return this.launch({ kind: 'ville', track: V.ici, reverse: false, laps: 1, car: c.id, nuit: false, x }, E, { mode: 'jeu', unarmed: true, special: false, countdown: 0, seed, rubber: 1, balade: { ville: true, monde: m, trafic: s.trafic, ...x }, vie: { heure: 'cycle', dur: 1440, depart: x.h ?? heureVille(s.heure, m), seed, ciel: s.ciel === 'beau' ? null : s.ciel } });
  },
  quitterVille() { clearTimeout(this.verdictT); this.poserMonde(); this.swap(() => { this.ensureGarage(); this.ui.setup('ville'); }); },
  // la route continue dans la commune d'à côté : même heure, même vitesse, même destination
  passerVille(e) { if (this.busy || this.done || this.paused) return; this.poserMonde(); const V = this.pro.ville, h = this.race.vie?.heure; V.ici = e.id; Object.assign(ficheDe(V, e.id), { x: e.x, y: e.y, a: e.a }); this.savePro(); this.passage = true; this.startVille({ h, elan: e.v, vers: e.vers }); },
  // aller droit à une adresse d'une autre ville : q = { l } ou { n }, comme dans la recherche
  allerVille(id, q, x = {}) { if (this.enVille) this.poserMonde(); const V = this.pro.ville, o = q.l || rues(id).parNom[q.n], T = this.track(id), i = T.acces(o), m = ficheDe(V, id); V.ici = id; m.x = T.px[i]; m.y = T.py[i]; m.a = Math.atan2(T.ty[i], T.tx[i]); this.savePro(); return this.startVille(x); },
  // une cavale change la circulation et la police : on repart de là où l'on est, même heure, même rue
  cavaler(cav) { this.poserMonde(); return this.startVille({ cav, h: this.race?.vie?.heure }); },
  // en pleine balade, l'épreuve part d'où l'on est : la voiture est posée au départ
  epreuveVille(x) { this.resume(); const R = this.race.rules; if (x.course) R.epreuve(x.course.id, x.course.seul); else R.chercher(x.rues.niv, x.rues.n, hasard()); this.view.recaler?.(); this.offer.x = x; this.plaque(); },

  villeHud() {
    const r = this.race; r.player.cash = this.pro.cash; $('#h-porte').className = ''; this.porteL = null; this.hudCache.reg = null; this.tSauve = r.time; let b = $('#h-rue'); if (!b) { b = document.createElement('div'); b.id = 'h-rue'; b.innerHTML = '<b></b><small></small>'; $('#hud').append(b); } b.className = ''; this.nomRue = ''; this.fondP = null; const c = $('#h-map'); this.map = { monde: true, g: c.getContext('2d'), W: c.width, Ht: c.height }; this.vuesV = this.ruesVues(); this.plaque(); if (this.passage) { this.passage = false; this.msg(this.nomV, 'gold', 2600); }
  },
  ruesVues(id = this.villeId) { const S = new Set(ficheDe(this.pro.ville, id).rues); return new Set(rues(id).locales.filter((q) => S.has(q.nom)).map((q) => q.n)); },
  // la plaque émaillée : le nom de la rue où l'on roule
  plaqueRue(nom, neuve) { const b = $('#h-rue'); if (!b) return; if (!nom) { b.className = ''; return; } b.firstChild.textContent = nom; b.lastChild.textContent = neuve ? 'Nouvelle rue' : this.nomV; b.className = neuve ? 'on neuve' : 'on'; clearTimeout(this.plaqueT); if (neuve) this.plaqueT = setTimeout(() => { b.lastChild.textContent = this.nomV; b.classList.remove('neuve'); }, 2600); },
  // le bouton du bas : demander son chemin
  plaque() { const q = this.race.rules.quete, b = $('#h-porte'); if (!q || q.aide) { b.className = ''; return; } b.style.setProperty('--t', '#35c8ff'); b.innerHTML = `<b>Montre-moi</b><span>+ ${PEINE_AIDE} secondes</span>${this.input.isTouch ? '' : '<kbd>E</kbd>'}`; b.className = 'on aide'; },
  soufflerVille() { if (this.paused || this.busy || this.done || this.mode !== 'race') return; if (this.race.rules.souffler()) { this.sound.ui('no'); this.feed(`Le chemin est tracé : ${PEINE_AIDE} secondes de plus`, 'bad'); this.plaque(); } },
  villeMap() {
    const { g, W, Ht } = this.map, r = this.race, R = r.rules, T = r.track, p = r.player, v = this.view, tourne = ![0, 4].includes(this.opts.camBig), yaw = tourne ? v.yaw || 0 : 0, k = R.course || R.quete || R.cav ? 0.62 : 0.78, K = 1, D = DEMI * 2 * K;
    let f = this.fondP; if (!f || Math.hypot(f.x - p.x, f.y - p.y) > DEMI * 0.42 || f.k !== k || f.n !== this.vuesV.size) { const c = f?.c || document.createElement('canvas'); c.width = c.height = Math.ceil(D); f = this.fondP = { c, x: p.x, y: p.y, k, n: this.vuesV.size }; dessinerPlan(T.def.id, c.getContext('2d'), p.x, p.y, k, c.width, c.height, { vues: this.vuesV, noms: false, px: 1.35 }); }
    const cx = W / 2, cy = tourne ? Ht * 0.6 : Ht / 2, c = Math.cos(yaw), s = Math.sin(yaw), at = (x, y) => { const dx = (x - p.x) * k, dy = (y - p.y) * k; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; }; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#e6ddc9'; g.fillRect(0, 0, W, Ht); g.translate(cx, cy); g.rotate(yaw); g.drawImage(f.c, (f.x - p.x) * k - f.c.width / 2, (f.y - p.y) * k - f.c.height / 2); g.setTransform(1, 0, 0, 1, 0, 0);
    if (R.cav && !R.cav.calme && !R.cav.vu) { const Z = R.cav.zone, [x, y] = at(Z.x, Z.y); g.beginPath(); g.arc(x, y, Z.r * k, 0, 7); g.fillStyle = 'rgba(255,59,48,.2)'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#ff3b30'; g.stroke(); }
    if (R.gps && R.route?.length) { g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(...at(p.x, p.y)); for (let i = 2; i < R.route.length && i < 400; i += 2) g.lineTo(...at(T.px[R.route[i]], T.py[R.route[i]])); for (const [w, q] of [[9, '#17181a'], [5.5, R.course ? '#ff8a1f' : '#18a8e8']]) { g.lineWidth = w; g.strokeStyle = q; g.stroke(); } }
    if (!R.course && !R.quete && !R.cav) for (const l of T.repere) { const [x, y] = at(l.x, l.y); if (x < -12 || y < -12 || x > W + 12 || y > Ht + 12) continue; enseigne(g, l.k, x, y, 12); }
    const pt = (x, y, q, f2, w = 2) => { g.beginPath(); g.arc(x, y, q, 0, 7); g.fillStyle = f2; g.fill(); g.lineWidth = w; g.strokeStyle = '#17181a'; g.stroke(); }, cl = (this.tick >> 3) % 2; for (const q of r.cars) { if (q.isPlayer || q.out) continue; const [x, y] = at(q.x, q.y); if (x < 0 || y < 0 || x > W || y > Ht) continue; if (q.npc === 'trafic') pt(x, y, 3.6, '#8f9296', 1.5); else if (q.npc === 'police') pt(x, y, 7, (cl + q.id) % 2 ? '#ff3b30' : '#3d7bff'); else pt(x, y, 6.5, q.color); }
    const bord = (X, Y, kk, rr) => { let [x, y] = at(X, Y); const u = Math.max(Math.abs(x - cx) / (W / 2 - 16), y < cy ? (cy - y) / (cy - 16) : (y - cy) / (Ht - cy - 16)); if (u > 1) { x = cx + (x - cx) / u; y = cy + (y - cy) / u; } enseigne(g, kk, x, y, rr); }; if (R.cav?.bar) { const [x, y] = at(R.cav.bar.x, R.cav.bar.y); pt(x, y, 8, '#ffc21a'); } if (R.gps) bord(R.gps.x, R.gps.y, R.cav ? (R.cav.but?.planque ? (R.ouverte ? 'planque' : 'ferme') : 'sac') : R.course ? 'fin' : 'gps', 15); else if (R.quete?.niv === 'boussole') { const q = R.quete.L[R.quete.k], a = Math.atan2(q.y - p.y, q.x - p.x) + yaw, d = Math.min(W, Ht) * 0.4; g.save(); g.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d); g.rotate(a + Math.PI / 2); g.beginPath(); g.moveTo(0, -15); g.lineTo(13, 11); g.lineTo(0, 4); g.lineTo(-13, 11); g.closePath(); g.fillStyle = '#35c8ff'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#17181a'; g.stroke(); g.restore(); }
    g.translate(cx, cy); g.rotate(p.a + yaw + Math.PI / 2); g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.fillStyle = p.color; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.setTransform(1, 0, 0, 1, 0, 0); g.lineWidth = 5; g.strokeStyle = 'rgba(23,24,26,.9)'; g.strokeRect(1, 1, W - 2, Ht - 2);
  },
  villeTick() {
    const r = this.race, R = r.rules, e = R.course || R.quete || R.cav; if (R.gain) this.caisse(); if (R.sale && r.time - this.tSauve > 12 && !e) { R.sale = false; this.tSauve = r.time; this.poserMonde(); }
    if (e) this.setText('#h-time', fmtTime(e.t + (e.pen || 0))); else if (this.tick % 20 === 0) { const h = r.vie?.heure; if (h != null) { this.ficheV.h = h; this.setText('#h-time', `${Math.floor(h)} h ${String(Math.floor((h % 1) * 12) * 5).padStart(2, '0')}`); } }
  },
  // rend vrai quand l'événement est traité ici ; le reste suit la balade du pays
  villeEvent(e) {
    const buzz = (n) => this.input.buzz(n); if (e.type === 'cavale') { this.cavaleEvent(e); return true; } if (this.race.rules.cav || e.cav) { if (e.type === 'niveau') { this.msg(`${e.n} étoiles`, 'bad', 1500); this.feed(['', '', 'Une patrouille de plus', 'Ils montent des barrages', 'Herses sur la route', 'Ils sortent l\'hélicoptère'][e.n] || '', 'bad'); buzz(80); return true; } if (e.type === 'seme') { this.msg('Semés !', 'gold', 2000); this.feed('Ils ont perdu ta trace', 'good'); buzz(40); return true; } if (e.type === 'barrage') { this.feed('Barrage devant', 'bad'); buzz(60); return true; } if (e.type === 'crevaison') { if (e.car === this.race.player) { this.msg('Pneus crevés !', 'bad', 1800); buzz(200); } return true; } }
    switch (e.type) {
      case 'rue': this.plaqueRue(e.nom, e.neuve); if (e.neuve) { this.vuesV.add(e.n); buzz(20); if (e.nb === e.tot) { this.msg('Toutes les rues !', 'gold', 4000); this.feed('Tu as roulé dans toutes les rues de la ville', 'good'); } else if (e.nb % 10 === 0) this.feed(`${e.nb} rues sur ${e.tot}`, 'good'); } return true;
      case 'frontiere': this.passerVille(e); return true;
      case 'limite': this.msg('La carte s\'arrête ici', '', 1800); return true; case 'escale': this.feed(`${e.nom} : fait`, 'good'); this.msg(e.suite, 'gold', 2200); this.sound.ui('move'); buzz(40); return true;
      case 'depart': this.plaque(); this.view.recaler(); this.msg(e.f.nom, 'gold', 2800); return true; case 'trouvee': this.feed(`${e.nom} : ${fmtTime(e.t)}`, 'good'); if (e.suite) this.msg(e.suite, 'gold', 2600); this.sound.ui('move'); buzz(50); this.plaque(); return true;
      case 'bilan': this.caisse(); this.poserMonde(); this.plaque(); this.msg(e.cav ? (e.win ? 'Évadé !' : e.cav.k === 'pris' ? 'Arrêté' : 'C\'est fini') : e.n > 1 ? (e.win ? 'Gagné !' : `${e.pos}e`) : e.record ? 'Record !' : 'Terminé', e.win ? 'gold' : '', 2400); if (e.f) this.suivre({ mode: 'mix', but: 'course', lieu: this.villeId, car: this.pro.ville.car, pos: e.pos, gagne: e.win && e.n > 1, fini: true }); this.verdictT = setTimeout(() => { if (this.enVille && !this.paused && !this.done && !this.busy) { this.figer(); this.ui.bilanVille(e); } }, 1500); return true;
      case 'decouvert': case 'region': return true; default: return false;
    }
  },
  cavaleEvent(e) {
    const buzz = (n) => this.input.buzz(n), ou = e.nom ? ` ${e.nom}` : ''; switch (e.k) {
      case 'depart': this.msg(e.nom, 'bad', 2600); buzz(120); break; case 'repere': this.msg('Repéré !', 'bad', 1500); this.feed(`Vu${ou ? ` :${ou}` : ''}`, 'bad'); buzz(90); break; case 'tuyau': this.msg('On t\'a signalé', 'bad', 1700); this.feed(`Un voisin a téléphoné${ou ? ` :${ou}` : ''}`, 'bad'); buzz(60); break;
      case 'sac': this.msg(e.n === e.sur ? 'Tous les sacs ! À la planque' : `Sac ${e.n} sur ${e.sur}`, 'gold', 2200); this.feed(`${e.nom} : fait`, 'good'); buzz(50); break; case 'vu': this.msg('Pas devant eux !', 'bad', 1600); this.feed('Sème-les, et la planque s\'ouvre', ''); break;
      case 'passe': this.feed('Barrage passé', 'good'); break; case 'helico': this.msg('Hélicoptère !', 'bad', 1700); this.feed('Un pont ou un porche te cache de lui', ''); buzz(120); break; case 'plein': this.feed('L\'hélicoptère part faire le plein', 'good'); break;
    }
  },
  nbRues(id = this.villeId) { return [this.pro.ville.v[id]?.rues.length || 0, nomsLocaux(id)?.length ?? villeById(id).nbRues]; },
};
