// Small helpers shared by every file of the game. Angles are in degrees: 0 is up, 90 is right.

export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
const RAD = Math.PI / 180;

export function sin(angle: number): number {
  return Math.sin(angle * RAD);
}
export function cos(angle: number): number {
  return Math.cos(angle * RAD);
}
/** Direction from one point to another. */
export function heading(dx: number, dy: number): number {
  return Math.atan2(dx, -dy) / RAD;
}
/** Shortest turn from one angle to another, from -180 to 180. */
export function turn(from: number, to: number): number {
  let d = (to - from) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}
export function clamp(v: number, low: number, high: number): number {
  return v < low ? low : v > high ? high : v;
}
export function dist(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}
/** A number from 0 to 1 that depends only on its arguments: the city is the same in every game. */
export function hash(a: number, b: number, c = 0): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function pick<T>(list: readonly T[], value: number): T {
  return list[Math.floor(value * list.length) % list.length] as T;
}
