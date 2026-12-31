// Everything that stands in the market, drawn from back to front. The title and the ending use it too.

import { frame } from "cart-sdk";
import { dogs, drawDog, drawLeash, drawPigeon, flocks } from "./animals.ts";
import { marketSprite } from "./camera.ts";
import { cat, drawCarried, drawCat, drawFish } from "./cat.ts";
import { drawMerchant, drawThought, merchants } from "./merchants.ts";
import { world } from "./world.ts";

const KITTENS = [
  { x: -17, y: 12, colors: "smoky", delay: 0 },
  { x: 15, y: 11, colors: "snowy", delay: 13 },
  { x: 25, y: 16, colors: "soot", delay: 29 },
];

/** `happyUntil`: the kittens hop until this frame. */
export function drawStage(happyUntil: number, showsCat = true, showsArrow = showsCat): void {
  world.fish.forEach((fish, i) => {
    if (fish.state !== "stall") return;
    const shines = (frame() + i * 37) % (fish.golden ? 40 : 160) < 8;
    drawFish(fish, fish.x, fish.y - 3 + (fish.golden ? Math.sin(frame() / 14) : 0), { angle: 0 });
    if (shines) marketSprite("small.spark", fish.x + ((frame() * 7) % 19) - 9, fish.y - 7, { origin: "center", priority: 2 });
  });
  if (world.fountain) {
    for (let i = 0; i < 8; i++) {
      const age = (frame() + i * 5) % 40;
      const side = Math.cos(i * 2.4) * 0.22;
      marketSprite("small.drop", world.fountain.x + side * age, world.fountain.y - 4 - age * 0.9 + age * age * 0.03, { origin: "center", priority: 2 });
    }
  }
  for (const dog of dogs) drawLeash(dog);

  const things: { y: number; draw: () => void }[] = merchants.map((merchant) => ({ y: merchant.y, draw: () => drawMerchant(merchant) }));
  for (const dog of dogs) things.push({ y: dog.y, draw: () => drawDog(dog) });
  for (const pigeon of flocks.flat()) if (pigeon.flewAt < 0 || pigeon.y > -40) things.push({ y: pigeon.y, draw: () => drawPigeon(pigeon) });
  for (const box of world.boxes) {
    things.push({ y: box.y - 5, draw: () => marketSprite("small.box_back", box.x, box.y - 5, { origin: "top" }) });
    things.push({ y: box.y + 4, draw: () => marketSprite("small.box_front", box.x, box.y + 1, { origin: "top" }) });
  }
  for (const kitten of KITTENS) things.push({ y: world.den.y + kitten.y, draw: () => drawKitten(kitten, happyUntil) });
  if (showsCat) {
    things.push({ y: cat.y - 1, draw: drawCarried });
    things.push({ y: cat.y, draw: () => drawCat() });
  }
  things.sort((a, b) => a.y - b.y);
  for (const thing of things) thing.draw();
  for (const merchant of merchants) drawThought(merchant);

  if (cat.carried.length > 0 && showsArrow) {
    marketSprite("small.arrow", world.den.x, world.den.y - 6 + Math.abs(Math.sin(frame() / 9)) * -5, { origin: "bottom", priority: 2 });
  }
}

function drawKitten(kitten: (typeof KITTENS)[number], happyUntil: number): void {
  const isHappy = frame() < happyUntil;
  const beat = (frame() + kitten.delay) % (isHappy ? 24 : 120);
  const hop = beat < 14 ? Math.sin((beat / 14) * Math.PI) * (isHappy ? 7 : 2) : 0;
  marketSprite("small.kitten", world.den.x + kitten.x, world.den.y + kitten.y - hop, { origin: "bottom", colors: kitten.colors });
}
