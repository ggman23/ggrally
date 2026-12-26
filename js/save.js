// Sauvegarde locale, code de transfert, et synchronisation entre appareils
// quand la page tourne sur claude.ai (base privée de l'utilisateur).
import { sanitize } from './career.js';
const K = 'ferraille-royale', KO = K + '-options';
// Dans l'application Android, les données vont dans les préférences du téléphone.
export const NATIVE = globalThis.FRNative || null;
const get = (k) => { try { return JSON.parse(NATIVE ? NATIVE.lire(k) : localStorage.getItem(k)); } catch { return null; } };
const put = (k, v) => { try { const s = JSON.stringify(v); if (NATIVE) NATIVE.ecrire(k, s); else localStorage.setItem(k, s); return true; } catch { return false; } };
export const DEFAULTS = { music: 0.7, sfx: 0.9, mute: false, quality: 'auto', camera: 0, camBig: 2, tags: true, autoGas: false, autoFire: 'touch', vibrate: true, size: 1, diff: 1, swap: false };
export const loadOptions = () => ({ ...DEFAULTS, ...(get(KO) || {}) });
export const saveOptions = (o) => put(KO, o);
export const loadCareer = () => sanitize(get(K));
export const localSave = (c) => put(K, c);
let cloud = null, timer = 0;
export function saveCareer(c) { put(K, c); if (cloud) { clearTimeout(timer); timer = setTimeout(() => cloud.set(JSON.parse(JSON.stringify(c))).catch(() => {}), 1200); } }
export const exportCode = (c) => 'FR1.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(c))));
export function importCode(s) { try { const m = s.trim().replace(/\s+/g, ''); if (!m.startsWith('FR1.')) return null; return sanitize(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m.slice(4)), (q) => q.charCodeAt(0))))); } catch { return null; } }
// Une sauvegarde distante l'emporte si elle est plus récente, ou si la locale vient d'être créée sans avoir couru.
export const newer = (r, l) => !!r && (!l || r.t > l.t || (r.seed !== l.seed && l.stats.races === 0 && r.stats.races > 0));
// Relie la carrière à la base privée du joueur. `adopt` reçoit toute sauvegarde distante à reprendre.
export async function connectCloud(local, adopt) {
  try {
    const cl = globalThis.claude; if (!cl?.use) return false;
    const [db, user] = await Promise.all([cl.use('db'), cl.use('user')]); if (!db || !user) return false;
    const id = await user.id(); if (!id) return false;
    const doc = db.doc(`data/users/${id}/career`), s = await doc.get();
    if (s.metadata?.fromCache) return false; // pas de réponse sûre : ne rien écraser
    const read = (q) => (q.exists ? sanitize(JSON.parse(JSON.stringify(q.data()))) : null), r = read(s), l = local();
    cloud = doc;
    if (newer(r, l)) adopt(r); else if (l && (!r || l.t > r.t)) saveCareer(l);
    doc.onSnapshot((q) => { if (q.metadata?.fromCache) return; const n = read(q), c = local(); if (n && c && n.t > c.t) adopt(n); }, () => {});
    return true;
  } catch { return false; }
}
