# Ferraille Royale

Jeu de course vu de dessus, en 3D, dans l'esprit des jeux d'arcade armés des années 90 : une carrière de combat, des poursuites avec la police, des Grands Prix, du rallye, du contre-la-montre, de l'endurance, de la démolition, du football et des quilles en voiture, et un atelier pour inventer ses règles et ses circuits. Jouable au clavier sur PC et avec des touches tactiles sur téléphone. Jeu original : univers, pilotes, voitures, musiques et images sont propres au projet et générés par le code.

![Course à Port-Rouille](docs/course.jpg)

## Jouer

**Sans rien installer** : télécharge `dist/ferraille-royale.html` et ouvre-le dans Chrome, Edge ou Firefox. Tout le jeu tient dans ce fichier, connexion inutile.

**Sur Android** : installe `dist/ferraille-royale.apk` (Android 8 ou plus récent). L'application n'utilise pas Internet. Une nouvelle version s'installe par-dessus l'ancienne et garde la partie.

**Depuis le code** (PC et téléphone sur le même Wi-Fi) :

```bash
npm start
```

L'adresse à ouvrir sur le PC et celle à taper sur le téléphone s'affichent dans le terminal.

## Modes

| Mode | Principe |
|---|---|
| Carrière | Combat de rue armé, billets, garage, 15 rivaux et un duel final |
| Poursuite | Tenir le temps demandé, semer la police, livrer un butin, ou jouer la police. Cinq niveaux de recherche, sur circuit ou dans un quartier ouvert |
| Élimination | Le dernier sort, à chaque tour ou toutes les quelques secondes |
| Combat libre | Une course armée avec n'importe quel engin sur n'importe quel circuit |
| Grand Prix | Course pure, sans armes, sur 76 circuits, avec ou sans qualifications. Pilotage seul : ni essence ni usure |
| Championnat | Saison 2026, légendes, rallye, raid ou circuits courts, avec points et améliorations |
| Contre-la-montre | 1 à 100 tours, fantôme du meilleur tour et de la meilleure course, 1 à 8 joueurs à tour de rôle, championnat chrono |
| Endurance | Météo changeante, pneus, essence et arrêts aux stands |
| Démolition | Aucun sens de circulation : le dernier qui roule a gagné |
| Adresse | Dix parcours au chronomètre, médailles calculées pour chaque engin |
| Football | De 1 contre 1 à 3 contre 3, avec un ballon de 3,50 m |
| Quilles | Un bowling où l'on pousse la boule au pare-chocs, 1 à 4 joueurs |
| Défi du jour | Une partie tirée au sort, la même toute la journée |
| Surprends-moi | Le hasard choisit tout. Si la partie plaît, on la garde et on la rejoue |
| Fabrique | But, lieu, engin, armes, police, trafic, météo et règles spéciales, au choix |
| Mes circuits | Un circuit dessiné au doigt ou à la souris, utilisable dans les autres modes |

![Monaco](docs/monaco.jpg)
![Raid dans les dunes](docs/dunes.jpg)
![Poursuite de nuit](docs/poursuite.jpg)
![Football](docs/foot.jpg)
![Un bus scolaire à Monza](docs/bus-monza.jpg)

## Circuits et voitures

- 16 circuits courts et 6 arènes de démolition, inventés
- Les 24 circuits de Formule 1 de 2026 et 24 circuits de légende, dont La Sarthe, la Nordschleife et Mount Panorama
- 8 spéciales de rallye (terre, neige, glace, boue, asphalte) et 4 étapes de raid dans le désert
- Voitures de combat, monoplaces, hypercars et prototypes, GT, voitures de tous les jours, camions, rallye et raid, voitures d'époque et engins insolites (bus, moissonneuse, camion de glaces, moto, side-car…). Les noms et les dessins sont inventés
- Les 40 engins roulent sur tous les circuits. L'adhérence dépend de l'engin et du sol : une monoplace domine à Monza, une voiture de rallye sur la neige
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
| Couper le son | M | Options |
| Pause | P ou Échap | bouton Pause |

Une manette fonctionne aussi. Les options règlent la difficulté, la taille des touches, le mode gaucher, l'accélération automatique, la trajectoire conseillée, les fantômes, la caméra, l'opacité des infos en course, les graphismes et le son.

## Sauvegarde

La partie est enregistrée sur l'appareil. Pour passer du téléphone au PC, ou l'inverse : « Ma partie », puis « Enregistrer dans un fichier ». Le fichier JSON contient la carrière, les primes, les améliorations, les championnats, les records et leurs fantômes, les formules gardées et les circuits dessinés. Sur l'autre appareil, « Charger un fichier ».

## Développement

```bash
npm test
```

```bash
npm run build
```

L'APK se fabrique avec `android/build.sh` (SDK Android, plateforme 35, build-tools 35.0.1). La clé de signature n'est pas dans le dépôt : une mise à jour doit être signée avec la même clé, sinon Android oblige à désinstaller l'ancienne version.

`js/sim.js`, `js/ai.js`, `js/track.js`, `js/endurance.js`, `js/modes.js`, `js/career.js`, `js/rules.js`, `js/cops.js`, `js/arms.js`, `js/games.js`, `js/mix.js`, `js/trace.js` et `js/copilote.js` ne dépendent pas du navigateur et sont couverts par les tests. Le rendu est dans `js/render/`, les menus dans `js/ui.js`, `js/uimodes.js` et `js/uiparties.js`, le son synthétisé dans `js/audio.js`.

## Idées pour la suite

`docs/dossier-jeux-de-voitures.html` : 815 jeux de voitures comparés au nôtre, un index de 4 463 titres, 112 idées à trier et le projet de mode poursuite. La page s'ouvre dans un navigateur, sans serveur.

## Crédits

Tracés des circuits réels : © les contributeurs d'[OpenStreetMap](https://www.openstreetmap.org/copyright), licence ODbL, simplifiés pour le jeu. Ferraille Royale n'est lié à aucun championnat, circuit ou constructeur.

Bibliothèque : [three.js](https://threejs.org) (MIT). Polices : Big Shoulders Stencil et Barlow Condensed (SIL Open Font License).
