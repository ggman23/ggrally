// Commandes : clavier, tactile multipoint, manette.
import { enPaire } from './touches.js';
import { Pouce } from './pouce.js';
import { manettes } from './manettes.js';
export class Input {
  constructor(opts) {
    this.o = opts; this.keys = new Set(); this.touch = { l: 0, r: 0, gas: 0, brake: 0, fire: 0, turbo: 0, mine: 0 }; this.on = {}; this.enabled = false; this.isTouch = matchMedia('(pointer: coarse)').matches; this.pad = null; this.pouce = new Pouce();
    addEventListener('keydown', (e) => { if (e.target.closest?.('input,textarea')) return; const k = e.code; if (this.enabled && /^(Arrow|Space|Slash|Quote)/.test(k)) e.preventDefault(); if (!e.repeat) { this.keys.add(k); this.isTouch && this.setTouch(false); this.on.key?.(k, e); } else if (/^Arrow/.test(k)) this.on.key?.(k, e, true); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.clear(); });
    addEventListener('touchstart', () => { if (!this.isTouch) this.setTouch(true); }, { passive: true });
  }
  setTouch(v) { this.isTouch = v; this.on.mode?.(v); }
  clear() { this.pouce.d = null; this.gd = null; this.gl = 0; this.lache = false; this.pr = undefined; this.voirPouce(); for (const k in this.touch) this.touch[k] = 0; this.root?.querySelectorAll('.on').forEach((e) => e.classList.remove('on')); }
  bind(root) { // chaque doigt actionne tous les boutons qu'il recouvre : on peut accélérer et tirer du même pouce
    this.root = root; const btn = [...root.querySelectorAll('[data-k]')];
    const read = (e) => {
      e.preventDefault(); if (document.body.classList.contains('glisse')) { // le doigt pousse la voiture, où qu'il soit ; on lance en le levant
        const t = [...e.touches].find((q) => !q.target.closest?.('[data-tap]')), d = this.gd; if (t) { if (d?.id === t.identifier) this.gl = (this.gl || 0) + t.clientX - d.x; this.gd = { id: t.identifier, x: t.clientX }; } else { if (d) this.lache = true; this.gd = null; } return;
      }
      if (document.body.classList.contains('pouce')) { this.pouce.toucher([...e.touches].filter((t) => !t.target.closest?.('[data-tap]')).map((t) => ({ id: t.identifier, x: t.clientX, y: t.clientY })), e.timeStamp / 1000); this.voirPouce(); return; } const T = { l: 0, r: 0, gas: 0, brake: 0, fire: 0, turbo: 0, mine: 0 }; const R = btn.map((b) => [b.dataset.k, b.getBoundingClientRect(), b]); const L = R.find((q) => q[0] === 'l')[1], Rr = R.find((q) => q[0] === 'r')[1], mid = (L.right + Rr.left) / 2, sx = (L.left + Rr.right) / 2, w = innerWidth, left = sx < w / 2, perso = root.classList.contains('perso'), paire = enPaire(L, Rr);
      for (const t of e.touches) { const x = t.clientX, y = t.clientY; if (t.target.closest?.('[data-tap]')) continue;
        if (perso && paire && y > Math.min(L.top, Rr.top) - 40 && y < Math.max(L.bottom, Rr.bottom) + 60 && x > L.left - 46 && x < Rr.right + 46) { if (Math.abs(x - mid) > 4) T[x < mid ? 'l' : 'r'] = 1; continue; }
        if (!perso && L.width && (left ? x < w * 0.44 : x > w * 0.56) && y > L.top - 90) { if (Math.abs(x - mid) > 4) T[x < mid ? 'l' : 'r'] = 1; continue; }
        const pad = 13; let hit = false, best = null, bd = 1e9; for (const [k, r] of R) { if ((!perso || paire) && (k === 'l' || k === 'r') || !r.width) continue; const cx = r.left + r.width / 2, cy = r.top + r.height / 2, d = Math.hypot(x - cx, y - cy); if (d < r.width / 2 + pad) { T[k] = 1; hit = true; } if (d < bd) { bd = d; best = k; } } if (!hit && bd < 110 && best) T[best] = 1; }
      if (document.body.classList.contains('elec')) T.gas = [...e.touches].some((t) => !t.target.closest?.('[data-tap]')) ? 1 : 0; if ((T.fire || T.turbo || T.mine) && !T.brake) T.gas = 1; this.touch = T; let neuf = false; for (const [k, , b] of R) { if (T[k] && !b.classList.contains('on')) neuf = true; b.classList.toggle('on', !!T[k]); } if (neuf) this.on.tic?.();
    }; for (const ev of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) root.addEventListener(ev, read, { passive: false });
  }
  // le rond qui suit le doigt : d'où il est parti, où il est, ce qu'il demande
  voirPouce() { const E = this.root?.querySelector('#pouce'), d = this.pouce.d; if (!E) return; E.classList.toggle('la', !!d); if (d) E.classList.add('su'); if (!d) return; E.style.setProperty('--x', `${d.x0}px`); E.style.setProperty('--y', `${d.y0}px`); E.style.setProperty('--dx', `${d.x - d.x0}px`); E.style.setProperty('--dy', `${d.y - d.y0}px`); E.classList.toggle('haut', this.pouce.haut); E.classList.toggle('bas', this.pouce.bas); }
  read(ctl, race, me, dt = 1 / 60) {
    if (this.isTouch && document.body.classList.contains('glisse')) { const g = race.rules.game; if (this.gl) g.glisser((this.gl * g.large) / (0.5 * Math.min(innerWidth, innerHeight * 1.35))); this.gl = 0; ctl.steer = ctl.gas = ctl.brake = 0; ctl.turbo = ctl.mine = false; ctl.fire = !!this.lache; this.lache = false; if (this.pr !== g.pret) { this.pr = g.pret; this.root.classList.toggle('prete', g.pret); } return; }
    if (this.isTouch && document.body.classList.contains('pouce')) { this.pouce.lire(ctl, race, me, dt, Math.min(210, innerWidth * 0.5)); me.gazAuto = true; this.s = ctl.steer; if (this.o.autoFire !== 'never' && race.countdown <= 0 && me.ammo > 0) ctl.fire = !!race.targetFor(me, 42, 0.05); return; }
    const K = this.keys, k = (...a) => a.some((q) => K.has(q)), t = this.touch; let steer = (k('ArrowRight', 'KeyD') || t.r ? 1 : 0) - (k('ArrowLeft', 'KeyA') || t.l ? 1 : 0), gas = k('ArrowUp', 'KeyW') || t.gas ? 1 : 0, brake = k('ArrowDown', 'KeyS') || t.brake ? 1 : 0, fire = k('Space', 'ControlRight') || !!t.fire, turbo = k('ShiftLeft', 'ShiftRight', 'KeyN') || !!t.turbo, mine = k('KeyX', 'KeyC') || !!t.mine;
    const p = manettes()[0]; if (p) { const b = (i) => p.buttons[i]?.value > 0.2, ax = Math.abs(p.axes[0]) > 0.16 ? p.axes[0] : 0; if (ax || b(14) || b(15)) steer = ax || (b(15) ? 1 : -1); if (b(7) || b(12)) gas = Math.max(p.buttons[7].value, b(12) ? 1 : 0); if (b(6) || b(13)) brake = 1; fire ||= b(0) || b(5); turbo ||= b(2) || b(4); mine ||= b(1); }
    if (this.isTouch && this.o.autoGas && !brake && !race.simu && !race.manuel && !race.sel && !race.elec && race.rules?.goal !== 'sport') { gas = 1; me.gazAuto = true; } if ((this.o.autoFire === 'always' || (this.o.autoFire === 'touch' && this.isTouch)) && !fire && me && !race.manuel && race.countdown <= 0 && me.ammo > 0) fire = !!race.targetFor(me, 42, 0.05);
    // direction progressive : plus douce qu'un tout-ou-rien
    const sp = (this.s ??= 0), k7 = steer === 0 ? 14 : Math.sign(steer) !== Math.sign(sp) && sp ? (race.simu ? 18 : 23) : race.simu ? 5 : 8.5; // en simulation le volant tourne moins vite : c'est la durée de l'appui qui dose
    this.s = sp + (steer - sp) * (1 - Math.exp(-k7 * dt)); if (Math.abs(this.s) < 0.01) this.s = 0; ctl.steer = this.s; ctl.gas = gas; ctl.brake = brake; ctl.fire = fire; ctl.turbo = turbo; ctl.mine = mine;
  }
  buzz(ms) { this.vibre?.choc(ms); }
  // un motif sur la manette : chaque temps fort est un effet, les silences se comptent entre deux
  secouer(M) { const p = manettes().find((g) => g.vibrationActuator); clearTimeout(this.sq); if (!p) return false; let i = 0; const suite = () => { if (i >= M.length) return; const [d, f] = M[i++]; if (f) try { p.vibrationActuator.playEffect('dual-rumble', { duration: d + 14, strongMagnitude: Math.min(1, f), weakMagnitude: Math.min(1, f * 0.7) })?.catch?.(() => {}); } catch { /* sans moteur */ } this.sq = setTimeout(suite, d); }; suite(); return true; }
}
