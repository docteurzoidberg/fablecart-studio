// Everybody on foot: the player, the passers-by, the police and the gangs.
import { playSound, random } from "cart-sdk";
import { drive, pushOut } from "./cars.ts";
import { HOUSE, SEA, SIDEWALK, T, TRAIL, ZEBRA, clearLine, kindAt, solidAt } from "./city.ts";
import { body, popup, shoot, sparks, splash } from "./effects.ts";
import { held, pressed } from "./input.ts";
import { CLOTHES } from "./models.ts";
import {
  CIVILIAN, COP, COP_CAR, DRIVEN, FIST, GANG, MAX_HEALTH, PARKED, SMG, TRAFFIC, WRECK,
  badges, cars, crime, earn, game, people, player, setMode, speedOf,
} from "./state.ts";
import type { Car, Person } from "./state.ts";
import { DX, DY, cos, dist, heading, sin, turn } from "./util.ts";
import { show, view, visible } from "./view.ts";

const HEALTH = [2, 4, 4];

export function addPerson(x: number, y: number, role: number): Person {
  const look = role === COP ? "police" : role === GANG ? "gang" : (CLOTHES[random(CLOTHES.length)] as string);
  const p: Person = {
    x, y, angle: random(360), look, role, health: HEALTH[role] as number, dir: random(4), walked: random(20), panic: 0,
    cooldown: 40 + random(40), aim: 0, tx: -1, ty: -1, alert: false, gone: false,
  };
  people.push(p);
  return p;
}

// ---- Being hurt ----

export function hurtPerson(p: Person, damage: number, byPlayer: boolean, angle: number): void {
  if (p.gone) return;
  p.health -= damage;
  p.alert = true;
  if (p.health > 0) {
    const nx = p.x + sin(angle) * 6;
    const ny = p.y - cos(angle) * 6;
    if (!solidAt(nx, ny)) {
      p.x = nx;
      p.y = ny;
    }
    if (p.role === CIVILIAN) {
      p.panic = 300;
      p.angle = angle;
      if (byPlayer) crime(12);
    } else if (byPlayer && p.role === COP) {
      crime(40);
    }
    return;
  }
  p.gone = true;
  body(p.x, p.y, p.look, angle);
  playSound("hit", { pan: (p.x - view.x) / 3 });
  alarm(p.x, p.y, 110);
  if (!byPlayer) return;
  const amount = p.role === CIVILIAN ? 10 : p.role === COP ? 40 : 60;
  popup(`+${earn(amount)}`, p.x, p.y);
  if (p.role !== GANG) crime(p.role === COP ? 110 : 42);
}

/** Frightens the passers-by around a point. */
export function alarm(x: number, y: number, radius: number): void {
  for (const p of people) {
    if (p.role === CIVILIAN && dist(p.x, p.y, x, y) < radius) {
      p.panic = 180 + random(120);
      p.angle = heading(p.x - x, p.y - y) + random(60) - 30;
    }
  }
}

export function hurtPlayer(amount: number): void {
  if (game.mode !== "play" || player.safe > 0) return;
  player.health -= amount;
  player.safe = amount > 1 ? 50 : 14;
  view.shake = Math.max(view.shake, 6);
  playSound("hurt");
  if (player.health <= 0) killPlayer();
}
export function killPlayer(): void {
  if (game.mode !== "play") return;
  player.health = 0;
  if (kindAt(player.x, player.y) !== SEA) body(player.x, player.y, "player", player.angle);
  setMode("wasted");
}

// ---- The player ----

function closestCar(): Car | null {
  let best = 30;
  let found: Car | null = null;
  for (const car of cars) {
    if (car.role === WRECK || car.gone || car.burn > 0) continue;
    const d = dist(car.x, car.y, player.x, player.y);
    if (d < best) {
      best = d;
      found = car;
    }
  }
  return found;
}

