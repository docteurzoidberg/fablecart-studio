// What the game knows at any moment. Every other file reads and changes it.

export const PARKED = 0;
export const TRAFFIC = 1;
export const COP_CAR = 2;
export const DRIVEN = 3;
export const RUNAWAY = 4;
export const WRECK = 5;

export interface Car {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  model: number;
  /** Its place in the paints of the model. */
  paint: number;
  health: number;
  role: number;
  /** Crossing the driver is going to, and the direction of travel. */
  i: number;
  j: number;
  dir: number;
  /** 0: driving along a street; 1: going through the crossing. */
  leg: number;
  tx: number;
  ty: number;
  stuck: number;
  /** Frames during which the driver ignores obstacles, or backs up when negative. */
  ignore: number;
  burn: number;
  /** Never removed: a job needs it. */
  keep: boolean;
  spot: number;
  blocked: boolean;
  gone: boolean;
}

export const CIVILIAN = 0;
export const COP = 1;
export const GANG = 2;

export interface Person {
  x: number;
  y: number;
  angle: number;
  /** A line `colors` of sprites.txt. */
  look: string;
  role: number;
  health: number;
  dir: number;
  walked: number;
  panic: number;
  cooldown: number;
  aim: number;
  tx: number;
  ty: number;
  alert: boolean;
  gone: boolean;
}

export type Mode = "title" | "brief" | "play" | "wasted" | "busted" | "over" | "won" | "pause";

export const FIST = 0;
export const PISTOL = 1;
export const SMG = 2;
export const MAX_HEALTH = 6;

export const player = {
  x: 0,
  y: 0,
  angle: 90,
  health: MAX_HEALTH,
  car: null as Car | null,
  weapon: FIST,
  ammo: [0, 0, 0],
  cooldown: 0,
  aim: 0,
  walked: 0,
  safe: 0,
  arrest: 0,
};

export const game = {
  mode: "title" as Mode,
  modeTime: 0,
  tick: 0,
  money: 0,
  shownMoney: 0,
  bonus: 1,
  lives: 4,
  heat: 0,
  quiet: 0,
  job: 0,
  wrecked: 0,
  stolen: 0,
  busts: 0,
};

export const cars: Car[] = [];
export const people: Person[] = [];

/** Points of heat needed for each police badge. */
const HEAT_STEPS = [60, 170, 340, 600];
export function badges(): number {
  let level = 0;
  for (const step of HEAT_STEPS) if (game.heat >= step) level++;
  return level;
}
/** Something the police does not like. */
export function crime(points: number): void {
  if (game.mode !== "play") return;
  game.heat = Math.min(720, game.heat + points);
  game.quiet = 0;
}

export function setMode(mode: Mode): void {
  game.mode = mode;
  game.modeTime = 0;
}
export function earn(amount: number): number {
  const sum = Math.round(amount) * game.bonus;
  game.money += sum;
  return sum;
}
/** Removes from a list what is marked as gone. */
export function sweep<T extends { gone: boolean }>(list: T[]): void {
  let kept = 0;
  for (const item of list) if (!item.gone) list[kept++] = item;
  list.length = kept;
}
export function speedOf(car: Car): number {
  return Math.sqrt(car.vx * car.vx + car.vy * car.vy);
}
