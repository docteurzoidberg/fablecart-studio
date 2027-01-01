// Sound: twelve effects to play, and two songs whose notes go by. Everything that is heard is written in sounds.txt.
import {
  WINDOW, button, buttonName, buttonPressed, clear, color, cursor, drawTo, frame, loadSounds, loadSprites, loadWav, mouse, playMusic, playSound, rect, stopMusic,
  stopSound, text, tuneSound, usePalette, watch,
} from "cart-sdk";
import { SONGS, type Note } from "./score.ts";

const SOUNDS = ["coin", "jump", "shoot", "hit", "explosion", "power", "alarm", "laser", "organ", "pluck", "snare", "engine"];
const PLAYLIST = ["theme", "calm", ""];
const COLUMNS = 4;
interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
const PADS: Box[] = SOUNDS.map((_, index) => ({ x: 10 + (index % COLUMNS) * 76, y: 26 + Math.floor(index / COLUMNS) * 27, width: 72, height: 22 }));
const SONG_BUTTON: Box = { x: 246, y: 3, width: 66, height: 15 };
/** The song goes through a window of this size, from right to left. A note is heard when it reaches the line. */
const ROLL = { x: 8, y: 116, width: 304, height: 98 }, LINE = 64, STEP = 8;

let chosen = 0;
let song = 0, songStart = 0;
/** The sound began with the mouse: it lasts as long as its button. */
let clicked = false;
let engine = 0, speed = 0;
const light = SOUNDS.map(() => 0);

export function init(): void {
  loadSprites("sprites.txt");
  usePalette("room");
  ["kick", "snare", "pluck"].forEach((name, sample) => loadWav(sample, `assets/sounds/${name}.wav`));
  loadSounds("sounds.txt");
  startSong();
}

function startSong(): void {
  songStart = frame();
  if (PLAYLIST[song]) playMusic(PLAYLIST[song]!);
  else stopMusic();
}

/** The mouse is over this part of the screen. */
function over(box: Box): boolean {
  const { x, y } = mouse();
  return x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height;
}

function choose(): void {
  const column = chosen % COLUMNS;
  if (buttonPressed("right")) chosen += column === COLUMNS - 1 ? 1 - COLUMNS : 1;
  if (buttonPressed("left")) chosen += column === 0 ? COLUMNS - 1 : -1;
  if (buttonPressed("down")) chosen = (chosen + COLUMNS) % SOUNDS.length;
  if (buttonPressed("up")) chosen = (chosen + SOUNDS.length - COLUMNS) % SOUNDS.length;
  // A mouse that stays still leaves the choice to the arrows. A held engine keeps its pad.
  const { dx, dy } = mouse();
  const pad = PADS.findIndex(over);
  if (pad >= 0 && !button("click") && (dx || dy)) chosen = pad;
  if (buttonPressed("click") && pad >= 0) chosen = pad;
  // The tip of the finger is at the position of the mouse.
  if (pad >= 0 || over(SONG_BUTTON)) cursor("cursors.hand", { origin: [4, 0] });
  else cursor();
}

function play(): void {
  const name = SOUNDS[chosen]!;
  const click = buttonPressed("click") && PADS.some(over);
  if (buttonPressed("a") || click) {
    clicked = click;
    light[chosen] = 12;
    const sound = playSound(name, { pan: ((chosen % COLUMNS) - 1.5) * 40 });
    if (name === "engine") engine = sound;
  }
  if (!engine) return;
  // One sound, tuned while the button is held.
  speed = Math.min(1, speed + 0.01);
  if (button(clicked ? "click" : "a") && name === "engine") {
    tuneSound(engine, { note: 33 + speed * 24 });
    light[chosen] = 12;
  } else {
    stopSound(engine);
    engine = speed = 0;
  }
}

function drawPads(): void {
  SOUNDS.forEach((name, index) => {
    const { x, y, width, height } = PADS[index]!;
    const lit = light[index]! > 0;
    if (index === chosen) rect(x - 2, y - 2, width + 4, height + 4, color("frame"));
    rect(x, y, width, height, color(lit ? "lit" : "pad"));
    text(name.toUpperCase(), x + 36 - name.length * 2, y + 9, color(lit ? "black" : "ink"));
    light[index] = Math.max(0, light[index]! - 1);
  });
}

function drawRoll(): void {
  rect(ROLL.x, ROLL.y, ROLL.width, ROLL.height, color("roll"));
  const playing = SONGS[PLAYLIST[song]!];
  if (!playing) return text("SILENCE. C STARTS THE SONGS AGAIN.", 92, ROLL.y + 46, color("dim"));

  // 4 steps per beat.
  const now = ((frame() - songStart) * playing.tempo * 4) / 3600;
  const lane = ROLL.height / playing.tracks.length;
  playing.tracks.forEach((track, index) => {
    const top = ROLL.y + index * lane, bright = color(`t${index}`);
    if (index) rect(ROLL.x, top, ROLL.width, 1, color("line"));
    const pitches = track.notes.map((note) => note[2]);
    const low = Math.min(...pitches), range = Math.max(1, Math.max(...pitches) - low);
    let heard = false;
    const show = ([step, length, note]: Note, turn: number) => {
      const from = LINE + (step + turn * playing.steps - now) * STEP, to = from + length * STEP - 1;
      const left = Math.max(ROLL.x, from), right = Math.min(ROLL.x + ROLL.width, to);
      if (turn < 0 || right <= left) return;
      const current = from <= LINE && to > LINE;
      heard ||= current;
      const y = top + 2 + (1 - (note - low) / range) * (lane - 6);
      rect(left, y, right - left, 3, current ? color("ink") : from > LINE ? bright + 1 : bright);
    };
    const turn = Math.floor(now / playing.steps);
    for (const note of track.notes) for (const t of [turn - 1, turn, turn + 1]) show(note, t);
    rect(ROLL.x, top + 1, 32, lane - 1, color(heard ? "pad" : "roll"));
    text(track.name.toUpperCase(), ROLL.x + 3, top + lane / 2 - 2, heard ? bright : color("dim"));
  });
  rect(LINE, ROLL.y, 1, ROLL.height, color("frame"));
}

export function update(): void {
  choose();
  play();
  if (buttonPressed("b") || (buttonPressed("click") && over(SONG_BUTTON))) {
    song = (song + 1) % PLAYLIST.length;
    startSong();
  }
  clear(color("black"));
  drawPads();
  drawRoll();
  drawTo(WINDOW);
  clear(0);
  text("SOUND ROOM", 8, 5, color("lit"), { zoom: 2 });
  rect(SONG_BUTTON.x, SONG_BUTTON.y, SONG_BUTTON.width, SONG_BUTTON.height, color(over(SONG_BUTTON) ? "frame" : "pad"));
  text(`SONG: ${(PLAYLIST[song] || "none").toUpperCase()}`, SONG_BUTTON.x + 11, SONG_BUTTON.y + 5, color("ink"));
  const help = `MOUSE, OR ${buttonName("cross")} AND ${buttonName("a")}: PLAY (HOLD FOR THE ENGINE)    ${buttonName("b")}: NEXT SONG`;
  text(help, 160 - help.length * 2, 225, color("dim"));
  watch("song", song);
  watch("chosen", chosen);
  watch("engine speed", speed);
}
