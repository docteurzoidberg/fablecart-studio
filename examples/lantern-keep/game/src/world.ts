// The room being played: walls, lanterns, embers, door and ghosts, all read from the map of the level.

import { getTile, image, mapCells, setTile, showMap } from "cart-sdk";

export const TILE = 16;

/** What a cell of the map does to a body. */
type Cell = "empty" | "solid" | "platform" | "thorns";
export type GhostKind = "sideways" | "updown" | "hunter" | "bat" | "king";

export interface Point {
  x: number;
  y: number;
}
export interface Lantern extends Point {
  lit: boolean;
  /** How far its light has spread, in steps of 8 pixels. */
  spread: number;
}
export interface Ember extends Point {
  taken: boolean;
}
interface GhostStart extends Point {
  kind: GhostKind;
}

/** Points are at the bottom of their cell, in the middle: the feet of what stands there. */
export const world = {
  columns: 0,
  rows: 0,
  cells: [] as Cell[],
  start: { x: 0, y: 0 },
  door: { x: 0, y: 0 },
  lanterns: [] as Lantern[],
  embers: [] as Ember[],
  ghosts: [] as GhostStart[],
};

/** The character of each kind of ghost in the maps. */
const GHOST_MARKS: Record<GhostKind, string> = { sideways: "h", updown: "v", hunter: "c", bat: "b", king: "K" };
const MARKS = ["L", "*", "D", "S", ...Object.values(GHOST_MARKS)];

/** Shows the map on plane 1, reads its marks, and finishes its walls. */
export function loadWorld(map: string): void {
  const { columns, rows } = showMap(1, map);
  world.columns = columns;
  world.rows = rows;
  world.lanterns = marks(map, "L").map((point) => ({ ...point, lit: false, spread: 0 }));
  world.embers = marks(map, "*").map((point) => ({ ...point, taken: false }));
  world.door = marks(map, "D")[0] ?? { x: 0, y: 0 };
  world.start = marks(map, "S")[0] ?? { x: 0, y: 0 };
  const kinds = Object.keys(GHOST_MARKS) as GhostKind[];
  world.ghosts = kinds.flatMap((kind) => marks(map, GHOST_MARKS[kind]).map((point) => ({ ...point, kind })));
  finishWalls(new Set(MARKS.flatMap((mark) => mapCells(map, mark)).map(({ column, row }) => row * columns + column)));
}

/** Where the map has this character. */
function marks(map: string, mark: string): Point[] {
  return mapCells(map, mark).map(({ column, row }) => ({ x: column * TILE + TILE / 2, y: (row + 1) * TILE }));
}

/** Floors get an edge, walls get various bricks, and the wall goes on behind the marks. */
function finishWalls(marked: ReadonlySet<number>): void {
  const { columns, rows } = world;
  const stone = image("castle.stone");
  const wall = image("castle.wall");
  const platform = image("castle.platform");
  const thorns = image("castle.thorns");
  const notWalls = [-1, stone, platform, thorns, image("castle.battlements")];

  const drawn: number[] = [];
  for (let i = 0; i < columns * rows; i++) drawn.push(getTile(1, i % columns, Math.floor(i / columns)));
  /** True when there is a wall behind a cell: one of its neighbors shows it. */
  const isInside = (i: number) => [i - 1, i + 1, i - columns, i + columns].some((next) => !notWalls.includes(drawn[next] ?? -1));

  world.cells = drawn.map((tile) => (tile === stone ? "solid" : tile === platform ? "platform" : tile === thorns ? "thorns" : "empty"));
  drawn.forEach((tile, i) => {
    let better = "";
    if (tile === stone && i >= columns && drawn[i - columns] !== stone) better = "castle.floor";
    if (tile === platform && !isInside(i)) better = "castle.platform_outside";
    if (tile === thorns && !isInside(i)) better = "castle.thorns_outside";
    if (tile === wall || (marked.has(i) && isInside(i))) {
      const mix = (i * 7919) % 17;
      better = mix < 2 ? "castle.wall_cracked" : mix < 8 ? "castle.wall_bricks" : "castle.wall";
    }
    if (better) setTile(1, i % columns, Math.floor(i / columns), image(better));
  });
}

/** What is at a point of the room. Its sides are walls, and there is nothing above it. */
export function cellAt(x: number, y: number): Cell {
  const column = Math.floor(x / TILE);
  const row = Math.floor(y / TILE);
  if (column < 0 || column >= world.columns) return "solid";
  if (row < 0) return "empty";
  return world.cells[row * world.columns + column] ?? "solid";
}
