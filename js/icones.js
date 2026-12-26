// Pictogrammes des lieux du pays, dessinés sur un canevas : carte, bornes au bord des routes.
export const TEINTES_LIEU = { mission: '#ffc21a', circuit: '#3f9dff', service: '#46c878', defi: '#ff5530', gps: '#5fe0ff', fin: '#f4f1e8' };
const N = '#17181b';
const SIGNES = {
  mission(g) { g.beginPath(); g.moveTo(-13, -52); g.lineTo(13, -52); g.lineTo(8, 16); g.lineTo(-8, 16); g.closePath(); g.fill(); g.beginPath(); g.arc(0, 40, 12, 0, 7); g.fill(); },
  circuit(g) { g.lineWidth = 9; g.beginPath(); g.moveTo(-38, 54); g.lineTo(-38, -52); g.stroke(); for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) if ((i + j) % 2 === 0) g.fillRect(-34 + i * 16, -52 + j * 16, 16, 16); g.lineWidth = 4; g.strokeRect(-34, -52, 80, 64); },
  defi(g) { for (const x of [-34, 2]) { g.beginPath(); g.moveTo(x, -42); g.lineTo(x + 34, 0); g.lineTo(x, 42); g.lineTo(x - 2, 42); g.lineTo(x - 2 + 8, 20); g.lineTo(x + 16, 0); g.lineTo(x - 2, -42); g.closePath(); g.lineWidth = 13; g.stroke(); } },
  garage(g) { g.lineWidth = 17; g.lineCap = 'round'; g.beginPath(); g.moveTo(-28, 32); g.lineTo(16, -14); g.stroke(); g.lineWidth = 15; g.beginPath(); g.arc(27, -26, 20, -0.35, 4.95); g.stroke(); },
  occasions(g) { g.font = '700 92px "FR Texte", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₣', 0, 6); },
  ferrailleur(g) { for (let i = 0; i < 8; i++) { g.save(); g.rotate((i * Math.PI) / 4); g.fillRect(-9, -52, 18, 24); g.restore(); } g.lineWidth = 19; g.beginPath(); g.arc(0, 0, 27, 0, 7); g.stroke(); },
  ecole(g) { g.lineWidth = 11; g.beginPath(); g.arc(0, 0, 44, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); for (const a of [1.571, 3.35, -0.21]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 42, Math.sin(a) * 42); g.stroke(); } },
  stade(g) { g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 45, 0, 7); g.stroke(); g.beginPath(); for (let k = 0; k < 5; k++) g.lineTo(Math.cos(k * 1.2566 - 1.571) * 19, Math.sin(k * 1.2566 - 1.571) * 19); g.closePath(); g.fill(); for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.571; g.beginPath(); g.moveTo(Math.cos(a) * 19, Math.sin(a) * 19); g.lineTo(Math.cos(a) * 43, Math.sin(a) * 43); g.stroke(); } },
  bowling(g) { g.beginPath(); g.moveTo(-10, -52); g.bezierCurveTo(-24, -40, -8, -22, -12, -12); g.bezierCurveTo(-34, 12, -26, 36, -16, 54); g.lineTo(16, 54); g.bezierCurveTo(26, 36, 34, 12, 12, -12); g.bezierCurveTo(8, -22, 24, -40, 10, -52); g.quadraticCurveTo(0, -60, -10, -52); g.fill(); },
  adresse(g) { g.beginPath(); g.moveTo(-9, -52); g.lineTo(9, -52); g.lineTo(32, 38); g.lineTo(-32, 38); g.closePath(); g.fill(); g.fillRect(-48, 40, 96, 13); },
  atelier(g) { g.save(); g.rotate(0.785); g.fillRect(-12, -54, 24, 80); g.beginPath(); g.moveTo(-12, 30); g.lineTo(12, 30); g.lineTo(0, 54); g.closePath(); g.fill(); g.restore(); },
  gps(g) { g.beginPath(); g.moveTo(0, -50); g.lineTo(38, 44); g.lineTo(0, 24); g.lineTo(-38, 44); g.closePath(); g.fill(); },
  grange(g) { g.beginPath(); g.moveTo(-46, -8); g.lineTo(0, -50); g.lineTo(46, -8); g.lineTo(46, 46); g.lineTo(-46, 46); g.closePath(); g.lineWidth = 11; g.stroke(); g.fillRect(-20, 6, 40, 40); },
};
SIGNES.fin = SIGNES.circuit;
// pastille ronde de rayon r centrée en (x, y) ; fait : coche verte, terne : lieu pas encore vu
export function pastille(g, k, id, x, y, r, { fait = false, terne = false } = {}) {
  g.save(); g.translate(x, y); g.scale(r / 100, r / 100); g.lineJoin = 'round'; g.globalAlpha = terne ? 0.45 : 1; g.beginPath(); if (k === 'defi' || k === 'fin') { g.moveTo(0, -96); g.lineTo(96, 0); g.lineTo(0, 96); g.lineTo(-96, 0); g.closePath(); } else g.arc(0, 0, 88, 0, 7); g.fillStyle = terne ? '#8d8a82' : TEINTES_LIEU[k] || '#ffc21a'; g.fill(); g.lineWidth = 13; g.strokeStyle = N; g.stroke();
  g.save(); g.scale(k === 'defi' ? 0.8 : 1, k === 'defi' ? 0.8 : 1); g.fillStyle = g.strokeStyle = N; (SIGNES[k === 'service' ? id : k] || SIGNES.mission)(g); g.restore();
  if (fait) { g.beginPath(); g.arc(64, -64, 38, 0, 7); g.fillStyle = '#2f9e4a'; g.fill(); g.lineWidth = 9; g.strokeStyle = N; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 13; g.beginPath(); g.moveTo(47, -64); g.lineTo(60, -50); g.lineTo(82, -78); g.stroke(); } g.restore();
}
