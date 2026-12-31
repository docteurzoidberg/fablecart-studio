// Everything on wheels: how it drives, crashes, burns, and who is at the wheel.
import { playSound, random } from "cart-sdk";
import {
  COLS, LAWN, NODES, ROWS, SEA, T, TRAIL, clearLine, kindAt, nearestNode, nodeX, nodeY, routeDirection, solidAt, solidCell, street,
} from "./city.ts";
import { explode, flame, popup, skid, smoke, sparks, splash } from "./effects.ts";
import { LIMO_MODEL, MODELS, POLICE, SPORT_MODEL, TAXI, VAN_MODEL } from "./models.ts";
import type { Model } from "./models.ts";
import { addPerson, hurtPerson, hurtPlayer, killPlayer } from "./people.ts";
import {
  CIVILIAN, COP, COP_CAR, DRIVEN, PARKED, RUNAWAY, TRAFFIC, WRECK, badges, cars, crime, earn, game, people, player, speedOf,
} from "./state.ts";
import type { Car } from "./state.ts";
import { DX, DY, clamp, cos, dist, hash, heading, sin, turn } from "./util.ts";
import { nearCamera, show, view, visible } from "./view.ts";

const LANE = 13;
const CURB_SIDE = 24;

export function modelOf(car: Car): Model {
  return MODELS[car.model] as Model;
}
export function addCar(x: number, y: number, angle: number, model: number, role: number): Car {
  const m = MODELS[model] as Model;
  const car: Car = {
    x, y, vx: 0, vy: 0, angle, model, paint: random(m.paints.length), health: m.health, role,
    i: 0, j: 0, dir: 0, leg: 0, tx: x, ty: y, stuck: 0, ignore: 0, burn: 0, keep: false, spot: -1, blocked: false, gone: false,
  };
  cars.push(car);
  return car;
}

// ---- Parked cars: always at the same places ----

interface Spot {
  x: number;
  y: number;
  angle: number;
  model: number;
  /** Its number, which its car remembers. */
  id: number;
  used: boolean;
}
const spots: Spot[] = [];
const nearSpots = nearCamera(spots, (spot, slack) =>
  spot.used || Math.max(Math.abs(spot.x - view.x), Math.abs(spot.y - view.y)) <= 380 + slack);

export function initSpots(): void {
  for (let j = 0; j < NODES; j++) {
    for (let i = 0; i < NODES; i++) {
      for (const d of [1, 2]) {
        if (!street(i, j, d) || (d === 2 && j === 2)) continue;
        const length = d === 1 ? nodeX(i + 1) - nodeX(i) : nodeY(j + 1) - nodeY(j);
        for (let along = 74; along < length - 70; along += 38) {
          for (const side of [-1, 1]) {
            const v = hash(i * 50 + along, j * 50 + d, side + 5);
            if (v > 0.24) continue;
            const kinds = v < 0.02 ? [SPORT_MODEL] : [0, 1, 3, 1, 0, 1, VAN_MODEL];
            spots.push({
              x: nodeX(i) + (d === 1 ? along : side * CURB_SIDE),
              y: nodeY(j) + (d === 1 ? side * CURB_SIDE : along),
              angle: d === 1 ? (side > 0 ? 90 : 270) : side > 0 ? 0 : 180,
              model: kinds[Math.floor(v * 1000) % kinds.length] as number,
              id: spots.length,
              used: false,
            });
          }
        }
      }
    }
  }
}
export function freeSpots(): void {
  for (const spot of spots) spot.used = false;
}
/** Removes the parking places around a point, for good. */
export function noParking(x: number, y: number, radius: number): void {
  for (let s = spots.length - 1; s >= 0; s--) {
    const spot = spots[s] as Spot;
    if (dist(spot.x, spot.y, x, y) < radius) spots.splice(s, 1);
  }
}
/** Removes the cars from a place that a job needs. */
export function clearPlace(x: number, y: number, radius: number): void {
  for (const car of cars) {
    if (dist(car.x, car.y, x, y) < radius && !car.keep && car !== player.car) car.gone = true;
  }
}

