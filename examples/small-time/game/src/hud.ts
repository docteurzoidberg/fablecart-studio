// Everything written on the screen: score, messages, map, title and end screens.
import { WINDOW, buttonName, clear, drawTo, image, loadPixels, planeBitmap, planeOff, rect, sprite, text } from "cart-sdk";
import type { Plane } from "cart-sdk";
import { COLS, HOUSE, LAWN, RAIL, ROAD, ROWS, SEA, T, TRAIL, ZEBRA, district, ground } from "./city.ts";
import { drawPopups } from "./effects.ts";
import { JOBS, currentJob, currentStep, job, objective } from "./jobs.ts";
import { GARAGE, SPRAY_SHOP } from "./places.ts";
import { COP_CAR, FIST, MAX_HEALTH, badges, cars, game, player } from "./state.ts";
import { centered } from "./view.ts";

/**
 * The plane of the score, of the popups and of the messages. The panels and the screens are on WINDOW, so that they cover it
 * with its big letters, which are sprites.
 */
const STATUS = 3;

/** The characters of assets/sheets/letters.txt, in the same order. */
const LETTERS = "!$0123456789:ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Writes with big letters, in front of a plane. `colors` is a line of sprites.txt. */
function big(message: string, x: number, y: number, zoom: number, colors: string, priority: Plane = WINDOW): void {
  const shadow = Math.max(1, zoom >> 1);
  for (let k = 0; k < message.length; k++) {
    if (message[k] === " ") continue;
    const letter = image("letters", LETTERS.indexOf(message[k] as string));
    const left = x + k * 6 * zoom;
    sprite(letter, left + shadow, y + shadow, { origin: "topleft", zoom, colors: "shadow", priority });
    sprite(letter, left, y, { origin: "topleft", zoom, colors, priority });
  }
}
const bigWidth = (message: string, zoom: number): number => message.length * 6 * zoom - zoom;
function bigCenter(message: string, y: number, zoom: number, colors: string, priority: Plane = WINDOW): void {
  big(message, Math.round(160 - bigWidth(message, zoom) / 2), y, zoom, colors, priority);
}
function write(message: string, x: number, y: number, color: number): void {
  text(message, x + 1, y + 1, 1);
  text(message, x, y, color);
}
function center(message: string, y: number, color: number): void {
  write(message, 160 - message.length * 2, y, color);
}
function panel(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, 1);
  rect(x + 1, y + 1, w - 2, h - 2, 12);
  rect(x + 2, y + 2, w - 4, h - 4, 1);
}

// ---- Messages ----

const pager = { message: "", life: 0 };
const news = { title: "", detail: "", colors: "", life: 0 };
const area = { name: "", life: 0 };

export function tell(message: string): void {
  pager.message = message;
  pager.life = 420;
}
export function banner(title: string, detail: string, colors: string): void {
  news.title = title;
  news.detail = detail;
  news.colors = colors;
  news.life = 130;
}
export function clearMessages(): void {
  pager.life = 0;
  news.life = 0;
  area.name = "";
}

// ---- Map ----

/** The only image that is not in sprites.txt: it is made from the ground. */
const MINIMAP = 0;

export function initHud(): void {
  planeBitmap(STATUS);
  const pixels: number[] = [];
  for (let r = 0; r < ROWS; r += 2) {
    for (let c = 0; c < COLS; c += 2) {
      let road = 0;
      let house = 0;
      let green = 0;
      let sea = 0;
      for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        const kind = ground[(r + y) * COLS + c + x] as number;
        if (kind === ROAD || kind === ZEBRA) road++;
        if (kind === HOUSE) house++;
        if (kind === LAWN || kind === TRAIL) green++;
        if (kind === SEA || kind === RAIL) sea++;
      }
      pixels.push(road >= 2 ? 6 : sea >= 2 ? 17 : house >= 2 ? 3 : green >= 1 ? 14 : 4);
    }
  }
  loadPixels(MINIMAP, COLS / 2, ROWS / 2, pixels);
}

