import { ChronoUI } from './uichrono.js';
import { esc } from './util.js';
import { carteSvg } from './data/carte.js';
export class MondeUI extends ChronoUI {
  monde() { this.title(); }
  loading(o) { if (o.kind !== 'monde') { super.loading(o); return; } this.set('load', `<div class="load pays"><div><h2>La Côte de Fer</h2><p>Tout le pays, d'une seule traite. Les routes sont ouvertes.</p></div><div class="mini">${carteSvg()}</div><div class="step" id="l-t">On déplie la carte</div><div class="bar2"><i id="l-b" style="width:2%"></i></div></div>`); }
}
export { esc };
