// SMALL TIME: eight jobs, four lives, one city seen from above.
import { loadSounds, playSound, usePalette, watch } from "cart-sdk";
import { updateAudio } from "./audio.ts";
import { addCar, drawCars, drawHeadlights, freeSpots, initSpots, populate, updateCars } from "./cars.ts";
import { clearLine, initCity } from "./city.ts";
import { ROBOT } from "./config.ts";
import { clearEffects, drawEffects, drawMarks, updateEffects } from "./effects.ts";
import { clearMessages, drawHud, initHud, setCarHealth, tell } from "./hud.ts";
import { pressed, readButtons } from "./input.ts";
import { currentJob, drawArrow, drawPlaces, failJob, job, keepClear, resetJobs, startJob, updateJobs } from "./jobs.ts";
import { MODELS } from "./models.ts";
import { drawPeople, populateStreets, resetPlayer, updatePeople, updatePlayer } from "./people.ts";
import { BOAT, FIRST_CAR, HOSPITAL, START, STATION } from "./places.ts";
import type { Place } from "./places.ts";
import { robot } from "./robot.ts";
import { COP, COP_CAR, PARKED, badges, cars, game, people, player, setMode, speedOf, sweep } from "./state.ts";
import { clamp, dist } from "./util.ts";
import { drawBuildings, drawCanopies, drawGround, drawTrees, initView, view } from "./view.ts";

export function init(): void {
  initCity();
  initView();
  initHud();
  initSpots();
  keepClear();
  setCarHealth(MODELS.map((m) => m.health));
  loadSounds("sounds.txt");
  showTitle();
}

/** Empties the streets and fills them again around a point. */
function moveTo(place: Place): void {
  cars.length = 0;
  people.length = 0;
  clearEffects();
  freeSpots();
  view.x = place.x;
  view.y = place.y;
  view.zoom = 1;
  view.shake = 0;
}
function crowd(): void {
  for (let k = 0; k < 60; k++) populate(true);
  populateStreets(true);
}

function showTitle(): void {
  game.heat = 0;
  game.job = 0;
  moveTo({ x: 860, y: 430 });
  crowd();
  setMode("title");
}

function newGame(): void {
  game.money = 0;
  game.shownMoney = 0;
  game.bonus = 1;
  game.lives = 4;
  game.heat = 0;
  game.job = 0;
  game.wrecked = 0;
  game.stolen = 0;
  game.busts = 0;
  resetJobs();
  resetPlayer(START.x, START.y);
  moveTo(START);
  addCar(FIRST_CAR.x, FIRST_CAR.y, 90, 1, PARKED);
  crowd();
  clearMessages();
  tell("A PHONE IS RINGING: WALK TO IT, FOLLOW THE ARROW");
  playSound("start");
  setMode("play");
}

function comeBack(place: Place): void {
  failJob("");
  game.heat = 0;
  resetPlayer(place.x, place.y);
  moveTo(place);
  crowd();
  tell(job.active ? "" : "THE PHONE RINGS AGAIN: FOLLOW THE ARROW");
  setMode("play");
}

function cool(): void {
  if (game.heat <= 0) return;
  let seen = false;
  for (const car of cars) {
    if (car.role === COP_CAR && dist(car.x, car.y, player.x, player.y) < 210 && clearLine(car.x, car.y, player.x, player.y)) seen = true;
  }
  for (const p of people) {
    if (p.role === COP && dist(p.x, p.y, player.x, player.y) < 170 && clearLine(p.x, p.y, player.x, player.y)) seen = true;
  }
  if (seen) game.quiet = 0;
  else if (++game.quiet > 240) game.heat = Math.max(0, game.heat - (badges() > 0 ? 0.7 : 0.2));
}

