// The title: the cat walks along the stalls with her fish, and a merchant looks for her.

import { buttonName, frame, playMusic, playSound, sprite, usePalette, watch } from "cart-sdk";
import { placeAnimals } from "./animals.ts";
import { placeCamera } from "./camera.ts";
import { cat, placeCat } from "./cat.ts";
import { clearEffects } from "./effects.ts";
import { bigCentered, centered, ink, isBlinkOn, outlined, startHud } from "./hud.ts";
import { pressed } from "./input.ts";
import { drawIris } from "./iris.ts";
import { LEVELS } from "./levels.ts";
import { merchants, placeMerchants, updateMerchants } from "./merchants.ts";
import { allStars, bestTime, clockText, openedLevels, starsOf } from "./progress.ts";
import type { Next } from "./scene.ts";
import { drawSight } from "./sight.ts";
import { drawStage } from "./stage.ts";
import { loadWorld, world } from "./world.ts";

const WALK_ROW = 200;

let chosen = 0;
let startedAt = 0;
let leftAt = -1;

export function start(): void {
  startedAt = frame();
  leftAt = -1;
  chosen = openedLevels() - 1;
  usePalette("dusk");
  loadWorld("title");
  placeCat({ x: -20, y: WALK_ROW });
  cat.carried = world.fish.slice(0, 3);
  for (const fish of cat.carried) fish.state = "carried";
  // She only walks on this picture: the merchant cannot see her.
  placeMerchants({ ...LEVELS[0]!, sight: 64 });
  placeAnimals();
  clearEffects();
  placeCamera({ x: 160, y: 120 }, 0);
  playMusic("tiptoe");
}

export function update(): Next {
  const age = frame() - startedAt;
  if (leftAt < 0) readButtons();
  walkCat(age);
  hideFromMerchants();
  draw(age);
  watch("phase", -1);
  watch("chosen", chosen + 1);
  return leftAt >= 0 && frame() - leftAt > 30 ? { scene: "play", level: chosen } : undefined;
}

function readButtons(): void {
  const step = Number(pressed("right")) - Number(pressed("left"));
  const next = Math.max(0, Math.min(openedLevels() - 1, chosen + step));
  if (next !== chosen) playSound("select");
  chosen = next;
  if (pressed("a") || pressed("start")) {
    leftAt = frame();
    playSound("start");
  }
}

function walkCat(age: number): void {
  const way = age % 760;
  cat.dirX = 1;
  cat.dirY = 0;
  cat.isWalking = true;
  cat.walked += 0.7;
  cat.x = -20 + way * 0.7;
  cat.y = WALK_ROW;
  cat.trail.unshift({ x: cat.x, y: cat.y });
  cat.trail.length = Math.min(cat.trail.length, 60);
  if (way === 0) cat.trail = [];
}

function hideFromMerchants(): void {
  const { x, y } = cat;
  cat.x = -1000;
  updateMerchants();
  Object.assign(cat, { x, y });
}

function draw(age: number): void {
  drawSight(merchants);
  drawStage(0, true, false);
  startHud();
  bigCentered("CAT", 8, 2);
  bigCentered("BURGLAR", 38, 2);
  const level = LEVELS[chosen]!;
  if (isBlinkOn()) centered(`PRESS ${buttonName("a")} TO START`, 73, ink.yellow);
  if (openedLevels() > 1) {
    centered(`« MARKET ${chosen + 1}: ${level.name} »`, 82, ink.white);
    const best = bestTime(chosen) > 0 ? `BEST ${clockText(bestTime(chosen))}` : "NOT ROBBED YET";
    centered(best, 90, ink.grey);
    const isOpen = leftAt < 0 && age > 45;
    for (let i = 0; isOpen && i < 3; i++) sprite(i < starsOf(chosen) ? "small.star" : "small.no_star", 236 + i * 13, 78, { priority: 4 });
    outlined(`STARS ${allStars()} OF ${LEVELS.length * 3}`, 262, 230, ink.yellow);
  } else {
    centered("STEAL THE FISH, FEED YOUR KITTENS,", 82, ink.white);
    centered("AND STAY OUT OF THE MERCHANTS' SIGHT", 90, ink.white);
  }
  outlined(`${buttonName("cross")}: WALK`, 6, 212, ink.white);
  outlined(`${buttonName("a")}: DASH`, 6, 221, ink.white);
  outlined(`${buttonName("b")}: MEOW`, 6, 230, ink.white);
  outlined(`${buttonName("start")}: PAUSE`, 100, 230, ink.grey);
  if (leftAt >= 0) drawIris(160, 120, 1 - (frame() - leftAt) / 30);
  else drawIris(160, 120, age / 45);
}