function enter(car: Car): void {
  if (car.role === TRAFFIC || car.role === COP_CAR) {
    // Somebody is at the wheel: out!
    const cop = car.role === COP_CAR;
    const p = addPerson(car.x + cos(car.angle) * 15, car.y + sin(car.angle) * 15, cop ? COP : CIVILIAN);
    if (solidAt(p.x, p.y)) {
      p.x = car.x;
      p.y = car.y;
    }
    p.panic = cop ? 0 : 300;
    p.angle = car.angle + 90;
    crime(cop ? 90 : 22);
    game.stolen++;
    popup(`+${earn(20)}`, car.x, car.y);
  }
  car.role = DRIVEN;
  car.leg = 0;
  player.car = car;
  player.arrest = 0;
  playSound("door");
}

/** Leaves the car. Returns false when it goes too fast or when there is no room. */
export function getOut(): boolean {
  const car = player.car;
  if (!car) return true;
  for (const [side, back] of [[-15, 0], [15, 0], [0, 24], [0, -24]] as const) {
    const x = car.x + cos(car.angle) * side - sin(car.angle) * back;
    const y = car.y + sin(car.angle) * side + cos(car.angle) * back;
    if (pushOut(x, y, 5) || kindAt(x, y) === SEA) continue;
    player.car = null;
    player.x = x;
    player.y = y;
    player.angle = car.angle - 90;
    player.safe = 20;
    if (car.role === DRIVEN) car.role = PARKED;
    playSound("door");
    return true;
  }
  return false;
}

/** Turns towards the closest target in front, so that aiming with four keys is possible. */
function aimHelp(range: number, cone: number): Person | null {
  let best = 1e9;
  let found: Person | null = null;
  for (const p of people) {
    if (p.gone) continue;
    const d = dist(p.x, p.y, player.x, player.y);
    if (d > range) continue;
    const off = Math.abs(turn(player.angle, heading(p.x - player.x, p.y - player.y)));
    if (off > cone) continue;
    // Enemies come first.
    const score = d + off + (p.role === CIVILIAN ? 200 : 0);
    if (score < best && clearLine(player.x, player.y, p.x, p.y)) {
      best = score;
      found = p;
    }
  }
  return found;
}

function attack(): void {
  if (player.weapon !== FIST && (player.ammo[player.weapon] as number) <= 0) {
    player.weapon = FIST;
    playSound("click");
  }
  if (player.weapon === FIST) {
    player.cooldown = 16;
    player.aim = 10;
    const target = aimHelp(22, 80);
    playSound("swing");
    if (target) {
      player.angle = heading(target.x - player.x, target.y - player.y);
      playSound("hit");
      sparks(target.x, target.y);
      hurtPerson(target, 1, true, player.angle);
    }
    return;
  }
  player.ammo[player.weapon] = (player.ammo[player.weapon] as number) - 1;
  player.cooldown = player.weapon === SMG ? 6 : 17;
  player.aim = 22;
  const target = aimHelp(180, 55);
  if (target) player.angle = heading(target.x - player.x, target.y - player.y);
  shoot(player.x, player.y, player.angle + (player.weapon === SMG ? random(9) - 4 : 0), true);
  alarm(player.x, player.y, 130);
  for (const p of people) if (p.role === COP && dist(p.x, p.y, player.x, player.y) < 200) crime(4);
  crime(2);
}

function walk(): void {
  let dx = Number(held.right) - Number(held.left);
  let dy = Number(held.down) - Number(held.up);
  if (dx || dy) {
    const wanted = heading(dx, dy);
    // While shooting, keeps facing the target, unless there is none on this side.
    if (player.aim === 0 || player.weapon === FIST || !aimHelp(180, 55)) player.angle += turn(player.angle, wanted) * 0.4;
    const speed = (dx && dy ? 0.707 : 1) * (player.aim > 0 ? 0.8 : 1.6);
    dx *= speed;
    dy *= speed;
    player.x += dx;
    player.y += dy;
    player.walked += speed;
    const push = pushOut(player.x, player.y, 5);
    if (push) {
      player.x += push[0];
      player.y += push[1];
    }
    if (kindAt(player.x, player.y) === SEA) {
      splash(player.x, player.y);
      playSound("splash");
      killPlayer();
    }
  } else {
    player.walked = 0;
  }
  if (pressed.select) {
    for (let k = 1; k <= 3; k++) {
      const next = (player.weapon + k) % 3;
      if (next === FIST || (player.ammo[next] as number) > 0) {
        player.weapon = next;
        break;
      }
    }
    playSound("click");
  }
  if (player.cooldown === 0 && (pressed.a || (held.a && player.weapon !== FIST))) attack();
  if (pressed.b) {
    const car = closestCar();
    if (car) enter(car);
    else playSound("click");
  }
}

