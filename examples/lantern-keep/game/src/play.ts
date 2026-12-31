// A level being played: from the first step in the room to the door, or to the last heart.

import { frame, playMusic, playSound, stopMusic, watch } from "cart-sdk";
import { followWithCamera, isOnScreen, placeCamera, roomSprite, toScreen, camera } from "./camera.ts";
import { clearEffects, puffs, sparks, updateEffects } from "./effects.ts";
import { dazzleGhosts, drawGhost, isHarmful, newGhosts, touchesGhost, updateGhost } from "./ghosts.ts";
import type { Ghost } from "./ghosts.ts";
import { drawHud, drawLost, drawPause, drawResult, drawSigns, drawTitleOfLevel, startHud } from "./hud.ts";
import { pressed } from "./input.ts";
import { drawIris } from "./iris.ts";
import {
  FLASH_RADIUS, carryKeeper, drawKeeper, followAsFlame, hitKeeper, newKeeper, reviveKeeper, updateKeeper,
} from "./keeper.ts";
import type { Keeper } from "./keeper.ts";
import { LEVELS } from "./levels.ts";
import type { Level } from "./levels.ts";
import { LANTERN_REACH, darken, spreadLight } from "./light.ts";
import { friendJoins, party } from "./party.ts";
import { embersFound, finishLevel } from "./progress.ts";
import type { Next } from "./scene.ts";
import { drawSky, flickerLight, paintSky } from "./sky.ts";
import { loadWorld, world } from "./world.ts";
import type { Lantern, Point } from "./world.ts";

type Phase = "playing" | "paused" | "won" | "lost";

const IRIS_FRAMES = 45;
/** Frames before a button is read on the last screen of a level: nobody should skip it by accident. */
const READING_TIME = 40;
/** Frames before a keeper who is out of the screen is carried back to the other one. */
const LOST_FROM_SIGHT = 90;

/** The state of the level. The robot reads it too. */
export const room = {
  level: 0,
  phase: "playing" as Phase,
  /** Frame when the phase began. */
  since: 0,
  /** Frames played, without the pauses. */
  time: 0,
  allLit: false,
  isBestTime: false,
  keepers: [] as Keeper[],
  ghosts: [] as Ghost[],
};
let lastLantern: Lantern | undefined;
let outOfSight = 0;

function level(): Level {
  return LEVELS[room.level] ?? LEVELS[0]!;
}

export function start(number: number): void {
  room.level = number;
  room.time = 0;
  room.allLit = false;
  setPhase("playing");
  lastLantern = undefined;
  outOfSight = 0;
  loadWorld(level().map);
  darken();
  paintSky();
  clearEffects();
  room.ghosts = newGhosts();
  room.keepers = [newKeeper(1, world.start)];
  if (party.hasFriend) addFriend();
  placeCamera(world.start);
  playMusic(level().music);
}

function setPhase(phase: Phase): void {
  room.phase = phase;
  room.since = frame();
}

function addFriend(): void {
  const first = room.keepers[0]!;
  const place = first.standing ? first.safePlace : world.start;
  room.keepers.push(newKeeper(2, { x: place.x + (room.time === 0 ? 14 : 0), y: place.y }));
}

export function update(): Next {
  if (room.phase === "playing") updateRoom();
  const next = readMenus();
  draw();
  watchRoom();
  return next;
}

// ---------------------------------------------------------------- Rules

function updateRoom(): void {
  room.time++;
  if (friendJoins()) addFriend();
  for (const keeper of room.keepers) {
    if (keeper.standing && updateKeeper(keeper)) {
      dazzleGhosts(room.ghosts, keeper.body.x, keeper.body.y - 8, FLASH_RADIUS);
    }
  }
  updateGhosts();
  const standing = room.keepers.filter((keeper) => keeper.standing);
  if (standing.length === 0) {
    setPhase("lost");
    stopMusic();
    playMusic("lost", { loop: false });
    return;
  }
  for (const keeper of standing) takeWhatIsNear(keeper);
  world.lanterns.forEach(growLight);
  bringBackLostKeeper(standing);
  followWithCamera(cameraTarget(standing));
}

function updateGhosts(): void {
  const standing = room.keepers.filter((keeper) => keeper.standing);
  const preys = standing.map((keeper) => keeper.body);
  for (const ghost of room.ghosts) {
    updateGhost(ghost, preys);
    if (!isHarmful(ghost)) continue;
    for (const keeper of standing) {
      if (touchesGhost(ghost, keeper.body)) hitKeeper(keeper, ghost.x);
    }
  }
}

function takeWhatIsNear(keeper: Keeper): void {
  const { body } = keeper;
  for (const lantern of world.lanterns) {
    if (!lantern.lit && touchesThing(body, lantern)) light(lantern, keeper);
  }
  for (const ember of world.embers) {
    if (ember.taken || !touchesThing(body, ember)) continue;
    ember.taken = true;
    playSound("ember");
    sparks(ember.x, ember.y - 8, 8);
  }
  if (room.allLit && body.grounded && touchesDoor(body)) leave();
}

/** Lanterns and embers are taken from the same distance. */
export function touchesThing(feet: Point, thing: Point): boolean {
  return isNear(feet, thing, 12, 20);
}

export function touchesDoor(feet: Point): boolean {
  return isNear(feet, { x: world.door.x + 8, y: world.door.y }, 10, 4);
}

function isNear(a: Point, b: Point, across: number, down: number): boolean {
  return Math.abs(a.x - b.x) < across && Math.abs(a.y - b.y) < down;
}

