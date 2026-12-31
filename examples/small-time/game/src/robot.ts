// A test driver: it plays the whole story with the same eight buttons as the player, and writes in the log what it
// holds. Those lines, given back with --inputs to a build where ROBOT is false, replay the same game for real.
// It never calls random(), so that both builds stay the same.
import { frame, log } from "cart-sdk";
import type { Button } from "cart-sdk";
import { modelOf } from "./cars.ts";
import { clearLine, nearestNode, nodeX, nodeY, routeDirection } from "./city.ts";
import { ROBOT } from "./config.ts";
import { pretend } from "./input.ts";
import { currentStep, job, objective } from "./jobs.ts";
import { BOAT, GARAGE, SPRAY_SHOP } from "./places.ts";
import type { Place } from "./places.ts";
import { PARKED, TRAFFIC, badges, cars, game, people, player } from "./state.ts";
import type { Car, Person } from "./state.ts";
import { DX, DY, cos, dist, heading, sin, turn } from "./util.ts";

const memory = { last: "", lines: "", best: 1e9, stuck: 0, back: 0, wheel: 1, wait: 0, side: 0, slide: 0, x: 0, y: 0 };

export function robot(): void {
  const buttons = decide();
  const line = [...buttons].sort().join("+");
  // The log of a run holds 200 lines: many changes go in each one.
  if (line !== memory.last) memory.lines += `${frame()}:${line || "-"} `;
  memory.last = line;
  if (memory.lines.length > 1500 || frame() % 1000 === 999) {
    if (memory.lines) log(`K ${memory.lines}`);
    memory.lines = "";
  }
  pretend(buttons);
}

function decide(): Button[] {
  if (memory.wait > 0) memory.wait--;
  const blink = game.modeTime % 20 === 0;
  if (game.mode === "title") return game.modeTime === 60 ? ["start"] : [];
  if (game.mode === "pause") return game.modeTime === 120 ? ["start"] : [];
  if (game.mode === "over" || game.mode === "won") return game.modeTime === 300 ? ["start"] : [];
  if (game.mode === "brief") return blink && game.modeTime > 100 ? ["a"] : [];
  if (game.mode !== "play") return [];
  if (ROBOT === "brawler") return brawl();
  if (ROBOT === "tour" && game.job === 1) {
    // Lets the time of the second job run out, then visits the city.
    if (tour.stage === 0 && job.active) tour.stage = 1;
    if (tour.stage === 1 && !job.active) tour.stage = 2;
    if (tour.stage === 1) return job.time === 4000 || job.time === 3000 ? ["start"] : job.time < 2000 && job.time % 100 === 0 ? ["select"] : [];
    if (tour.stage === 2 && job.shopRest > 0) tour.stage = 3;
    if (tour.stage === 3 && job.shopRest === 0) tour.stage = 4;
    if (tour.stage === 4 && job.shopRest > 300) tour.stage = 5;
  }
  return player.car ? atTheWheel(player.car) : onFoot();
}

const tour = { stage: 0 };
/** Where the driver goes: the job, or the next stop of the tour. */
function goal(): Place | null {
  if (tour.stage < 2) return objective();
  if (tour.stage < 4) return GARAGE;
  return tour.stage === 4 ? SPRAY_SHOP : { x: BOAT.x, y: BOAT.y + 120 };
}

function towards(x: number, y: number): Button[] {
  const out: Button[] = [];
  // Slides along a wall when the straight line does not work.
  const d = dist(player.x, player.y, x, y);
  if (x !== memory.x || y !== memory.y) memory.best = 1e9;
  memory.x = x;
  memory.y = y;
  if (d < memory.best - 1) {
    memory.best = d;
    memory.stuck = 0;
  } else if (++memory.stuck > 40) {
    memory.stuck = 0;
    memory.best = 1e9;
    memory.slide = 28;
    memory.side++;
  }
  if (memory.slide > 0) {
    memory.slide--;
    return [(["left", "up", "right", "down"] as const)[memory.side % 4] as Button];
  }
  if (x - player.x > 3) out.push("right");
  if (player.x - x > 3) out.push("left");
  if (y - player.y > 3) out.push("down");
  if (player.y - y > 3) out.push("up");
  return out;
}

/** Hits whoever is close, and never runs away. */
function brawl(): Button[] {
  if (player.car) return ["b"];
  let best = 1e9;
  let found: Person | null = null;
  for (const p of people) {
    const d = dist(p.x, p.y, player.x, player.y);
    if (d < best) {
      best = d;
      found = p;
    }
  }
  if (!found) return [];
  if (best < 18 || (player.weapon > 0 && best < 100)) return game.tick % 2 ? [...towards(found.x, found.y), "a"] : [];
  return towards(found.x, found.y);
}

