// The merchants: they follow their walk, look in front of them, and run after the cat when they are sure.

import { frame, playSound } from "cart-sdk";
import { marketSprite } from "./camera.ts";
import { cat, pictureOf } from "./cat.ts";
import { TILE, castRay, cellOf, centerOf, findWay, kindAt, world } from "./world.ts";
import type { Cell, Point, Walk } from "./world.ts";
import type { Level } from "./levels.ts";

/** walk: his usual way. look: stopped, he wonders. search: goes to a noise. chase: runs. lost: looks around. back: goes to his walk. */
type Mode = "walk" | "look" | "search" | "chase" | "lost" | "back";

export interface Merchant extends Point {
  walk: Walk;
  /** Where he is on his walk, and 1 or -1. */
  index: number;
  way: 1 | -1;
  mode: Mode;
  since: number;
  waitUntil: number;
  /** Where he looks, in radians: 0 is right, a quarter turn is down. */
  angle: number;
  wantedAngle: number;
  /** From 0, calm, to 1, sure that there is a cat. */
  doubt: number;
  /** The cells that he still has to cross, when he left his walk. */
  steps: Cell[];
  target: Point;
  seenAt: number;
  /** He saw her go into her box. */
  knowsBox: boolean;
  walked: number;
  isWalking: boolean;
  sight: number;
  level: Level;
  colors: string | undefined;
}

const WALK_SPEED = 0.55;
const SEARCH_SPEED = 0.85;
const CALM_WIDTH = (27 * Math.PI) / 180;
const CHASE_WIDTH = (38 * Math.PI) / 180;
const CHASE_SIGHT = 1.3;
/** Closer than this, he feels her, even in his back. */
const TOUCH = 11;
/** He guesses where she goes for a short time after he lost sight of her. */
const GUESS = 26;
const LOST_TIME = 120;
const CLOTHES = [undefined, "greens", "chef", "reds", "golds"];

export let merchants: Merchant[] = [];

export function placeMerchants(level: Level): void {
  merchants = world.walks.map((walk, i) => {
    const start = centerOf(walk.cells[0]!);
    const next = walk.cells[1];
    const angle = next ? angleTo(start, centerOf(next)) : Math.PI / 2;
    return {
      ...start, walk, index: 0, way: 1, mode: "walk", since: frame(), waitUntil: frame() + 30, angle, wantedAngle: angle, doubt: 0,
      steps: [], target: start, seenAt: -1000, knowsBox: false, walked: 0, isWalking: false, sight: level.sight, level,
      colors: CLOTHES[i % CLOTHES.length],
    };
  });
}

function angleTo(from: Point, to: Point): number {
  return Math.atan2(to.y - from.y, to.x - from.x);
}

/** The shortest turn from an angle to another one. */
export function turnBetween(from: number, to: number): number {
  const turn = (to - from) % (Math.PI * 2);
  return turn > Math.PI ? turn - Math.PI * 2 : turn < -Math.PI ? turn + Math.PI * 2 : turn;
}

/** Half of the angle that he sees. */
export function widthOf(merchant: Merchant): number {
  return merchant.mode === "chase" ? CHASE_WIDTH : CALM_WIDTH;
}

export function sightOf(merchant: Merchant): number {
  return merchant.mode === "chase" ? merchant.sight * CHASE_SIGHT : merchant.sight;
}

export function sees(merchant: Merchant, point: Point): boolean {
  const far = Math.hypot(point.x - merchant.x, point.y - merchant.y);
  if (far < TOUCH) return true;
  if (far > sightOf(merchant)) return false;
  const angle = angleTo(merchant, point);
  if (Math.abs(turnBetween(merchant.angle, angle)) > widthOf(merchant)) return false;
  return castRay(merchant.x, merchant.y, Math.cos(angle), Math.sin(angle), far) >= far - 3;
}

export function isChased(): boolean {
  return merchants.some((merchant) => merchant.mode === "chase");
}

/** Whoever hears it and is not already running comes to look. Answers how many. */
export function makeNoise(point: Point, radius: number): number {
  let count = 0;
  for (const merchant of merchants) {
    if (merchant.mode === "chase" || Math.hypot(point.x - merchant.x, point.y - merchant.y) > radius) continue;
    goTo(merchant, point);
    setMode(merchant, "search");
    count++;
  }
  if (count > 0) playSound("doubt");
  return count;
}

function setMode(merchant: Merchant, mode: Mode): void {
  merchant.mode = mode;
  merchant.since = frame();
}

