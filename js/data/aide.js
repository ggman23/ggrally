// L'aide complète : une seule source pour l'écran « Aide » du jeu, la page HTML et le PDF.
// Trois signes : [[Bouton]], {{Touche}}, ((chapitre|texte du lien)). Le reste est du HTML simple.
import { CODES } from '../codes.js';
import { ALL, CLASSES, CAISSES, racerById } from './race.js';
import { ARMS, powerOf } from '../arms.js';
import { PLACES, CATS } from './places.js';
import { SERRES } from './serres.js';
import { OBJETS } from './arcade.js';
import { EXTRA } from '../extra.js';
import { EPOQUES, ANS } from './epoques.js';
import { MOMENTS } from './moments.js';
import { RALLYES, PNEUS, PARCS, TRAVAUX } from '../rallye.js';
import { TALENTS } from '../carnet.js';
import { SUCCES, PRIMES } from './trophees.js';
import { PALIERS as ECHELLE } from '../cent.js';
import { FAMILLES, image } from './accueil.js';
import { TRAVERSEES, SEC } from './traversees.js';
import { COURSES_FETE, QUAND, CHAPEAUX } from './fetes.js';
import { FETES } from '../saisons.js';
import { EPREUVES, FORMATS_D, CORSER } from './defis.js';
import { lire as lireE } from '../epreuves.js';

