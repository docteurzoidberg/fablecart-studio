// The buttons of the player. The rest of the game reads them here, so that the robot can take their place.

import { button } from "cart-sdk";
import type { Button } from "cart-sdk";

const BUTTONS: readonly Button[] = ["left", "right", "up", "down", "a", "b", "start", "select"];

let robot: (() => readonly Button[]) | undefined;
let now: readonly Button[] = [];
let before: readonly Button[] = [];

export function useRobot(newRobot: () => readonly Button[]): void {
  robot = newRobot;
}

/** Call it once, at the start of each frame. */
export function readInput(): void {
  before = now;
  now = robot === undefined ? BUTTONS.filter((name) => button(name)) : robot();
}

export function held(name: Button): boolean {
  return now.includes(name);
}

export function pressed(name: Button): boolean {
  return now.includes(name) && !before.includes(name);
}
