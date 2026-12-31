// Small things that move on their own and disappear: dust, sparks, feathers, words.

import { frame, random } from "cart-sdk";
import { camera, marketSprite } from "./camera.ts";
import { outlined } from "./hud.ts";

interface Bit {
  image: string;
  x: number;
  y: number;
  speedX: number;
  speedY: number;
  falls: number;
  until: number;
}
interface Word {
  text: string;
  color: number;
  x: number;
  y: number;
  until: number;
}

let bits: Bit[] = [];
let words: Word[] = [];

export function clearEffects(): void {
  bits = [];
  words = [];
}

/** Throws pieces around a point. */
export function burst(image: string, x: number, y: number, count: number, force: number, falls = 0): void {
  for (let i = 0; i < count; i++) {
    const angle = ((i + random(100) / 100) / count) * Math.PI * 2;
    const speed = force * (0.5 + random(100) / 200);
    bits.push({ image, x, y, speedX: Math.cos(angle) * speed, speedY: Math.sin(angle) * speed, falls, until: frame() + 18 + random(16) });
  }
}

export function say(text: string, x: number, y: number, color: number): void {
  words.push({ text, color, x, y, until: frame() + 50 });
}

export function drawEffects(): void {
  bits = bits.filter((bit) => bit.until > frame());
  for (const bit of bits) {
    bit.x += bit.speedX;
    bit.y += bit.speedY;
    bit.speedX *= 0.94;
    bit.speedY = bit.speedY * 0.94 + bit.falls;
    marketSprite(bit.image, bit.x, bit.y, { origin: "center", priority: 2 });
  }
}

/** On the plane WINDOW: after startHud. */
export function drawWords(): void {
  words = words.filter((word) => word.until > frame());
  for (const word of words) {
    word.y -= 0.35;
    outlined(word.text, Math.round(word.x) - camera.x - word.text.length * 2, Math.round(word.y) - camera.y, word.color);
  }
}