const dl = (L) => `<dl class="qoi">${L.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;
const ul = (L) => `<ul>${L.map((t) => `<li>${t}</li>`).join('')}</ul>`, ol = (L) => `<ol>${L.map((t) => `<li>${t}</li>`).join('')}</ol>`;
const tab = (H, L, k = '') => `<div class="tw"><table class="${k}"><thead><tr>${H.map((t) => `<th>${t}</th>`).join('')}</tr></thead><tbody>${L.map((r) => `<tr>${r.map((t, i) => (i ? `<td>${t}</td>` : `<th scope="row">${t}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
const note = (t) => `<p class="note">${t}</p>`, fam = (k) => PLACES.filter((p) => p.cat === k).map((p) => p.name).join(', ');

export const GROUPES = [['debut', 'Pour commencer'], ['carriere', 'Les carrières'], ['arcade', 'Arcade'], ['simu', 'Simulation'], ['sports', 'Sports'], ['multi', 'À plusieurs'], ['pays', 'Aventure et garage'], ['inventer', 'Inventer'], ['reglages', 'Réglages et partie'], ['annexes', 'À garder sous la main']];

// `m` : écrans du jeu dont le bouton « ? » ouvre ce chapitre. `i` : images de la version à lire. `f` : l'essentiel en une ligne par point.
export const CHAPITRES = [
  { id: 'demarrer', g: 'debut', t: 'Installer et démarrer', m: ['title'], i: [['accueil', 'L\'accueil. Quatre grandes tuiles, puis six familles de modes.'], ['famille', 'Une famille ouverte : les sports.']], h: `
<p>Le jeu existe en trois formes. C'est le même, et une partie passe de l'une à l'autre.</p>
${dl([['Sur Android', 'Installe le fichier <b>ferraille-royale.apk</b>. Android demande une fois l\'autorisation d\'installer depuis cette source. Une nouvelle version s\'installe par-dessus l\'ancienne et garde ta partie. L\'application n\'utilise pas Internet.'], ['Sur PC, sans rien installer', 'Ouvre le fichier <b>ferraille-royale.html</b> dans Chrome, Edge ou Firefox. Tout le jeu tient dans ce fichier.'], ['En ligne', 'La page claude.ai du jeu, sur PC ou sur téléphone.']])}
<h3>Par quoi commencer ?</h3>
${ul(['<b>Tu n\'as jamais joué</b> : la ((visite|visite guidée)), dix minutes au volant.', '<b>Une vraie progression, avec des armes</b> : ((carriere|Carrière)).', '<b>Une course tout de suite</b> : ((libre|Combat libre)) avec des armes, ((gp|Grand Prix)) sans.', '<b>Apprendre à conduire</b> : ((permis|les permis)), des leçons de moins d\'une minute.', '<b>Se promener</b> : ((monde|La Côte de Fer)). Rien n\'y presse, rien n\'y casse.', '<b>Jouer avec quelqu\'un</b> : ((plusieurs|À plusieurs)), ou les jeux ((ensemble|chacun son tour)).', '<b>Aucune idée</b> : [[Surprends-moi]] choisit pour toi.'])}
<h3>L'accueil, bouton par bouton</h3>
<p>Six tuiles illustrées rangent les modes qui se ressemblent. Chacune ouvre son écran ; les boutons du haut passent à la famille d'avant ou d'après. En quittant un mode, tu retombes sur sa famille.</p>
${tab(['Bouton', 'Ce qu\'il ouvre'], [
    ['Carrière', '((carriere|Ta carrière armée)). Le texte sous le titre indique où tu en es.'], ['La Côte de Fer', '((monde|Le pays entier)), en roue libre.'], ['Missions et permis', '((missions|Une carte de missions)), ((permis|une école)) et ((contrats|des contrats)).'], ['Mon garage', '((garage|Acheter, monter, régler, peindre)) tes propres voitures.'],
    ...FAMILLES.map((f) => [f.nom, `@${f.id}@`]), ['Tes derniers modes', 'Les quatre derniers modes ouverts, pour y revenir d\'un geste.'],
    ['Options', '((options|Tous les réglages)) : écran, boutons, conduite, caméra, son.'], ['Progression', '((progression|Tes temps)), essai après essai.'], ['Ma partie', '((partie|Enregistrer ou charger)) un fichier de sauvegarde.'], ['Commandes', 'Le rappel des touches.'], ['Aide', 'Cette aide. Le bouton <b>?</b> des autres écrans l\'ouvre au bon chapitre.'], ['Codes', '((codes|Les codes)) de triche.'], ['Plein écran', 'Passe en plein écran, ou en sort.'],
  ])}` },

  { id: 'visite', g: 'debut', t: 'La visite guidée', m: ['visite', 'vtour'], f: [['Durée', 'une dizaine de minutes'], ['Étapes', '5'], ['Où', 'Aventure, ou [[Commandes]]'], ['À la fin', '2 000 ₣ pour Mon garage']], i: [['visite', 'Une consigne à la fois. Sur téléphone, le bouton à toucher s\'entoure de jaune.']], h: `
<p>Pour qui ouvre le jeu la première fois, ou pour le prêter à quelqu'un. Un bandeau la propose sur l'accueil tant que tu n'as rien joué.</p>
${ol(['<b>Prendre le volant</b> : neuf gestes, sur une piste vide. Le jeu attend que tu les fasses. [[Passer]] saute celui qui t\'ennuie.', '<b>Ta première course</b> : deux tours contre trois adversaires polis.', '<b>Une pièce pour ta voiture</b> : moteur, pneus ou blindage. Les barres montrent en rouge ce qu\'elle ajoute.', '<b>La revanche</b> : cinq adversaires, et ta pièce montée.', '<b>Le tour des modes</b> : les six familles, et quatre façons de commencer.'])}
<p>Les consignes parlent de ce que tu as en main : boutons à l'écran, conduite à un pouce, clavier ou manette. Tu peux t'arrêter après une étape et reprendre plus tard. Rien n'y compte pour la carrière.</p>` },
  { id: 'commandes', g: 'debut', t: 'Les commandes', m: ['help', 'touches'], i: [['touches', 'Au téléphone. Chaque bouton peut être déplacé et agrandi.'], ['pouce', 'Conduite à un pouce, téléphone debout.']], h: `
${tab(['Action', 'Clavier', 'Téléphone', 'Manette'], [
    ['Accélérer', '{{↑}} ou {{Z}}', '▲', 'Gâchette droite'], ['Freiner, puis reculer', '{{↓}} ou {{S}}', '▼', 'Gâchette gauche'], ['Tourner', '{{←}} {{→}} ou {{Q}} {{D}}', '◀ ▶', 'Stick ou croix'], ['Tirer', '{{Espace}} ou {{Ctrl droit}}', 'Feu', 'A ou bouton haut droit'], ['Nitro, boost', '{{Maj}} ou {{N}}', 'Nitro ou Boost', 'X ou bouton haut gauche'], ['Arme spéciale', '{{X}} ou {{C}}', 'Le bouton au nom de l\'arme', 'B'],
    ['Se replacer sur la piste', '{{R}}', 'Pause, puis Se replacer', 'Y'], ['Changer de caméra', '{{V}}', 'L\'icône caméra, sous Pause', ''], ['Appeler le stand', '{{B}}', 'Stand', ''], ['Régler l\'arrêt au stand', '{{T}} pneus, {{G}} essence, {{H}} carrosserie', 'Toucher le panneau', ''], ['Recommencer un essai', '{{Retour arrière}}', 'L\'icône ↺', ''], ['Entrer dans un lieu (Côte de Fer)', '{{E}} ou {{Entrée}}', 'Toucher la plaque', ''], ['Couper le son', '{{M}}', 'Dans les options', ''], ['Pause', '{{P}} ou {{Échap}}', 'Pause', 'Start'],
  ], 'cmd')}
<h3>Bon à savoir</h3>
${ul(['Au doigt, le pouce droit peut couvrir deux boutons à la fois. Tirer, lancer la nitro ou l\'arme ne coupe pas les gaz.', 'Les boutons inutiles disparaissent : pas de Feu en Grand Prix, pas de Mine sans arme.', 'Au clavier, les menus se parcourent aux flèches, {{Entrée}} valide, {{Échap}} revient en arrière. À la manette : la croix ou le stick, A et B.', 'Le bouton Retour d\'Android met en pause pendant une course, et revient en arrière dans les menus.', 'Pour les touches à plusieurs sur le même clavier, voir ((plusieurs|À plusieurs)).'])}
<h3>Conduire d'un seul pouce</h3>
<p>Dans ((options|Options)), « Conduite à un pouce » remplace tous les boutons par un seul doigt, posé n'importe où. Le téléphone se tient couché, ou debout dans une main.</p>
${dl([['Glisser à gauche ou à droite', 'Sur un circuit, choisit ta file : la voiture y va, et lève le pied d\'elle-même avant les virages. Une flèche jaune montre où elle passera. Dans une arène ou un quartier, le doigt tient le volant.'], ['Vers le haut', 'Nitro, tant que le doigt y reste.'], ['Vers le bas', 'Frein, puis marche arrière.'], ['Une tape', 'L\'arme spéciale. Les mitrailleuses tirent toutes seules.']])}
${ul(['Couper d\'une file à l\'autre pour passer à la corde fait gagner beaucoup de temps : rester au milieu suffit pour finir, pas pour gagner.', 'L\'accélération, le circuit électrique et les sports de précision gardent leurs boutons.'])}
<h3>Pendant la pause</h3>
${dl([['Reprendre', 'Retour en piste.'], ['Recommencer', 'La même partie depuis le début. Absent en carrière et en championnat : le résultat y compte.'], ['Caméra', 'Passe à la vue suivante. Le choix est gardé pour ce genre de circuit.'], ['Se replacer', 'Repose la voiture sur la piste, à l\'arrêt.'], ['Options, Commandes, Aide', 'Tout se lit et se règle sans perdre la partie.'], ['Abandonner, Quitter', 'En carrière et en championnat, la course compte comme perdue. Ailleurs, rien n\'est perdu.']])}` },

  { id: 'ecran', g: 'debut', t: 'Lire l\'écran de course', i: [], annote: true, h: `
<p>Tout n'apparaît pas partout : l'écran ne montre que ce qui sert dans la partie en cours.</p>
${dl([['Position', 'Ta place, et le nombre de voitures au départ.'], ['Tour et temps', 'Le tour en cours, puis le temps total. En chrono, le temps du tour est au centre.'], ['Écarts', 'Le retard sur celui de devant, l\'avance sur celui de derrière. Ils s\'affichent aussi en grand à chaque fin de tour.'], ['Billets', 'Ce que tu as ramassé pendant cette course de carrière.'], ['Ciel', 'Le temps qu\'il fait, et l\'averse ou l\'éclaircie annoncée.'], ['Petite carte', 'Toi, les autres, les ponts, les tunnels et les carrefours. Dans la Côte de Fer, la toucher ouvre la grande carte.'],
    ['Vie', 'La carrosserie. À 0 %, la voiture est détruite.'], ['Pneus et Essence', 'Seulement en ((endurance|endurance)). Barre pleine : pneu neuf, réservoir plein.'], ['Nitro ou Boost', 'La réserve. Elle se recharge seule, sauf si tu as choisi la ((conduire|nitro au mérite)).'], ['Balles', 'Les munitions de la mitrailleuse. Seules les caisses vertes en rendent : ne tire pas dans le vide.'], ['Points sous la vitesse', 'Les charges de ton arme spéciale.'], ['Plaques', 'L\'objectif : temps à tenir, sacs livrés, vies, points de dérapage, adversaires restants.'], ['Bouton Stand', 'En endurance. Allumé, l\'arrêt est demandé.']])}
<h3>Les couleurs des écarts</h3><p>Vert : tu gagnes du temps. Rouge : tu en perds. Deux autres jeux de couleurs existent pour les daltoniens, dans les ((options|options)).</p>
${note('Les infos te gênent ? Baisse « Opacité des infos » dans les options.')}` },

  { id: 'conduire', g: 'debut', t: 'Bien conduire', h: `
${dl([['Prendre un virage', 'Freine en ligne droite, tourne, puis remets les gaz à la sortie. Freiner encore en tournant fait partir l\'arrière : utile dans une épingle, coûteux ailleurs.'], ['L\'aspiration', 'En Grand Prix, en championnat et en endurance, rouler juste derrière une voiture te fait aller plus vite. Déboîte au dernier moment.'], ['La nitro', 'À garder pour les lignes droites et les sorties de virage. En virage, elle te pousse dehors.'], ['Le sol', 'L\'herbe, le sable et la terre freinent. Chaque engin a ses terrains : une monoplace est perdue dans la neige, une voiture de rallye y est chez elle.'], ['La pluie', 'La route glisse plus. La trajectoire sèche la première : roule là où les autres passent.'], ['Les tremplins', 'Aborde-les droit. En l\'air, on ne dirige plus rien.'], ['Un carrefour', 'Personne n\'a la priorité. Continue tout droit. Une mauvaise branche te ramène en piste, sans gain de temps.'], ['Un pont, un tunnel', 'On se bat dessus et dessous sans se toucher. Dans un tunnel, la route est sèche et la police dehors ne te voit pas.'], ['Coincé ?', '{{R}} au clavier, Y à la manette, ou [[Se replacer]] dans le menu Pause, seul moyen au téléphone. La voiture est reposée sur la piste, à l\'arrêt.']])}
<h3>Les bonus au sol</h3>
${tab(['Bonus', 'Effet'], [['Clé rouge', 'Rend 22 % de la carrosserie.'], ['Bouteille bleue', 'Remplit la moitié de la nitro.'], ['Caisse verte', 'Rend 40 % des balles.'], ['Billets', 'De l\'argent, en carrière. Le gros sac vaut trois fois plus.']])}
<p>Un bonus ramassé revient au bout de dix à vingt-six secondes : il sera là au tour suivant.</p>
<h3>La nitro au mérite</h3>
<p>Dans les options, « Nitro : se gagne en pilotant ». La bouteille ne se recharge plus seule. Cinq gestes la remplissent :</p>
${ul(['<b>Glisse</b> : tenue, puis reprise en main. Un tête-à-queue ne vaut rien.', '<b>Aspiration</b> : tant que tu restes dans le sillage d\'une voiture rapide.', '<b>Virage propre</b> : sans mur ni herbe, à bonne allure.', '<b>Frôlement</b> : passer tout près d\'une voiture, nettement plus vite ou plus lentement qu\'elle.', '<b>Beau saut</b> : assez long, et retombé droit.'])}
<p>L'option vaut pour la carrière, le Grand Prix, le championnat et l'endurance, pour tout le monde. Dans la ((fabrique|Fabrique)), c'est une règle à cocher.</p>` },

  { id: 'pousse', g: 'debut', t: 'Pilotage poussé', f: [['Où', 'Grand Prix, Championnat, Endurance, Combat libre'], ['À cocher', 'une, deux, trois ou quatre options'], ['Pour qui', 'toi et tous les adversaires']], i: [['pneu', 'Dégâts précis : le pneu avant droit a crevé, la voiture tire de ce côté.']], h: `
<p>Quatre options, sur la ligne « Pilotage poussé » des réglages. Rien n'est coché au départ : sans elles, le jeu se conduit comme avant.</p>
<h3>Départ à doser</h3>
<p>Accélère au moment du vert, pas avant. L'écran juge ton départ :</p>
${tab(['Ton pied', 'Ce qui se passe'], [['Pile au vert, à deux dixièmes près', '<b>Départ parfait</b> : la voiture bondit et gagne une ou deux places.'], ['Un peu après', 'Un petit coup de pouce.'], ['Un peu avant', 'Rien, ni bien ni mal.'], ['Bien avant', 'Les roues patinent : plus d\'une seconde perdue.']])}
<p>Avec l'accélération automatique du téléphone, garde le <b>frein</b> appuyé pendant les feux, et relâche-le au vert.</p>
<h3>Mettre la pression</h3>
<p>Reste collé derrière un rival, à moins d'une demi-seconde. Au bout de quelques secondes, « s'énerve » s'affiche. Tiens encore un peu : au freinage suivant, il craque, freine trop tard et s'écarte. Les meilleurs résistent jusqu'à dix secondes. Lâche-le, et il se calme. Toi, personne ne peut t'énerver.</p>
<h3>Dégâts précis</h3>
${tab(['Touché', 'Effet'], [['Pneu gauche ou droit', 'La voiture tire de ce côté, roule moins vite et tourne moins bien.'], ['Moteur', 'Moins de reprises, et un peu moins de vitesse.'], ['Aileron', 'Moins de tenue dans les virages rapides.']])}
<p>L'endroit du choc compte : un mur pris de l'avant gauche abîme l'avant gauche. Un choc léger ne fait rien. En endurance, le stand répare tout avec la carrosserie. En combat, une clé ramassée répare la pièce la plus abîmée.</p>
<h3>Trois réglages</h3>
<p>Une fiche s'ouvre avant le départ, avec trois curseurs à cinq crans.</p>
${dl([['Pneus', 'Souples, ils accrochent. Durs, ils roulent plus vite en ligne droite.'], ['Appui', 'Peu : la voiture file. Beaucoup : elle colle en virage rapide.'], ['Boîte', 'Courte, elle repart fort des épingles. Longue, elle monte plus haut.']])}
<p>La fiche affiche le temps au tour estimé à chaque changement, et garde tes réglages pour ce circuit et cette voiture. Ils existent aussi au ((chrono|chrono)), seul.</p>
${note('Un circuit à épingles veut une boîte courte et de l\'appui. Monza et Le Mans veulent l\'inverse.')}` },

  { id: 'armes', g: 'debut', t: 'Les armes', h: `
<p>La <b>mitrailleuse</b> tire droit devant, avec une réserve de balles. En plus, une seule <b>arme spéciale</b> à la fois, avec quelques charges.</p>
${tab(['Arme', 'Charges', 'Effet'], [...Object.values(ARMS).map((a) => [a.name, a.n, a.desc]), ['Pouvoir du véhicule', 'se recharge', 'L\'arme propre à l\'engin choisi. Voir ((vehicules|la liste des engins)).'], ['Au hasard', '', 'Tirée au sort au départ.']], 'arm')}
<h3>Où viser ?</h3>
${ul(['Mines et huile se posent derrière toi : garde-les pour un passage étroit, ou quand quelqu\'un te colle.', 'Le missile suit la voiture la plus proche devant toi. Il lui faut un peu de place.', 'Les fumigènes cachent aussi à la police : ils aident beaucoup à ((poursuite|semer)).', 'Balles, missiles et explosions restent à leur étage : on ne touche personne sur le pont depuis la route d\'en dessous.'])}
<h3>Le tir automatique</h3><p>Au doigt, la mitrailleuse tire seule quand une cible est devant. Ça se change dans les options : [[Au doigt]], [[Toujours]] ou [[Jamais]].</p>` },

  { id: 'communs', g: 'debut', t: 'Les réglages avant une partie', i: [['reglages', 'Un écran de réglages. Lieu et voiture en haut, le reste en dessous.'], ['loin', 'La vue très éloignée, sur un circuit de nuit.'], ['pilote', 'La vue du pilote, à Spa.']], h: `
<p>Presque tous les modes partagent ces boutons. Le jeu retient tes choix, mode par mode.</p>
${dl([['Le lieu', '[[Changer]] ouvre la liste des circuits, par famille. Voir ((lieux|tous les lieux)).'], ['La voiture', '[[Changer]] ouvre la liste des engins. L\'onglet Mon garage contient les tiens.'], ['Tours', 'La longueur de la course.'], ['Boost', '[[Autorisé]] ou [[Interdit]], pour tout le monde. Interdit, le bouton Nitro disparaît et personne n\'en a, robots compris. Les temps faits sans boost ont leurs propres records et leurs propres fantômes.'], ['Adversaires', 'Leur nombre, sans te compter. « Voitures au départ » te compte.'], ['Ils roulent en', '<b>Même véhicule</b> : seul le pilotage compte. <b>Même catégorie</b> : proches du tien. <b>Tout mélangé</b> : un bus contre une monoplace.'], ['Difficulté', 'Tranquille, Normal, Corsé, Féroce : le talent des adversaires. Elle s\'ajoute au réglage général des options.'], ['Mitrailleuse, Arme spéciale', 'Pour tout le monde. Voir ((armes|les armes)).'], ['Circulation', 'Des voitures ordinaires sur la route : aucune, un peu, beaucoup.'], ['Bonus au sol', 'Réparations, nitro et munitions à ramasser, ou rien.'], ['Sens', 'Inverse : le même circuit, à l\'envers.']])}
<h3>Ciel, heure et piste</h3>
${dl([['Ciel', 'Sec, pluie, verglas, averses qui vont et viennent, orage ou brume. L\'orage dépend du lieu : blizzard dans la neige, tempête de sable au désert.'], ['Heure', 'Celle du lieu, la nuit, le jour qui tombe, le jour qui se lève, ou un jour entier pendant la course.'], ['La piste : toujours la même', 'Le dernier tour ressemble au premier.'], ['La piste : qui s\'use', 'La gomme se dépose sur la trajectoire, qui accroche mieux. La terre et la neige se creusent.'], ['La piste : vivante', 'En plus : rochers, trous, fuites d\'huile, raccourcis qui s\'ouvrent et se ferment, train qui traverse. Tout est annoncé, et il reste toujours un passage.']])}
<h3>La caméra</h3>
${dl([['Vue du dessus', 'Le nord reste en haut. La plus lisible sur les circuits courts et dans les arènes.'], ['Dessus, tournante', 'De dessus aussi, mais l\'image tourne avec toi : gauche est toujours à gauche.'], ['Derrière la voiture', 'La plus naturelle sur les grands circuits.'], ['Très éloignée', 'De très haut. On voit arriver les virages difficiles et on suit tous les adversaires, chacun avec sa place affichée au-dessus. Elle se rapproche un peu quand tu ralentis.'], ['Vue du pilote', 'Au ras du capot, face à l\'horizon. On ne voit plus venir les virages : la trajectoire conseillée et le copilote aident bien. Elle se propose sur les circuits, pas dans les arènes ni dans les sports.']])}
<p>Elle se change à tout moment avec {{V}} ou l'icône caméra. Le football, le bowling et les autres sports ont en plus une vue faite pour eux.</p>` },

  { id: 'carriere', g: 'carriere', t: 'Carrière', m: ['new', 'hub', 'career'], f: [['Joueurs', '1'], ['Armes', 'oui'], ['On garde', 'argent, voiture, points']], i: [['carriere', 'Les trois courses proposées, avec la prime et le contrat de chacune.']], h: `
<p>Tu pars avec une Puce et 350 ₣. Le but : finir premier du classement devant quinze rivaux, puis gagner le duel final.</p>
<h3>Une manche</h3>
${ol(['Le jeu propose trois courses, une par série. Tu en choisis une.', 'Tu cours. La place, les démolitions et les billets ramassés rapportent.', 'Tu répares, tu améliores, et une nouvelle manche commence.'])}
${tab(['Série', 'Prime du 1<sup>er</sup>', 'Points', 'Par démolition', 'Pour y entrer'], [['Petite', '900 ₣', '5, 3, 2, 1', '250 ₣', 'ouverte'], ['Noire', '2 900 ₣', '9, 6, 4, 2, 1', '800 ₣', '14 points, ou dans les 6 premiers'], ['Royale', '8 200 ₣', '15, 10, 6, 3, 1', '2 200 ₣', '55 points, ou dans les 6 premiers']])}
<h3>Les onglets</h3>
${dl([['Courses', 'Les trois propositions. Chacune a un <b>contrat</b>, une petite prime en plus si tu tiens la condition. [[Paddock]] ouvre les paris et les coups bas. L\'interrupteur <b>Piste vivante</b> change la piste et le temps, contre 30 % de prime en plus.'], ['Atelier', 'Réparer, et améliorer le moteur (4 niveaux), les pneus (4), le blindage (4) et la mitrailleuse (3).'], ['Voitures', 'Acheter mieux : Mistral, Taureau 57, Baronne V8, Orage GT, Léviathan. L\'ancienne est reprise ; ses améliorations ne suivent pas.'], ['Matériel', 'Une arme spéciale au choix, et trois objets valables pour la prochaine course seulement : <b>Éperon</b> (tu fais mal en percutant), <b>Kérosène</b> (nitro deux fois plus longue, le moteur souffre), <b>Kit de secours</b> (rend 40 % de carrosserie, une fois).'], ['Affaires', '((affaires|Sponsors, monstres, usurier)).'], ['Classement', 'Tes points et ceux des quinze rivaux.'], ['Peinture', 'Gratuite. Couleurs, motif, numéro, jantes, néon, plaque.']])}
<h3>À savoir</h3>
${ul(['Une voiture détruite n\'est pas perdue : le garage la remet à 35 %, assez pour repartir. Le reste se paie.', 'Les charges d\'arme qui restent sont gardées pour la course suivante, huit au plus.', 'Une troisième place en série noire paie plus qu\'une victoire en petite série. Mais les tirs y sont plus durs, et les réparations plus chères.', 'Premier au classement ? Le <b>duel final</b> t\'attend : cinq tours au Bastion contre Maître Fourrière, pour 60 000 ₣. Ensuite, une nouvelle saison commence. Tu gardes la voiture et l\'argent, tes points baissent et les rivaux progressent.', 'Tout s\'enregistre tout seul après chaque course.'])}` },

  { id: 'affaires', g: 'carriere', t: 'Affaires et paddock', f: [['Où', 'onglet Affaires de la carrière, et bouton Paddock à côté de chaque course']], i: [['paddock', 'Le paddock : les cotes, et ce qu\'on peut faire en douce.']], h: `
${dl([['Sponsors', 'Une promesse à tenir pendant quatre courses : monter sur le podium, finir avec 65 % de carrosserie, ne tirer aucune balle… Tenue, elle paie à chaque course. Deux échecs, et le contrat s\'arrête.'], ['Paris', 'Mise sur toi ou sur un rival, au plus la prime du premier de la série. Plus la cote est haute, moins c\'est probable. Miser sur un rival rapporte peu : tu serais au volant contre ton propre pari.'], ['Sabotage', 'Un boulon desserré chez un rival, pour 35 % de la prime du premier. Risque d\'être pris : 18 %, et 15 points de plus à chaque récidive. Pris, tu paies une amende de 60 % de cette prime et tu perds des points.'], ['Tata Crochet', 'De l\'argent tout de suite. À rendre avec 30 % de plus, dans les cinq courses. En retard, ses neveux viennent te chercher sur la piste.']])}
<h3>Les monstres</h3>
<p>Un duel par série, ouvert après trois victoires dans la série, ou par le classement. La première victoire paie trois fois la prime. Les balles ne leur font rien, sauf au point faible.</p>
${tab(['Monstre', 'Série', 'Point faible'], [['Le Broyeur, une benne à ordures', 'Petite', 'La trémie, quand elle s\'ouvre à l\'arrière.'], ['Mille-Tonnes, un tombereau de carrière', 'Noire', 'Les deux réservoirs, un sur chaque flanc.'], ['Goliath, un porte-missiles à huit roues', 'Royale', 'Les grilles rougies, juste après chaque salve.']])}` },

  { id: 'filiere', g: 'carriere', t: 'La filière', m: ['filiere'], f: [['Joueurs', '1'], ['Armes', 'non'], ['Se reprend', 'oui, entre deux courses'], ['À part', 'ni l\'argent ni la carrière armée n\'y touchent']], i: [['filiere', 'Une saison : les courses, ta semaine, et la prochaine manche.']], h: `
<p>Une vie de pilote. Tu commences en karting, puis tu choisis ta voie, et tu peux en changer chaque hiver.</p>
${tab(['Voie', 'Les échelons', 'Ce qui change'], [['Karting', 'Kart 125', 'quatre petites pistes, pour se faire remarquer'], ['Monoplace', 'Junior, Turbo, Formule reine', 'trois tours, des places qui se gagnent au freinage'], ['Endurance', 'Coupe GT, Mille kilomètres, Hypercar', '((endurance|pneus, essence et stands)) dès le deuxième échelon'], ['Rallye', 'Berlinette, Groupe B, Mondial', 'des ((rallye|spéciales)), seul contre la montre']])}
<h3>Une saison</h3>
${ol(['L\'hiver, des écuries t\'appellent. Une bonne voiture vient avec un objectif sévère, une mauvaise laisse le temps d\'apprendre. Un volant plus rapide s\'achète parfois.', 'Avant chaque course sauf la première, <b>une seule activité</b> : simulateur (trois places de mieux au départ, ou trois secondes en spéciale), ingénieurs (la voiture progresse pour toute la saison, contre de l\'argent), sponsors (un chèque) ou journalistes (ta cote monte).', 'Tu cours. La grille vient de ta voiture, ou de vraies qualifications si tu les choisis.', 'Le championnat se termine, ta cote bouge, et le téléphone sonne. Ou pas.'])}
<h3>La cote</h3><p>De 0 à 100, c'est elle qui décide qui t'appelle. Elle compare ta place à ce que valait ta voiture : quatrième avec la pire voiture rapporte plus que deuxième avec la meilleure. Battre ton équipier aide aussi.</p>
${note('Une course de la saison ne se recommence pas. Abandonner donne la dernière place.')}
<p>Il y a trois titres mondiaux à prendre. Les avoir tous les trois, personne ne l'a encore fait.</p>` },
  { id: 'gendarme', g: 'carriere', t: 'Gendarmerie', m: ['gendarme'], f: [['Joueurs', '1'], ['Grades', '8, d\'adjoint à colonel'], ['Affaires', '8, avec un coupable tiré au sort'], ['À part', 'elle a ses propres points']], i: [['gendarme', 'Le tableau de la brigade : les services, les témoins, les suspects.'], ['controle', 'Contrôle de vitesse. Garde la voiture dans l\'axe du capot une seconde.']], h: `
<p>Tu passes du côté de la loi. Chaque affaire a six suspects et un seul coupable, et six services pour trouver lequel.</p>
<h3>Mener l'enquête</h3>
${ol(['Choisis un service au tableau. Chacun annonce le témoin qu\'il peut faire parler : véhicule, couleur, adresse ou traces.', 'Réussi, le témoin est précis. Raté, il se souvient surtout de ce que ce n\'était pas, ou de rien.', 'Touche les suspects que tu écartes.', 'Quand il en reste un, [[Arrêter]] lance la course-poursuite. Si ce n\'est pas la bonne personne, tu perds deux services et des points.'])}
<h3>Les services</h3>
${tab(['Service', 'Grade', 'Quoi faire'], [['Interception', 'adjoint', 'rattraper les fuyards : cogne, ou reste collé, jusqu\'à remplir la jauge'], ['Contrôle de vitesse', 'adjoint', 'garder une voiture dans l\'axe une seconde. Limite : 80 km/h. Se tromper coûte 4 secondes'], ['Filature', 'adjoint', 'ni trop près, ni trop loin'], ['Transport d\'urgence', 'gendarme', 'vite, sans secouer la glacière'], ['Escorte', 'maréchal des logis-chef', 'rester près du blindé et pousser dehors ceux qui l\'approchent']])}
<h3>Le magasin</h3><p>Les services réussis et les affaires résolues donnent des <b>points de dotation</b>. Ils paient des véhicules, dont une moto et une électrique qu'on n'entend pas en filature, et du matériel : deux-tons, jumelles radar, pare-buffle, radio qui appelle un collègue, grappin, préparation moteur, hélicoptère.</p>
<p>Plus tu montes en grade, plus les fuyards sont rapides. Le matériel sert à compenser.</p>
${note('Quitter un service en route compte comme un service raté.')}` },

  { id: 'poursuite', g: 'arcade', t: 'Poursuite', m: ['pour'], f: [['Joueurs', '1'], ['Armes', 'au choix'], ['Où', 'un circuit, ou un quartier ouvert']], i: [['poursuite', 'De nuit, dans le Vieux-Port.']], h: `
<h3>Quatre missions</h3>
${dl([['Tenir', 'Reste en liberté le temps demandé. Puis choisis : [[Encaisser]] la prime, ou [[Doubler la mise]]. La mise double, mais il faut tenir encore, et la police s\'énerve. Arrêté, il ne reste presque rien.'], ['Semer', 'Disparais de leur vue pendant sept secondes d\'affilée. Une fois repéré, seulement : attendre dans un coin au départ ne compte pas.'], ['Butin', 'Trois sacs à porter dans trois planques, un par un. Chaque choc fait tomber des billets, et la police monte d\'un cran à chaque livraison.'], ['Jouer la police', 'À toi la sirène. Colle le fuyard et fais-le ralentir : la jauge d\'arrestation monte tant qu\'il est presque arrêté près de toi. Chaque prise rend trente secondes.']])}
<h3>Les cinq niveaux de police</h3>
${tab(['Niveau', 'Ce qui arrive'], [['★ Patrouille', 'Une seule voiture.'], ['★★ Renforts', 'Deux voitures.'], ['★★★ Barrages', 'Trois voitures, et la route barrée devant toi. Il reste un passage.'], ['★★★★ Herses et blindés', 'Cinq voitures. Une herse crève les pneus pendant sept secondes, pour toi comme pour eux.'], ['★★★★★ Hélicoptère', 'Six voitures, et un hélicoptère qui te voit partout, sauf sous un toit.']])}
<p>Le niveau choisi est celui du départ. Il monte tout seul avec le temps.</p>
<h3>Se faire arrêter, ou pas</h3>
${ul(['L\'arrestation demande deux choses à la fois : rouler presque à l\'arrêt, et une patrouille collée. Tant que tu avances, tu es libre.', 'Pour disparaître : tourne dans une rue, passe sous un pont ou dans un tunnel, lâche des fumigènes.', 'Dans un quartier, la police fouille autour du dernier endroit où elle t\'a vu. Pars loin.', 'La circulation gêne la police autant que toi.'])}` },

  { id: 'libre', g: 'arcade', t: 'Combat libre', m: ['libre'], f: [['Joueurs', '1'], ['Armes', 'au choix'], ['Où', 'partout, avec tous les engins']], i: [['pont', 'Un pont : on se bat dessus et dessous.']], h: `
${dl([['Course', 'Premier à l\'arrivée. Tours, adversaires, armes et circulation au choix.'], ['Duel à la distance', 'Un contre un. Quand tu prends de l\'avance, sa jauge fond. Quand il te distance, c\'est la tienne. Plus l\'écart est grand et plus le duel dure, plus ça va vite. Première jauge vide, duel perdu.'], ['Livraison', 'Des adresses, une horloge. Arrête-toi vraiment à chacune avant la fin du temps.']])}
<h3>Les trois colis</h3>
${tab(['Colis', 'Ce qui change'], [['Ordinaire', 'Seul le temps compte.'], ['Fragile', 'Chaque choc abîme le contenu et baisse la prime. En miettes, c\'est perdu.'], ['Illégal', 'Payé moitié plus, mais la police s\'en mêle.']])}
<p>Les autres boutons sont dans ((communs|les réglages communs)).</p>` },

  { id: 'elimination', g: 'arcade', t: 'Élimination', m: ['elim'], f: [['Joueurs', '1'], ['Armes', 'au choix'], ['Gagne', 'le dernier en piste']], h: `
<p>Le dernier est sorti, et ça recommence jusqu'à ce qu'il n'en reste qu'un.</p>
${dl([['Rythme : Un par tour', 'À chaque passage sur la ligne, le dernier sort. Une erreur se rattrape pendant le tour.'], ['Rythme : 15, 20, 30 ou 45 s', 'Le compte à rebours tombe n\'importe où sur la piste. Seule la place à cet instant compte.']])}
${ul(['Garde de la nitro pour les dernières secondes du compte à rebours : une place suffit.', 'Une voiture détruite sort aussi. Avec des armes, c\'est parfois plus rapide que de doubler.', 'Au milieu du peloton, on est tranquille au début seulement.'])}` },

  { id: 'demolition', g: 'arcade', t: 'Démolition', m: ['derby'], f: [['Joueurs', '1, ou 2 à 4 dans À plusieurs'], ['Armes', 'au choix'], ['Où', '6 arènes']], h: `
<p>Aucun tour, aucun sens. La dernière voiture qui roule gagne.</p>
${ul(['Frappe avec l\'avant : tu fais plus mal, et tu prends presque moitié moins.', 'Vise les flancs et l\'arrière, avec de l\'élan. Un choc lent ne fait rien, un choc de face abîme les deux.', 'Au bout de deux minutes environ, les moteurs surchauffent : tout le monde s\'abîme tout seul. Se cacher ne suffit donc pas.', 'Les bonus de réparation reviennent : garde en tête leur place.', 'Un engin lourd encaisse et repousse mieux. Un petit esquive.'])}` },

  { id: 'mini', g: 'arcade', t: 'Monde miniature', m: ['mini'], f: [['Joueurs', '1'], ['Circuits', '6, sur une cuisine, un bureau et un établi']], i: [['cuisine', 'Le Petit Déjeuner. En haut, il n\'y a plus de table.']], h: `
<p>Des voitures à remontoir sur une table. Certains bords n'ont ni règle ni crayon pour te retenir : derrière, c'est le vide.</p>
${dl([['Course', 'Premier à l\'arrivée.'], ['Élimination', 'Le dernier sort.'], ['Chasse aux jetons', 'Éparpillés partout. Le premier au compte gagne.'], ['Dernier sur la table', 'Le dernier qui roule. Une chute y coûte un tiers de la carrosserie.']])}
${ul(['Tomber : une main te repose sur la route, avec 8 % de carrosserie en moins.', 'Pousser un rival dans le vide compte pour toi si tu l\'as touché juste avant.', 'Ces circuits servent aussi ailleurs, dans la famille « Sur la table ».'])}` },

  { id: 'avalanche', g: 'arcade', t: 'L\'avalanche', m: ['avalanche'], f: [['Joueurs', '1, avec 0 à 5 autres'], ['Où', 'les cinq montagnes'], ['Records', 'les secondes d\'avance en bas']], i: [['avalanche', 'Une boule est partie du front, à gauche. Il reste sept secondes d\'avance.']], h: `
<p>La montagne sous la neige, et la moitié de la pente qui se décroche derrière toi. Arrive en bas avant elle.</p>
${dl([['Le compteur', 'En haut de l\'écran, tes <b>secondes d\'avance</b>. Sous cinq, fonce. À zéro, c\'est fini.'], ['Le front', 'Il va presque aussi vite qu\'un bon pilote dans le même engin. Il accélère si tu le sèmes, et te laisse respirer s\'il te frôle.'], ['Les boules', 'Elles partent du front et coupent la route devant toi. Regarde où elles vont, pas où elles sont.'], ['Le Volcan', 'Là, ce n\'est pas de la neige : c\'est une nuée ardente. La cendre glisse, et la motoneige y est très mauvaise.']])}
${ul(['Une erreur se rattrape. Deux, non.', 'La <b>Motoneige</b> et la <b>Dameuse</b> sont chez elles. Le rallye s\'en sort bien.', 'Les autres se font prendre aussi, et bloquent parfois le virage juste devant toi.'])}` },

  { id: 'jouet', g: 'arcade', t: 'Ta voiture en jouet', m: ['jouet'], f: [['Joueurs', '1, contre 5 à 9 jouets'], ['Tours', '3, 4 ou 6'], ['Où', '4 circuits sur le sol du garage']], i: [['jouet', 'L\'aspirateur-robot remonte la piste. Les clés dorées sont juste derrière lui.']], h: `
<p>Ta voiture tient dans la main, et court sur le sol de ton propre garage. La vraie, grandeur nature, est garée au milieu du décor.</p>
${dl([['Le ressort', 'Pas d\'essence : un ressort qui se détend en roulant. À plat, la voiture se traîne.'], ['Les clés dorées', 'Passe dessus pour remonter le ressort. Elles vont par deux, une de chaque côté, jamais tout à fait sur la bonne trajectoire.'], ['L\'aspirateur-robot', 'Il remonte la piste à contresens, sans méchanceté et sans freiner. Le rond bleu sur la carte, c\'est lui.'], ['Moteur ordinaire', 'Sans ressort ni clés : une course normale, en tout petit.']])}
${tab(['Circuit', 'Ce qui traîne par terre'], PLACES.filter((p) => p.cat === 'jouet').map((p) => [p.name, p.blurb]))}
<p>Toutes tes voitures de ((garage|Mon garage)) rétrécissent, avec leurs couleurs et leurs pièces. La première fois, le jeu prend la tienne.</p>` },

  { id: 'froussard', g: 'arcade', t: 'Le jeu du froussard', m: ['froussard'], f: [['Joueurs', '1 à 16'], ['Partie', '3 ou 5 manches'], ['Seul', 'contre trois robots']], i: [['froussard', 'Les traits au sol disent combien de mètres il reste.']], h: `
<p>Tout le monde fonce vers le bout du quai. Il faut s'arrêter le plus près possible du bord, sans tomber à l'eau.</p>
${dl([['Le plus près du bord', '5 points, puis 3, 2 et 1. Les suivants, rien.'], ['À moins d\'un mètre', '2 points de plus.'], ['À l\'eau', 'Rien.']])}
${ul(['Le sol change à chaque manche : sec, mouillé, gras. Il est écrit en haut.', 'La distance qui reste aussi est écrite en haut, et peinte au sol à 40, 20, 10 et 5 mètres.', 'Un arrêt est définitif : pas question de finir en marche avant tout doucement.', 'Frôler le bord roues dans le vide compte encore, tant que la voiture ne bascule pas.'])}` },

  { id: 'soi', g: 'arcade', t: 'Contre soi-même', m: ['soi'], f: [['Joueurs', '1'], ['Vies', '3'], ['Records', 'oui']], i: [['soi', 'Chaque couleur est un de tes tours.']], h: `
<p>Chaque tour bouclé reste en piste : une copie bien solide de ta voiture refait ton chemin, en boucle. Au dixième tour, tu en évites neuf.</p>
${dl([['Les deux', 'Un tour sur deux, le double roule à contresens.'], ['Dans ton sens', 'Tes anciens tours traînent devant toi.'], ['À contresens', 'Tu te croises de face.'], ['Tours à boucler', 'De 3 à 20, ou Sans fin.']])}
${ul(['Toucher un double coûte une vie. Deux secondes de répit suivent.', 'Il y a un temps maximum par tour : traîner coûte aussi une vie.', 'Une vie est rendue tous les cinq tours, trois au plus.', '<b>L\'astuce :</b> tu dessines toi-même tes obstacles. Roule d\'un côté bien choisi, et le reste de la piste demeure libre.', 'Seize doubles au plus. Ensuite, le plus vieux disparaît.'])}` },

  { id: 'derive', g: 'arcade', t: 'Dérapage', m: ['derive'], f: [['Joueurs', '1 à 16, chacun son tour'], ['Tours notés', '1 à 5'], ['Médailles', 'or, argent, bronze']], i: [['derapage', 'Le multiplicateur monte tant que ça glisse.']], h: `
${ol(['Arrive vite, freine en braquant : l\'arrière part.', 'Lâche le frein et tiens la glisse aux gaz. Contre-braque un peu si la voiture tourne trop.', 'Laisse-la se redresser : une seconde plus tard, les points sont encaissés.'])}
${tab(['Ce qui rapporte', 'Ce qui coûte'], [['L\'angle et la vitesse', 'Cogner un mur : la glisse en cours est perdue.'], ['Frôler un mur avec l\'arrière', 'Frotter un mur : le multiplicateur baisse.'], ['La durée : le multiplicateur monte jusqu\'à 5', 'Un tête-à-queue : tout est perdu.'], ['Enchaîner d\'un côté à l\'autre', 'Glisser hors d\'un virage : moitié moins de points.']])}
<p>Chaque virage est noté sur trois étoiles. L'or se gagne au total de référence, l'argent à 60 %, le bronze à 30 %.</p>` },

  { id: 'karts', g: 'arcade', t: 'Karts', m: ['karts'], f: [['Joueurs', '1, contre 5 à 11 karts'], ['Tours', '3, 5 ou 8'], ['Où', '4 pistes de karting, ou un circuit court']], i: [['karts', 'Une rangée de caisses. La tienne est la prochaine.']], h: `
<p>Personne ne casse rien ici : on se gêne. Roule dans une caisse, un objet se tire au sort, et part avec le bouton Objet, ou {{X}}.</p>
${dl(Object.values(OBJETS).map((o) => [o.nom, `${o.dit[0].toUpperCase()}${o.dit.slice(1)}.`]))}
${ul(['Plus tu es loin derrière, meilleur est le tirage. En tête, tu auras surtout de quoi te défendre.', 'Une mine ou une flaque gardée derrière toi arrête aussi un pneu fou.', 'Quatre karts : le 125, le Superkart 250, le Kart de location et la Baignoire. Le loueur ne les vend pas.', 'La <b>Coupe de quatre</b> enchaîne les quatre pistes et additionne les points : 15 au premier, puis 12, 10, 8, 6…', 'Sans caisses à objets, il reste une vraie course de karts.'])}` },

  { id: 'elec', g: 'arcade', t: 'Circuit électrique', m: ['elec', 'rail'], f: [['Joueurs', '1, ou 2 à 4 dans À plusieurs'], ['Tours', '3, 5 ou 8'], ['Bouton', 'un seul : le courant']], i: [['elec', 'Le Tapis du salon, vu d\'en haut.'], ['rail', 'À quatre autour du même téléphone, couché sur la table.']], h: `
<p>Quatre petites voitures, chacune sur son rail. Il n'y a rien à tourner : on dose le courant avec {{↑}}, ou en posant le doigt n'importe où.</p>
${ul(['La jauge <b>Rail</b> monte quand la voiture tire vers l\'extérieur. Au rouge, lâche.', 'L\'arrière chasse avant de décrocher : c\'est le dernier avertissement.', 'Une sortie de rail coûte deux à trois secondes, le temps de reposer la voiture.', 'La file change à chaque course. Une file dehors est plus longue, mais ses virages passent plus vite.', 'Le meilleur tour est gardé pour chaque circuit.'])}
<p>Pour jouer à plusieurs, voir ((plusieurs|À plusieurs)) : clavier et manettes, ou un seul téléphone couché sur la table, avec un gros bouton dans chaque coin.</p>` },

  { id: 'piege', g: 'arcade', t: 'Grand parcours piégé', m: ['piege'], f: [['Joueurs', '1, contre 15 robots'], ['Manches', '3'], ['Restent', '8, puis 4, puis 1']], i: [['ruee', 'La Ruée : passer entre les bras quand ils s\'écartent.'], ['dalles', 'Le Plancher qui s\'en va : chaque dalle touchée finit par tomber.']], h: `
${dl([['La Ruée', 'Une course en ligne droite au milieu des bras, des béliers et des tapis roulants. Les huit premiers passent.'], ['Le Plancher qui s\'en va', 'Une dalle tombe un instant après ton passage. Ne t\'arrête pas, et garde du sol neuf pour la fin. Quatre places.'], ['Le Grand Balai', 'Une barre tourne et pousse tout le monde dehors, pendant que la plate-forme rétrécit. Le dernier dessus gagne.']])}
${ul(['Tomber pendant la Ruée fait perdre du temps, pas la partie. Ensuite, une chute élimine.', 'Tous les engins sont permis. Un petit passe mieux, un lourd se fait moins pousser.', 'Perdu ? On recommence à la première manche.'])}` },

  { id: 'peinture', g: 'arcade', t: 'Peinture au sol', m: ['peinture'], f: [['Joueurs', '1, avec 3 à 7 robots'], ['Durée', '1 à 2 min 30'], ['Équipes', 'au choix']], i: [['peinture', 'Chacun sa couleur. Le pourcentage est en haut.']], h: `
<p>Ta voiture peint le sol en roulant, et recouvre la couleur des autres. Au coup de sifflet, la plus grande surface gagne.</p>
${ul(['Le <b>rouleau</b> élargit ta trace pendant quelques secondes. Le <b>pot</b> éclabousse tout autour.', 'Un tour complet le long du mur rapporte beaucoup, tant que personne ne t\'y suit.', 'Repasser sur celui qui mène vaut double : tu montes, il descend.', 'Ton meilleur pourcentage est gardé pour chaque arène.'])}` },

  { id: 'zones', g: 'arcade', t: 'Tenir la zone', m: ['zones'], f: [['Joueurs', '1, avec 3 à 7 robots'], ['Gagne', 'le premier à 40, 60 ou 100 points'], ['Équipes', 'au choix']], i: [['zones', 'La flèche mène au cercle. Le compte à rebours dit quand il bougera.']], h: `
<p>Un cercle de lumière quelque part dans l'arène. Les points tombent tant que tu es dedans ; à plusieurs, on se les partage.</p>
${ul(['Le cercle change de place régulièrement, et l\'annonce quelques secondes avant : pars en avance.', 'L\'<b>onde</b> (bouton Onde, ou {{X}}) vide le cercle d\'un coup. Elle se recharge toute seule.', 'Pousser un rival dehors vaut mieux que tourner autour de lui.'])}` },

  { id: 'drapeau', g: 'arcade', t: 'Le drapeau', m: ['drapeau'], f: [['Joueurs', '1, dans une équipe de 2 à 4'], ['Gagne', 'la première équipe à 2, 3 ou 5 drapeaux'], ['Où', 'arènes et quartiers']], h: `
<p>Deux bases, deux drapeaux. Va prendre celui d'en face et ramène-le dans ta base.</p>
${ul(['Celui qui porte le drapeau roule un peu moins vite.', 'Un bon choc, ou l\'onde, le lui fait lâcher.', 'Ton drapeau traîne par terre ? Roule dessus : il rentre à la maison.', 'La flèche montre ce qui presse : le drapeau à prendre, ta base, ou celui qui se sauve avec le tien.'])}` },

  { id: 'relais', g: 'arcade', t: 'Un engin par tour', m: ['relais'], f: [['Joueurs', '1, contre 5 à 9 rivaux'], ['Engins', '3, 4 ou 6'], ['Tirage', 'nouveau à chaque fois, ou toujours le même']], h: `
<p>Chaque passage sur la ligne change la voiture de tout le monde : une moto, puis un camion, puis une monoplace. Tous ont la même liste.</p>
${ul(['Le prochain engin est annoncé en haut de l\'écran.', 'Freine pour l\'engin qui arrive, pas pour celui que tu quittes : le premier virage surprend toujours.', 'Le bilan donne ton temps avec chacun.'])}` },

  { id: 'radars', g: 'arcade', t: 'Radars', m: ['radars'], f: [['Joueurs', '1, contre 5 à 11 rivaux'], ['Tours', '1 à 5'], ['Records', 'le total, par circuit']], h: `
<p>Des radars tout autour du circuit, en ligne droite comme au milieu des virages. Tes vitesses s'additionnent, et le plus gros total gagne, même si tu finis dernier.</p>
${ul(['Chaque passage compte : en deux tours, chaque radar te prend deux fois.', 'Garde la nitro pour les cinquante mètres avant l\'appareil.', 'Pour un radar en virage, la bonne trajectoire vaut plus que la puissance.', 'L\'aspiration d\'un rival aide aussi : passe juste derrière lui.'])}` },

  { id: 'monstre', g: 'arcade', t: 'À toi le monstre', m: ['monstre'], f: [['Joueurs', '1, contre 5 à 9 voitures'], ['Tours', '3, 4 ou 6'], ['Au choix', 'le Broyeur, Mille-Tonnes ou Goliath']], i: [['monstre', 'Goliath et ses missiles. Garde ton arrière loin de la meute.']], h: `
<p>Tu conduis un des trois monstres de la ((carriere|carrière)), et la meute te court après. Boucle tes tours en laissant le moins de monde possible debout.</p>
${dl([['Le Broyeur', 'Largue des fûts.'], ['Mille-Tonnes', 'Lâche des rochers.'], ['Goliath', 'Tire des missiles.']])}
${ul(['Le pouvoir part avec le bouton des mines et se recharge tout seul.', 'Tes balles reviennent aussi, sans rien ramasser.', 'Ton point faible est à l\'arrière. Écrase, ne te laisse pas suivre.', 'Il suffit de finir vivant pour la médaille de bronze. Pour l\'or, il faut toute la meute.'])}` },

  { id: 'trois', g: 'arcade', t: 'Les trois monstres', m: ['trois'], f: [['Joueurs', '1'], ['Manches', '3, avec une seule voiture'], ['Records', 'le temps total']], h: `
<p>Le Broyeur, puis Mille-Tonnes, puis Goliath. Ta carrosserie ne se répare pas entre deux : ce qu'il te reste après le premier, tu l'emportes chez le second.</p>
${ul(['Chaque monstre a un point faible, comme en ((carriere|carrière)) : attends qu\'il s\'ouvre avant de vider le chargeur.', 'Des caisses de réparation traînent sur les circuits : garde-les pour la fin de la manche.', '<b>Préparée</b> ou <b>Poussée à fond</b> : les records sont séparés.'])}` },

  { id: 'gp', g: 'simu', t: 'Grand Prix', m: ['gp'], f: [['Joueurs', '1'], ['Armes', 'non'], ['Usure, essence', 'non : ce sera l\'endurance']], i: [['gp', 'Monaco, en monoplace.']], h: `
<p>Une course pure. Tours, plateau et ciel au choix. Les primes vont dans la caisse du ((garage|garage)).</p>
${dl([['Milieu de peloton', 'Tu pars au milieu, la course commence tout de suite.'], ['Qualifications', 'Deux tours seul en piste avant la course. Le meilleur décide de ta place sur la grille.'], ['Même catégorie, Tout mélangé', 'Des voitures proches de la tienne, ou n\'importe quoi au départ.']])}
<h3>Après l'arrivée</h3>
${dl([['Recommencer', 'La même course.'], ['Changer', 'Retour aux réglages.'], ['Ma progression', 'La ((progression|courbe)) de tes temps sur ce circuit.']])}
<h3>Améliorer une voiture</h3><p>Sous la liste des voitures, quatre pièces s'achètent avec tes primes : <b>Moteur</b> (pointe et reprises), <b>Adhérence</b> (virages), <b>Freins</b> et <b>Boost</b>. Chaque voiture garde les siennes, pour le Grand Prix, l'endurance et le chrono préparé.</p>` },

  { id: 'champ', g: 'simu', t: 'Championnat', m: ['champ'], f: [['Joueurs', '1'], ['Armes', 'non'], ['Se reprend', 'oui, entre deux courses']], h: `
${tab(['Calendrier', 'Ce que c\'est'], [['Saison 2026', 'Les 24 Grands Prix de l\'année, dans l\'ordre.'], ['Trophée des légendes', 'Les grands circuits d\'hier et d\'ailleurs.'], ['Coupe des spéciales', 'Du rallye : terre, neige, boue, asphalte.'], ['Grand Raid', 'Quatre étapes dans le désert.'], ['Coupe des courts', 'Les circuits courts, inventés pour le jeu.'], ['Sur mesure', 'Tes circuits, dans l\'ordre que tu veux.']])}
<p>Points : 25, 18, 15, 12, 10, 8, 6, 4, 2, 1.</p>
${dl([['Nombre de courses', 'Une saison courte, ou toute la saison.'], ['Tours par course', 'Les circuits courts en reçoivent un peu plus.'], ['Conditions', '<b>Ça change à chaque course</b> tire l\'heure, le ciel et l\'état de la piste, annoncés avant chaque départ.'], ['Qualifications', 'Avant chaque course, ou jamais.']])}
${ul(['Même voiture toute la saison. Améliore-la entre deux courses avec tes primes : les autres progressent aussi.', 'Quitter une course en cours compte comme un abandon : zéro point.', 'La saison attend. Le bouton Championnat de l\'accueil indique où tu en es.'])}` },

  { id: 'chrono', g: 'simu', t: 'Chrono', m: ['tt', 'chrono'], f: [['Joueurs', '1 à 16, chacun son tour'], ['Tours', '1 à 100'], ['Records', 'tour, et course de même longueur']], i: [['chrono', 'Seul ou jusqu\'à seize, avec un nom chacun.'], ['simulation', 'La ligne « Conduite », tout en haut.'], ['difficiles', 'Les huit circuits difficiles.'], ['cumul', 'Un cumul : troisième circuit sur quatre, deuxième sur trois.']], h: `
<p>Seul en piste, contre des temps. Ton meilleur tour et ta meilleure course laissent un <b>fantôme</b> : une voiture transparente qui refait ce que tu avais fait. Elle ne gêne pas.</p>
<h3>Les boutons</h3>
${dl([['Joueurs', 'De un à seize. Les noms s\'écrivent juste en dessous.'], ['Conduite', '<b>Arcade</b> : la voiture t\'aide. <b>Simulation</b> : elle ne pardonne plus. Voir juste après.'], ['Un circuit', 'Chacun fait un essai. Le plus court temps total gagne.'], ['Championnat', 'Plusieurs circuits à la suite, et deux classements : aux points, et au temps cumulé. Seul, tu y affrontes sept pilotes dont les temps sont calculés.'], ['Tournoi', 'Un tableau, comme au tennis : huitièmes, quarts, demies, finale. Chaque match se joue sur tous les circuits choisis. Tu peux garder les mêmes à chaque tour, ou en choisir d\'autres pour les demies et la finale.'], ['Enchaînement', 'En championnat et en tournoi : <b>un circuit après l\'autre</b>, ou <b>cumul</b>, tous les circuits en un seul. Voir plus bas.'], ['Pilotes artificiels', 'À plusieurs, ils complètent la partie à quatre, à huit ou à seize.'], ['Tours', 'De 1 à 100. Chaque longueur a son record.'], ['D\'origine', 'La voiture sort d\'usine : tout le monde à égalité, et les records restent comparables.'], ['Avec mes améliorations', 'Tes pièces comptent.'], ['Contre mon record', 'Ton fantôme roule avec toi.'], ['Contre le moniteur', 'Un pilote d\'essai, dans la même voiture que toi. Précieux sur un circuit inconnu.'], ['Écarts en piste', '<b>Chaque virage</b> : l\'écart annoncé à la sortie de chacun. <b>Secteurs</b> : trois fois par tour. <b>Aucun</b> : le silence.']])}
<h3>Arcade ou simulation</h3>
<p>En <b>arcade</b>, la voiture suit la route presque toute seule : freiner un peu tôt ou très tard donne presque le même temps, et tout le monde finit dans la même seconde. En <b>simulation</b>, les quatre pneus travaillent pour de vrai et rien ne te rattrape. Il y a un bon endroit pour freiner ; le rater coûte une à trois secondes par tour.</p>
${dl([['Freine droit', 'Un pneu ne sait pas freiner et tourner à fond en même temps. Freine d\'abord, en ligne, puis lâche le frein et tourne.'], ['Ne reste pas braqué', 'Volant à fond, l\'avant glisse et la voiture tire tout droit. Par petites touches, elle tourne mieux.'], ['Dose l\'accélérateur', 'Trop tôt en sortie, la voiture élargit, et les plus puissantes partent de l\'arrière. Il n\'y a plus d\'accélérateur automatique, et le pilotage au pouce laisse la place aux boutons.'], ['Si l\'arrière part', 'Contre-braque tout de suite, d\'un coup bref, et lève le pied sans freiner.'], ['Écoute les pneus', 'Ils crient et marquent le sol juste avant de lâcher.'], ['Hors de la piste', 'L\'herbe et le sable freinent beaucoup plus.'], ['Contre un mur', 'Il ne sert plus de guide : le toucher coûte de la vitesse. Nez contre le mur, garde l\'accélérateur, la voiture pivote d\'elle-même vers la piste.']])}
${ul(['La même voiture, la même piste et les mêmes règles pour tous : seule la main change.', 'Pas de pneus qui s\'usent, pas d\'essence, pas de météo à gérer : c\'est le rôle de l\'((endurance|endurance)).', 'Records, fantômes et médailles sont à part. Le moniteur aussi conduit en simulation.', 'Le réglage vaut pour un circuit, un championnat ou un tournoi entier.'])}
<h3>Les circuits difficiles</h3>
<p>Huit circuits courts et étroits, dans l'onglet « Difficiles ». Ils existent partout, en course comme au chrono. Même en arcade, les écarts s'y creusent.</p>
${tab(['Circuit', 'Ce qui attend'], SERRES.map((c) => [c.name, `${c.traits}. ${c.blurb}`]))}
<h3>Le cumul : un seul circuit géant</h3>
<p>En championnat ou en tournoi, choisis tes circuits puis <b>Cumul : un seul circuit géant</b>. Ils sont mis bout à bout : à peine le premier fini, tu entres dans le deuxième sans t'arrêter, et ainsi de suite. Un tour les traverse tous ; trois tours, c'est trois fois la série entière. Le décor, la lumière et le sol changent à chaque fois, et tu n'as pas le temps de prendre tes habitudes.</p>
${dl([['Combien de circuits', 'De deux à douze. Tous courts, ou tous grands : les deux ne se mélangent pas. Tes propres circuits en font partie.'], ['Les 8 circuits difficiles', 'Un bouton les prend tous d\'un coup. À trois tours, compte une dizaine de minutes d\'affilée par personne.'], ['Avant de partir', 'L\'écran annonce la longueur du tour et la durée approximative.'], ['Une seule course chacun', 'Plus de points ni de manches : seul le temps total compte. En tournoi, chaque match se joue en une course.'], ['Au passage', 'Le nom du circuit où tu entres s\'affiche, avec le temps mis sur celui que tu quittes. La petite carte suit.'], ['À l\'arrivée', 'Ton temps sur chaque circuit, et l\'écart avec le plus rapide des autres : tu vois où tout s\'est joué.'], ['Seul', 'Championnat, un joueur : tu affrontes sept pilotes artificiels, et ton record garde son fantôme.']])}
${ul(['Le premier chargement est plus long, puisque tous les décors sont préparés d\'avance. Ensuite ils restent prêts : les autres joueurs partent tout de suite.', 'L\'entraîneur, le moniteur, le tour idéal et l\'analyse ne servent pas dans un cumul.'])}
<h3>L'entraîneur</h3>
<p>Seul sur un circuit, choisis <b>Écrit</b> ou <b>Il parle</b>. Il te regarde pendant un tour. Ensuite, avant chaque virage où tu perds du temps, il donne un conseil court : « Freine 12 m plus tard », « Laisse filer la voiture jusqu'au bord en sortie ». À la ligne, il fait le point. Il ne parle que de ce qui coûte : silence veut dire que c'est bon.</p>
<h3>Ton tour idéal</h3>
<p>Le jeu assemble tes meilleurs morceaux de tour, virage par virage, même pris dans des tours différents. Le résultat est un tour que tu sais déjà faire, mais pas encore d'un coup. Il s'affiche à l'arrivée et dans ((analyse|l'analyse)), et son fantôme peut rouler avec toi : choisis « Mon tour idéal ».</p>
<h3>Médailles</h3><p>Le jeu calcule un temps de référence pour chaque voiture et chaque circuit. Or : 1 % plus vite que lui. Argent : à moins de 3 % derrière. Bronze : à moins de 9 %.</p>
<h3>Le chrono à plusieurs</h3>
${ol(['Choisis le nombre de joueurs, écris les noms, puis [[Lancer le défi]].', 'Le premier fait son essai. À l\'arrivée : [[Rejouer mon essai]] pour retenter, le meilleur est gardé, ou [[Au tour de…]] pour passer la main.', 'Les fantômes de ceux qui sont déjà passés roulent avec toi, chacun à sa couleur.', 'En piste, en haut à gauche, tu vois où tu en es à cet instant : <b>ta place</b> parmi ceux qui sont passés et les pilotes artificiels, ou <b>En avance</b>, <b>En retard</b> quand vous n\'êtes que deux. Dessous, l\'écart avec celui qui te précède et celui qui te suit.', 'Quand tout le monde est passé, le classement s\'affiche. En championnat, circuit suivant, <b>dans un autre ordre</b> : personne ne découvre toujours la piste en premier.'])}
${note('Mettez-vous d\'accord sur le nombre d\'essais : le jeu n\'en limite pas le compte.')}
<p>Un défi commencé peut attendre : il se reprend depuis le même écran. Les règles des deux classements et du tableau sont dans ((coupe|Championnats et tournois)).</p>` },

  { id: 'analyse', g: 'simu', t: 'Analyser un tour', m: ['analyse', 'anavir'], f: [['Où', 'après un chrono, ou par Analyser mon record']], i: [['analyse', 'Vert : tu gagnes. Rouge hachuré : tu perds.'], ['virage', 'Un virage de près : les deux trajectoires, les vitesses, le point de freinage.']], h: `
${dl([['Ton tour, Comparé à', 'Les deux tours comparés : ton record, ton dernier essai, un autre joueur ou le moniteur.'], ['La carte', 'Touche un virage pour l\'ouvrir.'], ['Retard cumulé', 'Quand la courbe monte, tu perds. Quand elle descend, tu gagnes.'], ['Vitesse', 'La tienne et celle de la référence, au même endroit.'], ['Glisser sur une courbe', 'Un point se déplace sur la carte, avec les chiffres exacts.'], ['Virage par virage', 'L\'écart et un conseil en une phrase pour chacun. Les plus coûteux sont signalés en haut.'], ['Travailler ce virage', 'Le même virage, en boucle, avec l\'élan. L\'écart s\'affiche à chaque passage.']])}
${note('Pour progresser vite : ouvre l\'analyse, travaille le virage le plus cher, puis refais un essai complet.')}` },

  { id: 'cent', g: 'simu', t: 'Cent temps à battre', m: ['cent'], f: [['Joueurs', '1'], ['Où', 'tous les circuits du chrono'], ['Se garde', 'ta place, circuit par circuit']], i: [['cent', 'Le prochain à battre roule devant toi, en fantôme.']], h: `
<p>Cent pilotes ont laissé un temps sur chaque circuit. Le dernier se promène, le premier est plus rapide qu'une médaille d'or. Les temps s'ajustent à ta voiture : une Puce et une monoplace ont chacune leur échelle.</p>
${ol(['Le pilote juste devant toi roule en fantôme.', 'Boucle un tour plus vite que lui : tu prends sa place, et le suivant sort des stands.', 'Dix tours par séance, et autant de séances que tu veux.'])}
${tab(['Rang atteint', 'Prime, une fois par circuit'], ECHELLE.map(([q, g]) => [q === 1 ? 'Premier' : `Dans les ${q}`, `${g.toLocaleString('fr-FR').replace(/\s/g, ' ')} ₣`]))}
<p>« Voitures sorties d'usine », sans exception. L'((chrono|entraîneur)) marche ici aussi.</p>` },

  { id: 'epoques', g: 'simu', t: 'À travers les époques', m: ['epoques'], f: [['Joueurs', '1, contre 7 pilotes'], ['Où', '24 circuits de Formule 1 et 24 légendes'], ['Durée', 'une course, ou les quatre à la suite']], i: [['epoques', '1912 : des talus, de la poussière et une image sépia.']], h: `
<p>Le même tracé, à quatre âges. Tout le monde a la voiture de l'année.</p>
${tab(['Année', 'Voiture', 'La piste', 'Ce qu\'il faut savoir'], ANS.map((a) => [a, racerById(EPOQUES[a].car).name, EPOQUES[a].pays, EPOQUES[a].regle]))}
${dl([['Les quatre à la suite', 'Quatre courses courtes et un classement : 10, 7, 5, 4, 3, 2, 1 points.'], ['Image d\'époque', 'Sépia, noir et blanc, puis cassette vidéo. Se coupe.'], ['Tes tours ici', 'Ton meilleur tour à chaque époque, sur le même circuit. L\'écart entre 1912 et 2026 vaut le détour.']])}` },

  { id: 'moments', g: 'simu', t: 'Moments de légende', m: ['moments'], f: [['Joueurs', '1'], ['Moments', String(MOMENTS.length)], ['Chacun', 'un objectif, et un exploit']], i: [['moments', 'La situation, l\'objectif, et l\'exploit pour les plus gourmands.']], h: `
<p>Des fins de course inventées, prises là où tout se joue : place, avance, pneus, essence et ciel sont imposés. Il n'y a rien à régler, il faut faire avec.</p>
<p>${MOMENTS.map((m) => m.titre).join(', ')}.</p>
${ul(['L\'<b>objectif</b> rapporte 2 500 ₣, l\'<b>exploit</b> autant, une seule fois chacun.', 'On peut recommencer aussitôt, autant de fois qu\'il faut.', 'Lis bien l\'histoire : elle dit toujours où est le piège.'])}` },

  { id: 'rallye', g: 'simu', t: 'Vrai rallye', m: ['rallye'], f: [['Joueurs', '1, contre 9 équipages'], ['Spéciales', '6, dans la même journée'], ['Se reprend', 'oui, entre deux spéciales']], i: [['assistance', 'Neuf minutes, trois pannes : il faut choisir.']], h: `
<p>Une seule voiture du matin au soir. Les temps des six spéciales s'ajoutent, et le plus court total gagne. On part seul, contre la montre.</p>
${tab(['Rallye', 'À quoi s\'attendre'], RALLYES.map((r) => [r.nom, r.txt]))}
<h3>Pendant la spéciale</h3>
${ul(['Le copilote annonce les virages. C\'est lui qu\'il faut écouter, pas l\'écran.', 'Trois pointages donnent ton écart avec le meilleur équipage déjà passé.', 'Ce que tu casses reste cassé : un pneu crevé, un moteur touché, un aileron plié.'])}
<h3>L'assistance</h3>
<p>Entre deux spéciales, le mécano a ${PARCS.map((q) => q[1]).join(', ').replace(/, (\d+)$/, ' puis $1')} minutes. Le train avant prend jusqu'à ${TRAVAUX.pg[1]} minutes de chaque côté, le moteur ${TRAVAUX.mo[1]}, la carrosserie ${TRAVAUX.ai[1]}, moins si c'est peu abîmé. Un quart de temps en plus si la pièce est cassée net.</p>
<p>Tu peux dépasser : chaque minute de retard coûte dix secondes au classement. Réparer un moteur vaut parfois ce prix.</p>
<h3>Les pneus</h3>
${tab(['Monte', 'Pour quoi faire'], Object.values(PNEUS).map((q) => [q[0], q[1]]))}
<p>Le mécano donne son avis, avec les écarts en secondes pour la spéciale suivante. Changer de pneus lui prend deux minutes. La spéciale d'après compte aussi : à toi de voir.</p>` },

  { id: 'fourche', g: 'simu', t: 'Court ou long ?', m: ['fourche'], f: [['Joueurs', '1, contre 5 à 11 rivaux'], ['Tours', '3, 4, 6 ou 8'], ['Armes', 'non']], i: [['fourche', 'La petite route coupe. Encore faut-il en ressortir.']], h: `
<p>Deux ou trois fois par tour, la route se sépare. La grande est large et sûre. La petite est plus courte, en terre, étroite, avec un rocher, une flaque ou un tremplin au milieu.</p>
${ul(['Bien prise, une bonne petite route fait gagner une à deux secondes. Ratée, elle en coûte bien plus. Et certaines ne valent pas le coup, même bien prises : à toi de trouver lesquelles.', 'Un panneau l\'annonce, avec son nom et ce qu\'il y a dessus. Sur la petite carte, elle est en pointillé orange.', 'Les autres choisissent aussi, à chaque passage, selon leur voiture et leur caractère.', 'À l\'arrivée, un tableau compare tes passages : grande route, petite route, temps moyen de chacune.'])}
<p>Les quatre circuits : ${fam('fourche')}.</p>
${note('Plus ta voiture est lente, plus la petite route paie. Une monoplace y perd presque toujours.')}` },

  { id: 'endurance', g: 'simu', t: 'Endurance et arrêts au stand', m: ['endu'], f: [['Joueurs', '1'], ['Durée', '5 à 50 tours, ou 24 minutes'], ['À gérer', 'pneus, essence, carrosserie, ciel']], i: [['stand', 'L\'arrêt est demandé : le panneau du haut règle ce que feront les mécaniciens.']], h: `
<p>L'usure et la consommation sont calées sur la durée choisie : il faut s'arrêter une ou deux fois, que la course fasse cinq tours ou cinquante.</p>
<h3>S'arrêter, pas à pas</h3>
${ol(['Appuie sur [[Stand]] ou {{B}} pendant le tour. Le bouton s\'allume et un panneau s\'ouvre en haut.', 'Règle l\'arrêt sur le panneau : <b>Pneus</b> ({{T}}), <b>Essence</b> ({{G}}), <b>Carrosserie</b> ({{H}}). Chaque appui passe au choix suivant. Le jeu a déjà choisi ce qu\'il ferait à ta place.', 'Continue à rouler. À l\'entrée des stands, en fin de tour, la voiture y va <b>toute seule</b> : tu n\'as rien à viser, ni à freiner.', 'Elle s\'arrête, les mécaniciens travaillent, elle repart. Tu reprends la main en sortie. Le panneau peut encore changer tant que les mécaniciens travaillent.'])}
<p>Tu as changé d'avis ? Un deuxième appui annule. Dans le dernier tour, le stand est fermé.</p>
<h3>Combien de temps ça coûte</h3>
${tab(['Travail', 'Temps immobile'], [['Un arrêt, quoi qu\'on fasse', '1,6 s'], ['Changer les pneus', '+ 2,6 s'], ['Le plein complet', '+ 6,5 s, moins si le réservoir n\'est pas vide'], ['Refaire toute la carrosserie', '+ 9 s, moins si elle est peu abîmée']])}
<p>Le panneau affiche le total. S'y ajoute la traversée des stands à vitesse limitée : mieux vaut un arrêt complet que deux petits.</p>
<h3>Quels pneus ?</h3>
${tab(['Pneu', 'Tenue', 'Durée', 'Quand'], [['Tendres', 'la meilleure', 'environ un quart de la course', 'Pour une fin de course ou un départ agressif.'], ['Médiums', 'normale', 'environ 40 %', 'Le choix sûr.'], ['Durs', 'un peu moindre', 'près des deux tiers', 'Pour un seul arrêt.'], ['Inter', 'bonne sur piste humide', '40 %', 'Pluie légère, piste qui sèche.'], ['Pluie', 'bonne sur piste trempée', '50 %', 'Grosse averse.']])}
${ul(['Au-delà de 70 % d\'usure, la tenue s\'effondre. N\'attends pas 100 %.', 'Les pneus Inter et Pluie fondent plus de deux fois plus vite sur une piste sèche.', 'Glisser et freiner fort usent davantage.'])}
<h3>L'essence</h3>
${ul(['Un plein fait un peu plus de la moitié de la course. Un réservoir léger rend la voiture plus vive.', 'Le boost consomme moitié plus.', 'Le panneau donne le nombre de tours possibles avec l\'essence choisie : vise ce qu\'il reste à courir, pas plus.', 'À sec, la voiture rampe au tiers de sa vitesse. Appelle le stand et rentre doucement.'])}
<h3>Les conseils à l'écran</h3>
<p>« Essence : rentre à ce tour », « Piste mouillée : passe en inter », « La piste sèche : repasse en pneus lisses », « Pneus à bout : rentre ». Le ciel annonce l'averse à venir : l'idéal est de s'arrêter juste quand elle arrive.</p>
<h3>Avant le départ</h3>
${dl([['Durée : 24 minutes', 'Un jour et une nuit complets, à raison d\'une minute par heure.'], ['Météo variable', 'Des averses, annoncées. Là se gagnent les courses.'], ['Essence au départ', 'Demi-plein : plus rapide, mais un arrêt plus tôt.']])}` },

  { id: 'cote', g: 'simu', t: 'Course de côte', m: ['cote'], f: [['Joueurs', '1 à 16, chacun son tour'], ['Essais', 'un seul en montée officielle'], ['Records', 'oui']], i: [['cote', 'Le Col des Fourches.']], h: `
<p>Du bas en haut, seul, une seule fois. Neuf autres sont déjà montés : leurs temps t'attendent au quart, à la moitié et aux trois quarts.</p>
${dl([['Officielle', 'Un seul passage. Quitter en route compte comme un abandon. L\'édition suivante aura d\'autres temps.'], ['Essai libre', 'Autant de fois que tu veux, sans classement. Pour apprendre la route.']])}
${tab(['Montagne', 'Arrivée', 'Le caractère'], [['La Côte des Vignes', '540 m', 'Goudron et murets. Pour apprendre.'], ['Le Raidillon des Bûcherons', '860 m', 'De la terre, des sapins et des ornières.'], ['Le Col des Fourches', '2 360 m', 'Onze épingles. Sec en bas, neige en haut.'], ['Le Volcan', '2 680 m', 'De la cendre noire qui glisse.'], ['La Montagne aux Nuages', '4 300 m', 'L\'air manque, et la fin est en terre.']])}
${ul(['Plus on monte, moins l\'air porte le moteur : il perd de sa force. Une voiture puissante garde de la marge.', 'La montée retient la voiture : freine plus tard que d\'habitude, et ne laisse jamais retomber la vitesse dans une épingle.', 'À plusieurs, chacun fait sa montée et entre dans le même classement que les neuf autres.'])}` },

  { id: 'descente', g: 'simu', t: 'Caisse à savon', m: ['descente'], f: [['Joueurs', '1, contre 3 à 7 caisses'], ['Où', 'les cinq montagnes de la ((cote|course de côte)), à l\'envers'], ['Records', 'oui, avec et sans coups de pied']], i: [['descente', 'Couché dans la ligne droite. Il faudra se relever avant le virage.']], h: `
<p>Du sommet à la vallée, sans moteur. La pente fait tout le travail, et tes mains tout le reste.</p>
${dl([['Accélérateur tenu', '<b>Couché.</b> L\'air passe au-dessus : tu files. Mais tu tournes mal.'], ['Accélérateur lâché', '<b>Assis.</b> Tu freines au vent, et la caisse tourne.'], ['Frein', 'Les talons par terre. Ça use les chaussures, pas la caisse.'], ['Boost', 'Un coup de pied par terre. Il ne sert qu\'à basse vitesse : au départ, à la sortie d\'une épingle, sur un replat.']])}
<h3>Le métier</h3>
${ul(['Relève-toi un peu <b>avant</b> le virage, pas dedans.', 'Chaque coup de frein se paie jusqu\'en bas : il n\'y a pas de moteur pour reprendre la vitesse perdue.', 'Dans la file, reste derrière un autre : il coupe le vent pour toi.'])}
${tab(['Caisse', 'Pour quoi'], CAISSES.map((c) => [c.name, c.blurb]))}` },

  { id: 'accel', g: 'simu', t: 'Accélération', m: ['accel'], f: [['Joueurs', '1, ou 2 dans À plusieurs'], ['Durée', 'une dizaine de secondes par duel'], ['Touche à part', '{{Espace}} ou bouton Vitesse']], i: [['accel', 'L\'aiguille est dans le vert : c\'est le moment de passer.']], h: `
<h3>Un passage, en quatre temps</h3>
${ol(['<b>Chauffer la gomme.</b> Garde l\'accélérateur jusqu\'à la zone verte de la jauge. Trop froide, elle patine ; trop chaude, elle fond.', '<b>Tenir le régime.</b> Devant le feu, joue de l\'accélérateur pour garder l\'aiguille dans le vert.', '<b>Partir.</b> Au feu vert, {{Espace}} ou [[Vitesse]] lâche l\'embrayage. Avant le vert, c\'est perdu.', '<b>Passer les vitesses.</b> Le même bouton, quand l\'aiguille entre dans le vert. Trop tôt, le moteur retombe ; trop tard, il s\'abîme.'])}
${dl([['Coupe, trois duels', 'Quart de finale, demi-finale, finale. Une défaite et c\'est fini.'], ['Essai, seul', 'Personne à côté. Pour apprendre, et pour ton record.'], ['Distance', '200 m, 300 m ou 400 m. Un record pour chacune.'], ['Boîte automatique', 'Les vitesses passent seules, un peu moins bien que toi quand tu les passes parfaitement.'], ['Nitro', 'Une seule bouteille, deux secondes. Attends la deuxième vitesse : avant, les roues patinent.']])}` },

  { id: 'adresse', g: 'simu', t: 'Adresse', m: ['adresse'], f: [['Joueurs', '1'], ['Parcours', '10'], ['Médailles', 'calculées pour chaque engin']], h: `
<p>Passe les portes dans l'ordre et arrête-toi dans les boîtes. Chaque cône couché ajoute deux secondes.</p>
${ul(['La porte à prendre est allumée, la suivante est déjà marquée. Une porte manquée ne compte pas : il faut y revenir.', 'Dans une boîte, l\'arrêt doit être complet, toute la voiture dedans, bien dans l\'axe.', 'Le tracé s\'agrandit pour un gros engin, et les médailles tiennent compte de l\'engin : un bus peut avoir l\'or.', 'La vue du dessus est la plus précise. {{Retour arrière}} ou ↺ recommence aussitôt.'])}
${tab(['Parcours', 'Le piège'], [['1. Pile à l\'heure', 'Cent mètres à fond, puis l\'arrêt dans la boîte.'], ['2. Le Slalom', 'Neuf cônes. Regarde deux portes plus loin.'], ['3. Trois demi-tours', 'Freine en braquant pour pivoter.'], ['4. Le Huit', 'Deux boucles, deux fois.'], ['5. La Porte étroite', 'Aligne-toi avant la porte, pas dedans.'], ['6. Trois places', 'Se garer, ressortir, trois fois.'], ['7. Le Créneau', 'Dépasse la place, puis recule en braquant.'], ['8. L\'Escargot', 'De plus en plus serré, arrêt au centre.'], ['9. Le Déménageur', 'Pousser un ballon jusque dans le but.'], ['10. L\'Examen', 'Un peu de tout.']])}` },

  { id: 'foot', g: 'sports', t: 'Football', m: ['foot'], f: [['Joueurs', '1 avec des robots, ou 2 à 4 dans À plusieurs'], ['Équipes', '1 à 3 voitures']], i: [['foot', 'Tout le terrain sous les yeux.']], h: `
<p>Un ballon de trois mètres cinquante, deux buts, aucune faute. À égalité à la fin du temps, le prochain but gagne.</p>
${dl([['Match en', '3 buts, 5 buts, ou jusqu\'à la fin du temps.'], ['Tout le terrain', 'La vue conseillée : tout se voit, comme sur une table.'], ['Les autres vues', 'Elles suivent ta voiture. Plus vivantes, mais on perd le ballon de vue.']])}
${ul(['Place-toi derrière le ballon, face au but, avant d\'accélérer.', 'Plus tu arrives vite, plus le ballon part fort : garde la nitro pour la frappe.', 'Les murs renvoient : joue la bande.', 'À trois contre trois, reste un peu en arrière quand un coéquipier attaque.'])}` },

  { id: 'hockey', g: 'sports', t: 'Hockey sur glace', m: ['hockey'], f: [['Joueurs', '1 avec des robots, ou 2 à 4 dans À plusieurs'], ['Équipes', '1 à 3 voitures']], i: [['hockey', 'Le palet est le point noir. Les cages sont aux deux bouts.']], h: `
<p>Les règles du ((foot|football)), mais sur une patinoire, avec un palet qui glisse sans fin.</p>
${ul(['La glace ne freine pas : lève le pied bien avant la bande.', 'Le palet repart des bandes presque aussi vite qu\'il arrive. Tirer contre le mur est souvent le bon chemin.', 'Un petit coup bien placé vaut mieux qu\'un grand coup de travers.', 'Reste entre le palet et ta cage : revenir prend du temps.'])}` },

  { id: 'tirs', g: 'sports', t: 'Tirs au but', m: ['tirs'], f: [['Joueurs', '1 à 16'], ['Partie', '3, 5 ou 8 frappes chacun'], ['Seul', 'contre un robot']], i: [['tirs', 'Le tireur prend son élan. Le gardien attend sur sa ligne.']], h: `
${ol(['Tu tires : prends de l\'élan, vise un coin, touche le ballon une seule fois.', 'Tu gardes : <b>accélère pour monter, freine pour descendre</b>. Gauche et droite marchent aussi.', 'Après le compte de frappes, celui qui a marqué le plus gagne. À égalité, on continue jusqu\'à ce que l\'un rate.'])}
${ul(['Le gardien robot regarde ton capot : change de coin au dernier moment.', 'Plus tu arrives vite, plus il a de mal, mais plus il est facile de tirer à côté.'])}` },

  { id: 'quilles', g: 'sports', t: 'Bowling', m: ['quilles'], f: [['Joueurs', '1 à 16, chacun son tour'], ['Partie', '3, 5 ou 10 carreaux']], i: [['quilles', 'La voiture, la boule et les quilles dans la même image.']], h: `
<p>Pousse la boule avec le capot, puis <b>freine avant la ligne</b>. Dépasser la ligne vaut zéro pour ce lancer.</p>
${ul(['Deux lancers par carreau. Tout abattre au premier, c\'est un abat : les deux lancers suivants comptent double. Tout abattre en deux, c\'est une réserve : le lancer suivant compte double.', 'Au dernier carreau, un abat ou une réserve donne des lancers en plus.', 'Vise un peu à côté de la quille de tête, pas en plein milieu.', 'Trop de biais, et la boule finit dans la rigole.', 'Un engin lourd pousse plus fort, mais s\'arrête moins bien.', 'La vue « Voiture et quilles » se rapproche quand la boule arrive au bout.'])}` },

  { id: 'petanque', g: 'sports', t: 'Pétanque', m: ['petanque'], f: [['Joueurs', '1 à 16, une équipe chacun'], ['Partie', '2, 3 ou 5 mènes'], ['Seul', 'contre un robot']], i: [['petanque', 'Le petit rond orange est le cochonnet. L\'anneau montre la voiture qui tient le point.']], h: `
<p>La boule, c'est ta voiture. Le but : s'arrêter le plus près possible du cochonnet.</p>
${ol(['Pars du rond, prends de la vitesse.', 'À la ligne blanche, le moteur se coupe tout seul. Il ne te reste que l\'élan, et un peu de volant.', 'L\'équipe la plus loin rejoue, jusqu\'à la dernière voiture. À plus de six, une voiture chacun.', 'À la fin de la mène, l\'équipe la plus proche marque un point par voiture mieux placée que la meilleure des autres.'])}
${ul(['L\'anneau autour du cochonnet montre la distance à battre, dans la couleur de l\'équipe qui tient le point.', 'Heurter une voiture bien placée pour prendre sa place est permis, et même conseillé.', 'Le cochonnet bouge si on le touche. Ça peut tout retourner.'])}` },

  { id: 'curling', g: 'sports', t: 'Curling', m: ['curling'], f: [['Joueurs', '1 à 16, une équipe chacun'], ['Partie', '2, 3 ou 5 manches'], ['Seul', 'contre un robot']], i: [['curling', 'La maison, au bout de cent mètres de glace.']], h: `
<p>Comme la ((petanque|pétanque)), sur de la glace, avec une cible peinte au sol : la maison.</p>
${ol(['Prends de la vitesse jusqu\'à la ligne rouge : le moteur se coupe.', 'Garde l\'accélérateur pour <b>balayer</b> : la glace fond un peu, la voiture va plus loin et plus droit.', 'Une voiture qui n\'atteint pas la ligne verte est retirée.', 'Seules comptent les voitures dans la maison, les plus proches du centre.'])}
${ul(['Mieux vaut un peu trop court : on peut balayer, on ne peut pas freiner.', 'Une voiture laissée devant la maison gêne tous les lancers suivants.'])}` },

  { id: 'golf', g: 'sports', t: 'Mini-golf', m: ['golf'], f: [['Joueurs', '1 à 16, chacun son tour'], ['Parcours', '3, 6 ou 9 trous'], ['Médailles', 'or, argent, bronze']], i: [['golf', 'Les pointillés montrent la direction. La jauge entoure la balle.']], h: `
${ol(['[[Gauche]] et [[Droite]] tournent autour de la balle pour viser. Un appui court règle finement.', 'Garde l\'accélérateur : la jauge se remplit autour de la balle. Lâche pour frapper.', 'Mal dosé ? Le frein annule la frappe.', 'La balle rentre si elle passe sur le trou sans aller trop vite.'])}
${dl([['Le sable', 'Il freine très fort.'], ['L\'eau', 'La balle revient d\'où elle vient, avec un coup de plus.'], ['Le moulin', 'Ses pales renvoient la balle. Attends le bon moment.'], ['Dix coups', 'C\'est le maximum sur un trou : on passe au suivant.']])}
<p>Le par de chaque trou est écrit en haut. Le rejouer moins bien ne coûte rien, le record reste.</p>` },

  { id: 'billard', g: 'sports', t: 'Billard', m: ['billard'], f: [['Joueurs', '1 à 8, chacun son tour'], ['Seul', 'contre un robot, ou contre toi-même'], ['Médailles', 'en solitaire']], i: [['billard', 'La ligne va jusqu\'à la bille touchée, puis montre où elle partira.']], h: `
<p>On vise et on dose comme au ((golf|mini-golf)). La ligne claire montre la course de la blanche, le petit cercle l'endroit du choc, et les gros points la direction que prendra la bille touchée.</p>
${dl([['Une bille rentrée', 'Un point, et tu rejoues.'], ['La noire', 'Deux points.'], ['La blanche dans une poche', 'Un point de moins, et la main passe.'], ['En solitaire', 'Vider la table en 16 coups vaut l\'or, 22 l\'argent, 32 le bronze.']])}
${ul(['Frappe doucement quand la poche est proche : la blanche reste bien placée pour la suite.', 'À la casse, vas-y franchement.'])}` },

  { id: 'flipper', g: 'sports', t: 'Flipper', m: ['flipper'], f: [['Joueurs', '1 à 16, chacun son tour'], ['Partie', '3 ou 5 billes'], ['Médailles', 'or, argent, bronze']], i: [['flipper', 'Les deux batteurs rouges sont les seuls à pouvoir te sauver.']], h: `
<p>La bille, c'est toi. [[Gauche]] et [[Droite]] lèvent les batteurs, et te poussent un peu de côté. L'accélérateur retient ta chute.</p>
${dl([['Les plots de couleur', '100 points le choc.'], ['Les côtés rouges au-dessus des batteurs', '50 points, et un grand coup de pied.'], ['Les six cibles jaunes des côtés', '500 points chacune. Toutes couchées, tout se met à valoir plus.'], ['Les trois couloirs du haut', '200 points chacun. Les trois allumés, tout vaut plus aussi.'], ['La multiplication', 'Jusqu\'à six fois. Elle repart de un à la bille suivante.']])}
${ul(['Lève un batteur au dernier moment, quand la voiture est au milieu de la lame.', 'Garder les deux batteurs levés, c\'est ouvrir la porte.', 'Une bille perdue tout de suite est rendue, une fois.'])}` },

  { id: 'tir', g: 'sports', t: 'Stand de tir', m: ['tir'], f: [['Joueurs', '1 à 16, chacun son tour'], ['Partie', '3 passages de 14 balles'], ['Médailles', 'or, argent, bronze']], i: [['tir', 'Rouge : on tire. Bleu : on ne tire pas.']], h: `
<p>Roule tout droit, les silhouettes se lèvent devant toi. Le tir part dans l'axe de la voiture : c'est en tournant qu'on vise.</p>
${tab(['Silhouette', 'Points'], [['Rouge', '100'], ['Dorée, elle se déplace', '300'], ['Bleue, un passant', '−200, touché ou bousculé'], ['Balle gardée en fin de passage', '10']])}
${ul(['Le tir automatique vise tout seul ce qui est devant : coupe-le dans les ((options|options)) si les passants te coûtent trop cher.', 'Lève le pied avant une dorée : elle vaut trois rouges.'])}` },

  { id: 'plusieurs', g: 'multi', t: 'À plusieurs, en même temps', m: ['multi'], f: [['Joueurs', '1 à 4 en Manches, 2 à 4 ailleurs, 2 en Accélération'], ['Matériel', 'un clavier, des manettes, ou un téléphone posé à plat']], i: [['partage', 'Course en écran partagé.'], ['manches', 'Manches à quatre : une seule caméra pour tous.'], ['aplat', 'Le téléphone posé à plat entre deux joueurs.']], h: `
<h3>Comment on s'installe</h3>
${dl([['Écran devant nous', 'Côte à côte devant un PC, une tablette ou une télé. Clavier et manettes, jusqu\'à quatre joueurs.'], ['Téléphone à plat', 'Posé sur la table, un joueur à chaque bout. L\'écran passe debout, et chacun a ses boutons et ses messages tournés vers lui. Deux joueurs, ou quatre au circuit électrique.'], ['Même écran', 'Une seule image, que tout le monde regarde.'], ['Écran partagé', 'Une vue par joueur. À deux, choisissez côte à côte ou l\'un au-dessus de l\'autre.']])}
<h3>Qui appuie sur quoi</h3>
${tab(['Commandes', 'Conduire', 'Nitro', 'Tir', 'Mine'], [['Flèches', '{{↑}} {{↓}} {{←}} {{→}}', '{{Maj droite}}', '{{Entrée}}', '{{!}}'], ['ZQSD', '{{Z}} {{S}} {{Q}} {{D}}', '{{Maj gauche}}', '{{Espace}}', '{{C}}'], ['IJKL', '{{I}} {{K}} {{J}} {{L}}', '{{U}}', '{{O}}', '{{Y}}'], ['Manettes 1 à 4', 'stick, gâchettes', 'X', 'A', 'B']])}
${note('Beaucoup de claviers ne lisent pas plus de quelques touches à la fois. À trois ou quatre, une manette évite les ratés.')}
<h3>Les six jeux</h3>
${dl([['Manches', 'Une seule caméra. Celui qui sort de l\'image perd la manche ; le dernier à l\'écran marque un point, et tout le monde repart côte à côte. Après trente secondes sans perdant, le cadre se resserre. Se joue aussi seul contre des robots.'], ['Course', 'Écran partagé, sur tous les circuits, avec jusqu\'à huit robots.'], ['Football, hockey', 'Les uns contre les autres, ou tous ensemble contre des robots. Le terrain se choisit : pelouse et ballon, ou glace et palet.'], ['Démolition', 'La dernière voiture qui roule gagne.'], ['Accélération', 'Deux couloirs, un feu. Le premier à deux passages gagnés.'], ['Circuit électrique', 'Un rail et un seul bouton chacun. À quatre sur le même téléphone, couché au milieu de la table : le tien est de ta couleur, devant toi. Voir ((elec|Circuit électrique)).']])}
<h3>Les réglages</h3>
${dl([['À armes égales', 'Toutes les voitures ont les mêmes performances : on choisit pour l\'allure. <b>Chacune sa force</b> garde leurs vraies différences.'], ['Robots en plus', 'Pour garnir la piste.'], ['Armes', 'La carrosserie seule, ou mitrailleuses et mines.'], ['La soirée', 'Les victoires de chacun se comptent d\'une partie à l\'autre.']])}` },

  { id: 'wifi', g: 'multi', t: 'Chacun son téléphone', m: ['wifi'], f: [['Joueurs', '2 à 16, chacun son écran'], ['Il faut', 'le même Wi-Fi, et l\'application Android sur au moins un téléphone'], ['Internet', 'jamais']], i: [['wifi', 'Le salon, chez celui qui ouvre : le code, et le dessin à flasher.'], ['wificourse', 'Même course, même instant, un écran chacun.']], h: `
<h3>Ouvrir, et rejoindre</h3>
${ol(['Celui qui a l\'application choisit [[Ouvrir la partie]]. Un code à quatre chiffres et une adresse s\'affichent.', 'Ceux qui ont l\'application choisissent [[Rejoindre]] : la partie apparaît toute seule dans la liste, il reste à taper le code.', 'Les autres flashent le dessin avec leur appareil photo, ou tapent l\'adresse dans un navigateur. Un iPhone, une tablette ou un ordinateur conviennent : le jeu leur est envoyé par le téléphone, sans rien installer.', 'Celui qui a ouvert règle le circuit, les tours, les robots, puis lance quand tout le monde est là.'])}
${note('Pas de Wi-Fi ? Active le partage de connexion d\'un téléphone, et que les autres s\'y relient. Les données mobiles peuvent rester coupées : rien ne passe par internet.')}
<h3>Pendant la course</h3>
${dl([['Pas de pause', 'Le menu s\'ouvre, mais la course continue. Quitter, c\'est abandonner ; on peut être de la suivante.'], ['Les voitures se touchent', 'Comme en vrai. Pas d\'armes ici : c\'est une course pure.'], ['À égalité', 'Chacun garde l\'allure de sa voiture, pas son avance. « Telles quelles » rend les vraies différences.'], ['L\'arrivée', 'Quarante-cinq secondes après le premier, le drapeau tombe pour tout le monde.'], ['La revanche', 'La grille s\'inverse : le dernier part devant.']])}
<h3>Si ça ne marche pas</h3>
${ul(['Tous les appareils doivent être sur le même réseau. Le Wi-Fi « invité » d\'une box empêche souvent les appareils de se voir.', 'Deux versions différentes du jeu ne se mélangent pas. Rejoindre par le navigateur règle la question : il reçoit la bonne.', 'La partie n\'apparaît pas dans la liste : tape l\'adresse, elle est écrite chez celui qui reçoit.'])}` },

  { id: 'tele', g: 'multi', t: 'Sur la télé', m: ['tele'], f: [['Joueurs', '1 à 4, chacun un téléphone en main'], ['Il faut', 'l\'application Android, et un écran']], i: [['tele', 'La télé montre le jeu, avec en bas les manettes reliées.'], ['manette', 'Le téléphone, pendant la course.']], h: `
<p>Le jeu entier passe en grand, et le téléphone devient une manette : croix et [[OK]] dans les menus, volant et pédales en course.</p>
<h3>Deux façons de faire</h3>
${dl([['Un écran relié au téléphone', 'Par un câble USB-C vers HDMI, ou par Smart View. C\'est le téléphone qui calcule l\'image, et il chauffe un peu plus. Avec Smart View, l\'image arrive en retard : le câble est bien meilleur.'], ['Le navigateur d\'une télé ou d\'un ordinateur', 'Tape l\'adresse affichée par le téléphone, puis choisis [[C\'est la télé]]. Un ordinateur branché sur la télé est le plus fluide ; le navigateur d\'une télé est souvent trop lent pour la 3D.']])}
<h3>À plusieurs</h3>
<p>Chaque téléphone de plus flashe le dessin en bas de la télé et choisit [[C\'est une manette]]. Dans ((plusieurs|Même écran)), les joueurs se règlent tout seuls : autant que de manettes, dans l'ordre d'arrivée, avec leurs noms.</p>
${ul(['Tous les modes se jouent ainsi, pas seulement les courses à plusieurs.', 'Le téléphone vibre aux chocs, et montre ta place, ton tour et ta nitro.', 'Tu joues avec ta propre partie : ton garage et tes records te suivent sur un écran relié. Dans un navigateur, c\'est la partie de ce navigateur.', 'Une vraie manette marche aussi, dans les menus comme en course.'])}` },

  { id: 'decathlon', g: 'multi', t: 'Décathlon', m: ['deca'], f: [['Joueurs', '1 à 16, chacun son tour'], ['Durée', '5, 7 ou 10 épreuves courtes'], ['Matériel', 'fourni, le même pour tous']], i: [['decathlon', 'L\'épreuve suivante, le barème, et le classement en cours.']], h: `
<p>Dix épreuves prises dans tout le jeu, à la suite, avec un seul classement. Seul contre des robots, ou en se passant le téléphone.</p>
${tab(['Épreuve', 'Engin', 'Pour mille points'], EPREUVES.filter((e) => FORMATS_D.dix[2].includes(e.id)).map((e) => [e.nom, racerById(e.car).name, lireE(e.id, e.or)]))}
${dl([['Les points', 'Mille points, c\'est une très belle performance. On peut faire mieux, et on peut faire zéro.'], ['Pentathlon', 'Cinq de ces épreuves, pour une demi-heure à quatre.'], ['Au hasard', 'Sept épreuves tirées au sort, dont le kart et le circuit électrique.'], ['Les vitesses', 'À l\'accélération, on les passe à la main. « Automatique » pour ceux qui n\'en veulent pas.'], ['S\'arrêter au milieu', '[[Plus tard]] garde la partie : elle reprend à l\'épreuve suivante, même le lendemain.']])}
<p>La maison garde le record de chaque épreuve, avec le nom de son auteur.</p>` },

  { id: 'coupe', g: 'multi', t: 'Championnats et tournois', m: ['coupe', 'round'], f: [['Joueurs', '1 à 16, chacun son tour'], ['Épreuves', 'treize, plus le chrono'], ['Se reprend', 'oui, à tout moment']], i: [['coupe', 'Le tableau, un tour après l\'autre. En rouge, le match à jouer.'], ['coupe2', 'La manche, les points, et le cumul.']], h: `
<p>La plupart des épreuves qui se jouent chacun son tour se jouent aussi en championnat ou en tournoi. On y entre par cette tuile, ou par la ligne <b>Formule</b> dans l'écran de chaque épreuve. Le ((chrono|contre-la-montre)) a les mêmes formules chez lui.</p>
${tab(['Épreuve', 'Championnat', 'Tournoi', 'Ce qui se compare'], [['Dérapage, bowling, stand de tir, flipper', 'oui', 'oui', 'le plus de points'], ['Course de côte, accélération, parcours d\'adresse', 'oui', 'oui', 'le plus petit temps'], ['Mini-golf', 'oui', 'oui', 'le moins de coups'], ['Tirs au but, pétanque, curling, billard, froussard', '', 'oui', 'une vraie partie, l\'un contre l\'autre']])}
<h3>L'ordre de passage</h3>
<p>Il est tiré au sort à chaque manche, et chacun ouvre à son tour : à quatre joueurs, en quatre manches, chacun passe une fois premier, une fois deuxième, une fois troisième et une fois dernier. En tournoi, les deux adversaires ouvrent la piste à tour de rôle. Quand le nombre de circuits est impair, c'est à celui qui mène d'ouvrir le dernier.</p>
<h3>Championnat : deux classements</h3>
${dl([['Aux points', 'Chaque manche en donne : 25 au premier, puis 18, 15, 12, 10, 8, 6 et 4. Au-delà de dix participants, un barème plus long part de 30 et descend jusqu\'à 1 pour le seizième. À égalité, le cumul départage.'], ['Au cumul', 'La somme de tous les temps, ou de tous les points de l\'épreuve. On peut gagner l\'un et perdre l\'autre.'], ['Un passage raté', 'Ne rapporte rien aux points. Au temps cumulé, il compte comme le plus mauvais temps de la manche, plus une pénalité : une minute au chrono et en côte, trente secondes à l\'adresse, dix à l\'accélération.']])}
<h3>Tournoi : un tableau</h3>
${ul(['Le tirage forme les matchs. Qui perd est éliminé.', 'Au chrono, le ((chrono|cumul)) met tous les circuits d\'un match en une seule course : le meilleur temps passe.', 'Un match se joue sur <b>tous les circuits choisis</b>, l\'un après l\'autre. Qui en gagne le plus passe. À égalité, le <b>temps cumulé</b> départage. S\'il est identique lui aussi, le match se rejoue.', '<b>Les mêmes à chaque tour</b> : une seule liste pour tout le tournoi. <b>D\'autres à chaque tour</b> : une liste pour les huitièmes, une pour les quarts, une pour les demies, une pour la finale, selon le nombre de joueurs. Elles peuvent être de longueurs différentes ; un tour laissé vide reprend la liste d\'avant.', 'L\'écran annonce le nombre de matchs et de passages : à huit sur trois circuits, 7 matchs et 42 passages ; à seize, 15 matchs et 90 passages. Pour aller plus vite, un seul circuit en quarts, puis trois en finale.', 'Compte impair : un joueur tiré au sort est <b>exempté</b> du premier tour.', 'Après le premier tour, il reste huit, quatre ou deux places. S\'il manque du monde, les <b>meilleurs perdants</b> sont repêchés.', 'Seul, tu entres dans un tableau de huit, contre sept pilotes artificiels. À plusieurs, ils peuvent compléter, sauf dans les parties l\'un contre l\'autre.', 'Un passage de tournoi ne se recommence pas.'])}
<p>[[Plus tard]] garde la partie en l'état, [[Reprendre]] la rouvre. Le résultat entre dans la ((ligue|ligue)).</p>` },

  { id: 'cap', g: 'multi', t: 'Cap ou pas cap', m: ['cap'], f: [['Joueurs', '2 à 16, chacun son tour'], ['Le mot', 'Tôle, Casse ou Ferraille']], i: [['cap', 'La barre est posée. Cap, ou pas cap ?']], h: `
${ol(['Le meneur choisit un défi parmi trois, ou compose le sien.', 'Il doit d\'abord le réussir : ce qu\'il fait devient la barre.', 'Chacun des autres fait au moins aussi bien, ou prend une lettre. [[Pas cap]] prend la lettre tout de suite.', 'Qui a toutes les lettres du mot est éliminé. Le dernier debout a gagné.'])}
<h3>Corser un défi</h3>
${dl(Object.values(CORSER).slice(1).map(([a, b]) => [a, `${b[0].toUpperCase()}${b.slice(1)}.`]))}
${ul(['Si le meneur rate son propre défi, personne ne prend rien et la main passe.', 'Propose ce que tu sais faire et que les autres ratent, pas ce qui est difficile pour tout le monde.'])}` },

  { id: 'nous', g: 'multi', t: 'Contre nous-mêmes', m: ['nous'], f: [['Joueurs', '2 à 16, chacun son tour'], ['Tours', '1 à 4 chacun'], ['En piste', 'jusqu\'à quinze doubles']], i: [['nous', 'Chaque double porte le nom et la couleur de son auteur.']], h: `
<p>Chacun boucle un tour, puis passe le volant. Mais son tour reste en piste : une vraie voiture, qui refait le même chemin au ralenti et gêne tous les suivants.</p>
${dl([['Toucher un double', 'Coûte deux secondes, et en rend une à son auteur.'], ['Rater son tour', 'Compte une minute de plus que le pire tour de la partie, et ne laisse pas de double.'], ['Le classement', 'Ton temps de roulage, plus tes contacts, moins ce que tes doubles ont rapporté.']])}
${ul(['Une trajectoire tordue gêne plus longtemps que la bonne. Mais elle coûte du temps.', 'On n\'est jamais premier à passer deux fois de suite : l\'ordre tourne.', 'Pour y jouer seul, avec des vies, vois ((soi|Contre soi-même)).'])}` },

  { id: 'ligue', g: 'multi', t: 'Ligue entre amis', m: ['ligue'], f: [['Profils', 'jusqu\'à vingt-quatre'], ['Se remplit', 'toute seule, à chaque partie à plusieurs']], i: [['ligue', 'Le classement de la saison, et la forme de chacun.']], h: `
<p>Des profils, et un classement qui dure. Chaque partie finie à deux vrais noms ou plus y entre toute seule, quel que soit le jeu.</p>
${dl([['Les points', 'Un par joueur battu, et un de plus pour le vainqueur. Gagner à huit rapporte donc plus que gagner à deux.'], ['Les profils', 'Tape un vrai nom avant de jouer, il s\'inscrit tout seul. « Joueur 2 » ne compte pas.'], ['Classement', 'De la saison ou de toujours, et jeu par jeu.'], ['Joueurs', 'Le face-à-face contre chacun, et le jeu où il est le plus fort.'], ['Palmarès', '[[Finir la saison]] range le podium et remet les points à zéro. Rien n\'est perdu.']])}
<p>Avant une partie, les noms de la ligue apparaissent sous les cases : un appui suffit pour les placer.</p>` },

  { id: 'ensemble', g: 'multi', t: 'Qui joue à combien', f: [['En un coup d\'œil', 'tous les jeux à plusieurs']], h: `
${tab(['Jeu', 'Joueurs', 'Comment', 'Où le trouver'], [['Manches', '1 à 4', 'en même temps, même écran', '((plusieurs|À plusieurs))'], ['Course', '2 à 4', 'en même temps, écran partagé', '((plusieurs|À plusieurs))'], ['Football, hockey', '2 à 4', 'en même temps', '((plusieurs|À plusieurs))'], ['Démolition', '2 à 4', 'en même temps', '((plusieurs|À plusieurs))'], ['Accélération', '2', 'en même temps, deux couloirs', '((plusieurs|À plusieurs))'], ['Circuit électrique', '2 à 4', 'en même temps, un bouton chacun', '((plusieurs|À plusieurs))'], ['Course, chacun son écran', '2 à 16', 'en même temps, sur le même Wi-Fi', '((wifi|Chacun son téléphone))'], ['Tous les jeux, sur la télé', '1 à 4', 'un téléphone chacun, en manette', '((tele|Sur la télé))'], ['Décathlon', '1 à 16', 'chacun son tour, dix épreuves', '((decathlon|Décathlon))'], ['Cap ou pas cap', '2 à 16', 'chacun son tour, un défi à égaler', '((cap|Cap ou pas cap))'], ['Contre nous-mêmes', '2 à 16', 'chacun son tour, au milieu des tours des autres', '((nous|Contre nous-mêmes))'], ['Chrono à tour de rôle', '1 à 16', 'chacun son tour', '((chrono|Chrono)), « Joueurs »'], ['Championnat ou tournoi chrono', '1 à 16', 'chacun son tour, plusieurs circuits', '((chrono|Chrono)), « Formule »'], ['Championnats et tournois', '1 à 16', 'chacun son tour, dans treize autres épreuves', '((coupe|Championnats et tournois))'], ['Course de côte', '1 à 16', 'chacun son tour', '((cote|Course de côte))'], ['Bowling', '1 à 16', 'chacun son tour', '((quilles|Bowling))'], ['Pétanque, curling', '1 à 16', 'une équipe chacun', '((petanque|Pétanque)), ((curling|Curling))'], ['Tirs au but', '1 à 16', 'un tireur, un gardien', '((tirs|Tirs au but))'], ['Billard', '1 à 8', 'chacun son tour', '((billard|Billard))'], ['Mini-golf, flipper, tir', '1 à 16', 'chacun son tour', '((golf|Mini-golf)), ((flipper|Flipper)), ((tir|Stand de tir))'], ['Le froussard', '1 à 16', 'chacun sa file', '((froussard|Le froussard))'], ['Dérapage', '1 à 16', 'chacun son tour', '((derive|Dérapage))'], ['Défi du jour', 'autant qu\'on veut', 'chacun sur son appareil, le même défi', '((defi|Défi du jour))']])}
<p>« Chacun son tour » marche partout, même avec un seul téléphone : on se le passe. « En même temps » demande un clavier, des manettes, un téléphone posé à plat, ou un téléphone chacun sur le même Wi-Fi. Sur un même écran, quatre est le maximum : au-delà, plus personne ne voit sa voiture.</p>
<p>Les résultats entrent tout seuls dans la ((ligue|ligue entre amis)). Tous les autres modes se jouent seul. Le jeu ne se joue pas par internet.</p>` },

  { id: 'monde', g: 'pays', t: 'La Côte de Fer', m: ['monde', 'lieu'], f: [['Joueurs', '1'], ['Routes', '35 km, sept régions'], ['Se perd', 'rien : la voiture ne se détruit pas']], i: [['ville', 'La ligne au sol mène à la destination choisie.'], ['pays', 'La carte. Les lieux jamais vus restent gris.']], h: `
<p>Tout le pays d'un seul tenant, sans chargement ni barrière. On y roule comme on veut.</p>
<h3>Les onglets, au départ</h3>
${dl([['Départ', 'Choisir la voiture, puis [[Prendre la route]]. Tu repars où tu t\'étais arrêté.'], ['Carte', 'Voir les lieux. Glisser, pincer ou molette pour bouger et zoomer. [[Partir d\'ici]] démarre à un lieu déjà vu.'], ['À trouver', 'Tout ce qui reste à découvrir, région par région.']])}
<h3>En route</h3>
${dl([['Entrer quelque part', 'Arrête-toi dans le cercle, au bord de la route, puis {{E}}, {{Entrée}} ou touche la plaque. En sortant, [[Reprendre la route]] te remet au même endroit.'], ['Ouvrir la carte', 'Touche la petite carte, ou mets en pause.'], ['M\'y guider', 'Trace la route au sol et sur la petite carte.'], ['Dépanneuse', 'T\'emmène aussitôt à un lieu déjà vu, pour 300 ₣.'], ['Tout, Missions, Circuits, Courses, Adresses', 'Filtrent la carte.']])}
<h3>Ce qu'on y trouve</h3>
${tab(['Quoi', 'Combien', 'Comment'], [['Missions', '48', 'Celles de la ((missions|carte des missions)), à leur vraie place.'], ['Circuits', '41', 'S\'arrêter devant pour y courir.'], ['Adresses', '10', 'Garage, occasions, ferrailleur, école, stade, bowling, adresse, bureau de dessin.'], ['Courses de route', '14', 'D\'un point à l\'autre, par le chemin de ton choix.'], ['Nains de jardin', '60', 'Ils scintillent quand tu passes près d\'eux.'], ['Voitures oubliées', '6', 'Dans des granges. Elles rejoignent ton garage.'], ['Radars', '20', 'Passe le plus vite possible : trois étoiles chacun.'], ['Tremplins', '14', 'Saute loin : trois étoiles.'], ['Virages à prendre en glisse', '8', 'Trois étoiles.']])}
<h3>Les gendarmes</h3><p>Certains radars en cachent. Sème-les, et tu touches une prime. Arrêté, tu paies 800 ₣ au moins, plus si tu étais très recherché.</p>
<h3>Le reste</h3><p>Un jour dure 24 minutes. En panne, la dépanneuse te remet sur la route pour 300 ₣ ; à l'eau, pour 150 ₣. Pendant une course de route, c'est gratuit.</p>` },

  { id: 'voyage', g: 'pays', t: 'Grand voyage', m: ['voyage', 'relais', 'etape'], f: [['Joueurs', '1, contre 4 rivaux'], ['Étapes', '4, 8 ou 12'], ['Se reprend', 'oui, à chaque relais']], i: [['relais', 'Un relais : deux routes, et quelqu\'un qui a une idée.'], ['etape', 'Une étape au coucher du soleil.']], h: `
<p>Une seule longue course à travers la Côte de Fer. Le temps, les bosses, la nitro et l'argent se gardent d'une étape à l'autre. Le plus petit temps total gagne.</p>
<h3>Au relais</h3>
${dl([['Les deux routes', 'Longueur, revêtement, radars et temps annoncé. La plus lente rapporte une <b>prime de détour</b>.'], ['Les pneus', 'Route, mixtes ou crampons. Le temps annoncé change avec eux : regarde-le bouger avant de choisir. Au désert, l\'écart dépasse vingt secondes.'], ['La rencontre', 'Quelqu\'un propose un marché pour l\'étape : ne pas casser des œufs, tenir un pari, porter une valise que les gendarmes cherchent. On peut refuser.'], ['L\'atelier', 'Réparer coûte 16 ₣ par point de carrosserie, remplir la nitro 180 ₣. Les pièces de 700 à 1 900 ₣ restent jusqu\'au bout du voyage.'], ['Le classement', 'Les temps et l\'état des quatre rivaux. Eux aussi choisissent leur route, et la parcourent vraiment.']])}
<h3>Sur la route</h3>
${ul(['Suis le tracé au sol. Les carrefours du trajet sont obligatoires : couper à travers champs ne sert à rien.', 'Rien ne se répare tout seul. Une bosse au premier jour se paie au dernier.', 'Pénalités : une panne coûte 40 secondes, une baignade 15, quitter une étape en route 45.', 'On part avec 1 500 ₣. La bourse ne suffit pas à tout : la carrosserie d\'abord.'])}` },

  { id: 'traversee', g: 'pays', t: 'La grande traversée', m: ['traversee', 'traverseefin'], f: [['Joueurs', '1'], ['Trajets', String(TRAVERSEES.length)], ['Niveaux', '3']], i: [['traversee', 'Un barrage, au loin. En haut, l\'écran dit de quel côté passer.']], h: `
<p>Le pays d'un bout à l'autre contre un compte à rebours. Chaque relais te redonne du temps ; entre deux, tu passes par où tu veux.</p>
${tab(['Trajet', 'Ce qui t\'attend'], TRAVERSEES.map((t) => [t.nom, t.txt]))}
<h3>Les secondes</h3>
${dl([['Frôler une voiture', `Vite, et sans la toucher : +${String(SEC.frole).replace('.', ',')} s en la doublant, +${SEC.face} s en la croisant de face.`], ['Semer les gendarmes', `+${SEC.seme} s.`], ['Se faire arrêter', `−${SEC.pris} s.`], ['Casser la voiture', `−${SEC.panne} s, le temps de la remorquer.`], ['Finir à l\'eau', `−${SEC.plouf} s.`], ['Arriver en avance au relais', 'On garde une partie de l\'avance, pas tout : inutile de tout gagner au début.']])}
<h3>Bien choisir</h3>
${ul(['Le temps donné dépend de ta voiture : une lente a plus de temps, une rapide moins. Prends celle que tu aimes.', 'Attention aux monoplaces : il y a du sable et de la terre. Coupe par la route, ou change d\'engin.', '<b>Vacances</b> laisse respirer. <b>Pressé</b> ajoute des barrages. <b>En retard</b> ne pardonne presque rien.', 'Aux barrages, l\'écran dit de quel côté passer.', 'L\'heure avance en route : on peut partir au jour et arriver de nuit.'])}` },

  { id: 'missions', g: 'pays', t: 'Missions', m: ['missions', 'mission'], f: [['Joueurs', '1'], ['Missions', '48, trois étoiles chacune'], ['Voiture', 'fournie']], i: [['missions', 'Sept régions, à ouvrir une par une.']], h: `
<p>Des missions d'une à trois minutes. Touche un lieu de la carte, lis les trois conditions, pars. Chaque condition remplie vaut une étoile, et elles peuvent se gagner en plusieurs fois.</p>
${tab(['Région', 'S\'ouvre avec le permis', 'ou avec'], [['Le Port', 'ouverte', ''], ['La Plaine des Circuits', 'circuit', '8 étoiles'], ['Les Grands Bois', 'terre', '8 étoiles'], ['Les Cimes', 'neige et pluie', '20 étoiles'], ['Les Hauts-Fourneaux', 'poids lourd', '20 étoiles'], ['Les Terres sans loi', 'de combat', '32 étoiles'], ['L\'île du Phare', 'super-licence', 'rien d\'autre']])}
${ul(['La voiture est fournie. La tienne est admise si son <b>indice</b> ne dépasse pas la limite affichée.', 'Pendant la mission, la pause rappelle les trois conditions.', 'Les primes vont dans la caisse du garage.', 'Pressé ? Le code <b>carte</b> ouvre tout.'])}` },

  { id: 'permis', g: 'pays', t: 'Permis', m: ['ecole', 'lecon'], f: [['Leçons', '34, moins d\'une minute chacune'], ['Permis', '6, et la super-licence']], i: [['permis', 'Chaque permis a son professeur, et ses manières.']], h: `
${tab(['Permis', 'On y apprend', 'Tout en or'], [['Ville', 'S\'arrêter, contourner, traverser', 'Compacte RS'], ['Circuit', 'Freiner droit, prendre la corde, doubler', 'GT Neuf'], ['Terre', 'Laisser glisser, sauter', 'Berlinette bleue'], ['Neige et pluie', 'Freiner sur la glace', 'Sept-Mille'], ['Poids lourd', 'Prendre large, manœuvrer', 'Premier Secours'], ['Combat', 'Tirer, percuter, disparaître', 'Baronne V8'], ['Super-licence', 'Il faut les six autres', 'Turbo 86']])}
${ul(['Une leçon réussie donne au moins le bronze. Toutes les leçons réussies donnent le permis, qui ouvre une région.', 'Tout en argent : une pièce pour ton garage. Tout en or : une voiture.', 'Aucun permis n\'est obligatoire : les étoiles ouvrent aussi les régions, sauf la dernière.'])}` },

  { id: 'contrats', g: 'pays', t: 'Contrats', m: ['contrats'], f: [['Contrats', '13'], ['Avancent', 'tout seuls, dans tous les modes']], h: `
<p>Une réussite dans un mode en ouvre un autre. Gagner en rallye attire l'œil d'une équipe d'endurance, gagner une démolition amène un essai en monoplace.</p>
${ul(['Un contrat fermé dit ce qu\'il faut faire pour l\'ouvrir.', 'Ouvert, il donne un ou plusieurs objectifs. Il suffit de jouer normalement : ils se cochent seuls.', 'À la fin : une prime, et une pièce ou une voiture pour ton garage.', 'La carrière compte aussi, mais elle ne reçoit rien : sa difficulté ne change pas.'])}` },

  { id: 'defi', g: 'pays', t: 'Défi du jour', m: ['defi'], f: [['Joueurs', '1, chacun sur son appareil'], ['Change', 'à minuit']], h: `<p>Une partie tirée au sort, la même pour tout le monde jusqu'à minuit. Autant d'essais que tu veux, le meilleur compte. Pour jouer à distance : même jour, même défi, et on compare les résultats. [[Garder]] la range dans ((formules|Mes formules)), pour la rejouer plus tard.</p>` },

  { id: 'fetes', g: 'pays', t: 'Courses de fête', m: ['fete'], f: [['Joueurs', '1'], ['Courses', '8, deux par fête'], ['À gagner', '4 chapeaux']], i: [['fetes', 'La glissade : du verglas, des guirlandes, et un bonnet sur chaque toit.']], h: `
<p>Quatre fêtes, deux courses chacune. Elles se courent toute l'année, avec leur décor.</p>
${tab(['Course', 'Fête', 'Le principe'], COURSES_FETE.map((c) => [c.nom, FETES[c.fete], c.t]))}
<h3>Les chapeaux</h3>
<p>Gagne les deux courses d'une fête, et son chapeau est à toi : ${Object.values(CHAPEAUX).map((c) => c.toLowerCase()).join(', ')}. Ta voiture le porte dans tous les modes. Il se change ou s'enlève en bas de l'écran des courses de fête.</p>
<h3>Les vrais jours de fête</h3>
<p>Au bon moment, tous les circuits se décorent, et toutes les voitures se coiffent.</p>
${dl(Object.entries(QUAND).map(([k, t]) => [FETES[k], t.charAt(0).toUpperCase() + t.slice(1) + '.']))}
<p>Tu n'aimes pas ? Options, Décor, Jours de fête, « Jamais ». Tu adores ? La même option garde une fête allumée toute l'année.</p>` },

  { id: 'garage', g: 'pays', t: 'Mon garage', m: ['garage', 'annonce', 'poste0', 'poste1', 'peinture', 'rouler'], f: [['Places', '12 voitures, 40 pièces en réserve'], ['Caisse', '6 000 ₣ au départ, puis tes primes']], i: [['garage', 'Chaque pièce affiche son usure et son effet avant l\'achat.'], ['occasions', 'Une annonce. Ce que dit le vendeur n\'engage que lui.']], h: `
<p>Les 39 engins sont prêtés partout. Le garage sert à avoir le sien, monté comme tu veux, et à s'en servir dans tous les modes.</p>
<h3>Les onglets</h3>
${dl([['Voitures', 'Les tiennes. [[Rouler]] propose les modes où l\'emmener. Vendre rapporte 80 % de sa cote ; démonter garde les pièces.'], ['Occasions', 'Six annonces par semaine, une de plus chaque jour.'], ['Ferrailleur', 'Trois épaves à retaper et dix pièces en vrac, renouvelées le lundi.'], ['Neuf', '<b>Complète</b>, prête à rouler, ou <b>Châssis nu</b>, moins cher, à garnir pièce par pièce.'], ['Réserve', 'Tes pièces démontées, à remonter ou à vendre.']])}
<h3>Acheter d'occasion sans se faire avoir</h3>
${ul(['L\'annonce peut mentir. [[Faire contrôler]] coûte 3 % du prix et montre le véritable état de chaque pièce.', 'Le vendeur louche ment souvent, la première main jamais.', '<b>Marchander</b> : propose un prix. Une offre raisonnable amène une contre-offre. Une offre insultante use sa patience deux fois plus vite, et il peut s\'en aller.', 'Le vendeur pressé et le vendeur louche descendent le plus bas. Le dur en affaires cède à peine, et se lasse au bout de deux essais.'])}
<h3>L'atelier</h3>
${dl([['Moteur, Roues, Freins, Aileron, Blindage, Nitro', 'Un choix de pièces par poste, avec le poids, le prix et l\'effet chiffré avant d\'acheter. Tous les moteurs vont sur tous les châssis.'], ['Refaire', 'Remet une pièce usée à neuf. [[Tout refaire]] s\'occupe de toutes.'], ['Indice', 'La force globale de la voiture. Les missions s\'en servent pour l\'admettre ou non.'], ['Peinture', 'Motifs, numéro, jantes, néon, plaque à ton nom, autocollants. Gratuit, sans effet sur la conduite.']])}
<h3>Et la carrière ?</h3><p>Ta voiture de carrière peut rouler dans les autres modes, et sa caisse peut être versée au garage. L'inverse n'existe pas : rien ne doit rendre la carrière plus facile.</p>` },

  { id: 'carnet', g: 'pays', t: 'Le carnet de bord', m: ['carnet'], f: [['Pour', 'les voitures de Mon garage'], ['Niveaux', '10'], ['Talents', '5, à choisir']], i: [['carnet', 'Kilomètres, victoires et talents de Josette.']], h: `
<p>Une voiture du garage prend de l'expérience en roulant, dans presque tous les modes. Les kilomètres comptent, puis l'arrivée, le podium, la victoire, les médailles, la pluie, la nuit, une course sans une égratignure, et chaque lieu nouveau.</p>
<p>Aux niveaux 2, 4, 6, 8 et 10, elle gagne un <b>talent</b>. Tu en choisis un sur deux, et c'est définitif :</p>
${tab(['Niveau', 'L\'un', 'Ou l\'autre'], TALENTS.map((t) => [String(t.n), ...t.c.map((q) => `<b>${q.nom}</b> : ${q.t}`)]))}
<p>Le carnet garde aussi ses souvenirs : première sortie, premières victoires, niveaux passés. Deux voitures identiques finissent donc différentes. On l'ouvre avec [[Carnet]], sous la voiture, dans ((garage|Mon garage)).</p>
<p>Vendue, la voiture part avec son carnet. La carrière n'en tient pas compte.</p>` },

  { id: 'trophees', g: 'pays', t: 'Trophées', m: ['trophees'], f: [['Succès', String(SUCCES.length)], ['Défis', '3 par circuit'], ['Avancent', 'tout seuls, dans tous les modes']], i: [['trophees', 'Les succès. La barre montre ce qu\'il reste à faire.']], h: `
${dl([['Succès', `Bronze, argent ou or : ${PRIMES.map((v) => v.toLocaleString('fr-FR').replace(/\s/g, ' ') + ' ₣').join(', ')}. Certains comptent les kilomètres, d'autres les victoires, les engins essayés ou les bêtises.`], ['Circuits', 'Trois défis sur chaque circuit, du plus facile au plus dur : un podium, une victoire à l\'envers, l\'or au chrono. Trois pastilles les montrent dans la liste des lieux.'], ['Récompenses', 'Six décorations pour la peinture : autocollants, jantes et un néon. Elles ne changent rien à la conduite.']])}
<p>Une partie jouée avec un ((codes|code)) actif ne compte pas. Tout est enregistré avec ((partie|ta partie)) : deux appareils mis en commun gardent le meilleur des deux.</p>` },

  { id: 'surprise', g: 'inventer', t: 'Surprends-moi', m: ['surprise'], f: [['Joueurs', '1']], h: `
