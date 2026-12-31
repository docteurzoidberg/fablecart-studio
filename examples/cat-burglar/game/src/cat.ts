// The cat: walks, dashes, hides in boxes and carries fish behind her.

import { frame, image, playSound } from "cart-sdk";
import { marketSprite } from "./camera.ts";
import { burst } from "./effects.ts";
import { held, pressed } from "./input.ts";
import { TILE, cellOf, kindAt, world } from "./world.ts";
import type { Fish, Point } from "./world.ts";

export const DASH_REST = 80;
export const MEOW_REST = 210;
/** How much she carries: a fish weighs 1, the golden tuna 2. */
export const STRENGTH = 3;

export const WALK_SPEED = 1.35;
const DASH_SPEED = 3.3;
const DASH_LENGTH = 11;
/** What each weight takes from her speed. */
const LOAD = 0.11;
/** Half of the size of her body on the ground. */
const HALF_WIDTH = 5;
const HALF_HEIGHT = 4;
/** Frames between two fish that follow her. */
const TRAIL = 9;

export const cat = {
  x: 0,
  y: 0,
  /** Where she looks: one of the 8 ways. */
  dirX: 0,
  dirY: 1,
  walked: 0,
  isWalking: false,
  dashedAt: -DASH_REST,
  meowedAt: -MEOW_REST,
  hidden: false,
  hidAt: 0,
  carried: [] as Fish[],
  trail: [] as Point[],
};

export function placeCat(point: Point): void {
  Object.assign(cat, {
    x: point.x, y: point.y, dirX: 0, dirY: 1, walked: 0, isWalking: false, hidden: false,
    dashedAt: frame() - DASH_REST, meowedAt: frame() - MEOW_REST, carried: [], trail: [],
  });
}

export function weightOf(fish: Fish): number {
  return fish.golden ? 2 : 1;
}

export function carriedWeight(): number {
  return cat.carried.reduce((total, fish) => total + weightOf(fish), 0);
}

/** The part of her speed that the fish leave her. */
export function speedLeft(): number {
  return 1 - carriedWeight() * LOAD;
}

export function isDashing(): boolean {
  return frame() - cat.dashedAt < DASH_LENGTH;
}

function isBlocked(x: number, y: number): boolean {
  for (const cornerX of [x - HALF_WIDTH, x + HALF_WIDTH - 0.01]) {
    for (const cornerY of [y - HALF_HEIGHT, y + HALF_HEIGHT - 0.01]) {
      const kind = kindAt(Math.floor(cornerX / TILE), Math.floor(cornerY / TILE));
      if (kind === "solid" || kind === "low") return true;
    }
  }
  return false;
}

/** Moves on one axis. Against a corner, she slides around it. */
function moveCat(byX: number, byY: number): void {
  const steps = Math.ceil(Math.max(Math.abs(byX), Math.abs(byY)));
  for (let i = 0; i < steps; i++) {
    const x = cat.x + byX / steps;
    const y = cat.y + byY / steps;
    if (!isBlocked(x, y)) {
      cat.x = x;
      cat.y = y;
      continue;
    }
    for (const side of [-1, 1]) {
      const besideX = byX === 0 ? side : 0;
      const besideY = byY === 0 ? side : 0;
      if (isBlocked(x + besideX * 6, y + besideY * 6) || isBlocked(cat.x + besideX, cat.y + besideY)) continue;
      cat.x += besideX * 0.7;
      cat.y += besideY * 0.7;
      return;
    }
    return;
  }
}

