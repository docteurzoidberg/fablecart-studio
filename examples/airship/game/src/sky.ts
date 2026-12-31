import { color, drawTo, image, planeTiles, rect, setMap } from "cart-sdk";

/** Paints the sky on plane 0, down to a line of the screen. Plane 0 keeps it. */
export function paintSky(bottom: number): void {
  drawTo(0);
  const bands = 32, sky = color("sky"), high = bottom / bands;
  for (let i = 0; i < bands; i++) rect(0, Math.floor(i * high), 320, i === bands - 1 ? 240 : Math.ceil(high), sky + i);
}

/** Mountains on plane 1: 512 pixels that repeat from side to side, once from top to bottom. */
export function mountains(): void {
  planeTiles(1, 32, 32, 16);
  setMap(1, Array.from({ length: 32 * 32 }, (_, i) => (i < 32 * 6 ? image("far", i) : -1)));
}