<p>Le jeu tire tout au sort : but, lieu, engin, armes, ciel et règles.</p>
${dl([['Jouer', 'On y va.'], ['Une autre', 'Nouveau tirage.'], ['Modifier', 'Ouvre la partie dans la ((fabrique|Fabrique)), pour changer un détail.'], ['Garder', 'La range dans ((formules|Mes formules)), sous le nom que tu veux.']])}` },

  { id: 'fabrique', g: 'inventer', t: 'Fabrique de règles', m: ['fab'], f: [['Joueurs', '1'], ['Buts', '13'], ['Règles', '19, à cumuler']], h: `
<h3>Le but</h3>
${dl([['Course, Élimination, Dernier debout', 'Comme dans les modes du même nom.'], ['Chasse aux jetons', 'Le premier au compte gagne.'], ['Contre le sablier', 'Chaque porte rend un peu de temps. De moins en moins.'], ['Survie', 'Pas d\'arrivée. On compte combien de temps tu tiens.'], ['Tenir, Semer, Butin, Jouer la police', 'Les missions de la ((poursuite|Poursuite)).'], ['Livraison, Duel à la distance', 'Voir ((libre|Combat libre)).'], ['Contre soi-même', 'Voir ((soi|le mode)).']])}
<h3>Les règles</h3><p>Autant que tu veux. Celles qui n'ont pas de sens avec le but choisi se grisent.</p>
${dl([['La bombe', 'Quelqu\'un l\'a. Touche une autre voiture pour la lui passer.'], ['Rouler ou exploser', 'Trop lent, la mèche brûle.'], ['Ton fantôme te chasse', 'Il refait ton chemin, de plus en plus vite, et il mord.'], ['Il pleut des ennuis', 'Rochers, fûts et flaques d\'huile tombent devant toi.'], ['Nitro sans fin', 'Pour tout le monde.'], ['Tôle fine', 'Tout le monde part avec un tiers de sa carrosserie.'], ['Volant inversé', 'Gauche, c\'est droite.'], ['Nitro au mérite', 'Voir ((conduire|Bien conduire)).'], ['Bonus au sol', 'Réparations, nitro et munitions.'], ...Object.values(EXTRA).map((e) => [e[0], e[1]])])}
${dl([['Au hasard', 'Bat les cartes, sans quitter l\'écran.'], ['Garder', 'Range la formule dans ((formules|Mes formules)).']])}` },

  { id: 'formules', g: 'inventer', t: 'Mes formules', m: ['formules'], h: `<p>Les parties que tu as gardées avec [[Garder]], depuis ((surprise|Surprends-moi)), la ((fabrique|Fabrique)) ou le ((defi|Défi du jour)). [[Jouer]] les relance, [[Modifier]] les rouvre dans la Fabrique, [[Supprimer]] les efface.</p><p>Leur nom se change en le touchant. Chacune retient ton meilleur résultat. Elles voyagent avec le fichier de sauvegarde.</p>` },

  { id: 'circuits', g: 'inventer', t: 'Dessiner un circuit', m: ['atelier', 'editeur'], i: [['editeur', 'Un trèfle à trois croisements.']], h: `
