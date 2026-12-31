// The black circle that opens and closes the scenes.

import { WINDOW, drawTo, rect } from "cart-sdk";
import { SCREEN_HEIGHT, SCREEN_WIDTH } from "./camera.ts";

const BLACK = 1;
const BAND = 2;
/** A circle of this radius shows the whole screen, wherever its center is. */
const WHOLE_SCREEN = 400;

/** Hides everything outside of a circle. `open` goes from 0 (all black) to 1 (nothing hidden). */
export function drawIris(centerX: number, centerY: number, open: number): void {
  if (open >= 1) return;
  const radius = open <= 0 ? 0 : open * open * WHOLE_SCREEN;
  drawTo(WINDOW);
  for (let y = 0; y < SCREEN_HEIGHT; y += BAND) {
    const height = y - centerY;
    const half = Math.abs(height) >= radius ? 0 : Math.round(Math.sqrt(radius * radius - height * height));
    const left = Math.max(0, Math.round(centerX) - half);
    const right = Math.min(SCREEN_WIDTH, Math.round(centerX) + half);
    if (left > 0) rect(0, y, left, BAND, BLACK);
    if (right < SCREEN_WIDTH) rect(right, y, SCREEN_WIDTH - right, BAND, BLACK);
  }
}