/** The whole city. `zoom` 1 is 56 pixels wide. */
function drawMap(left: number, top: number, zoom: number): void {
  sprite(MINIMAP, left, top, { zoom, origin: "topleft", priority: WINDOW });
  const scale = zoom / (2 * T);
  const put = (colors: string | undefined, x: number, y: number, r: number): void =>
    centered("dot", left + x * scale, top + y * scale, { zoom: r, colors, priority: WINDOW });
  put("dot-spray", SPRAY_SHOP.x, SPRAY_SHOP.y, zoom > 1 ? 2 : 0.8);
  put("dot-garage", GARAGE.x, GARAGE.y, zoom > 1 ? 2 : 0.8);
  if (badges() > 0) for (const car of cars) if (car.role === COP_CAR && game.tick % 16 < 8) put("dot-police", car.x, car.y, 1);
  const target = objective();
  if (target && game.tick % 24 < 16) put(undefined, target.x, target.y, zoom > 1 ? 2.4 : 1.3);
  centered("arrow", left + player.x * scale, top + player.y * scale, {
    zoom: zoom > 1 ? 0.9 : 0.55, angle: player.angle, priority: WINDOW,
  });
}

// ---- Screens ----

export function drawHud(): void {
  drawTo(STATUS);
  clear(0);
  // Nothing is written on WINDOW while playing: hidden, it costs nothing. The sprites in front of it stay.
  if (game.mode === "play") {
    planeOff(WINDOW);
  } else {
    planeBitmap(WINDOW);
    drawTo(WINDOW);
    clear(0);
  }
  if (game.mode === "title") {
    drawTitle();
    return;
  }
  if (game.mode === "over" || game.mode === "won") {
    drawEnd();
    return;
  }
  if (game.mode === "pause") {
    drawPause();
    return;
  }
  if (game.mode === "brief") drawBrief();
  else if (game.mode === "wasted" || game.mode === "busted") {
    const y = Math.min(96, game.modeTime * 5);
    rect(0, y - 10, 320, 62, 1);
    rect(0, y - 8, 320, 1, 9);
    rect(0, y + 49, 320, 1, 9);
    if (game.mode === "wasted") {
      bigCenter("FLATLINED", y, 5, "blood");
      center(game.lives > 1 ? `${game.lives - 1} LIVES LEFT` : "THAT WAS THE LAST ONE", y + 35, 7);
    } else {
      bigCenter("ARRESTED", y, 5, "justice");
      center("BAIL, ONE BONUS AND ALL WEAPONS LOST", y + 35, 7);
    }
  }
  // After the panels, so that the hearts and the small map stay in front of their letters.
  drawTo(STATUS);
  drawPopups();
  drawStatus();
}

