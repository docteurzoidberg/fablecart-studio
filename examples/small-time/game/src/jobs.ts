// The eight jobs of the story, the shops, and the crates lying around the city.
import { playSound } from "cart-sdk";
import { addCar, clearPlace, noParking, joinStreet, modelOf } from "./cars.ts";
import { nodeX, nodeY } from "./city.ts";
import { popup } from "./effects.ts";
import { banner, tell } from "./hud.ts";
import { LIMO_MODEL, SPORT_MODEL, VAN_MODEL } from "./models.ts";
import { addPerson, getOut, giveWeapon } from "./people.ts";
import {
  BANK, BARONESS, BOAT, BRIBES, DOCKS, FIRST_AID, FIRST_CAR, GARAGE, GUNS, HIDEOUT, MACHINE_GUNS, PARK, PHONES, SHOPS, SPRAY_SHOP, VAN, VIPERA,
} from "./places.ts";
import type { Place } from "./places.ts";
import {
  GANG, MAX_HEALTH, PARKED, PISTOL, RUNAWAY, SMG, WRECK, badges, earn, game, people, player, setMode, speedOf,
} from "./state.ts";
import type { Car, Person } from "./state.ts";
import { cos, dist, heading, sin } from "./util.ts";
import { show } from "./view.ts";

type Step =
  | { type: "steal"; text: string; at: Place; angle: number; model: number; heat?: number }
  | { type: "drive"; text: string; stops: Place[]; heat?: number; race?: boolean; time?: number; any?: boolean; foot?: boolean }
  | { type: "kill"; text: string; at: Place; count: number; weapon: number; ammo: number }
  | { type: "wreck"; text: string; at: Place }
  | { type: "hide"; text: string };

interface Job {
  title: string;
  boss: string;
  phone: number;
  reward: number;
  /** A palette of sprites.txt. */
  light: string;
  lines: string[];
  steps: Step[];
}

const crossing = (i: number, j: number): Place => ({ x: nodeX(i), y: nodeY(j) });

