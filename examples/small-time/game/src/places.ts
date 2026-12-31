// The places of the story: each one is a letter of assets/maps/city.txt.
import { mapCells } from "cart-sdk";
import { T } from "./city.ts";

export interface Place {
  x: number;
  y: number;
}
/**
 * The places drawn with a letter, from top to bottom. The letter gives a cell, and each pair the exact point, in pixels from the
 * corner of this cell: in the street in front of a door, for example. Without a pair, it is the middle of the cell.
 */
function marks(letter: string, ...points: [number, number][]): Place[] {
  return mapCells("city", letter).map((cell, k) => {
    const [dx, dy] = points[k] ?? [T / 2, T / 2];
    return { x: cell.column * T + dx, y: cell.row * T + dy };
  });
}
const mark = (letter: string, dx: number, dy: number): Place => marks(letter, [dx, dy])[0] as Place;

export const START = mark("s", 14, 8);
export const FIRST_CAR = mark("c", 14, -8);
export const HOSPITAL = mark("x", 0, 8);
export const STATION = mark("q", 15.36, 8);
export const GARAGE = mark("w", 26, 0);
export const SPRAY_SHOP = mark("z", 0, -10);
export const BANK = mark("v", -10, 0);
export const HIDEOUT = mark("u", -10, 0);
export const PARK = mark("k", 0, 0);
export const DOCKS = mark("d", 8, 0);
export const BOAT = mark("e", 0, 4);
export const PHONES = marks("p", [15.36, 8], [12.8, 8], [9.6, 8], [8, 13.44]);

// For one job only.
export const SHOPS = marks("f", [0, 26], [6.4, -10], [0, 26]);
export const VAN = mark("n", 24, 0);
export const VIPERA = mark("l", 0, 24);
export const BARONESS = mark("a", 0, -19);

export const GUNS = marks("g", [8, 0], [8, 0], [12.8, 8], [3.2, 8]);
export const MACHINE_GUNS = marks("m", [0, 8], [8, 3.2], [0, 8]);
export const FIRST_AID = [PARK, ...marks("h", [8, 8], [8, 3.2], [6.4, 8])];
export const BRIBES = marks("$", [8, 0], [3.2, 8], [8, 0]);
