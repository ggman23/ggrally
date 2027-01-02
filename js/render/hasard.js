// Tirage au sort d'une case de grille, pour les nuages dessinés par la carte graphique. En nombres entiers : certaines puces de téléphone
// arrondissent autrement d'une case à l'autre, et l'ancien calcul (un sinus) cassait le ciel en grandes facettes.
export const HASARD = 'float H(vec2 p){ uvec2 q = uvec2(ivec2(floor(p+.5)) + 32768); uint h = (q.x*1597334677u) ^ (q.y*3812015801u); h = (h ^ (h >> 16u))*1103515245u; h ^= h >> 13u; return float(h >> 8u)/16777216.; }';
