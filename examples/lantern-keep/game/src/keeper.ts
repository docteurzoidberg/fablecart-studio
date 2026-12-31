// The lantern keepers: the player, and the friend who may join at any time.

import { frame, playSound } from "cart-sdk";
import { isOnThorns, moveBody, newBody } from "./body.ts";
import type { Body } from "./body.ts";
import { roomSprite, shakeCamera } from "./camera.ts";
import { puffs, ringOfSparks, sparks } from "./effects.ts";
import { held, pressed } from "./input.ts";
import type { PlayerNumber } from "./input.ts";
import { moveGlow } from "./light.ts";
import type { Point } from "./world.ts";

export const HEARTS = 3;
export const FLASH_RADIUS = 64;
/** Frames before the lantern of a keeper can flash again. */
export const FLASH_REST = 240;
const SAFE_AFTER_HIT = 100;
const STUNNED_BY_HIT = 14;

export interface Keeper {
  player: PlayerNumber;
  body: Body;
  facesLeft: boolean;
  hearts: number;
  /** False when the keeper is only a little flame that follows the other one. */
  standing: boolean;
  /** The last place where the keeper stood without danger. */
  safePlace: Point;
  hitAt: number;
  flashedAt: number;
  movedAt: number;
}

export function newKeeper(player: PlayerNumber, place: Point): Keeper {
  return {
    player,
    body: newBody(place.x, place.y),
    facesLeft: false,
    hearts: HEARTS,
    standing: true,
    safePlace: { ...place },
    hitAt: -SAFE_AFTER_HIT,
    flashedAt: -FLASH_REST,
    movedAt: 0,
  };
}

/** Plays one frame of a standing keeper. Returns true when the lantern flashes. */
export function updateKeeper(keeper: Keeper): boolean {
  const { body, player } = keeper;
  const free = frame() - keeper.hitAt > STUNNED_BY_HIT;
  const direction = free ? Number(held("right", player)) - Number(held("left", player)) : 0;
  if (direction !== 0) {
    keeper.facesLeft = direction < 0;
    keeper.movedAt = frame();
  }
  const fallingSpeed = body.speedY;
  const wasGrounded = body.grounded;
  const jumps = moveBody(body, {
    direction,
    jump: free && pressed("a", player),
    jumpHeld: held("a", player),
    drop: free && pressed("down", player),
  });
  if (jumps) playSound("jump", { note: player === 1 ? "C4" : "E4" });
  if (body.grounded && !wasGrounded && fallingSpeed > 3) playSound("land");

  if (isOnThorns(body)) {
    hitKeeper(keeper, body.x);
    if (keeper.standing) carryKeeper(keeper, keeper.safePlace);
  } else if (body.grounded) {
    keeper.safePlace = { x: body.x, y: body.y };
  }
  moveGlow(player - 1, keeper.standing ? { x: body.x, y: body.y - 8 } : undefined);

  if (!free || !keeper.standing || !pressed("b", player)) return false;
  if (frame() - keeper.flashedAt < FLASH_REST) {
    playSound("nothing");
    return false;
  }
  keeper.flashedAt = frame();
  playSound("flash");
  ringOfSparks(body.x, body.y - 8, FLASH_RADIUS);
  return true;
}

/** Takes a heart, unless the keeper was hit just before. `from` is where the blow comes from. */
export function hitKeeper(keeper: Keeper, from: number): void {
  if (!keeper.standing || frame() - keeper.hitAt < SAFE_AFTER_HIT) return;
  const { body } = keeper;
  keeper.hitAt = frame();
  keeper.hearts--;
  body.speedX = body.x < from ? -2.5 : 2.5;
  body.speedY = -2.5;
  shakeCamera(14);
  sparks(body.x, body.y - 8, 8);
  if (keeper.hearts > 0) {
    playSound("hurt");
    return;
  }
  keeper.standing = false;
  playSound("fall");
  puffs(body.x, body.y - 8, 10);
  moveGlow(keeper.player - 1);
}

export function carryKeeper(keeper: Keeper, place: Point): void {
  puffs(keeper.body.x, keeper.body.y - 8, 6);
  keeper.body = newBody(place.x, place.y);
  puffs(place.x, place.y - 8, 6);
}

/** A flame becomes a keeper again, beside the other one. */
export function reviveKeeper(keeper: Keeper, place: Point): void {
  carryKeeper(keeper, place);
  keeper.standing = true;
  keeper.hearts = HEARTS;
  keeper.hitAt = frame();
  keeper.safePlace = { ...place };
  playSound("join");
}

/** A fallen keeper floats behind the one who still stands. */
export function followAsFlame(keeper: Keeper, leader: Keeper): void {
  const { body } = keeper;
  body.x += (leader.body.x - (leader.facesLeft ? -14 : 14) - body.x) * 0.08;
  body.y += (leader.body.y - 12 + Math.sin(frame() / 12) * 4 - body.y) * 0.08;
  roomSprite("small.flame", body.x, body.y, { origin: "center" });
}

export function drawKeeper(keeper: Keeper): void {
  const { body } = keeper;
  const sinceHit = frame() - keeper.hitAt;
  if (sinceHit > STUNNED_BY_HIT && sinceHit < SAFE_AFTER_HIT && sinceHit % 8 < 4) return;
  roomSprite(pictureOf(keeper), body.x, body.y, {
    origin: "bottom",
    flipX: keeper.facesLeft,
    colors: keeper.player === 2 ? "friend" : undefined,
  });
}

function pictureOf(keeper: Keeper): string {
  const { body } = keeper;
  if (frame() - keeper.hitAt <= STUNNED_BY_HIT) return "keeper.hurt";
  if (!body.grounded) return body.speedY < 0 ? "keeper.jump" : "keeper.fall";
  return Math.abs(body.speedX) > 0.3 ? "keeper.walk" : "keeper.stand";
}
