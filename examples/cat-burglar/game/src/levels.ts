// The markets, in order. Their drawings are the maps of the same name, in assets/maps/.

import { buttonName } from "cart-sdk";

export interface Level {
  map: string;
  name: string;
  palette: string;
  music: string;
  /** Written at the start: what is new here. */
  hint(): readonly string[];
  /** How far a calm merchant sees, in pixels. */
  sight: number;
  /** Frames that a merchant needs to be sure, when the cat is far. */
  patience: number;
  /** Speed of a merchant who runs, in pixels per frame. */
  chase: number;
}

export const LEVELS: readonly Level[] = [
  {
    map: "dockside", name: "DOCKSIDE", palette: "morning", music: "tiptoe", sight: 72, patience: 60, chase: 1.1,
    hint: () => ["TOUCH A FISH TO STEAL IT, THEN BRING IT HOME", "STAY OUT OF THE YELLOW LIGHT: MERCHANTS SEE THERE"],
  },
  {
    map: "fishrow", name: "FISH ROW", palette: "day", music: "tiptoe", sight: 76, patience: 54, chase: 1.2,
    hint: () => ["SIT IN A CARDBOARD BOX: NOBODY SEES YOU", `${buttonName("a")} DASHES OUT OF TROUBLE`],
  },
  {
    map: "square", name: "PIGEON SQUARE", palette: "day", music: "tiptoe", sight: 80, patience: 50, chase: 1.25,
    hint: () => [`${buttonName("b")}: MEOW, AND MERCHANTS COME TO LOOK`, "PIGEONS FLY AWAY WITH A LOT OF NOISE"],
  },
  {
    map: "doglane", name: "OLD DOG LANE", palette: "golden", music: "tiptoe", sight: 80, patience: 48, chase: 1.3,
    hint: () => ["LET THE DOG SLEEP: A MEOW OR A DASH WAKES HIM", "HIS LEASH IS SHORT"],
  },
  {
    map: "rush", name: "EVENING RUSH", palette: "dusk", music: "prowl", sight: 84, patience: 45, chase: 1.35,
    hint: () => ["ONE MERCHANT NEVER WALKS, HE LOOKS AROUND", "EACH FISH THAT YOU CARRY SLOWS YOU DOWN"],
  },
  {
    map: "tuna", name: "GOLDEN TUNA", palette: "night", music: "prowl", sight: 88, patience: 42, chase: 1.4,
    hint: () => ["THE GOLDEN TUNA HAS ITS OWN GUARD", "MEOW TO MAKE HIM LEAVE"],
  },
];
