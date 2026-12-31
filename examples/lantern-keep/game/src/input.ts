// The buttons of the players. The rest of the game reads them here, so that the robot can take the place of a player.

import { button } from "cart-sdk";
import type { Button } from "cart-sdk";

export type PlayerNumber = 1 | 2;
type Robot = (player: PlayerNumber) => readonly Button[];

const BUTTONS: readonly Button[] = ["left", "right", "up", "down", "a", "b", "start", "select"];

let robot: Robot | undefined;
let now: Record<PlayerNumber, readonly Button[]> = { 1: [], 2: [] };
let before = now;

export function useRobot(newRobot: Robot): void {
  robot = newRobot;
}

/** Call it once, at the start of each frame. */
export function readInput(): void {
  before = now;
  now = { 1: readPlayer(1), 2: readPlayer(2) };
}

function readPlayer(player: PlayerNumber): readonly Button[] {
  if (robot !== undefined) return robot(player);
  return BUTTONS.filter((name) => button(name, player));
}

export function held(name: Button, player: PlayerNumber): boolean {
  return now[player].includes(name);
}

export function pressed(name: Button, player: PlayerNumber): boolean {
  return now[player].includes(name) && !before[player].includes(name);
}
