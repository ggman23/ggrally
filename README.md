# Ferraille Royale

Course de combat vue de dessus, en 3D, dans l'esprit des jeux d'arcade armés des années 90. Jouable au clavier sur PC et avec des touches tactiles sur téléphone. Jeu original : univers, pilotes, voitures, circuits, musiques et images sont propres au projet et générés par le code.

![Course à Port-Rouille](docs/course.jpg)

## Jouer

**Sans rien installer** : télécharge `dist/ferraille-royale.html` et ouvre-le dans Chrome, Edge ou Firefox. Tout le jeu tient dans ce fichier, connexion inutile.

**Sur Android** : installe `dist/ferraille-royale.apk` (Android 8 ou plus récent). L'application n'utilise pas Internet.

**Depuis le code** (PC et téléphone sur le même Wi-Fi) :

```bash
npm start
```

L'adresse à ouvrir sur le PC et celle à taper sur le téléphone s'affichent dans le terminal.

## Commandes

| Action | Clavier | Téléphone |
|---|---|---|
| Accélérer | ↑ ou Z | ▲ |
| Freiner, reculer | ↓ ou S | ▼ |
| Tourner | ← → ou Q D | ◀ ▶ |
| Tirer | Espace | Feu (tir automatique réglable) |
| Nitro | Maj ou N | Nitro |
| Larguer une mine | X ou C | Mine |
| Se replacer | R | |
| Changer de caméra | V | Options |
| Couper le son | M | Options |
| Pause | P ou Échap | bouton Pause |

Une manette fonctionne aussi. Les options règlent la difficulté, la taille des touches, le mode gaucher, l'accélération automatique, les graphismes et le son.

## Contenu

- 8 circuits, chacun dans son décor (port, carrière, forêt, station balnéaire de nuit, cimetière d'avions, col enneigé, raffinerie, arène), avec raccourcis, tremplins et sens inverse
- 6 voitures, plus celle du champion
- Moteur, pneus, blindage et mitrailleuse à améliorer ; l'équipement se voit sur la voiture
- En piste : billets, clés de réparation, nitro, munitions
- À l'atelier : réparations, mines, éperon, kérosène, kit de secours
- 15 rivaux au classement, contrats, trois séries de courses et un duel final

La carrière est enregistrée dans le navigateur. Pour la passer d'un appareil à l'autre : Options, puis « Copier mon code » et « Charger ce code ».

## Développement

```bash
npm test
```

```bash
npm run build
```

L'APK se fabrique avec `android/build.sh` (SDK Android, plateforme 35, build-tools 35.0.1). La clé de signature n'est pas dans le dépôt : une mise à jour doit être signée avec la même clé, sinon Android oblige à désinstaller l'ancienne version.

`js/sim.js`, `js/ai.js`, `js/track.js` et `js/career.js` ne dépendent pas du navigateur et sont couverts par les tests. Le rendu est dans `js/render/`, les menus dans `js/ui.js`, le son synthétisé dans `js/audio.js`.

Bibliothèque : [three.js](https://threejs.org) (MIT). Polices : Big Shoulders Stencil et Barlow Condensed (SIL Open Font License).
