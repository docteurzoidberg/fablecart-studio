// The market being played: houses, stalls, fish, boxes and walks, all read from the map of the level.

import { getTile, image, mapCells, setTile, showMap } from "cart-sdk";

export const TILE = 16;

export interface Point {
  x: number;
  y: number;
}
export interface Cell {
  column: number;
  row: number;
}
/** "low" stops the walkers but not their eyes. A box stops the merchants, not the cat. */
type Kind = "open" | "solid" | "low" | "box";
export interface Fish extends Point {
  golden: boolean;
  state: "stall" | "carried" | "home";
}
/** The walk of a merchant: cells in order. A loop goes on from its last cell to its first one. */
export interface Walk {
  cells: Cell[];
  loops: boolean;
}

export const world = {
  columns: 0,
  rows: 0,
  kinds: [] as Kind[],
  start: { x: 0, y: 0 },
  den: { x: 0, y: 0 },
  fish: [] as Fish[],
  boxes: [] as Point[],
  dogs: [] as Point[],
  pigeons: [] as Point[],
  walks: [] as Walk[],
  fountain: undefined as Point | undefined,
};

const SOLID = ["#", "H", "x", "O", "P", "1", "2", "3", "4", "o", "p", "v", "k", "w", "y", "F", "G"];
const LOW = ["~", "W"];
const WALKERS = ["a", "b", "c", "d", "e"];

export function centerOf({ column, row }: Cell): Point {
  return { x: column * TILE + TILE / 2, y: row * TILE + TILE / 2 };
}

export function cellOf({ x, y }: Point): Cell {
  return { column: Math.floor(x / TILE), row: Math.floor(y / TILE) };
}

export function kindAt(column: number, row: number): Kind {
  if (column < 0 || row < 0 || column >= world.columns || row >= world.rows) return "solid";
  return world.kinds[row * world.columns + column]!;
}

/** Shows the map on plane 1, reads its marks, and finishes its drawing. */
export function loadWorld(map: string): void {
  const { columns, rows } = showMap(1, map);
  world.columns = columns;
  world.rows = rows;
  world.kinds = Array.from({ length: columns * rows }, () => "open" as Kind);
  const fill = (letters: readonly string[], kind: Kind) => {
    for (const letter of letters) for (const cell of mapCells(map, letter)) world.kinds[cell.row * columns + cell.column] = kind;
  };
  fill(SOLID, "solid");
  fill(LOW, "low");
  fill(["["], "box");

  const points = (letter: string) => mapCells(map, letter).map(centerOf);
  world.start = points("S")[0] ?? { x: 160, y: 120 };
  world.den = points("H")[0] ?? world.start;
  world.boxes = points("[");
  world.dogs = points("@");
  world.pigeons = points("*");
  world.fish = [
    ...points("F").map((point) => ({ ...point, golden: false, state: "stall" as const })),
    ...points("G").map((point) => ({ ...point, golden: true, state: "stall" as const })),
  ];
  world.walks = WALKERS.flatMap((letter) => readWalk(mapCells(map, letter), mapCells(map, letter.toUpperCase())[0]));
  const basin = mapCells(map, "W")[0];
  world.fountain = basin && { x: (basin.column + 1) * TILE, y: (basin.row + 1) * TILE };
  finishDrawing(map);
}

/** Follows the line of small letters from its capital. */
function readWalk(line: readonly Cell[], start: Cell | undefined): Walk[] {
  if (start === undefined) return [];
  const cells = [start];
  const waiting = [...line];
  for (;;) {
    const last = cells[cells.length - 1]!;
    const next = waiting.findIndex((cell) => areNeighbors(cell, last));
    if (next < 0) break;
    cells.push(...waiting.splice(next, 1));
  }
  return [{ cells, loops: cells.length > 3 && areNeighbors(cells[cells.length - 1]!, start) }];
}

function areNeighbors(a: Cell, b: Cell): boolean {
  return Math.abs(a.column - b.column) + Math.abs(a.row - b.row) === 1;
}

