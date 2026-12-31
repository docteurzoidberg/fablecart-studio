// The part of the room that is on the screen, and the sprites placed in the room.

import { scroll, sprite } from "cart-sdk";
import type { SpriteOptions } from "cart-sdk";
import { TILE, world } from "./world.ts";
import type { Point } from "./world.ts";

export const SCREEN_WIDTH = 320;
export const SCREEN_HEIGHT = 240;
/** Sprites are at most this large. */
const MARGIN = 32;
/** The sky moves slower than the room: it is far. */
const SKY_SPEED = 0.15;

/** Top left corner of the screen in the room. */
export const camera = { x: 0, y: 0 };
let shaking = 0;

function clampedView(target: Point): Point {
  return {
    x: Math.max(0, Math.min(world.columns * TILE - SCREEN_WIDTH, target.x - SCREEN_WIDTH / 2)),
    y: Math.max(0, Math.min(world.rows * TILE - SCREEN_HEIGHT, target.y - SCREEN_HEIGHT / 2)),
  };
}

export function placeCamera(target: Point): void {
  Object.assign(camera, clampedView(target));
  shaking = 0;
  scrollPlanes(0);
}

/** Goes softly towards a point. */
export function followWithCamera(target: Point): void {
  const view = clampedView(target);
  camera.x += (view.x - camera.x) * 0.12;
  camera.y += (view.y - camera.y) * 0.12;
  shaking = Math.max(0, shaking - 1);
  scrollPlanes(shaking > 0 ? ((shaking % 4) - 1.5) * 1.5 : 0);
}

export function shakeCamera(frames: number): void {
  shaking = frames;
}

function scrollPlanes(shake: number): void {
  const x = Math.round(camera.x + shake);
  const y = Math.round(camera.y);
  scroll(0, Math.round(camera.x * SKY_SPEED), 0);
  for (const plane of [1, 2, 3] as const) scroll(plane, x, y);
}

export function toScreen(point: Point): Point {
  return { x: point.x - Math.round(camera.x), y: point.y - Math.round(camera.y) };
}

export function isOnScreen(point: Point, margin: number): boolean {
  const { x, y } = toScreen(point);
  return x > -margin && x < SCREEN_WIDTH + margin && y > -margin && y < SCREEN_HEIGHT + margin;
}

/** Shows a sprite at a point of the room. */
export function roomSprite(image: number | string, x: number, y: number, options: SpriteOptions): void {
  const point = { x, y };
  if (!isOnScreen(point, MARGIN)) return;
  const screen = toScreen(point);
  sprite(image, screen.x, screen.y, options);
}