${ol(['[[Dessiner un circuit]], puis trace une boucle d\'un seul geste, au doigt ou à la souris. Elle se ferme toute seule.', 'Règle la longueur, la route, le décor, les tremplins et les tunnels.', 'Donne-lui un nom, puis [[Enregistrer]].'])}
${dl([['Court, Moyen, Grand', 'Court : vu du dessus et nerveux, idéal pour le combat. Grand : comme les circuits de Grand Prix.'], ['Croisements', 'Sur un circuit court, le trait peut se couper jusqu\'à trois fois. Touche un croisement pour changer : pont, l\'autre route dessus, passage à niveau.'], ['Au hasard', 'Le jeu dessine pour toi.'], ['Effacer', 'Recommence le tracé.']])}
<p>Le circuit apparaît ensuite dans la famille « Mes circuits » de presque tous les modes, avec records et fantômes.</p>
${note('Si le tracé est refusé, il est trop serré ou se touche lui-même : fais des boucles plus larges.')}` },

  { id: 'trajet', g: 'inventer', t: 'Ton trajet devient un circuit', m: ['trajet', 'trajetvue'], f: [['Fichiers', 'GPX, TCX, KML, GeoJSON'], ['Longueurs', 'trois au choix, et la taille réelle quand c\'est possible'], ['Vie privée', 'rien ne quitte l\'appareil']], i: [['trajet', 'En pointillé, la vraie balade. En dessous, le circuit.']], h: `
