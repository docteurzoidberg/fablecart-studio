// From the side: planes that scroll at different speeds. The slow ones look far away.
import { frame, image, loadSprites, planeTiles, scroll, scrollLine, setMap, sprite, unloadSprites } from "cart-sdk";
import type { Ship } from "./ship.ts";
import { mountains, paintSky } from "./sky.ts";

export const title = "FOUR PLANES SCROLL";
export const help = "UP, DOWN: HEIGHT    LEFT, RIGHT: SPEED";

const CLOUDS = [[20, 34, 1.2], [150, 58, 0.8], [260, 24, 1.5], [390, 70, 0.7], [470, 44, 1]] as const;
/** First line of the river, at the bottom of plane 3. */
const RIVER = 215;
let loaded = false;

export function enter(): void {
  if (loaded) unloadSprites("land.sprites.txt");
  loaded = true;
  loadSprites("valley.sprites.txt");
  paintSky(170);
  mountains();
  planeTiles(2, 64, 32, 16);
  setMap(2, Array.from({ length: 64 * 32 }, (_, i) => (i < 64 * 6 ? image("near", i) : -1)));
  planeTiles(3, 32, 32, 16);
  setMap(3, Array.from({ length: 32 * 32 }, (_, i) => (i < 32 * 5 ? image("front", i) : -1)));
}

export function draw(ship: Ship): void {
  scroll(1, ship.way * 0.2, -72);
  scroll(2, ship.way * 0.7, -134);
  scroll(3, ship.way * 1.6, -149);
  // The lines of the river move one by one.
  for (let line = RIVER; line < 229; line++) scrollLine(3, line, Math.sin(frame() / 14 + line * 0.8) * (line - RIVER) * 0.35);

  CLOUDS.forEach(([x, y, zoom], i) => {
    sprite(image("clouds", i % 3), ((x - ship.way * 0.12 * zoom) % 520 + 520) % 520 - 100, y, { priority: 0, zoom, flipX: i % 2 === 1 });
  });
  const y = 122 - ship.height * 72 + Math.sin(frame() / 40) * 3;
  sprite("side.fly", 150 + (ship.speed - 1) * 50, y, { origin: "center", angle: (ship.speed - 1) * 8 + Math.sin(frame() / 55) * 2, priority: 2 });
}