function crowded(x: number, y: number, radius: number): boolean {
  for (const car of cars) if (Math.abs(car.x - x) < radius && Math.abs(car.y - y) < radius) return true;
  return false;
}

/** Fills the streets around the camera, out of sight. `everywhere` also fills what is in sight, when a game starts. */
export function populate(everywhere = false): void {
  for (const spot of nearSpots()) {
    const d = Math.max(Math.abs(spot.x - view.x), Math.abs(spot.y - view.y));
    if (spot.used) {
      if (d > 520 && !cars.some((car) => car.spot === spot.id)) spot.used = false;
      continue;
    }
    if (d > 380 || (!everywhere && visible(spot.x, spot.y, 40)) || crowded(spot.x, spot.y, 30)) continue;
    const car = addCar(spot.x, spot.y, spot.angle, spot.model, PARKED);
    car.spot = spot.id;
    spot.used = true;
  }
  let traffic = 0;
  let police = 0;
  for (const car of cars) {
    if (car.role === TRAFFIC) traffic++;
    if (car.role === COP_CAR) police++;
  }
  const wanted = badges();
  if (police < wanted && (everywhere || game.tick % 40 === 0)) spawnDriver(COP_CAR, POLICE, everywhere);
  if (traffic < 13) {
    const v = random(20);
    const model = v < 4 ? TAXI : v < 9 ? 1 : v < 13 ? 0 : v < 16 ? 3 : v < 18 ? VAN_MODEL : v < 19 ? SPORT_MODEL : LIMO_MODEL;
    spawnDriver(TRAFFIC, model, everywhere);
  }
}

function spawnDriver(role: number, model: number, everywhere = false): Car | null {
  const i = random(NODES);
  const j = random(NODES);
  const d = random(4);
  if (!street(i, j, d)) return null;
  const ni = i + (DX[d] as number);
  const nj = j + (DY[d] as number);
  const f = (25 + random(50)) / 100;
  const x = nodeX(i) + (nodeX(ni) - nodeX(i)) * f - (DY[d] as number) * LANE;
  const y = nodeY(j) + (nodeY(nj) - nodeY(j)) * f + (DX[d] as number) * LANE;
  const away = Math.max(Math.abs(x - view.x), Math.abs(y - view.y));
  if (away > 430 || (!everywhere && visible(x, y, 40)) || crowded(x, y, 44)) return null;
  const car = addCar(x, y, d * 90, model, role);
  goTo(car, ni, nj, d);
  car.vx = (DX[d] as number) * 1.4;
  car.vy = (DY[d] as number) * 1.4;
  return car;
}

// ---- Driving ----

function goTo(car: Car, i: number, j: number, d: number): void {
  car.i = i;
  car.j = j;
  car.dir = d;
  car.leg = 0;
  car.tx = nodeX(i) - (DX[d] as number) * 30 - (DY[d] as number) * LANE;
  car.ty = nodeY(j) - (DY[d] as number) * 30 + (DX[d] as number) * LANE;
}
/** Puts a driver back on the closest street. */
export function joinStreet(car: Car): void {
  const [i, j] = nearestNode(car.x, car.y);
  const dx = nodeX(i) - car.x;
  const dy = nodeY(j) - car.y;
  goTo(car, i, j, Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0);
}