<p>Une sortie à vélo, une randonnée, la route du travail : si un téléphone ou une montre l'a enregistrée, tu peux courir dessus.</p>
${ol(['Dans ton application (Strava, Garmin Connect, Komoot, Visorando…), ouvre la sortie, puis <b>Exporter en GPX</b>.', 'Dans le jeu : [[Inventer]], [[Ton trajet, ton circuit]], puis [[Choisir un fichier]].', 'Choisis la longueur du tour, la largeur, le décor et le sens. Puis [[Enregistrer]].'])}
${dl([['La boucle', 'Si tu reviens à ton départ, elle est gardée. Sinon, le retour passe à côté de l\'aller.'], ['Les croisements', 'Le jeu démêle le tracé et écarte les morceaux trop proches.'], ['Retoucher', 'Ouvre le tracé dans ((circuits|l\'éditeur)), avec tes routes en pointillé dessous.'], ['Pas de fichier ?', '[[Essayer avec un exemple]], ou colle une liste de positions, une par ligne.']])}
<p>Le circuit rejoint ensuite « Mes circuits », pour tous les modes.</p>
${note('Le fichier est lu sur ton appareil et n\'est envoyé nulle part. Le jeu n\'en garde que la forme, sans les positions.')}` },

  { id: 'options', g: 'reglages', t: 'Options', m: ['options'], i: [['soleil', 'Affichage plein soleil.']], h: `
