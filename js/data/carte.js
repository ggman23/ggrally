// La Côte de Fer dessinée à la main : terres, mer, routes et repères, en SVG (1000 × 600).
// `cadre` : ce qu'on voit quand on s'approche d'une région [x, y, largeur]. `nom` : où poser l'étiquette.
export const ZONES_CARTE = {
  port: { cadre: [40, 372, 320], nom: [205, 452] }, plaine: { cadre: [385, 262, 310], nom: [545, 350] }, foret: { cadre: [30, 86, 340], nom: [196, 186] }, cimes: { cadre: [440, 58, 350], nom: [608, 146] },
  usines: { cadre: [345, 386, 430], nom: [560, 518] }, desert: { cadre: [660, 246, 410], nom: [866, 360] }, ile: { cadre: [530, -12, 220], nom: [640, 44] },
};
const f = (v) => +v.toFixed(1), rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const sapin = (x, y, s = 1) => `<path d="M${f(x)} ${f(y - 19 * s)}l${f(7 * s)} ${f(10 * s)}h${f(-3.5 * s)}l${f(5.5 * s)} ${f(8.5 * s)}h${f(-18 * s)}l${f(5.5 * s)} ${f(-8.5 * s)}h${f(-3.5 * s)}z"/>`;
const mont = (x, y, s = 1) => `<g><path class="roc" d="M${f(x - 34 * s)} ${f(y)}L${f(x - 6 * s)} ${f(y - 46 * s)}l${f(8 * s)} ${f(9 * s)}l${f(7 * s)} ${f(-5 * s)}L${f(x + 36 * s)} ${f(y)}z"/><path class="neige" d="M${f(x - 18 * s)} ${f(y - 26 * s)}L${f(x - 6 * s)} ${f(y - 46 * s)}l${f(8 * s)} ${f(9 * s)}l${f(7 * s)} ${f(-5 * s)}l${f(9 * s)} ${f(14 * s)}l${f(-8 * s)} ${f(-2 * s)}l${f(-6 * s)} ${f(7 * s)}l${f(-7 * s)} ${f(-7 * s)}l${f(-8 * s)} ${f(6 * s)}z"/></g>`;
const dune = (x, y, s = 1) => `<path d="M${f(x - 24 * s)} ${f(y)}q${f(16 * s)} ${f(-16 * s)} ${f(28 * s)} ${f(-9 * s)}q${f(10 * s)} ${f(6 * s)} ${f(22 * s)} ${f(9 * s)}M${f(x + 4 * s)} ${f(y - 9 * s)}q${f(-3 * s)} ${f(6 * s)} ${f(-1 * s)} ${f(9 * s)}"/>`;
const cactus = (x, y) => `<path d="M${x} ${y}v-15m0 9h-5v-5m5 2h5v-5"/>`;
const grue = (x, y, k = 1) => `<path d="M${x} ${y}v-34h${20 * k}m${-20 * k} 0h${-8 * k}m${8 * k} 0l${12 * k} 9m${8 * k} -9v10m-3 0h6v5h-6zM${x - 5} ${y}h10"/>`;
const usine = (x, y) => `<path class="bati" d="M${x} ${y}v-16l10 -7v7l10 -7v7l10 -7v23z"/><path class="bati" d="M${x + 33} ${y}l2 -36h6l2 36z"/><path class="fumee" d="M${x + 38} ${y - 40}q-4 -8 4 -12t2 -12m6 20q6 -4 3 -10"/>`;
const maison = (x, y, s = 1) => `<path class="bati" d="M${x} ${y}v${f(-9 * s)}l${f(6 * s)} ${f(-6 * s)}l${f(6 * s)} ${f(6 * s)}v${f(9 * s)}z"/>`;
const barque = (x, y) => `<path class="bati" d="M${x} ${y}h22l-4 6h-14zm10 -1v-12l8 9z"/>`;
const vague = (x, y) => `<path d="M${x} ${y}q4 -5 8 0t8 0t8 0"/>`;
// côte et frontières, à main levée
const TERRE = 'M58 96C96 62 176 48 246 60C330 74 372 62 430 66C500 72 560 74 640 72C722 68 796 78 846 128C902 176 962 226 962 312C964 398 962 470 912 512C858 546 806 520 764 548C690 590 560 578 470 584C404 588 372 566 344 540C314 520 322 498 292 520C252 566 172 580 116 550C66 520 58 470 74 424C86 392 70 372 58 340C40 288 34 246 46 196C52 156 38 124 58 96Z';
const ROUTES = {
  port: 'M108 405L150 470L188 530L262 492L222 428L296 424M150 470L222 428', plaine: 'M430 330L512 300L590 345L640 292M430 330L470 405L560 410L590 345', foret: 'M118 168L196 108L268 172L306 240M118 168L160 250L90 270M160 250L268 172', cimes: 'M470 150L548 96L628 168L700 104L742 196M470 150L590 218L628 168',
  usines: 'M380 556L430 492L512 540L590 482L664 540L728 470M430 492L590 482', desert: 'M792 300L868 262L930 340L842 388L906 440L800 470M792 300L842 388',
};
const LIENS = 'M296 424C350 400 380 366 430 330M306 240C350 270 392 296 430 330M306 240C360 214 410 178 470 150M590 218C600 246 620 268 640 292M640 292C692 276 740 282 792 300M560 410C566 436 574 458 590 482M728 470C750 474 776 474 800 470M296 424C330 452 380 474 430 492M118 330C112 352 108 380 108 405M90 270C94 296 104 316 118 330';
let dessin = null;
export function carteSvg() {
  if (dessin) return dessin; const R = rng(77), pins = Object.values(ROUTES).flatMap((d) => [...d.matchAll(/[ML](\d+) (\d+)/g)].map((m) => [+m[1], +m[2]])), libre = (x, y, d = 26) => pins.every(([a, b]) => Math.hypot(a - x, b - y) > d), bois = [];
  for (let i = 0; i < 900 && bois.length < 74; i++) { const x = 58 + R() * 292, y = 88 + R() * 216; if (((x - 200) / 152) ** 2 + ((y - 190) / 118) ** 2 < 1 && libre(x, y - 8, 21) && bois.every(([a, b]) => Math.hypot(a - x, (b - y) * 1.3) > 15)) bois.push([x, y, 0.75 + R() * 0.45]); }
  bois.sort((a, b) => a[1] - b[1]); const M = [[500, 210, 0.9], [505, 128, 1], [580, 150, 1.1], [662, 214, 0.9], [670, 142, 1.15], [742, 150, 1], [782, 200, 0.8], [540, 246, 0.6], [792, 140, 0.7]].sort((a, b) => a[1] - b[1]), D = [[820, 340, 1], [895, 310, 1.1], [900, 392, 1], [856, 440, 0.9], [940, 402, 0.8], [830, 270, 0.8], [768, 400, 0.8], [858, 494, 1]], V = []; for (let i = 0; i < 60; i++) { const x = R() * 980, y = R() < 0.5 ? 8 + R() * 44 : 586 + R() * 10; if (x < 520 || x > 762 || y > 100) V.push([f(x), f(y)]); } for (const y of [140, 220, 300, 380, 460, 540]) { V.push([8, y]); V.push([970, y + 30]); }
  return (dessin = `<svg class="carte" viewBox="0 -20 1000 640" aria-hidden="true"><rect class="mer" x="-300" y="-300" width="1600" height="1240"/><g class="trait vagues">${V.map(([x, y]) => vague(x, y)).join('')}</g><path class="rive" d="${TERRE}"/><path class="terre" d="${TERRE}"/>
    <path class="z z-foret" d="M66 110C120 66 250 66 330 88C372 130 372 236 330 290C260 316 130 318 66 300C38 230 44 150 66 110Z"/><path class="z z-cimes" d="M430 84C560 70 740 66 806 116C828 170 800 232 740 240C640 250 520 262 446 236C410 190 402 118 430 84Z"/><path class="z z-plaine" d="M398 296C470 268 640 256 690 282C712 330 700 398 652 424C560 440 440 436 402 408C380 370 380 326 398 296Z"/><path class="z z-desert" d="M752 280C800 236 880 226 940 282C958 350 956 440 914 498C860 520 790 520 752 496C738 420 738 340 752 280Z"/><path class="z z-usines" d="M352 520C390 462 520 448 620 452C700 440 758 446 770 478C770 524 700 566 600 572C500 578 400 582 352 520Z"/><path class="z z-port" d="M84 400C130 372 250 372 322 404C338 440 330 486 286 510C240 556 170 566 118 540C74 506 70 440 84 400Z"/>
    <g class="lien">${`<path d="${LIENS}"/>`}</g><g class="route">${Object.values(ROUTES).map((d) => `<path d="${d}"/>`).join('')}</g><g class="route fin">${Object.values(ROUTES).map((d) => `<path d="${d}"/>`).join('')}</g>
    <g class="sapins">${bois.map(([x, y, s]) => sapin(x, y, s)).join('')}</g>${M.map((m) => mont(...m)).join('')}<g class="trait dunes">${D.map((d) => dune(...d)).join('')}${cactus(820, 372)}${cactus(884, 470)}${cactus(948, 306)}${cactus(780, 440)}</g>
    <g class="trait">${grue(96, 452)}${grue(286, 478, -1)}${grue(118, 512)}</g>${barque(40, 474)}${barque(218, 580)}${maison(170, 420)}${maison(186, 414, 1.2)}${maison(206, 488)}${maison(168, 498)}${maison(240, 462, 1.1)}${maison(268, 446)}
    ${usine(460, 520)}${usine(620, 520)}${usine(540, 500)}${usine(680, 504)}${maison(400, 526)}
    <g class="piste"><path d="M452 356q-10 -22 14 -24l64 -8q20 -2 22 16t-18 22l-26 6q-12 4 -4 14t-6 14t-26 -14z"/><path d="M604 372q20 -10 34 2t18 -8t-12 -26t10 -22"/></g><g class="trait">${`<path d="M660 392v-26h15l-4 5l4 5h-15"/>`}</g>
    <path class="rive" d="M584 52C590 26 622 14 652 16C688 18 704 38 696 56C684 74 602 76 584 52Z"/><path class="terre" d="M584 52C590 26 622 14 652 16C688 18 704 38 696 56C684 74 602 76 584 52Z"/><g class="phare"><path class="rai" d="M676 6L600 -14V18zM676 6L752 -14V18z"/><path class="bati" d="M670 50l3 -40h8l3 40z"/><path class="raye" d="M671.500 32h11.500l.7 9h-13z"/><path class="bati" d="M672 10h10v-7l-5 -5l-5 5z"/></g>
    <g class="rose" transform="translate(902 566)"><circle r="22"/><path d="M0 -30L6 0L0 30L-6 0z"/><path d="M-30 0L0 -5L30 0L0 5z"/><text y="-33">N</text></g></svg>`);
}
