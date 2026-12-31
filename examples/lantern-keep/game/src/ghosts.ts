// The ghosts, the bats and the king. Ghosts fly through walls, but not into the warm light of a lantern.

import { frame, playSound } from "cart-sdk";
import { roomSprite } from "./camera.ts";
import { puffs } from "./effects.ts";
import { isWarm, removeLight } from "./light.ts";
import { world } from "./world.ts";
import type { GhostKind, Lantern, Point } from "./world.ts";

const DRIFT_SPEED = 0.6;
const DRIFT_REACH = 56;
const HUNT_SPEED = 0.7;
const HUNT_SIGHT = 120;
const FLEE_SPEED = 1.3;
const BAT_SIGHT = 72;
const BAT_FLIGHT = 130;
const KING_SPEED = 0.8;
/** Frames that the king needs to blow a lantern out. */
const KING_BREATH = 80;
const DAZZLED_BY_FLASH = 180;
const KING_DAZZLED_BY_FLASH = 120;

export interface Ghost {
  kind: GhostKind;
  /** (x, y) is the center. */
  x: number;
  y: number;
  /** Where it drifts around, or sleeps. */
  home: Point;
  /** -1 or 1: the way it drifts, or the side of the flight of a bat. */
  way: number;
  facesLeft: boolean;
  /** Harmless until this frame, after a flash. */
  dazzledUntil: number;
  /** For a bat, the frame when it woke up, or -1. For the king, the frame when he began to blow, or -1. */
  busySince: number;
  scared: boolean;
}

export function newGhosts(): Ghost[] {
  return world.ghosts.map(({ kind, x, y }) => ({
    kind, x, y: y - 8,
    home: { x, y: y - 8 },
    way: 1,
    facesLeft: false,
    dazzledUntil: 0,
    busySince: -1,
    scared: false,
  }));
}

export function isHarmful(ghost: Ghost): boolean {
  return !ghost.scared && frame() >= ghost.dazzledUntil && !(ghost.kind === "bat" && ghost.busySince < 0);
}

export function touchesGhost(ghost: Ghost, feet: Point): boolean {
  const reach = ghost.kind === "king" ? 18 : 11;
  return Math.abs(ghost.x - feet.x) < reach && Math.abs(ghost.y - (feet.y - 8)) < reach;
}

export function dazzleGhosts(ghosts: readonly Ghost[], x: number, y: number, radius: number): void {
  for (const ghost of ghosts) {
    if (Math.hypot(ghost.x - x, ghost.y - y) > radius + 8) continue;
    const isKing = ghost.kind === "king";
    ghost.dazzledUntil = frame() + (isKing ? KING_DAZZLED_BY_FLASH : DAZZLED_BY_FLASH);
    if (isKing) ghost.busySince = -1;
  }
}

/** Moves a ghost by one frame. `preys` are the feet of the keepers who stand. */
export function updateGhost(ghost: Ghost, preys: readonly Point[]): void {
  if (ghost.kind === "bat") return flyBat(ghost, preys);
  if (frame() < ghost.dazzledUntil) return;
  if (ghost.kind === "king") return moveKing(ghost, preys);
  ghost.scared = isWarm(ghost.x, ghost.y);
  if (ghost.scared) return flee(ghost);
  if (ghost.kind === "hunter") return hunt(ghost, preys);
  drift(ghost);
}

function drift(ghost: Ghost): void {
  const across = ghost.kind === "sideways";
  const x = ghost.x + (across ? ghost.way * DRIFT_SPEED : 0);
  const y = ghost.y + (across ? 0 : ghost.way * DRIFT_SPEED);
  const distance = across ? x - ghost.home.x : y - ghost.home.y;
  if (distance * ghost.way > DRIFT_REACH || isWarm(x, y)) {
    ghost.way = -ghost.way;
    return;
  }
  ghost.x = x;
  ghost.y = y;
  if (across) ghost.facesLeft = ghost.way < 0;
}

/** Leaves the light that has just been lit, and haunts the place where the dark begins. */
function flee(ghost: Ghost): void {
  const lantern = nearest(world.lanterns.filter((each) => each.lit), ghost);
  if (lantern === undefined) return;
  const away = Math.atan2(ghost.y - (lantern.y - 16), ghost.x - lantern.x);
  ghost.x += Math.cos(away) * FLEE_SPEED;
  ghost.y += Math.sin(away) * FLEE_SPEED;
  ghost.home = { x: ghost.x, y: ghost.y };
}

