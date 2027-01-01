// The levels, in order. Their drawings are the maps of the same name, in assets/maps/.

import { buttonName } from "cart-sdk";

export interface Level {
  map: string;
  name: string;
  music: string;
  /** How many embers its map holds: the title screen shows the total. */
  embers: number;
  /** Short advice written in the scenery, at a place of the map in pixels. */
  signs: readonly Sign[];
}

export interface Sign {
  x: number;
  y: number;
  lines(): readonly string[];
}

export const LEVELS: readonly Level[] = [
  {
    map: "gatehouse", name: "THE GATEHOUSE", music: "castle", embers: 3,
    signs: [
      { x: 20, y: 136, lines: () => [`${buttonName("cross")}: WALK`, "TOUCH A LANTERN TO LIGHT IT"] },
      { x: 124, y: 108, lines: () => [`${buttonName("a")}:`, "JUMP"] },
      { x: 330, y: 172, lines: () => [`${buttonName("b")}: FLASH`, "GHOSTS FLEE FROM IT"] },
    ],
  },
  { map: "hall", name: "THE GREAT HALL", music: "castle", embers: 3, signs: [] },
  {
    map: "library", name: "THE LIBRARY", music: "castle", embers: 3,
    signs: [{ x: 30, y: 172, lines: () => ["DOWN: DROP", "FROM A SHELF"] }],
  },
  { map: "ramparts", name: "THE RAMPARTS", music: "tower", embers: 3, signs: [] },
  { map: "tower", name: "THE BELL TOWER", music: "tower", embers: 3, signs: [] },
  {
    map: "throne", name: "THE THRONE ROOM", music: "throne", embers: 3,
    signs: [{ x: 44, y: 138, lines: () => ["THE SNUFFER KING", "BLOWS LANTERNS OUT:", "FLASH TO DAZZLE HIM"] }],
  },
];

export const ALL_EMBERS = LEVELS.reduce((total, level) => total + level.embers, 0);
