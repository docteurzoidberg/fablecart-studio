// Voxels: a landscape drawn by the "voxel" library, as textured cubes, plain cubes or a smooth ground.
import {
  WINDOW, button, buttonName, buttonPressed, clear, color, drawTo, frame, loadSounds, loadSprites, planeBitmap, playMusic, playSound, rect, setColor, sprite, text,
  unloadSprites, usePalette, watch,
} from "cart-sdk";
import { blocks, draw, height, landscape, project, scale, screenX, screenY } from "voxel";

const LAND = 1, SKY = 100, BALLOONS = 12;
const GROUNDS = ["TEXTURES", "CUBES", "SMOOTH"];

const balloons: { x: number; y: number }[] = [];
let x = 128, y = 128, z = 60, angle = 0;
let climb = 0, lean = 0;
let ground = 0;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

export function init(): void {
  loadSprites("sprites.txt");
  loadSounds("sounds.txt");
  usePalette("day");
  // The sky stays on plane 0, behind the ground.
  for (let line = 0; line < 240; line++) {
    const step = Math.min(31, line >> 2);
    setColor(SKY + step, ((70 + step * 5) << 16) | ((130 + step * 3) << 8) | (215 + step));
    rect(0, line, 320, 1, SKY + step);
  }
  planeBitmap(LAND);
  landscape(7, 40);
  showGround();
  for (let i = 0; i < BALLOONS; i++) {
    const turn = radians(i * 30), away = 60 + (i % 3) * 25;
    balloons.push({ x: 128 + Math.sin(turn) * away, y: 128 - Math.cos(turn) * away });
  }
  playMusic("flight");
}

/** The textures are only lines of a sprite file: with or without them, the code is the same. */
function showGround(): void {
  if (ground === 0) loadSprites("textures.sprites.txt");
  if (ground === 1) unloadSprites("textures.sprites.txt");
  blocks(ground === 2 ? 0 : 4);
}

function fly(): void {
  lean += (Number(button("right")) - Number(button("left")) - lean) * 0.1;
  climb += (Number(button("down")) - Number(button("up")) - climb) * 0.1;
  angle += lean * 1.5;
  const speed = button("a") ? 1.2 : 0.6;
  x += Math.sin(radians(angle)) * speed;
  y -= Math.cos(radians(angle)) * speed;
  z = Math.min(90, Math.max(height(x, y) + 6, z + climb * 0.6));
}

/** Shows a balloon, and tells whether the plane has just caught it. */
function showBalloon(balloon: { x: number; y: number }): boolean {
  const top = height(balloon.x, balloon.y) + 14 + Math.sin(frame() / 30 + balloon.x) * 2;
  if (!project(balloon.x, balloon.y, top)) return false;
  const size = scale();
  if (size > 8 && Math.abs(screenX() - 160) < 90 && Math.abs(screenY() - 140) < 90) return true;
  sprite("things.balloon", screenX(), screenY(), { origin: "center", priority: LAND, zoom: size * 0.8 });
  return false;
}

export function update(): void {
  if (buttonPressed("b")) {
    ground = (ground + 1) % GROUNDS.length;
    showGround();
    playSound("change");
  }
  fly();
  drawTo(LAND);
  draw(x, y, z, angle, 90 + climb * 30, 220);

  const caught = balloons.findIndex(showBalloon);
  if (caught >= 0) {
    balloons.splice(caught, 1);
    playSound(balloons.length ? "pop" : "done");
  }
  sprite("things.plane", 160, 156 - climb * 10, { origin: "center", angle: lean * 25, zoom: 1.5 });

  drawTo(WINDOW);
  clear(0);
  rect(0, 0, 320, 9, color("black"));
  text(`BALLOONS ${BALLOONS - balloons.length}/${BALLOONS}`, 4, 2, color("yellow"));
  text(`GROUND: ${GROUNDS[ground]}`, 122, 2, color("white"));
  const help = `${buttonName("a")}: FASTER  ${buttonName("b")}: GROUND`;
  text(help, 316 - help.length * 4, 2, color("gray"));
  if (!balloons.length) text("ALL THE BALLOONS!", 92, 60, color(frame() % 40 < 20 ? "yellow" : "white"), { zoom: 2 });
  watch("balloons", balloons.length);
  watch("ground", ground);
}