/** Houses get a front, awnings get ends, and the ground gets stones, in the shade below what is high. */
function finishDrawing(map: string): void {
  const { columns, rows } = world;
  const at = (column: number, row: number) => getTile(1, column, row);
  const roof = image("world.roof");
  const fronts = [image("world.wall"), image("world.window"), image("world.beam"), image("world.window"), image("world.door")];
  const stones = image("world.stones");
  const shaded = image("world.shaded");
  const changes: [number, number, number][] = [];

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const tile = at(column, row);
      const mix = (column * 7919 + row * 104729 + column * row * 31) % 97;
      if (tile === roof) {
        const below = row + 1 < rows ? kindAt(column, row + 1) : "solid";
        if (below !== "solid") changes.push([column, row, fronts[mix % fronts.length]!]);
        else if (mix < 30) changes.push([column, row, roof + 1]);
      } else if (tile === -1) {
        const above = row > 0 ? kindAt(column, row - 1) : "open";
        changes.push([column, row, (above === "solid" ? shaded : stones) + (mix % 4)]);
      }
    }
  }
  for (const letter of ["1", "2", "3", "4"]) {
    const cells = mapCells(map, letter);
    const has = (column: number, row: number) => cells.some((cell) => cell.column === column && cell.row === row);
    for (const { column, row } of cells) {
      if (!has(column - 1, row)) changes.push([column, row, at(column, row) - 1]);
      else if (!has(column + 1, row)) changes.push([column, row, at(column, row) + 1]);
    }
  }
  for (const { column, row } of mapCells(map, "~")) {
    if (kindAt(column, row - 1) !== "low") changes.push([column, row, image("world.quay")]);
    else if ((column * 5 + row * 3) % 4 < 2) changes.push([column, row, at(column, row) + 1]);
  }
  const basin = mapCells(map, "W")[0];
  if (basin) {
    for (const { column, row } of mapCells(map, "W")) {
      changes.push([column, row, image("world.fountain") + (column - basin.column) + 2 * (row - basin.row)]);
    }
  }
  for (const [column, row, tile] of changes) setTile(1, column, row, tile);
}

/** How far one can see from a point in a direction, up to `longest`. Boxes and water do not stop the eyes. */
export function castRay(x: number, y: number, dirX: number, dirY: number, longest: number): number {
  let column = Math.floor(x / TILE);
  let row = Math.floor(y / TILE);
  const stepX = dirX > 0 ? 1 : -1;
  const stepY = dirY > 0 ? 1 : -1;
  const everyX = dirX === 0 ? Infinity : TILE / Math.abs(dirX);
  const everyY = dirY === 0 ? Infinity : TILE / Math.abs(dirY);
  let nextX = dirX === 0 ? Infinity : ((column + (dirX > 0 ? 1 : 0)) * TILE - x) / dirX;
  let nextY = dirY === 0 ? Infinity : ((row + (dirY > 0 ? 1 : 0)) * TILE - y) / dirY;
  for (;;) {
    const far = Math.min(nextX, nextY);
    if (far >= longest) return longest;
    if (nextX < nextY) {
      column += stepX;
      nextX += everyX;
    } else {
      row += stepY;
      nextY += everyY;
    }
    if (kindAt(column, row) === "solid") return far;
  }
}

const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;

/** The way of a merchant between two cells, without the first one. When the goal is closed, the way to its closest side. */
export function findWay(from: Cell, to: Cell): Cell[] {
  const { columns } = world;
  const first = from.row * columns + from.column;
  const goal = to.row * columns + to.column;
  if (first === goal) return [];
  const before = new Map<number, number>([[goal, goal]]);
  // From the goal to the merchant: the way is then read in the right order.
  let border = [goal];
  while (border.length > 0) {
    const next: number[] = [];
    for (const here of border) {
      const column = here % columns;
      const row = (here - column) / columns;
      for (const [across, down] of SIDES) {
        const there = here + across + down * columns;
        if (before.has(there)) continue;
        if (there !== first && kindAt(column + across, row + down) !== "open") continue;
        before.set(there, here);
        if (there === first) {
          const way: Cell[] = [];
          for (let step = here; ; step = before.get(step)!) {
            const cell = { column: step % columns, row: Math.floor(step / columns) };
            if (kindAt(cell.column, cell.row) === "open") way.push(cell);
            if (step === goal) return way;
          }
        }
        next.push(there);
      }
    }
    border = next;
  }
  return [];
}
