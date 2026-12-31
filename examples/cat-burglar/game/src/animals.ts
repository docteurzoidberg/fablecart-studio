// The dog on his leash and the pigeons: they do not steal, they tell.

import { frame, playSound, random } from "cart-sdk";
import { marketSprite } from "./camera.ts";
import { cat } from "./cat.ts";
import { burst } from "./effects.ts";
import { makeNoise } from "./merchants.ts";
import { world } from "./world.ts";
import type { Point } from "./world.ts";

export const LEASH = 58;
const DOG_SPEED = 1.7;
const DOG_BITES = 11;
const DOG_WAKES = 17;
const BARK_HEARD = 130;
const AWAKE = 260;

interface Dog extends Point {
  home: Point;
  isAwake: boolean;
  wokeAt: number;
  left: boolean;
  isRunning: boolean;
}
interface Pigeon extends Point {
  left: boolean;
  /** When it flew away, or -1. */
  flewAt: number;
  speedX: number;
  speedY: number;
}

export let dogs: Dog[] = [];
export let flocks: Pigeon[][] = [];

export function placeAnimals(): void {
  dogs = world.dogs.map((home) => ({ ...home, home, isAwake: false, wokeAt: 0, left: false, isRunning: false }));
  flocks = world.pigeons.map((point) =>
    [[-7, 2], [5, -4], [6, 6]].map(([x, y], i) => ({ x: point.x + x!, y: point.y + y!, left: i !== 1, flewAt: -1, speedX: 0, speedY: 0 })),
  );
}

/** A meow or a dash, near enough, wakes the dog. */
export function wakeDogs(point: Point, radius: number): void {
  for (const dog of dogs) {
    if (Math.hypot(point.x - dog.x, point.y - dog.y) > radius) continue;
    if (!dog.isAwake) dog.wokeAt = frame();
    dog.isAwake = true;
  }
}

/** Plays one frame. True when the dog has the cat. */
export function updateAnimals(): boolean {
  let caught = false;
  for (const dog of dogs) if (updateDog(dog)) caught = true;
  for (const flock of flocks) {
    const isScared = flock.some((pigeon) => pigeon.flewAt < 0 && Math.hypot(pigeon.x - cat.x, pigeon.y - cat.y) < 15);
    if (!isScared || cat.hidden) continue;
    playSound("flutter");
    for (const pigeon of flock) {
      pigeon.flewAt = frame();
      pigeon.speedX = (pigeon.x < cat.x ? -1 : 1) * (1.2 + random(80) / 100);
      pigeon.speedY = -1.4 - random(80) / 100;
      pigeon.left = pigeon.speedX < 0;
      burst("small.feather", pigeon.x, pigeon.y, 2, 0.7, 0.03);
    }
    makeNoise(flock[0]!, 105);
  }
  for (const pigeon of flocks.flat()) {
    if (pigeon.flewAt < 0) continue;
    pigeon.x += pigeon.speedX;
    pigeon.y += pigeon.speedY;
  }
  return caught;
}

function updateDog(dog: Dog): boolean {
  const far = Math.hypot(cat.x - dog.x, cat.y - dog.y);
  if (!dog.isAwake) {
    if (far < DOG_WAKES && !cat.hidden) wakeDogs(dog, 1);
    dog.isRunning = false;
    return false;
  }
  const age = frame() - dog.wokeAt;
  if (age === 12 || age === 40 || age === 68) {
    playSound("bark");
    if (age === 12) makeNoise(dog, BARK_HEARD);
  }
  const wants = !cat.hidden && age > 20 && age < AWAKE && Math.hypot(cat.x - dog.home.x, cat.y - dog.home.y) < LEASH + 24;
  const goal = wants ? cat : dog.home;
  const way = Math.hypot(goal.x - dog.x, goal.y - dog.y);
  dog.isRunning = way > DOG_SPEED && age > 20;
  if (dog.isRunning) {
    const speed = wants ? DOG_SPEED : 0.7;
    dog.left = goal.x < dog.x;
    dog.x += ((goal.x - dog.x) / way) * speed;
    dog.y += ((goal.y - dog.y) / way) * speed;
    const pulls = Math.hypot(dog.x - dog.home.x, dog.y - dog.home.y);
    if (pulls > LEASH) {
      dog.x = dog.home.x + ((dog.x - dog.home.x) / pulls) * LEASH;
      dog.y = dog.home.y + ((dog.y - dog.home.y) / pulls) * LEASH;
    }
  } else if (age >= AWAKE) {
    dog.isAwake = false;
  }
  return wants && far < DOG_BITES;
}

export function drawLeash(dog: Dog): void {
  // The stake, the leash, and how far it goes when he is awake.
  marketSprite("small.dust", dog.home.x, dog.home.y + 6, { origin: "center", colors: "soot" });
  if (!dog.isAwake) return;
  for (let i = 1; i < 6; i++) {
    marketSprite("small.drop", dog.home.x + ((dog.x - dog.home.x) * i) / 6, dog.home.y + 4 + ((dog.y - dog.home.y) * i) / 6, { origin: "center", colors: "redder" });
  }
  for (let i = 0; i < 24; i++) {
    const angle = ((i + frame() / 40) * Math.PI) / 12;
    marketSprite("small.drop", dog.home.x + Math.cos(angle) * (LEASH + 8), dog.home.y + Math.sin(angle) * (LEASH + 8), { origin: "center", colors: "redder" });
  }
}

export function drawDog(dog: Dog): void {
  const picture = !dog.isAwake ? "dog.sleep" : dog.isRunning ? "dog.run" : "dog";
  if (!dog.isAwake) {
    marketSprite(picture, dog.x, dog.y + 7, { origin: "bottom" });
    const rise = frame() % 90;
    if (rise < 70) marketSprite("small.sleepy", dog.x - 8 - rise / 9, dog.y - 6 - rise / 5, { origin: "center", priority: 2 });
    return;
  }
  marketSprite(dog.isRunning ? picture : "dog.run", dog.x, dog.y + 7, { origin: "bottom", flipX: dog.left });
  if (frame() - dog.wokeAt < 80) marketSprite("small.alert", dog.x, dog.y - 11, { origin: "bottom", priority: 2 });
}

export function drawPigeon(pigeon: Pigeon): void {
  if (pigeon.flewAt >= 0) marketSprite("pigeon.fly", pigeon.x, pigeon.y, { origin: "center", flipX: !pigeon.left, priority: 2 });
  else marketSprite("pigeon.peck", pigeon.x, pigeon.y + 4, { origin: "bottom", flipX: !pigeon.left, since: Math.round(pigeon.x) * 7 });
}