function goTo(merchant: Merchant, point: Point): void {
  merchant.target = { x: point.x, y: point.y };
  merchant.steps = findWay(cellOf(merchant), cellOf(point));
}

/** Goes back to the closest cell of his walk. */
function goBack(merchant: Merchant): void {
  const far = (cell: Cell) => {
    const place = centerOf(cell);
    return Math.abs(place.x - merchant.x) + Math.abs(place.y - merchant.y);
  };
  let best = 0;
  merchant.walk.cells.forEach((cell, i) => {
    if (far(cell) < far(merchant.walk.cells[best]!)) best = i;
  });
  merchant.index = best;
  goTo(merchant, centerOf(merchant.walk.cells[best]!));
  setMode(merchant, "back");
}

/** Goes straight to a point. True when he is there. */
function stepTo(merchant: Merchant, point: Point, speed: number): boolean {
  const far = Math.hypot(point.x - merchant.x, point.y - merchant.y);
  if (far <= speed) {
    merchant.x = point.x;
    merchant.y = point.y;
    return true;
  }
  merchant.wantedAngle = angleTo(merchant, point);
  merchant.x += ((point.x - merchant.x) / far) * speed;
  merchant.y += ((point.y - merchant.y) / far) * speed;
  merchant.walked += speed;
  merchant.isWalking = true;
  return false;
}

/** Crosses the cells of his way. True at the end. */
function followSteps(merchant: Merchant, speed: number): boolean {
  const next = merchant.steps[0];
  if (next === undefined) return true;
  if (stepTo(merchant, centerOf(next), speed)) merchant.steps.shift();
  return merchant.steps.length === 0;
}

/** Plays one frame of everybody. True when one of them holds the cat. */
export function updateMerchants(): boolean {
  let caught = false;
  merchants.forEach((merchant, i) => {
    if (updateMerchant(merchant, i)) caught = true;
  });
  return caught;
}

function updateMerchant(merchant: Merchant, number: number): boolean {
  merchant.isWalking = false;
  const far = Math.hypot(cat.x - merchant.x, cat.y - merchant.y);
  if (cat.hidden) {
    if (cat.hidAt === frame()) merchant.knowsBox = merchant.mode === "chase" && frame() - merchant.seenAt < 12;
  } else {
    merchant.knowsBox = false;
  }
  const seesCat = merchant.knowsBox || (!cat.hidden && sees(merchant, cat));
  if (seesCat) {
    merchant.seenAt = frame();
    const slow = merchant.level.patience * (0.3 + (0.7 * far) / merchant.sight);
    merchant.doubt = far < TOUCH ? 1 : Math.min(1, merchant.doubt + 1 / slow);
  } else {
    merchant.doubt = Math.max(0, merchant.doubt - 1 / 110);
  }

  if (merchant.mode !== "chase" && merchant.doubt >= 1) {
    setMode(merchant, "chase");
    playSound("alert");
  }
  let caught = false;
  switch (merchant.mode) {
    case "chase":
      caught = chase(merchant, number, far, seesCat);
      break;
    case "walk":
      if (startsToLook(merchant, seesCat)) break;
      patrol(merchant, frame());
      break;
    case "back":
      if (startsToLook(merchant, seesCat)) break;
      if (followSteps(merchant, WALK_SPEED)) setMode(merchant, "walk");
      break;
    case "look":
      if (seesCat) merchant.wantedAngle = angleTo(merchant, cat);
      if (merchant.doubt < 0.12) goBack(merchant);
      break;
    case "search":
      if (seesCat) merchant.wantedAngle = angleTo(merchant, cat);
      else if (frame() - merchant.since > 20 && followSteps(merchant, SEARCH_SPEED)) setMode(merchant, "lost");
      else if (frame() - merchant.since <= 20) merchant.wantedAngle = angleTo(merchant, merchant.target);
      break;
    case "lost":
      lookAround(merchant, seesCat);
      break;
  }
  turnHead(merchant);
  return caught;
}

function turnHead(merchant: Merchant): void {
  const quick = merchant.mode === "chase" ? 0.2 : 0.075;
  const turn = turnBetween(merchant.angle, merchant.wantedAngle);
  merchant.angle += Math.max(-quick, Math.min(quick, turn));
}

/** Plays one frame of a copy of a merchant who meets nobody: the robot looks ahead. */
export function foresee(copy: Merchant, now: number): void {
  if (copy.mode === "back") {
    if (followSteps(copy, WALK_SPEED)) copy.mode = "walk";
  } else if (copy.mode === "walk") {
    patrol(copy, now);
  } else if (copy.mode === "search") {
    if (followSteps(copy, SEARCH_SPEED)) Object.assign(copy, { mode: "lost", since: now });
  } else if (copy.mode === "lost" && now - copy.since > LOST_TIME) {
    goBack(copy);
  }
  turnHead(copy);
}

