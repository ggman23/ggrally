// Le décor d'une autre époque : ce qui borde la piste, la lumière, et la pellicule qui la filme.
import { L_JOUR as JOUR } from './themes2.js';

const HAIE = ['#3f5a2c', '#5d7c3a', '#486832'], SEREIN = { sun: JOUR.sun, hemi: JOUR.hemi, bg: JOUR.bg, expo: JOUR.expo, env: JOUR.env, night: 0, lamps: 0, grade: JOUR.grade };
// un décor d'aujourd'hui, remis à la date voulue : pas de projecteurs, pas de rails, des ballots de paille
export function vieillir(th, an) {
  const jour = th.night > 0.5 && an < 1986 ? { ...th, ...SEREIN } : th, city = th.city ? { ...th.city, n: th.city.n * (an < 1950 ? 0.8 : 1), h: an < 1950 ? [3.5, 7.5] : th.city.h, neon: 0, tile: 1, ...(an < 1950 ? { wall: ['#d8c3a0', '#c9ad86', '#b99a78'], roof: '#8f5a40' } : null) } : undefined;
  if (an === 1912) return { ...jour, city, road: ['dirt', '#e8b98a'], road2: ['mud', '#5a3d24'], wall: 'bank', bank: ['#6b5338', '#4d6630'], crowd: 0.7, mow: 0, wet: 0, dustCol: '#c9a273', haie: HAIE };
  if (an === 1936) return { ...jour, city, asph: '#9a948a', crowd: 0.8, mow: 0, haie: HAIE, dustCol: '#b8a587' };
  return { ...th, asph: '#7d7b78', crowd: 1, haie: HAIE };
}
// ce qui borde la route : [talus de paille dans les virages, haie ailleurs]
export const bord = (an, c) => (an < 1950 ? (c > 0.42 ? 'paille' : 'haie') : null);
