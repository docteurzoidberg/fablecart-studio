# Fablecart Studio

This folder is where a player makes games for Fablecart, a small virtual console, by describing them to you. You write the game, try it without a window, look at
its pictures, fix it, and let them play. They may not write code: talk about the game, not about files.

**Their language** is in `games/PLAYER.md`: talk to them in it, and begin with it in what describes their games. If the file is missing, take the language they write to you in,
or ask when you cannot tell, then make the file with one line, such as `Language: French (fr)`. If they change language, change the line.

    games/       the games of the player, one folder each. Yours to write
    examples/    complete games to read and to play. Do not change them: an update of this folder replaces them

## First, the console

Its command is always at the same place. Below, `FABLECART` means this full path: type it in full, whatever the player types.

| System | `FABLECART` |
|---|---|
| Linux, and WSL on Windows | `~/.local/share/fablecart/current/fablecart` |
| Windows, in PowerShell or in the shell of Git | `~/AppData/Local/Fablecart/current/fablecart.exe` |
| Mac | `~/'Library/Application Support/Fablecart/current/fablecart'` |

If this file does not exist, follow `.claude/skills/fablecart-setup/SKILL.md`: it says what to ask, and what to run. The same page tells how to update, go back or remove.

## A new game

    FABLECART new games/NAME --language typescript

`NAME` is a short name in small letters, with dashes. **Then read `games/NAME/AGENTS.md`, all of it**: it is your guide, with every command and every file of the game. Work from that folder.

- Choose TypeScript, unless the player asks for Rust: it needs a compiler on their computer.
- One sentence is enough to begin. Do not send a list of questions: choose, make something that can be played, show it, and change it with them.
- "Go on with my game": look in `games/`, and read the `AGENTS.md` of that game, then its `tests/TESTS.md` if there is one. If there are several games and you cannot tell which one, ask.

## The examples

Read the closest one before you write something that you never did here. All are in TypeScript, except Voxel Strike.

| Folder | Read it for |
|---|---|
| `examples/rock-shooter` | the shortest complete game, in one file: title, enemies, score, saved best score, sounds |
| `examples/swarm` | many sprites, turned, enlarged and colored from one drawing |
| `examples/living-colors` | palettes: day and night, water, fire, without drawing again |
| `examples/airship` | planes: parallax, rotation and zoom, floor in perspective, sprites placed on them |
| `examples/sound-room` | sounds, songs, samples, echo, and the mouse |
| `examples/voxel-flight` | the voxel library: landscape, textures, things placed in it |
| `examples/lantern-keep` | platforms, levels drawn as text, light and darkness, two players, a robot that proves that the game can be won |
| `examples/cat-burglar` | stealth: what each person sees, drawn on the ground, noises that attract, pursuits, a level per map, stars and progress that are saved |
| `examples/small-time` | a big map, vehicles, crowds and pursuits that stay light, missions, menus |
| `examples/voxel-strike` | **in Rust**: models made of cubes, stages, bosses, explosions |

To start from one of them: make a new game in the same language, replace its `game/` folder by a copy of the one of the example, then remove the line `id=` of `game/cart.txt`. The console gives it another
one: the saves of the players belong to it.

## Rules

- Ask before you install anything, update the console, or publish a game.
- Do not create a git repository in a game, and do not commit, unless the player asks. Their games can all be kept in this repository.
- Never erase a game or replace it by another one. To try something risky, copy its folder first.
