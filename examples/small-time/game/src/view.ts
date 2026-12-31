// The camera, and everything drawn in perspective above the ground: walls, roofs, trees.
import { clear, drawTo, planeBitmap, rect, scroll, sprite, transform } from "cart-sdk";
import type { SpriteOptions } from "cart-sdk";
import { CONTAINER, GROUND, HELIPAD, RIDGE, SAWTOOTH, buildings, trees } from "./city.ts";
import type { Building, Tree } from "./city.ts";
import { clamp, hash } from "./util.ts";

export const view = { x: 0, y: 0, zoom: 1, shake: 0 };
/** The plane of the buildings: everything in the streets is behind it. */
const BUILDINGS = 2;
/** First color of the buildings in the palettes: 8 for each material. */
const MATERIAL = 63;
const CX = 160;
const CY = 120;

export function initView(): void {
  planeBitmap(BUILDINGS);
}

export function screenX(x: number): number {
  return CX + (x - view.x) * view.zoom;
}
export function screenY(y: number): number {
  return CY + (y - view.y) * view.zoom;
}
export function visible(x: number, y: number, margin: number): boolean {
  return Math.abs(x - view.x) * view.zoom < CX + margin && Math.abs(y - view.y) * view.zoom < CY + margin;
}

/** How far the camera goes before a list of what is near is made again. */
const STEP = 48;
/**
 * The part of a long list that is near the camera, in the same order. Looking at the whole city in every frame would cost more
 * than drawing what is visible. `isNear` receives how far the camera may still go before the next choice.
 */
export function nearCamera<T>(all: readonly T[], isNear: (item: T, slack: number) => boolean): () => T[] {
  let list: T[] = [];
  let x = Infinity;
  let y = Infinity;
  return () => {
    if (Math.abs(view.x - x) > STEP || Math.abs(view.y - y) > STEP) {
      x = view.x;
      y = view.y;
      list = all.filter((item) => isNear(item, STEP));
    }
    return list;
  };
}
/** Half of the city that the screen can show: the camera never goes higher than a zoom of 0.8. */
const WIDE = CX / 0.8;
const HIGH = CY / 0.8;

/**
 * Images with an odd width or height. The console rounds a position down before it looks for the center of the image: taking
 * half a pixel away first puts them on the closest pixel instead.
 */
const HALF: Record<string, readonly [number, number]> = {
  "person.stand": [0.5, 0.5], "person.step": [0.5, 0.5], "person.punch": [0.5, 0.5], "person.aim": [0.5, 0.5], body: [0, 0.5],
  compact: [0, 0.5], sport: [0, 0.5], limo: [0, 0.5], "beacon.red": [0, 0.5], "beacon.blue": [0, 0.5],
  bullet: [0.5, 0], skid: [0.5, 0.5], arrow: [0, 0.5], dollar: [0, 0.5], spraycan: [0, 0.5],
};
const WHOLE = [0, 0] as const;

/** Shows an image centered on a point of the screen. `options` must be a new object: it is changed. */
export function centered(image: string, x: number, y: number, options: SpriteOptions): void {
  const [dx, dy] = HALF[image] ?? WHOLE;
  options.origin = "center";
  sprite(image, x - dx, y - dy, options);
}
/** Shows an image centered on a point of the city. `options` must be a new object: it is changed. */
export function show(image: string, x: number, y: number, options: SpriteOptions = {}): void {
  if (!visible(x, y, 40)) return;
  options.zoom = (options.zoom ?? 1) * view.zoom;
  options.priority = GROUND;
  centered(image, screenX(x), screenY(y), options);
}

export function drawGround(): void {
  // The camera is on a whole pixel: without a zoom, scrolling shows the same picture for a third of the work.
  if (view.zoom === 1) scroll(GROUND, view.x - CX, view.y - CY);
  else transform(GROUND, view.x, view.y, 0, view.zoom);
}

const nearTrees = nearCamera(trees, (tree, slack) =>
  Math.abs(tree.x - view.x) < WIDE + 50 + slack && Math.abs(tree.y - view.y) < HIGH + 50 + slack);
/** The trees of this frame. */
let shownTrees: Tree[] = [];

