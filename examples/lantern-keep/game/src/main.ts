// Lantern Keep: a little keeper lights the lanterns of a haunted castle.
//
// The game is a chain of scenes. Each one draws and plays one frame, and says which scene comes next.

import { loadSounds, loadSprites } from "cart-sdk";
import * as ending from "./ending.ts";
import { readInput, useRobot } from "./input.ts";
import * as play from "./play.ts";
import { loadProgress } from "./progress.ts";
import { ROBOT, robotButtons } from "./robot.ts";
import type { Next } from "./scene.ts";
import * as title from "./title.ts";

let updateScene: () => Next = title.update;

export function init(): void {
  loadSprites("sprites.txt");
  loadSounds("sounds.txt");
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
