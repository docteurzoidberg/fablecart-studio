// What stays with the player from one day to the next.

import { load, save } from "cart-sdk";
import { LEVELS } from "./levels.ts";

interface Progress {
  /** How many levels can be chosen on the title screen: 1 at first. */
  opened: number;
  /** How many levels were finished at least once. */
  finished: number;
  /** For each level, the embers found, as their numbers in the level. */
  embers: number[][];
  /** For each level, the best time in frames, or 0. */
  best: number[];
}

let progress: Progress = { opened: 1, finished: 0, embers: [], best: [] };

export function loadProgress(): void {
  progress = load<Progress>() ?? progress;
}

export function openedLevels(): number {
  return progress.opened;
}

export function finishedLevels(): number {
  return progress.finished;
}

export function embersFound(level: number): readonly number[] {
  return progress.embers[level] ?? [];
}

export function allEmbersFound(): number {
  return LEVELS.reduce((total, _, level) => total + embersFound(level).length, 0);
}

/** The best time of a level in frames, or 0 when it was never finished. */
export function bestTime(level: number): number {
  return progress.best[level] ?? 0;
}

/** Keeps the result of a finished level, and opens the next one. Returns true for a new best time. */
export function finishLevel(level: number, frames: number, embers: readonly number[]): boolean {
  const best = bestTime(level);
  const isBest = best === 0 || frames < best;
  LEVELS.forEach((_, i) => {
    progress.embers[i] = [...embersFound(i)];
    progress.best[i] = bestTime(i);
  });
  progress.embers[level] = [...new Set([...embersFound(level), ...embers])];
  if (isBest) progress.best[level] = frames;
  progress.finished = Math.max(progress.finished, level + 1);
  progress.opened = Math.max(progress.opened, Math.min(LEVELS.length, level + 2));
  save(progress);
  return isBest;
}

/** 3725 frames are "1:02". */
export function clockText(frames: number): string {
  const seconds = Math.floor(frames / 60);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
