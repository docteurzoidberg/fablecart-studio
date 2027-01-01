// The ending: the kittens have dinner, and the merchants wonder where the fish went.

import { buttonName, frame, playMusic, sprite, usePalette, watch } from "cart-sdk";
import { placeAnimals } from "./animals.ts";
import { camera, placeCamera } from "./camera.ts";
import { cat, placeCat } from "./cat.ts";
import { burst, clearEffects, drawEffects } from "./effects.ts";
import { bigCentered, centered, ink, isBlinkOn, startHud } from "./hud.ts";
import { pressed } from "./input.ts";
import { drawIris } from "./iris.ts";
import { LEVELS } from "./levels.ts";
import { merchants, placeMerchants, updateMerchants } from "./merchants.ts";
import { allStars } from "./progress.ts";
import type { Next } from "./scene.ts";
import { drawSight } from "./sight.ts";
import { drawStage } from "./stage.ts";
import { loadWorld, world } from "./world.ts";

let startedAt = 0;

export function start(): void {
  startedAt = frame();
  usePalette("night");
  loadWorld("title");
  placeCat({ x: world.den.x + 7, y: world.den.y + 22 });
  for (const fish of world.fish) fish.state = "home";
  placeMerchants({ ...LEVELS[0]!, sight: 64 });
  placeAnimals();
  clearEffects();
  placeCamera({ x: 160, y: 120 }, 0);
  playMusic("feast");
}

export function update(): Next {
  const age = frame() - startedAt;
  const { x, y } = cat;
  cat.x = -1000;
  updateMerchants();
  Object.assign(cat, { x, y });
  if (age % 70 === 20) burst("small.spark", world.den.x, world.den.y + 4, 6, 1.1);

  drawSight(merchants);
  drawStage(Infinity);
  // The golden tuna, in the middle of the family.
  sprite("small.fish", world.den.x + 8 - camera.x, world.den.y + 38 - camera.y, { origin: "center", zoom: 1.5, colors: "gold", priority: 2 });
  drawEffects();
  startHud();
  bigCentered("THANK YOU!", 14, 2);
  centered("THE KITTENS HAVE NEVER EATEN SO WELL", 54, ink.white);
  centered("THE MERCHANTS STILL BLAME THE PIGEONS", 65, ink.white);
  const stars = allStars();
  centered(stars === LEVELS.length * 3 ? "EVERY STAR: YOU ARE A SHADOW" : `STARS ${stars} OF ${LEVELS.length * 3}`, 80, ink.yellow);
  if (age > 120 && isBlinkOn()) centered(`${buttonName("a")}: BACK TO THE TITLE`, 224, ink.yellow);
  drawIris(world.den.x - camera.x, world.den.y - camera.y, age / 45);
  watch("phase", 10);
  watch("ending", 1);
  return age > 120 && (pressed("a") || pressed("start")) ? { scene: "title" } : undefined;
}