export const JOBS: Job[] = [
  {
    title: "COLD DELIVERY", boss: "MAMA QUARTZ", phone: 0, reward: 500, light: "day",
    lines: ["NEW IN TOWN? I HAVE WORK FOR YOU.", "SOMEBODY PARKED MY ICE CREAM VAN IN THE WRONG", "STREET. BRING IT TO MY GARAGE IN TIN ROW.", "TRY NOT TO MELT ANYTHING."],
    steps: [
      { type: "steal", text: "TAKE THE FROSTY VAN: FOLLOW THE ARROW", at: VAN, angle: 180, model: VAN_MODEL },
      { type: "drive", text: "BRING THE VAN TO THE GARAGE, SOUTH OF THE RIVER", stops: [GARAGE] },
    ],
  },
  {
    title: "LATE FEES", boss: "NICKEL", phone: 2, reward: 700, light: "day",
    lines: ["THREE SHOPS FORGOT TO PAY ME THIS WEEK.", "STOP AT EACH OF THEM AND PICK UP THE ENVELOPES.", "TAKE ANY CAR YOU LIKE, BUT BE QUICK.", "THEY CLOSE EARLY."],
    steps: [
      {
        type: "drive", text: "STOP AT THE THREE SHOPS BEFORE THEY CLOSE", any: true, time: 80,
        stops: SHOPS,
      },
    ],
  },
  {
    title: "WEEDS IN THE PARK", boss: "MAMA QUARTZ", phone: 3, reward: 900, light: "day",
    lines: ["THE MOSS BOYS SELL FAKE LEMONADE IN MY PARK.", "GREEN HAIR, PURPLE JACKETS, NO MANNERS.", "THERE IS A PISTOL UNDER THE PHONE.", "KEEP YOUR DISTANCE: THEY SHOOT BACK."],
    steps: [{ type: "kill", text: "CHASE THE MOSS BOYS OUT OF LANTERN PARK", at: PARK, count: 3, weapon: PISTOL, ammo: 40 }],
  },
  {
    title: "LADY IN RED", boss: "THE DENTIST", phone: 1, reward: 1200, light: "sunset",
    lines: ["A RED VIPERA GT SLEEPS IN FRONT OF THE POLICE", "STATION. I WANT IT IN THE GARAGE TONIGHT.", "THEY WILL NOTICE. THE SPRAY SHOP ACROSS THE", "BRIDGE MAKES ANY CAR LOOK INNOCENT."],
    steps: [
      { type: "steal", text: "STEAL THE VIPERA AT THE POLICE STATION", at: VIPERA, angle: 270, model: SPORT_MODEL, heat: 180 },
      { type: "drive", text: "BRING THE VIPERA TO THE GARAGE", stops: [GARAGE] },
    ],
  },
  {
    title: "CHECKOUT TIME", boss: "NICKEL", phone: 2, reward: 1800, light: "sunset",
    lines: ["MY COUSINS ARE MAKING A WITHDRAWAL AT THE BANK.", "NO APPOINTMENT. WAIT AT THE DOOR WITH A CAR,", "SHAKE OFF THE POLICE, THEN DROP THEM AT THE", "HIDEOUT IN EASTMOOR."],
    steps: [
      { type: "drive", text: "WAIT IN FRONT OF THE BANK WITH A CAR", stops: [BANK], any: true, heat: 350 },
      { type: "hide", text: "THEY ARE IN! LOSE THE POLICE: HIDE OR GET A RESPRAY" },
      { type: "drive", text: "DROP THE COUSINS AT THE HIDEOUT IN EASTMOOR", stops: [HIDEOUT], any: true },
    ],
  },
  {
    title: "NIGHT SHIFT", boss: "THE DENTIST", phone: 1, reward: 1500, light: "night",
    lines: ["MY PATIENTS BET ON EVERYTHING. TONIGHT, ON YOU.", "GO THROUGH EIGHT CROSSINGS ON BOTH SIDES OF THE", "RIVER BEFORE THE TIME IS UP.", "FIND SOMETHING FAST FIRST."],
    steps: [
      {
        type: "drive", text: "GO THROUGH THE EIGHT CROSSINGS", any: true, race: true, time: 85,
        stops: [crossing(4, 1), crossing(5, 1), crossing(5, 3), crossing(4, 4), crossing(3, 4), crossing(2, 3), crossing(1, 3), crossing(1, 1)],
      },
    ],
  },
  {
    title: "SPRING CLEANING", boss: "MAMA QUARTZ", phone: 3, reward: 2000, light: "night",
    lines: ["THE MOSS BOYS MOVED TO THE SALT DOCKS. ALL OF", "THEM. SO THEY ARE EASY TO FIND.", "I LEFT YOU SOMETHING LOUD UNDER THE PHONE.", "SWEEP THE FLOOR."],
    steps: [{ type: "kill", text: "SWEEP THE MOSS BOYS OFF THE SALT DOCKS", at: DOCKS, count: 6, weapon: SMG, ammo: 120 }],
  },
  {
    title: "LAST CALL", boss: "MAMA QUARTZ", phone: 0, reward: 5000, light: "night",
    lines: ["THE BARON OF THE MOSS BOYS LEAVES TOWN TONIGHT", "IN A BLACK BARONESS. STOP HIS CAR FOR GOOD:", "RAM IT, SHOOT IT, I AM NOT PICKY. THEN RUN TO", "THE PIER. A BOAT AND A NEW LIFE WAIT FOR YOU."],
    steps: [
      { type: "wreck", text: "DESTROY THE BLACK BARONESS", at: BARONESS },
      { type: "drive", text: "TAKE THE BOAT AT THE END OF THE PIER. RUN!", stops: [BOAT], any: true, foot: true, heat: 360 },
    ],
  },
];

export const job = {
  active: false,
  step: 0,
  stop: 0,
  time: 0,
  car: null as Car | null,
  gang: [] as Person[],
  ring: 0,
  shopRest: 0,
};

/** Nobody parks in front of a phone or of a shop. */
export function keepClear(): void {
  for (const phone of PHONES) noParking(phone.x, phone.y, 34);
  for (const place of [SPRAY_SHOP, GARAGE, BANK, HIDEOUT, FIRST_CAR]) noParking(place.x, place.y, 50);
}

export function resetJobs(): void {
  job.active = false;
  job.car = null;
  job.gang = [];
  job.ring = 60;
  job.shopRest = 0;
  for (const crate of crates) crate.rest = 0;
}
export function currentJob(): Job | undefined {
  return JOBS[game.job];
}
export function currentStep(): Step | undefined {
  return job.active ? currentJob()?.steps[job.step] : undefined;
}

/** Where to go now, or null when nothing is asked. */
export function objective(): Place | null {
  const now = currentJob();
  if (!now) return null;
  const step = currentStep();
  if (!step) return PHONES[now.phone] as Place;
  if (step.type === "hide") return SPRAY_SHOP;
  if (step.type === "steal") return job.car;
  if (step.type === "wreck") return job.car;
  if (step.type === "kill") {
    let best: Person | null = null;
    for (const p of job.gang) {
      if (!p.gone && (!best || dist(p.x, p.y, player.x, player.y) < dist(best.x, best.y, player.x, player.y))) best = p;
    }
    return best;
  }
  if (job.car && player.car !== job.car) return job.car;
  return step.stops[job.stop] as Place;
}

