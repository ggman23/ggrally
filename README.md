# Ferraille Royale

Jeu de course vu de dessus, en 3D, dans l'esprit des jeux d'arcade armés des années 90 : une carrière de combat, des poursuites avec la police, des Grands Prix, du rallye, du contre-la-montre, de l'endurance, de la démolition, dix sports en voiture (football, hockey, pétanque, mini-golf, billard…), un garage où l'on monte sa voiture pièce par pièce, une carte de missions, une école de pilotage, un pays entier à parcourir librement, et un atelier pour inventer ses règles et ses circuits. Jouable au clavier sur PC et avec des touches tactiles sur téléphone. Jeu original : univers, pilotes, voitures, musiques et images sont propres au projet et générés par le code.

![Course à Port-Rouille](docs/course.jpg)

## Jouer

**Sans rien installer** : télécharge `dist/ferraille-royale.html` et ouvre-le dans Chrome, Edge ou Firefox. Tout le jeu tient dans ce fichier, connexion inutile.

**Sur Android** : installe `dist/ferraille-royale.apk` (Android 8 ou plus récent). L'application n'utilise pas Internet. Une nouvelle version s'installe par-dessus l'ancienne et garde la partie.

**Depuis le code** (PC et téléphone sur le même Wi-Fi) :

```bash
npm start
```

L'adresse à ouvrir sur le PC et celle à taper sur le téléphone s'affichent dans le terminal.

## Aide

L'aide complète explique chaque mode, chaque bouton, les arrêts au stand, les chronos et les parties à plusieurs. Elle existe sous trois formes, tirées du même texte (`js/data/aide.js`) :

- dans le jeu : le bouton « Aide » de l'accueil, et le « ? » des autres écrans, qui ouvre le bon chapitre ;
- `docs/aide.html` : une page avec recherche, à ouvrir dans un navigateur ;
- `docs/aide.pdf` : la même, à lire ou à imprimer.

