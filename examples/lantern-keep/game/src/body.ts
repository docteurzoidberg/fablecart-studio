// How a keeper moves: running, jumping, landing. It only reads the room, so the robot can also use it to plan its jumps.

import { TILE, cellAt } from "./world.ts";

const HALF_WIDTH = 5;
const HEIGHT = 13;
const RUN = 1.7;
const RUN_CHANGE = 0.28;
const GRAVITY = 0.28;
const JUMP = 5.7;
const SHORT_JUMP = 2;
const FALL_LIMIT = 5;
/** Frames during which a jump still works after leaving the ground, or asked just before landing. */
const PATIENCE = 6;

/** (x, y) is the middle of the feet. */
export interface Body {
  x: number;
  y: number;
  speedX: number;
  speedY: number;
  grounded: boolean;
  /** Frames left to jump after leaving the ground. */
  mayJump: number;
  /** Frames left to land after asking for a jump. */
  wantsJump: number;
}

export interface Moves {
  /** -1 is left, 1 is right. */
  direction: number;
  /** True on the frame when the jump is asked. */
  jump: boolean;
  /** True while the button is held: the jump is higher. */
  jumpHeld: boolean;
  /** True on the frame when the keeper wants to go down through a platform. */
  drop: boolean;
}

export function newBody(x: number, y: number): Body {
  return { x, y, speedX: 0, speedY: 0, grounded: true, mayJump: 0, wantsJump: 0 };
}

/** Moves a body by one frame. Returns true when it starts a jump. */
export function moveBody(body: Body, moves: Moves): boolean {
  const wanted = moves.direction * RUN;
  body.speedX += Math.max(-RUN_CHANGE, Math.min(RUN_CHANGE, wanted - body.speedX));
  moveAcross(body);

  body.mayJump = body.grounded ? PATIENCE : body.mayJump - 1;
  body.wantsJump = moves.jump ? PATIENCE : body.wantsJump - 1;
  const jumps = body.mayJump > 0 && body.wantsJump > 0;
  if (jumps) {
    body.speedY = -JUMP;
    body.mayJump = 0;
    body.wantsJump = 0;
  } else if (!moves.jumpHeld && body.speedY < -SHORT_JUMP) {
    body.speedY = -SHORT_JUMP;
  }
  if (moves.drop && body.grounded && !isOnStone(body)) body.y += 1;
  moveDown(body);
  return jumps;
}

function moveAcross(body: Body): void {
  if (body.speedX === 0) return;
  const side = Math.sign(body.speedX);
  const edge = body.x + body.speedX + side * HALF_WIDTH;
  const blocked = [1, HEIGHT / 2, HEIGHT - 1].some((height) => cellAt(edge, body.y - height) === "solid");
  if (!blocked) {
    body.x += body.speedX;
    return;
  }
  const column = Math.floor(edge / TILE);
  body.x = side > 0 ? column * TILE - HALF_WIDTH - 0.01 : (column + 1) * TILE + HALF_WIDTH + 0.01;
  body.speedX = 0;
}

function moveDown(body: Body): void {
  body.speedY = Math.min(FALL_LIMIT, body.speedY + GRAVITY);
  const y = body.y + body.speedY;
  body.grounded = false;
  if (body.speedY < 0) {
    if (touches(body.x, y - HEIGHT, "solid")) {
      body.y = (Math.floor((y - HEIGHT) / TILE) + 1) * TILE + HEIGHT;
      body.speedY = 0;
      return;
    }
  } else {
    const top = Math.floor(y / TILE) * TILE;
    // A platform only stops the feet that come from above it.
    if (touches(body.x, y, "solid") || (body.y <= top && touches(body.x, y, "platform"))) {
      body.y = top;
      body.speedY = 0;
      body.grounded = true;
      return;
    }
  }
  body.y = y;
}

function touches(x: number, y: number, cell: "solid" | "platform"): boolean {
  return cellAt(x - HALF_WIDTH + 1, y) === cell || cellAt(x + HALF_WIDTH - 1, y) === cell;
}

function isOnStone(body: Body): boolean {
  return touches(body.x, body.y + 1, "solid");
}

export function isOnThorns(body: Body): boolean {
  return cellAt(body.x, body.y - 4) === "thorns";
}