/** Moves a car. `gas` and `wheel` go from -1 to 1. */
export function drive(car: Car, gas: number, wheel: number, handbrake: boolean, agility = 1): void {
  const m = modelOf(car);
  const fx = sin(car.angle);
  const fy = -cos(car.angle);
  let f = car.vx * fx + car.vy * fy;
  let side = car.vx * -fy + car.vy * fx;
  const kind = kindAt(car.x, car.y);
  const max = m.speed * (kind === LAWN ? 0.6 : kind === TRAIL ? 0.8 : 1);
  if (gas > 0) f += f < max ? m.power * gas * (1.25 - (0.8 * Math.max(0, f)) / max) : 0;
  else if (gas < 0) f = f > 0.1 ? f + 0.12 * gas : Math.max(-1.7, f + 0.05 * gas);
  else f *= 0.985;
  if (f > max) f *= 0.96;
  if (handbrake) {
    f *= 0.965;
    side *= 0.965;
  } else {
    side *= 1 - m.grip * 0.24;
  }
  car.vx = fx * f - fy * side;
  car.vy = fy * f + fx * side;
  if (Math.abs(side) > 1 && Math.abs(f) > 0.6 && game.tick % 2 === 0) {
    skid(car.x - fx * 9, car.y - fy * 9, car.angle);
    if (car === player.car && game.tick % 14 === 0) playSound("skid");
  }
  // Even against a wall, the player can turn the car away while accelerating.
  const least = car === player.car && gas !== 0 ? 0.3 : 0;
  const rate = 3.1 * agility * clamp(Math.abs(f) / 1.3, least, 1) * (1 - (0.3 * Math.min(Math.abs(f), max)) / max);
  car.angle += wheel * rate * (f < 0 ? -1 : 1) * (handbrake ? 1.35 : 1);
  roll(car);
}

/** Applies the speed of a car, and the walls. */
function roll(car: Car): void {
  car.x += car.vx;
  car.y += car.vy;
  const reach = modelOf(car).length / 2 - 7;
  for (const end of [1, -1]) {
    const ax = sin(car.angle) * reach * end;
    const ay = -cos(car.angle) * reach * end;
    const push = pushOut(car.x + ax, car.y + ay, 7);
    if (!push) continue;
    const [px, py] = push;
    const depth = Math.sqrt(px * px + py * py);
    if (depth === 0) continue;
    car.x += px;
    car.y += py;
    const hit = -(car.vx * px + car.vy * py) / depth;
    if (hit > 0) {
      car.vx += (px / depth) * hit * 1.3;
      car.vy += (py / depth) * hit * 1.3;
      if (hit > 1.5) {
        hurtCar(car, (hit - 1) * 7, false);
        if (visible(car.x, car.y, 0)) {
          sparks(car.x + ax, car.y + ay);
          playSound("crash", { volume: Math.min(100, hit * 30) });
        }
        if (car === player.car) view.shake = Math.max(view.shake, hit * 2);
      }
    }
    car.angle += clamp((ax * py - ay * px) * 0.5, -4, 4);
  }
  if (kindAt(car.x, car.y) === SEA) {
    splash(car.x, car.y);
    playSound("splash");
    if (car === player.car) {
      player.car = null;
      player.x = car.x;
      player.y = car.y;
      killPlayer();
    }
    car.gone = true;
    car.health = 0;
  }
}

/** How far a circle must move to leave the walls, or null when it touches none. */
export function pushOut(x: number, y: number, radius: number): [number, number] | null {
  let px = 0;
  let py = 0;
  let touched = false;
  const c0 = Math.floor((x - radius) / T);
  const c1 = Math.floor((x + radius) / T);
  const r0 = Math.floor((y - radius) / T);
  const r1 = Math.floor((y + radius) / T);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (!solidCell(c, r)) continue;
      const cx = x + px;
      const cy = y + py;
      const qx = clamp(cx, c * T, c * T + T);
      const qy = clamp(cy, r * T, r * T + T);
      const dx = cx - qx;
      const dy = cy - qy;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= radius) continue;
      touched = true;
      if (d > 0.01) {
        px += (dx / d) * (radius - d);
        py += (dy / d) * (radius - d);
      } else {
        // The middle is inside the wall: leave by the closest open side.
        const sides = [cy - r * T, (c + 1) * T - cx, (r + 1) * T - cy, cx - c * T];
        let best = -1;
        for (let k = 0; k < 4; k++) {
          if (solidAt(c * T + 8 + (DX[k] as number) * T, r * T + 8 + (DY[k] as number) * T)) continue;
          if (best < 0 || (sides[k] as number) < (sides[best] as number)) best = k;
        }
        if (best < 0) best = 0;
        px += (DX[best] as number) * ((sides[best] as number) + radius);
        py += (DY[best] as number) * ((sides[best] as number) + radius);
      }
    }
  }
  return touched ? [px, py] : null;
}

