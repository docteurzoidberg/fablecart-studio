// Colors: a picture painted once, when the demo starts. The day, the night, the water, the fire and the sun are only colors that change.
import {
  WINDOW, button, buttonName, buttonPressed, clear, drawTo, frame, image, loadSounds, loadSprites, mixPalettes, planeTiles, playMusic, playSound, rect, setColor, setMap,
  text, tuneSound, watch,
} from "cart-sdk";
import { FIRST, GRASS, LIGHT, PLACES, SKY, WATER, type Hour } from "./colors.ts";

const INK = FIRST.ink, WHITE = INK + 1, YELLOW = INK + 2;
/** The palettes of a day, with the hour when each one is reached. */
const DAY: { at: number; name: Hour }[] = [
  { at: 0, name: "night" }, { at: 5, name: "night" }, { at: 6.7, name: "dawn" }, { at: 9, name: "day" },
  { at: 16.5, name: "day" }, { at: 19, name: "dusk" }, { at: 21, name: "night" }, { at: 24, name: "night" },
];
const SUN = 0xfff4b0, MOON = 0xe8ecff;

let hour = 9;
let still = false, showPalette = false;
/** Only moves with the living colors. */
let ticks = 0;
let brook = 0;

export function init(): void {
  loadSprites("sprites.txt");
  loadSounds("sounds.txt");
  planeTiles(1, 20, 15, 16);
  setMap(1, Array.from({ length: 300 }, (_, i) => image("scene", i)));
  playMusic("evening");
  brook = playSound("brook");
}

/** Mixes two colors: a `part` of 0 is the first one, 1 the second one. */
function mix(from: number, to: number, part: number): number {
  const channel = (shift: number) => Math.round(((from >> shift) & 255) * (1 - part) + ((to >> shift) & 255) * part) << shift;
  return channel(16) | channel(8) | channel(0);
}
const wave = (turns: number) => 0.5 - 0.5 * Math.cos(turns * Math.PI * 2);
const between = (value: number) => Math.max(0, Math.min(1, value));

