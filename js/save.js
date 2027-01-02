// Sauvegarde locale, code de transfert, et synchronisation entre appareils
// quand la page tourne sur claude.ai (base privée de l'utilisateur).
import { cleanSaison, cleanFete } from './saisons.js';
import { sanitize } from './career.js';
import { sanitizePro } from './modes.js';
import { joindreRecV } from './etapes.js';
import { joindreT } from './traversee.js';
import { joindreR } from './royale.js';
import { joindreP } from './papier.js';
import { decode } from './ghost.js';
import { decoder } from './telemetrie.js';
import { joindreSuivi } from './missions.js';
import { joindreMonde } from './balade.js';
import { joindreVille } from './viree.js';
import { joindreHist } from './histoire.js';
import { joindreTro } from './trophees.js';
import { joindreMoments } from './moments.js';
import { joindreCarnet } from './grandscols.js';
import { joindreEpo } from './data/epoques.js';
import { joindreRallyes } from './rallye.js';
import { joindreCent } from './cent.js';
import { joindreVrais } from './vrais.js';
import { cleanTouches } from './touches.js';
import { cleanPanneaux } from './panneaux.js';
import { cleanCodes } from './codes.js';
import { FIN0, cleanFin } from './finesse.js';
import { joindreM } from './monument.js';
import { joindreA } from './attente.js';
const K = 'ferraille-royale', KO = K + '-options', KP = K + '-courses';
// Dans l'application Android, les données vont dans les préférences du téléphone.
export const NATIVE = globalThis.FRNative || null;
const get = (k) => { try { return JSON.parse(NATIVE ? NATIVE.lire(k) : localStorage.getItem(k)); } catch { return null; } };
const put = (k, v) => { try { const s = JSON.stringify(v); if (NATIVE) NATIVE.ecrire(k, s); else localStorage.setItem(k, s); return true; } catch { return false; } };
export const DEFAULTS = { music: 0.7, sfx: 0.9, pneus: 0.7, mute: false, quality: 'auto', rendu: 'classique', fluide: false, camera: 0, camBig: 2, camFoot: 3, camQuil: 3, camDrag: 2, camSport: 3, camTable: 3, camArene: 3, camElec: 3, camSel: 2, recul: 1, tags: true, teleFin: true, autoGas: false, autoFire: 'touch', haptique: true, tact: true, vibrate: 'tout', jour: false, saison: 'date', fete: 'date', chapeaux: 'non', vision: 'normale', touches: {}, panneaux: {}, size: 1, diff: 1, swap: false, pouce: 'non', guide: true, ghosts: true, hud: 0.6, copilote: 1, voix: true, nitro: 'seule', fin: FIN0, codes: [], recents: [] };
export const loadOptions = () => { const o = { ...DEFAULTS, ...(get(KO) || {}) }; if (o.follow === true) o.camera = 1; delete o.follow; o.codes = cleanCodes(o.codes); o.saison = cleanSaison(o.saison); o.fete = cleanFete(o.fete); if (!['autres', 'tous', 'non'].includes(o.chapeaux)) o.chapeaux = 'non'; o.recents = Array.isArray(o.recents) ? o.recents.filter((a) => typeof a === 'string').slice(0, 4) : []; if (o.vibrate === true) o.vibrate = 'tout'; else if (o.vibrate === false) o.vibrate = 'non'; if (o.vibrate === 'non' && (get(KO) || {}).haptique === undefined) { o.haptique = false; o.vibrate = 'tout'; } o.touches = cleanTouches(o.touches); o.panneaux = cleanPanneaux(o.panneaux); o.fin = cleanFin(o.fin); return o; };
export const saveOptions = (o) => put(KO, o);
export const loadCareer = () => sanitize(get(K));
export const localSave = (c) => put(K, c);
export const loadPro = () => sanitizePro(get(KP));
let cloud = null, cloudP = null, timer = 0, timerP = 0;
export function saveCareer(c) { put(K, c); if (cloud) { clearTimeout(timer); timer = setTimeout(() => cloud.set(JSON.parse(JSON.stringify(c))).catch(() => {}), 1200); } }
export function savePro(p) { put(KP, p); if (cloudP) { clearTimeout(timerP); timerP = setTimeout(() => cloudP.set(JSON.parse(JSON.stringify(p))).catch(() => {}), 1500); } }
// Réunit deux profils de course : le plus récent l'emporte, les meilleurs temps se cumulent.
const joindreTables = (a = {}, b = {}) => { const t = { ...a }; for (const [k, v] of Object.entries(b)) if (!(t[k] <= v)) t[k] = v; return t; };
// une carrière à part : la plus récente des deux, sauf si on l'a effacée depuis
const plusFrais = (a, b, fin = 0) => [a, b].filter((q) => q && (q.t || 0) > (fin || 0)).sort((x, y) => (y.t || 0) - (x.t || 0))[0] || null;
export function mergePro(a, b) { const n = a.t >= b.t ? a : b, o = n === a ? b : a, rec = { ...n.rec }; for (const [k, r] of Object.entries(o.rec)) { const q = rec[k]; if (!q) { rec[k] = r; continue; } const race = { ...q.race }; for (const [l, e] of Object.entries(r.race)) if (!race[l] || e.t < race[l].t) race[l] = e; rec[k] = { lap: !q.lap || (r.lap && r.lap.t < q.lap.t) ? r.lap || q.lap : q.lap, race }; } const gone = { ...a.gone, ...b.gone }, join = (k) => { const m = new Map(); for (const e of [...n[k], ...o[k]]) { const q = m.get(e.id); if (gone[e.id] >= (e.t || 0)) continue; if (!q || (e.t || 0) > (q.t || 0)) m.set(e.id, e); } return [...m.values()]; }, best = { ...o.best }, adr = { ...o.adr }; for (const [k, e] of Object.entries(n.best)) if (!best[k] || e.v > best[k].v) best[k] = e; for (const [k, e] of Object.entries(n.adr)) if (!adr[k] || e.t < adr[k].t) adr[k] = e; const nego = { ...o.nego }; for (const [k, e] of Object.entries(n.nego || {})) nego[k] = { ...nego[k], ...e }; return sanitizePro({ ...n, passe: !!(n.passe || o.passe), ...joindreSuivi(n, o), rec, gone, mixes: join('mixes'), tracks: join('tracks'), cars: join('cars'), nego, best, adr, hist: joindreHist(n.hist, o.hist), monde: joindreMonde(n.monde, o.monde), ville: joindreVille(n.ville, o.ville), tables: joindreTables(n.tables, o.tables), monuR: joindreM(n.monuR, o.monuR), attente: joindreA(n, o, gone), traversees: joindreT(n.traversees, o.traversees), royales: joindreR(n.royales, o.royales), papier: joindreP(n.papier, o.papier), voyages: joindreRecV(n.voyages, o.voyages), tro: joindreTro(n.tro, o.tro), moments: joindreMoments(n.moments, o.moments), cols: joindreCarnet(n.cols, o.cols), epo: joindreEpo(n.epo, o.epo), rallyes: joindreRallyes(n.rallyes, o.rallyes), grH: joindreRallyes(n.grH, o.grH), cent: joindreCent(n.cent, o.cent), vrais: joindreVrais(n.vrais, o.vrais), filiere: plusFrais(n.filiere, o.filiere, gone.filiere), gend: plusFrais(n.gend, o.gend, gone.gend), visite: plusFrais(n.visite, o.visite) }); }

