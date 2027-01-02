// Un rythme régulier : quand l'image coûte plus que ce que l'écran réclame, mieux vaut une image sur deux, toujours au même pas,
// qu'une carte graphique qui prend du retard puis se bloque trois ou quatre battements d'affilée.
export class Cadence {
  constructor() { this.L = []; this.pas = 0; this.avant = null; this.vu = null; this.tenu = false; }
  // le pas de l'écran, en millisecondes : les battements les plus courts, sans se laisser prendre aux retards.
  // On garde le plus court jamais vu : sous la charge, le téléphone espace lui-même les battements, et l'on croirait l'écran plus lent
  battre(now) { const d = this.avant === null ? 0 : now - this.avant; this.avant = now; if (d > 1 && d < 100) { this.L.push(d); if (this.L.length >= 60) { const p = this.L.sort((a, b) => a - b)[9]; this.pas = this.pas ? Math.min(this.pas, p) : p; this.L = []; } } }
  // combien de battements par image pour rester près de 60 par seconde
  get div() { return this.pas ? Math.max(1, Math.floor(17.3 / this.pas)) : 1; }
  // `a` : durée moyenne d'une image, en secondes. Vrai si l'on vient de passer au pas régulier
  juger(a) { if (this.tenu || this.div < 2 || a * 1000 < this.pas * 1.2) return false; return (this.tenu = true); }
  get regulier() { return this.tenu && this.div > 1; }
  // faut-il laisser passer ce battement sans rien dessiner ? `actif` : on est là où l'image coûte cher
  sauter(now, actif) { this.battre(now); if (actif && this.regulier && this.vu !== null && now >= this.vu && now - this.vu < (this.div - 0.5) * this.pas) return true; this.vu = now; return false; }
  raz() { this.tenu = false; }
}
