// Sparks and puffs, which only decorate.

import { frame, random } from "cart-sdk";
import { roomSprite } from "./camera.ts";

interface Particle {
  picture: "small.spark" | "small.puff";
  x: number;
  y: number;
  speedX: number;
  speedY: number;
  weight: number;
  since: number;
  until: number;
}

let particles: Particle[] = [];

export function clearEffects(): void {
  particles = [];
}

/** Throws sparks in every direction. */
export function sparks(x: number, y: number, count: number): void {
  for (let i = 0; i < count; i++) {
    particles.push({
      picture: "small.spark", x, y,
      speedX: (random(200) - 100) / 60,
      speedY: (random(200) - 150) / 60,
      weight: 0.05,
      since: frame() + random(6),
      until: frame() + 20 + random(16),
    });
  }
}

/** Where something appears or vanishes. */
export function puffs(x: number, y: number, count: number): void {
  for (let i = 0; i < count; i++) {
    particles.push({
      picture: "small.puff", x: x + random(13) - 6, y: y + random(13) - 6,
      speedX: (random(100) - 50) / 80,
      speedY: -random(60) / 80,
      weight: 0,
      since: frame() + random(8),
      until: frame() + 16 + random(12),
    });
  }
}

/** The ring of light of a flash. */
export function ringOfSparks(x: number, y: number, radius: number): void {
  const frames = 16;
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * 2 * Math.PI;
    particles.push({
      picture: "small.spark", x, y,
      speedX: (Math.cos(angle) * radius) / frames,
      speedY: (Math.sin(angle) * radius) / frames,
      weight: 0,
      since: frame(),
      until: frame() + frames,
    });
  }
}

export function updateEffects(): void {
  particles = particles.filter((particle) => frame() < particle.until);
  for (const particle of particles) {
    particle.x += particle.speedX;
    particle.y += particle.speedY;
    particle.speedY += particle.weight;
    if (frame() >= particle.since) {
      roomSprite(particle.picture, particle.x, particle.y, { origin: "center", since: particle.since });
    }
  }
}