export function drawTrees(): void {
  shownTrees = nearTrees().filter((tree) => visible(tree.x, tree.y, 40));
  for (const tree of shownTrees) show("tree.shade", tree.x + 4, tree.y + 4, { zoom: tree.size });
}
export function drawCanopies(): void {
  for (const tree of shownTrees) {
    // The higher, the farther from the middle of the screen.
    const dx = tree.x - view.x;
    const dy = tree.y - view.y;
    show("tree.leaves", view.x + dx * 1.06, view.y + dy * 1.06, { zoom: tree.size });
    show("tree.top", view.x + dx * 1.11 - 2, view.y + dy * 1.11 - 2, { zoom: tree.size });
  }
}

const nearBuildings = nearCamera(buildings, (b, slack) =>
  b.x0 - view.x < WIDE + slack && view.x - b.x1 < WIDE + slack && b.y0 - view.y < HIGH + slack && view.y - b.y1 < HIGH + slack);
// Order of the buildings of this frame, from the farthest to the closest of the middle of the screen.
const near: { b: Building; gap: number }[] = [];

export function drawBuildings(): void {
  drawTo(BUILDINGS);
  clear(0);
  near.length = 0;
  for (const b of nearBuildings()) {
    const k = view.zoom * (1 + b.height);
    // The roof leans away from the middle: a building can only be seen when its ground is.
    if ((b.x0 - view.x) * view.zoom > CX || (b.x1 - view.x) * view.zoom < -CX) continue;
    if ((b.y0 - view.y) * view.zoom > CY || (b.y1 - view.y) * view.zoom < -CY) continue;
    if (k <= 0) continue;
    const gx = Math.max(0, b.x0 - view.x, view.x - b.x1);
    const gy = Math.max(0, b.y0 - view.y, view.y - b.y1);
    near.push({ b, gap: gx + gy });
  }
  near.sort((p, q) => q.gap - p.gap);
  for (const { b } of near) drawBuilding(b);
}

function drawBuilding(b: Building): void {
  const z = view.zoom;
  const k = z * (1 + b.height);
  const x0 = CX + (b.x0 - view.x) * z;
  const x1 = CX + (b.x1 - view.x) * z;
  const y0 = CY + (b.y0 - view.y) * z;
  const y1 = CY + (b.y1 - view.y) * z;
  const rx0 = Math.round(CX + (b.x0 - view.x) * k);
  const rx1 = Math.round(CX + (b.x1 - view.x) * k);
  const ry0 = Math.round(CY + (b.y0 - view.y) * k);
  const ry1 = Math.round(CY + (b.y1 - view.y) * k);
  const color = MATERIAL + b.material * 8;
  const floors = b.style === CONTAINER ? 0 : Math.max(1, Math.round(b.height / 0.05));
  if (b.x0 > view.x) wall(x0, rx0, y0, y1, ry0, ry1, color, 3, floors, b, true);
  if (b.x1 < view.x) wall(x1, rx1, y0, y1, ry0, ry1, color, 1, floors, b, true);
  if (b.y0 > view.y) wall(y0, ry0, x0, x1, rx0, rx1, color, 2, floors, b, false);
  if (b.y1 < view.y) wall(y1, ry1, x0, x1, rx0, rx1, color, 1, floors, b, false);
  roof(b, rx0, ry0, rx1 - rx0, ry1 - ry0, color, k);
}

/**
 * Walls are the part of the picture with the most lines. There, `((v + UP) | 0) - DOWN` rounds v like Math.round, for a third of
 * the work: the sum is always positive, and `| 0` cuts what follows the point.
 */
const DOWN = 4096;
const UP = DOWN + 0.5;

/**
 * One wall, line by line from the ground (`from`) to the roof (`to`). `a0, a1` are its ends on the ground, `b0, b1` on
 * the roof. Sides are drawn as columns, the others as rows.
 */