function beginStep(): void {
  const step = currentStep();
  if (!step) return;
  job.stop = 0;
  job.time = step.type === "drive" && step.time ? step.time * 60 : 0;
  tell(step.text);
  if (step.type === "steal" || step.type === "wreck") {
    clearPlace(step.at.x, step.at.y, 60);
    const runaway = step.type === "wreck";
    const car = addCar(step.at.x, step.at.y, runaway ? 90 : step.angle, runaway ? LIMO_MODEL : step.model, runaway ? RUNAWAY : PARKED);
    if (!runaway && step.model === SPORT_MODEL) car.paint = 0;
    car.keep = true;
    if (runaway) joinStreet(car);
    job.car = car;
  } else if (step.type === "kill") {
    job.gang = [];
    for (let k = 0; k < step.count; k++) {
      const a = (360 / step.count) * k + 20;
      const p = addPerson(step.at.x + sin(a) * 46, step.at.y - cos(a) * (step.count > 3 ? 14 : 46), GANG);
      p.health = 4;
      job.gang.push(p);
    }
  }
}

export function startJob(): void {
  const now = currentJob();
  if (!now) return;
  job.active = true;
  job.step = 0;
  // Each job starts in good health.
  player.health = MAX_HEALTH;
  const first = now.steps[0] as Step;
  if (first.type === "kill") giveWeapon(first.weapon, first.ammo);
  beginStep();
}

function releaseCar(): void {
  if (job.car) job.car.keep = false;
  job.car = null;
}

export function failJob(reason: string): void {
  if (!job.active) return;
  job.active = false;
  releaseCar();
  for (const p of job.gang) p.gone = true;
  job.gang = [];
  job.ring = 240;
  if (reason) {
    banner("JOB FAILED", reason, "bad-news");
    playSound("fail");
    tell("ANSWER THE PHONE AGAIN FOR ANOTHER TRY");
  }
}

function nextStep(): void {
  const now = currentJob() as Job;
  const step = currentStep() as Step;
  if ((step.type === "steal" || step.type === "drive") && step.heat) {
    game.heat = Math.max(game.heat, step.heat);
    game.quiet = 0;
  }
  job.step++;
  if (job.step < now.steps.length) {
    if (step.type !== "steal") releaseCar();
    playSound("step");
    beginStep();
    const following = currentStep();
    if (following?.type === "drive" && step.type === "wreck") {
      game.heat = Math.max(game.heat, following.heat ?? 0);
      game.quiet = 0;
    }
    return;
  }
  // The job is done.
  const last = job.car;
  releaseCar();
  if (last && player.car === last && getOut()) last.gone = true;
  job.active = false;
  job.gang = [];
  job.ring = 150;
  const paid = earn(now.reward);
  game.job++;
  if (game.job >= JOBS.length) {
    setMode("won");
    return;
  }
  game.bonus++;
  banner("JOB DONE", `+${paid}   BONUS X${game.bonus}`, "good-news");
  playSound("done");
  tell("ANOTHER PHONE IS RINGING: FOLLOW THE ARROW");
}

export function updateJobs(): void {
  updateShops();
  updateCrates();
  const now = currentJob();
  if (!now) return;
  const step = currentStep();
  if (!step) {
    if (job.ring > 0) {
      job.ring--;
      return;
    }
    const phone = PHONES[now.phone] as Place;
    const near = dist(player.x, player.y, phone.x, phone.y);
    if (near < 240 && game.tick % 90 === 0) playSound("ring", { volume: 100 - near / 4, pan: (phone.x - player.x) / 3 });
    if (!player.car && near < 20) setMode("brief");
    return;
  }
  if (step.type === "drive" && step.time) {
    job.time--;
    if (job.time <= 600 && job.time % 60 === 0) playSound("tick");
    if (job.time <= 0) {
      failJob("TIME IS UP");
      return;
    }
  }
  const car = job.car;
  if (step.type === "wreck") {
    if (!car || car.gone || car.role === WRECK) nextStep();
    return;
  }
  if (car && (car.gone || car.role === WRECK)) {
    failJob("THE CAR IS LOST");
    return;
  }
  if (step.type === "steal") {
    if (player.car === car) nextStep();
  } else if (step.type === "kill") {
    if (job.gang.every((p) => p.gone)) nextStep();
  } else if (step.type === "hide") {
    if (badges() === 0) nextStep();
  } else {
    const place = step.stops[job.stop] as Place;
    const reach = step.race ? 44 : 26;
    const ready = player.car ? (job.car ? player.car === job.car : true) && (step.race || speedOf(player.car) < 0.9) : step.foot === true;
    if (ready && dist(player.x, player.y, place.x, place.y) < reach) {
      job.stop++;
      if (job.stop >= step.stops.length) {
        nextStep();
      } else {
        playSound("step");
        popup(`${job.stop}/${step.stops.length}`, player.x, player.y);
        tell(step.race ? "NEXT CROSSING!" : "GOT IT! NEXT SHOP!");
      }
    }
  }
}