// ---- Who is near ----
// The city is cut in squares, so that a car only looks at the ones around it instead of at everything that moves.

const SQUARE = 64;
const ACROSS = Math.ceil((COLS * T) / SQUARE) + 2;
const SQUARES = ACROSS * (Math.ceil((ROWS * T) / SQUARE) + 2);
const squareOf = (x: number, y: number): number => (Math.floor(y / SQUARE) + 1) * ACROSS + Math.floor(x / SQUARE) + 1;

/** The first car of each square, then the next one of the same square: places in `cars`, or -1. */
const firstCar = new Int32Array(SQUARES).fill(-1);
const nextCar: number[] = [];
let filled: number[] = [];

/** Puts the cars in their squares, where they stay for the frame: who looks for them adds a few pixels. */
function sortCars(): void {
  for (const square of filled) firstCar[square] = -1;
  filled = [];
  for (let k = 0; k < cars.length; k++) {
    const car = cars[k] as Car;
    const square = squareOf(car.x, car.y);
    const first = firstCar[square] ?? -1;
    if (first < 0) filled.push(square);
    nextCar[k] = first;
    firstCar[square] = k;
  }
}

/** Squares with somebody inside or close to it: the frame of the last visit. Most cars have nobody around them. */
const visited = new Int32Array(SQUARES).fill(-1);

/** Marks the squares that somebody could touch: 24 pixels, and a little more for who is pushed during this frame. */
function visit(x: number, y: number): void {
  const left = squareOf(x - 32, y - 32);
  const right = squareOf(x + 32, y - 32);
  const down = squareOf(x - 32, y + 32) - left;
  visited[left] = game.tick;
  visited[right] = game.tick;
  visited[left + down] = game.tick;
  visited[right + down] = game.tick;
}

/** Two cars touch below 34 pixels. The rest is what they may have moved since `sortCars`. */
const TOUCH = 48;