function light(lantern: Lantern, keeper: Keeper): void {
  lantern.lit = true;
  lastLantern = lantern;
  playSound("lantern");
  sparks(lantern.x, lantern.y - 16, 14);
  for (const fallen of room.keepers) {
    if (!fallen.standing) reviveKeeper(fallen, keeper.safePlace);
  }
  if (world.lanterns.some((each) => !each.lit)) return;
  room.allLit = true;
  for (const ghost of room.ghosts) puffs(ghost.x, ghost.y, ghost.kind === "king" ? 30 : 8);
  room.ghosts = [];
  playSound("door");
  playMusic("victory", { loop: false });
}

/** The light of a lantern spreads little by little. The one of the last lantern fills the whole room. */
function growLight(lantern: Lantern): void {
  const isLast = room.allLit && lantern === lastLantern;
  const reach = isLast ? 2 * (world.columns + world.rows) : LANTERN_REACH;
  if (!lantern.lit || lantern.spread >= reach || (!isLast && frame() % 2 === 0)) return;
  spreadLight(lantern);
}

function leave(): void {
  const embers = world.embers.flatMap((ember, i) => (ember.taken ? [i] : []));
  room.isBestTime = finishLevel(room.level, room.time, embers);
  setPhase("won");
  playSound("select");
}

// ---------------------------------------------------------------- Two keepers, one screen

/** Between the two keepers, or on the one who moved last when they are too far from each other. */
function cameraTarget(standing: readonly Keeper[]): Point {
  const [first, second] = standing;
  if (first === undefined) return world.start;
  if (second === undefined) return first.body;
  const across = Math.abs(first.body.x - second.body.x);
  const down = Math.abs(first.body.y - second.body.y);
  if (across > 270 || down > 190) return second.movedAt > first.movedAt ? second.body : first.body;
  return { x: (first.body.x + second.body.x) / 2, y: (first.body.y + second.body.y) / 2 };
}

function bringBackLostKeeper(standing: readonly Keeper[]): void {
  const lost = standing.find((keeper) => !isOnScreen(keeper.body, 4));
  const seen = standing.find((keeper) => keeper !== lost);
  if (lost === undefined || seen === undefined) {
    outOfSight = 0;
  } else if (++outOfSight > LOST_FROM_SIGHT) {
    outOfSight = 0;
    carryKeeper(lost, seen.safePlace);
  }
}

// ---------------------------------------------------------------- Menus

function readMenus(): Next {
  const age = frame() - room.since;
  if (age === 0) return undefined;
  if (room.phase === "playing") {
    if (pressed("start", 1) && room.time > IRIS_FRAMES) setPhase("paused");
  } else if (room.phase === "paused") {
    if (pressed("start", 1) || pressed("a", 1)) setPhase("playing");
    if (pressed("select", 1)) return { scene: "title" };
  } else if (age > READING_TIME) {
    const goesOn = pressed("a", 1) || pressed("start", 1) || pressed("a", 2);
    if (room.phase === "lost") {
      if (goesOn) return { scene: "play", level: room.level };
      if (pressed("b", 1)) return { scene: "title" };
    } else if (goesOn) {
      return room.level + 1 < LEVELS.length ? { scene: "play", level: room.level + 1 } : { scene: "ending" };
    }
  }
  return undefined;
}

// ---------------------------------------------------------------- Pictures

function draw(): void {
  flickerLight();
  drawSky(camera.x, true);
  roomSprite(room.allLit ? "door.open" : "door", world.door.x + 8, world.door.y, { origin: "bottom" });
  drawLanterns();
  drawEmbers();
  room.ghosts.forEach(drawGhost);
  const leader = room.keepers.find((keeper) => keeper.standing);
  for (const keeper of [...room.keepers].reverse()) {
    if (keeper.standing) drawKeeper(keeper);
    else if (leader !== undefined) followAsFlame(keeper, leader);
  }
  updateEffects();

  startHud();
  drawSigns(level().signs);
  drawHud(room.keepers, world.lanterns, world.embers);
  const age = frame() - room.since;
  if (room.time < 150) drawTitleOfLevel(room.level, level().name);
  if (room.phase === "paused") drawPause();
  if (room.phase === "won") drawResult(room.level, room.time, room.isBestTime, world.embers);
  if (room.phase === "lost") {
    const center = toScreen(room.keepers[0]!.body);
    drawIris(center.x, center.y, 0.45 - age / 60);
    drawLost(age > READING_TIME);
  } else if (room.time < IRIS_FRAMES) {
    const center = toScreen(world.start);
    drawIris(center.x, center.y - 8, room.time / IRIS_FRAMES);
  }
}

export function drawLanterns(): void {
  for (const lantern of world.lanterns) {
    roomSprite(lantern.lit ? "lantern.lit" : "lantern", lantern.x, lantern.y, { origin: "bottom" });
  }
}

function drawEmbers(): void {
  world.embers.forEach((ember, i) => {
    if (ember.taken) return;
    const known = embersFound(room.level).includes(i);
    const y = ember.y - 8 + Math.sin(frame() / 15 + i) * 2;
    roomSprite(known ? "small.known" : "small.ember", ember.x, y, { origin: "center" });
  });
}

function watchRoom(): void {
  const [first, second] = room.keepers;
  watch("level", room.level + 1);
  watch("lost", room.phase === "lost");
  watch("won", room.phase === "won");
  watch("lit", world.lanterns.filter((lantern) => lantern.lit).length);
  watch("embers", world.embers.filter((ember) => ember.taken).length);
  watch("hearts", first?.hearts ?? 0);
  watch("friend hearts", second?.hearts ?? 0);
  watch("friend stands", second?.standing ?? false);
}