// ---- Shops ----

function updateShops(): void {
  if (job.shopRest > 0) job.shopRest--;
  const car = player.car;
  if (!car || job.shopRest > 0 || speedOf(car) > 0.6 || car.burn > 0) return;
  if (dist(car.x, car.y, SPRAY_SHOP.x, SPRAY_SHOP.y) < 22) {
    const m = modelOf(car);
    const cost = Math.min(game.money, 100);
    game.money -= cost;
    car.health = m.health;
    car.paint = (car.paint + 1) % m.paints.length;
    game.heat = 0;
    job.shopRest = 600;
    playSound("spray");
    banner("NEW PAINT", cost > 0 ? `THE POLICE LOST YOU   -${cost}` : "THE FIRST ONE IS FREE", "new-paint");
  } else if (dist(car.x, car.y, GARAGE.x, GARAGE.y) < 22 && car !== job.car) {
    const m = modelOf(car);
    if (!getOut()) return;
    car.gone = true;
    job.shopRest = 300;
    const paid = earn(m.price * Math.max(0.2, car.health / m.health));
    playSound("cash");
    banner("SOLD", `${m.name}   +${paid}`, "good-news");
  }
}

// ---- Crates ----

type CrateKind = "gun" | "machine" | "health" | "bribe";
interface Crate extends Place {
  kind: CrateKind;
  /** Frames before it comes back. */
  rest: number;
}
const crates: Crate[] = [];
const pack = (kind: CrateKind, places: readonly Place[]): void => {
  for (const place of places) crates.push({ kind, ...place, rest: 0 });
};
pack("gun", GUNS);
pack("machine", MACHINE_GUNS);
pack("health", FIRST_AID);
pack("bribe", BRIBES);
const CONTENTS: Record<CrateKind, string> = { gun: "PISTOL +30", machine: "MACHINE GUN +80", health: "HEALTH", bribe: "POLICE BRIBED" };

function updateCrates(): void {
  for (const crate of crates) {
    if (crate.rest > 0) {
      crate.rest--;
      continue;
    }
    if (player.car || dist(crate.x, crate.y, player.x, player.y) > 15) continue;
    // What would be useless now stays there.
    if (crate.kind === "health" && player.health >= MAX_HEALTH) continue;
    if (crate.kind === "bribe" && badges() === 0) continue;
    if (crate.kind === "gun") giveWeapon(PISTOL, 30);
    if (crate.kind === "machine") giveWeapon(SMG, 80);
    if (crate.kind === "health") player.health = MAX_HEALTH;
    if (crate.kind === "bribe") game.heat = 0;
    crate.rest = 3000;
    playSound("crate");
    popup(CONTENTS[crate.kind], crate.x, crate.y);
  }
}

// ---- Pictures ----

export function drawPlaces(): void {
  const pulse = 1 + Math.sin(game.tick / 9) * 0.12;
  const target = game.mode === "title" ? null : objective();
  const step = currentStep();
  PHONES.forEach((phone, k) => {
    const rings = !job.active && job.ring === 0 && currentJob()?.phone === k;
    if (rings) show("marker", phone.x, phone.y, { zoom: pulse * 0.8 });
    const colors = rings && game.tick % 20 < 10 ? "ringing" : undefined;
    show("phone", phone.x, phone.y, { angle: rings ? Math.sin(game.tick) * 6 : 0, colors });
  });
  for (const shop of [SPRAY_SHOP, GARAGE]) show("marker", shop.x, shop.y, { angle: game.tick, zoom: 0.7 });
  if (target && step && step.type !== "kill" && step.type !== "wreck") {
    show("marker", target.x, target.y, { zoom: pulse * (step.type === "drive" && step.race ? 1.9 : 1.1) });
  }
  const sailed = game.mode === "won" ? (game.modeTime * game.modeTime) / 400 : 0;
  show("boat", BOAT.x + 20 + sailed, BOAT.y + 78 + Math.sin(game.tick / 30) * 2, { angle: 90, zoom: 1.5 });
  for (const crate of crates) {
    if (crate.rest === 0) show(`crate.${crate.kind}`, crate.x, crate.y, { angle: Math.sin(game.tick / 15) * 12 });
  }
}

/** The arrow that turns around the player and shows the way. */
export function drawArrow(): void {
  const target = objective();
  if (!target || (!job.active && job.ring > 0)) return;
  const d = dist(player.x, player.y, target.x, target.y);
  if (d < 46) return;
  const a = heading(target.x - player.x, target.y - player.y);
  const reach = 27 + Math.sin(game.tick / 7) * 2;
  show("arrow", player.x + sin(a) * reach, player.y - cos(a) * reach, { angle: a });
}