function drawStatus(): void {
  rect(2, 2, 104, 26, 1);
  // Money counts up.
  const gap = game.money - game.shownMoney;
  game.shownMoney += Math.abs(gap) < 7 ? gap : Math.round(gap / 7);
  big(`$${String(game.shownMoney).padStart(6, "0")}`, 5, 5, 2, "amount", STATUS);
  write(`X${game.bonus}`, 92, 10, 30);
  for (let k = 0; k < MAX_HEALTH / 2; k++) {
    const left = player.health - k * 2;
    sprite(left >= 1 ? "heart.full" : "heart.empty", 5 + k * 9, 19, { priority: WINDOW, zoom: left === 1 ? 0.7 : 1 });
  }
  for (let k = 0; k < game.lives; k++) sprite("head", 38 + k * 9, 19, { priority: WINDOW });

  const level = badges();
  for (let k = 0; k < 4; k++) {
    const on = k < level && (game.quiet < 240 || game.tick % 16 < 8);
    if (level > 0) sprite("badge", 306 - k * 11, 5, { colors: on ? undefined : "off", priority: WINDOW });
  }
  const car = player.car;
  const y = level > 0 ? 17 : 6;
  if (level > 0) rect(269, 2, 49, 13, 1);
  if (car) {
    const max = 40;
    const health = Math.max(0, Math.round((car.health / carHealth(car.model)) * max));
    rect(253, y - 2, 65, 9, 1);
    rect(274, y, 40, 5, 2);
    rect(274, y + 1, health, 3, health > 24 ? 16 : health > 12 ? 12 : 9);
    text("CAR", 257, y, 7);
  } else {
    const name = player.weapon === FIST ? "FISTS" : `${player.weapon === 1 ? "PISTOL" : "MACHINE GUN"} ${player.ammo[player.weapon]}`;
    rect(311 - name.length * 4, y - 2, name.length * 4 + 7, 9, 1);
    text(name, 315 - name.length * 4, y, 7);
  }

  const step = currentStep();
  if (step?.type === "drive" && step.time) {
    const seconds = Math.max(0, Math.ceil(job.time / 60));
    const label = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    rect(118, 2, 84, 30, 1);
    bigCenter(label, 6, 3, seconds <= 10 && game.tick % 20 < 10 ? "alert" : "plain", STATUS);
    center(`${job.stop}/${step.stops.length}`, 25, 13);
  }
  if (step?.type === "kill") {
    rect(120, 4, 80, 13, 1);
    center(`${job.gang.filter((p) => !p.gone).length} MOSS BOYS LEFT`, 8, 22);
  }
  if (step?.type === "wreck" && job.car) {
    rect(126, 2, 68, 18, 1);
    center("BARONESS", 6, 7);
    rect(129, 13, 62, 5, 1);
    rect(130, 14, Math.max(0, Math.round((job.car.health / carHealth(job.car.model)) * 60)), 3, 9);
  }

  rect(259, 179, 58, 58, 1);
  drawMap(260, 180, 1);

  const name = district(player.x, player.y);
  if (name !== area.name) {
    area.name = name;
    area.life = 130;
  }
  if (news.life > 0) {
    news.life--;
    bigCenter(news.title, 52, 4, news.colors, STATUS);
    if (news.detail) rect(155 - news.detail.length * 2, 77, news.detail.length * 4 + 9, 9, 1);
    text(news.detail, 160 - news.detail.length * 2, 79, 7);
  } else if (area.life > 0 && game.mode === "play") {
    area.life--;
    if (area.life > 20 || area.life % 4 < 2) big(name, Math.round(130 - bigWidth(name, 2) / 2), 203, 2, "silver", STATUS);
  }
  if (pager.life > 0 && game.mode === "play") {
    pager.life--;
    const width = pager.message.length * 4 + 14;
    rect(4, 222, width, 13, 1);
    rect(5, 223, width - 2, 11, 14);
    rect(5, 223, width - 2, 1, 15);
    rect(8, 226, 3, 5, game.tick % 30 < 15 ? 16 : 1);
    // The message is typed letter by letter.
    text(pager.message.slice(0, 420 - pager.life), 14, 226, 13);
  }
}
const HEALTH_BY_MODEL: number[] = [];
export function setCarHealth(values: readonly number[]): void {
  HEALTH_BY_MODEL.splice(0, HEALTH_BY_MODEL.length, ...values);
}
const carHealth = (model: number): number => HEALTH_BY_MODEL[model] ?? 100;

function drawBrief(): void {
  const now = currentJob();
  if (!now) return;
  panel(50, 62, 220, 112);
  rect(53, 65, 214, 17, 8);
  text(`JOB ${game.job + 1} OF ${JOBS.length}`, 58, 71, 13);
  text(`PAYS ${now.reward * game.bonus}`, 262 - `PAYS ${now.reward * game.bonus}`.length * 4, 71, 13);
  bigCenter(now.title, 90, 2, "sunset");
  text(`${now.boss}:`, 60, 109, 22);
  let left = game.modeTime * 2;
  now.lines.forEach((line, k) => {
    if (left > 0) text(line.slice(0, left), 60, 119 + k * 9, 7);
    left -= line.length;
  });
  if (game.modeTime % 40 < 28) center(`${buttonName("a")}: TAKE THE JOB`, 162, 16);
}

