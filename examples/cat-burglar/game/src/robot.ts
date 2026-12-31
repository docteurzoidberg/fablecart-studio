// A robot that plays instead of the player, to prove that every market can be robbed. It is off in the real game.
//
// It knows where the merchants will be: it plays their walk ahead, and looks for the way that they never see, step by step,
// waiting when it must. It writes the buttons it holds in the log, as rules for "--inputs".

import { frame, log } from "cart-sdk";
import type { Button } from "cart-sdk";
import { LEASH, dogs, flocks } from "./animals.ts";
import { MEOW_REST, STRENGTH, WALK_SPEED, carriedWeight, cat, speedLeft, weightOf } from "./cat.ts";
import { foresee, isChased, merchants, sightOf, turnBetween, widthOf } from "./merchants.ts";
import type { Merchant } from "./merchants.ts";
import { game } from "./play.ts";
import { TILE, castRay, cellOf, centerOf, kindAt, world } from "./world.ts";
import type { Cell, Point } from "./world.ts";

export const ROBOT: boolean = false;
/** "win" robs every market. "lose" walks to the closest merchant. */
const ROBOT_WANTS: "win" | "lose" = "win";

/** How many cells it looks ahead, and how many of them in one frame: the console stops an update that lasts too long. */
const STEPS = 64;
const STEPS_PER_FRAME = 8;
const THINKING = STEPS / STEPS_PER_FRAME;
const SEEN = 40;
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

let held: readonly Button[] = [];
let heldSince = 0;
let plan: number[] = [];
let plannedAt = 0;
let stepFrames = 13;
let plannedFor = "";
let search: Search | undefined;

/** A plan being made. The cat stands still in the meantime. */
interface Search {
  step: number;
  layer: Map<number, number>;
  before: Map<number, number>[];
  copies: Merchant[];
  far: Map<number, number>;
  always: Map<number, number>;
  bestCost: number;
  bestCell: number;
  bestStep: number;
}

export function robotButtons(): readonly Button[] {
  const buttons = choose();
  if (buttons.join() !== held.join()) {
    if (held.length > 0) log(`${heldSince}-${frame() - 1} ${held.join("+")}`);
    held = buttons;
    heldSince = frame();
  }
  return buttons;
}

function choose(): readonly Button[] {
  if (game.phase !== "play") {
    plan = [];
    return frame() % 60 === 0 ? ["a"] : [];
  }
  if (ROBOT_WANTS === "lose") return towards(merchants[0]!);
  if (isChased()) return flee();
  if (cat.hidden && merchants.some((merchant) => merchant.mode !== "walk" && merchant.mode !== "back" && isNear(merchant, 110))) {
    plan = [];
    return [];
  }

  const situation = merchants.map((merchant) => merchant.mode).join() + cat.carried.length + game.lives;
  if (situation !== plannedFor) search = undefined;
  const step = Math.floor((frame() - plannedAt) / stepFrames);
  if (plan.length === 0 || step >= plan.length - 1 || step > 20 || situation !== plannedFor) {
    // Beside a fish, she goes against its stall.
    const fish = touchable();
    if (fish) return towards(fish);
    plannedFor = situation;
    plan = [];
    if (search === undefined || search.step > STEPS) search = startSearch();
    for (let i = 0; i < STEPS_PER_FRAME; i++) searchStep(search);
    if (search.step > STEPS) {
      plan = planOf(search);
      if (search.bestCost > SEEN && canCall()) {
        plan = [];
        return ["b"];
      }
    }
    return [];
  }
  return towards(centerOf(cellAt(plan[step + 1]!)));
}

function isNear(point: Point, far: number): boolean {
  return Math.hypot(point.x - cat.x, point.y - cat.y) < far;
}

/** No quiet way: a meow from a hidden place makes a guard leave. */
function canCall(): boolean {
  const onlyGold = wantedFish().length > 0 && wantedFish().every((fish) => fish.golden);
  if (!onlyGold || dogs.some((dog) => isNear(dog, 130))) return false;
  return frame() - cat.meowedAt > MEOW_REST && merchants.some((merchant) => isNear(merchant, 120)) && !merchants.some((merchant) => isNear(merchant, 60) || merchant.mode === "search");
}

function indexOf({ column, row }: Cell): number {
  return row * world.columns + column;
}

function cellAt(index: number): Cell {
  return { column: index % world.columns, row: Math.floor(index / world.columns) };
}

function isFree({ column, row }: Cell): boolean {
  const kind = kindAt(column, row);
  return kind === "open" || kind === "box";
}

function wantedFish() {
  return carriedWeight() >= 2 ? [] : world.fish.filter((one) => one.state === "stall" && weightOf(one) + carriedWeight() <= STRENGTH);
}

function touchable() {
  return wantedFish().find((fish) => {
    const across = Math.abs(fish.x - cat.x);
    const down = Math.abs(fish.y - cat.y);
    return Math.max(across, down) < 19 && Math.min(across, down) < 7;
  });
}

/** The cells beside the fish that she can still carry, or the one of the den. */
function wantedCells(): Cell[] {
  const fish = wantedFish();
  if (fish.length === 0) return [cellOf({ x: world.den.x, y: world.den.y + TILE })];
  return fish.flatMap((one) => {
    const { column, row } = cellOf(one);
    return SIDES.map(([across, down]) => ({ column: column + across, row: row + down })).filter(isFree);
  });
}

function towards(point: Point): readonly Button[] {
  const buttons: Button[] = [];
  if (point.x < cat.x - 1) buttons.push("left");
  if (point.x > cat.x + 1) buttons.push("right");
  if (point.y < cat.y - 1) buttons.push("up");
  if (point.y > cat.y + 1) buttons.push("down");
  return buttons;
}

