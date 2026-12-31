**English** · [Français](README.fr.md)

# Fablecart Studio

Describe a game to your agent. It writes it, tries it, and you play it.

This folder is for making games with [Fablecart](https://github.com/docteurzoidberg/fablecart), a small fantasy console: 320x240 pixels, 256 colors, a gamepad with 12 buttons. It holds a guide for your
agent, games to learn from, and an empty folder for yours.

> [!NOTE]
> The console still changes: a game made today may need to be corrected after an update. It exists for Linux, Windows and Mac.

> [!IMPORTANT]
> **You can check where the console comes from.** Your agent downloads programs that are already compiled. GitHub compiles them, from the [public code](https://github.com/docteurzoidberg/fablecart), and signs
> the proof. Ask your agent: "Check where Fablecart comes from", or [check it yourself](#check-where-the-console-comes-from).

## Begin

You need an agent that can run commands on your computer, such as Claude Code.

**1. Copy this folder** to your computer:

```bash
git clone https://github.com/docteurzoidberg/fablecart-studio
```

**2. Open your agent in it**, and say:

```text
Install Fablecart.
```

It asks you two or three questions. Nothing needs administrator rights, and it is done once for all your games.

**3. Tell it your game**, the way you would tell a friend:

```text
Make a game where a cat steals fish on a market without being seen by the merchants.
```

**4. Play, then ask for more:**

```text
Let me play.
The merchants are too fast. And add a dog that wakes up when I run.
Put some music, something sneaky.
```

## Your games

Each one has its folder in `games/`. We never put anything there: `git pull` brings a new guide and new examples, and leaves your games alone.

A finished game is a single file, in the `dist` folder of the game. Send it to a friend, who opens it with Fablecart. It can only call the console: it reads no file and reaches no network.

## Examples

Your agent reads them to learn. You can play them online, or change them: "make me a game like Swarm, but with fish".

| Game | What it is |
|---|---|
| [Rock Shooter](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/rock-shooter.wasm) | a small complete game |
| [Swarm](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/swarm.wasm) | 512 sprites at once |
| [Living Colors](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/living-colors.wasm) | a village, from the day to the night |
| [Airship](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/airship.wasm) | a flight seen from the side, from above, from behind |
| [Sound Room](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/sound-room.wasm) | sounds and songs, with the mouse |
| [Voxel Flight](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/voxel-flight.wasm) | a flight over a valley of cubes |
| [Lantern Keep](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/lantern-keep.wasm) | a platform game in a castle, for one or two |
| [Cat Burglar](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/cat-burglar.wasm) | a cat steals fish out of the sight of the merchants |
| [Small Time](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/small-time.wasm) | a city, cars and the police |
| [Voxel Strike](https://docteurzoidberg.github.io/fablecart/play/?cart=../games/voxel-strike.wasm) | a shooter in relief, with bosses |

## Later

| You want | Say |
|---|---|
| The new version of the console | "Update Fablecart" |
| The version from before | "Go back to the previous version of Fablecart" |
| To remove it | "Remove Fablecart": your games stay |

## Check where the console comes from

You need [`gh`](https://cli.github.com), the tool of GitHub, connected to your account. Download the archive of your computer from the [page of the versions](https://github.com/docteurzoidberg/fablecart/releases/latest),
then, in the folder where it arrived, put its name in the place of `ARCHIVE`:

```bash
gh attestation verify ARCHIVE --repo docteurzoidberg/fablecart
```

`Verification succeeded` means: this file was compiled by GitHub, from this repository, and nobody has changed it since. The proof does not say that the code has no mistake: that code, everyone can read.

Windows and Mac do not know this proof, and may still say that the developer is unknown. You prefer to run nothing that was compiled elsewhere? Tell your agent: "Compile Fablecart yourself"
(Linux, Mac, or WSL on Windows).

## Without an agent

[Install the console by hand](https://github.com/docteurzoidberg/fablecart/blob/main/docs/guide/install.md). Then create a game with
`fablecart new games/my-game --language typescript`: its `AGENTS.md` explains everything, for people too.

This folder is made by a script of the [repository of the console](https://github.com/docteurzoidberg/fablecart): corrections and questions go there. MIT license.