function hunt(ghost: Ghost, preys: readonly Point[]): void {
  const prey = nearest(preys, ghost);
  if (prey === undefined || distanceTo(ghost, prey) > HUNT_SIGHT) return;
  goTo(ghost, prey.x, prey.y - 8, HUNT_SPEED, true);
}

function goTo(ghost: Ghost, x: number, y: number, speed: number, fearsLight: boolean): void {
  const distance = Math.hypot(x - ghost.x, y - ghost.y);
  if (distance < speed) return;
  const nextX = ghost.x + ((x - ghost.x) / distance) * speed;
  const nextY = ghost.y + ((y - ghost.y) / distance) * speed;
  ghost.facesLeft = x < ghost.x;
  if (fearsLight && isWarm(nextX, nextY)) return;
  ghost.x = nextX;
  ghost.y = nextY;
}

/** A bat sleeps, then makes one loop around the place where it hangs. */
function flyBat(bat: Ghost, preys: readonly Point[]): void {
  if (bat.busySince < 0) {
    const prey = nearest(preys, bat);
    if (prey === undefined || distanceTo(bat, prey) > BAT_SIGHT || frame() < bat.dazzledUntil) return;
    bat.busySince = frame();
    bat.way = prey.x < bat.x ? -1 : 1;
    playSound("bat");
  }
  const flight = (frame() - bat.busySince) / BAT_FLIGHT;
  if (flight >= 1) {
    Object.assign(bat, bat.home);
    bat.busySince = -1;
    bat.dazzledUntil = frame() + 60;
    return;
  }
  bat.x = bat.home.x + bat.way * 40 * (1 - Math.cos(flight * 2 * Math.PI));
  bat.y = bat.home.y + 52 * Math.sin(flight * Math.PI);
  bat.facesLeft = bat.way < 0;
}

/** The king does not fear the lanterns: he goes to the nearest one that is lit and blows it out. */
function moveKing(king: Ghost, preys: readonly Point[]): void {
  const lantern = nearest(world.lanterns.filter((each) => each.lit), king);
  if (lantern === undefined) {
    king.busySince = -1;
    const prey = nearest(preys, king);
    if (prey !== undefined) goTo(king, prey.x, prey.y - 8, KING_SPEED, false);
    return;
  }
  const side = king.x < lantern.x ? -20 : 20;
  goTo(king, lantern.x + side, lantern.y - 20, KING_SPEED, false);
  king.facesLeft = lantern.x < king.x;
  if (Math.hypot(lantern.x + side - king.x, lantern.y - 20 - king.y) > 2) {
    king.busySince = -1;
  } else if (king.busySince < 0) {
    king.busySince = frame();
    playSound("breath");
  } else if (frame() - king.busySince > KING_BREATH) {
    king.busySince = -1;
    blowOut(lantern);
  }
}

function blowOut(lantern: Lantern): void {
  lantern.lit = false;
  removeLight(lantern);
  lantern.spread = 0;
  puffs(lantern.x, lantern.y - 16, 8);
  playSound("blownout");
}

function distanceTo(ghost: Ghost, feet: Point): number {
  return Math.hypot(feet.x - ghost.x, feet.y - 8 - ghost.y);
}

function nearest<T extends Point>(points: readonly T[], ghost: Ghost): T | undefined {
  let best: T | undefined;
  for (const point of points) {
    if (best === undefined || distanceTo(ghost, point) < distanceTo(ghost, best)) best = point;
  }
  return best;
}

export function drawGhost(ghost: Ghost): void {
  const dazzled = frame() < ghost.dazzledUntil && ghost.kind !== "bat";
  // A dazzled ghost is hardly there: it is shown one frame out of two.
  if (dazzled && ghost.kind !== "king" && frame() % 2 === 0) return;
  const floating = ghost.kind === "bat" ? 0 : Math.sin((frame() + ghost.home.x) / 14) * 2;
  roomSprite(pictureOf(ghost, dazzled), ghost.x, ghost.y + floating, {
    origin: "center",
    flipX: ghost.facesLeft,
    colors: ghost.kind === "hunter" ? "hunter" : undefined,
  });
}

function pictureOf(ghost: Ghost, dazzled: boolean): string {
  if (ghost.kind === "bat") return ghost.busySince < 0 ? "bat" : "bat.fly";
  if (ghost.kind === "king") return dazzled ? "king.dazzled" : "king.float";
  if (dazzled || ghost.scared) return "ghost.scared";
  return ghost.kind === "hunter" ? "ghost.hunt" : "ghost.drift";
}
