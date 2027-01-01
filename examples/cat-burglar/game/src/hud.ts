// What is written over the market, on the plane WINDOW.

import { WINDOW, buttonName, clear, color, drawTo, frame, rect, sprite, text } from "cart-sdk";
import { BAR, SCREEN_HEIGHT, SCREEN_WIDTH } from "./camera.ts";
import { DASH_REST, MEOW_REST, cat, colorsOf } from "./cat.ts";
import { LEVELS } from "./levels.ts";
import { bestTime, clockText } from "./progress.ts";
import { world } from "./world.ts";

export const LIVES = 3;
const LETTER_WIDTH = 4;
const BIG_LETTER_WIDTH = 12;
const IN_FRONT = { priority: WINDOW } as const;

/** Entries of the palettes that are the same at any hour. */
export const ink = { bar: 0, white: 0, yellow: 0, grey: 0, red: 0, green: 0, dark: 0 };

export function prepareHud(): void {
  for (const name of Object.keys(ink) as (keyof typeof ink)[]) ink[name] = color(name);
}

export function startHud(): void {
  drawTo(WINDOW);
  clear(0);
}

/** Writes with a dark edge, readable on any background. */
export function outlined(message: string, x: number, y: number, light: number): void {
  for (const [across, down] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]] as const) text(message, x + across, y + down, ink.bar);
  text(message, x, y, light);
}

export function centered(message: string, y: number, light: number): void {
  outlined(message, Math.round((SCREEN_WIDTH - message.length * LETTER_WIDTH) / 2), y, light);
}

export function bigCentered(message: string, y: number, zoom = 1): void {
  text(message, Math.round((SCREEN_WIDTH - message.length * BIG_LETTER_WIDTH * zoom) / 2), y, -1, { font: "letters", zoom });
}

export function isBlinkOn(): boolean {
  return frame() % 60 < 42;
}

export function drawBar(lives: number, time: number): void {
  rect(0, 0, SCREEN_WIDTH, BAR, ink.bar);
  for (let i = 0; i < LIVES; i++) sprite("small.life", 4 + i * 9, 4, { ...IN_FRONT, colors: i < lives ? "head" : "missing" });

  world.fish.forEach((fish, i) => {
    const isKnown = fish.state === "home" || (fish.state === "carried" && frame() % 24 < 14);
    sprite("small.fish", 40 + i * 17, 5, { ...IN_FRONT, colors: isKnown ? colorsOf(fish) : "missing" });
  });

  drawGauge("DASH", 186, (frame() - cat.dashedAt) / DASH_REST);
  drawGauge("MEOW", 234, (frame() - cat.meowedAt) / MEOW_REST);
  text(clockText(time), 298, 6, ink.white);
}

function drawGauge(name: string, x: number, part: number): void {
  const isReady = part >= 1;
  text(name, x, 6, isReady ? ink.white : ink.grey);
  rect(x + 18, 6, 22, 5, ink.dark);
  rect(x + 19, 7, Math.round(20 * Math.min(1, part)), 3, isReady ? ink.green : ink.grey);
}

function drawPanel(y: number, height: number, width = 200): void {
  const x = (SCREEN_WIDTH - width) / 2;
  rect(x, y, width, height, ink.yellow);
  rect(x + 1, y + 1, width - 2, height - 2, ink.bar);
}

export function drawIntro(level: number): void {
  const { name, hint } = LEVELS[level]!;
  rect(0, 78, SCREEN_WIDTH, 40, ink.bar);
  centered(`MARKET ${level + 1} OF ${LEVELS.length}`, 84, ink.yellow);
  bigCentered(name, 95);
  drawHint(hint());
}

export function drawHint(hint: readonly string[]): void {
  const top = SCREEN_HEIGHT - 8 - hint.length * 9;
  rect(0, top - 3, SCREEN_WIDTH, SCREEN_HEIGHT - top + 3, ink.bar);
  hint.forEach((line, i) => text(line, Math.round((SCREEN_WIDTH - line.length * LETTER_WIDTH) / 2), top + 1 + i * 9, i === 0 ? ink.white : ink.yellow));
}

export function drawPause(): void {
  drawPanel(76, 88);
  bigCentered("PAUSE", 84);
  centered(`${buttonName("cross")}: WALK`, 108, ink.white);
  centered(`${buttonName("a")}: DASH   ${buttonName("b")}: MEOW`, 118, ink.white);
  centered(`${buttonName("start")}: GO ON`, 136, ink.yellow);
  centered(`${buttonName("select")}: LEAVE`, 148, ink.grey);
}

export interface Result {
  level: number;
  time: number;
  isBest: boolean;
  /** Fish home, never caught, never chased. */
  stars: readonly [boolean, boolean, boolean];
}

export function drawResult(result: Result, age: number): void {
  drawPanel(60, 118);
  bigCentered("DINNER TIME!", 68);
  const names = ["ALL THE FISH", "NEVER CAUGHT", "NEVER CHASED"];
  names.forEach((name, i) => {
    if (age < 30 + i * 22) return;
    const x = 160 + (i - 1) * 60;
    const grows = Math.max(0, 8 - (age - 30 - i * 22)) / 8;
    sprite(result.stars[i] ? "small.star" : "small.no_star", x, 98, { ...IN_FRONT, origin: "center", zoom: 1.5 + grows });
    text(name, x - name.length * 2, 111, result.stars[i] ? ink.yellow : ink.grey);
  });
  if (age < 100) return;
  centered(`TIME ${clockText(result.time)}`, 128, ink.white);
  centered(result.isBest ? "NEW BEST TIME!" : `BEST ${clockText(bestTime(result.level))}`, 138, result.isBest ? ink.green : ink.grey);
  if (isBlinkOn()) centered(`${buttonName("a")}: ${result.level + 1 < LEVELS.length ? "NEXT MARKET" : "GO HOME"}`, 160, ink.yellow);
}

export function drawOver(canAnswer: boolean): void {
  drawPanel(76, 76);
  bigCentered("NO SUPPER!", 86);
  centered("THE MERCHANTS KEEP THEIR FISH", 108, ink.white);
  if (!canAnswer) return;
  if (isBlinkOn()) centered(`${buttonName("a")}: TRY AGAIN`, 124, ink.yellow);
  centered(`${buttonName("b")}: BACK TO THE TITLE`, 136, ink.grey);
}
