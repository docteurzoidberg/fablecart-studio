// The city of Brassport, read from its map: ground, streets, buildings, trees, and the questions that the rest of the game
// asks about them.
import { getTile, image, loadSprites, mapCells, planeColors, setTile, showMap } from "cart-sdk";
import { DX, DY, hash, pick } from "./util.ts";

// Read when this file is imported: other files need the places of the map for their constants.
loadSprites("sprites.txt");

/** The plane of the city. Cars and people are in front of it. */
export const GROUND = 0;

export const T = 16;
export const { columns: COLS, rows: ROWS } = showMap(GROUND, "city");

// Kinds of ground.
export const SEA = 0;
export const ROAD = 1;
export const SIDEWALK = 2;
export const LAWN = 3;
export const HOUSE = 4;
export const YARD = 5;
export const DOCK = 6;
export const TRAIL = 7;
export const ZEBRA = 8;
export const RAIL = 9;

/** The first image of each kind, in the same order, and how many images of it differ only by their grain. */
const KINDS = ["sea", "road", "walk", "lawn", "house", "yard", "dock", "trail", "zebra", "quay"].map((name) => image(`ground.${name}`));
const GRAINS = [4, 4, 2, 4, 1, 4, 2, 4, 1, 4];

export const ground = new Uint8Array(COLS * ROWS);

// ---- Streets ----

export const NODES = 7;
// First tile of every street, 4 tiles wide. The map has a "+" at the top left of each crossing.
const crossings = mapCells("city", "+");
const RX = crossings.slice(0, NODES).map((cell) => cell.column);
const RY = crossings.filter((_, k) => k % NODES === 0).map((cell) => cell.row);
// Where the street begins when one leaves a crossing up, right, down or left.
const EXIT_X = [0, 4, 0, -1];
const EXIT_Y = [-1, 0, 4, 0];

/** True when a street leaves crossing (i, j) in direction d. */
export function street(i: number, j: number, d: number): boolean {
  return at((RX[i] as number) + (EXIT_X[d] as number), (RY[j] as number) + (EXIT_Y[d] as number)) === ZEBRA;
}
export function nodeX(i: number): number {
  return ((RX[i] as number) + 2) * T;
}
export function nodeY(j: number): number {
  return ((RY[j] as number) + 2) * T;
}

export function kindAt(x: number, y: number): number {
  const c = Math.floor(x / T);
  const r = Math.floor(y / T);
  return c < 0 || r < 0 || c >= COLS || r >= ROWS ? SEA : (ground[r * COLS + c] as number);
}
/** The same as solidAt, for a cell of the map. */
export function solidCell(c: number, r: number): boolean {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false;
  const kind = ground[r * COLS + c];
  return kind === HOUSE || kind === RAIL;
}
/** True where nothing can go: walls and quay rails. */
export function solidAt(x: number, y: number): boolean {
  const kind = kindAt(x, y);
  return kind === HOUSE || kind === RAIL;
}
/** True when nothing solid stands between two points. */
export function clearLine(ax: number, ay: number, bx: number, by: number): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 10);
  for (let s = 1; s < steps; s++) {
    if (kindAt(ax + (dx * s) / steps, ay + (dy * s) / steps) === HOUSE) return false;
  }
  return true;
}

// ---- Buildings and trees ----

export interface Building {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** How much bigger the roof looks than the ground: 0.1 is a house, 0.35 a tower. */
  height: number;
  material: number;
  style: number;
  /** Image on the roof, for the buildings that the player must recognize. */
  sign: string;
  seed: number;
}
export interface Tree {
  x: number;
  y: number;
  size: number;
}
export const buildings: Building[] = [];
export const trees: Tree[] = [];

// Roof styles.
const FLAT = 0;
export const RIDGE = 1;
export const HELIPAD = 2;
export const CONTAINER = 3;
export const SAWTOOTH = 4;