function followPlayer(): void {
  const car = player.car;
  const speed = car ? speedOf(car) : 0;
  const wanted = 1 - clamp((speed - 1.6) / 3, 0, 1) * 0.2;
  view.zoom += (wanted - view.zoom) * 0.03;
  if (Math.abs(view.zoom - 1) < 0.004 && wanted === 1) view.zoom = 1;
  const x = player.x + (car ? car.vx * 17 : 0);
  const y = player.y + (car ? car.vy * 13 : 0);
  view.x += (x - view.x) * 0.09;
  view.y += (y - view.y) * 0.09;
}

function streets(): void {
  updateCars();
  updatePeople();
  updateEffects();
  sweep(cars);
  sweep(people);
  populate();
  populateStreets();
}

export function update(): void {
  readButtons();
  if (ROBOT) robot();
  game.modeTime++;
  const start = pressed.start || (pressed.a && game.modeTime > 30);

  if (game.mode === "title") {
    game.tick++;
    // A slow flight over the city.
    view.x = 860 + Math.sin(game.tick / 700) * 420;
    view.y = 430 - Math.sin(game.tick / 450) * 190;
    player.x = -999;
    player.y = -999;
    streets();
    if (start) newGame();
  } else if (game.mode === "play") {
    game.tick++;
    updatePlayer();
    streets();
    if (game.mode === "play") updateJobs();
    cool();
    followPlayer();
    if (pressed.start && game.mode === "play") setMode("pause");
  } else if (game.mode === "brief") {
    if (pressed.a && game.modeTime > 10) {
      playSound("step");
      setMode("play");
      startJob();
    }
  } else if (game.mode === "pause") {
    game.tick++;
    if (pressed.start) setMode("play");
  } else if (game.mode === "wasted" || game.mode === "busted") {
    game.tick++;
    if (game.modeTime === 1) playSound("fail");
    streets();
    if (game.modeTime > 150) {
      if (game.mode === "wasted") {
        game.lives--;
        if (game.lives <= 0) {
          failJob("");
          setMode("over");
        } else {
          comeBack(HOSPITAL);
        }
      } else {
        game.busts++;
        game.money -= Math.floor(game.money / 10);
        game.bonus = Math.max(1, game.bonus - 1);
        comeBack(STATION);
      }
    }
  } else {
    // The end: the city lives on behind the results.
    game.tick++;
    if (game.mode === "won") {
      view.zoom += (1 - view.zoom) * 0.05;
      view.x += (BOAT.x + 60 - view.x) * 0.03;
      view.y += (BOAT.y - view.y) * 0.03;
    }
    if (start && game.modeTime > (game.mode === "won" ? 220 : 60)) newGame();
  }

  draw();
  updateAudio();
  report();
}

function draw(): void {
  usePalette(game.mode === "title" ? "day" : game.mode === "over" ? "night" : (currentJob()?.light ?? "sunset"));
  const x = view.x;
  const y = view.y;
  if (view.shake > 0) {
    // Not random(): the picture must not change the game.
    view.shake = Math.max(0, view.shake - 0.6);
    view.x += Math.sin(game.tick * 2.1) * view.shake * 0.4;
    view.y += Math.cos(game.tick * 2.7) * view.shake * 0.4;
  }
  view.x = Math.round(view.x * view.zoom) / view.zoom;
  view.y = Math.round(view.y * view.zoom) / view.zoom;
  drawGround();
  drawTrees();
  drawPlaces();
  drawMarks();
  if (currentJob()?.light === "night" && game.mode !== "title") drawHeadlights();
  drawCars();
  drawPeople();
  drawEffects();
  drawCanopies();
  if (game.mode === "play" || game.mode === "brief") drawArrow();
  drawBuildings();
  drawHud();
  view.x = x;
  view.y = y;
}

const MODES = ["title", "brief", "play", "wasted", "busted", "over", "won", "pause"];
function report(): void {
  watch("mode", MODES.indexOf(game.mode));
  watch("job", game.job);
  watch("step", job.active ? job.step : -1);
  watch("stop", job.stop);
  watch("money", game.money);
  watch("lives", game.lives);
  watch("health", player.health);
  watch("badges", badges());
  watch("in_car", player.car !== null);
  watch("cars", cars.length);
  watch("people", people.length);
}
