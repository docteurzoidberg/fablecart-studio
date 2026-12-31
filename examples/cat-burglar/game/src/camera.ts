// The part of the market that is on the screen, and the sprites placed in the market.

import { scroll, sprite } from "cart-sdk";
import type { SpriteOptions } from "cart-sdk";
import { TILE, world } from "./world.ts";
import type { Point } from "./world.ts";

export const SCREEN_WIDTH = 320;
export const SCREEN_HEIGHT = 240;
/** The bar at the top hides nothing of the market. */
export const BAR = 16;
const MARGIN = 24;

/** Top left corner of the screen in the market, in whole pixels. */
export const camera = { x: 0, y: 0 };
const exact = { x: 0, y: 0 };
let shaking = 0;

function clampedView(target: Point, top: number): Point {
  return {
    x: Math.max(0, Math.min(world.columns * TILE - SCREEN_WIDTH, target.x - SCREEN_WIDTH / 2)),
    y: Math.max(-top, Math.min(world.rows * TILE - SCREEN_HEIGHT, target.y - (SCREEN_HEIGHT + top) / 2)),
  };
}

export function placeCamera(target: Point, top = BAR): void {
  Object.assign(exact, clampedView(target, top));
  shaking = 0;
  show();
}

/** Goes softly towards a point. */
export function followWithCamera(target: Point): void {
  const view = clampedView(target, BAR);
  exact.x += (view.x - exact.x) * 0.1;
  exact.y += (view.y - exact.y) * 0.1;
  shaking = Math.max(0, shaking - 1);
  show();
}

export function shakeCamera(frames: number): void {
  shaking = frames;
}

function show(): void {
  camera.x = Math.round(exact.x + (shaking > 0 ? ((shaking % 4) - 1.5) * 1.5 : 0));
  camera.y = Math.round(exact.y);
  scroll(1, camera.x, camera.y);
}

export function isOnScreen(x: number, y: number, margin: number): boolean {
  return x > camera.x - margin && x < camera.x + SCREEN_WIDTH + margin && y > camera.y - margin && y < camera.y + SCREEN_HEIGHT + margin;
}

/** Shows a sprite at a point of the market, in front of the stalls. */
export function marketSprite(image: number | string, x: number, y: number, options: SpriteOptions): void {
  if (!isOnScreen(x, y, MARGIN)) return;
  sprite(image, Math.round(x) - camera.x, Math.round(y) - camera.y, { priority: 1, ...options });
}