type Look = readonly [height: number, material: number, style: number, sign?: string];
/** What each letter of the map builds. Materials are numbered as in the palettes. */
const BUILDINGS: Record<string, Look | ((c: number, r: number, w: number, h: number) => Look)> = {
  D: (c, r, w, h) => {
    const height = 0.13 + hash(c, r, 4) * 0.2;
    return [height, pick([0, 1, 2, 3, 4, 5, 2, 0], hash(c, r, 3)), height > 0.27 && w > 3 && h > 3 ? HELIPAD : FLAT];
  },
  H: (c, r) => {
    const v = hash(c, r, 7);
    return [0.07 + v * 0.04, v < 0.6 ? 6 : 7, RIDGE];
  },
  X: [0.2, 11, FLAT, "cross"],
  P: [0.2, 3, FLAT, "star"],
  V: [0.17, 1, FLAT, "dollar"],
  Z: [0.09, 5, FLAT, "spraycan"],
  // The garage buys cars: its sign is a car.
  W: [0.1, 4, FLAT, "compact"],
  G: [0.26, 2, HELIPAD],
  O: [0.2, 4, FLAT],
  N: [0.1, 0, SAWTOOTH],
  M: [0.1, 3, SAWTOOTH],
  K: [0.12, 0, FLAT],
  L: [0.12, 3, FLAT],
  Q: [0.12, 4, FLAT],
  A: [0.13, 0, FLAT],
  r: [0.045, 8, CONTAINER],
  b: [0.045, 9, CONTAINER],
  y: [0.045, 10, CONTAINER],
  R: [0.085, 8, CONTAINER],
  B: [0.085, 9, CONTAINER],
  Y: [0.085, 10, CONTAINER],
};

function readBuildings(): void {
  for (const [letter, look] of Object.entries(BUILDINGS)) {
    for (const { column: c, row: r } of mapCells("city", letter)) {
      // Only the top left corner of each rectangle.
      if (at(c - 1, r) === HOUSE || at(c, r - 1) === HOUSE) continue;
      let w = 1;
      let h = 1;
      while (at(c + w, r) === HOUSE) w++;
      while (at(c, r + h) === HOUSE) h++;
      const [height, material, style, sign = ""] = typeof look === "function" ? look(c, r, w, h) : look;
      buildings.push({
        x0: c * T, y0: r * T, x1: (c + w) * T, y1: (r + h) * T, height, material, style, sign,
        seed: Math.floor(hash(c, r, 5) * 1000),
      });
    }
  }
  // Two buildings at the same distance of the camera are drawn in this order.
  buildings.sort((a, b) => a.x0 + a.y0 - b.x0 - b.y0);
}

function plant(letter: string, size: (c: number, r: number) => number): void {
  for (const { column: c, row: r } of mapCells("city", letter)) trees.push({ x: c * T + 8, y: r * T + 8, size: size(c, r) });
}
function readTrees(): void {
  plant("t", (c, r) => 0.8 + hash(c, r, 13) * 0.6);
  plant("T", () => 1.2);
  plant("j", () => 0.8);
  plant("o", () => 0.62);
  // Between two houses, a small tree grows somewhere below its mark.
  for (const { column: c, row: r } of mapCells("city", "i")) {
    const v = hash(c - 3, r, 7);
    trees.push({ x: c * T + 8, y: r * T + 20 + v * 24, size: 0.8 + v * 0.3 });
  }
}

// ---- What the map does not say: grain, curbs, shade ----

/** The images of the sidewalk have a curb on these sides: 1 above, 2 right, 4 below, 8 left. */
const CURBS = [0, 1, 2, 3, 4, 6, 8, 9, 12];
/** Kinds that the buildings shade, with the place of their first image in the sheet "shaded": 7 shapes for each image of the ground. */
const SHADED: Partial<Record<number, number>> = { [SIDEWALK]: 0, [LAWN]: 18 * 7, [YARD]: 22 * 7, [DOCK]: 26 * 7 };

const at = (c: number, r: number): number => ground[r * COLS + c] ?? SEA;
const paved = (kind: number): boolean => kind === ROAD || kind === ZEBRA;