export function updatePlayer(): void {
  if (player.cooldown > 0) player.cooldown--;
  if (player.aim > 0) player.aim--;
  if (player.safe > 0) player.safe--;
  const car = player.car;
  if (!car) {
    walk();
    return;
  }
  const gas = Number(held.up) - Number(held.down);
  drive(car, car.burn > 0 ? 0 : gas, Number(held.right) - Number(held.left), held.a);
  if (player.car !== car) return;
  player.x = car.x;
  player.y = car.y;
  player.angle = car.angle;
  if (pressed.select) {
    playSound("horn");
    alarm(car.x, car.y, 50);
  }
  if (pressed.b) {
    if (speedOf(car) > 2.2 || !getOut()) playSound("click");
  }
}

// ---- The others ----

const walkable = (kind: number): boolean => kind === SIDEWALK || kind === ZEBRA || kind === TRAIL;

function stroll(p: Person): void {
  if (p.tx < 0) {
    p.tx = Math.floor(p.x / T) * T + 8;
    p.ty = Math.floor(p.y / T) * T + 8;
  }
  const dx = p.tx - p.x;
  const dy = p.ty - p.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1) {
    const here = kindAt(p.x, p.y);
    let best = -1;
    let found = p.dir;
    for (let k = 0; k < 4; k++) {
      const kind = kindAt(p.x + (DX[k] as number) * T, p.y + (DY[k] as number) * T);
      if (kind === HOUSE || kind === SEA || solidAt(p.x + (DX[k] as number) * T, p.y + (DY[k] as number) * T)) continue;
      let score = random(20) + (walkable(kind) ? 100 : 0);
      if (k === p.dir) score += here === ZEBRA ? 200 : 40;
      if (k === (p.dir + 2) % 4) score -= 60;
      if (kind === ZEBRA && here !== ZEBRA && random(3) > 0) score -= 90;
      if (score > best) {
        best = score;
        found = k;
      }
    }
    p.dir = found;
    p.tx += (DX[found] as number) * T;
    p.ty += (DY[found] as number) * T;
    return;
  }
  const speed = kindAt(p.x, p.y) === ZEBRA ? 0.8 : 0.5;
  p.x += (dx / d) * Math.min(d, speed);
  p.y += (dy / d) * Math.min(d, speed);
  p.walked += speed;
  p.angle += turn(p.angle, heading(dx, dy)) * 0.3;
}

/** Runs in a direction, and slides along the walls. */
function run(p: Person, angle: number, speed: number): void {
  p.angle += turn(p.angle, angle) * 0.4;
  const x = p.x + sin(angle) * speed;
  const y = p.y - cos(angle) * speed;
  const push = pushOut(x, y, 4);
  p.tx = -1;
  p.walked += speed;
  p.x = x + (push ? push[0] : 0);
  p.y = y + (push ? push[1] : 0);
  if (kindAt(p.x, p.y) === SEA) {
    splash(p.x, p.y);
    p.gone = true;
  }
}

function fire(p: Person, spread: number, every: number): void {
  p.angle = heading(player.x - p.x, player.y - p.y);
  p.aim = 20;
  if (p.cooldown > 0) return;
  p.cooldown = every + random(30);
  shoot(p.x, p.y, p.angle + random(spread * 2 + 1) - spread, false);
}

