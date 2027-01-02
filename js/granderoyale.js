// La vraie Ferraille Royale dans l'application : départ, messages, petite carte, arrivée. S'ajoute à l'application (voir main.js) ;
// les règles sont dans royale.js.
import { rng, fmtTime, TAU } from './util.js';
import { ARMS } from './arms.js';
import { CAISSES_R, CERCLES } from './data/royale.js';
import { cleanRoyale, plateauR, noterR, ficheR } from './royale.js';

export const COUL_R = { boite: '#ffb02e', ammo: '#e8d27a', blindage: '#4fe0c0', fix: '#ff6a4d', nitro: '#4aa8ff' };
export const GrandeRoyale = {
  startRoyale(j0) {
    if (this.paused) { this.paused = false; this.hush(); } const j = cleanRoyale(j0), seed = (Math.random() * 1e9) | 0, R = rng(seed), x = R(); this.busy = true; this.enRoute = false;
    return this.launch({ kind: 'monde', royale: j, track: 'monde', reverse: false, laps: 1, car: j.car, nuit: false, x: { from: 'royale' } }, plateauR(j, this.me(j.car), seed), { mode: 'jeu', unarmed: false, special: true, countdown: 2.2, seed, rubber: 0, balade: { monde: ficheR(), royale: { ...j, seed }, faits: { has: () => false } }, vie: { heure: 'cycle', dur: 1440, depart: R.pick([8, 11, 14, 17, 18.5]), seed, ciel: x < 0.14 ? 'averses' : x < 0.22 ? 'brume' : null } });
  },
  royaleEvent(e) {
    const r = this.race, me = r.player, R = r.rules, buzz = (n) => this.input.buzz(n); switch (e.type) {
      case 'posee': this.msg('Fouille les caisses !', 'gold', 2200); buzz(90); return true; case 'poseeR': return true;
      case 'caisseR': this.feed({ boite: 'Une arme', ammo: 'Des balles', blindage: 'Blindage', fix: 'Une clé : la tôle se redresse', nitro: 'Nitro' }[e.k], 'good'); return true;
      case 'armeR': { const a = ARMS[e.k]; this.armName = a.court; document.body.classList.remove('nomine'); document.querySelector('#touch .mine').textContent = a.court; this.hudCache.mines = null; this.msg(e.colis ? `Colis : ${a.nom}, blindage, balles` : `${a.nom}${e.n > 1 ? `, ${e.n} coups` : ''}`, 'gold', 2000); this.sound.ui('buy'); return true; }
      case 'cercle': if (e.r) this.feed('Le prochain abri est sur la carte'); else this.msg('Dernier cercle', 'bad', 2200); return true;
      case 'ferme': this.msg(e.k === CERCLES.length - 1 ? 'Il ne restera plus d\'abri' : 'La rouille avance', 'bad', 2200); this.sound.ui('no'); buzz(120); return true;
      case 'rouille': document.body.classList.toggle('rouille', e.on); if (e.on) { this.msg('Tu rouilles !', 'bad', 1700); buzz(160); } return true;
      case 'colisR': if (e.k === 'vole') { this.msg('Un colis tombe du ciel', 'gold', 2200); this.sound.ui('move'); } else if (e.k === 'pris') this.feed(`${e.car.name} a pris le colis`, 'bad'); return true;
      case 'elimR': { const qui = e.by?.name; if (e.car === me) { this.msg(e.rouille ? 'Mangé par la rouille' : qui ? `Cassé par ${qui}` : 'À la casse', 'bad', 2600); this.slow = 0.35; buzz(420); } else if (e.by === me) { this.msg(`${e.car.name} à la casse !`, 'gold', 1700); this.feed(`Encore ${e.n} en course`, 'good'); this.slow = 0.55; buzz(110); } else this.feed(e.rouille ? `La rouille a eu ${e.car.name}` : qui ? `${qui} casse ${e.car.name}` : `${e.car.name} est à la casse`); if (!me.dead && [10, 5, 3, 2].includes(e.n)) this.msg(e.n === 2 ? 'Plus que vous deux' : `Plus que ${e.n}`, 'gold', 1800); return true; }
      case 'victoireR': this.msg('Le dernier qui roule !', 'gold', 2600); this.slow = 0.4; this.sound.ui('buy'); buzz(300); return true; case 'regionR': case 'panne': case 'touche': return true;
      case 'plouf': if (e.car === me) { this.msg('Plouf !', 'bad', 1500); buzz(200); } return true; case 'reset': if (e.car === me && Math.hypot(e.x - this.view.cx, e.y - this.view.cz) > 90) this.view.recaler(); return true;
      case 'royale': { if (!this.enMonde || this.done || this.busy) return true; const o = noterR((this.pro.royales ||= {}), e.run); this.pro.cash += o.prime; this.pro.stats.races++; if (o.win) this.pro.stats.wins++; this.savePro(); document.body.classList.remove('rouille'); this.figer(); this.ui.finRoyale(o); this.suivre({ mode: 'mix', but: 'derby', lieu: 'monde', car: this.offer.car, pos: o.pos, gagne: o.win, fini: o.win }); return true; }
    } void R; return false;
  },
  chronoRoyale() { this.setText('#h-time', fmtTime(this.race.time).replace(/\.\d+$/, '')); },
  quitterRoyale() { this.enRoute = false; document.body.classList.remove('rouille'); this.swap(() => { this.ensureGarage(); this.ui.setup('royale'); }); },
  // la petite carte : le cercle, le prochain, les caisses, et ceux qu'on entend
  carteRoyale(g, at, k, W, Ht) {
    const { race: r } = this, R = r.rules, z = R.z, bord = (x, y, m = 15) => [Math.max(m, Math.min(W - m, x)), Math.max(m, Math.min(Ht - m, y))], [zx, zy] = at(z.x, z.y), zr = Math.max(0, z.r * k); g.beginPath(); g.rect(-5, -5, W + 10, Ht + 10); g.arc(zx, zy, zr, 0, TAU, true); g.fillStyle = 'rgba(168,58,14,.42)'; g.fill(); g.beginPath(); g.arc(zx, zy, zr, 0, TAU); g.lineWidth = 5; g.strokeStyle = '#ff7a2e'; g.stroke();
    if (z.st !== 'clos' && z.r1 > 0) { const [x, y] = at(z.x1, z.y1); g.beginPath(); g.arc(x, y, z.r1 * k, 0, TAU); g.lineWidth = 3.5; g.strokeStyle = '#fff'; g.stroke(); }
    for (const q of r.pickups) { if (!q.on || q.big) continue; const [x, y] = at(q.x, q.y); if (x < 0 || y < 0 || x > W || y > Ht) continue; g.fillStyle = '#17181a'; g.fillRect(x - 4.5, y - 4.5, 9, 9); g.fillStyle = COUL_R[q.kind]; g.fillRect(x - 3, y - 3, 6, 6); }
    const c = R.colis; if (c) { const [x, y] = bord(...at(c.x, c.y)), s = 9 + 1.5 * Math.sin(this.tick * 0.16); g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillStyle = '#17181a'; g.fillRect(-s - 2.5, -s - 2.5, 2 * s + 5, 2 * s + 5); g.fillStyle = '#ffd34d'; g.fillRect(-s, -s, 2 * s, 2 * s); g.restore(); }
  },
};
export { CAISSES_R };