/** A calm merchant stops when he believes that he saw something. */
function startsToLook(merchant: Merchant, seesCat: boolean): boolean {
  if (!seesCat || merchant.doubt < 0.25) return false;
  setMode(merchant, "look");
  playSound("doubt");
  return true;
}

function patrol(merchant: Merchant, now: number): void {
  const { cells, loops } = merchant.walk;
  if (cells.length === 1) {
    if (now >= merchant.waitUntil) {
      merchant.wantedAngle = nextView(merchant);
      merchant.waitUntil = now + 110;
    }
    return;
  }
  if (now < merchant.waitUntil) return;
  let next = merchant.index + merchant.way;
  if (loops) {
    next = (next + cells.length) % cells.length;
  } else if (next < 0 || next >= cells.length) {
    merchant.way = merchant.way === 1 ? -1 : 1;
    merchant.waitUntil = now + 45;
    next = merchant.index + merchant.way;
    merchant.wantedAngle = angleTo(merchant, centerOf(cells[next]!));
    return;
  }
  if (stepTo(merchant, centerOf(cells[next]!), WALK_SPEED)) merchant.index = next;
}

/** The next side, clockwise, that is not a wall. */
function nextView(merchant: Merchant): number {
  const { column, row } = cellOf(merchant);
  const now = Math.round(merchant.wantedAngle / (Math.PI / 2));
  for (let i = 1; i <= 4; i++) {
    const angle = ((now + i) * Math.PI) / 2;
    if (kindAt(column + Math.round(Math.cos(angle)), row + Math.round(Math.sin(angle))) !== "solid") return angle;
  }
  return merchant.wantedAngle;
}

/** Runs after her, then to the place where he lost her. True when he holds her. */
function chase(merchant: Merchant, number: number, far: number, seesCat: boolean): boolean {
  if (seesCat && far < TOUCH + (merchant.knowsBox ? 9 : 0)) return true;
  const follows = seesCat || (!cat.hidden && frame() - merchant.seenAt < GUESS);
  if (follows) {
    const moved = Math.abs(cat.x - merchant.target.x) + Math.abs(cat.y - merchant.target.y) > TILE / 2;
    if (moved && (frame() + number * 5) % 10 === 0) goTo(merchant, cat);
    if (far < 30 && seesCat && !merchant.knowsBox) {
      merchant.steps = [];
      stepTo(merchant, cat, merchant.level.chase);
      merchant.target = { x: -100, y: -100 };
      return false;
    }
  }
  if (followSteps(merchant, merchant.level.chase) && !follows) {
    merchant.doubt = 0.6;
    setMode(merchant, "lost");
  }
  if (seesCat) merchant.wantedAngle = angleTo(merchant, cat);
  return false;
}

function lookAround(merchant: Merchant, seesCat: boolean): void {
  const age = frame() - merchant.since;
  if (seesCat) merchant.wantedAngle = angleTo(merchant, cat);
  else if (age % 36 === 1) merchant.wantedAngle = nextView(merchant);
  if (age > LOST_TIME) goBack(merchant);
}

export function drawMerchant(merchant: Merchant): void {
  const across = Math.cos(merchant.angle);
  const down = Math.sin(merchant.angle);
  const step = merchant.isWalking ? Math.floor(merchant.walked / 7) % 4 : 0;
  const isStep = step % 2 === 1;
  const isSide = Math.abs(across) > Math.abs(down);
  const picture = (isSide ? 4 : down > 0 ? 0 : 2) + Number(isStep);
  const flipX = isSide ? across < 0 : step === 3;
  for (const side of [-5, 0, 5]) marketSprite("small.dust", merchant.x + side, merchant.y + 5, { origin: "center", colors: "shade" });
  marketSprite(pictureOf("merchant", picture), merchant.x, merchant.y + 7, { origin: "bottom", flipX, colors: merchant.colors });
}

/** What he thinks, above his head. */
export function drawThought(merchant: Merchant): void {
  const { mode, x, y } = merchant;
  const hop = Math.max(0, 6 - (frame() - merchant.since));
  if (mode === "chase") marketSprite("small.alert", x, y - 20 - hop, { origin: "bottom", priority: 2 });
  else if (mode !== "walk" && mode !== "back") marketSprite("small.doubt", x, y - 20 - hop, { origin: "bottom", priority: 2 });
}
