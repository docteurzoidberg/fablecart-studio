// What stays with the player from one day to the next.

import { load, save } from "cart-sdk";
import { LEVELS } from "./levels.ts";

interface Progress {
  /** How many levels can be chosen on the title screen: 1 at first. */
  opened: number;
  /** For each level, the stars won, or 0. */
  stars: number[];
  /** For each level, the best time in frames, or 0. */
  best: number[];
}

let progress: Progress = { opened: 1, stars: [], best: [] };

export function loadProgress(): void {
  progress = load<Progress>() ?? progress;
}

export function openedLevels(): number {
  return Math.min(progress.opened, LEVELS.length);
}

export function starsOf(level: number): number {
  return progress.stars[level] ?? 0;
}

export function allStars(): number {
  return LEVELS.reduce((total, _, level) => total + starsOf(level), 0);
}

/** The best time of a level in frames, or 0 when it was never finished. */
export function bestTime(level: number): number {
  return progress.best[level] ?? 0;
}

/** Keeps the result of a finished level, and opens the next one. Returns true for a new best time. */
export function finishLevel(level: number, frames: number, stars: number): boolean {
  const best = bestTime(level);
  const isBest = best === 0 || frames < best;
  progress = {
    opened: Math.max(progress.opened, Math.min(LEVELS.length, level + 2)),
    stars: LEVELS.map((_, i) => (i === level ? Math.max(stars, starsOf(i)) : starsOf(i))),
    best: LEVELS.map((_, i) => (i === level && isBest ? frames : bestTime(i))),
  };
  save(progress);
  return isBest;
}

/** 3725 frames are "1:02". */
export function clockText(frames: number): string {
  const seconds = Math.floor(frames / 60);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
