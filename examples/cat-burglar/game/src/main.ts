// Cat Burglar: a cat steals fish on a market, out of the sight of the merchants, for her kittens.
//
// The game is a chain of scenes. Each one draws and plays one frame, and says which scene comes next.

import { loadSounds, loadSprites } from "cart-sdk";
import * as ending from "./ending.ts";
import { prepareHud } from "./hud.ts";
import { readInput, useRobot } from "./input.ts";
import * as play from "./play.ts";
import { loadProgress } from "./progress.ts";
import { ROBOT, robotButtons } from "./robot.ts";
import type { Next } from "./scene.ts";
import { prepareSight } from "./sight.ts";
import * as title from "./title.ts";

let updateScene: () => Next = title.update;

export function init(): void {
  loadSprites("sprites.txt");
  loadSounds("sounds.txt");
  prepareHud();
  prepareSight();
  loadProgress();
  if (ROBOT) useRobot(robotButtons);
  title.start();
}

export function update(): void {
  readInput();
  const next = updateScene();
  if (next === undefined) return;
  if (next.scene === "title") {
    title.start();
    updateScene = title.update;
  } else if (next.scene === "play") {
    play.start(next.level);
    updateScene = play.update;
  } else {
    ending.start();
    updateScene = ending.update;
  }
}
