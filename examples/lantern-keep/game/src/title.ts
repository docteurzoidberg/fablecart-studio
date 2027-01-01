// The title screen: the castle in the night, with one lantern lit for each level already finished.

import { buttonName, frame, playMusic, playSound, watch } from "cart-sdk";
import { placeCamera, roomSprite } from "./camera.ts";
import { bigCentered, outlined, startHud } from "./hud.ts";
import { pressed } from "./input.ts";
import { drawIris } from "./iris.ts";
import { ALL_EMBERS, LEVELS } from "./levels.ts";
import { LANTERN_REACH, darken, spreadLight } from "./light.ts";
import { friendJoins, party } from "./party.ts";
import { drawLanterns } from "./play.ts";
import { allEmbersFound, bestTime, clockText, finishedLevels, openedLevels } from "./progress.ts";
import type { Next } from "./scene.ts";
import { drawSky, flickerLight, paintSky } from "./sky.ts";
import { loadWorld, world } from "./world.ts";

const WHITE = 2;
const YELLOW = 3;
const GREEN = 13;
const GREY = 15;
const LEFT = 16;
/** The top of the wall where the keepers walk, and how far they go. */
const WALL_TOP = 160;
const WALK_LENGTH = 190;

let chosen = 0;
let startedAt = 0;
let leftAt = -1;

export function start(): void {
  startedAt = frame();
  leftAt = -1;
  chosen = Math.min(openedLevels(), LEVELS.length) - 1;
  loadWorld("keep");
  darken();
  paintSky();
  placeCamera({ x: 0, y: 0 });
  // The lanterns of the map are read from top to bottom: the one of the tower is the last to be lit.
  [...world.lanterns].reverse().forEach((lantern, i) => (lantern.lit = i < finishedLevels()));
  playMusic("title");
}

export function update(): Next {
  const age = frame() - startedAt;
  for (const lantern of world.lanterns) {
    if (!lantern.lit || lantern.spread >= LANTERN_REACH || age % 4 !== 0) continue;
    spreadLight(lantern);
  }
  if (leftAt < 0) readButtons();
  draw(age);
  watch("chosen", chosen + 1);
  return leftAt >= 0 && frame() - leftAt > 30 ? { scene: "play", level: chosen } : undefined;
}

function readButtons(): void {
  friendJoins();
  const step = Number(pressed("right", 1)) - Number(pressed("left", 1));
  const next = Math.max(0, Math.min(openedLevels() - 1, chosen + step));
  if (next !== chosen) playSound("select");
  chosen = next;
  if (pressed("a", 1) || pressed("start", 1)) {
    leftAt = frame();
    playSound("lantern");
  }
}

function draw(age: number): void {
  flickerLight();
  drawSky(0, true);
  drawLanterns();
  walkOnWall(0, undefined);
  if (party.hasFriend) walkOnWall(24, "friend");

  startHud();
  bigCentered("LANTERN KEEP", 14);
  drawMenu();
  if (leftAt >= 0) drawIris(160, 140, 1 - (frame() - leftAt) / 30);
  else drawIris(160, 140, age / 45);
}

function drawMenu(): void {
  const level = LEVELS[chosen]!;
  outlined("LIGHT EVERY LANTERN, BEWARE OF THE GHOSTS", LEFT, 38, GREY);
  if (frame() % 60 < 44) outlined(`PRESS ${buttonName("a")} TO START`, LEFT, 54, YELLOW);
  if (openedLevels() > 1) {
    outlined(`« LEVEL ${chosen + 1}: ${level.name} »`, LEFT, 66, WHITE);
    const best = bestTime(chosen) > 0 ? `BEST TIME ${clockText(bestTime(chosen))}   ` : "";
    outlined(`${best}EMBERS ${allEmbersFound()} OF ${ALL_EMBERS}`, LEFT, 76, GREY);
  }
  outlined(`${buttonName("cross")}: WALK    DOWN: DROP`, LEFT, 92, WHITE);
  outlined(`${buttonName("a")}: JUMP    ${buttonName("b")}: FLASH`, LEFT, 102, WHITE);
  outlined(party.hasFriend ? "TWO KEEPERS TONIGHT!" : `A FRIEND? PRESS ${buttonName("a", 2)} ON THE SECOND GAMEPAD`, LEFT, 118, GREEN);
}

/** A keeper walks to and fro on the wall, behind the battlements. */
function walkOnWall(delay: number, colors: string | undefined): void {
  const path = (Math.max(0, frame() - startedAt - delay) * 0.6) % (2 * WALK_LENGTH);
  const goesBack = path > WALK_LENGTH;
  const x = 10 + (goesBack ? 2 * WALK_LENGTH - path : path);
  roomSprite("keeper.walk", x, WALL_TOP, { origin: "bottom", flipX: goesBack, colors, priority: 0 });
}
