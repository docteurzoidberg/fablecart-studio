// From behind: the same map becomes the ground. Each line of the screen shows it at its own size.
import { floor, frame, image, planeOff, planeTiles, scroll, setMap, sprite } from "cart-sdk";
import { FIR, LAND, OAK, OBJECTS } from "./land.ts";
import { seenFrom, type Ship } from "./ship.ts";
import { mountains, paintSky } from "./sky.ts";

export const title = "A PLANE BECOMES THE GROUND";
export const help = "LEFT, RIGHT: TURN    UP, DOWN: HEIGHT";

/** Line of the horizon, and how far behind the ship the camera is. */
const HORIZON = 92, BEHIND = 100;

export function enter(): void {
  paintSky(HORIZON);
  mountains();
  planeTiles(2, 64, 64, 16);
  setMap(2, LAND.map((tile) => image("land", tile)));
  planeOff(3);
}

export function draw(ship: Ship): void {
  const radians = (ship.angle * Math.PI) / 180, height = 38 + ship.height * 60;
  const x = ship.x - Math.sin(radians) * BEHIND, y = ship.y + Math.cos(radians) * BEHIND;
  floor(2, x, y, ship.angle, height, HORIZON);
  // The mountains turn with the camera: 1024 pixels for a full turn.
  scroll(1, (ship.angle / 360) * 1024, 95 - HORIZON);

  // On the ground, a point `ahead` is on the line HORIZON + height * 160 / ahead, at the size 160 / ahead.
  OBJECTS.map((object) => ({ ...seenFrom(x, y, ship.angle, object), kind: object[2] }))
    .filter(({ ahead, right }) => ahead > 40 && ahead < 480 && Math.abs(right) < ahead + 30)
    .sort((a, b) => b.ahead - a.ahead)
    .forEach(({ ahead, right, kind }) => {
      const zoom = 160 / ahead;
      const thing = image("things", kind === FIR ? 0 : kind === OAK ? 1 : 2);
      sprite(thing, 160 + right * zoom, HORIZON + height * zoom, { origin: "bottom", priority: 2, zoom: zoom * 1.1 });
    });
  sprite("shade", 160, HORIZON + (height * 160) / BEHIND, { origin: "center", priority: 2, zoom: 1.3 });
  sprite("back.fly", 160 - ship.turn * 14, 118 - ship.height * 22 + Math.sin(frame() / 40) * 3, { origin: "center", priority: 2, angle: ship.turn * 12 });
}