// Fantômes : fichiers privés dans l'application, base du navigateur ailleurs.
const mem = new Map(); let dbp = null;
const idb = () => (dbp ||= new Promise((ok) => { try { const r = indexedDB.open(K, 1); r.onupgradeneeded = () => r.result.createObjectStore('fantomes'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); r.onblocked = () => ok(null); } catch { ok(null); } }));
const tx = async (m, f) => { const d = await idb(); if (!d) return null; return new Promise((ok) => { try { const t = d.transaction('fantomes', m), q = f(t.objectStore('fantomes')); if (m === 'readonly') { q.onsuccess = () => ok(q.result ?? null); q.onerror = () => ok(null); } else { t.oncomplete = () => ok(true); t.onerror = t.onabort = () => ok(null); } } catch { ok(null); } }); };
const fileOf = (k) => k.replace(/[^\w-]/g, '_');
export const vault = {
  async get(k) { if (mem.has(k)) return mem.get(k); const v = NATIVE ? NATIVE.lireFichier(fileOf(k)) || null : await tx('readonly', (s) => s.get(k)); if (v) mem.set(k, v); return v; },
  async put(k, v) { mem.set(k, v); if (mem.size > 60) mem.delete(mem.keys().next().value); if (NATIVE) NATIVE.ecrireFichier(fileOf(k), v); else await tx('readwrite', (s) => s.put(v, k)); },
  async del(k) { mem.delete(k); if (NATIVE) NATIVE.effacerFichier(fileOf(k)); else await tx('readwrite', (s) => s.delete(k)); },
};
const ghostKeys = (p) => Object.entries(p.rec).flatMap(([k, r]) => [...(r.lap ? [k + '|t', k + '|a', k + '|i'] : []), ...Object.keys(r.race).map((l) => `${k}|c${l}`)]);
// Sauvegarde complète : carrière, courses, réglages, records et leurs fantômes, dans un seul fichier JSON.
export async function exportAll(career, pro, opts) { const g = {}; for (const k of ghostKeys(pro)) { const v = await vault.get(k); if (v) g[k] = v; } return JSON.stringify({ jeu: 'Ferraille Royale', format: 2, date: new Date().toISOString(), carriere: career, courses: pro, options: opts, fantomes: g }, null, 1); }
export function readAll(text) { let d; try { d = JSON.parse(text); } catch { return null; } if (!d || typeof d !== 'object' || d.jeu !== 'Ferraille Royale' || !(d.format <= 2)) return null; const pro = sanitizePro(d.courses), ok = new Set(ghostKeys(pro)), g = {}; for (const [k, v] of Object.entries(d.fantomes || {})) if (ok.has(k) && typeof v === 'string' && (/\|[ai]$/.test(k) ? decoder(v) : decode(v))) g[k] = v; const o = {}; for (const k in DEFAULTS) if (typeof d.options?.[k] === typeof DEFAULTS[k]) o[k] = d.options[k]; return { career: sanitize(d.carriere), pro, options: o, ghosts: g, date: d.date }; }
export const exportCode = (c) => 'FR1.' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(c))));
export function importCode(s) { try { const m = s.trim().replace(/\s+/g, ''); if (!m.startsWith('FR1.')) return null; return sanitize(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m.slice(4)), (q) => q.charCodeAt(0))))); } catch { return null; } }
// Une sauvegarde distante l'emporte si elle est plus récente, ou si la locale vient d'être créée sans avoir couru.
export const newer = (r, l) => !!r && (!l || r.t > l.t || (r.seed !== l.seed && l.stats.races === 0 && r.stats.races > 0));
// Relie la carrière à la base privée du joueur. `adopt` reçoit toute sauvegarde distante à reprendre.
export async function connectCloud(local, adopt, localP, adoptP) {
  try {
    const cl = globalThis.claude; if (!cl?.use) return false;
    const [db, user] = await Promise.all([cl.use('db'), cl.use('user')]); if (!db || !user) return false;
    const id = await user.id(); if (!id) return false;
    const doc = db.doc(`data/users/${id}/career`), dp = db.doc(`data/users/${id}/courses`), [s, sp] = await Promise.all([doc.get(), dp.get()]);
    if (s.metadata?.fromCache || sp.metadata?.fromCache) return false; // pas de réponse sûre : ne rien écraser
    const plain = (q) => JSON.parse(JSON.stringify(q.data())), read = (q) => (q.exists ? sanitize(plain(q)) : null), r = read(s), l = local();
    cloud = doc; cloudP = dp;
    if (newer(r, l)) adopt(r); else if (l && (!r || l.t > r.t)) saveCareer(l);
    if (sp.exists) { const m = mergePro(localP(), sanitizePro(plain(sp))); adoptP(m); savePro(m); } else if (localP().t) savePro(localP());
    doc.onSnapshot((q) => { if (q.metadata?.fromCache) return; const n = read(q), c = local(); if (n && c && n.t > c.t) adopt(n); }, () => {});
    dp.onSnapshot((q) => { if (q.metadata?.fromCache || !q.exists) return; const n = sanitizePro(plain(q)), c = localP(); if (n.t > c.t) adoptP(mergePro(n, c)); }, () => {});
    return true;
  } catch { return false; }
}