function collide(): void {
  const pairs: number[] = [];
  for (let k = 0; k < cars.length; k++) {
    const p = cars[k] as Car;
    // Two parked cars never touch.
    if (p.role === PARKED) continue;
    const { x, y } = p;
    const across = squareOf(x + TOUCH, y - TOUCH) - squareOf(x - TOUCH, y - TOUCH);
    const end = squareOf(x - TOUCH, y + TOUCH);
    for (let row = squareOf(x - TOUCH, y - TOUCH); row <= end; row += ACROSS) {
      for (let square = row; square <= row + across; square++) {
        for (let other = firstCar[square] ?? -1; other >= 0; other = nextCar[other] as number) {
          const q = cars[other] as Car;
          // A pair of moving cars is found twice.
          if (other === k || (other < k && q.role !== PARKED)) continue;
          const dx = x - q.x;
          if (dx > TOUCH || dx < -TOUCH) continue;
          const dy = y - q.y;
          if (dy > TOUCH || dy < -TOUCH) continue;
          pairs.push(k < other ? k * 4096 + other : other * 4096 + k);
        }
      }
    }
  }
  // Always in the order of the list, because each contact moves the cars.
  pairs.sort((a, b) => a - b);
  for (const pair of pairs) {
    const p = cars[pair >> 12] as Car;
    const q = cars[pair & 4095] as Car;
    if (Math.abs(p.x - q.x) > 34 || Math.abs(p.y - q.y) > 34 || (p.role === PARKED && q.role === PARKED)) continue;
    touch(p, q);
  }
}
function touch(p: Car, q: Car): void {
  const pr = modelOf(p).length / 2 - 6;
  const qr = modelOf(q).length / 2 - 6;
  for (const pe of [1, 0, -1]) {
    for (const qe of [1, 0, -1]) {
      const pax = sin(p.angle) * pr * pe;
      const pay = -cos(p.angle) * pr * pe;
      const qax = sin(q.angle) * qr * qe;
      const qay = -cos(q.angle) * qr * qe;
      const dx = q.x + qax - p.x - pax;
      const dy = q.y + qay - p.y - pay;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d >= 13 || d === 0) continue;
      const nx = dx / d;
      const ny = dy / d;
      const over = (13 - d) / 2;
      p.x -= nx * over;
      p.y -= ny * over;
      q.x += nx * over;
      q.y += ny * over;
      const hit = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
      if (hit <= 0) continue;
      p.vx -= nx * hit * 0.65;
      p.vy -= ny * hit * 0.65;
      q.vx += nx * hit * 0.65;
      q.vy += ny * hit * 0.65;
      p.angle += clamp(-(pax * ny - pay * nx) * hit * 0.25, -8, 8);
      q.angle += clamp((qax * ny - qay * nx) * hit * 0.25, -8, 8);
      if (hit < 1.1) continue;
      const mine = p === player.car || q === player.car;
      hurtCar(p, hit * (p === player.car ? 3 : 6), mine);
      hurtCar(q, hit * (q === player.car ? 3 : 6), mine);
      if (visible(p.x, p.y, 0)) {
        sparks(p.x + pax + nx * 7, p.y + pay + ny * 7);
        playSound("crash", { volume: Math.min(100, 30 + hit * 20) });
      }
      if (mine) {
        view.shake = Math.max(view.shake, hit * 2);
        const other = p === player.car ? q : p;
        if (other.role === COP_CAR && hit > 1.6) crime(15);
      }
    }
  }
}

export function hurtCar(car: Car, damage: number, byPlayer: boolean): void {
  if (car.role === WRECK || car.gone) return;
  car.health -= damage;
  if (car.health <= 0 && car.burn === 0) {
    car.burn = 130;
    if (byPlayer) car.spot = -2;
    if (car.role === TRAFFIC) leave(car, CIVILIAN);
    if (car.role === COP_CAR) leave(car, COP);
  }
}

/** The driver gets out and the car stays there. */
function leave(car: Car, role: number): void {
  const p = addPerson(car.x - cos(car.angle) * 14, car.y - sin(car.angle) * 14, role);
  visit(car.x, car.y);
  if (solidAt(p.x, p.y)) {
    p.x = car.x + cos(car.angle) * 14;
    p.y = car.y + sin(car.angle) * 14;
  }
  if (role === CIVILIAN) p.panic = 260;
  car.role = PARKED;
}

function burnDown(car: Car): void {
  if (car.role === WRECK) {
    if (car.burn > 0) {
      car.burn--;
      if (car.burn % 6 === 0) smoke(car.x, car.y, true);
    }
    return;
  }
  const m = modelOf(car);
  if (car.burn > 0) {
    if (car.burn % 3 === 0) flame(car.x + sin(car.angle) * 8, car.y - cos(car.angle) * 8);
    if (--car.burn > 0) return;
    const inside = car === player.car;
    const byPlayer = car.spot === -2 || inside;
    car.role = WRECK;
    car.burn = 400;
    car.health = 0;
    car.vx *= 0.3;
    car.vy *= 0.3;
    if (inside) {
      player.car = null;
      player.x = car.x;
      player.y = car.y;
      killPlayer();
    }
    explode(car.x, car.y);
    if (byPlayer && !inside) {
      game.wrecked++;
      crime(70);
      popup(`+${earn(100)}`, car.x, car.y);
    }
  } else if (car.health < m.health * 0.35 && game.tick % 8 === 0 && visible(car.x, car.y, 0)) {
    smoke(car.x + sin(car.angle) * 9, car.y - cos(car.angle) * 9, car.health < m.health * 0.18);
  }
}