/** Plays one frame. Answers what she did that can be heard. */
export function updateCat(): { dashed: boolean; meowed: boolean } {
  const wantsX = Number(held("right")) - Number(held("left"));
  const wantsY = Number(held("down")) - Number(held("up"));
  const wants = wantsX !== 0 || wantsY !== 0;
  if (wants && !isDashing()) {
    cat.dirX = wantsX;
    cat.dirY = wantsY;
  }
  const dashed = pressed("a") && frame() - cat.dashedAt >= DASH_REST;
  if (dashed) {
    cat.dashedAt = frame();
    playSound("dash");
    burst("small.dust", cat.x, cat.y + 3, 5, 0.8);
  }
  const meowed = pressed("b") && frame() - cat.meowedAt >= MEOW_REST;
  if (meowed) {
    cat.meowedAt = frame();
    playSound("meow");
    burst("small.note", cat.x, cat.y - 10, 3, 1.2);
  }

  const speed = (isDashing() ? DASH_SPEED : wants ? WALK_SPEED : 0) * speedLeft();
  cat.isWalking = speed > 0;
  if (speed > 0) {
    const slant = cat.dirX !== 0 && cat.dirY !== 0 ? Math.SQRT1_2 : 1;
    if (cat.dirX !== 0) moveCat(cat.dirX * speed * slant, 0);
    if (cat.dirY !== 0) moveCat(0, cat.dirY * speed * slant);
    cat.walked += speed;
    cat.trail.unshift({ x: cat.x, y: cat.y });
    cat.trail.length = Math.min(cat.trail.length, TRAIL * (STRENGTH + 1));
  }
  hide(wants);
  return { dashed, meowed };
}

/** In a box, she settles in the middle, and nobody sees her. */
function hide(wants: boolean): void {
  const { column, row } = cellOf(cat);
  const middleX = column * TILE + TILE / 2;
  const middleY = row * TILE + TILE / 2;
  const inBox = kindAt(column, row) === "box" && Math.abs(cat.x - middleX) < 7 && Math.abs(cat.y - middleY) < 7;
  if (inBox && !wants) {
    cat.x += Math.sign(middleX - cat.x) * Math.min(1, Math.abs(middleX - cat.x));
    cat.y += Math.sign(middleY - cat.y) * Math.min(1, Math.abs(middleY - cat.y));
  }
  if (inBox && !cat.hidden) {
    cat.hidAt = frame();
    playSound("box");
  }
  cat.hidden = inBox;
}

export function drawCat(colors?: string): void {
  if (cat.hidden) {
    marketSprite("cat.hidden", cat.x, cat.y + 6, { origin: "bottom", colors });
    return;
  }
  const step = cat.isWalking ? Math.floor(cat.walked / 7) % 4 : 0;
  const isStep = step % 2 === 1;
  let picture = isStep ? (step === 1 ? 1 : 2) : 0;
  let flipX = cat.dirX < 0;
  if (cat.dirX === 0) {
    picture = (cat.dirY < 0 ? 5 : 3) + Number(isStep);
    flipX = step === 3;
  }
  marketSprite("small.dust", cat.x - 3, cat.y + 5, { origin: "center", colors: "shade" });
  marketSprite("small.dust", cat.x + 3, cat.y + 5, { origin: "center", colors: "shade" });
  marketSprite(pictureOf("cat", picture), cat.x, cat.y + 6, { origin: "bottom", flipX, colors });
}

const pictures = new Map<string, number>();

/** The number of an image of a sheet, asked once. */
export function pictureOf(sheet: string, index: number): number {
  const key = `${sheet}${index}`;
  let picture = pictures.get(key);
  if (picture === undefined) {
    picture = image(sheet, index);
    pictures.set(key, picture);
  }
  return picture;
}

export function drawFish(fish: Fish, x: number, y: number, options: { flipX?: boolean; angle?: number; priority?: 1 | 2 | 4 } = {}): void {
  marketSprite("small.fish", x, y, { origin: "center", colors: colorsOf(fish), zoom: fish.golden ? 1.4 : 1, ...options });
}

export function colorsOf(fish: Fish): string | undefined {
  return fish.golden ? "gold" : world.fish.indexOf(fish) % 2 === 1 ? "salmon" : undefined;
}

/** The stolen fish follow her, in line. */
export function drawCarried(): void {
  cat.carried.forEach((fish, i) => {
    const place = cat.trail[(i + 1) * TRAIL] ?? cat.trail[cat.trail.length - 1] ?? cat;
    const before = cat.trail[i * TRAIL] ?? cat;
    const hop = Math.abs(Math.sin((cat.walked - i * 9) * 0.16)) * 3;
    drawFish(fish, place.x, place.y + 1 - hop, { flipX: before.x > place.x });
  });
}
