// Commandes : clavier, tactile multipoint, manette.
export class Input {
  constructor(opts) {
    this.o = opts; this.keys = new Set(); this.touch = { l: 0, r: 0, gas: 0, brake: 0, fire: 0, turbo: 0, mine: 0 }; this.on = {}; this.enabled = false; this.isTouch = matchMedia('(pointer: coarse)').matches; this.pad = null;
    addEventListener('keydown', (e) => { if (e.target.closest?.('input,textarea')) return; const k = e.code; if (this.enabled && /^(Arrow|Space|Slash|Quote)/.test(k)) e.preventDefault(); if (!e.repeat) { this.keys.add(k); this.isTouch && this.setTouch(false); this.on.key?.(k, e); } else if (/^Arrow/.test(k)) this.on.key?.(k, e, true); });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.clear(); });
    addEventListener('touchstart', () => { if (!this.isTouch) this.setTouch(true); }, { passive: true });
  }
  setTouch(v) { this.isTouch = v; this.on.mode?.(v); }
  clear() { for (const k in this.touch) this.touch[k] = 0; this.root?.querySelectorAll('.on').forEach((e) => e.classList.remove('on')); }
  bind(root) { // chaque doigt actionne tous les boutons qu'il recouvre : on peut accélérer et tirer du même pouce
    this.root = root; const btn = [...root.querySelectorAll('[data-k]')];
    const read = (e) => {
      e.preventDefault(); const T = { l: 0, r: 0, gas: 0, brake: 0, fire: 0, turbo: 0, mine: 0 }; const R = btn.map((b) => [b.dataset.k, b.getBoundingClientRect(), b]); const L = R.find((q) => q[0] === 'l')[1], Rr = R.find((q) => q[0] === 'r')[1], mid = (L.right + Rr.left) / 2, sx = (L.left + Rr.right) / 2, w = innerWidth, left = sx < w / 2;
      for (const t of e.touches) { const x = t.clientX, y = t.clientY; if (t.target.closest?.('[data-tap]')) continue;
        if (L.width && (left ? x < w * 0.44 : x > w * 0.56) && y > L.top - 90) { if (Math.abs(x - mid) > 4) T[x < mid ? 'l' : 'r'] = 1; continue; }
        const pad = 13; let hit = false, best = null, bd = 1e9; for (const [k, r] of R) { if (k === 'l' || k === 'r' || !r.width) continue; const cx = r.left + r.width / 2, cy = r.top + r.height / 2, d = Math.hypot(x - cx, y - cy); if (d < r.width / 2 + pad) { T[k] = 1; hit = true; } if (d < bd) { bd = d; best = k; } } if (!hit && bd < 110 && best) T[best] = 1; }
      if ((T.fire || T.turbo || T.mine) && !T.brake) T.gas = 1; this.touch = T; for (const [k, , b] of R) b.classList.toggle('on', !!T[k]);
    }; for (const ev of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) root.addEventListener(ev, read, { passive: false });
  }
  read(ctl, race, me, dt = 1 / 60) {
    const K = this.keys, k = (...a) => a.some((q) => K.has(q)), t = this.touch; let steer = (k('ArrowRight', 'KeyD') || t.r ? 1 : 0) - (k('ArrowLeft', 'KeyA') || t.l ? 1 : 0), gas = k('ArrowUp', 'KeyW') || t.gas ? 1 : 0, brake = k('ArrowDown', 'KeyS') || t.brake ? 1 : 0, fire = k('Space', 'ControlRight') || !!t.fire, turbo = k('ShiftLeft', 'ShiftRight', 'KeyN') || !!t.turbo, mine = k('KeyX', 'KeyC') || !!t.mine;
    const p = navigator.getGamepads?.().find?.((g) => g && g.connected && g.mapping === 'standard'); if (p) { const b = (i) => p.buttons[i]?.value > 0.2, ax = Math.abs(p.axes[0]) > 0.16 ? p.axes[0] : 0; if (ax || b(14) || b(15)) steer = ax || (b(15) ? 1 : -1); if (b(7) || b(12)) gas = Math.max(p.buttons[7].value, b(12) ? 1 : 0); if (b(6) || b(13)) brake = 1; fire ||= b(0) || b(5); turbo ||= b(2) || b(4); mine ||= b(1); if (b(9) && !this.pStart) this.on.key?.('Escape', { preventDefault() {} }); this.pStart = b(9); if (b(3) && !this.pY) this.on.key?.('KeyR', { preventDefault() {} }); this.pY = b(3); }
    if (this.isTouch && this.o.autoGas && !brake && !race.manuel) gas = 1; if ((this.o.autoFire === 'always' || (this.o.autoFire === 'touch' && this.isTouch)) && !fire && me && !race.manuel && race.countdown <= 0 && me.ammo > 0) fire = !!race.targetFor(me, 42, 0.05);
    // direction progressive : plus douce qu'un tout-ou-rien
    const sp = (this.s ??= 0), k7 = steer === 0 ? 14 : Math.sign(steer) !== Math.sign(sp) && sp ? 23 : 8.5; this.s = sp + (steer - sp) * (1 - Math.exp(-k7 * dt)); if (Math.abs(this.s) < 0.01) this.s = 0; ctl.steer = this.s; ctl.gas = gas; ctl.brake = brake; ctl.fire = fire; ctl.turbo = turbo; ctl.mine = mine;
  }
  buzz(ms) { if (this.o.vibrate && this.isTouch) try { navigator.vibrate?.(ms); } catch { /* non pris en charge */ } }
}
