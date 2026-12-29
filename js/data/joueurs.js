// Jusqu'à seize autour du même téléphone : une couleur chacun, toutes distinctes.
export const TEINTES16 = ['#ff5a3c', '#4aa8ff', '#6ecb4f', '#ffc21a', '#c77dff', '#2fd6c3', '#ff8fc7', '#f1e8d6', '#2f4bd8', '#1f7a4d', '#ff8a1f', '#9b1f3f', '#c6f04a', '#8a5a33', '#9aa4ae', '#5b3a8c'];
export const NJ = 16, jusqua = (n = NJ, de = 1) => Array.from({ length: n - de + 1 }, (_, i) => i + de);
// les points d'une manche au-delà de dix inscrits : tout le monde marque, même le seizième
export const PTS_16 = [30, 26, 23, 20, 18, 16, 14, 12, 10, 8, 6, 5, 4, 3, 2, 1];