function drawPause(): void {
  panel(20, 8, 280, 224);
  bigCenter("PAUSE", 15, 3, "sunset");
  drawMap(32, 38, 3);
  const line = (y: number, message: string, color = 7): void => text(message, 210, y, color);
  line(50, `JOB ${Math.min(game.job + 1, JOBS.length)} OF ${JOBS.length}`, 13);
  line(60, currentJob()?.title ?? "", 22);
  sprite("dot", 210, 76, { zoom: 2, priority: WINDOW });
  line(75, "  GO HERE");
  sprite("dot", 210, 88, { zoom: 2, colors: "dot-spray", priority: WINDOW });
  line(87, "  SPRAY SHOP");
  sprite("dot", 210, 100, { zoom: 2, colors: "dot-garage", priority: WINDOW });
  line(99, "  GARAGE");
  line(120, "ON FOOT", 13);
  line(129, `${buttonName("a")}  ATTACK`);
  line(137, `${buttonName("b")}  TAKE A CAR`);
  line(145, `${buttonName("select")}  WEAPON`);
  line(158, "IN A CAR", 13);
  line(167, "UP DOWN  DRIVE");
  line(175, `${buttonName("a")}  HANDBRAKE`);
  line(183, `${buttonName("b")}  GET OUT`);
  line(191, `${buttonName("select")}  HORN`);
  center(`${buttonName("start")}: BACK TO THE STREET`, 217, 16);
}

function drawTitle(): void {
  rect(0, 0, 320, 30, 1);
  rect(0, 206, 320, 34, 1);
  bigCenter("SMALL", 42, 9, "sunset");
  bigCenter("TIME", 94, 9, "sunset");
  rect(48, 146, 224, 11, 1);
  text("EIGHT JOBS, FOUR LIVES, ONE CITY: BRASSPORT", 160 - 43 * 2, 149, 30);
  center("AN OPEN CITY OF BAD IDEAS", 12, 5);
  if (game.modeTime % 50 < 34) {
    rect(100, 172, 120, 15, 1);
    center(`PRESS ${buttonName("start")} TO START`, 177, 7);
  }
  center(`ON FOOT  ${buttonName("cross")}: WALK   ${buttonName("a")}: ATTACK   ${buttonName("b")}: TAKE A CAR   ${buttonName("select")}: WEAPON`, 212, 6);
  center(`IN A CAR  UP DOWN: DRIVE   LEFT RIGHT: STEER   ${buttonName("a")}: HANDBRAKE   ${buttonName("b")}: OUT`, 224, 6);
}

const RANKS = ["PASSENGER", "PICKPOCKET", "GETAWAY DRIVER", "WISE GUY", "RIGHT HAND", "LEGEND OF BRASSPORT"];
function drawEnd(): void {
  const won = game.mode === "won";
  if (won && game.modeTime < 200) {
    // First, the boat leaves.
    if (game.modeTime > 40) bigCenter("BON VOYAGE", 50, 4, "sunset");
    return;
  }
  panel(40, 34, 240, 172);
  if (won) {
    bigCenter("BON VOYAGE", 48, 3, "sunset");
    center("THE BOAT LEAVES THE BAY. NOBODY FOLLOWS.", 76, 7);
    center("YOU ARE NOT SMALL TIME ANYMORE.", 86, 7);
  } else {
    bigCenter("GAME OVER", 48, 4, "blood");
    center("BRASSPORT FORGETS YOU BY MORNING.", 80, 7);
  }
  const rank = Math.min(RANKS.length - 1, won ? 3 + Math.floor(game.money / 60000) : Math.floor(game.job / 2));
  bigCenter(`$${game.money}`, 102, 4, "amount");
  center(`JOBS DONE: ${game.job} OF ${JOBS.length}     CARS WRECKED: ${game.wrecked}`, 134, 6);
  center(`DRIVERS THROWN OUT: ${game.stolen}     ARRESTS: ${game.busts}`, 144, 6);
  center(`RANK: ${RANKS[rank]}`, 160, 30);
  if (game.modeTime > 60 && game.modeTime % 50 < 34) center(`PRESS ${buttonName("start")} TO PLAY AGAIN`, 186, 7);
}
