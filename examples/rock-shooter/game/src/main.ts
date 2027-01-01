// 2D: a whole game in one short file. The ship moves, shoots and breaks rocks, which are only sprites.
import {
  WINDOW, button, buttonName, buttonPressed, clear, color, drawTo, frame, load, loadSounds, loadSprites, playMusic, playSound, random, rect, save, sprite, stopMusic,
  text, usePalette, watch,
} from "cart-sdk";

interface Rock {
  x: number;
  y: number;
  /** 0 is the smallest one. */
  size: number;
  speedX: number;
  speedY: number;
  spin: number;
}

const RADIUS = [7, 10, 13], POINTS = [30, 20, 10];
const SHIP_Y = 214;

const stars = Array.from({ length: 90 }, () => ({ x: random(320), y: random(240), speed: 0.2 + random(100) / 60 }));
let best = load<number>() ?? 0;
let ship = 160, push = 0;
let shots: { x: number; y: number }[] = [];
let rocks: Rock[] = [];
let booms: { x: number; y: number; since: number; zoom: number }[] = [];
let score = 0, lives = 0, started = 0, safeUntil = 0;

export function init(): void {
  loadSprites("sprites.txt");
  loadSounds("sounds.txt");
  usePalette("space");
}

function start(): void {
  shots = [];
  rocks = [];
  score = 0;
  lives = 3;
  ship = 160;
  started = frame();
  playMusic("theme");
}

/** Sounds come from where things are. */
const pan = (x: number) => (x - 160) / 2;
const touch = (a: { x: number; y: number }, x: number, y: number, distance: number) => Math.hypot(a.x - x, a.y - y) < distance;

function moveShip(): void {
  push = Number(button("right")) - Number(button("left"));
  ship = Math.max(8, Math.min(312, ship + push * 2.6));
  if (buttonPressed("a")) {
    shots.push({ x: ship, y: SHIP_Y - 10 });
    playSound("shoot", { pan: pan(ship) });
  }
  for (const shot of shots) shot.y -= 5;
  shots = shots.filter((shot) => shot.y > -6);
}

function moveRocks(): void {
  // More and more rocks: two per second, then up to four.
  const wait = Math.max(15, 32 - Math.floor((frame() - started) / 120));
  if (frame() % wait === 0) {
    const size = random(3);
    rocks.push({ x: 20 + random(280), y: -16, size, speedX: (random(100) - 50) / 90, speedY: 1.5 - size * 0.3 + random(60) / 100, spin: random(9) - 4 });
  }
  for (const rock of rocks) {
    rock.x += rock.speedX;
    rock.y += rock.speedY;
  }
  rocks = rocks.filter((rock) => rock.y < 260 && !broken(rock));
}

function broken(rock: Rock): boolean {
  const radius = RADIUS[rock.size]!;
  const hit = shots.findIndex((shot) => touch(rock, shot.x, shot.y, radius + 3));
  if (hit >= 0) {
    shots.splice(hit, 1);
    score += POINTS[rock.size]!;
    explode(rock, 0.6 + rock.size * 0.35);
    return true;
  }
  if (frame() < safeUntil || !touch(rock, ship, SHIP_Y, radius + 6)) return false;
  lives--;
  safeUntil = frame() + 90;
  playSound("hurt");
  explode(rock, 1.6);
  if (lives === 0) endGame();
  return true;
}

function explode(rock: Rock, zoom: number): void {
  booms.push({ x: rock.x, y: rock.y, since: frame(), zoom });
  playSound("explosion", { pan: pan(rock.x), note: 78 - rock.size * 6 });
}

function endGame(): void {
  explode({ x: ship, y: SHIP_Y, size: 2, speedX: 0, speedY: 0, spin: 0 }, 2.5);
  stopMusic();
  if (score <= best) return;
  best = score;
  save(best);
  playSound("best");
}

function draw(): void {
  clear(color("night"));
  for (const star of stars) {
    star.y = (star.y + star.speed) % 240;
    rect(star.x, star.y, 1, star.speed > 1.4 ? 2 : 1, color(star.speed > 1.4 ? "near" : star.speed > 0.8 ? "far" : "deep"));
  }
  // The planet comes down slowly, and comes back.
  sprite("planet", 236, ((frame() / 16 + 90) % 340) - 50, { origin: "center" });
  for (const shot of shots) sprite("small.shot", shot.x, shot.y, { origin: "center" });
  for (const rock of rocks) sprite(["rocks", "rocks.middle", "rocks.big"][rock.size]!, rock.x, rock.y, { origin: "center", angle: frame() * rock.spin });
  if (lives > 0 && (frame() >= safeUntil || frame() % 8 < 4)) {
    sprite("small.flame", ship, SHIP_Y + 7, { origin: "top" });
    sprite(push ? "ship.lean" : "ship.fly", ship, SHIP_Y, { origin: "center", flipX: push < 0 });
  }
  booms = booms.filter((boom) => frame() - boom.since < 24);
  for (const boom of booms) sprite("boom.boom", boom.x, boom.y, { origin: "center", since: boom.since, zoom: boom.zoom });

  drawTo(WINDOW);
  clear(0);
  text(`SCORE ${String(score).padStart(5, "0")}`, 6, 6, color("white"));
  text(`BEST ${String(best).padStart(5, "0")}`, 140, 6, color("yellow"));
  for (let i = 0; i < lives; i++) sprite("small.life", 306 - i * 10, 5, { priority: WINDOW });
  if (lives > 0) return;
  if (score) text("GAME OVER", 106, 84, color("red"), { zoom: 3 });
  else text("ROCK SHOOTER", 88, 84, color("yellow"), { zoom: 3 });
  const help = `${buttonName("cross")}: MOVE    ${buttonName("a")}: SHOOT    ${buttonName("start")}: PLAY`;
  text(help, 160 - help.length * 2, 124, color("white"));
}

export function update(): void {
  if (lives > 0) {
    moveShip();
    moveRocks();
  } else if (buttonPressed("start") || (buttonPressed("a") && frame() > safeUntil)) start();
  draw();
  watch("score", score);
  watch("lives", lives);
  watch("best", best);
}
