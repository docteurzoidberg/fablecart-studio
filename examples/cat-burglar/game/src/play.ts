// One market: steal all the fish, bring them home, three lives.

import { frame, playMusic, playSound, setColor, sprite, usePalette, watch } from "cart-sdk";
import { dogs, placeAnimals, updateAnimals, wakeDogs } from "./animals.ts";
import { BAR, camera, followWithCamera, placeCamera, shakeCamera } from "./camera.ts";
import { STRENGTH, carriedWeight, cat, placeCat, updateCat, weightOf } from "./cat.ts";
import { burst, clearEffects, drawEffects, drawWords, say } from "./effects.ts";
import { LIVES, drawBar, drawHint, drawIntro, drawOver, drawPause, drawResult, ink, startHud } from "./hud.ts";
import type { Result } from "./hud.ts";
import { pressed } from "./input.ts";
import { drawIris } from "./iris.ts";
import { LEVELS } from "./levels.ts";
import { isChased, makeNoise, merchants, placeMerchants, updateMerchants } from "./merchants.ts";
import { finishLevel } from "./progress.ts";
import type { Next } from "./scene.ts";
import { drawSight } from "./sight.ts";
import { drawStage } from "./stage.ts";
import { TILE, loadWorld, world } from "./world.ts";
import type { Fish } from "./world.ts";

type Phase = "intro" | "play" | "pause" | "caught" | "over" | "clear" | "leave";
const PHASES: readonly Phase[] = ["intro", "play", "pause", "caught", "over", "clear", "leave"];

const INTRO = 110;
const OPENING = 40;
const CAUGHT = 95;
const HINT = 420;
const MEOW_HEARD = 125;
const DASH_HEARD = 74;
/** The cat steals from the side of a stall, this far from its edge. */
const REACH = 7;

export const game = {
  level: 0,
  phase: "intro" as Phase,
  since: 0,
  lives: LIVES,
  time: 0,
  wasCaught: false,
  wasChased: false,
};
let result: Result | undefined;
let leavesTo: Next;
let happyUntil = 0;
let fullAt = 0;
let music = "";
let calmAt = 0;

export function start(level: number): void {
  Object.assign(game, { level, lives: LIVES, time: 0, wasCaught: false, wasChased: false });
  usePalette(LEVELS[level]!.palette);
  loadWorld(LEVELS[level]!.map);
  result = undefined;
  happyUntil = 0;
  music = "";
  setPlaces();
  setPhase("intro");
}

/** Everybody at their place, and the cat at home. */
function setPlaces(): void {
  placeCat(world.start);
  placeMerchants(LEVELS[game.level]!);
  placeAnimals();
  clearEffects();
  placeCamera(cat);
  calmAt = -1000;
  play(LEVELS[game.level]!.music);
}

function setPhase(phase: Phase): void {
  game.phase = phase;
  game.since = frame();
}

function play(song: string, loop = true): void {
  if (song === music) return;
  music = song;
  playMusic(song, { loop });
}

export function update(): Next {
  const age = frame() - game.since;
  let next: Next;
  switch (game.phase) {
    case "intro":
      if (age >= INTRO || (age > 20 && (pressed("a") || pressed("start")))) setPhase("play");
      break;
    case "play":
      if (pressed("start")) {
        playSound("select");
        setPhase("pause");
      } else {
        playFrame();
      }
      break;
    case "pause":
      if (pressed("start") || pressed("a")) setPhase("play");
      if (pressed("select")) leave({ scene: "title" });
      break;
    case "caught":
      if (age === CAUGHT) afterCaught();
      break;
    case "over":
      if (age < 60) break;
      if (pressed("a") || pressed("start")) leave({ scene: "play", level: game.level });
      if (pressed("b")) leave({ scene: "title" });
      break;
    case "clear":
      if ([30, 52, 74].includes(age)) playSound(result!.stars[(age - 30) / 22] ? "star" : "select");
      if (age > 110 && (pressed("a") || pressed("start"))) {
        leave(game.level + 1 < LEVELS.length ? { scene: "play", level: game.level + 1 } : { scene: "ending" });
      }
      break;
    case "leave":
      if (age >= 30) next = leavesTo;
      break;
  }
  draw(frame() - game.since);
  report();
  return next;
}

function leave(to: Next): void {
  leavesTo = to;
  playSound("select");
  setPhase("leave");
}

function playFrame(): void {
  game.time++;
  const { dashed, meowed } = updateCat();
  if (dashed) wakeDogs(cat, DASH_HEARD);
  if (meowed) {
    wakeDogs(cat, MEOW_HEARD);
    makeNoise(cat, MEOW_HEARD);
  }
  steal();
  bringHome();
  const isHeld = updateMerchants();
  const isBitten = updateAnimals();
  followWithCamera(cat);

  if (isChased()) {
    game.wasChased = true;
    calmAt = frame() + 90;
    play("chase");
  } else if (frame() > calmAt) {
    play(LEVELS[game.level]!.music);
  }
  if (isHeld || isBitten) {
    game.lives--;
    game.wasCaught = true;
    playSound("caught");
    shakeCamera(14);
    burst("small.spark", cat.x, cat.y - 6, 8, 1.8);
    setPhase("caught");
  } else if (world.fish.every((fish) => fish.state === "home")) {
    const stars = [true, !game.wasCaught, !game.wasChased] as const;
    const isBest = finishLevel(game.level, game.time, stars.filter(Boolean).length);
    result = { level: game.level, time: game.time, isBest, stars };
    happyUntil = Infinity;
    play("clear", false);
    setPhase("clear");
  }
}