function wall(
  from: number, to: number, a0: number, a1: number, b0: number, b1: number,
  color: number, shade: number, floors: number, b: Building, side: boolean,
): void {
  const limit = side ? 320 : 240;
  const start = Math.round(from);
  const steps = Math.abs(to - start);
  if (steps === 0) return;
  const direction = to > start ? 1 : -1;
  const width0 = a1 - a0;
  const widthGrows = b1 - b0 - a1 + a0;
  // Only the lines on the screen.
  const s0 = Math.max(0, direction > 0 ? -start : start - limit + 1);
  const s1 = Math.min(steps, direction > 0 ? limit - start : start + 1);
  const moves = b0 - a0;
  const paint = color + shade;
  for (let s = s0, p = start + direction * s0; s < s1; s++, p += direction) {
    const f = s / steps;
    const left = a0 + moves * f;
    const p0 = ((left + UP) | 0) - DOWN;
    const size = ((left + width0 + widthGrows * f + UP) | 0) - DOWN - p0;
    const line = floors === 0 && s % 3 === 0 ? color + 1 : paint;
    if (side) rect(p, p0, 1, size, line);
    else rect(p0, p, size, 1, line);
  }
  if (floors === 0 || steps < floors * 3) return;

  const across = side ? 240 : 320;
  const windows = Math.max(1, Math.round((side ? b.y1 - b.y0 : b.x1 - b.x0) / 12));
  for (let floor = 0; floor < floors; floor++) {
    // The lines of this floor that show glass: from 0.3 to 0.8 of its height.
    let low = Math.max(s0, Math.floor(((floor + 0.3) * steps) / floors));
    let high = Math.min(s1 - 1, Math.ceil(((floor + 0.8) * steps) / floors));
    while (low <= high && (low / steps) * floors - floor <= 0.3) low++;
    while (high >= low && (high / steps) * floors - floor >= 0.8) high--;
    if (low > high) continue;
    const lowStart = a0 + (b0 - a0) * (low / steps);
    const highStart = a0 + (b0 - a0) * (high / steps);
    const lowPitch = (width0 + widthGrows * (low / steps)) / windows;
    const highPitch = (width0 + widthGrows * (high / steps)) / windows;
    const width = Math.max(1, Math.round(lowPitch * 0.55));
    const straight = width === Math.max(1, Math.round(highPitch * 0.55));
    const first = Math.max(0, Math.floor(Math.min(-lowStart / lowPitch, -highStart / highPitch)));
    const last = Math.min(windows, Math.ceil(Math.max((across - lowStart) / lowPitch, (across - highStart) / highPitch)));
    for (let w = first; w < last; w++) {
      const paint = color + (hash(w, floor, b.seed) < 0.45 ? 7 : 0);
      let q = ((lowStart + (w + 0.25) * lowPitch + UP) | 0) - DOWN;
      let wide = width;
      let from = low;
      // Lines where the window is at the same place make a single rectangle: often all of them.
      if (!straight || q !== ((highStart + (w + 0.25) * highPitch + UP) | 0) - DOWN) {
        for (let s = low + 1; s <= high; s++) {
          const pitch = (width0 + widthGrows * (s / steps)) / windows;
          const nextQ = ((a0 + moves * (s / steps) + (w + 0.25) * pitch + UP) | 0) - DOWN;
          const nextWide = pitch < 1 ? 1 : (pitch * 0.55 + 0.5) | 0;
          if (nextQ === q && nextWide === wide) continue;
          const at = direction > 0 ? start + from : start - s + 1;
          if (side) rect(at, q, s - from, wide, paint);
          else rect(q, at, wide, s - from, paint);
          q = nextQ;
          wide = nextWide;
          from = s;
        }
      }
      const at = direction > 0 ? start + from : start - high;
      if (side) rect(at, q, high - from + 1, wide, paint);
      else rect(q, at, wide, high - from + 1, paint);
    }
  }
}