function paintTheHour(): void {
  const next = DAY.findIndex((step) => step.at > hour);
  const from = DAY[next - 1]!, to = DAY[next]!;
  const part = (hour - from.at) / (to.at - from.at);
  mixPalettes(from.name, to.name, part);

  const sky = (band: number) => mix(SKY[from.name][Math.min(23, band)]!, SKY[to.name][Math.min(23, band)]!, part);
  const dark = between(Math.min(hour - 18.5, 24 + 5.5 - hour) / 1.5) + between((6 - hour) / 1.5);
  const night = between(dark);

  // The sun and the moon go from place to place: the next one lights up while the last one goes out.
  const day = hour > 5.6 && hour < 19.4;
  const along = day ? (hour - 5.6) / 13.8 : ((hour - 19.8 + 24) % 24) / 9.4;
  PLACES.forEach((band, i) => {
    const light = between(1.5 - 2 * Math.abs(along * (PLACES.length - 1) - i));
    if (light > 0 && along <= 1) for (let row = 0; row < 3; row++) setColor(FIRST.disc + i * 3 + row, mix(sky(band + row), day ? mix(SUN, 0xff9048, between(1 - Math.min(along, 1 - along) * 7)) : MOON, light));
  });
  for (let i = 0; i < 16; i++) setColor(FIRST.star + i, mix(sky(i), 0xffffff, night * (0.45 + 0.55 * wave(ticks / 90 + i * 0.37))));

  // Water: a wave of light goes through the entries.
  const deep = mix(WATER[from.name][0], WATER[to.name][0], part), bright = mix(WATER[from.name][1], WATER[to.name][1], part);
  for (let i = 0; i < 16; i++) setColor(FIRST.river + i, mix(deep, bright, 0.75 * wave((i + ticks / 5) / 16) ** 3 + 0.15 * wave((i * 3 + ticks / 5) / 16)));
  for (let i = 0; i < 12; i++) setColor(FIRST.falls + i, mix(deep, mix(bright, 0xffffff, 0.4), 0.25 + 0.75 * wave((i + ticks / 2.2) / 12)));
  for (let i = 0; i < 4; i++) setColor(FIRST.foam + i, mix(deep, mix(bright, 0xffffff, 0.5), 0.45 + 0.55 * wave(ticks / 40 + i / 4)));

  // Fire, and its light on the grass, which trembles.
  const FLAMES = [0xfff8d0, 0xffe078, 0xffb040, 0xff7830, 0xd84028, 0xff7830, 0xffb040, 0xffe078];
  for (let i = 0; i < 8; i++) {
    const at = (i - ticks / 5) % 8 + 8;
    setColor(FIRST.flame + i, mix(FLAMES[Math.floor(at) % 8]!, FLAMES[(Math.floor(at) + 1) % 8]!, at % 1));
  }
  const light = mix(LIGHT[from.name], LIGHT[to.name], part);
  const grass = (color: number) => [16, 8, 0].reduce((all, shift) => all | (((((color >> shift) & 255) * ((light >> shift) & 255)) / 255) << shift), 0);
  const tremble = 0.85 + 0.15 * Math.sin(ticks / 3) * Math.sin(ticks / 7.3);
  const near = GRASS.map((color) => [grass(color), mix(color, 0xffa040, 0.55)] as const);
  for (let ring = 0; ring < 6; ring++) {
    const heat = (0.1 + 0.8 * night) * tremble * (1 - ring / 6);
    near.forEach(([cold, warm], i) => setColor(FIRST.glow + ring * 5 + i, mix(cold, warm, heat)));
  }
  // One window after the other in the evening, fireflies later, smoke all day long.
  for (let i = 0; i < 3; i++) setColor(FIRST.window + i, mix(grass(0x5a7890), 0xffd878, between(between((hour - 17.6 - i * 0.6) * 3) + between((7 - i * 0.4 - hour) * 3))));
  for (let i = 0; i < 4; i++) setColor(FIRST.fly + i, mix(grass(0x509c40), 0xf0ff90, night * wave(ticks / 130 + i / 4) ** 4));
  for (let i = 0; i < 8; i++) setColor(FIRST.smoke + i, mix(mix(sky(16), grass(0x808898), 0.5), grass(0xf0f0f0), wave((i + ticks / 12) / 8)));
}

export function update(): void {
  const push = Number(button("right")) - Number(button("left"));
  // A day lasts 80 seconds.
  if (push) hour += push / 15;
  else if (!still) hour += 24 / 4800;
  hour = (hour + 24) % 24;
  if (buttonPressed("a")) {
    still = !still;
    tuneSound(brook, { volume: still ? 0 : 100 });
  }
  if (buttonPressed("b")) showPalette = !showPalette;
  if (!still) ticks++;
  paintTheHour();

  drawTo(WINDOW);
  clear(0);
  if (showPalette) {
    rect(184, 12, 132, 132, INK);
    for (let i = 0; i < 256; i++) rect(186 + (i % 16) * 8, 14 + (i >> 4) * 8, 7, 7, i);
  }
  const minutes = Math.floor(hour * 60);
  text(`${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`, 6, 6, WHITE, { zoom: 2 });
  text("PAINTED ONCE. ONLY THE COLORS CHANGE.", 6, 20, YELLOW);
  rect(0, 231, 320, 9, INK);
  const help = `LEFT, RIGHT: HOUR    ${buttonName("a")}: ${still ? "GO ON" : "STOP"}    ${buttonName("b")}: ${showPalette ? "HIDE" : "SEE"} THE 256 COLORS`;
  text(help, 160 - help.length * 2, 233, WHITE);
  watch("hour", Math.floor(hour));
  watch("still", still);
  watch("palette", showPalette);
}