/** For each cell, how many cells there are to the closest goal. */
function distances(goals: readonly Cell[]): Map<number, number> {
  const far = new Map(goals.map((goal) => [indexOf(goal), 0]));
  const waiting = goals.map(indexOf);
  for (const here of waiting) {
    const { column, row } = cellAt(here);
    for (const [across, down] of SIDES) {
      const cell = { column: column + across, row: row + down };
      if (!isFree(cell) || far.has(indexOf(cell))) continue;
      far.set(indexOf(cell), far.get(here)! + 1);
      waiting.push(indexOf(cell));
    }
  }
  return far;
}

/** Runs to the closest box, away from whoever runs after her. */
function flee(): readonly Button[] {
  plan = [];
  if (cat.hidden) return [];
  const far = distances(world.boxes.map(cellOf));
  const { column, row } = cellOf(cat);
  const worth = (cell: Cell) => {
    const center = centerOf(cell);
    const closest = Math.min(...merchants.filter((merchant) => merchant.mode === "chase").map((merchant) => Math.hypot(merchant.x - center.x, merchant.y - center.y)));
    return (far.get(indexOf(cell)) ?? 99) + (closest < 60 ? (60 - closest) / 4 : 0);
  };
  const best = SIDES.map(([across, down]) => ({ column: column + across, row: row + down })).filter(isFree).sort((a, b) => worth(a) - worth(b))[0];
  const buttons = best ? towards(centerOf(best)) : [];
  const isPressed = merchants.some((merchant) => merchant.mode === "chase" && isNear(merchant, 45));
  return isPressed && frame() % 2 === 0 ? [...buttons, "a"] : buttons;
}

/** Looks for the cheapest list of cells, one for each step of time. */
function startSearch(): Search {
  stepFrames = Math.ceil(TILE / (WALK_SPEED * speedLeft())) + 1;
  plannedAt = frame() + THINKING;
  const copies = merchants.map((merchant) => ({ ...merchant, steps: [...merchant.steps] }));
  for (let now = frame(); now < plannedAt; now++) for (const copy of copies) foresee(copy, now);
  const start = indexOf(cellOf(cat));
  return {
    step: 1, layer: new Map([[start, 0]]), before: [], copies, far: distances(wantedCells()), always: alwaysBad(),
    bestCost: Infinity, bestCell: start, bestStep: 0,
  };
}

function searchStep(search: Search): void {
  const { step, copies, far, always } = search;
  for (let i = 0; i < stepFrames; i++) for (const copy of copies) foresee(copy, plannedAt + (step - 1) * stepFrames + i);
  const seen = new Map<number, number>();
  const next = new Map<number, number>();
  const from = new Map<number, number>();
  const visit = (cell: number, cost: number, previous: number) => {
    let bad = seen.get(cell);
    if (bad === undefined) {
      bad = (always.get(cell) ?? 0) + dangerOf(cellAt(cell), copies);
      seen.set(cell, bad);
    }
    const total = cost + bad;
    if (total >= (next.get(cell) ?? Infinity)) return;
    next.set(cell, total);
    from.set(cell, previous);
  };
  for (const [cell, cost] of search.layer) {
    visit(cell, cost + 1, cell);
    const { column, row } = cellAt(cell);
    for (const [across, down] of SIDES) {
      const beside = { column: column + across, row: row + down };
      if (isFree(beside)) visit(indexOf(beside), cost + 1.1, cell);
    }
  }
  search.before.push(from);
  search.layer = next;
  for (const [cell, cost] of next) {
    const left = far.get(cell) ?? 200;
    if (left > 0 && step < STEPS) continue;
    const total = cost + left * 4;
    if (total >= search.bestCost) continue;
    search.bestCost = total;
    search.bestCell = cell;
    search.bestStep = step;
  }
  search.step++;
}

function planOf(search: Search): number[] {
  const cells = [search.bestCell];
  for (let step = search.bestStep - 1; step >= 0; step--) cells.unshift(search.before[step]!.get(cells[0]!)!);
  return cells;
}

function dangerOf(cell: Cell, copies: readonly Merchant[]): number {
  const { x, y } = centerOf(cell);
  let danger = 0;
  for (const merchant of copies) {
    const far = Math.hypot(x - merchant.x, y - merchant.y);
    if (far > sightOf(merchant) + 14) continue;
    const isWary = merchant.mode !== "walk" && merchant.mode !== "back";
    if (far < 25 || (isWary && far < (merchant.mode === "search" ? 45 : 65))) danger += SEEN;
    const angle = Math.atan2(y - merchant.y, x - merchant.x);
    if (Math.abs(turnBetween(merchant.angle, angle)) > widthOf(merchant) + 0.2) continue;
    if (kindAt(cell.column, cell.row) === "box") continue;
    if (castRay(merchant.x, merchant.y, Math.cos(angle), Math.sin(angle), far) >= far - 5) danger += SEEN;
  }
  return danger;
}

/** The cells near the dogs and the pigeons. */
function alwaysBad(): Map<number, number> {
  const bad = new Map<number, number>();
  const spread = (point: Point, radius: number) => {
    world.kinds.forEach((_, i) => {
      const { x, y } = centerOf(cellAt(i));
      if (Math.hypot(x - point.x, y - point.y) < radius) bad.set(i, SEEN);
    });
  };
  for (const dog of dogs) spread(dog, dog.isAwake ? LEASH + 24 : 30);
  for (const flock of flocks) if (flock[1]!.flewAt < 0) spread(flock[1]!, 30);
  return bad;
}
