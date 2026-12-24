// Sauvegarde locale, code de transfert, et synchronisation entre appareils
// quand la page tourne sur claude.ai (base privée de l'utilisateur).
import { sanitize } from './career.js';
const K = 'ferraille-royale', KO = K + '-options';
const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
export const DEFAULTS = { music: 0.7, sfx: 0.9, mute: false, quality: 'auto', follow: false, tags: true, autoGas: false, autoFire: 'touch', vibrate: true, size: 1, diff: 1, swap: false };
export const loadOptions = () => ({ ...DEFAULTS, ...(get(KO) || {}) });
export const saveOptions = (o) => put(KO, o);
export const loadCareer = () => sanitize(get(K));
let cloud = null, timer = 0;
export function saveCareer(c) { put(K, c); if (cloud) { clearTimeout(timer); timer = setTimeout(() => cloud.set(JSON.parse(JSON.stringify(c))).catch(() => {}), 1200); } }
export const exportCode = (c) => 'FR1.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(c))));
export function importCode(s) { try { const m = s.trim().replace(/\s+/g, ''); if (!m.startsWith('FR1.')) return null; return sanitize(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m.slice(4)), (q) => q.charCodeAt(0))))); } catch { return null; } }
// Renvoie la sauvegarde distante si elle est plus récente que la locale.
export async function connectCloud(local) {
  try { const cl = globalThis.claude; if (!cl?.use) return { ok: false }; const [db, user] = await Promise.all([cl.use('db'), cl.use('user')]); if (!db || !user) return { ok: false }; const id = await user.id(); if (!id) return { ok: false }; const doc = db.doc(`data/users/${id}/career`), s = await doc.get(); if (s.metadata?.fromCache && !s.exists) return { ok: false }; cloud = doc; const r = s.exists ? sanitize(JSON.parse(JSON.stringify(s.data()))) : null, l = local(); if (r && (!l || r.t > l.t)) return { ok: true, career: r }; if (l && (!r || l.t > r.t)) saveCareer(l); return { ok: true }; } catch { return { ok: false }; }
}