function chase(p: Person): void {
  if (game.mode !== "play") return;
  const d = dist(p.x, p.y, player.x, player.y);
  const level = badges();
  if (level === 0) {
    stroll(p);
    return;
  }
  const car = player.car;
  const reach = car ? 24 : 11;
  // From three badges on, they do not come to talk.
  if (d < reach && (car || level < 3)) {
    if (!car || speedOf(car) < 0.7) player.arrest += 2;
    p.angle = heading(player.x - p.x, player.y - p.y);
    if (player.arrest > (car ? 80 : 22)) setMode("busted");
    return;
  }
  const sees = d < 150 && clearLine(p.x, p.y, player.x, player.y);
  if (sees && level >= 2 && d < 130 && (p.cooldown < 25 || p.aim > 0 || (d < 40 && level >= 3))) {
    fire(p, 9, level >= 3 ? 45 : 80);
    return;
  }
  run(p, heading(player.x - p.x, player.y - p.y), 1.35);
}

function guard(p: Person): void {
  const d = dist(p.x, p.y, player.x, player.y);
  const sees = d < 150 && clearLine(p.x, p.y, player.x, player.y);
  if (sees && d < 125) p.alert = true;
  if (!p.alert || d > 260) return;
  if (sees && (d < 80 || p.cooldown < 20 || p.aim > 0)) fire(p, 14, 70);
  else run(p, heading(player.x - p.x, player.y - p.y), 0.9);
}

export function populateStreets(everywhere = false): void {
  let count = 0;
  for (const p of people) if (p.role === CIVILIAN) count++;
  for (let attempt = 0; attempt < (everywhere ? 60 : 2) && count < 18; attempt++) {
    const x = view.x + random(640) - 320;
    const y = view.y + random(520) - 260;
    if ((!everywhere && visible(x, y, 16)) || !walkable(kindAt(x, y))) continue;
    addPerson(Math.floor(x / T) * T + 8, Math.floor(y / T) * T + 8, CIVILIAN);
    count++;
  }
}

export function updatePeople(): void {
  if (player.arrest > 0) player.arrest--;
  for (const p of people) {
    if (p.cooldown > 0) p.cooldown--;
    if (p.aim > 0) p.aim--;
    if (p.role === COP) chase(p);
    else if (p.role === GANG) guard(p);
    else if (p.panic > 0) {
      p.panic--;
      const x = p.x;
      const y = p.y;
      run(p, p.angle, 1.4);
      if (Math.abs(x - p.x) + Math.abs(y - p.y) < 0.7) p.angle += 70 + random(120);
    } else {
      stroll(p);
    }
    if (p.role !== GANG && (Math.abs(p.x - view.x) > 420 || Math.abs(p.y - view.y) > 360)) p.gone = true;
  }
}

/** Shows somebody who walks, or who does something else when an image is given. */
function showPerson(p: { x: number; y: number; angle: number; walked: number }, look: string, image = ""): void {
  // Stands, steps, stands, steps with the other foot.
  const stride = Math.floor(p.walked / 5) % 4;
  show(image || (stride % 2 ? "person.step" : "person.stand"), p.x, p.y, { angle: p.angle, colors: look, flipX: !image && stride === 3 });
}
export function drawPeople(): void {
  for (const p of people) showPerson(p, p.look, p.aim > 0 ? "person.aim" : "");
  if (player.car || player.health <= 0 || game.mode === "title" || game.mode === "won") return;
  if (player.safe > 14 && game.tick % 6 < 3) return;
  let image = "";
  if (player.weapon === FIST) image = player.aim > 0 ? "person.punch" : "";
  else if (player.aim > 0 || player.walked === 0) image = "person.aim";
  showPerson(player, "player", image);
}

export function resetPlayer(x: number, y: number): void {
  player.x = x;
  player.y = y;
  player.angle = 90;
  player.car = null;
  player.health = MAX_HEALTH;
  player.weapon = FIST;
  player.ammo = [0, 0, 0];
  player.cooldown = 0;
  player.aim = 0;
  player.arrest = 0;
  player.safe = 90;
}
export function giveWeapon(kind: number, ammo: number): void {
  player.ammo[kind] = Math.min(199, (player.ammo[kind] as number) + ammo);
  if (kind > player.weapon) player.weapon = kind;
}