<h3>Lire l'écran</h3>
${dl([['Affichage plein soleil', 'Image éclaircie, textes blancs sur fond noir, boutons pleins. Pour jouer dehors.'], ['Couleurs', 'Normales, ou deux jeux pour les daltoniens : rouge et vert, ou bleu et jaune.'], ['Opacité des infos', 'Plus ou moins transparentes pendant la course.'], ['Graphismes', '<b>Automatiques</b> s\'adapte à l\'appareil. Si ça saccade ou si le téléphone chauffe, passe en <b>Légers</b>.'], ['Trajectoire conseillée', 'Une ligne au sol, verte où l\'on accélère, rouge où il faut freiner.'], ['Afficher les fantômes', 'En chrono.'], ['Noms des adversaires', 'Au-dessus de leur voiture.']])}
<h3>Boutons et vibrations</h3>
${dl([['Taille des touches', 'Toutes à la fois.'], ['Touches pour gaucher', 'Échange les deux côtés.'], ['Placer les boutons un par un', 'Fais glisser chaque bouton où tu veux, puis − et + pour sa taille. Écran couché et écran debout ont chacun leur disposition. [[D\'usine]] remet tout en place.'], ['Vibrations', '<b>Jamais</b>, <b>Chocs seulement</b>, ou <b>Elles renseignent</b>.'], ['Sentir', 'Essaie chaque signal : la voiture glisse (frémissement), tour en avance (deux coups secs), tour en retard (une note longue), police proche (un cœur qui bat de plus en plus vite).']])}
<h3>Décor</h3>
${dl([['Saison des circuits', 'Celle du calendrier : neige en hiver, arbres en fleur au printemps, feuilles rousses en automne. Ou toujours la même, ou aucune. C\'est du décor : l\'adhérence et les records ne changent pas. Au désert et sous les tropiques, rien ne bouge.'], ['Jours de fête', 'À leur date, jamais, ou toujours la même. Voir ((fetes|Courses de fête)).']])}
<h3>Conduire</h3>
${dl([['Difficulté', '<b>Détendue</b>, <b>Normale</b> ou <b>Coriace</b>. Elle vaut pour tout le jeu : force des adversaires, dégâts reçus, aide au volant.'], ['Nitro', 'Se recharge seule, ou ((conduire|se gagne en pilotant)).'], ['Tir automatique', 'Au doigt, toujours ou jamais.'], ['Accélération automatique', 'Au téléphone, la voiture accélère seule. Il reste à tourner et à freiner.'], ['Conduite à un pouce', 'Au téléphone, couché ou debout. Voir ((commandes|Les commandes)).'], ['Copilote', 'Annonce les virages : jamais, en rallye ou partout.'], ['Le copilote parle', 'À voix haute, en plus des flèches.']])}
<h3>Caméra et son</h3>
<p>Une caméra par famille : circuits courts, grands circuits, football, bowling, accélération, autres sports, jeux de table. Elle change aussi quand tu appuies sur le bouton caméra en course. La musique et les bruitages ont chacun leur volume.</p>` },

  { id: 'progression', g: 'reglages', t: 'Progression', m: ['hist'], i: [['progression', 'Chaque point est un essai. Un drapeau marque un record.']], h: `
