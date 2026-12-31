// A robot that plays instead of the players, to prove that every level can be finished. It is off in the real game.
//
// It plans its way with the same body as the keepers: it tries runs and jumps in its head, from place to place, until
// one of them touches a lantern or the door. It writes the buttons it holds in the log, as rules for "--inputs".

import { frame, log } from "cart-sdk";
import type { Button } from "cart-sdk";
import { isOnThorns, moveBody } from "./body.ts";
import type { Body } from "./body.ts";
import { isHarmful } from "./ghosts.ts";
import type { PlayerNumber } from "./input.ts";
import { FLASH_REST } from "./keeper.ts";
import type { Keeper } from "./keeper.ts";
import { room, touchesDoor, touchesThing } from "./play.ts";
import { world } from "./world.ts";
import type { Point } from "./world.ts";

export const ROBOT: boolean = false;
/** With 2, the robot is also the friend. */
const ROBOT_PLAYERS: number = 1;
/** With true, it also takes every ember before leaving. */
const ROBOT_TAKES_EMBERS: boolean = true;

type Buttons = readonly Button[];

/** A place that the robot can reach, and the buttons that lead to it from the place before. */
interface Place {
  body: Body;
  before: Place | undefined;
  buttons: Buttons[];
  frames: number;
  /** Frames already spent, and a guess of those that remain. */
  cost: number;
}

/** One run or jump: the way, the frames when that way is held, and those when A is held. */
interface Try {
  way: Buttons;
  wayFrames: number;
  jumpFrames: number;
  drops?: boolean;
}

const LONGEST_TRY = 90;
const FLASH_WHEN_NEAR = 46;
const WAYS: readonly Buttons[] = [["left"], ["right"]];
const TRIES: readonly Try[] = [
  { way: [], wayFrames: 0, jumpFrames: 0, drops: true },
  { way: [], wayFrames: 0, jumpFrames: 28 },
  ...WAYS.flatMap((way) => [
    { way, wayFrames: 8, jumpFrames: 0 },
    { way, wayFrames: LONGEST_TRY, jumpFrames: 0 },
    ...[5, 28].flatMap((jumpFrames) => [10, 20, LONGEST_TRY].map((wayFrames) => ({ way, wayFrames, jumpFrames }))),
  ]),
];

/** A search for a way. It is spread over several frames, because the console stops an update that lasts too long. */
interface Search {
  goals: Goals;
  known: Set<string>;
  waiting: Place[];
}
interface Goals {
  places: readonly Point[];
  reached: (body: Body) => boolean;
}
const PLACES_PER_FRAME = 12;

interface Memory {
  search: Search | undefined;
  plan: Buttons[];
  /** hitAt of the keeper when the plan was made: after a hit, it is worth nothing. */
  hitAt: number;
  held: string;
  heldSince: number;
}
const memories: Record<PlayerNumber, Memory> = { 1: newMemory(), 2: newMemory() };

function newMemory(): Memory {
  return { search: undefined, plan: [], hitAt: 0, held: "", heldSince: 0 };
}

export function robotButtons(player: PlayerNumber): Buttons {
  const buttons = player <= ROBOT_PLAYERS ? choose(player) : [];
  writeRule(player, buttons);
  return buttons;
}

/** Writes "120-180 right+a" when the buttons change. */
function writeRule(player: PlayerNumber, buttons: Buttons): void {
  const memory = memories[player];
  const held = buttons.map((name) => (player === 2 ? `2:${name}` : name)).join("+");
  if (held === memory.held) return;
  if (memory.held !== "") log(`RULE ${memory.heldSince}-${frame() - 1} ${memory.held}`);
  memory.held = held;
  memory.heldSince = frame();
}

function choose(player: PlayerNumber): Buttons {
  const memory = memories[player];
  const keeper = room.keepers.find((each) => each.player === player);
  if (keeper === undefined || room.phase !== "playing") {
    // Menus: the friend joins, then the first player goes on.
    memory.plan = [];
    memory.search = undefined;
    return frame() % 120 === (player === 2 ? 60 : 100) ? ["a"] : [];
  }
  if (!keeper.standing) return [];
  if (memory.hitAt !== keeper.hitAt) {
    memory.hitAt = keeper.hitAt;
    memory.plan = [];
    memory.search = undefined;
  }
  if (memory.plan.length === 0) think(memory, keeper);
  const buttons = memory.plan.shift() ?? [];
  return mustFlash(keeper) ? [...buttons, "b"] : buttons;
}