function findCar(): Car | null {
  let best = 1e9;
  let found: Car | null = null;
  for (const car of cars) {
    if ((car.role !== PARKED && car.role !== TRAFFIC) || car.burn > 0 || car.health < 45) continue;
    const d = dist(car.x, car.y, player.x, player.y) + (car.role === TRAFFIC ? 60 : 0);
    if (d < best) {
      best = d;
      found = car;
    }
  }
  return found;
}

function onFoot(): Button[] {
  const step = currentStep();
  const target = goal();
  if (!target) return [];
  const d = dist(player.x, player.y, target.x, target.y);
  if (step?.type === "kill" && d < 190) {
    const sees = clearLine(player.x, player.y, target.x, target.y);
    const go = towards(target.x, target.y);
    if (!sees || d > 120) return go;
    const off = Math.abs(turn(player.angle, heading(target.x - player.x, target.y - player.y)));
    return off > 30 ? [...go, "a"] : game.tick % 20 < 10 || player.weapon === 2 ? ["a"] : [];
  }
  const own = (step?.type === "drive" && job.car) || step?.type === "steal";
  if (own && d < 170 && target === job.car) {
    return d < 24 && memory.wait === 0 ? ((memory.wait = 20), ["b"]) : towards(target.x, target.y);
  }
  if ((step ? step.type === "drive" && step.foot : tour.stage < 2) && d < 170) return towards(target.x, target.y);
  const car = findCar();
  if (!car) return towards(target.x, target.y);
  if (dist(car.x, car.y, player.x, player.y) < 22 && memory.wait === 0) {
    memory.wait = 20;
    return ["b"];
  }
  return towards(car.x, car.y);
}

function atTheWheel(car: Car): Button[] {
  const step = currentStep();
  const target = goal();
  const speed = car.vx * sin(car.angle) - car.vy * cos(car.angle);
  const brake: Button[] = speed > 0.35 ? ["down"] : speed < -0.35 ? ["up"] : [];
  const out = (): Button[] => {
    if (Math.abs(speed) > 0.9 || memory.wait > 0) return brake;
    memory.wait = 20;
    return ["b"];
  };
  if (!target) return brake;
  if (car.burn > 0 || (car.health < modelOf(car).health * 0.12 && car !== job.car)) return out();
  const d = dist(car.x, car.y, target.x, target.y);
  const sees = clearLine(car.x, car.y, target.x, target.y);
  if (!step && tour.stage < 2 && d < 60) return out();
  if (step?.type === "steal" && d < 60) return out();
  if (step?.type === "drive" && job.car && car !== job.car && d < 60) return out();
  if (step?.type === "drive" && step.foot && d < 150) return out();
  if (step?.type === "kill" && d < 150 && sees) return out();
  const race = step?.type === "drive" && step.race;
  const ram = step?.type === "wreck";
  const stopping = !race && !ram;
  if (stopping && d < 17) return brake;

  // Backs up when nothing moves.
  if (memory.back > 0) {
    memory.back--;
    return ["down", memory.wheel > 0 ? "left" : "right"];
  }
  if (Math.abs(speed) < 0.3) {
    if (++memory.stuck > 40) {
      memory.stuck = 0;
      memory.back = 45;
      memory.wheel = -memory.wheel;
    }
  } else {
    memory.stuck = 0;
  }

  let x = target.x;
  let y = target.y;
  let limit = race || ram || badges() > 0 ? 3.7 : 3;
  if (!(sees && d < 210)) {
    const [i, j] = nearestNode(car.x, car.y);
    const way = routeDirection(i, j, target.x, target.y);
    const nx = nodeX(i);
    const ny = nodeY(j);
    x = nx;
    y = ny;
    if (way >= 0) {
      const wx = DX[way] as number;
      const wy = DY[way] as number;
      const ahead = (car.x - nx) * wx + (car.y - ny) * wy;
      const aside = Math.abs((car.x - nx) * wy) + Math.abs((car.y - ny) * wx);
      if (aside < 34 && ahead > -40) {
        // On the right street: follows its right lane.
        const reach = Math.max(ahead, 0) + 60;
        x = nx + wx * reach - wy * 13;
        y = ny + wy * reach + wx * 13;
        const next = nearestNode(nx + wx * (reach + 120), ny + wy * (reach + 120));
        const after = routeDirection(next[0], next[1], target.x, target.y);
        const left = dist(car.x, car.y, nodeX(next[0]), nodeY(next[1]));
        if (after !== way && left < 110) limit = 1.9;
      } else if (dist(car.x, car.y, nx, ny) < 100) {
        limit = 1.9;
      }
    }
  } else if (stopping && d < 90) {
    limit = d < 45 ? 0.8 : 1.5;
  }
  const off = turn(car.angle, heading(x - car.x, y - car.y));
  if (Math.abs(off) > 40) limit = Math.min(limit, 1.6);
  const buttons: Button[] = [];
  if (speed < limit) buttons.push("up");
  else if (speed > limit + 0.4) buttons.push("down");
  if (off > 5) buttons.push("right");
  if (off < -5) buttons.push("left");
  return buttons;
}
