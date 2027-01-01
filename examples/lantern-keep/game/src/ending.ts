// The end: the night goes away over the castle, with all its lanterns lit.

import { buttonName, frame, playMusic, usePalette, watch } from "cart-sdk";
import { placeCamera, roomSprite } from "./camera.ts";
import { clearEffects, sparks, updateEffects } from "./effects.ts";
import { bigCentered, centered, startHud } from "./hud.ts";
import { pressed } from "./input.ts";
import { drawIris } from "./iris.ts";
import { ALL_EMBERS, LEVELS } from "./levels.ts";
import { LANTERN_REACH, darken, spreadLight } from "./light.ts";
import { party } from "./party.ts";
import { drawLanterns } from "./play.ts";
import { allEmbersFound, bestTime, clockText } from "./progress.ts";
import type { Next } from "./scene.ts";
import { drawSky, paintSky } from "./sky.ts";
import { loadWorld, world } from "./world.ts";

const WHITE = 2;
const YELLOW = 3;
/** The palettes of the dawn, and the frame when each one comes. */
const DAWN: readonly (readonly [frame: number, palette: string])[] = [
  [0, "night"], [200, "dawn1"], [320, "dawn2"], [440, "dawn3"],
];
const TEXT_AT = 480;
const WALL_TOP = 160;

let startedAt = 0;

export function start(): void {
  startedAt = frame();
  loadWorld("keep");
  darken();
  paintSky();
  clearEffects();
  placeCamera({ x: 0, y: 0 });
  playMusic("dawn");
}

export function update(): Next {
  const age = frame() - startedAt;
  for (const [at, palette] of DAWN) if (age === at) usePalette(palette);

  // One lantern after the other, from the ground to the tower.
  [...world.lanterns].reverse().forEach((lantern, i) => {
    if (age < 40 + i * 30 || lantern.spread > LANTERN_REACH * 2) return;
    if (!lantern.lit) sparks(lantern.x, lantern.y - 16, 14);
    lantern.lit = true;
    spreadLight(lantern);
  });

  const moonSets = age < 320;
  drawSky(0, moonSets);
  drawLanterns();
  const jump = Math.abs(Math.sin(age / 12)) * 8;
  roomSprite("keeper.stand", 60, WALL_TOP - jump, { origin: "bottom", priority: 0 });
  if (party.hasFriend) {
    const otherJump = Math.abs(Math.cos(age / 12)) * 8;
    roomSprite("keeper.stand", 84, WALL_TOP - otherJump, { origin: "bottom", colors: "friend", flipX: true, priority: 0 });
  }
  updateEffects();

  startHud();
  if (age > TEXT_AT) drawTexts();
  drawIris(160, 140, age / 60);
  watch("ending", age > TEXT_AT);
  const wantsTitle = pressed("a", 1) || pressed("start", 1);
  return age > TEXT_AT + 60 && wantsTitle ? { scene: "title" } : undefined;
}

function drawTexts(): void {
  const total = LEVELS.reduce((sum, _, level) => sum + bestTime(level), 0);
  bigCentered("THE CASTLE SHINES", 20);
  centered("THE GHOSTS ARE GONE. A NEW DAY BEGINS.", 44, WHITE);
  centered(`BEST TIMES TOGETHER ${clockText(total)}`, 62, WHITE);
  centered(`EMBERS ${allEmbersFound()} OF ${ALL_EMBERS}`, 74, YELLOW);
  centered("THANK YOU FOR PLAYING", 92, WHITE);
  if (frame() % 60 < 44) centered(`PRESS ${buttonName("a")}`, 106, YELLOW);
}