/** Looks for a way, once the keeper stands still. */
function think(memory: Memory, keeper: Keeper): void {
  const { body } = keeper;
  if (!body.grounded || body.speedX !== 0 || frame() - keeper.hitAt < 16) return;
  memory.search ??= {
    goals: goalsOf(keeper),
    known: new Set(),
    waiting: [{ body: { ...body }, before: undefined, buttons: [], frames: 0, cost: 0 }],
  };
  const way = searchWay(memory.search);
  if (way === "later") return;
  memory.search = undefined;
  if (way === "none") log(`NO WAY for player ${keeper.player} in level ${room.level + 1}, from ${body.x}, ${body.y}`);
  else memory.plan = way;
}

function mustFlash(keeper: Keeper): boolean {
  if (frame() - keeper.flashedAt < FLASH_REST) return false;
  return room.ghosts.some((ghost) =>
    isHarmful(ghost) && Math.hypot(ghost.x - keeper.body.x, ghost.y - keeper.body.y + 8) < FLASH_WHEN_NEAR);
}

/** The first player goes to the nearest thing, the second one to the last of the list: they share the work. */
function goalsOf(keeper: Keeper): Goals {
  const embers = ROBOT_TAKES_EMBERS ? world.embers.filter((ember) => !ember.taken) : [];
  const dark = world.lanterns.filter((lantern) => !lantern.lit);
  if (dark.length + embers.length === 0) {
    return { places: [world.door], reached: (body) => body.grounded && touchesDoor(body) };
  }
  const all = [...dark, ...embers];
  const places = keeper.player === 2 ? all.slice(-1) : all;
  return { places, reached: (body) => places.some((place) => touchesThing(body, place)) };
}

function searchWay({ goals, known, waiting }: Search): Buttons[] | "later" | "none" {
  for (let i = 0; i < PLACES_PER_FRAME; i++) {
    if (waiting.length === 0) return "none";
    const cheapest = waiting.reduce((best, place, index) => (place.cost < waiting[best]!.cost ? index : best), 0);
    const place = waiting.splice(cheapest, 1)[0]!;
    if (goals.reached(place.body)) return wayTo(place);
    const key = `${Math.floor(place.body.x / 6)},${place.body.y}`;
    if (known.has(key)) continue;
    known.add(key);
    for (const each of TRIES) {
      const next = imagine(place, each, goals.reached);
      if (next !== undefined) waiting.push({ ...next, cost: next.frames + framesTo(goals.places, next.body) });
    }
  }
  return "later";
}

/** A guess of the frames needed to reach the nearest goal, never too high. */
function framesTo(places: readonly Point[], body: Body): number {
  return Math.min(...places.map((place) => Math.max(Math.abs(place.x - body.x) / 1.7, Math.abs(place.y - body.y) / 5)));
}

function wayTo(last: Place): Buttons[] {
  const way: Buttons[] = [];
  for (let place: Place | undefined = last; place !== undefined; place = place.before) way.unshift(...place.buttons);
  return way;
}

/** Plays one run or jump in the head of the robot. Undefined when it ends badly. */
function imagine(before: Place, each: Try, reached: (body: Body) => boolean): Place | undefined {
  const body = { ...before.body };
  const buttons: Buttons[] = [];
  const isRun = each.jumpFrames === 0 && !each.drops;
  let hasFallen = false;
  for (let i = 0; i < LONGEST_TRY; i++) {
    const now: Button[] = i < each.wayFrames ? [...each.way] : [];
    if (i < each.jumpFrames) now.push("a");
    if (each.drops && i === 0) now.push("down");
    buttons.push(now);
    moveBody(body, {
      direction: Number(now.includes("right")) - Number(now.includes("left")),
      jump: i === 0 && each.jumpFrames > 0,
      jumpHeld: i < each.jumpFrames,
      drop: i === 0 && each.drops === true,
    });
    if (isOnThorns(body)) return undefined;
    if (reached(body)) break;
    if (!body.grounded) hasFallen = true;
    else if (hasFallen ? i > each.jumpFrames : isRun ? i >= Math.min(each.wayFrames, 24) - 1 : i > 2) break;
  }
  if (Math.abs(body.x - before.body.x) + Math.abs(body.y - before.body.y) < 2) return undefined;
  return { body, before, buttons, frames: before.frames + buttons.length, cost: 0 };
}
