// Les manettes : celles qu'on branche, et les téléphones qui en font office. Les téléphones passent devant, dans leur ordre d'arrivée.
export class Virtuelle {
  constructor(id, nom, col, dire) { this.id = id; this.nom = nom; this.col = col; this.coup = 0; this.connected = true; this.mapping = 'standard'; this.axes = [0, 0, 0, 0]; this.buttons = Array.from({ length: 17 }, () => ({ value: 0, pressed: false })); this.vibrationActuator = { playEffect: (_, o) => { dire({ k: 'v', d: Math.round(o.duration), f: Math.round(o.strongMagnitude * 100) / 100 }); return Promise.resolve(); } }; }
  // b : un bit par bouton ; x : le volant, de -1 à 1. `coup` retient les appuis trop brefs pour être vus entre deux images
  poser(b, x) { this.coup |= b; this.axes[0] = Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0; this.buttons.forEach((q, i) => { q.pressed = !!((b >> i) & 1); q.value = +q.pressed; }); this.t = performance.now(); }
}
export const virtuelles = [];
export const manettes = () => [...virtuelles, ...(globalThis.navigator?.getGamepads?.() || [])].filter((g) => g && g.connected && g.mapping === 'standard');
