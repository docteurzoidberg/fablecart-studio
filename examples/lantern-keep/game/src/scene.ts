// What a scene answers at the end of a frame: the scene to go to, or undefined to stay.

export type Next =
  | { scene: "title" }
  | { scene: "play"; level: number }
  | { scene: "ending" }
  | undefined;