function finish(c: number, r: number): void {
  const kind = at(c, r);
  const grain = Math.floor(hash(c, r, 20) * 4) % (GRAINS[kind] as number);
  let curb = 0;
  if (kind === SIDEWALK) {
    for (let d = 0; d < 4; d++) if (paved(at(c + (DX[d] as number), r + (DY[d] as number)))) curb |= 1 << d;
  }
  const tile = getTile(GROUND, c, r) + Math.max(0, CURBS.indexOf(curb)) * 2 + grain;
  // The light comes from the top left: buildings shade the tile on their right and below them.
  const shade = (at(c - 1, r) === HOUSE ? 1 : 0) + (at(c, r - 1) === HOUSE ? 2 : 0) + (at(c - 1, r - 1) === HOUSE ? 4 : 0);
  const first = SHADED[kind];
  const shaded = shade > 0 && first !== undefined;
  setTile(GROUND, c, r, shaded ? image("shaded", first + (tile - (KINDS[kind] as number)) * 7 + shade - 1) : tile);
}

export function initCity(): void {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const tile = getTile(GROUND, c, r);
      ground[r * COLS + c] = KINDS.filter((first) => first <= tile).length - 1;
    }
  }
  planeColors(GROUND, "ground");
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) finish(c, r);
  readBuildings();
  readTrees();
  makeRoutes();
}

// ---- Finding one's way ----

const INFINITE = 1e9;
const routes = new Float64Array(NODES ** 4);

function makeRoutes(): void {
  const count = NODES * NODES;
  routes.fill(INFINITE);
  for (let j = 0; j < NODES; j++) {
    for (let i = 0; i < NODES; i++) {
      const a = j * NODES + i;
      routes[a * count + a] = 0;
      if (street(i, j, 1)) {
        const length = nodeX(i + 1) - nodeX(i);
        routes[a * count + a + 1] = length;
        routes[(a + 1) * count + a] = length;
      }
      if (street(i, j, 2)) {
        const length = nodeY(j + 1) - nodeY(j);
        routes[a * count + a + NODES] = length;
        routes[(a + NODES) * count + a] = length;
      }
    }
  }
  for (let k = 0; k < count; k++) {
    for (let a = 0; a < count; a++) {
      const first = routes[a * count + k] as number;
      if (first === INFINITE) continue;
      for (let b = 0; b < count; b++) {
        const length = first + (routes[k * count + b] as number);
        if (length < (routes[a * count + b] as number)) routes[a * count + b] = length;
      }
    }
  }
}
/** Length of the drive between two crossings. */
function route(i0: number, j0: number, i1: number, j1: number): number {
  return routes[(j0 * NODES + i0) * NODES * NODES + j1 * NODES + i1] as number;
}
export function nearestNode(x: number, y: number): [number, number] {
  let best = INFINITE;
  let found: [number, number] = [0, 0];
  for (let j = 0; j < NODES; j++) {
    for (let i = 0; i < NODES; i++) {
      const d = Math.abs(nodeX(i) - x) + Math.abs(nodeY(j) - y);
      if (d < best) {
        best = d;
        found = [i, j];
      }
    }
  }
  return found;
}
/** Direction to take at crossing (i, j) to drive to a point, or -1 when it is the closest crossing. */
export function routeDirection(i: number, j: number, x: number, y: number): number {
  const [ti, tj] = nearestNode(x, y);
  let best = INFINITE;
  let found = -1;
  for (let d = 0; d < 4; d++) {
    if (!street(i, j, d)) continue;
    const ni = i + (DX[d] as number);
    const nj = j + (DY[d] as number);
    const length = Math.abs(nodeX(ni) - nodeX(i)) + Math.abs(nodeY(nj) - nodeY(j)) + route(ni, nj, ti, tj);
    if (length < best) {
      best = length;
      found = d;
    }
  }
  return i === ti && j === tj ? -1 : found;
}

/** Name of the district around a point. */
export function district(x: number, y: number): string {
  const c = x / T;
  const r = y / T;
  if (r < 7 || r > 103 || c < 7 || c > 107) return "THE BAY";
  if (r > 40 && r < 51) return "RUST RIVER";
  if (r < 46) return c < 40 ? "GULL HEIGHTS" : c < 74 ? "MIDTOWN" : "COPPERGATE";
  if (r > 84 && c > 74) return "SALT DOCKS";
  if (r < 68 && c > 40 && c < 74) return "LANTERN PARK";
  return c < 40 ? "TIN ROW" : c < 74 ? "BANKSIDE" : "EASTMOOR";
}
