// The light of the lanterns.
//
// The same room is shown three times: plane 1 in the cold light of the night, plane 2 in a dim light, plane 3 in a warm
// light. Planes 2 and 3 are empty at first: lighting a place is showing its tiles there. They are made of quarters of
// tiles, so that the light has round edges.

import { getTile, image, planeColors, planeTiles, setTile } from "cart-sdk";
import { world } from "./world.ts";
import type { Lantern } from "./world.ts";

const LIGHT_STEP = 8;
/** How far a lantern lights the room, in steps. The last DIM_STEPS are dim. */
export const LANTERN_REACH = 13;
const DIM_STEPS = 4;
/** From the foot of a lantern to its flame, in pixels. */
const LANTERN_HEIGHT = 16;
const GLOW_WARM = 3;
const GLOW_DIM = 5;

/** Images of assets/sheets/castle.txt. */
const CASTLE_IMAGES = 20;

/** 0: cold, 1: dim, 2: warm. */
type Light = 0 | 1 | 2;

let columns = 0;
let rows = 0;
/** The light of the lanterns, which stays in place. */
let still: Light[] = [];
/** The light on the screen, with the glow of the keepers added. */
let shown: Light[] = [];
/** The small light that each keeper carries, in steps. */
let glows: ({ column: number; row: number } | undefined)[] = [];

/** For each image of the castle, the place of its first quarter in the sheet "quarters". */
const quarters = new Map<number, number>();

/** Puts the whole room in the dark. Call it after loadWorld. */
export function darken(): void {
  columns = world.columns * 2;
  rows = world.rows * 2;
  still = new Array<Light>(columns * rows).fill(0);
  shown = [...still];
  glows = [];
  for (let i = 0; i < CASTLE_IMAGES; i++) quarters.set(image("castle", i), i * 4);
  planeTiles(2, columns, rows, LIGHT_STEP);
  planeTiles(3, columns, rows, LIGHT_STEP);
  planeColors(1, "cold");
  planeColors(2, "dim");
  planeColors(3, "warm");
}

/** True where the ghosts do not dare to go. */
export function isWarm(x: number, y: number): boolean {
  return still[Math.floor(y / LIGHT_STEP) * columns + Math.floor(x / LIGHT_STEP)] === 2;
}

/** Makes the light of a lantern one step larger: only the new ring is computed. */
export function spreadLight(lantern: Lantern): void {
  lantern.spread++;
  lightRing(lantern.x, lantern.y - LANTERN_HEIGHT, lantern.spread, 1);
  lightRing(lantern.x, lantern.y - LANTERN_HEIGHT, lantern.spread - DIM_STEPS, 2);
}

function lightRing(x: number, y: number, radius: number, light: Light): void {
  if (radius <= 0) return;
  const centerColumn = Math.floor(x / LIGHT_STEP);
  const centerRow = Math.floor(y / LIGHT_STEP);
  const inner = radius - 1;
  for (let row = Math.max(0, centerRow - radius); row <= Math.min(rows - 1, centerRow + radius); row++) {
    const height = row - centerRow;
    const far = Math.floor(Math.sqrt(radius * radius - height * height));
    const near = Math.abs(height) > inner ? 0 : Math.floor(Math.sqrt(inner * inner - height * height));
    for (let distance = near; distance <= far; distance++) {
      lightCell(centerColumn - distance, row, light);
      lightCell(centerColumn + distance, row, light);
    }
  }
}

function lightCell(column: number, row: number, light: Light): void {
  if (column < 0 || column >= columns) return;
  const cell = row * columns + column;
  if ((still[cell] ?? 0) >= light) return;
  still[cell] = light;
  showCell(column, row);
}

/** Removes the light around a lantern that has just gone out, except where another lantern shines. */
export function removeLight(lantern: Lantern): void {
  const centerColumn = Math.floor(lantern.x / LIGHT_STEP);
  const centerRow = Math.floor((lantern.y - LANTERN_HEIGHT) / LIGHT_STEP);
  const lit = world.lanterns.filter((each) => each.lit);
  const lastColumn = Math.min(columns - 1, centerColumn + LANTERN_REACH);
  const lastRow = Math.min(rows - 1, centerRow + LANTERN_REACH);
  for (let row = Math.max(0, centerRow - LANTERN_REACH); row <= lastRow; row++) {
    for (let column = Math.max(0, centerColumn - LANTERN_REACH); column <= lastColumn; column++) {
      still[row * columns + column] = lightOfLanterns(column, row, lit);
      showCell(column, row);
    }
  }
}

function lightOfLanterns(column: number, row: number, lit: readonly Lantern[]): Light {
  let light: Light = 0;
  for (const lantern of lit) {
    const across = column - Math.floor(lantern.x / LIGHT_STEP);
    const down = row - Math.floor((lantern.y - LANTERN_HEIGHT) / LIGHT_STEP);
    const distance = across * across + down * down;
    const warm = lantern.spread - DIM_STEPS;
    if (warm > 0 && distance <= warm * warm) return 2;
    if (distance <= lantern.spread * lantern.spread) light = 1;
  }
  return light;
}

/** Moves the glow of a keeper, or removes it when there is no place. */
export function moveGlow(keeper: number, place?: { x: number; y: number }): void {
  const old = glows[keeper];
  const next = place && { column: Math.floor(place.x / LIGHT_STEP), row: Math.floor(place.y / LIGHT_STEP) };
  if (old?.column === next?.column && old?.row === next?.row) return;
  glows[keeper] = next;
  if (old) showAround(old.column, old.row);
  if (next) showAround(next.column, next.row);
}

function showAround(centerColumn: number, centerRow: number): void {
  for (let row = Math.max(0, centerRow - GLOW_DIM); row <= Math.min(rows - 1, centerRow + GLOW_DIM); row++) {
    const last = Math.min(columns - 1, centerColumn + GLOW_DIM);
    for (let column = Math.max(0, centerColumn - GLOW_DIM); column <= last; column++) showCell(column, row);
  }
}

function showCell(column: number, row: number): void {
  const cell = row * columns + column;
  const light = lightOf(column, row, still[cell] ?? 0);
  const before = shown[cell] ?? 0;
  if (light === before) return;
  shown[cell] = light;
  const picture = quarter(column, row);
  if (light >= 1 !== before >= 1) setTile(2, column, row, light >= 1 ? picture : -1);
  if (light === 2 || before === 2) setTile(3, column, row, light === 2 ? picture : -1);
}

function lightOf(column: number, row: number, lanterns: Light): Light {
  let light = lanterns;
  for (const glow of glows) {
    if (glow === undefined || light === 2) continue;
    const across = column - glow.column;
    const down = row - glow.row;
    const distance = across * across + down * down;
    if (distance <= GLOW_WARM * GLOW_WARM) light = 2;
    else if (distance <= GLOW_DIM * GLOW_DIM) light = 1;
  }
  return light;
}

/** The image of a quarter of a tile. A tile is cut into 4: top left, top right, bottom left, bottom right. */
function quarter(column: number, row: number): number {
  const first = quarters.get(getTile(1, column >> 1, row >> 1));
  return first === undefined ? -1 : image("quarters", first + (row % 2) * 2 + (column % 2));
}
