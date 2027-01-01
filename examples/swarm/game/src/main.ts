// Sprites: the 512 of a frame, all turned, enlarged and colored from one small drawing.
import { WINDOW, button, buttonName, buttonPressed, clear, color, drawTo, frame, loadSounds, loadSprites, playMusic, playSound, rect, sprite, text, usePalette, watch } from "cart-sdk";

const MOST = 512, LEAST = 16;
const TURN = Math.PI * 2;
/** Frames between two shapes, and frames to go from one to the next. */
const STAY = 480, MOVE = 100;

interface Place {
  x: number;
  y: number;
  zoom: number;
}
/** Where the sprite number `i` of `count` is at the time `t`, in seconds. */
type Shape = (i: number, count: number, t: number) => Place;

const galaxy: Shape = (i, count, t) => {
  const away = 6 + 112 * Math.sqrt(i / count);
  const angle = (i % 3) * (TURN / 3) + away / 26 + (t * 40) / (away + 24);
  return { x: 160 + Math.cos(angle) * away * 1.3, y: 122 + Math.sin(angle) * away * 0.85, zoom: 0.35 + away / 130 };
};

const ball: Shape = (i, count, t) => {
  // Points spread evenly on a ball, which turns.
  const up = 1 - (2 * i + 1) / count, ring = Math.sqrt(1 - up * up), angle = i * 2.39996 + t * 0.9;
  const depth = Math.sin(angle) * ring, tilt = 0.4;
  const y = up * Math.cos(tilt) - depth * Math.sin(tilt), z = up * Math.sin(tilt) + depth * Math.cos(tilt);
  const near = 1 / (1.9 - z * 0.8);
  return { x: 160 + Math.cos(angle) * ring * near * 165, y: 122 - y * near * 165, zoom: near * near * 1.5 };
};

const waves: Shape = (i, count, t) => {
  const columns = Math.ceil(Math.sqrt((count * 4) / 3)), rows = Math.ceil(count / columns);
  const column = (i % columns) / columns, row = Math.floor(i / columns) / rows;
  // Everyone goes around a small circle, one after the other.
  const angle = column * 8 + row * 5 + t * 2;
  return { x: 10 + column * 312 + Math.cos(angle) * 12, y: 26 + row * 196 + Math.sin(angle) * 12, zoom: 0.8 + Math.cos(angle) * 0.35 };
};

const knot: Shape = (i, count, t) => {
  const a = (i / count) * TURN * 2 + t * 0.35, strand = (i % 4) * (TURN / 4) + a * 3 + t;
  const radius = 68 + 26 * Math.cos(a * 1.5);
  return {
    x: 160 + (radius * Math.cos(a) + Math.cos(strand) * 13) * 1.45,
    y: 122 + radius * Math.sin(a) + Math.sin(strand) * 13,
    zoom: 0.75 + 0.35 * Math.sin(a * 1.5) + 0.2 * Math.sin(strand),
  };
};

const SHAPES = [
  { name: "GALAXY", at: galaxy },
  { name: "BALL", at: ball },
  { name: "WAVES", at: waves },
  { name: "KNOT", at: knot },
];

let count = MOST, shape = 0, last = 0, since = -MOVE;
let turning = true;
const before = Array.from({ length: MOST }, () => ({ x: 160, y: 120 }));

export function init(): void {
  loadSprites("sprites.txt");
  loadSounds("sounds.txt");
  usePalette("night");
  // Painted once: plane 0 keeps it.
  clear(color("back"));
  for (let y = 0; y < 240; y += 2) {
    for (let x = 0; x < 320; x += 2) {
      const shade = 5.6 - Math.hypot(x - 160, (y - 120) * 1.3) / 34 + (((x ^ y) & 2) / 4) + (y & 2) / 8;
      if (shade >= 1) rect(x, y, 2, 2, color("back") + Math.min(5, Math.floor(shade)));
    }
  }
  playMusic("swarm");
}

function choose(): void {
  const more = Number(button("up")) - Number(button("down"));
  if (more && frame() % 4 === 0) {
    const wanted = Math.max(LEAST, Math.min(MOST, count + more * 16));
    if (wanted !== count) playSound(more > 0 ? "more" : "less", { note: 60 + wanted / 24 });
    count = wanted;
  }
  if (buttonPressed("b")) turning = !turning;
  if (!buttonPressed("a") && frame() - since < STAY) return;
  last = shape;
  shape = (shape + 1) % SHAPES.length;
  since = frame();
  playSound("change");
}

export function update(): void {
  choose();
  const t = frame() / 60;
  const part = Math.min(1, (frame() - since) / MOVE), eased = part * part * (3 - 2 * part);
  const places = Array.from({ length: count }, (_, i) => {
    const to = SHAPES[shape]!.at(i, count, t);
    if (part === 1) return { ...to, i };
    const from = SHAPES[last]!.at(i, count, t), mix = (a: number, b: number) => a + (b - a) * eased;
    return { x: mix(from.x, to.x), y: mix(from.y, to.y), zoom: mix(from.zoom, to.zoom), i };
  });
  // The last sprite asked for is in front: the big ones are near.
  places.sort((a, b) => a.zoom - b.zoom);
  for (const { x, y, zoom, i } of places) {
    // Each one points where it goes.
    const old = before[i]!;
    const angle = turning ? (Math.atan2(y - old.y, x - old.x) * 180) / Math.PI + 90 : 0;
    before[i] = { x, y };
    sprite("gem", x, y, { origin: "center", angle, zoom: Math.max(0.25, zoom), colors: `g${Math.floor((i * 8) / count + t) % 8}` });
  }

  drawTo(WINDOW);
  clear(0);
  text(`${count} SPRITES`, 6, 5, color("lit"), { zoom: 2 });
  text(SHAPES[shape]!.name, 314 - SHAPES[shape]!.name.length * 8, 5, color("ink"), { zoom: 2 });
  rect(0, 226, 320, 14, color("back"));
  const help = `UP, DOWN: HOW MANY    ${buttonName("a")}: NEXT SHAPE    ${buttonName("b")}: ${turning ? "STOP TURNING" : "TURN AGAIN"}`;
  text(help, 160 - help.length * 2, 230, color("dim"));
  watch("count", count);
  watch("shape", shape);
  watch("turning", turning);
}
