// Planes: one airship and one country, shown in three ways. This file flies the ship; each view has its own.
import { WINDOW, button, buttonPressed, clear, color, drawTo, frame, loadSounds, loadSprites, mixPalettes, playMusic, playSound, rect, setColor, text, tuneSound, watch } from "cart-sdk";
import { SIZE } from "./land.ts";
import * as above from "./above.ts";
import * as behind from "./behind.ts";
import * as side from "./side.ts";
import type { Ship } from "./ship.ts";

const VIEWS = [side, above, behind];
/** Without a player, the tour goes on by itself. */
const STAY = 780, ALONE = 600;
/** Half of the time in the mist: the view changes when nothing can be seen. */
const MIST = 36;

const ship: Ship = { x: 470, y: 330, angle: 130, turn: 0, height: 0.35, speed: 1, way: 0 };
let view = 0, shown = 0, misty = -1;
let touched = -ALONE;
let hum = 0;

export function init(): void {
  loadSprites("palettes.sprites.txt");
  loadSprites("sprites.txt");
  loadSounds("sounds.txt");
  mixPalettes("day", "mist", 0);
  VIEWS[view]!.enter();
  playMusic("waltz");
  hum = playSound("hum");
}

/** The pilot when nobody plays: turns slowly, and comes back when the ship is far from the island. */
function pilot(): { turn: number; climb: number } {
  const home = (Math.atan2(540 - ship.x, ship.y - 530) * 180) / Math.PI;
  const away = Math.hypot(540 - ship.x, 530 - ship.y);
  const back = ((home - ship.angle + 540) % 360) - 180;
  const rise = 0.5 - 0.4 * Math.cos((frame() - shown) / 125);
  return { turn: away > 190 ? Math.max(-1, Math.min(1, back / 30)) : 0.45 * Math.sin(frame() / 170), climb: (rise - ship.height) * 4 };
}

function fly(): void {
  const push = Number(button("right")) - Number(button("left"));
  const rise = Number(button("up")) - Number(button("down"));
  if (push || rise) touched = frame();
  const fromSide = VIEWS[view] === side, played = frame() - touched < ALONE;
  const auto = pilot();
  // From the side, right and left are faster and slower, and the pilot keeps the direction.
  const turn = played && !fromSide ? push : auto.turn;
  const climb = played ? rise : auto.climb;
  const speed = played && fromSide ? 1 + push * 0.7 : 1;
  ship.height = Math.max(0, Math.min(1, ship.height + Math.max(-1, Math.min(1, climb)) * 0.008));
  ship.speed += (speed - ship.speed) * 0.03;
  ship.turn += (turn - ship.turn) * 0.05;
  ship.angle = (ship.angle + ship.turn * 0.9 + 360) % 360;
  const radians = (ship.angle * Math.PI) / 180;
  ship.x = (ship.x + Math.sin(radians) * ship.speed + SIZE) % SIZE;
  ship.y = (ship.y - Math.cos(radians) * ship.speed + SIZE) % SIZE;
  ship.way += ship.speed;
  tuneSound(hum, { note: 31 + ship.speed * 3 + ship.height * 3 });
}

/** Every color goes to white, the view changes, and the colors come back. */
function changeView(): void {
  const alone = frame() - touched >= ALONE && frame() - shown >= STAY;
  if (misty < 0 && (buttonPressed("a") || alone)) {
    if (!alone) touched = frame();
    misty = 0;
    playSound("mist");
  }
  if (misty < 0) return;
  misty++;
  if (misty === MIST) {
    view = (view + 1) % VIEWS.length;
    shown = frame();
    VIEWS[view]!.enter();
  }
  mixPalettes("day", "mist", Math.max(0, 1 - Math.abs(misty - MIST) / (MIST - 4)));
  if (misty === MIST * 2) misty = -1;
  // The words stay readable.
  [0x10131f, 0xf8f8f4, 0xffd166].forEach((rgb, i) => setColor(color("ink") + i, rgb));
}

export function update(): void {
  changeView();
  fly();
  const { title, help, draw } = VIEWS[view]!;
  draw(ship);

  drawTo(WINDOW);
  clear(0);
  const ink = color("ink");
  rect(0, 0, 320, 11, ink);
  text(`${view + 1}/3  ${title}`, 5, 3, ink + 2);
  rect(0, 229, 320, 11, ink);
  text(`${help}    X: NEXT VIEW`, 5, 232, ink + 1);
  watch("view", view);
  watch("height", Math.round(ship.height * 100));
  watch("angle", Math.round(ship.angle));
}
