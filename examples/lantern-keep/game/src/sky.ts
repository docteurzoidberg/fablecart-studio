// The night outside: a fixed picture on plane 0, with a moon and clouds that move in front of it.

import { drawTo, frame, random, rect, sprite, usePalette } from "cart-sdk";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "./camera.ts";

// Entries of the palette, see sprites.txt.
const SKY_TOP = 22;
const SKY_BANDS = 6;
const STARS = 28;
const FAR_HILLS = 29;
const NEAR_HILLS = 30;

/** Paints the sky. Its hills meet at the edges, because the plane repeats when it scrolls. */
export function paintSky(): void {
  drawTo(0);
  const band = Math.ceil(170 / SKY_BANDS);
  for (let y = 0; y < SCREEN_HEIGHT; y++) {
    const color = SKY_TOP + Math.min(SKY_BANDS - 1, Math.floor(y / band));
    rect(0, y, SCREEN_WIDTH, 1, color);
    // The last lines of a band are mixed with the next one.
    const left = band - (y % band);
    if (left <= 6 && color < SKY_TOP + SKY_BANDS - 1) {
      for (let x = y % 2; x < SCREEN_WIDTH; x += left > 3 ? 4 : 2) rect(x, y, 1, 1, color + 1);
    }
  }
  for (let i = 0; i < 70; i++) rect(random(SCREEN_WIDTH), random(130), 1, 1, STARS);
  for (let x = 0; x < SCREEN_WIDTH; x++) {
    const turn = (x / SCREEN_WIDTH) * 2 * Math.PI;
    const far = Math.round(168 + Math.sin(turn * 3) * 10 + Math.sin(turn * 7 + 1) * 5);
    const near = Math.round(194 + Math.sin(turn * 2 + 2) * 9 + Math.sin(turn * 9) * 3);
    rect(x, far, 1, SCREEN_HEIGHT - far, FAR_HILLS);
    rect(x, near, 1, SCREEN_HEIGHT - near, NEAR_HILLS);
  }
}

/** Shows the moon and the clouds, behind the castle. `shift` is how far the camera went. */
export function drawSky(shift: number, withMoon: boolean): void {
  if (withMoon) sprite("moon", 236 - shift * 0.1, 26, { priority: 0 });
  for (let i = 0; i < 3; i++) {
    const width = SCREEN_WIDTH + 64;
    const x = (frame() * (0.08 + i * 0.05) + i * 140 - shift * 0.2 + width * 8) % width;
    sprite("cloud", x - 64, 34 + i * 26, { priority: 0, flipX: i === 1 });
  }
}

/** Makes the warm light tremble a little, as a flame does. */
export function flickerLight(): void {
  if (frame() % 6 === 0) usePalette(random(3) === 0 ? "flicker" : "night");
}
