// Who plays: one keeper, or two when the friend has joined.

import { playSound } from "cart-sdk";
import { pressed } from "./input.ts";

export const party = { hasFriend: false };

/** The second player joins with A or START, on the title screen or in a level. Returns true when it happens. */
export function friendJoins(): boolean {
  if (party.hasFriend || !(pressed("a", 2) || pressed("start", 2))) return false;
  party.hasFriend = true;
  playSound("join");
  return true;
}