// ---- Drivers ----

/** Something in the way, within `range` pixels ahead? */
function obstacle(car: Car, range: number): boolean {
  const fx = sin(car.angle);
  const fy = -cos(car.angle);
  const front = modelOf(car).length / 2;
  // The squares of the lane ahead: from the car to the end of its range, with half a car on each side.
  const reach = range + front + 12;
  const x0 = car.x + Math.min(0, fx * reach) - 21;
  const y0 = car.y + Math.min(0, fy * reach) - 21;
  const across = squareOf(car.x + Math.max(0, fx * reach) + 21, y0) - squareOf(x0, y0);
  const end = squareOf(x0, car.y + Math.max(0, fy * reach) + 21);
  for (let row = squareOf(x0, y0); row <= end; row += ACROSS) {
    for (let square = row; square <= row + across; square++) {
      for (let k = firstCar[square] ?? -1; k >= 0; k = nextCar[k] as number) {
        const other = cars[k] as Car;
        if (other === car) continue;
        const dx = other.x - car.x;
        const dy = other.y - car.y;
        const ahead = dx * fx + dy * fy;
        if (ahead < 0 || ahead > reach) continue;
        if (Math.abs(dy * fx - dx * fy) < 13) return true;
      }
    }
  }
  if (car.role !== TRAFFIC) return false;
  const close = range + front + 4;
  const inWay = (dx: number, dy: number): boolean => {
    const ahead = dx * fx + dy * fy;
    return ahead > 0 && ahead < close && Math.abs(dy * fx - dx * fy) < 11;
  };
  for (const p of people) {
    const dx = p.x - car.x;
    if (dx > 90 || dx < -90) continue;
    if (inWay(dx, p.y - car.y)) return true;
  }
  return !player.car && inWay(player.x - car.x, player.y - car.y);
}

/** Drives towards a point without going faster than `want`. */
function steerTo(car: Car, x: number, y: number, want: number, agility: number): void {
  const off = turn(car.angle, heading(x - car.x, y - car.y));
  const f = car.vx * sin(car.angle) - car.vy * cos(car.angle);
  const limit = Math.abs(off) > 35 ? Math.min(want, 1.3) : want;
  const gas = f < limit ? 1 : f > limit + 0.25 ? -1 : 0;
  drive(car, gas, clamp(off / 10, -1, 1), false, agility);
}

/** Follows the streets. The direction at each crossing depends on who drives. */
function follow(car: Car, speed: number, choose: (car: Car) => number, agility: number): void {
  const dx = DX[car.dir] as number;
  const dy = DY[car.dir] as number;
  if (car.leg === 0) {
    const left = (car.tx - car.x) * dx + (car.ty - car.y) * dy;
    if (left < 8 + speed * 3) {
      const d = choose(car);
      car.dir = d;
      car.leg = 1;
      car.tx = nodeX(car.i) + (DX[d] as number) * 36 - (DY[d] as number) * LANE;
      car.ty = nodeY(car.j) + (DY[d] as number) * 36 + (DX[d] as number) * LANE;
    }
    // Aims at a point of the lane, a little ahead.
    const aim = Math.min(Math.max(left, 8), 34 + speed * 6);
    const x = dx ? car.x + dx * aim : car.tx;
    const y = dy ? car.y + dy * aim : car.ty;
    steerTo(car, x, y, left < 50 && speed > 2.6 ? 2.6 : speed, agility);
    return;
  }
  if (dist(car.x, car.y, car.tx, car.ty) < 14 || (car.tx - car.x) * dx + (car.ty - car.y) * dy < 0) {
    goTo(car, car.i + dx, car.j + dy, car.dir);
  }
  const straight = Math.abs(turn(car.angle, car.dir * 90)) < 25;
  steerTo(car, car.tx, car.ty, straight ? speed : Math.min(speed, 1.5), agility * 1.3);
}