function roof(b: Building, x: number, y: number, w: number, h: number, color: number, k: number): void {
  const px = (v: number): number => Math.max(1, Math.round(v * k));
  if (b.style === RIDGE) {
    // Two slopes and a chimney.
    const wide = w >= h;
    if (wide) {
      rect(x, y, w, h, color + 5);
      rect(x, y, w, h >> 1, color + 6);
      for (let i = 1; i < 6; i++) rect(x, y + Math.round((h * i) / 6), w, 1, color + (i < 3 ? 5 : 4));
      rect(x, y + (h >> 1) - 1, w, 2, color + 3);
    } else {
      rect(x, y, w, h, color + 5);
      rect(x, y, w >> 1, h, color + 6);
      for (let i = 1; i < 6; i++) rect(x + Math.round((w * i) / 6), y, 1, h, color + (i < 3 ? 5 : 4));
      rect(x + (w >> 1) - 1, y, 2, h, color + 3);
    }
    const cx = x + px(8 + (b.seed % 20));
    rect(cx, y + px(6), px(7), px(7), 2);
    rect(cx + 1, y + px(6) + 1, px(7) - 2, px(7) - 2, 1);
    return;
  }
  if (b.style === CONTAINER) {
    rect(x, y, w, h, color + 5);
    const count = Math.round((b.x1 - b.x0 + (b.y1 - b.y0)) / 8);
    for (let i = 0; i < count; i++) {
      if (w > h) rect(x + Math.round((w * i) / count), y, 1, h, color + (i % 2 ? 4 : 6));
      else rect(x, y + Math.round((h * i) / count), w, 1, color + (i % 2 ? 4 : 6));
    }
    rect(x, y, w, 1, color + 6);
    rect(x, y + h - 1, w, 1, color + 4);
    return;
  }
  const edge = px(3);
  rect(x, y, w, h, color + 6);
  rect(x + edge, y + edge, w - edge, h - edge, color + 4);
  rect(x + edge, y + edge, w - 2 * edge, h - 2 * edge, color + 5);
  rect(x + edge, y + edge, w - 2 * edge, px(2), color + 4);
  rect(x + edge, y + edge, px(2), h - 2 * edge, color + 4);
  if (b.style === SAWTOOTH) {
    const count = Math.max(2, Math.round((b.y1 - b.y0) / 16));
    for (let i = 0; i < count; i++) {
      const sy = y + edge + Math.round(((h - 2 * edge) * i) / count);
      rect(x + edge, sy, w - 2 * edge, px(6), color + 6);
      rect(x + edge + px(3), sy + px(6), w - 2 * edge - px(6), px(3), color);
    }
    return;
  }
  const cx = x + w / 2;
  const cy = y + h / 2;
  if (b.style === HELIPAD) {
    const r = Math.min(w, h) * 0.3;
    for (let i = -r; i <= r; i++) {
      const half = Math.sqrt(r * r - i * i);
      rect(Math.round(cx - half), Math.round(cy + i), Math.round(half * 2), 1, color + 4);
    }
    const s = r * 0.45;
    rect(Math.round(cx - s), Math.round(cy - s), px(4), Math.round(s * 2), 12);
    rect(Math.round(cx + s - px(4)), Math.round(cy - s), px(4), Math.round(s * 2), 12);
    rect(Math.round(cx - s), Math.round(cy) - px(2), Math.round(s * 2), px(4), 12);
    return;
  }
  // Air conditioning, stairs and pipes: always at the same places of the same building.
  const count = clamp(Math.floor(((b.x1 - b.x0) * (b.y1 - b.y0)) / 2600), 1, 6);
  for (let i = 0; i < count; i++) {
    const ux = x + Math.round((0.14 + hash(b.seed, i, 1) * 0.58) * w);
    const uy = y + Math.round((0.14 + hash(b.seed, i, 2) * 0.58) * h);
    const size = px(9 + hash(b.seed, i, 3) * 6);
    rect(ux + 2, uy + 2, size, size, color + 4);
    rect(ux, uy, size, size, color + 6);
    rect(ux + px(2), uy + px(2), size - px(4), size - px(4), i % 2 ? color + 4 : 3);
  }
  if (b.sign) {
    const pad = px(26);
    rect(Math.round(cx) - pad, Math.round(cy) - pad, pad * 2, pad * 2, 1);
    rect(Math.round(cx) - pad + 1, Math.round(cy) - pad + 1, pad * 2 - 2, pad * 2 - 2, 2);
    const car = b.sign === "compact";
    centered(b.sign, cx, cy, { zoom: (car ? 1.8 : 2.4) * k, colors: car ? "gold" : undefined, priority: BUILDINGS });
  }
}
