// The cars on sale in Brassport, and the clothes of its people. Their drawings are in sprites.txt.

export interface Model {
  name: string;
  image: string;
  /** Lines `colors` of sprites.txt. */
  paints: readonly string[];
  speed: number;
  power: number;
  grip: number;
  health: number;
  price: number;
  /** Height of the image, for the collisions. */
  length: number;
  /** Image of the burnt car. */
  wreck: string;
}

const model = (
  name: string, image: string, paints: readonly string[], length: number,
  speed: number, power: number, grip: number, health: number, price: number, wreck = image,
): Model => ({ name, image, paints, length, speed, power, grip, health, price, wreck });

export const SPORT_MODEL = 2;
export const TAXI = 4;
export const VAN_MODEL = 5;
export const POLICE = 6;
export const LIMO_MODEL = 7;
export const MODELS: Model[] = [
  model("BEANIE", "compact", ["red", "blue", "teal", "yellow"], 23, 3.3, 0.06, 0.8, 80, 150),
  model("STATESMAN", "sedan", ["blue", "green", "white", "purple", "gray"], 26, 3.6, 0.062, 0.8, 100, 250),
  model("VIPERA GT", "sport", ["red", "yellow", "white", "teal"], 25, 4.7, 0.095, 0.84, 90, 900),
  model("MULE", "pickup", ["red", "green", "gray", "blue"], 28, 3.3, 0.06, 0.78, 140, 220),
  model("CITY CAB", "sedan.taxi", ["yellow"], 26, 3.7, 0.066, 0.8, 100, 260, "sedan"),
  model("FROSTY VAN", "van", ["white"], 28, 3.1, 0.052, 0.78, 150, 300),
  model("PATROL", "sedan.patrol", ["black"], 26, 4.2, 0.08, 0.82, 120, 400, "sedan"),
  model("BARONESS", "limo", ["black"], 33, 3.7, 0.055, 0.76, 170, 1200),
];

/** Clothes of the passers-by: lines `colors` of sprites.txt, as "player", "police" and "gang". */
export const CLOTHES = ["red-shirt", "green-shirt", "white-shirt", "teal-shirt", "pink-shirt", "blue-shirt"];