<p>Chaque essai terminé est gardé avec sa date : chrono, Grand Prix, endurance, carrière, côte, dérapage, accélération, adresse. Choisis un lieu, puis un engin : la courbe montre tes temps, tes records un par un, et le temps gagné depuis le premier essai.</p>
<p>On y arrive par [[Progression]] à l'accueil, ou [[Ma progression]] après une course.</p>` },

  { id: 'partie', g: 'reglages', t: 'Ma partie : sauvegarder', m: ['files'], h: `
<p>Le jeu enregistre tout seul sur l'appareil. Le fichier sert à changer d'appareil, ou à garder une copie.</p>
${ol(['Sur le téléphone : [[Ma partie]], puis [[Enregistrer dans un fichier]].', 'Envoie ce fichier sur le PC, par mail, câble ou nuage.', 'Sur le PC : [[Ma partie]], puis [[Charger un fichier]]. Et l\'inverse au retour.'])}
<p>Dedans : carrière, primes, garage, améliorations, championnats, voyage en cours, records et fantômes, formules, circuits dessinés, découvertes de la Côte de Fer.</p>
${note('Vider les données du navigateur, ou désinstaller l\'application, efface la partie. Enregistre un fichier avant.')}` },

  { id: 'codes', g: 'reglages', t: 'Codes', m: ['codes'], h: `
<p>Tape un mot dans l'écran [[Codes]], ou directement au clavier dans n'importe quel menu. Majuscules et accents ne comptent pas.</p>
${tab(['Code', 'Effet'], CODES.map((c) => [`<code>${c.mot}</code>`, `<b>${c.nom}.</b> ${c.dit}${c.k ? ' <i>Carrière.</i>' : ''}`]), 'cod')}
<p>Les effets comme <code>nitro</code> restent allumés jusqu'à ce que tu retapes le mot, ou <code>normal</code>. Ils sont coupés en chrono, en qualifications, à l'adresse, au dérapage, en accélération, en côte, dans les leçons et à plusieurs : les records y restent vrais.</p>` },

  { id: 'vehicules', g: 'annexes', t: 'Les engins et leur pouvoir', h: `
<p>Les ${ALL.filter((c) => c.cls !== 'kart').length} engins roulent partout, et les quatre karts entre eux. Le <b>pouvoir</b> est l'arme spéciale de l'engin, si tu choisis « Pouvoir du véhicule ».</p>
${tab(['Famille', 'Engins, et leur pouvoir'], Object.keys(CLASSES).filter((k) => ALL.some((c) => c.cls === k)).map((k) => [CLASSES[k].name, ALL.filter((c) => c.cls === k).map((c) => `${c.name} <i>(${ARMS[powerOf(c)].name.toLowerCase()})</i>`).join(', ')]))}
<h3>Lequel choisir ?</h3>
${ul(['<b>Bitume rapide</b> : monoplaces et voitures d\'endurance. Plus elles vont vite, plus elles collent à la route.', '<b>Terre et neige</b> : le rallye. La motoneige et la dameuse, si c\'est vraiment de la neige.', '<b>Partout, sauf dans les virages</b> : l\'aéroglisseur. Aucun sol ne le ralentit, aucun ne le retient.', '<b>Dunes</b> : le rallye-raid.', '<b>Démolition et quilles</b> : les camions, le bus, la Taureau 57.', '<b>Petits passages</b> : la moto, la Puce, la Compacte RS.'])}` },

  { id: 'lieux', g: 'annexes', t: 'Tous les lieux', h: `
${tab(['Famille', 'Circuits'], ['ferraille', 'dur', 'arene', 'quartier', 'f1', 'legende', 'rallye', 'raid', 'cote', 'mini', 'kart', 'fourche', 'elec', 'piege', 'jouet'].map((k) => [CATS[k], fam(k)]).concat([['Réservés à leur jeu', fam('jeu')]]))}` },

  { id: 'questions', g: 'annexes', t: 'Une question ?', h: `
${dl([['Ça saccade, ou le téléphone chauffe', 'Options, Graphismes, [[Légers]]. Moins de voitures au départ aide aussi.'], ['Je ne vois rien dehors', 'Options, [[Affichage plein soleil]], et la luminosité du téléphone au maximum.'], ['C\'est trop dur', 'Options, Difficulté, [[Détendue]]. Puis « Tranquille » dans les réglages du mode.'], ['C\'est trop facile', 'L\'inverse, et la nitro au mérite.'], ['Je pars toujours en tête-à-queue', 'Lâche les gaz avant de tourner, et le frein dès que la voiture tourne.'], ['Je n\'ai plus d\'argent en carrière', 'La Petite série se gagne avec une voiture à 35 %. Au pire, le code <code>money</code>.'], ['La voiture n\'avance plus en endurance', 'Panne sèche. Appelle le stand, et rentre doucement.'], ['Le stand ne répond pas', 'C\'est le dernier tour : il est fermé. Ou bien l\'entrée est déjà passée, et l\'arrêt se fera au tour suivant.'], ['Un bouton est grisé', 'Il manque de l\'argent, de la place, ou ça n\'a pas de sens avec les autres réglages.'], ['Où sont passées mes améliorations ?', 'En chrono, choisis « Avec mes améliorations ». En carrière, elles restent sur l\'ancienne voiture quand tu en changes.'], ['Le copilote ne parle pas', 'Sur PC, le navigateur doit avoir une voix française. Sur Android, c\'est la synthèse vocale du téléphone.'], ['La manette ne marche pas', 'Appuie sur un de ses boutons, jeu ouvert : le navigateur attend ce geste pour la voir.'], ['Les téléphones ne se voient pas', 'Même Wi-Fi pour tous, et pas celui des invités. Sinon, le partage de connexion d\'un téléphone suffit. Les détails sont dans ((wifi|Chacun son téléphone)).'], ['Sur la télé, l\'image est en retard', 'C\'est la liaison sans fil. Un câble USB-C vers HDMI la supprime.'], ['Pourquoi le jeu demande-t-il le réseau ?', 'Pour relier les téléphones entre eux, et rien d\'autre. Il ne contacte aucun serveur, et se joue entièrement en mode avion.'], ['Android refuse d\'installer la mise à jour', 'Elle doit venir du même endroit que la première. Enregistre ta partie dans un fichier avant de désinstaller quoi que ce soit.']])}` },
];
// dans le tableau de l'accueil, chaque mode renvoie à son chapitre
{ const c = CHAPITRES.find((q) => q.id === 'demarrer'); for (const f of FAMILLES) c.h = c.h.replace(`@${f.id}@`, f.modes.map((m) => { const k = CHAPITRES.find((q) => q.m?.includes(image(m.a))); return k ? `((${k.id}|${m.nom}))` : m.nom; }).join(', ') + '.'); }
export const chapitre = (id) => CHAPITRES.find((c) => c.id === id);
export const chapitreDe = (ecran) => CHAPITRES.find((c) => c.m?.includes(ecran))?.id || null;
// met en forme les trois signes ; `lien` fabrique le renvoi vers un autre chapitre
export const mettre = (h, lien = (id, t) => `<a href="#${id}">${t}</a>`) => h.replace(/\[\[(.+?)\]\]/g, '<span class="bt">$1</span>').replace(/\{\{(.+?)\}\}/g, '<kbd>$1</kbd>').replace(/\(\(([a-z0-9]+)\|(.+?)\)\)/g, (_, id, t) => lien(id, t));
const plat = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const texte = (c) => mettre(`${c.t}. ${(c.f || []).map((q) => q.join(' ')).join('. ')} ${c.h}`, (_, t) => t).replace(/<\/(dt|th)>/g, ' : ').replace(/<\/(p|li|dd|td|h3)>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
// cherche des mots : le titre pèse plus que le texte. Rend [{ c, extrait }].
export function chercher(q) {
  const M = plat(q).split(/[^a-z0-9]+/).filter((m) => m.length > 1); if (!M.length) return []; return CHAPITRES.map((c) => { const t = plat(c.t), x = texte(c), p = plat(x); let n = 0; for (const m of M) { if (!p.includes(m)) return null; n += (t.includes(m) ? 50 : 0) + Math.min(9, p.split(m).length - 1); } const i = p.indexOf(M[0], t.length > 0 && !t.includes(M[0]) ? 0 : c.t.length), a = i > 50 ? x.indexOf(' ', i - 50) + 1 : 0; return { c, n, extrait: `${a ? '… ' : ''}${x.slice(a, x.lastIndexOf(' ', a + 130))} …` }; }).filter(Boolean).sort((a, b) => b.n - a.n);
}
