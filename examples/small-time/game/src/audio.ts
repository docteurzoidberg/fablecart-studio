// Sounds that last: the engine, the sirens, and the radio of each car.
import { playMusic, playSound, stopMusic, stopSound, tuneSound } from "cart-sdk";
import { MODELS, POLICE } from "./models.ts";
import { COP_CAR, badges, cars, game, player, speedOf } from "./state.ts";
import { clamp, dist } from "./util.ts";

let engine = 0;
let siren = 0;
let song = "";

function music(name: string): void {
  if (name === song) return;
  song = name;
  if (name) playMusic(name);
  else stopMusic();
}

const STATIONS = ["funk", "coast", "night"];

export function updateAudio(): void {
  const playing = game.mode === "play";
  const car = playing ? player.car : null;
  if (car && !engine) engine = playSound("engine");
  if (!car && engine) {
    stopSound(engine);
    engine = 0;
  }
  if (car && engine) {
    // Four gears: the note falls back at each change.
    const speed = speedOf(car);
    const top = (MODELS[car.model]?.speed ?? 4) / 4;
    const gear = Math.floor(speed / top);
    tuneSound(engine, { note: 33 + gear * 2 + (speed / top - gear) * 9, volume: 55 + clamp(speed * 10, 0, 40) });
  }

  let closest = 1e9;
  if (playing && badges() > 0) for (const c of cars) if (c.role === COP_CAR) closest = Math.min(closest, dist(c.x, c.y, player.x, player.y));
  if (closest < 420 && !siren) siren = playSound("siren");
  if (closest >= 420 && siren) {
    stopSound(siren);
    siren = 0;
  }
  if (siren && closest < 420) tuneSound(siren, { volume: clamp(100 - closest / 4.5, 5, 100) });

  if (game.mode === "title" || game.mode === "won") music("title");
  else if (playing) {
    if (badges() >= 2) music("chase");
    else if (car && car.model !== POLICE) music(STATIONS[car.model % 3] as string);
    else music("");
  } else if (game.mode !== "pause" && game.mode !== "brief") music("");
}
