// Plusieurs joueurs aux commandes en même temps : un jeu de touches, une manette, ou un bout du téléphone chacun.
import { CMD } from './plusieurs.js';

const RIEN = () => ({ l: 0, r: 0, gas: 0, brake: 0, fire: 0, turbo: 0, mine: 0 });
export class Commandes {
  constructor(input, m) { this.i = input; this.m = m; this.s = m.J.map(() => 0); this.t = [RIEN(), RIEN()]; this.B = [[], []]; }
  // les boutons des deux bouts ; celui d'en face est retourné, on lit donc leur place réelle à l'écran
  brancher(root) { this.root = root; this.B = [...root.querySelectorAll('.bout')].map((b) => [...b.querySelectorAll('[data-k]')]); }
  toucher(e) {
    if (this.m.jeu === 'elec') { this.prises(e); return; } const T = [RIEN(), RIEN()], R = this.B.map((L) => L.map((b) => { const r = b.getBoundingClientRect(); return { k: b.dataset.k, b, x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; }).filter((q) => q.r)), my = innerHeight / 2;
    for (const t of e.touches) {
      const i = t.clientY > my ? 0 : 1, L = R[i], d = (q) => Math.hypot(t.clientX - q.x, t.clientY - q.y); if (!L?.length) continue; const D = L.filter((q) => q.k === 'l' || q.k === 'r').sort((a, b) => d(a) - d(b))[0]; if (D && d(D) < D.r * 1.75) { T[i][D.k] = 1; continue; }
      let n = 0; for (const q of L) if (q !== D && d(q) < q.r + 9) { T[i][q.k] = 1; n++; } if (!n) { const q = L.filter((z) => z.k !== 'l' && z.k !== 'r').sort((a, b) => d(a) - d(b))[0]; if (q && d(q) < q.r * 2) T[i][q.k] = 1; }
    }
    this.t = T; R.forEach((L, i) => L.forEach((q) => q.b.classList.toggle('on', !!T[i][q.k])));
  }
  // circuit électrique : un gros bouton par joueur, chaque doigt va au plus proche
  prises(e) { const L = this.B.map((b) => b[0]).filter(Boolean).map((b) => { const r = b.getBoundingClientRect(); return { b, x: r.left + r.width / 2, y: r.top + r.height / 2 }; }), T = L.map(RIEN); for (const t of e.touches) { let n = -1, bd = 1e9; L.forEach((q, i) => { const d = Math.hypot(t.clientX - q.x, t.clientY - q.y); if (d < bd) { bd = d; n = i; } }); if (n >= 0) T[n].gas = 1; } this.t = T; L.forEach((q, i) => q.b.classList.toggle('on', !!T[i].gas)); }
  lacher() { this.t = this.B.map(RIEN); this.root?.querySelectorAll('.on').forEach((e) => e.classList.remove('on')); }
  manette(n) { const L = [...(navigator.getGamepads?.() || [])].filter((g) => g && g.connected && g.mapping === 'standard'); return L[n] || null; }
  lire(c, i, race, dt) {
    const K = this.i.keys, plat = this.m.pose === 'plat', C = CMD[this.m.J[i].cmd], ctl = c.ctl, on = (L) => !!L && L.some((k) => K.has(k)); let steer = 0, gas = 0, brake = 0, fire = false, turbo = false, mine = false;
    if (C.k) { const k = C.k; steer = on(k.r) - on(k.l); gas = +on(k.gas); brake = +on(k.brake); fire = on(k.fire); turbo = on(k.turbo); mine = on(k.mine); }
    else { const p = this.manette(C.pad); if (p) { const b = (n) => p.buttons[n]?.value > 0.2, ax = Math.abs(p.axes[0]) > 0.16 ? p.axes[0] : 0; steer = ax || b(15) - b(14); gas = Math.max(p.buttons[7]?.value || 0, b(12) ? 1 : 0); brake = +(b(6) || b(13)); fire = b(0) || b(5); turbo = b(2) || b(4); mine = b(1); } }
    if (plat && this.t[i]) { const t = this.t[i]; steer = steer || t.r - t.l; gas = Math.max(gas, t.gas); brake = Math.max(brake, t.brake); fire ||= !!t.fire; turbo ||= !!t.turbo; mine ||= !!t.mine; if (this.m.gaz && !brake && !race.manuel && !race.elec) gas = 1; }
    const s = this.s[i], v = steer === 0 ? 14 : Math.sign(steer) !== Math.sign(s) && s ? 23 : 8.5; this.s[i] = s + (steer - s) * (1 - Math.exp(-v * dt)); if (Math.abs(this.s[i]) < 0.01) this.s[i] = 0;
    Object.assign(ctl, { steer: this.s[i], gas, brake, fire, turbo, mine });
  }
}
// quelle manette vient d'appuyer sur un bouton ? sert à attribuer les manettes sans se tromper
export const padsLa = () => [...(globalThis.navigator?.getGamepads?.() || [])].filter((g) => g && g.connected && g.mapping === 'standard').length;