function wander(car: Car): number {
  const back = (car.dir + 2) % 4;
  const ways: number[] = [];
  for (let d = 0; d < 4; d++) if (d !== back && street(car.i, car.j, d)) ways.push(d);
  if (ways.includes(car.dir) && random(2) === 0) return car.dir;
  return ways.length ? (ways[random(ways.length)] as number) : back;
}

function driveTraffic(car: Car): void {
  if (car.ignore > 0) car.ignore--;
  if ((game.tick + car.model) % 3 === 0 || car.blocked) {
    car.blocked = car.ignore === 0 && obstacle(car, 8 + speedOf(car) * 12);
    if (!car.blocked && car.ignore === 0 && car.leg === 0) {
      // Waits before a crossing where somebody else is passing.
      const left = Math.abs(car.tx - car.x) + Math.abs(car.ty - car.y);
      if (left < 26) {
        for (const other of cars) {
          if (other === car || other.leg !== 1 || other.role !== TRAFFIC) continue;
          if (other.i === car.i && other.j === car.j && other.dir !== car.dir) car.blocked = true;
        }
      }
    }
  }
  if (car.blocked) {
    drive(car, speedOf(car) > 0.15 ? -1 : 0, 0, false);
    if (speedOf(car) < 0.2) {
      car.vx = 0;
      car.vy = 0;
    }
    if (++car.stuck > 130) {
      car.ignore = 50;
      car.stuck = 0;
      if (visible(car.x, car.y, -20)) playSound("horn", { note: car.model % 2 ? "F4" : "A4" });
    }
    return;
  }
  car.stuck = 0;
  follow(car, car.model === SPORT_MODEL ? 2.2 : 1.65, wander, 1.5);
}

function driveCop(car: Car): void {
  const px = player.x;
  const py = player.y;
  const d = dist(car.x, car.y, px, py);
  if (badges() === 0) {
    follow(car, 1.7, wander, 1.5);
    return;
  }
  if (car.ignore < 0) {
    // Backs up after a crash.
    car.ignore++;
    drive(car, -1, 0.7, false);
    return;
  }
  const target = player.car;
  const slow = !target || speedOf(target) < 0.7;
  if (d < 62 && slow && people.filter((p) => p.role === COP).length < 5) {
    if (speedOf(car) > 0.7) drive(car, -1, 0, true);
    else leave(car, COP);
    return;
  }
  const speed = 2.7 + badges() * 0.32;
  if (d < 190 && clearLine(car.x, car.y, px, py)) {
    const lead = target ? 10 : 0;
    steerTo(car, px + (target ? target.vx * lead : 0), py + (target ? target.vy * lead : 0), speed, 1.25);
    car.leg = 2;
  } else {
    if (car.leg === 2) joinStreet(car);
    follow(car, speed, (c) => {
      const way = routeDirection(c.i, c.j, px, py);
      return way >= 0 ? way : wander(c);
    }, 1.6);
  }
  if (speedOf(car) < 0.35) {
    if (++car.stuck > 45) {
      car.stuck = 0;
      car.ignore = -40;
      if (car.leg !== 2) joinStreet(car);
    }
  } else {
    car.stuck = 0;
  }
}

/** The last target drives away from the player as fast as it can. */
function driveAway(car: Car): void {
  if (car.ignore < 0) {
    car.ignore++;
    drive(car, -1, 0.7, false);
    return;
  }
  follow(car, 2.75, (c) => {
    let best = -1;
    let found = (c.dir + 2) % 4;
    for (let d = 0; d < 4; d++) {
      if (!street(c.i, c.j, d) || d === (c.dir + 2) % 4) continue;
      const away = dist(nodeX(c.i + (DX[d] as number)), nodeY(c.j + (DY[d] as number)), player.x, player.y) + random(120);
      if (away > best) {
        best = away;
        found = d;
      }
    }
    return found;
  }, 1.5);
  if (speedOf(car) < 0.35) {
    if (++car.stuck > 40) {
      car.stuck = 0;
      car.ignore = -35;
      joinStreet(car);
    }
  } else {
    car.stuck = 0;
  }
}

