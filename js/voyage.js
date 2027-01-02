// La balade dans l'application : départ, événements, caisse, carte du tableau de bord, retour.
// Ces méthodes s'ajoutent à l'application (voir main.js).
import { money, rng } from './util.js';
import { racerById, fightStats } from './data/race.js';
import { ECH } from './data/monde.js';
import { NPC, civil, copStats, rivalsFor } from './mix.js';
import { offrir } from './ecole.js';
import { nomLieu, cleLieu } from './balade.js';
import { bits } from './missions.js';
import { TEINTES_LIEU, pastille } from './icones.js';

const $ = (s) => document.querySelector(s), H = 1 / 120, hasard = () => (Math.random() * 1e9) | 0;
const ETOILES = (n) => '★'.repeat(n) + '☆'.repeat(3 - n), PLUS = (v) => (v ? `, +${money(v)}` : '');
const MC = 0.5; // carte du tableau de bord : pixels par mètre
const FOND = { foret: '#5d7a4b', cimes: '#dfe7ee', plaine: '#a3a65f', desert: '#d6b070', usines: '#938a7e', port: '#a9b08e', ile: '#8fa55e' }, VOIE = { n: '#ffe9a8', r: '#fff6e2', v: '#fff6e2', t: '#c89a63', g: '#9fb4c8', s: '#b8824a' };
// la circulation et les gendarmes ; rend de quoi ajouter les rivaux
export function foule(E, st, R, n = 9, flics = 3) {
  const npc = (k, o) => E.push({ did: k + E.length, num: 0, color2: '#f3efe6', pattern: 'uni', skill: 0.95, aggr: 0.8, ...o, npc: k, mines: 0, arme: null, slot: 0, at: { x: 0, y: 0, a: 0 } });
  for (let i = 0; i < n; i++) npc('trafic', civil(i, R, true)); for (let i = 0; i < flics; i++) npc('police', { name: `Patrouille ${i + 1}`, color: '#f1f2f4', color2: '#17202e', team: 'police', car: NPC.police, stats: copStats(st, 1), up: {} }); return npc;
}
export const Voyage = {
  // x : { car, but (destination), defi (course à lancer) }
  startMonde(x = {}) {
    if (this.paused) { this.paused = false; this.hush(); }
    const m = this.pro.monde, s = hasard(), R = rng(s), c = racerById(x.car || m.car) || racerById('mistral'), up = {}; m.car = c.id; const st = fightStats(c, up, true), at = { x: m.x ?? 0, y: m.y ?? 0, a: m.a || 0 };
    const E = [{ isPlayer: true, did: 'me', ...this.me(c.id), car: c, up, stats: st, skill: 0.92, aggr: 0.4, arme: null, mines: 0, slot: 0, life: 1.4, at }], npc = foule(E, st, R);
    for (const e of rivalsFor({ car: c.id, opp: 'cat', n: 4, lvl: 1, arms: false, arme: 'aucune' }, true, R, st)) npc('rival', e); this.busy = true; this.enRoute = false;
    return this.launch({ kind: 'monde', track: 'monde', reverse: false, laps: 1, car: c.id, nuit: false, x }, E, { mode: 'jeu', unarmed: true, special: false, countdown: 0, seed: s, rubber: 1, balade: { monde: m, but: x.but, faits: { has: (c) => this.faits.has(c) } }, vie: { heure: 'cycle', dur: 1440, depart: m.h, seed: s } }).then(() => { if (x.defi && this.race?.rules?.goal === 'balade') this.race.rules.lancerDefi(x.defi); });
  },
  get enMonde() { return ['monde', 'ville'].includes(this.offer?.kind) && this.race?.rules?.goal === 'balade'; },
  get enVille() { return this.offer?.kind === 'ville' && this.race?.rules?.goal === 'balade'; },
  // position et heure retenues : c'est là qu'on reprendra
  poserMonde() { if (!this.enMonde) return; if (this.offer.royale) return; if (this.offer.etape || this.offer.trav) { this.caisse(); this.savePro(); return; } const r = this.race, p = r.player, m = this.enVille ? this.ficheV : this.pro.monde; if (!(p.trou > 0) && r.track.terre(p.x, p.y) > 0) { m.x = Math.round(p.x * 10) / 10; m.y = Math.round(p.y * 10) / 10; m.a = Math.round(p.a * 100) / 100; } if (r.vie?.heure != null) m.h = Math.round(r.vie.heure * 100) / 100; this.caisse(); this.savePro(); },
  // l'argent gagné ou perdu au fil de la route
  caisse(v = 0) { if (this.offer.etape) { this.bourse(v); return; } const R = this.race.rules, g = (R.gain || 0) + v; R.gain = 0; if (g) { this.pro.cash = Math.max(0, this.pro.cash + g); this.race.player.cash = this.pro.cash; } },
  quitterMonde() { this.poserMonde(); if (this.offer.royale) { this.quitterRoyale(); return; } if (this.offer.trav) { this.quitterTraversee(); return; } if (!this.offer.etape) this.releverMonde(); if (this.offer.etape) { this.quitterEtape(); return; } this.enRoute = false; this.swap(() => { this.ensureGarage(); this.ui.monde(); }); },
  // on laisse la voiture ici pour entrer quelque part
  descendre() { this.poserMonde(); this.enRoute = true; this.paused = false; this.hush(); },

  mondeHud() {
    if (this.enVille) { this.villeHud(); return; }
    const r = this.race, p = r.player; p.cash = this.pro.cash; if (this.offer.etape) this.bourse(); this.icones = {}; $('#h-porte').className = ''; this.porteL = null; this.hudCache.reg = null; this.tSauve = r.time; this.heureMonde();
    if (!this.fondMonde) { // la carte complète, une fois pour toutes
      const T = r.track, W = 1000 * ECH * MC, Ht = 600 * ECH * MC, b = document.createElement('canvas'); b.width = W; b.height = Ht; const g = b.getContext('2d'), S = 8, im = g.createImageData(W / S, Ht / S), hx = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)), F = Object.fromEntries(Object.entries(FOND).map(([k, v]) => [k, hx(v)])), e = [120, 154, 158];
      for (let j = 0, k = 0; j < Ht / S; j++) for (let i = 0; i < W / S; i++, k += 4) { const x = ((i + 0.5) * S) / MC, y = ((j + 0.5) * S) / MC, t = T.terre(x, y), c = t > 0 ? F[T.region(x, y)] || F.plaine : e; im.data[k] = c[0]; im.data[k + 1] = c[1]; im.data[k + 2] = c[2]; im.data[k + 3] = 255; }
      const q = document.createElement('canvas'); q.width = W / S; q.height = Ht / S; q.getContext('2d').putImageData(im, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(q, 0, 0, W, Ht); g.lineCap = g.lineJoin = 'round'; const L = T.A.map((e2) => { const P = new Path2D(); for (let k = 0; k < e2.n; k += 2) P.lineTo(T.px[e2.o + k] * MC, T.py[e2.o + k] * MC); P.lineTo(T.px[e2.o + e2.n - 1] * MC, T.py[e2.o + e2.n - 1] * MC); return [P, e2.t]; });
      for (const [P, t] of L) { g.lineWidth = t === 'n' ? 10 : 8; g.strokeStyle = 'rgba(23,24,26,.75)'; g.stroke(P); } for (const [P, t] of L) { g.lineWidth = t === 'n' ? 6.5 : 4.6; g.strokeStyle = VOIE[t]; g.stroke(P); } this.fondMonde = b;
    }
    const c = $('#h-map'); this.map = { monde: true, g: c.getContext('2d'), W: c.width, Ht: c.height };
  },
  icone(l) { const f = this.pro.monde.lieux.includes(cleLieu(l)), ok = this.faits.has(cleLieu(l)), k = `${l.k}/${l.k === 'service' ? l.id : ''}/${f}/${ok}`; if (!this.icones[k]) { const c = document.createElement('canvas'); c.width = c.height = 44; pastille(c.getContext('2d'), l.k, l.id, 22, 22, 21, { terne: !f, fait: ok }); this.icones[k] = c; } return this.icones[k]; },
  // lieux dont on a fait le tour : trois étoiles, course gagnée
  get faits() { if (this.faitsT !== this.pro.t || !this.faitsS) { this.faitsT = this.pro.t; const S = (this.faitsS = new Set()); for (const [k, v] of Object.entries(this.pro.missions)) if (bits(v) === 3) S.add('m:' + k); for (const [k, v] of Object.entries(this.pro.monde.defis)) if (v.w) S.add('d:' + k); } return this.faitsS; },
  mondeMap() {
    if (this.enVille) { this.villeMap(); return; }
    const { g, W, Ht } = this.map, r = this.race, R = r.rules, T = r.track, p = r.player, v = this.view, tourne = ![0, 4].includes(this.opts.camBig), yaw = tourne ? v.yaw || 0 : 0, k = R.royale ? 0.72 : R.course ? 0.8 : 1; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#789a9e'; g.fillRect(0, 0, W, Ht); const cx = W / 2, cy = tourne ? Ht * 0.6 : Ht / 2; g.translate(cx, cy); g.rotate(yaw); g.scale(k, k); g.translate(-p.x * MC, -p.y * MC); g.drawImage(this.fondMonde, 0, 0);
    if (R.gps && R.route?.length) { g.lineCap = g.lineJoin = 'round'; for (const [w, c] of [[9, '#17181a'], [5.5, R.course ? '#ff8a1f' : '#35c8ff']]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(p.x * MC, p.y * MC); for (let i = 2; i < R.route.length; i += 2) g.lineTo(T.px[R.route[i]] * MC, T.py[R.route[i]] * MC); g.stroke(); } }
    const c = Math.cos(yaw), s = Math.sin(yaw), at = (x, y) => { const dx = (x - p.x) * MC * k, dy = (y - p.y) * MC * k; return [cx + dx * c - dy * s, cy + dx * s + dy * c]; }; g.setTransform(1, 0, 0, 1, 0, 0);
    if (R.royale) this.carteRoyale(g, at, MC * k, W, Ht); else for (const l of T.lieux) { if (R.course && (l.k !== 'defi' || R.etape)) continue; const [x, y] = at(l.x, l.y); if (x < -20 || y < -20 || x > W + 20 || y > Ht + 20) continue; g.drawImage(this.icone(l), x - 15, y - 15, 30, 30); }
    const pt = (x, y, q, f, st = '#17181a', w = 2) => { g.beginPath(); g.arc(x, y, q, 0, 7); g.fillStyle = f; g.fill(); g.lineWidth = w; g.strokeStyle = st; g.stroke(); }; const cl = (this.tick >> 3) % 2; for (const q of r.cars) { if (q.isPlayer || q.out || R.royale && (q.dead || !R.visible(q))) continue; const [x, y] = at(q.x, q.y); if (x < 0 || y < 0 || x > W || y > Ht) continue; if (q.npc === 'trafic') pt(x, y, 3.6, '#8f9296', '#17181a', 1.5); else if (q.npc === 'police') pt(x, y, 7, q.dead ? '#6b6b6b' : (cl + q.id) % 2 ? '#ff3b30' : '#3d7bff'); else pt(x, y, 6.5, q.color); }
    // la destination reste au bord quand elle est hors de la carte
    if (R.gps) { let [x, y] = at(R.gps.x, R.gps.y); const u = Math.max(Math.abs(x - cx) / (W / 2 - 16), (y < cy ? (cy - y) / (cy - 16) : (y - cy) / (Ht - cy - 16))); if (u > 1) { x = cx + (x - cx) / u; y = cy + (y - cy) / u; } pastille(g, R.course ? 'fin' : 'gps', '', x, y, 15); }
    g.translate(cx, cy); g.rotate(p.a + yaw + Math.PI / 2); g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.fillStyle = p.color; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.setTransform(1, 0, 0, 1, 0, 0); g.lineWidth = 5; g.strokeStyle = 'rgba(23,24,26,.9)'; g.strokeRect(1, 1, W - 2, Ht - 2);
  },
  // à chaque image, en plus du tableau de bord commun
  mondeTick() {
    if (this.enVille) { this.villeTick(); return; }
    const r = this.race, R = r.rules; if (R.gain) this.caisse(); if (R.sale && r.time - this.tSauve > 12) { R.sale = false; this.tSauve = r.time; this.poserMonde(); } if (this.tick % 20 === 0) this.heureMonde(); if (this.tick % 6 === 0) { if (this.offer.etape) this.chronoEtape(); else if (this.offer.trav) this.chronoTraversee(); else if (this.offer.royale) this.chronoRoyale(); }
  },
  heureMonde() { const h = this.race.vie?.heure; if (h == null || this.offer.etape || this.offer.trav || this.offer.royale) return; this.pro.monde.h = h; this.setText('#h-time', `${Math.floor(h)} h ${String(Math.floor((h % 1) * 12) * 5).padStart(2, '0')}`); },
  porte(l) { const b = $('#h-porte'); this.porteL = l; if (!l) { b.className = ''; return; } b.style.setProperty('--t', TEINTES_LIEU[l.k]); b.innerHTML = `<b></b><span></span>${this.input.isTouch ? '' : '<kbd>E</kbd>'}`; b.children[0].textContent = nomLieu(l); b.children[1].textContent = { mission: 'Voir la mission', circuit: 'Entrer au circuit', service: 'Entrer', defi: 'Relever le défi' }[l.k]; b.className = 'on'; },
  entrer() { if (this.enVille) { this.soufflerVille(); return; } const l = this.porteL; if (!l || !this.enMonde || this.paused || this.busy || this.done) return; this.figer(); this.ui.arret(l); },
  figer() { this.paused = true; this.input.enabled = false; this.input.clear(); this.touchMode(this.input.isTouch); this.poserMonde(); },
  mondeEvent(e) {
    if (this.enVille && this.villeEvent(e)) return;
    if (this.offer.etape && this.etapeEvent(e)) return; if (this.offer.trav && this.traverseeEvent(e)) return; if (this.offer.royale && this.royaleEvent(e)) return;
    const m = this.pro.monde, buzz = (n) => this.input.buzz(n); switch (e.type) {
      case 'region': if (!e.debut || !m.km) this.msg(e.nom, '', 2200); break; case 'decouvert': this.feed(`Découvert : ${e.nom}`, 'good'); this.faitsS = null; this.icones = {}; break;
      case 'porte': this.porte(e.l); if (e.l) buzz(15); break; case 'flash': if (e.n || e.rec) this.msg(`${e.k} km/h ${ETOILES(e.n)}`, e.prix ? 'gold' : '', 2200); this.feed(`Radar : ${e.k} km/h${e.rec && e.old ? `, record (avant ${e.old})` : ''}${PLUS(e.prix)}`, e.prix ? 'good' : ''); buzz(40); break;
      case 'envol': { const d = e.d.toFixed(1).replace('.', ','); this.msg(`${d} m ${ETOILES(e.n)}`, e.prix ? 'gold' : '', 2200); this.feed(`${e.q.nom} : ${d} m${e.rec && e.old ? ', record' : ''}${PLUS(e.prix)}`, e.prix ? 'good' : ''); break; }
      case 'glisse': this.feed(`Zone de glisse : ${e.z.nom}`); break; case 'glissade': this.msg(`${e.p} pts ${ETOILES(e.n)}`, e.prix ? 'gold' : '', 2200); this.feed(`${e.z.nom} : ${e.p} points${e.rec && e.old ? ', record' : ''}${PLUS(e.prix)}`, e.prix ? 'good' : ''); break;
      case 'nain': this.feed(`Nain ${e.nb}/60 : +${money(e.prix)}`, 'good'); if (e.bonus) this.msg(`${e.nb} nains ! +${money(e.bonus)}`, 'gold', 3000); buzz(30); break; case 'arrive': this.msg('Tu y es', 'gold', 1600); break;
      case 'sirene': this.msg('Gendarmes !', 'bad', 1900); buzz(120); break; case 'niveau': this.feed('Ils envoient du renfort', 'bad'); break; case 'seme': this.msg('Semés !', 'gold', 2200); this.feed(`Personne derrière${PLUS(e.prix)}`, 'good'); break; case 'amende': this.caisse(-e.prix); this.msg('Contrôle des papiers', 'bad', 2800); this.feed(`Amende : ${money(e.prix)}`, 'bad'); buzz(200); break;
      case 'reset': if (Math.hypot(e.x - this.view.cx, e.y - this.view.cz) > 90) this.view.recaler(); break; case 'depart': this.porte(null); this.view.recaler(); this.msg(e.f.nom, 'gold', 2600); break; case 'verdict': this.verdictT = setTimeout(() => { if (this.enMonde && !this.paused && !this.done && !this.busy) { this.figer(); this.ui.verdictDefi(e); } }, 1500); this.msg(e.win ? 'Gagné !' : `${e.pos}e`, e.win ? 'gold' : '', 2400); this.suivre({ mode: 'mix', but: 'course', lieu: 'monde', car: m.car, pos: e.pos, gagne: e.win, fini: true }); break;
      case 'depanne': this.caisse(-e.prix); this.feed(`Dépanneuse : ${money(e.prix)}`, 'bad'); break; case 'plouf': this.msg('Plouf !', 'bad', 1500); buzz(200); break; case 'panne': this.msg('En panne', 'bad', 2000); buzz(300); break;
      case 'grange': { const d = offrir(this.pro, { car: e.g.car }, this.look()); this.savePro(); this.msg('Trésor de grange !', 'gold', 2400); this.sound.ui('buy'); setTimeout(() => { if (this.enMonde && !this.paused && !this.done && !this.busy) { this.figer(); this.ui.grange(e.g, d); } }, 1100); break; }
    }
  },
};
