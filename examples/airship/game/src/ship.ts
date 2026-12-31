import { SIZE } from "./land.ts";

export interface Ship {
  /** Place on the map of the country. */
  x: number;
  y: number;
  /** Degrees, clockwise: 0 goes to the top of the map. */
  angle: number;
  turn: number;
  /** From 0 to 1. */
  height: number;
  speed: number;
  /** Pixels flown since the start. */
  way: number;
}

/** Where a point of the map is for someone at (x, y) who looks towards `angle`. The map repeats: the closest one counts. */
export function seenFrom(x: number, y: number, angle: number, [px, py]: readonly number[]): { ahead: number; right: number } {
  const near = (distance: number) => ((distance + SIZE * 1.5) % SIZE) - SIZE / 2;
  const dx = near(px! - x), dy = near(py! - y), radians = (angle * Math.PI) / 180;
  const sin = Math.sin(radians), cos = Math.cos(radians);
  return { ahead: dx * sin - dy * cos, right: dx * cos + dy * sin };
}
