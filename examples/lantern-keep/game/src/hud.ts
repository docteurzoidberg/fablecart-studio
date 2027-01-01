// What is written over the room, on the plane WINDOW: hearts, lanterns, embers and messages.

import { WINDOW, buttonName, clear, drawTo, frame, image, rect, sprite, text } from "cart-sdk";
import { SCREEN_HEIGHT, SCREEN_WIDTH, toScreen } from "./camera.ts";
import { FLASH_REST, HEARTS } from "./keeper.ts";
import type { Keeper } from "./keeper.ts";
import { LEVELS } from "./levels.ts";
import type { Sign } from "./levels.ts";
import { party } from "./party.ts";
import { bestTime, clockText } from "./progress.ts";
import type { Ember, Lantern } from "./world.ts";

// Entries of the palette, see sprites.txt.
const INK = 1;
const WHITE = 2;
const YELLOW = 3;
const ORANGE = 4;
const GREEN = 13;
const GREY = 15;
const DARK_GREY = 17;

const LETTER_WIDTH = 4;
const BIG_LETTER_WIDTH = 12;

/** Sprites of the HUD are in front of its texts. */
const IN_FRONT = { priority: WINDOW } as const;

export function startHud(): void {
  drawTo(WINDOW);
  clear(0);
}

/** Writes with a dark edge, readable on any background. */
export function outlined(message: string, x: number, y: number, color: number): void {
  for (const [across, down] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]] as const) text(message, x + across, y + down, INK);
  text(message, x, y, color);
}

export function centered(message: string, y: number, color: number): void {
  outlined(message, Math.round((SCREEN_WIDTH - message.length * LETTER_WIDTH) / 2), y, color);
}

export function bigCentered(message: string, y: number): void {
  text(message, (SCREEN_WIDTH - message.length * BIG_LETTER_WIDTH) / 2, y, -1, "letters");
}

export function drawHud(keepers: readonly Keeper[], lanterns: readonly Lantern[], embers: readonly Ember[]): void {
  for (const keeper of keepers) drawHearts(keeper, keeper.player === 1 ? 4 : SCREEN_WIDTH - 28);
  if (!party.hasFriend) outlined(`FRIEND: PRESS ${buttonName("a", 2)}`, SCREEN_WIDTH - 60 - buttonName("a", 2).length * LETTER_WIDTH, 5, GREY);

  const width = lanterns.length * 9 + 6 + embers.length * 9;
  let x = Math.round((SCREEN_WIDTH - width) / 2);
  for (const lantern of lanterns) {
    sprite(lantern.lit ? "small.lit_sign" : "small.dark_sign", x, 3, IN_FRONT);
    x += 9;
  }
  x += 6;
  for (const ember of embers) {
    sprite(ember.taken ? image("small.ember") : "small.known", x, 3, IN_FRONT);
    x += 9;
  }
}

/** The hearts of a keeper, and below them the bar that fills until the next flash. */
function drawHearts(keeper: Keeper, x: number): void {
  for (let i = 0; i < HEARTS; i++) {
    sprite(keeper.standing && i < keeper.hearts ? "small.heart" : "small.no_heart", x + i * 8, 3, IN_FRONT);
  }
  const ready = Math.min(1, (frame() - keeper.flashedAt) / FLASH_REST);
  rect(x, 12, 24, 4, INK);
  rect(x + 1, 13, Math.round(22 * ready), 2, ready < 1 ? DARK_GREY : keeper.player === 1 ? YELLOW : GREEN);
}

export function drawSigns(signs: readonly Sign[]): void {
  for (const sign of signs) {
    const { x, y } = toScreen(sign);
    if (x < -120 || x > SCREEN_WIDTH) continue;
    sign.lines().forEach((line, i) => outlined(line, x, y + i * 8, WHITE));
  }
}

export function drawTitleOfLevel(level: number, name: string): void {
  centered(`LEVEL ${level + 1}`, 64, YELLOW);
  bigCentered(name, 74);
}

function drawPanel(y: number, height: number): void {
  rect(70, y, 180, height, ORANGE);
  rect(71, y + 1, 178, height - 2, INK);
}

export function drawPause(): void {
  drawPanel(84, 66);
  bigCentered("PAUSE", 92);
  centered(`${buttonName("a")}: GO ON`, 118, WHITE);
  centered(`${buttonName("select")}: LEAVE`, 132, WHITE);
}

export function drawResult(level: number, time: number, isBest: boolean, embers: readonly Ember[]): void {
  const goesOn = level + 1 < LEVELS.length ? "NEXT ROOM" : "GO OUTSIDE";
  drawPanel(70, 92);
  bigCentered("ROOM LIT!", 78);
  centered(`TIME ${clockText(time)}`, 102, WHITE);
  centered(isBest ? "NEW BEST TIME!" : `BEST ${clockText(bestTime(level))}`, 112, isBest ? YELLOW : GREY);
  centered(`EMBERS ${embers.filter((ember) => ember.taken).length} OF ${embers.length}`, 126, WHITE);
  if (frame() % 60 < 44) centered(`${buttonName("a")}: ${goesOn}`, 146, YELLOW);
}

export function drawLost(canAnswer: boolean): void {
  bigCentered("THE DARK WINS", 84);
  if (!canAnswer) return;
  if (frame() % 60 < 44) centered(`${buttonName("a")}: TRY AGAIN`, SCREEN_HEIGHT / 2, YELLOW);
  centered(`${buttonName("b")}: BACK TO THE TITLE`, SCREEN_HEIGHT / 2 + 12, GREY);
}
