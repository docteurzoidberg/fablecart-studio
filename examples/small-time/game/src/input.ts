// The buttons, read once per frame.
import { button, buttonPressed } from "cart-sdk";
import type { Button } from "cart-sdk";

const NAMES = ["left", "right", "up", "down", "a", "b", "start", "select"] as const;
type Pad = Record<(typeof NAMES)[number], boolean>;
const none = (): Pad => ({ left: false, right: false, up: false, down: false, a: false, b: false, start: false, select: false });

export const held = none();
export const pressed = none();

export function readButtons(): void {
  for (const name of NAMES) {
    held[name] = button(name);
    pressed[name] = buttonPressed(name);
  }
}
/** Lets the test driver hold buttons in place of the player. */
export function pretend(names: readonly Button[]): void {
  for (const name of NAMES) {
    const now = names.includes(name);
    pressed[name] = now && !held[name];
    held[name] = now;
  }
}
