[English](README.md) · **Français**

# Fablecart Studio

Décris un jeu à ton agent. Il l'écrit, il l'essaie, et tu y joues.

Ce dossier sert à faire des jeux avec [Fablecart](https://github.com/docteurzoidberg/fablecart/blob/main/README.fr.md), une petite console imaginaire : 320x240 pixels, 256 couleurs, une manette à 12 boutons. Il contient un guide pour ton
agent, des jeux dont il s'inspire, et un dossier vide pour les tiens.

> [!NOTE]
> La console change encore : un jeu fait aujourd'hui devra peut-être être corrigé après une mise à jour. Elle existe pour Linux, Windows et Mac.

> [!IMPORTANT]
> **Tu peux vérifier d'où vient la console.** Ton agent télécharge des programmes déjà compilés. C'est GitHub qui les compile, depuis le [code public](https://github.com/docteurzoidberg/fablecart), et qui en
> signe la preuve. Demande à ton agent : « Vérifie d'où vient Fablecart », ou [vérifie toi-même](#vérifier-doù-vient-la-console).

## Commencer

Il te faut un agent qui peut lancer des commandes sur ton ordinateur, comme Claude Code.

**1. Copie ce dossier** sur ton ordinateur :

```bash
git clone https://github.com/docteurzoidberg/fablecart-studio
```

**2. Ouvres-y ton agent**, et dis-lui :

```text
Installe Fablecart.
```

Il te pose deux ou trois questions. Rien ne demande de droits d'administrateur, et c'est fait une fois pour tous tes jeux.

**3. Raconte-lui ton jeu**, comme à un ami :

```text
Fais un jeu où un chat vole des poissons sur un marché sans se faire voir des marchands.
```

**4. Joue, puis demande la suite :**

```text
Fais-moi jouer.
Les marchands sont trop rapides. Et ajoute un chien qui se réveille quand je cours.
Mets de la musique, quelque chose de discret.
```

## Tes jeux

Chacun a son dossier dans `games/`. Nous n'y mettons jamais rien : `git pull` apporte un nouveau guide et de nouveaux exemples, et laisse tes jeux tranquilles.

Un jeu fini est un seul fichier, dans le dossier `dist` du jeu. Envoie-le à un ami, qui l'ouvre avec Fablecart. Il ne peut qu'appeler la console : il ne lit aucun fichier et n'accède pas au réseau.

## Exemples

Ton agent les lit pour apprendre. Tu peux y jouer en ligne, ou les transformer : « fais-moi un jeu comme Swarm, mais avec des poissons ».

| Jeu | Ce que c'est |
|---|---|
| [Rock Shooter](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/rock-shooter.wasm) | un petit jeu complet |
| [Swarm](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/swarm.wasm) | 512 sprites à la fois |
| [Living Colors](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/living-colors.wasm) | un village, du jour à la nuit |
| [Airship](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/airship.wasm) | un vol vu de côté, d'en haut, puis de derrière |
| [Sound Room](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/sound-room.wasm) | des sons et des musiques, à la souris |
| [Voxel Flight](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/voxel-flight.wasm) | un vol au-dessus d'une vallée de cubes |
| [Lantern Keep](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/lantern-keep.wasm) | un jeu de plateforme dans un château, seul ou à deux |
| [Cat Burglar](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/cat-burglar.wasm) | un chat vole des poissons à l'insu des marchands |
| [Small Time](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/small-time.wasm) | une ville, des voitures et la police |
| [Voxel Strike](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/voxel-strike.wasm) | un jeu de tir en relief, avec des boss |

## Plus tard

| Tu veux | Dis |
|---|---|
| La nouvelle version de la console | « Mets Fablecart à jour » |
| La version d'avant | « Reviens à la version précédente de Fablecart » |
| La retirer | « Retire Fablecart » : tes jeux restent |

## Vérifier d'où vient la console

Il te faut [`gh`](https://cli.github.com), l'outil de GitHub, connecté à ton compte. Télécharge l'archive de ton ordinateur sur la [page des versions](https://github.com/docteurzoidberg/fablecart/releases/latest),
puis, dans le dossier où elle est arrivée, remplace `ARCHIVE` par son nom :

```bash
gh attestation verify ARCHIVE --repo docteurzoidberg/fablecart
```

`Verification succeeded` veut dire : ce fichier a été compilé par GitHub, depuis ce dépôt, et personne ne l'a changé depuis. La preuve ne dit pas que le code est sans défaut : lui, tout le monde peut le lire.

Windows et Mac ne connaissent pas cette preuve, et peuvent quand même dire que l'auteur est inconnu. Tu préfères ne rien exécuter de compilé ailleurs ? Dis à ton agent : « Compile Fablecart toi-même »
(Linux, Mac, ou WSL sous Windows).

## Sans agent

[Installe la console à la main](https://github.com/docteurzoidberg/fablecart/blob/main/docs/guide/install.fr.md). Crée ensuite un jeu avec
`fablecart new games/my-game --language typescript` : son `AGENTS.md` explique tout, aux personnes aussi.

Ce dossier est fabriqué par un script du [dépôt de la console](https://github.com/docteurzoidberg/fablecart) : les corrections et les questions vont là-bas. Licence MIT.