function runOver(car: Car): void {
  const speed = speedOf(car);
  const fx = sin(car.angle);
  const fy = -cos(car.angle);
  const reach = modelOf(car).length / 2 + 3;
  for (const p of people) {
    const dx = p.x - car.x;
    const dy = p.y - car.y;
    if (Math.abs(dx) > 24 || Math.abs(dy) > 24) continue;
    const along = dx * fx + dy * fy;
    const side = dy * fx - dx * fy;
    if (Math.abs(along) > reach || Math.abs(side) > 9) continue;
    if (speed > 1.2) {
      hurtPerson(p, 6, car === player.car, heading(car.vx, car.vy));
    } else {
      const s = side < 0 ? -1 : 1;
      if (!solidAt(p.x - fy * s * 2, p.y + fx * s * 2)) {
        p.x -= fy * s * 1.5;
        p.y += fx * s * 1.5;
      }
    }
  }
  if (player.car) return;
  const dx = player.x - car.x;
  const dy = player.y - car.y;
  if (Math.abs(dx) > 24 || Math.abs(dy) > 24) return;
  const along = dx * fx + dy * fy;
  const side = dy * fx - dx * fy;
  if (Math.abs(along) > reach || Math.abs(side) > 9) return;
  if (speed > 1.5 && player.safe === 0) hurtPlayer(2);
  const s = side < 0 ? -1 : 1;
  const nx = player.x - fy * s * 2;
  const ny = player.y + fx * s * 2;
  if (!pushOut(nx, ny, 4) && kindAt(nx, ny) !== SEA) {
    player.x = nx;
    player.y = ny;
  }
}

export function updateCars(): void {
  sortCars();
  for (const p of people) visit(p.x, p.y);
  if (!player.car) visit(player.x, player.y);
  for (const car of cars) {
    if (car.gone) continue;
    if (car.role === TRAFFIC) driveTraffic(car);
    else if (car.role === COP_CAR) driveCop(car);
    else if (car.role === RUNAWAY) driveAway(car);
    else if (car.role !== DRIVEN) {
      if (car.vx !== 0 || car.vy !== 0) {
        car.vx *= 0.93;
        car.vy *= 0.93;
        if (speedOf(car) < 0.05) {
          car.vx = 0;
          car.vy = 0;
        }
        roll(car);
      }
    }
    burnDown(car);
    if (visited[squareOf(car.x, car.y)] === game.tick && (!player.car || car === player.car || speedOf(car) > 0.05)) runOver(car);
    const away = Math.max(Math.abs(car.x - view.x), Math.abs(car.y - view.y));
    if (away > 470 && !car.keep && car !== player.car && (car.role !== COP_CAR || away > 620)) car.gone = true;
  }
  collide();
}

export function drawHeadlights(): void {
  for (const car of cars) {
    if (car.role === PARKED || car.role === WRECK || !visible(car.x, car.y, 50)) continue;
    const reach = modelOf(car).length / 2 + 15;
    show("beam", car.x + sin(car.angle) * reach, car.y - cos(car.angle) * reach, { angle: car.angle });
  }
}
export function drawCars(): void {
  for (const car of cars) {
    if (!visible(car.x, car.y, 30)) continue;
    const m = modelOf(car);
    const angle = car.angle;
    show(m.image, car.x + 2, car.y + 3, { angle, colors: "shadow" });
    if (car.role === WRECK) show(m.wreck, car.x, car.y, { angle, colors: "burnt" });
    else show(m.image, car.x, car.y, { angle, colors: m.paints[car.paint] as string });
    if (car.model === POLICE && car.role === COP_CAR && badges() > 0) {
      show(game.tick & 8 ? "beacon.blue" : "beacon.red", car.x - sin(angle), car.y + cos(angle), { angle });
    }
  }
}