function steal(): void {
  for (const fish of world.fish) {
    if (fish.state !== "stall") continue;
    const across = Math.max(0, Math.abs(cat.x - fish.x) - TILE / 2);
    const down = Math.max(0, Math.abs(cat.y - fish.y) - TILE / 2);
    if (Math.hypot(across, down) > REACH) continue;
    if (carriedWeight() + weightOf(fish) > STRENGTH) {
      if (frame() - fullAt > 70) {
        fullAt = frame();
        playSound("full");
        say("TOO HEAVY! GO HOME FIRST", cat.x, cat.y - 18, ink.red);
      }
      continue;
    }
    fish.state = "carried";
    cat.carried.push(fish);
    playSound("steal");
    burst("small.spark", fish.x, fish.y - 2, 5, 1);
    say(fish.golden ? "THE GOLDEN TUNA!" : "FISH!", fish.x, fish.y - 10, ink.yellow);
  }
}

function bringHome(): void {
  if (cat.carried.length === 0 || Math.hypot(cat.x - world.den.x, cat.y - (world.den.y + TILE)) > 13) return;
  for (const fish of cat.carried) fish.state = "home";
  const left = world.fish.filter((fish) => fish.state !== "home").length;
  say(left === 0 ? "ALL OF THEM!" : `${left} TO GO`, world.den.x, world.den.y - 6, ink.green);
  cat.carried = [];
  happyUntil = frame() + 110;
  playSound("home");
  playSound("kitten");
  burst("small.spark", world.den.x, world.den.y + 6, 7, 1.3);
}

/** What she carried goes back to the stalls, what is home stays there. */
function afterCaught(): void {
  for (const fish of cat.carried as Fish[]) fish.state = "stall";
  cat.carried = [];
  if (game.lives > 0) {
    setPlaces();
    setPhase("play");
    game.since = frame() - HINT;
  } else {
    play("over", false);
    setPhase("over");
  }
}

function draw(age: number): void {
  // The two colors of the water change places.
  const wave = frame() % 80 < 40;
  if (frame() % 40 === 0 && LEVELS[game.level]!.palette === "morning") {
    setColor(28, wave ? 0x3a7ec0 : 0x5c9cd4);
    setColor(29, wave ? 0x5c9cd4 : 0x3a7ec0);
  }
  drawSight(merchants);
  const isCaught = game.phase === "caught" || (game.phase === "over" && age < 1);
  drawStage(happyUntil, !isCaught && game.phase !== "over");
  if (isCaught) drawCaught(age);
  drawEffects();

  startHud();
  drawWords();
  drawBar(game.lives, game.time);
  if (game.phase === "play" && game.lives === LIVES && age < HINT && game.time < HINT) drawHint(LEVELS[game.level]!.hint());
  if (game.phase === "pause") drawPause();
  if (game.phase === "over") drawOver(age > 60);
  if (game.phase === "clear" && result) drawResult(result, age);

  const eyeX = cat.x - camera.x;
  const eyeY = cat.y - camera.y;
  if (game.phase === "intro") {
    drawIris(eyeX, eyeY, age / OPENING, BAR);
    drawIntro(game.level);
  }
  if (game.phase === "leave") drawIris(eyeX, eyeY, 1 - age / 28, BAR);
  if (game.phase === "caught" && age > CAUGHT - 30 && game.lives > 0) drawIris(eyeX, eyeY, 1 - (age - CAUGHT + 30) / 28, BAR);
}

/** She jumps, turns in the air, and sees stars. */
function drawCaught(age: number): void {
  const x = cat.x - camera.x;
  const y = cat.y - camera.y;
  const hop = Math.max(0, Math.sin((Math.min(age, 40) / 40) * Math.PI) * 26);
  sprite("cat", x, y - hop - 4, { origin: "center", angle: Math.min(age, 40) * 27, priority: 2, colors: age < 8 ? "flash" : undefined });
  if (age < 40) return;
  for (let i = 0; i < 3; i++) {
    const angle = age / 8 + (i * Math.PI * 2) / 3;
    sprite("small.spark", x + Math.cos(angle) * 10, y - 14 + Math.sin(angle) * 3, { origin: "center", priority: 2 });
  }
}

function report(): void {
  watch("level", game.level + 1);
  watch("phase", PHASES.indexOf(game.phase));
  watch("lives", game.lives);
  watch("home", world.fish.filter((fish) => fish.state === "home").length);
  watch("carried", cat.carried.length);
  watch("chased", isChased());
  watch("dog awake", dogs.some((dog) => dog.isAwake));
  watch("hidden", cat.hidden);
  watch("stars", result ? result.stars.filter(Boolean).length : 0);
}

