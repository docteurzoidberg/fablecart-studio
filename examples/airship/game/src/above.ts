// From above: planes that turn and grow around the ship, and sprites that follow them.
import { frame, image, loadSprites, planeOff, planeTiles, scrollLine, setMap, sprite, transform, unloadSprites } from "cart-sdk";
import { HOUSE, LAND, OAK, OBJECTS } from "./land.ts";
import { seenFrom, type Ship } from "./ship.ts";

export const title = "PLANES TURN AND GROW";
export const help = "LEFT, RIGHT: TURN    UP, DOWN: HEIGHT";

/** Where the three clouds of the sheet are, on a map of 32x32 tiles. */
const CLOUDS = [[2, 3, 0], [17, 1, 1], [26, 9, 2], [8, 12, 1], [19, 17, 0], [3, 22, 2], [12, 27, 0], [25, 26, 1]] as const;

export function enter(): void {
  for (let line = 0; line < 240; line++) scrollLine(3, line, 0);
  planeOff(3);
  unloadSprites("valley.sprites.txt");
  loadSprites("land.sprites.txt");
  planeTiles(1, 64, 64, 16);
  setMap(1, LAND.map((tile) => image("land", tile)));
  const cells = new Array<number>(32 * 32).fill(-1);
  for (const [column, row, cloud] of CLOUDS) {
    for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) cells[(row + y) * 32 + ((column + x) % 32)] = image("puffs", y * 12 + cloud * 4 + x);
  }
  planeTiles(2, 32, 32, 16);
  setMap(2, cells);
}

export function draw(ship: Ship): void {
  const zoom = 2.1 - ship.height * 1.35;
  transform(1, ship.x, ship.y, ship.angle, zoom);
  // The clouds are closer: they grow and go by faster.
  transform(2, ship.way * 0.2 + ship.x * 1.5, ship.y * 1.5, ship.angle, zoom * 1.5);

  for (const object of OBJECTS) {
    const { ahead, right } = seenFrom(ship.x, ship.y, ship.angle, object);
    if (Math.hypot(ahead, right) * zoom > 225) continue;
    const kind = object[2];
    sprite(image("things", kind === HOUSE ? 5 : kind === OAK ? 4 : 3), 160 + right * zoom, 120 - ahead * zoom, { origin: "center", priority: 1, angle: -ship.angle, zoom });
  }
  const sway = Math.sin(frame() / 50) * 2 + ship.turn * 14;
  sprite("top.shadow", 160 + 20 * zoom, 120 + 26 * zoom, { origin: "center", priority: 1, angle: sway, zoom: zoom * 0.6 });
  sprite("top", 160, 120, { origin: "center", priority: 2, angle: sway });
}
