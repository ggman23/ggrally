// La liaison entre appareils voisins, sans internet : par l'application Android quand on y est, par WebSocket dans un navigateur.
// Un message part sous la forme « destinataire|{json} » (0 : tous les autres) et arrive sous la forme « expéditeur|{json} ».
import { NATIVE } from './save.js';

const lire = (m) => { const i = m.indexOf('|'); if (i < 1) return null; try { const o = JSON.parse(m.slice(i + 1)); return o && typeof o === 'object' && !Array.isArray(o) ? [Number(m.slice(0, i)), o] : null; } catch { return null; } };
export const peutOuvrir = () => !!NATIVE?.salonOuvrir;
// la page vient-elle d'un téléphone voisin ? Alors elle sait déjà où est la partie
export async function ici() { if (location.protocol !== 'http:') return null; try { const r = await fetch('/qui', { cache: 'no-store' }); if (!r.ok) return null; const q = await r.json(); return q?.jeu === 'ferraille' ? q : null; } catch { return null; } }

export class Lien {
  constructor(recu) { this.recu = recu; this.id = 0; this.la = false; this.dec = null; this.aller = 1e9; this.n = 0; }
  arrive(brut) { const m = lire(brut); if (!m) return; const [de, o] = m; this.n++; if (de === 0 && o.k === 'toi') { this.id = o.id; this.la = true; if (this.id === 1) this.dec = 0; } if (o.k === 'h') { this.dire(de, { k: 'H', a: o.a, b: performance.now() }); return; } if (o.k === 'H') { this.caler(o); return; } this.recu(de, o); }
  // l'application du téléphone tient le relais ; elle nous rend le port et les adresses
  ouvrir(qui, annonce, code) { globalThis.frSalon = (...L) => { for (const m of L) this.arrive(m); }; this.natif = true; let r = null; try { r = JSON.parse(NATIVE.salonOuvrir(JSON.stringify(qui), annonce, code)); } catch { /* refusé */ } return r?.ok ? r : null; }
  joindre(hote, port, code) {
    if (NATIVE?.salonRejoindre) { this.natif = true; globalThis.frSalon = (...L) => { for (const m of L) this.arrive(m); }; NATIVE.salonRejoindre(hote, port, code); return; }
    let w; try { w = this.w = new WebSocket(`ws://${hote}:${port}/ws?c=${code}`); } catch { this.arrive('0|{"k":"coupe"}'); return; } w.onmessage = (e) => { if (typeof e.data === 'string') this.arrive(e.data); }; w.onclose = () => { if (this.w === w) { this.w = null; this.la = false; this.recu(0, { k: 'coupe' }); } };
  }
  dire(a, o) { const m = `${a}|${JSON.stringify(o)}`; if (this.natif) NATIVE.salonDire(m); else if (this.w?.readyState === 1) this.w.send(m); }
  fermer() { const w = this.w; this.w = null; this.la = false; w?.close(); if (this.natif) { this.natif = false; globalThis.frSalon = null; NATIVE.salonFermer(); } clearInterval(this.bat); }
  // --- une seule heure pour tout le monde : celle du téléphone qui reçoit. On garde la mesure la plus rapide, c'est la plus juste
  battre() { clearInterval(this.bat); let n = 0; const b = () => { if (this.id > 1) this.dire(1, { k: 'h', a: performance.now() }); }; b(); this.vite = setInterval(() => { b(); if (++n > 6) clearInterval(this.vite); }, 150); this.bat = setInterval(b, 2500); }
  caler(o) { const t = performance.now(), d = t - o.a; if (!(d >= 0) || !Number.isFinite(o.b)) return; if (d < this.aller + 0.5 || this.dec === null) { this.aller = Math.min(this.aller, d); this.dec = o.b + d / 2 - t; } else this.aller += 0.4; }
  get heure() { return performance.now() + (this.dec || 0); }
}