![L'aide dans le jeu](docs/aide-jeu.jpg)

## Modes

| Mode | Principe |
|---|---|
| Carrière | Combat de rue armé, billets, garage, 15 rivaux et un duel final |
| La filière | Du karting à la monoplace, à l'endurance ou au rallye, sans armes : dix échelons, des écuries qui appellent, une cote et trois titres mondiaux |
| Gendarmerie | Huit grades, des enquêtes à six suspects, cinq sortes de services, et une brigade à équiper |
| Visite guidée | Neuf gestes, deux courses et une pièce à choisir : dix minutes pour qui n'a jamais joué |
| La vraie Ferraille Royale | Trente voitures sautent en parachute sur la Côte de Fer, sans arme ; des caisses à fouiller, un colis qui tombe du ciel, et un cercle de rouille qui se referme |
| Cavale en ville | La police aux trousses dans une vraie ville : une planque, trois sacs, ou tenir ; les façades et les ponts cachent vraiment la voiture |
| Les vraies villes | Neuf communes de France et cinquante et une grandes villes du monde rue par rue, avec leur relief, d'après OpenStreetMap : promenade, « Trouve la rue », trajets et tournées |
| La Côte de Fer | Tout le pays en roue libre : 35 km de routes, sept régions, et les missions, les circuits et les bonnes adresses au bord de la route |
| Missions et permis | Une carte illustrée, 48 missions à trois étoiles, sept permis à passer et treize contrats qui relient tous les modes |
| Poursuite | Tenir le temps demandé, semer la police, livrer un butin, ou jouer la police. Cinq niveaux de recherche, sur circuit ou dans un quartier ouvert |
| Élimination | Le dernier sort, à chaque tour ou toutes les quelques secondes |
| Combat libre | Une course armée, un duel à la distance ou une livraison, avec n'importe quel engin sur n'importe quel circuit |
| Grand Prix | Course pure, sans armes, sur circuit, dans les rues de 60 villes, sur 37 grands cols, 14 vraies routes de course et 5 courses de côte, avec ou sans qualifications. Pilotage seul : ni essence ni usure |
| Championnat | Saison 2026, légendes, rallye, raid, circuits courts, capitales, communes, grands cols ou côtes, avec points et améliorations |
| Vraies routes de course | L'île de Man, la Targa Florio, Ouninpohja, Fafe, El Cóndor, Sisteron, le Mont-Dore, Turckheim : tout le tour ou par morceaux |
| Circuits disparus | Reims, Rouen, l'ancien Spa, Le Mans sans ses chicanes, Montjuïc, l'anneau de Monza et le grand tracé de dix kilomètres |
| Rallycross | Lohéac, moitié goudron, moitié terre, avec un tour joker obligatoire |
| Tour de France automobile | Circuits, cols et villes enchaînés, un seul classement au temps. Quatre parcours, de 7 à 15 étapes |
| Saisons d'époque | L'endurance de 1970, le rallye de 1986, la Formule 1 de 1988, avec seulement les voitures de l'année |
| Le grand raid | Dix étapes dans le désert. Ce qui casse reste cassé jusqu'au bivouac |
| Trophée sur glace | Six vraies stations, des voitures à clous, et du lest pour ceux qui montent sur le podium |
| Revoir | Tous les essais d'un contre-la-montre, ou toutes les voitures d'une course, rejoués ensemble : écarts en direct, courbes, temps de chacun virage par virage, cinq caméras |
| Biathlon | Rouler, s'arrêter au pas de tir, toucher cinq cibles, repartir, puis la poursuite si on veut : 2 ou 4 tirs, une cible manquée coûte une balle de pioche, une minute ou un tour d'anneau. Contre des pilotes, ou au contre-la-montre de 1 à 16 joueurs |
| Contre-la-montre | 1 à 100 tours, fantôme du meilleur tour et de la meilleure course, analyse virage par virage, 1 à 16 joueurs à tour de rôle, trois conduites (arcade, simulation, simulation avec dégâts), des portes à passer en option, les deux sens, records séparés, championnat à deux classements (points et temps cumulé), tournoi à élimination, et des monuments de 30, 50 ou 96 circuits en plusieurs soirs |
| Championnats et tournois | Quinze autres épreuves chacun son tour : dérapage, côte, accélération, adresse, bowling, golf, tir, flipper, casse-briques, et tournois de tirs au but, pétanque, curling, billard, froussard |
| Cent temps à battre | Sur chaque circuit, une échelle de cent temps ajustée à ta voiture. Le prochain à battre roule devant toi |
| À travers les époques | Le même circuit en 1912, 1936, 1986 et 2026, chacun avec sa piste, sa voiture et son image |
| Moments de légende | Dix-huit fins de course, prises là où tout se joue. Un objectif, et un exploit |
| Une voiture, un exploit | Un défi tiré de l'histoire de chacune des 92 vraies voitures et motos, et ce qui s'est passé pour de vrai |
| Vrai rallye | Six spéciales dans la journée, une seule voiture, et un mécano qui n'a que quelques minutes |
| Court ou long ? | Des circuits où la route se sépare : la grande, sûre, ou la petite, plus courte et mal pavée |
| Caisse à savon | Les cinq montagnes à l'envers, sans moteur. Couché on file, assis on tourne |
| L'avalanche | La même pente sous la neige, et la moitié qui se décroche derrière toi |
| Ta voiture en jouet | Une course à ressort sur le sol de ton garage, entre les boulons et l'aspirateur-robot |
| La grande traversée | Le pays d'un bout à l'autre contre un compte à rebours, avec circulation, gendarmes et barrages |
| Courses de fête | Halloween, Noël, 1er avril, feux d'artifice : huit courses, quatre chapeaux à gagner |
| Contre soi-même | Chaque tour bouclé reste en piste : ta propre voiture, bien solide, refait ton chemin en boucle. Trois vies |
| Endurance | Météo changeante, pneus, essence et arrêts aux stands. Une ou deux catégories en piste, chacune son classement |
| Course de côte | Cinq montagnes, du bas en haut, un seul passage. Neuf temps déjà affichés à battre |
| Grands cols | 37 vraies routes, en montée et en descente : pente, altitude, freins qui chauffent, ravins. Cinq grands tours |
| Grand voyage | Une seule longue course en 4, 8 ou 12 étapes, contre quatre pilotes. Temps, carrosserie, nitro et argent se gardent d'un relais à l'autre |
| Démolition | Aucun sens de circulation : le dernier qui roule a gagné |
| Adresse | Dix parcours au chronomètre, médailles calculées pour chaque engin |
| Football | De 1 contre 1 à 3 contre 3, avec un ballon de 3,50 m. Vue de tout le terrain, ou caméra qui suit la voiture |
| Hockey sur glace | Le football sur une patinoire, avec un palet qui ne s'arrête jamais |
| Tirs au but | Un tireur, un gardien, cinq frappes chacun. Contre un robot ou de 2 à 4 joueurs |
| Bowling | On pousse la boule au pare-chocs, 1 à 16 joueurs. La vue montre la voiture, la boule et les quilles, puis se rapproche quand la boule arrive |
| Pétanque, curling | La boule, ou la pierre, c'est la voiture : on prend son élan, le moteur se coupe à la ligne, le plus près marque |
| Mini-golf, billard | On vise, on dose, on lâche : la voiture sert de club ou de queue. Neuf trous, ou dix billes |
| Casse-briques | Ta voiture sert de raquette : dix murs d'épaves, des lots qui tombent, une presse qui descend |
| Course sur papier | Au tour par tour sur du papier quadrillé, de 1 à 16 sur un seul téléphone : l'élan ne change que d'un carreau à chaque coup |
| Flipper | La bille, c'est toi : deux batteurs, quatre plots, six cibles et un multiplicateur |
| Stand de tir | Trois passages, quatorze balles à chaque fois, et des passants à épargner |
| Le jeu du froussard | Foncer vers le bout du quai et freiner le plus tard possible, sans tomber à l'eau |
| Dérapage | Des points selon l'angle, la vitesse et le mur frôlé, virage par virage, 1 à 16 joueurs |
| Record de vitesse | Un lac salé, dix kilomètres tout droit, une voiture à préparer, et la moyenne de deux passages |
| Accélération | Une ligne droite, un départ au feu, des vitesses à passer au bon moment. Dix secondes par duel |
| À plusieurs | Deux à quatre joueurs en même temps : même écran, écran partagé, ou téléphone posé à plat entre deux joueurs |
| Monde miniature | Six circuits sur une table de cuisine, un bureau ou un établi. Au bord, il n'y a pas toujours de barrière |
| Défi du jour | Une partie tirée au sort, la même toute la journée |
| Surprends-moi | Le hasard choisit tout. Si la partie plaît, on la garde et on la rejoue |
| Fabrique | But, lieu, engin, armes, police, trafic, météo et règles spéciales, au choix |
| Mes circuits | Un circuit dessiné au doigt ou à la souris, utilisable dans les autres modes |

![Monaco](docs/monaco.jpg)
![Raid dans les dunes](docs/dunes.jpg)
![Poursuite de nuit](docs/poursuite.jpg)
![Football, tout le terrain](docs/foot.jpg)
![Quilles, de la voiture au triangle](docs/quilles.jpg)
![Un bus scolaire à Monza](docs/bus-monza.jpg)

L'accueil range ces modes en sept familles (Arcade, Simulation, Vraies courses, Sports, À plusieurs, Aventure, Inventer), chacune avec son écran illustré, et garde les quatre derniers modes joués sous la main.

![Les sports](docs/famille.jpg)

## Salle d'arcade

| Mode | Principe |
|---|---|
| Karts | Des caisses à objets en travers de la piste, dix objets, et une coupe de quatre courses |
| Circuit électrique | Un rail, un seul bouton. Trop de courant dans le virage, et la voiture sort. À quatre sur un même téléphone |
| Grand parcours piégé | Seize voitures, trois manches : une course dans les pièges, un plancher qui s'effondre, un grand balai |
| Peinture au sol | Chacun laisse sa couleur derrière lui. La plus grande surface gagne |
| Tenir la zone | Un cercle qui change de place, et des points tant qu'on est dedans |
| Le drapeau | Aller le prendre, le ramener, et défendre le sien |
| Un engin par tour | La ligne d'arrivée change la voiture de tout le monde |
| Radars | Les vitesses s'additionnent : le total décide, pas l'ordre d'arrivée |
| À toi le monstre | Conduire le Broyeur, Mille-Tonnes ou Goliath, la meute aux trousses |
| Les trois monstres | L'un après l'autre, avec une seule voiture et sans réparation |

![Le plancher qui s'en va](docs/dalles.jpg)

La Fabrique de règles gagne dix règles : aimants, voitures attachées, sans freins, nuit noire, savonnette, toutes les tailles, auto-tamponneuses, chaises tournantes, crescendo et bords électriques. Elles n'entrent dans le défi du jour qu'à partir du 14 janvier 2027.

## Sports

![Pétanque : l'anneau montre la distance à battre](docs/petanque.jpg)
![Mini-golf : le moulin du cinquième trou](docs/golf.jpg)

Chaque sport se joue seul (contre un robot, ou pour une médaille) et jusqu'à seize en se passant le téléphone (huit au billard). Les règles sont dans `js/sports.js`, les terrains dans `js/data/sports.js`, le dessin dans `js/render/sports.js`.

- Pétanque et curling : une couleur par équipe, un anneau au sol à la distance de la meilleure voiture ; au curling, garder l'accélérateur balaie la glace.
- Mini-golf et billard : la ligne en pointillés montre la course de la balle, et au billard la direction de la bille touchée.
- Flipper : il se joue avec les deux seules touches de direction.

## La Côte de Fer

La carte des missions est devenue un vrai pays : une ville, des bois, des montagnes enneigées, des usines, un désert, une plaine et l'île du phare, d'un seul tenant, sans barrière ni chargement.

- **Au bord de la route** : les 48 missions, 41 circuits et 10 adresses (garage, occasions, ferrailleur, école, stade, bowling…). On s'arrête dans le cercle et on entre, puis « Reprendre la route » ramène au même endroit
- **14 courses de route** : d'un point à l'autre, par le chemin qu'on veut, contre deux à quatre adversaires
- **À trouver** : 60 nains de jardin, 6 voitures oubliées dans des granges, qui rejoignent le garage, 20 radars, 14 tremplins et 8 virages à prendre en glisse, à trois étoiles chacun
- **Guidage** : toucher la petite carte ouvre la grande. Y toucher un lieu trace la route au sol et sur la petite carte. Une dépanneuse y emmène aussi, contre 300 ₣
- **Circulation et gendarmes** : certains radars en cachent. Les semer rapporte, se faire contrôler coûte. Pas de casse : en panne ou à l'eau, la dépanneuse passe
- **Le jour tourne** en 24 minutes, avec la nuit, les fenêtres allumées, la neige sur les Cimes et la poussière du désert

![En ville, avec le guidage](docs/pays-ville.jpg)
![Les Cimes](docs/pays-cimes.jpg)
![Le Port, la nuit](docs/pays-nuit.jpg)
![Une course dans les bois](docs/pays-course.jpg)
![La carte du pays](docs/pays-carte.jpg)

## Les vraies villes

Neuf communes et cinquante et une grandes villes à l'échelle, reconstituées à partir d'OpenStreetMap : les rues à leur nom, les bâtiments sur leur vrai contour, l'eau, les voies ferrées, les bois et les lieux connus, et les collines avec leurs vraies pentes. Chaque ville garde à part les rues parcourues, les records et la place de la voiture.

| Ville | Code postal | Bâtiments | Noms de rue | Rues et chemins | |
|---|---|---|---|---|---|
| Vaires-sur-Marne | 77360 | 5 151 | 130 | 90 km | La gare, le bourg, et les deux rives de la Marne |
| Meudon-la-Forêt | 92360 | 783 | 83 | 83 km | Les grands ensembles, les pavillons et la forêt autour |
| Saint-Jean-de-Monts | 85160 | 13 418 | 439 | 325 km | Le remblai, la plage, les pins, les campings et le marais |
| Notre-Dame-de-Monts | 85690 | 5 399 | 263 | 162 km | Les dunes, la forêt, les campings et le marais breton |
| Calonne-Ricouart | 62470 | 5 937 | 97 | 74 km | Les corons, la Clarence et les terrils |
| Auchel | 62260 | 9 083 | 211 | 99 km | Les cités minières au pied du grand terril |
| Le Mans | 72000 | 22 086 | 1 276 | 590 km | La vieille ville, la gare, et tout le circuit des 24 Heures jusqu'à Arnage et Mulsanne |
| Moncé-en-Belin | 72230 | 3 529 | 125 | 115 km | Le bourg, les hameaux et les sapins, près du Mans |
| Monchy-Cayeux | 62134 | 1 436 | 38 | 58 km | Le village, la Ternoise, et les voisins Anvin et Fleury |

- **Se promener** : le nom de la rue s'affiche sur une plaque, il est aussi peint au sol et posé aux carrefours. Chaque nouvelle rue rapporte 150 ₣ et se colorie sur le plan
- **Trouve la rue** : 3, 5 ou 10 rues à rejoindre, avec une boussole ou de mémoire. Se faire montrer le chemin coûte 30 secondes
- **Trajets** : trois ou quatre courses d'une adresse à l'autre, seul ou contre trois adversaires, et des tournées propres à chaque ville (les écoles, le facteur, les clochers, le lait, le grand tour)
- **Plan** : recherche d'une rue ou d'un lieu (école, plage, camping…) malgré les accents oubliés ou une faute de frappe, guidage au sol qui respecte les sens uniques, dépose immédiate
- **Heure** : celle du téléphone par défaut, avec la circulation et le ciel au choix

**Les grandes villes du monde** : Paris, Londres, New York, Amsterdam, Rome, Berlin, Madrid, Lisbonne, Bruxelles, Vienne, Prague, Athènes, Budapest, Copenhague, Stockholm, Dublin, Varsovie, Washington, Ottawa, Mexico, Buenos Aires, Tokyo, Séoul, Pékin, New Delhi, Singapour, Canberra, Le Caire, Rabat et Dakar ; Marseille, Lyon, Toulouse, Nice, Nantes, Barcelone, Porto, Milan, Turin, Naples, Hambourg, Munich, Moscou, Monaco, Oslo, Chicago, Los Angeles, Houston, Philadelphie et Dallas ; et San Francisco. Chacune montre son centre, quelques kilomètres de côté, avec trois ou quatre épreuves et ses monuments connus (357 silhouettes, `js/data/reperes.js`, `js/render/monuments.js`). Le relevé se charge à l'ouverture de la ville (`js/data/capitales.js`, `tools/monde.mjs`).

Ce qui est propre à certaines villes :

- **Les campings** de Saint-Jean et de Notre-Dame-de-Monts : une soixantaine, avec leur portique, leurs allées, leurs mobil-homes, leurs tentes et leurs piscines. On les cherche par leur nom et on roule dedans
- **Passer d'une carte à l'autre** : Saint-Jean-de-Monts et Notre-Dame-de-Monts se touchent, Auchel et Calonne-Ricouart aussi, et Le Mans rejoint Moncé-en-Belin. On suit la route, la carte change après la limite, et le guidage continue
- **Le Mans** : le circuit des 24 Heures est à sa vraie place, moitié piste fermée, moitié routes ouvertes, avec le nom de chaque virage. On en fait le tour au milieu de la circulation
- **Auchel** et **Calonne-Ricouart** : les terrils ont leur vraie forme, d'après les altitudes de l'IGN, et se grimpent en voiture. Le plus haut, à Auchel, fait 81 mètres
- **Saint-Jean-de-Monts** : la mer est basse. On roule sur la plage et sur la jetée. La carte couvre le bourg, le front de mer, les campings et le début du marais, pas toute la commune
- **San Francisco** : le Golden Gate se traverse en entier, à plus de 60 mètres au-dessus de l'eau, et la caméra s'y baisse pour montrer la baie (`js/render/panorama.js`). Lombard Street a ses lacets, et les rues de Russian Hill font décoller la voiture
- **Meudon-la-Forêt** : c'est un quartier de Meudon. La carte prend le sud de la commune, jusqu'au bois
- **Monchy-Cayeux** : le relevé va jusqu'à Anvin et Fleury, les villages voisins

**Le relief** : une hauteur de sol tous les 25 mètres, et le niveau de chaque plan d'eau (`js/relief.js`, `tools/relief.py`, `tools/relief.mjs`). Les rues sont lissées le long de leur axe, les ponts tendus d'une rive à l'autre, les quais et les talus tenus par des murs. La pente freine ou pousse la voiture, et une bosse prise vite la fait décoller, sauf en simulation.

Les hauteurs des bâtiments viennent de la BD TOPO de l'IGN, ou sont estimées quand elle n'en donne pas. Les couleurs, les fenêtres, les formes de toit et la place d'une bonne part des mobil-homes et des tentes sont inventées. `tools/villes.py` fabrique les fichiers de `js/data/villes/` à partir des relevés ; les épreuves de chaque ville sont dans `js/data/ville.js`.

![Le choix de la ville](docs/villes.jpg)
![Paris](docs/villeparis.jpg)
![La plage de Saint-Jean-de-Monts](docs/villeplage.jpg)
![Sur le terril d'Auchel](docs/villeterril.jpg)
![Dans Vaires-sur-Marne](docs/vaires.jpg)
![Le plan de la ville](docs/vaires-plan.jpg)

## Chrono

- **Analyse du tour** : après un essai, ou depuis le record. La carte du circuit se colore, vert où tu gagnes, rouge hachuré où tu perds. Chaque virage a son écart, sa trajectoire, ses vitesses, son point de freinage et un conseil en une phrase
- **Le moniteur** : un pilote artificiel dans la même voiture, sur le même circuit. Il sert de référence quand tu n'as pas encore de record, et son fantôme peut rouler avec toi
- **Travailler ce virage** : le même virage en boucle, avec l'élan, l'écart à chaque passage et ton meilleur
- **En piste** : trois secteurs, l'écart annoncé à la sortie de chaque virage, la petite carte qui se colore derrière toi. Tout se coupe
- **Contre soi-même** : tes anciens tours roulent dans ton sens, à contresens ou dans les deux. Un temps maximum par tour, une vie rendue tous les cinq tours, une version sans fin

- **Bats le vrai temps** : 24 chronos qui ont vraiment été faits (Dumas au Nürburgring, Schumacher à Magny-Cours, Verstappen à Suzuka, Loeb à Pikes Peak), dans la même voiture, avec le fantôme du pilote. L'adhérence est réglée voiture par voiture pour que le chrono d'époque soit à la portée d'un très bon tour
- **La plus rapide ici ?** : toutes les voitures classées sur le circuit de ton choix
- **Voitures d'un championnat** : la même partout, un engin par circuit (même au milieu d'un cumul, sans s'arrêter), ou un lot où chacune ne sert qu'une fois

![Biathlon : le pas de tir](docs/biathlon.jpg)

![Revoir tout le monde](docs/revue.jpg)
![Bats le vrai temps](docs/vrai.jpg)
![Une voiture, une seule fois](docs/lot.jpg)
![Analyse du tour](docs/analyse.jpg)
![Un virage de près](docs/virage.jpg)
![Contre soi-même](docs/contre-soi.jpg)

## Piste vivante

Trois réglages, séparés, dans le Grand Prix, l'endurance, le championnat, la Fabrique et les parties libres. Sans y toucher, les courses restent celles d'avant.

- **Heure** : celle du lieu, le jour qui se lève, le jour qui tombe, ou un jour et une nuit complets. Le soleil tourne, les phares et les réverbères s'allument. L'endurance propose 24 heures en 24 minutes environ
- **Ciel** : averses qui vont et viennent, brume, ou tempête. La tempête dépend du lieu : orage, blizzard ou sable. La trajectoire sèche avant le reste, et la prochaine averse est annoncée
- **Piste qui s'use** : la gomme se dépose sur la trajectoire, la terre et la neige se creusent
- **Piste vivante** : en plus de l'usure, des obstacles tombent, la chaussée s'effondre, une cuve fuit, les raccourcis s'ouvrent et se ferment, un train traverse. Tout est annoncé avant, il reste toujours un passage, et les adversaires y sont soumis aussi
- **Carrière** : un interrupteur au-dessus des courses. Éteint, rien ne change. Allumé, la prime de place monte de 30 %
- **Championnat** : une option tire des conditions différentes à chaque manche, affichées d'avance

![Le train de Bois-Brûlé](docs/piste-train.jpg)
![Tempête de sable](docs/piste-tempete.jpg)
![Blizzard, la nuit](docs/piste-blizzard.jpg)

## Ponts, tunnels et carrefours

- **Six circuits** : Le Huit (un carrefour), Le Viaduc (un pont, un tunnel), L'Échangeur (deux ponts), Les Galeries (deux tunnels), La Mine (un carrefour, un tunnel), Le Nœud (deux ponts, un carrefour). Dans tous les modes, dans les deux sens
- **Deux étages** : on se bat dessus et dessous sans se toucher. Balles, missiles, fumée et explosions restent à leur niveau. Quand tu passes sous un pont, il s'efface au-dessus de ta voiture
- **Tunnels** : il n'y pleut pas et la route y est sèche, le son résonne, et la police ne voit pas dedans depuis dehors. Monaco a retrouvé le sien
- **Carrefours** : les deux routes se coupent pour de bon, personne n'a la priorité. Prendre la mauvaise branche ramène en piste, sans gagner de temps
- **Éditeur** : le trait d'un circuit court peut se couper jusqu'à trois fois, et on peut percer deux tunnels. Toucher un croisement le change : pont, l'autre route dessus, passage à niveau
- **Copilote et petite carte** : ils annoncent et dessinent ponts, tunnels et carrefours

![Le pont de l'Échangeur](docs/pont-echangeur.jpg)
![Course de bus au carrefour](docs/carrefour-bus.jpg)
![Un tunnel des Galeries](docs/tunnel-galeries.jpg)
![Un trèfle dans l'éditeur](docs/editeur-ponts.jpg)

## Missions et permis

- **Missions** : 48 missions d'une à trois minutes, dans sept régions. Livrer des pizzas sans choc, semer la police, doubler six voitures à moto, faire rouler un bus trop vite pour s'arrêter… Chacune donne jusqu'à trois étoiles et une prime. La voiture est fournie, celle du garage est admise sous un certain indice
- **Permis** : ville, circuit, terre, neige, poids lourd, combat, puis la super-licence. 34 leçons courtes, à médailles. Un permis ouvre une région ; tout en argent, il rapporte une pièce ; tout en or, une voiture
- **Régions** : le permis n'est jamais obligatoire, un total d'étoiles ouvre aussi la région. Seule l'île du Phare demande la super-licence
- **Contrats** : une réussite dans un mode en ouvre un autre. Gagner en rallye donne un volant à La Sarthe, gagner une démolition amène un essai en monoplace. Ils avancent tout seuls, dans tous les modes, carrière comprise
- **Livraison** : colis ordinaire, fragile (chaque choc abîme le contenu) ou illégal (la police s'en mêle)
- **Duel à la distance** : un contre un, l'avance fait fondre la jauge de l'autre

Rien de ce qui était ouvert avant n'est fermé, et la difficulté de la carrière ne change pas.

![La carte des missions](docs/missions.jpg)
![Une mission](docs/mission.jpg)
![L'école](docs/permis.jpg)

## Garage

« Mon garage », sur l'écran d'accueil, sert à tous les modes. Il se paie avec les primes gagnées en course, en démolition, en poursuite ou à l'adresse. Les 39 engins restent prêtés partout : le garage sert à avoir le sien.

- **Occasions** : six annonces par semaine et un arrivage par jour. Le prix se marchande, six caractères de vendeurs, et l'annonce peut mentir. Un contrôle payant montre l'état réel
- **Ferrailleur** : trois épaves à retaper et dix pièces en vrac, renouvelées le lundi
- **Neuf** : l'engin complet, ou un châssis nu à garnir
- **Atelier** : moteur, roues, freins, aileron, blindage, nitro et tôlerie. Chaque pièce a son poids, son usure et un effet chiffré avant l'achat. Tous les moteurs vont sur tous les châssis
- **Peinture** : 13 motifs, numéro, jantes, néon, plaque à ton nom, six autocollants à placer. Gratuit, sans effet sur la conduite, et ouvert à la voiture de carrière
- **Carrière** : sa voiture roule dans les autres modes, et sa caisse peut être versée au garage. Rien ne va du garage vers la carrière, dont la difficulté ne change pas

![Mon garage](docs/mon-garage.jpg)
![Occasions](docs/occasions.jpg)

## Le pilotage paie

- **Accélération** : le gaz chauffe la gomme, le régime se tient dans le vert, puis « Vitesse » lâche l'embrayage au feu vert. Partir avant, c'est perdu. Le même bouton passe chaque rapport : le plus près possible de la zone verte. 200, 300 ou 400 mètres, en coupe de trois duels ou seul, avec boîte manuelle ou automatique
- **Dérapage** : on freine en braquant, puis on tient la glisse aux gaz. L'angle, la vitesse et le mur frôlé rapportent, le multiplicateur monte avec la durée et les enchaînements d'un côté à l'autre. Frotter réduit le multiplicateur, cogner fait tout perdre. Trois étoiles par virage et une médaille pour le total
- **Course de côte** : les Vignes, les Bûcherons, les Fourches, le Volcan et les Nuages. La montée officielle ne se rejoue pas, et la suivante est une autre édition, avec d'autres temps. L'essai libre sert à apprendre la route. L'air se raréfie en altitude et le moteur perd de sa force
- **Nitro au mérite** : en option, la bouteille ne se recharge plus seule. Glisse tenue, aspiration, virage propre, frôlement et beau saut la remplissent. Les réglages d'usine ne changent pas

![Accélération, vitesse passée au bon moment](docs/accel.jpg)
![Course de côte, le Col des Fourches](docs/cote.jpg)
![Dérapage de nuit](docs/derapage.jpg)

## À plusieurs

Une tuile de l'accueil, six jeux, et trois façons de s'installer.

- **Manches** : une seule caméra vue de dessus. Celui qui sort de l'image perd la manche, la dernière voiture à l'écran marque un point, et tout le monde repart côte à côte. Au bout de trente secondes sans perdant, le cadre se resserre
- **Course** : écran partagé en deux, trois ou quatre, sur tous les circuits, avec ou sans robots, avec ou sans armes. Deux joueurs choisissent côte à côte ou l'un au-dessus de l'autre
- **Circuit électrique** : deux à quatre joueurs, un seul bouton chacun. Au téléphone, il se pose couché au milieu de la table, avec un gros bouton dans chaque coin.
- **Football**, **Démolition** et **Accélération** : tout le terrain sur un seul écran, ou une vue chacun
- **Téléphone à plat** : l'écran passe debout et chaque bout reçoit ses boutons. La vue et les messages de celui d'en face sont retournés
- **Commandes** : flèches, ZQSD, IJKL et jusqu'à quatre manettes, au choix pour chaque joueur
- **À armes égales** : mêmes performances quelle que soit la carrosserie, ou chacune sa force
- **La soirée** : les victoires se comptent d'une partie à l'autre

![Course en écran partagé](docs/partage.jpg)
![Manches à quatre sur le même écran](docs/manches.jpg)

<img src="docs/aplat.jpg" width="270" alt="Football, téléphone posé à plat entre deux joueurs">

## Entre amis

- **Décathlon** : dix épreuves courtes prises dans tout le jeu (accélération, bowling, slalom, tir, dérapage, penaltys, créneau en bus, mini-golf, cavale, côte), un seul classement, matériel fourni. Seul contre des robots, ou de 2 à 16. Aussi en cinq ou sept épreuves.
- **Cap ou pas cap** : un joueur choisit un défi et le réussit, les autres font aussi bien ou prennent une lettre.
- **Contre nous-mêmes** : les tours de chacun restent en piste, au ralenti, et gênent les suivants.
- **Ligue entre amis** : profils, saisons, palmarès, face-à-face. Chaque partie à plusieurs y entre toute seule.
- **Chacun son téléphone** : de 2 à 16 sur le même Wi-Fi, un écran chacun. Celui qui a l'application ouvre la partie ; les autres la rejoignent par l'application, ou flashent un code et reçoivent le jeu dans leur navigateur. Rien ne passe par internet.
- **Sur la télé** : le jeu en grand, par câble, par Smart View ou dans un navigateur ; le téléphone devient une manette, jusqu'à quatre. Les vraies manettes parcourent aussi les menus.

![Même course, un écran chacun](docs/wificourse.jpg)
![Le jeu sur la télé](docs/tele.jpg)

L'application demande pour cela trois autorisations réseau (`INTERNET`, `CHANGE_WIFI_MULTICAST_STATE`, `WAKE_LOCK`). Elle n'accepte et n'ouvre de liaison que vers des adresses du réseau local. Le relais est dans `android/src/.../Salon.java` et `Trame.java` ; la prédiction des voitures distantes dans `js/reseau.js`.

## Deux autres carrières

Elles vivent à côté de la carrière armée : ni son argent, ni ses points, ni sa difficulté n'y passent.

- **La filière** (`js/filiere.js`) : une saison compte quatre à six courses. Entre deux, une seule activité : simulateur, ingénieurs, sponsors ou journalistes. La cote compare la place obtenue à ce que valait la voiture, et décide des écuries qui appellent l'hiver suivant
- **Gendarmerie** (`js/gendarme.js`, `js/services.js`) : chaque service réussi fait parler un témoin sur le véhicule, la couleur, l'adresse ou les traces. Quand il ne reste qu'un nom, il faut le rattraper. Le matériel se paie en points de dotation et compense des fuyards de plus en plus rapides
- **La visite guidée** (`js/visite.js`) attend que chaque geste soit fait, et adapte ses consignes aux boutons tactiles, au clavier ou à la manette

![Une saison de la filière](docs/filiere.jpg)
![Le tableau de la brigade](docs/gendarme.jpg)

## Grand voyage

La Virée (4 étapes), le Grand Voyage (8) et la Boucle de Fer (12) traversent la Côte de Fer. Rien n'est réparé tout seul : ce qu'on casse suit la voiture jusqu'au bout.

- **La route** : à chaque étape, deux itinéraires, avec leur longueur, leur revêtement, leurs radars et un temps annoncé. Le plus lent rapporte une prime de détour. Les carrefours du trajet sont obligatoires
- **Les pneus** : route, mixtes ou crampons. Le temps annoncé change avec eux : au désert, l'écart dépasse vingt secondes
- **Les rivaux** : les quatre mêmes du début à la fin, avec leur temps total et leurs bosses. Chacun choisit sa route et la parcourt vraiment
- **Le relais** : réparer, remplir la nitro, monter une pièce. Il faut choisir, la bourse ne suffit pas à tout
- **Les rencontres** : treize personnes au bord de la route, une par relais. Des œufs à ne pas casser, un pari, une valise que les gendarmes cherchent
- **Les pépins** : une panne coûte 40 secondes, une baignade 15, une étape quittée en route 45. On peut s'arrêter à chaque relais et reprendre plus tard

![Un relais, ses deux routes et sa rencontre](docs/voyage-relais.jpg)
![Une étape au coucher du soleil](docs/voyage-etape.jpg)

## Monde miniature

Des voitures à remontoir, deux circuits par décor : la cuisine, le bureau, l'établi. On y joue à la course, à l'élimination, aux jetons ou au dernier sur la table.

- **Le vide** : certains bords n'ont ni règle, ni crayon, ni spaghetti pour retenir la voiture. Une main la repose sur la route, avec 8 % de carrosserie en moins, et un tiers en démolition
- **Pousser** : la chute d'un rival touché juste avant est à mettre à ton compte
- **La vue** : de dessus, avec le flou d'une photo de maquette. Les autres caméras restent disponibles
- Ces circuits servent aussi aux autres modes, dans la famille « Sur la table »

![Le petit déjeuner](docs/miniature-cuisine.jpg)
![L'établi](docs/miniature-etabli.jpg)

## Vue très éloignée et boost interdit

![Vue très éloignée](docs/loin.jpg)

Une caméra de plus, au choix avant la course, dans les options ou avec V : de très haut, une bonne partie du circuit tient à l'écran. On voit venir les virages, et chaque adversaire garde son anneau de couleur et sa place.

Avant un chrono, un Grand Prix, une course libre ou une partie à plusieurs, le boost peut être interdit à tout le monde. Les temps faits sans boost ont leurs propres records et fantômes.

## Pilotage poussé et modes à histoire

Quatre options, éteintes au départ, pour le Grand Prix, le championnat, l'endurance et le combat libre. Elles valent pour tout le monde :

- **Départ à doser** : accélère pile au vert et la voiture bondit, trop tôt et les roues patinent
- **Mettre la pression** : un rival collé quelques secondes finit par rater son freinage
- **Dégâts précis** : pneu crevé, moteur touché, aileron cassé, selon l'endroit du choc
- **Trois réglages** : pneus, appui et boîte, avec le temps au tour estimé et l'avis du mécano

Au chrono, la **conduite** se choisit : arcade, ou simulation. En simulation, chaque essieu a sa réserve d'adhérence, partagée entre freiner, accélérer et tourner (`js/conduite.js`) : les murs et les bas-côtés coûtent de la vitesse, et un freinage mal placé coûte une à trois secondes par tour, là où l'arcade le rattrape. Mêmes règles pour tous, sans pneus, essence ni météo à gérer ; records, fantômes et médailles à part. Huit **circuits difficiles** (`js/data/serres.js`) vont avec : angles droits, épingles à la suite, chicanes, spirale, verglas.

La **simulation avec dégâts** (`js/usure.js`) se conduit exactement pareil ; un tour propre y donne le même temps. Mais un choc touche le moteur, une sortie de piste use les pneus, et la voiture va de moins en moins vite jusqu'à l'arrivée. Chaque faute compte un peu moins que la précédente : on finit toujours.

La **revue** (`js/revue.js` pour le calcul, `js/revoir.js` et `js/uirevue.js` pour l'application et l'écran) pose de vraies voitures sur les passages gardés en fantômes : même rendu, mêmes caméras, sans rien simuler. Les écarts se lisent à distance égale. Un pilote artificiel n'a qu'un temps : sa course est reconstituée pour durer exactement ce temps. En course, toutes les voitures sont filmées en continu. Les **caméras de télé** (`js/render/tele.js`) se placent toutes seules à l'extérieur des virages de n'importe quel tracé. La **poursuite** du biathlon est dans `js/poursuite.js`.

Le **biathlon** (`js/biathlon.js` pour les règles, `js/uitir.js` pour l'écran de tir) pose ses pas de tir en ligne droite, toujours aux mêmes endroits sur un circuit donné. La voiture s'y range seule. Le rythme cardiaque vient de la conduite et règle le tremblement du viseur ; retenir son souffle le calme. Les pilotes artificiels suivent les mêmes règles, et le classement en course compte les pénalités en direct. Au chrono, la partie est un seul temps, tirs compris, avec ses propres records.

Les **portes** (`js/portes.js`) sont des passages obligés posés à l'écart de la trajectoire idéale, toujours les mêmes sur un circuit et dans un sens donnés. En rater une ajoute trois secondes, tout de suite. Une seconde trajectoire, tendue à travers toutes les portes, sert au moniteur, aux médailles et aux pilotes artificiels.

Le **sens inverse** vaut pour un circuit, un championnat, un tournoi ou un cumul entier, et pour un championnat de course.

Plusieurs compétitions peuvent rester en cours (`js/attente.js`) : celle qu'on quitte attend dans une file, en haut de l'écran de son épreuve, avec ses fantômes.

Les **monuments** (`js/data/monuments.js`, `js/monument.js`) sont des cumuls de trente, cinquante ou quatre-vingt-seize circuits, et un par famille. Ils se courent par étapes de cinq grands circuits ou six petits ; on peut s'arrêter entre deux étapes et reprendre un autre jour, et plusieurs monuments peuvent attendre en même temps. Seul le temps total compte, et le record garde le passage à chaque étape.

Le **crissement des pneus** (`js/crisse.js`) a deux voix : une note aiguë quand la voiture commence à glisser, un cri plus grave quand elle dérape. Le seuil suit l'adhérence de chaque voiture, et l'angle réel des pneus en simulation.

En championnat et en tournoi, le **cumul** met de deux à douze circuits bout à bout pour n'en faire qu'un (`js/cumul.js`) : un tour les traverse tous sans s'arrêter, et seul le temps total compte. Chaque circuit est tourné et posé sur la ligne de départ du premier, élargi ou resserré à la même largeur près de la ligne (`js/raccord.js`) ; on passe de l'un à l'autre sur le bout droit qui la précède. Tous les décors sont bâtis avant le départ, un seul est montré (`js/render/enchaine.js`). À plusieurs, le chrono affiche en direct ta place parmi ceux qui sont déjà passés, ou ton avance sur ton adversaire (`js/enchainer.js`).

Au chrono, un **entraîneur** écrit ou parlé donne un conseil avant chaque virage qui coûte, et le **tour idéal** assemble tes meilleurs morceaux de tour en un fantôme. Une **vue du pilote**, au ras du capot, s'ajoute aux caméras.

![Vue du pilote](docs/aide-pilote.jpg)
![1912](docs/aide-epoques.jpg)
![L'assistance du rallye](docs/aide-assistance.jpg)
![Court ou long ?](docs/aide-fourche.jpg)

## Les grands cols

Trente-sept vraies routes de montagne, en montée et en descente : l'Alpe d'Huez, le Tourmalet, le Ventoux, le Galibier, le Stelvio, le Mortirolo, le Zoncolan, l'Angliru, les Lacs de Covadonga, le Turini, Pikes Peak, la Transfăgărășan, Tianmen, Khardung La…

- **La route et le relief** : tracé d'OpenStreetMap, altitudes de l'IGN ou de Mapzen (`tools/cols.py`, `js/data/cols/`). Un col est réduit à 62 %, en long comme en hauteur : les pentes restent les vraies
- **La pente** (`js/grimpe.js`) : elle freine en montée, pousse en descente, allonge les freinages. Le moteur et les freins chauffent ; l'air manque en altitude, et la carburation se règle au pied du col
- **Le vide** : muret, glissière, bornes ou rien. Un choc assez fort passe au travers, et la voiture dévale la pente en tonneaux. Trois règles : on peut tomber, sans filet, murets partout
- **La descente** est une épreuve à part, avec ses temps, ses médailles et la caisse à savon
- **Contre la montre** face à neuf temps, ou **tous ensemble** à huit ; championnats et tournois jusqu'à seize joueurs
- **Cinq grands tours** (`js/data/tours.js`) : cinq à neuf étapes, onze rivaux fixes, un classement général au temps, un grimpeur et un descendeur
- **Pikes Peak** : le temps de Sébastien Loeb en 2013, 8 min 13 s 878, est dans la feuille quand on roule dans sa Peugeot 208 T16 ou dans plus lent ; ceux de Romain Dumas en Volkswagen I.D. R (7 min 57 s 148) et en Norma M20 (8 min 51 s 445), quand on prend les mêmes voitures. L'air y est plus rare et la route plus glissante qu'ailleurs (`rude` dans `js/data/cols.js`)
- **Trois niveaux** (`ALLURE` dans `js/grimpe.js`) : la feuille des temps part du temps idéal de la voiture du joueur

![Le Ventoux](docs/cols.jpg)
![La descente du Stelvio](docs/cols-descente.jpg)

## Grandes épreuves, deux catégories, record de vitesse

- **Grandes épreuves** (`js/data/grandes.js` pour les parcours, `js/grandes.js` pour les règles, `js/uigrandes.js` pour les écrans) : le Tour de France automobile, trois saisons d'époque et le grand raid. En peloton sur circuit, seul contre la montre ailleurs ; les temps des autres sont calculés avec le même modèle que les pilotes automatiques. La partie en cours est dans la sauvegarde
- **Saisons** : points, météo et vainqueurs d'époque. L'écart entre les voitures est réduit de moitié. Il manque l'Österreichring en 1970 et cinq circuits de 1988
- **Deux catégories en endurance** (`js/plateaux.js`) : hypercars et GT, Groupe C et GT, sport cinq litres et prototypes trois litres, GT et tourisme
- **Record de vitesse** (`js/record.js` pour la physique et les règles, `js/data/sel.js` pour les réglages, `js/render/sel.js` pour le lac) : puissance, traînée, accroche, température du moteur et des pneus, vent de travers, en unités réelles. L'accroche du sel est une estimation

![Le Tour de France automobile](docs/tauto.jpg)
![Record de vitesse](docs/record.jpg)

## Vraies routes de course, circuits disparus, rallycross

- **Quatorze routes** (`ROUTES` dans `js/data/cols.js`), sur le moteur des grands cols : l'île de Man et la Targa Florio, en entier ou par morceaux, quatre spéciales du championnat du monde des rallyes et deux courses de côte françaises. Une route peut mêler goudron et terre (`sols`), et ses bosses font décoller (`sauts`)
- Tracés d'OpenStreetMap, altitudes de Mapzen et de l'IGN. La première moitié de Fafe et le passage de la Targa emporté par un glissement de terrain sont redessinés ; la Targa d'aujourd'hui fait 66 km, celle d'époque 72
- **Sept circuits disparus** (catégorie `perdu` dans `js/data/circuits.js`), à leur longueur d'époque, sans relief. Là où un rond-point ou une chicane a changé la route, la ligne d'origine est redessinée
- **Lohéac** (`js/data/rallycross.js`, `js/rallycross.js`) : deux sols dans le même tour, et un joker à prendre une fois. L'oublier coûte trente secondes

![L'île de Man](docs/routes.jpg)
![Lohéac](docs/rx.jpg)

## Dans les rues, sur les cols : au chrono et contre des pilotes

- **108 circuits de rue** (`js/data/rues.js`, calculés par `tools/rues.mjs`) : des boucles de 2 à 8,5 km sur les vraies rues des 60 villes, dans les deux sens, avec leurs pentes. Ceux de San Francisco sont dessinés à la main : l'un passe par Lombard Street, l'autre deux fois sur le Golden Gate. La chaussée est élargie et fermée ; les façades qui dépassent reculent (`js/cloisons.js`, `js/render/citecourse.js`). Ils servent au Grand Prix, au championnat, au contre-la-montre, à la fabrique de règles et à plusieurs
- **Les 37 cols et les 5 côtes** se courent en Grand Prix, en championnat et au contre-la-montre, en montée ou en descente, sur les cinq derniers kilomètres, la moitié ou tout le col (`js/ligne.js`). Une seule fois, d'un point à un autre : pas de tours, de portes, de qualifications ni de cumul. Chaque sens et chaque longueur a ses records et son fantôme
- **Sept calendriers de plus** : Grands Prix des capitales, Le tour de France des villes, La route du Sud, D'un océan à l'autre, Le tour de chez nous, Trophée des grands cols, Coupe de la montagne

![Dans les rues de Paris](docs/rueparis.jpg)
![Grand Prix à l'Alpe d'Huez](docs/gpcol.jpg)

## Ton trajet, les saisons et les fêtes

**Ton trajet devient un circuit** : charge une sortie enregistrée (GPX, TCX, KML ou GeoJSON), choisis la longueur, la route et le décor, et cours dessus. Le fichier est lu sur l'appareil, rien n'est envoyé, et seule la forme est gardée.

**Les saisons** suivent la vraie date : neige en hiver, arbres en fleur au printemps, feuilles rousses en automne. Du décor seulement, l'adhérence ne change pas. **Les jours de fête** décorent tous les circuits et coiffent toutes les voitures. Les deux se règlent dans Options, Décor.

Dix engins de plus roulent partout : aéroglisseur, motoneige, dameuse, quad, tracteur, tuk-tuk, voiturette de golf, chariot élévateur, tondeuse et voiture de patrouille.

![La glissade](docs/fetes.jpg)
![L'avalanche](docs/avalanche.jpg)
![La grande traversée](docs/traversee.jpg)
![Un trajet devenu circuit](docs/trajet.jpg)

## Carnet de bord et trophées

Chaque voiture du garage prend de l'expérience en roulant : dix niveaux, et cinq talents à choisir pour de bon. Son carnet garde ses kilomètres, ses victoires et ses souvenirs.

127 succès et trois défis par circuit avancent tout seuls dans tous les modes. Ils paient des primes et ouvrent six décorations.

![Trophées](docs/aide-trophees.jpg)

## Rendu réaliste

Toutes les courses sont refaites : cols, courses de côte, grands et petits circuits, rallyes, courses en ville, arènes ; les balades en ville, la Côte de Fer, le lac salé et les jeux aussi. Toutes les voitures le sont également, en course comme au garage. L'écran partagé, le cumul de circuits, les circuits de jouets et le circuit électrique gardent le rendu d'origine. Le rendu d'origine reste celui par défaut ; on passe de l'un à l'autre par l'accueil ou les options. La conduite, le tracé, les chronos et les sauvegardes n'y voient aucune différence.

- **Photos** : roche, terre, herbe, bitume, écorce et quatre ciels (jour, couchant, couvert, nuit), libres de droits
- **Pays** : roche, herbe, sable, essences d'arbres et peinture de route déduites de chaque région (`js/render/vrai.lieux.js`) ; routes en terre, pavées ou enneigées
- **Circuits** : herbe tondue, vibreurs usés, bacs à gravier, glissières à trois lisses, béton et pneus, tribunes et public, façades vitrées ou à balcons, collines ou ville jusqu'à l'horizon (`js/render/vrai.plaine.js`, `vrai.monde.js`)
- **Petits circuits et arènes** : sols, murs de béton, de pierre ou de rondins, et un pays qui continue jusqu'à l'horizon (`js/render/vrai.petit.js`)
- **Villes** : façades à fenêtres en creux, volets, balcons, boutiques, toits de tuiles ou terrasses, trottoirs, pavés, arbres relevés un par un, rues visibles jusqu'au bout (`js/render/vrai.cite.js`, `vrai.rues.js`)
- **Pays libre et lac salé** : huit sols fondus et cinq sortes de routes ; croûte de sel en relief (`js/render/vrai.sel.js`)
- **Spéciales** : terre, boue, sable, neige et glace vive, talus, congères, palmiers, acacias et vignes (`js/render/vrai.palmes.js`)
- **Caméras** : les mêmes, plus « Derrière, en hauteur », qui reprend la vue de poursuite de l'ancien rendu ; « Derrière la voiture » y descend au ras de la route
- **Voitures** : une peau continue tirée des mesures de chaque carrosserie, peinte en haute définition (joints, vitres, phares d'époque), jantes par modèle, arêtes adoucies et matières réglées pièce par pièce ; 31 à 37 000 triangles pour celle du joueur, 9 à 20 000 pour les autres (`js/render/vrai.peau.js`, `vrai.pieces.js`, `vrai.auto.js`)
- **Arbres** : sapins et feuillus, vraies branches de près, photo de l'arbre sous huit angles au loin ; herbe et buissons au bord de la route
- **Lumière** : ciel photographié qui se reflète sur la carrosserie, ombres dans les creux, route mouillée, brouillard, étoiles, phares qui éclairent la paroi et passent en code derrière une voiture
- **Quatre niveaux** : Bas, Moyen, Élevé, Ultra. La définition s'ajuste seule si l'appareil peine, et un écran à 120 Hz passe à 60 images régulières quand il ne suit pas
- **Mesure** : trois fois douze secondes, la voiture roulant seule (chaque rendu sur la route vide, puis le nouveau avec huit voitures), puis un tableau d'images par seconde

![Avant et après](docs/rendu-avant-apres.jpg)
![Selon le temps et l'heure](docs/rendu-lumieres.jpg)
![Grands circuits et rallyes](docs/rendu-circuits.jpg)
![Villes, pays libre et jeux](docs/rendu-villes.jpg)
![Les voitures](docs/rendu-voitures.jpg)
![Un pays, un décor](docs/rendu-cols.jpg)

Le code tient dans `js/render/vrai*.js` ; `tools/reel.py` fabrique les planches de `js/data/reel/`.

## Confort

- **Retour haptique** : un seul bouton, dans les options et dans la pause, active ou coupe tout ; un tic très court sous le doigt à chaque bouton touché
- **Vibrations** : un frémissement plus serré quand la voiture part en glisse, deux coups secs pour un tour en avance, une note longue pour un tour en retard, et un cœur qui bat de plus en plus vite quand la police approche. Le téléphone ou la manette. « Sentir », dans les options, les fait essayer
- **Panneaux à déplacer** : boost et vitesse, temps, plan, écarts et les autres se prennent au doigt pendant la pause, se grossissent ou se cachent. Une disposition par caméra, écran couché et écran debout (`js/panneaux.js`).
- **Progression** : chaque essai terminé est gardé avec sa date, sur chaque circuit et avec chaque engin. Une courbe, les records un par un, et le temps gagné depuis le premier. Bouton « Progression » de l'accueil, ou « Ma progression » après une course
- **Plein soleil** : image éclaircie, textes blancs sur fond noir, boutons pleins
- **Couleurs** : deux jeux adaptés aux daltoniens, pour l'image, les écarts, la vie et les joueurs
- **Boutons à sa main** : chaque touche se fait glisser où l'on veut et change de taille, à part pour l'écran couché et debout

![Progression](docs/progression.jpg)
![Plein soleil](docs/soleil.jpg)

## Affaires et codes

La carrière a un onglet « Affaires » et un bouton « Paddock » à côté de chaque course.

- **Monstres** : un duel par série. Le Broyeur (benne à ordures), Mille-Tonnes (tombereau de carrière) et Goliath (lance-missiles à huit roues) ne craignent les tirs que sur leur point faible : trémie ouverte, réservoirs, grilles brûlantes. Le défi s'ouvre après trois victoires dans la série, ou par le classement
- **Sponsors** : une promesse à tenir pendant quelques courses, une prime à chaque fois qu'elle l'est
- **Paris** : miser sur soi ou sur un rival, avec une cote calculée d'après les voitures engagées
- **Sabotage** : un boulon desserré chez un rival, au risque d'être pris, de payer l'amende et de perdre des points
- **Tata Crochet** : de l'argent tout de suite, à rendre avec intérêts. En cas de retard, ses neveux s'invitent sur la grille

Les codes se tapent dans l'écran « Codes » de l'accueil, ou à l'aveugle au clavier dans n'importe quel menu.

| Code | Effet |
| --- | --- |
| `money` | 100 000 ₣ pour la carrière et pour le garage, à chaque saisie |
| `puce`, `mistral`, `taureau`… | la voiture de carrière du même nom |
| `tuning`, `repare`, `arsenal` | améliorations au maximum, carrosserie neuve, soute pleine |
| `champion`, `boss`, `carte` | séries ouvertes et duel final, trois monstres ouverts, toutes les missions ouvertes |
| `invincible`, `nitro`, `munitions` | effets qui restent allumés jusqu'à la saisie suivante |
| `geant`, `mini`, `lune` | voiture géante, rivaux miniatures, sauts lunaires |
| `normal` | coupe tous les effets |

Les effets ne comptent pas en chrono, en qualification, à l'adresse ni à l'école : les records restent vrais.

![Duel contre le Broyeur](docs/broyeur.jpg)
![Paddock](docs/paddock.jpg)

## Circuits et voitures

- 22 circuits courts, dont 6 à ponts, tunnels et carrefours, 8 circuits difficiles (angles droits, épingles, chicanes) et 6 arènes de démolition, inventés
- Les 24 circuits de Formule 1 de 2026 et 24 circuits de légende, dont La Sarthe, la Nordschleife et Mount Panorama
- 8 spéciales de rallye (terre, neige, glace, boue, asphalte) et 4 étapes de raid dans le désert
- 6 circuits disparus, 14 vraies routes de course et le rallycross de Lohéac
- 6 vrais circuits de glace de stations de ski, de Val Thorens à Super-Besse (`js/data/glace.js`, tracés OpenStreetMap)
- Voitures de combat, monoplaces, hypercars et prototypes, GT, voitures de tous les jours, camions, rallye et raid, voitures d'époque et engins insolites (bus, moissonneuse, camion de glaces, moto, side-car…), aux noms et aux dessins inventés
- 92 voitures et motos qui ont existé (`js/data/reelles.js`) : course de côte, rallye, rallye-raid, endurance, GT, tourisme, petites sportives, populaires, motos de Grand Prix, glace, gendarmerie et Formule 1, de la 4L à la Ferrari 499P. Année, chevaux et poids sont les vrais ; les reprises en découlent. Carrosseries et livrées dessinées pour le jeu, sans logo (`js/render/reelles.js`)
- « Pour cette course » : les voitures qui conviennent à l'endroit choisi (`js/data/conseils.js`). Les rivaux prennent des voitures du même niveau que celle du joueur
- Tous les engins roulent sur tous les circuits, et quatre karts entre eux. L'adhérence dépend de l'engin et du sol : une monoplace domine à Monza, une voiture de rallye sur la neige
- Un copilote annonce les virages, en flèches et à voix haute

## Commandes

| Action | Clavier | Téléphone |
|---|---|---|
| Accélérer | ↑ ou Z | ▲ |
| Freiner, reculer | ↓ ou S | ▼ |
| Tourner | ← → ou Q D | ◀ ▶ |
| Tirer | Espace | Feu (tir automatique réglable) |
| Nitro, boost | Maj ou N | Nitro, Boost |
| Arme spéciale (mine, missile, huile, fumigènes, onde, bélier, tourelle, harpon) | X ou C | bouton au nom de l'arme |
| Appeler les stands (endurance) | B | Stand |
| Choisir pneus, essence, carrosserie | T, G, H | toucher le panneau |
| Recommencer un essai chrono | Retour arrière | bouton ↺ |
| Se replacer | R | |
| Changer de caméra | V | icône caméra sous Pause |
| Entrer dans un lieu (La Côte de Fer) | E ou Entrée | toucher le panneau |
| Couper le son | M | Options |
| Pause | P ou Échap | bouton Pause |

**Conduite à un pouce** (Options, au téléphone) : les gaz sont automatiques, un seul doigt glisse pour choisir la file, vers le haut pour la nitro, vers le bas pour freiner, et une tape lance l'arme. Le téléphone se tient couché ou debout.

Une manette fonctionne aussi. Les options règlent la difficulté, la taille des touches, le mode gaucher, l'accélération automatique, la trajectoire conseillée, les fantômes, la caméra, l'opacité des infos en course, les graphismes et le son.

## Sauvegarde

La partie est enregistrée sur l'appareil. Pour passer du téléphone au PC, ou l'inverse : « Ma partie », puis « Enregistrer dans un fichier ». Le fichier JSON contient la carrière, les primes, le garage, les améliorations, les championnats, le voyage en cours, les records et leurs fantômes, les formules gardées, les circuits dessinés et tout ce qui a été trouvé dans le pays. Sur l'autre appareil, « Charger un fichier ».

## Développement

```bash
npm test
```

```bash
npm run build
```

`node tools/aide.mjs` refait la page et le PDF de l'aide (il faut Playwright, et pypdf pour les numéros de page du sommaire).

`node tools/vignettes.cjs` refait les images des tuiles de l'accueil (`img/v/`) en jouant chaque mode quelques secondes.

L'APK se fabrique avec `android/build.sh` (SDK Android, plateforme 35, build-tools 35.0.1). La clé de signature n'est pas dans le dépôt : une mise à jour doit être signée avec la même clé, sinon Android oblige à désinstaller l'ancienne version.

`js/sim.js`, `js/ai.js`, `js/track.js`, `js/endurance.js`, `js/modes.js`, `js/career.js`, `js/rules.js`, `js/cops.js`, `js/arms.js`, `js/games.js`, `js/mix.js`, `js/trace.js`, `js/copilote.js`, `js/vie.js`, `js/telemetrie.js`, `js/conduite.js`, `js/usure.js`, `js/portes.js`, `js/biathlon.js`, `js/poursuite.js`, `js/revue.js`, `js/crisse.js`, `js/monument.js`, `js/ville.js`, `js/viree.js`, `js/doubles.js`, `js/atelier.js`, `js/monde.js`, `js/balade.js`, `js/affaires.js`, `js/style.js`, `js/accel.js`, `js/cote.js`, `js/pilotage.js`, `js/plusieurs.js`, `js/vibre.js`, `js/histoire.js`, `js/etapes.js`, `js/enroute.js`, `js/bord.js`, `js/vision.js`, `js/touches.js`, `js/monstres.js`, `js/sports.js`, `js/matchs.js` et `js/codes.js` ne dépendent pas du navigateur et sont couverts par les tests. Le rendu est dans `js/render/`, les menus dans `js/ui.js`, `js/uimodes.js`, `js/uiparties.js`, `js/uigarage.js`, `js/uimissions.js`, `js/uichrono.js`, `js/uimonde.js`, `js/uiaffaires.js`, `js/uipilotage.js`, `js/uimulti.js`, `js/uiconfort.js`, `js/uidecors.js`, `js/uiaide.js`, `js/uisports.js` et `js/uiaccueil.js`, le jeu à plusieurs dans `js/multi.js` et `js/commandes.js`, le son synthétisé dans `js/audio.js`.

## Idées pour la suite

`docs/dossier-jeux-de-voitures.html` : 815 jeux de voitures comparés au nôtre, un index de 4 463 titres, 112 idées à trier et le projet de mode poursuite.

`docs/idees-le-point.html` : les mêmes idées et 20 autres après la version 4.5, avec en vert celles qui sont déjà faites. Les deux pages s'ouvrent dans un navigateur, sans serveur.

## Crédits

Tracés des circuits réels : © les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright), licence ODbL, simplifiés pour le jeu.

Les vraies villes (`js/data/villes/`) : © les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright), licence [ODbL](https://opendatacommons.org/licenses/odbl/) ; ces fichiers dérivés restent sous la même licence. Hauteurs en France : IGN, BD TOPO et RGE ALTI, [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/). Relief ailleurs : [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (USGS 3DEP pour les États-Unis, Environment Agency pour Londres, Kartverket pour Oslo, data.gv.at pour Vienne), Geospatial Information Authority of Japan pour Tokyo, et pour les autres villes Copernicus DEM GLO-30, © DLR e.V. 2010-2014 et © Airbus Defence and Space GmbH 2014-2018, fourni par l'Union européenne et l'ESA dans le cadre de COPERNICUS ; tous droits réservés.

Les grands cols (`js/data/cols/`) : © les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright), licence [ODbL](https://opendatacommons.org/licenses/odbl/) ; ces fichiers dérivés restent sous la même licence. Relief : IGN, RGE ALTI (Licence Ouverte 2.0), et [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) de Mapzen.

Le rendu réaliste (`js/data/reel/`) : photos et modèles de [Poly Haven](https://polyhaven.com/), domaine public ([CC0](https://polyhaven.com/license)).

Ferraille Royale n'est lié à aucun championnat, circuit ou constructeur.

Bibliothèque : [three.js](https://threejs.org) (MIT). Polices : Big Shoulders Stencil et Barlow Condensed (SIL Open Font License).
