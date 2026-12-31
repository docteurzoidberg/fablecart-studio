// What the merchants see, painted behind the stones of the ground: the light in front of them, which stops at the stalls.

import { clear, color, drawTo, rect } from "cart-sdk";
import { SCREEN_HEIGHT, SCREEN_WIDTH, camera, isOnScreen } from "./camera.ts";
import { sightOf, widthOf } from "./merchants.ts";
import type { Merchant } from "./merchants.ts";
import { castRay } from "./world.ts";

const RAYS = 14;
/** Height of the bands that fill the light. */
const BAND = 2;

const colors = { ground: 0, calm: 0, wary: 0, angry: 0 };

export function prepareSight(): void {
  for (const name of ["ground", "calm", "wary", "angry"] as const) colors[name] = color(name);
}

export function drawSight(merchants: readonly Merchant[]): void {
  drawTo(0);
  clear(colors.ground);
  const order = [...merchants].sort((a, b) => mood(a) - mood(b));
  for (const merchant of order) {
    if (!isOnScreen(merchant.x, merchant.y, sightOf(merchant))) continue;
    drawLight(merchant, [colors.calm, colors.wary, colors.angry][mood(merchant)]!);
  }
}

/** 0 calm, 1 wary, 2 angry. */
export function mood({ mode }: Merchant): 0 | 1 | 2 {
  return mode === "chase" ? 2 : mode === "walk" || mode === "back" ? 0 : 1;
}

function drawLight(merchant: Merchant, light: number): void {
  const { x, y, angle } = merchant;
  const width = widthOf(merchant);
  const longest = sightOf(merchant);
  // Bands along the side where the light is the longest: fewer of them.
  const isWide = Math.abs(Math.cos(angle)) >= Math.abs(Math.sin(angle));
  const alongAt = isWide ? x - camera.x : y - camera.y;
  const crossAt = isWide ? y - camera.y : x - camera.x;
  let along = 0;
  let cross = 0;
  for (let i = 0; i <= RAYS; i++) {
    const ray = angle - width + (2 * width * i) / RAYS;
    const dirX = Math.cos(ray);
    const dirY = Math.sin(ray);
    const far = castRay(x, y, dirX, dirY, longest);
    const nextAlong = (isWide ? dirX : dirY) * far;
    const nextCross = (isWide ? dirY : dirX) * far;
    if (i > 0) fillSlice(alongAt, crossAt, along, cross, nextAlong, nextCross, isWide, light);
    along = nextAlong;
    cross = nextCross;
  }
}

/** Fills the triangle between the merchant and two points of his light, given from him. */
function fillSlice(alongAt: number, crossAt: number, a1: number, c1: number, a2: number, c2: number, isWide: boolean, light: number): void {
  // The three corners, by their place across: the bands go from the first one to the last one.
  let firstA = 0, firstC = 0, middleA = a1, middleC = c1, lastA = a2, lastC = c2;
  if (middleC < firstC) [firstA, firstC, middleA, middleC] = [middleA, middleC, firstA, firstC];
  if (lastC < middleC) [middleA, middleC, lastA, lastC] = [lastA, lastC, middleA, middleC];
  if (middleC < firstC) [firstA, firstC, middleA, middleC] = [middleA, middleC, firstA, firstC];
  if (lastC - firstC < 0.01) return;
  const slope = (lastA - firstA) / (lastC - firstC);
  const isLeft = firstA + slope * (middleC - firstC) > middleA;
  fillPart(alongAt, crossAt, firstC, middleC, firstA, firstC, slope, middleC - firstC > 0.01 ? (middleA - firstA) / (middleC - firstC) : 0, firstA, firstC, isLeft, isWide, light);
  fillPart(alongAt, crossAt, middleC, lastC, firstA, firstC, slope, lastC - middleC > 0.01 ? (lastA - middleA) / (lastC - middleC) : 0, middleA, middleC, isLeft, isWide, light);
}

/** The bands between two corners: their ends move by the same step from one to the next. */
function fillPart(
  alongAt: number, crossAt: number, from: number, to: number, longA: number, longC: number, longSlope: number,
  shortSlope: number, shortA: number, shortC: number, isLeft: boolean, isWide: boolean, light: number,
): void {
  // A band belongs to the part that holds its middle.
  let band = Math.max(0, Math.ceil((crossAt + from) / BAND - 0.5) * BAND);
  const end = Math.min(isWide ? SCREEN_HEIGHT : SCREEN_WIDTH, crossAt + to - BAND / 2);
  if (band > end) return;
  const c = band + BAND / 2 - crossAt;
  let low = alongAt + longA + (c - longC) * longSlope;
  let high = alongAt + shortA + (c - shortC) * shortSlope;
  let lowStep = longSlope * BAND;
  let highStep = shortSlope * BAND;
  if (isLeft) [low, high, lowStep, highStep] = [high, low, highStep, lowStep];
  for (; band <= end; band += BAND) {
    const start = Math.floor(low);
    const length = Math.ceil(high) - start;
    if (isWide) rect(start, band, length, BAND, light);
    else rect(band, start, BAND, length, light);
    low += lowStep;
    high += highStep;
  }
}
