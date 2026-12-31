//! The flight: the player, the enemies, the shots, and every cube thrown by an explosion.

use crate::models::{self, Basis, Material, Model, Painter, Vec3, View, basis};
use crate::terrain::{self, CENTER, Terrain, smoothstep};
use crate::waves::{STAGES, Wave};
use crate::{images, voxel};
use cart_sdk::{Origin, SoundOptions, SpriteOptions, draw_to, image, play_music, play_music_once, play_sound, sprite_with, stop_music};
use std::cell::Cell;

/// Units flown on each frame.
const SPEED: f32 = 0.9;
/// The camera stays this far behind the player.
const BEHIND: f32 = 30.0;
const SIDE_LIMIT: f32 = 46.0;
const CEILING: f32 = 60.0;
const APPEARS_AT: f32 = 215.0;
/// How far the player's shots go. Explosions stay close enough to be seen well.
const RANGE: f32 = 98.0;
pub const MAX_SHIELD: i32 = 6;
const MAX_BOMBS: i32 = 5;
const MAX_POWER: i32 = 3;
const MAX_CUBES: usize = 340;
/// Every `CHAIN_STEP` enemies destroyed without being hit, points are multiplied by one more.
const CHAIN_STEP: i32 = 6;

thread_local!(static SEED: Cell<u32> = const { Cell::new(1) });

/// The game keeps its own random numbers, so that a flight only depends on its seed and the buttons.
fn random() -> f32 {
    let mut value = SEED.get();
    value ^= value << 13;
    value ^= value >> 17;
    value ^= value << 5;
    SEED.set(value);
    (value >> 8) as f32 / (1 << 24) as f32
}

fn between(low: f32, high: f32) -> f32 {
    low + (high - low) * random()
}

/// Plays a sound where something happens: on its side, and weaker when it is far.
fn sound_at(name: &str, x: f32, away: f32) {
    let volume = (110.0 - away * 0.4).clamp(35.0, 100.0) as i32;
    play_sound(name, SoundOptions { volume: Some(volume), pan: Some(((x - CENTER) * 1.3).clamp(-80.0, 80.0) as i32), ..Default::default() });
}

#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Input {
    pub left: bool,
    pub right: bool,
    pub up: bool,
    pub down: bool,
    pub fire: bool,
    /// True only on the first frame.
    pub bomb: bool,
}

pub struct Player {
    pub x: f32,
    pub z: f32,
    speed_x: f32,
    speed_z: f32,
    pub shield: i32,
    pub bombs: i32,
    pub power: i32,
    reload: i32,
    /// Frames during which nothing can hurt it.
    pub safe: i32,
}

#[derive(Clone, Copy, PartialEq)]
pub enum Kind {
    Drone,
    Fighter,
    Turret,
    Mine,
    Bomber,
    Boss,
}

pub struct Enemy {
    id: u32,
    pub kind: Kind,
    pub x: f32,
    pub z: f32,
    pub d: f32,
    /// Middle of its path, and its place in the formation.
    base_x: f32,
    base_z: f32,
    phase: f32,
    age: i32,
    pub health: i32,
    model: Model,
    turn: Basis,
    flash: i32,
    reload: i32,
}

struct Shot {
    x: f32,
    z: f32,
    d: f32,
    target: Option<u32>,
}

pub struct Star {
    pub x: f32,
    pub z: f32,
    pub d: f32,
    pub speed_x: f32,
    pub speed_z: f32,
    pub speed_d: f32,
}

#[derive(Clone, Copy, PartialEq)]
pub enum Gift {
    Repair,
    Power,
    Bomb,
}

pub struct Pickup {
    gift: Gift,
    pub x: f32,
    pub z: f32,
    pub d: f32,
}

/// A cube on its own: a piece of what exploded, or fire.
struct Cube {
    x: f32,
    z: f32,
    d: f32,
    speed: Vec3,
    material: Material,
    size: f32,
    age: f32,
    life: f32,
    spin: f32,
    fire: bool,
}

struct Library {
    player: Model,
    drone: Model,
    fighter: Model,
    turret: Model,
    mine: Model,
    bomber: Model,
    gifts: [Model; 3],
}

#[derive(Clone, Copy, PartialEq)]
pub enum Phase {
    Waves,
    /// The alarm before the boss.
    Warning,
    Boss,
    /// The boss falls apart.
    Collapse,
    Clear,
    /// The player's ship is destroyed.
    Lost,
    Won,
}

pub struct World {
    pub stage: usize,
    pub phase: Phase,
    /// Frames since the phase began.
    pub time: i32,
    pub score: i32,
    pub chain: i32,
    pub kills: i32,
    pub player: Player,
    pub enemies: Vec<Enemy>,
    pub stars: Vec<Star>,
    pub pickups: Vec<Pickup>,
    shots: Vec<Shot>,
    cubes: Vec<Cube>,
    /// Distance flown by the player.
    pub distance: f32,
    next_wave: usize,
    next_id: u32,
    next_gift: usize,
    shake: f32,
    view: View,
    library: Library,
    /// Flying over the ground behind the title, without a fight.
    pub calm: bool,
    pub hurt_flash: i32,
}

fn clean_basis() -> Basis {
    basis(180.0, 0.0, 0.0)
}

impl World {
    pub fn new(stage: usize, seed: u32, calm: bool) -> Self {
        SEED.set(seed.wrapping_mul(2654435761) | 1);
        let mut world = Self {
            stage,
            phase: Phase::Waves,
            time: 0,
            score: 0,
            chain: 0,
            kills: 0,
            player: Player { x: CENTER, z: 34.0, speed_x: 0.0, speed_z: 0.0, shield: MAX_SHIELD, bombs: 2, power: 1 + i32::from(stage > 0), reload: 0, safe: 60 },
            enemies: Vec::new(),
            stars: Vec::new(),
            pickups: Vec::new(),
            shots: Vec::new(),
            cubes: Vec::new(),
            distance: 0.0,
            next_wave: 0,
            next_id: 1,
            next_gift: 0,
            shake: 0.0,
            view: View::default(),
            library: Library {
                player: models::player(),
                drone: models::drone(),
                fighter: models::fighter(),
                turret: models::turret(),
                mine: models::mine(),
                bomber: models::bomber(),
                gifts: ["gift-repair", "gift-power", "gift-bomb"].map(models::gift),
            },
            calm,
            hurt_flash: 0,
        };
        world.view = world.wanted_view();
        world
    }

    fn enter(&mut self, phase: Phase) {
        self.phase = phase;
        self.time = 0;
    }

    pub fn multiplier(&self) -> i32 {
        (1 + self.chain / CHAIN_STEP).min(5)
    }

    pub fn boss(&self) -> Option<&Enemy> {
        self.enemies.iter().find(|enemy| enemy.kind == Kind::Boss)
    }

    pub fn alive(&self) -> bool {
        self.phase != Phase::Lost
    }

    // ---- Movement and rules ----

    pub fn update(&mut self, input: Input, terrain: &mut Terrain) {
        self.time += 1;
        self.distance += SPEED;
        self.hurt_flash -= 1;
        self.shake *= 0.9;
        if self.alive() {
            self.move_player(input);
        }
        if !self.calm {
            self.follow_script(terrain);
        }
        self.move_enemies();
        self.move_shots();
        self.move_stars();
        self.move_pickups();
        self.move_cubes();
        let wanted = self.wanted_view();
        self.view.x += (wanted.x - self.view.x) * 0.16;
        self.view.z += (wanted.z - self.view.z) * 0.12;
        self.view.horizon = wanted.horizon;
        self.view.d = wanted.d;
        terrain.follow(self.view.d);
    }

    fn wanted_view(&self) -> View {
        let d = self.distance - BEHIND;
        let x = CENTER + (self.player.x - CENTER) * 0.8;
        let above_ground = terrain::height(x, d + 6.0).max(terrain::height(x, d + 12.0)) + 7.0;
        View { x, d, z: (self.player.z * 0.72 + 21.0).max(above_ground), horizon: 92.0 }
    }

    fn move_player(&mut self, input: Input) {
        let axis = |minus: bool, plus: bool| f32::from(u8::from(plus)) - f32::from(u8::from(minus));
        let player = &mut self.player;
        player.speed_x = (player.speed_x + axis(input.left, input.right) * 0.24) * 0.85;
        player.speed_z = (player.speed_z + axis(input.down, input.up) * 0.2) * 0.85;
        player.x = (player.x + player.speed_x).clamp(CENTER - SIDE_LIMIT, CENTER + SIDE_LIMIT);
        player.z = (player.z + player.speed_z).min(CEILING);
        player.safe -= 1;
        player.reload -= 1;
        let (x, z) = (player.x, player.z);

        // The ground pushes the ship up, and hurts.
        let ground = [-4.0, 0.0, 4.0].map(|side| terrain::height(x + side, self.distance + 2.0)).into_iter().fold(0.0, f32::max);
        if z < ground + 2.0 {
            self.player.z = ground + 2.0;
            self.player.speed_z = 0.9;
            if !self.calm && self.player.safe <= 0 {
                self.burst([x, self.distance, ground], 8, 4);
                self.hurt();
            }
        }
        if input.fire && self.player.reload <= 0 {
            self.shoot();
        }
        if input.bomb && self.player.bombs > 0 && matches!(self.phase, Phase::Waves | Phase::Warning | Phase::Boss) {
            self.explode_bomb();
        }
        // The engine leaves sparks.
        if self.time % 3 == 0 {
            let side = if self.time % 2 == 0 { -1.2 } else { 1.2 };
            let speed = [between(-0.05, 0.05), SPEED - 0.75, between(-0.05, 0.05)];
            self.cubes.push(Cube { x: x + side, z: z - 0.6, d: self.distance - 5.0, speed, material: Material::Cyan, size: 0.8, age: 0.0, life: 14.0, spin: 9.0, fire: true });
        }
    }

    fn shoot(&mut self) {
        let Player { x, z, power, .. } = self.player;
        self.player.reload = 8;
        let from: &[(f32, f32)] = match power {
            1 => &[(-2.6, 0.0), (2.6, 0.0)],
            2 => &[(-3.6, 0.0), (3.6, 0.0), (0.0, 1.5)],
            _ => &[(-5.0, 0.0), (5.0, 0.0), (-2.2, 1.0), (2.2, 1.0)],
        };
        let target = self.target().map(|enemy| enemy.id);
        for &(side, up) in from {
            self.shots.push(Shot { x: x + side, z: z + up, d: self.distance + 4.0, target });
        }
        sound_at("shot", x, 0.0);
    }

    /// Shots bend towards the enemy closest to the line of fire.
    fn target(&self) -> Option<&Enemy> {
        let miss = |enemy: &&Enemy| (enemy.x - self.player.x).hypot(enemy.z - self.player.z) + (enemy.d - self.distance) * 0.03;
        let near = self.enemies.iter().filter(|enemy| (12.0..RANGE + 5.0).contains(&(enemy.d - self.distance)));
        near.filter(|enemy| miss(enemy) < 21.0).min_by(|a, b| miss(a).total_cmp(&miss(b)))
    }

    fn explode_bomb(&mut self) {
        self.player.bombs -= 1;
        self.player.safe = self.player.safe.max(50);
        self.shake = 5.0;
        play_sound("blast", SoundOptions::default());
        play_sound("thump", SoundOptions::default());
        for step in 0..64 {
            let (sin, cos) = (step as f32 * std::f32::consts::TAU / 32.0).sin_cos();
            let wide = if step < 32 { 1.5 } else { 0.9 };
            self.cubes.push(Cube {
                x: self.player.x + cos * 4.0,
                z: self.player.z + sin * 4.0,
                d: self.distance + 10.0,
                speed: [cos * wide, SPEED + 2.4, sin * wide],
                material: Material::Cyan,
                size: 4.0,
                age: 0.0,
                life: 55.0,
                spin: 5.0,
                fire: true,
            });
        }
        for star in std::mem::take(&mut self.stars) {
            self.burst([star.x, star.d, star.z], 2, 8);
        }
        for index in 0..self.enemies.len() {
            let enemy = &self.enemies[index];
            if enemy.d - self.distance < 170.0 {
                let damage = if enemy.kind == Kind::Boss { 60 } else { 18 };
                self.damage(index, damage, [0.0, -3.0, 0.0]);
            }
        }
        self.bury();
    }

    fn hurt(&mut self) {
        if self.player.safe > 0 || self.calm || !self.alive() {
            return;
        }
        self.player.shield -= 1;
        self.player.safe = 80;
        self.chain = 0;
        self.shake = 4.0;
        self.hurt_flash = 10;
        play_sound("hurt", SoundOptions::default());
        if self.player.shield <= 0 {
            let place = [self.player.x, self.distance, self.player.z];
            let cubes = self.library.player.cubes(&basis(0.0, 0.0, 0.0));
            self.shatter(&cubes, place, self.library.player.unit, 200, 0.75, SPEED * 0.9);
            self.burst(place, 30, 9);
            play_sound("blast", SoundOptions::default());
            play_sound("crumble", SoundOptions::default());
            self.shake = 8.0;
            play_music_once("over");
            self.enter(Phase::Lost);
        }
    }

    // ---- Script of a stage ----

    fn follow_script(&mut self, terrain: &mut Terrain) {
        let stage = &STAGES[self.stage];
        match self.phase {
            Phase::Waves => {
                if let Some(&(second, wave)) = stage.waves.get(self.next_wave) {
                    if self.time as f32 >= second * 60.0 {
                        self.next_wave += 1;
                        self.send(wave);
                    }
                } else if self.enemies.is_empty() {
                    self.enter(Phase::Warning);
                    stop_music();
                }
            }
            Phase::Warning => {
                if self.time % 50 == 1 && self.time < 140 {
                    play_sound("alarm", SoundOptions::default());
                }
                if self.time == 150 {
                    play_music("boss");
                    self.add(Kind::Boss, CENTER, 44.0, 0.0, 260.0);
                    self.enter(Phase::Boss);
                }
            }
            Phase::Collapse => self.collapse(),
            Phase::Clear => {
                if self.time == 1 {
                    play_music_once(if self.stage + 1 == STAGES.len() { "victory" } else { "clear" });
                    self.score += self.player.shield * 500;
                }
                if self.time == 60 && self.stage + 1 < STAGES.len() {
                    terrain.set_biome(self.stage + 1);
                }
                if self.time == 270 {
                    if self.stage + 1 == STAGES.len() {
                        self.enter(Phase::Won);
                    } else {
                        self.stage += 1;
                        self.player.shield = (self.player.shield + 2).min(MAX_SHIELD);
                        self.next_wave = 0;
                        play_music("flight");
                        self.enter(Phase::Waves);
                    }
                }
            }
            Phase::Boss | Phase::Lost | Phase::Won => {}
        }
    }

    fn add(&mut self, kind: Kind, x: f32, z: f32, phase: f32, away: f32) {
        let library = &self.library;
        let (model, health) = match kind {
            Kind::Drone => (library.drone.clone(), 1),
            Kind::Fighter => (library.fighter.clone(), 5 + self.stage as i32),
            Kind::Turret => (library.turret.clone(), 5 + self.stage as i32),
            Kind::Mine => (library.mine.clone(), 3),
            Kind::Bomber => (library.bomber.clone(), 20 + 6 * self.stage as i32),
            Kind::Boss => (models::boss(self.stage), STAGES[self.stage].boss_health),
        };
        let reload = (STAGES[self.stage].patience as f32 * between(0.5, 1.1)) as i32;
        let d = self.distance + away;
        self.enemies.push(Enemy { id: self.next_id, kind, x, z, d, base_x: x, base_z: z, phase, age: 0, health, model, turn: clean_basis(), flash: -9, reload });
        self.next_id += 1;
    }

    fn send(&mut self, wave: Wave) {
        let side = between(-22.0, 22.0);
        let up = between(30.0, 46.0);
        match wave {
            Wave::Vee(count) => {
                for index in 0..count {
                    let rank = (index + 1) / 2;
                    let x = side + rank as f32 * if index % 2 == 0 { 15.0 } else { -15.0 };
                    self.add(Kind::Drone, CENTER + x * 0.9, up, 0.0, APPEARS_AT + rank as f32 * 14.0);
                }
            }
            Wave::Line(count) => {
                for index in 0..count {
                    let x = (index as f32 - (count - 1) as f32 / 2.0) * 24.0;
                    self.add(Kind::Drone, CENTER + x, up, index as f32 * 0.8, APPEARS_AT);
                }
            }
            Wave::Snake(count) => {
                for index in 0..count {
                    self.add(Kind::Drone, CENTER + side * 0.5, up, index as f32 * 0.5 + 3.0, APPEARS_AT + index as f32 * 20.0);
                }
            }
            Wave::Fighters(count) => {
                for index in 0..count {
                    let x = (index as f32 - (count - 1) as f32 / 2.0) * 30.0;
                    self.add(Kind::Fighter, CENTER + x, up + (index % 2) as f32 * 9.0, index as f32 * 1.7, APPEARS_AT + index as f32 * 12.0);
                }
            }
            Wave::Turrets(count) => {
                for index in 0..count {
                    let x = (index as f32 - (count - 1) as f32 / 2.0) * 26.0 + between(-6.0, 6.0);
                    self.add(Kind::Turret, CENTER + x, 0.0, 0.0, APPEARS_AT + (index % 2) as f32 * 40.0);
                }
            }
            Wave::Mines(count) => {
                for index in 0..count {
                    self.add(Kind::Mine, CENTER + between(-40.0, 40.0), between(24.0, 54.0), index as f32, APPEARS_AT + index as f32 * 22.0);
                }
            }
            Wave::Bomber => self.add(Kind::Bomber, CENTER + side * 0.6, 42.0, 0.0, APPEARS_AT),
        }
    }

    // ---- Enemies ----

    fn move_enemies(&mut self) {
        let mut fired: Vec<(Vec3, f32, f32)> = Vec::new();
        let mut calls = 0;
        let (px, pz) = (self.player.x, self.player.z);
        let stage = &STAGES[self.stage];
        let mut crashed = Vec::new();
        for (index, enemy) in self.enemies.iter_mut().enumerate() {
            enemy.age += 1;
            enemy.flash -= 1;
            enemy.reload -= 1;
            let away = enemy.d - self.distance;
            let age = enemy.age as f32;
            let before = (enemy.x, enemy.z);
            let mut ready = enemy.reload <= 0 && (45.0..175.0).contains(&away);
            let mut spin = None;
            match enemy.kind {
                Kind::Drone => {
                    enemy.d += SPEED - 1.7;
                    let wave = age * 0.035 - enemy.phase;
                    let wide = if enemy.phase == 0.0 { 5.0 } else { 20.0 };
                    enemy.x = enemy.base_x + wave.sin() * wide;
                    enemy.z = enemy.base_z + (wave * 1.3).cos() * wide * 0.35;
                    // The first drones only fly by.
                    ready &= self.stage > 0 && enemy.id % 2 == 0;
                }
                Kind::Fighter => {
                    // Comes close, stays there for a while, then dives past the player.
                    let stays = enemy.age < 420;
                    enemy.d += SPEED + if !stays { -2.4 } else { -((away - 70.0) * 0.03).clamp(-0.4, 1.7) };
                    if stays {
                        enemy.x = enemy.base_x + (age * 0.022 + enemy.phase).sin() * 24.0;
                        enemy.z = enemy.base_z + (age * 0.031 + enemy.phase).sin() * 9.0;
                    } else {
                        enemy.z += 0.22;
                        ready = false;
                    }
                }
                Kind::Turret => enemy.z = terrain::height(enemy.x, enemy.d) + 6.9,
                Kind::Mine => {
                    enemy.d += SPEED - 1.4;
                    enemy.z = enemy.base_z + (age * 0.03 + enemy.phase).sin() * 3.0;
                    ready = false;
                    spin = Some(basis(age * 1.7, age * 1.1, 0.0));
                }
                Kind::Bomber => {
                    enemy.d += SPEED - if away > 90.0 { 1.6 } else { 0.22 };
                    enemy.x = enemy.base_x + (age * 0.012).sin() * 20.0;
                }
                Kind::Boss => {
                    enemy.d += SPEED - ((away - 88.0) * 0.03).clamp(-0.5, 1.6);
                    enemy.x = CENTER + (age * 0.013).sin() * 32.0;
                    enemy.z = 46.0 + (age * 0.021).sin() * 11.0;
                }
            }
            // Nothing but turrets goes through the ground.
            if enemy.kind != Kind::Turret {
                let margin = enemy.model.size[2] as f32 * enemy.model.unit * 0.5 + 1.0;
                enemy.z = enemy.z.max(terrain::height(enemy.x, enemy.d) + margin);
            }
            let (moved_x, moved_z) = (enemy.x - before.0, enemy.z - before.1);
            enemy.turn = spin.unwrap_or_else(|| match enemy.kind {
                Kind::Turret => {
                    let aim = ((enemy.x - px) / away.max(20.0)).atan().to_degrees();
                    basis(180.0 + aim, 0.0, 0.0)
                }
                Kind::Boss => basis(180.0 + (age * 0.017).sin() * 24.0, -6.0 + (age * 0.011).sin() * 7.0, -moved_x * 14.0),
                _ => basis(180.0 - moved_x * 14.0, (moved_z * 20.0).clamp(-30.0, 30.0) - 5.0, (-moved_x * 38.0).clamp(-50.0, 50.0)),
            });

            if enemy.kind == Kind::Boss {
                // Three attacks in turn, faster when it is badly hurt.
                let hurry = enemy.health * 5 < stage.boss_health * 2;
                let clock = enemy.age % 720;
                let rhythm = (if hurry { 30 } else { 44 }) - self.stage as i32 * 4;
                if self.phase == Phase::Boss && away < 130.0 {
                    let from = [enemy.x, enemy.d - 12.0, enemy.z];
                    if clock < 260 && clock % rhythm == 0 {
                        for side in [-1.0, 0.0, 1.0] {
                            fired.push((from, px + side * 13.0, pz));
                        }
                    } else if (300..520).contains(&clock) && clock % (rhythm * 2) == 0 {
                        // A ring around the player: staying in the middle is safe, moving is not.
                        for step in 0..8 {
                            let (sin, cos) = (step as f32 * std::f32::consts::FRAC_PI_4 + clock as f32).sin_cos();
                            fired.push((from, px + cos * 13.0, pz + sin * 10.0));
                        }
                        fired.push((from, px + between(-3.0, 3.0), pz + 2.0));
                    } else if clock == 560 {
                        calls = 2 + self.stage as i32;
                    }
                }
            } else if ready {
                enemy.reload = (stage.patience as f32 * between(0.8, 1.3)) as i32;
                let from = [enemy.x, enemy.d - 5.0, enemy.z];
                if enemy.kind == Kind::Bomber {
                    fired.push((from, px - 11.0, pz));
                    fired.push((from, px + 11.0, pz));
                }
                fired.push((from, px + between(-4.0, 4.0), pz + between(-3.0, 3.0)));
            }
            let touch = enemy.model.size;
            let near = |gap: f32, axis: usize, own: f32| gap.abs() < touch[axis] as f32 * enemy.model.unit * 0.33 + own;
            if self.phase != Phase::Lost && near(away, 1, 2.0) && near(enemy.x - px, 0, 3.0) && near(enemy.z - pz, 2, 1.4) {
                crashed.push(index);
            }
        }
        let mut heard = false;
        for ([x, d, z], to_x, to_z) in fired {
            let frames = ((d - self.distance) / stage.shot_speed).max(1.0);
            // Shots fired together are heard once.
            if !heard {
                sound_at("zap", x, d - self.distance);
                heard = true;
            }
            self.stars.push(Star { x, z, d, speed_x: (to_x - x) / frames, speed_z: (to_z - z) / frames, speed_d: SPEED - stage.shot_speed });
        }
        for index in crashed {
            self.hurt();
            if self.enemies[index].kind != Kind::Boss {
                self.damage(index, 99, [0.0, -2.0, 0.0]);
            }
        }
        if calls > 0 {
            self.send(Wave::Line(calls));
        }
        self.bury();
        let limit = self.distance - BEHIND;
        self.enemies.retain(|enemy| enemy.d > limit);
    }

    /// Hits an enemy at a point given from its center: cubes fly off it.
    fn damage(&mut self, index: usize, amount: i32, at: Vec3) {
        let enemy = &mut self.enemies[index];
        if enemy.health <= 0 {
            return;
        }
        enemy.health -= amount;
        // Under constant fire, the flash blinks instead of staying.
        if enemy.flash < -5 {
            enemy.flash = 3;
        }
        let place = [enemy.x, enemy.d, enemy.z];
        let unit = enemy.model.unit;
        let away = enemy.d - self.distance;
        if enemy.health > 0 {
            let count = if enemy.kind == Kind::Boss { (amount * 3 / 2).min(40) } else { 2 };
            let turn = enemy.turn;
            let chips = enemy.model.chip(count as usize, at, &turn);
            let shown = chips.len().min(14);
            self.shatter(&chips, place, unit, shown, 0.5, SPEED * 0.6);
            sound_at("hit", place[0], away);
        }
    }

    /// Turns the destroyed enemies into cubes.
    fn bury(&mut self) {
        let mut index = 0;
        let mut heard = 0;
        while index < self.enemies.len() {
            let enemy = &self.enemies[index];
            if enemy.health > 0 || (enemy.kind == Kind::Boss && self.phase != Phase::Boss) {
                index += 1;
                continue;
            }
            let place = [enemy.x, enemy.d, enemy.z];
            let points = match enemy.kind {
                Kind::Drone => 100,
                Kind::Mine => 50,
                Kind::Turret => 200,
                Kind::Fighter => 300,
                Kind::Bomber => 800,
                Kind::Boss => 5000,
            };
            self.score += points * self.multiplier();
            if enemy.kind == Kind::Boss {
                self.stars.clear();
                stop_music();
                self.enter(Phase::Collapse);
                continue;
            }
            self.chain += 1;
            self.kills += 1;
            let enemy = self.enemies.remove(index);
            let cubes = enemy.model.cubes(&enemy.turn);
            let big = enemy.kind == Kind::Bomber;
            self.shatter(&cubes, place, enemy.model.unit, if big { 130 } else { 62 }, if big { 1.0 } else { 0.8 }, SPEED * 0.75);
            self.burst(place, if big { 26 } else { 12 }, if big { 10 } else { 6 });
            let away = place[1] - self.distance;
            // A bomb destroys many enemies at once: two explosions are enough for the ears.
            if heard < 2 {
                sound_at("boom", place[0], away);
                sound_at("crumble", place[0], away);
                heard += 1;
            }
            self.shake = self.shake.max(if big { 4.0 } else { 1.2 });
            if big || self.kills % 14 == 0 {
                // What the player needs most comes first.
                let gift = if self.player.shield <= 3 {
                    Gift::Repair
                } else if self.player.power < MAX_POWER && self.next_gift % 2 == 0 {
                    Gift::Power
                } else if self.player.bombs < 2 || self.player.shield == MAX_SHIELD {
                    Gift::Bomb
                } else {
                    Gift::Repair
                };
                self.next_gift += 1;
                self.pickups.push(Pickup { gift, x: place[0], z: place[2], d: place[1] });
            }
        }
    }

    /// The end of a boss: explosions all over it, then everything flies apart.
    fn collapse(&mut self) {
        let Some(index) = self.enemies.iter().position(|enemy| enemy.kind == Kind::Boss) else {
            if self.time > 110 {
                self.enter(Phase::Clear);
            }
            return;
        };
        let boss = &mut self.enemies[index];
        let place = [boss.x, boss.d, boss.z];
        let unit = boss.model.unit;
        if self.time < 100 {
            if self.time % 9 == 0 {
                let at = [between(-16.0, 16.0), -9.0, between(-8.0, 8.0)];
                let turn = boss.turn;
                let chips = boss.model.chip(26, at, &turn);
                boss.flash = 3;
                self.shatter(&chips, place, unit, 22, 0.8, SPEED * 0.6);
                self.burst([place[0] + at[0], place[1] + at[1], place[2] + at[2]], 9, 7);
                self.shake = 3.0;
                sound_at("boom", place[0] + at[0] * 3.0, 40.0);
            }
        } else {
            let boss = self.enemies.remove(index);
            let cubes = boss.model.cubes(&boss.turn);
            self.shatter(&cubes, place, unit * 1.25, 270, 1.7, SPEED * 0.55);
            self.burst(place, 45, 16);
            self.shake = 9.0;
            play_sound("blast", SoundOptions::default());
            play_sound("thump", SoundOptions::default());
            play_sound("crumble", SoundOptions::default());
            // What is left of its escort goes with it.
            for enemy in &mut self.enemies {
                enemy.health = 0;
            }
            self.bury();
            self.time = 0;
        }
    }

    // ---- Shots, stars and gifts ----

    fn move_shots(&mut self) {
        let mut hits = Vec::new();
        let enemies = &self.enemies;
        let limit = self.distance + RANGE;
        self.shots.retain_mut(|shot| {
            const FAST: f32 = 5.4;
            if let Some(target) = shot.target.and_then(|id| enemies.iter().find(|enemy| enemy.id == id)) {
                let frames = ((target.d - shot.d) / FAST).max(1.0);
                shot.x += ((target.x - shot.x) / frames).clamp(-0.85, 0.85);
                shot.z += ((target.z - shot.z) / frames).clamp(-0.85, 0.85);
            }
            let before = shot.d;
            shot.d += FAST;
            let reached = enemies.iter().position(|enemy| {
                let half = |axis: usize, more: f32| enemy.model.size[axis] as f32 * enemy.model.unit * 0.5 + more;
                enemy.health > 0
                    && before < enemy.d + half(1, 0.0)
                    && shot.d + 1.0 > enemy.d - half(1, 0.0)
                    && (shot.x - enemy.x).abs() < half(0, 1.0)
                    && (shot.z - enemy.z).abs() < half(2, 1.6)
            });
            if let Some(index) = reached {
                let enemy = &enemies[index];
                hits.push((index, [shot.x - enemy.x, enemy.model.size[1] as f32 * enemy.model.unit * -0.5, shot.z - enemy.z]));
                return false;
            }
            shot.d < limit && shot.z > terrain::height(shot.x, shot.d)
        });
        for (index, at) in hits {
            self.damage(index, 1, at);
        }
        self.bury();
    }

    fn move_stars(&mut self) {
        let (px, pz, pd) = (self.player.x, self.player.z, self.distance);
        let mut touched = false;
        self.stars.retain_mut(|star| {
            let before = star.d - pd;
            star.d += star.speed_d;
            star.x += star.speed_x;
            star.z += star.speed_z;
            let after = star.d - pd;
            if before > -2.5 && after < 2.5 && (star.x - px).abs() < 4.4 && (star.z - pz).abs() < 2.7 {
                touched = true;
                return false;
            }
            after > -BEHIND && star.z > terrain::height(star.x, star.d) - 1.0
        });
        if touched {
            self.hurt();
        }
    }

    fn move_pickups(&mut self) {
        let (px, pz, pd) = (self.player.x, self.player.z, self.distance);
        let alive = self.alive();
        let mut taken = None;
        self.pickups.retain_mut(|pickup| {
            pickup.d += SPEED - 0.8;
            // Gifts come to the player when they are close enough.
            let away = pickup.d - pd;
            pickup.z += ((if away < 80.0 { pz } else { 36.0 }) - pickup.z) * 0.012;
            if alive && away < 60.0 && (pickup.x - px).hypot(pickup.z - pz) < 22.0 {
                pickup.x += (px - pickup.x) * 0.07;
                pickup.z += (pz - pickup.z) * 0.07;
            }
            pickup.z = pickup.z.max(terrain::height(pickup.x, pickup.d) + 5.0);
            if alive && away.abs() < 4.0 && (pickup.x - px).abs() < 10.0 && (pickup.z - pz).abs() < 9.0 {
                taken = Some(pickup.gift);
                return false;
            }
            away > -BEHIND
        });
        if let Some(gift) = taken {
            play_sound("pickup", SoundOptions::default());
            self.score += 250;
            let player = &mut self.player;
            match gift {
                Gift::Repair => player.shield = (player.shield + 2).min(MAX_SHIELD),
                Gift::Power => player.power = (player.power + 1).min(MAX_POWER),
                Gift::Bomb => player.bombs = (player.bombs + 1).min(MAX_BOMBS),
            }
            for _ in 0..12 {
                let speed = [between(-0.5, 0.5), SPEED + between(-0.2, 0.2), between(-0.4, 0.5)];
                let material = [Material::Green, Material::Cyan, Material::Orange][gift as usize];
                self.cubes.push(Cube { x: px, z: pz, d: pd, speed, material, size: 1.0, age: 0.0, life: 34.0, spin: 7.0, fire: false });
            }
        }
    }

    // ---- Cubes ----

    /// Throws the cubes of a model in all directions, from where they were in the model.
    fn shatter(&mut self, cubes: &[(Material, Vec3)], [x, d, z]: Vec3, size: f32, count: usize, force: f32, forward: f32) {
        let count = count.min(cubes.len());
        for step in 0..count {
            let (material, from) = cubes[step * cubes.len() / count];
            let far = from.iter().map(|value| value * value).sum::<f32>().sqrt().max(1.0);
            let push = force * between(0.35, 1.1);
            let speed = [
                from[0] / far * push + between(-0.18, 0.18),
                forward + from[1] / far * push * 0.8 + between(-0.25, 0.15),
                from[2] / far * push + between(0.05, 0.5) * force,
            ];
            let life = between(60.0, 115.0);
            let spin = between(-9.0, 9.0);
            self.cubes.push(Cube { x: x + from[0], z: z + from[2], d: d + from[1], speed, material, size, age: 0.0, life, spin, fire: false });
        }
    }

    /// A ball of fire, made of cubes too.
    fn burst(&mut self, [x, d, z]: Vec3, count: i32, size: i32) {
        let size = size as f32;
        for _ in 0..count {
            let speed = [between(-0.08, 0.08) * size, SPEED * 0.8 + between(-0.05, 0.05) * size, between(-0.06, 0.09) * size];
            let life = between(16.0, 36.0);
            self.cubes.push(Cube { x, z, d, speed, material: Material::White, size: size * between(0.4, 0.8), age: 0.0, life, spin: between(-6.0, 6.0), fire: true });
        }
    }

    fn move_cubes(&mut self) {
        let behind = self.distance - BEHIND;
        self.cubes.retain_mut(|cube| {
            cube.age += 1.0;
            cube.x += cube.speed[0];
            cube.d += cube.speed[1];
            cube.z += cube.speed[2];
            if cube.fire {
                cube.speed[0] *= 0.94;
                cube.speed[2] *= 0.94;
            } else {
                cube.speed[2] -= 0.022;
                let floor = terrain::height(cube.x, cube.d) + cube.size * 0.5;
                if cube.z < floor {
                    // Bounces, and loses speed. Against the side of a cliff, it turns back.
                    if floor - cube.z > 6.0 {
                        cube.speed[0] *= -0.5;
                        cube.speed[1] *= 0.4;
                        cube.x += cube.speed[0] * 2.0;
                    } else {
                        cube.z = floor;
                        cube.speed = [cube.speed[0] * 0.7, cube.speed[1] * 0.7, cube.speed[2].abs() * 0.45];
                        cube.spin *= 0.6;
                    }
                }
            }
            cube.age < cube.life && cube.d > behind + 6.0
        });
        // The oldest ones give way.
        if self.cubes.len() > MAX_CUBES {
            self.cubes.drain(..self.cubes.len() - MAX_CUBES);
        }
    }

    pub fn cube_count(&self) -> usize {
        self.cubes.len()
    }

    // ---- Picture ----

    /// True when no hill stands between the camera and a point.
    fn seen(&self, view: &View, [x, d, z]: Vec3) -> bool {
        (1..=6).all(|step| {
            let part = 0.3 + step as f32 * 0.7 / 6.5;
            let at = |from: f32, to: f32| from + (to - from) * part;
            at(view.z, z) + 1.0 > terrain::height(at(view.x, x), at(view.d, d))
        })
    }

    pub fn draw(&self, painter: &mut Painter) {
        let mut view = self.view;
        view.x += (self.time as f32 * 2.1).sin() * self.shake * 0.35;
        view.horizon += ((self.time as f32 * 2.7).sin() * self.shake).round();
        draw_to(1);
        cart_sdk::clear(0);
        voxel::draw(view.x, terrain::map_y(view.d), view.z, 0.0, view.horizon, terrain::VIEW);
        self.draw_clouds(&view);

        /// What can be shown, from the farthest to the closest.
        enum Item<'a> {
            Enemy(&'a Enemy),
            Cube(&'a Cube),
            Star(&'a Star),
            Shot(&'a Shot),
            Pickup(&'a Pickup),
            Player,
        }
        let mut items: Vec<(f32, Item)> = Vec::new();
        items.extend(self.enemies.iter().filter(|enemy| self.seen(&view, [enemy.x, enemy.d, enemy.z + 3.0])).map(|enemy| (enemy.d, Item::Enemy(enemy))));
        items.extend(self.cubes.iter().filter(|cube| self.seen(&view, [cube.x, cube.d, cube.z])).map(|cube| (cube.d, Item::Cube(cube))));
        items.extend(self.stars.iter().map(|star| (star.d, Item::Star(star))));
        items.extend(self.shots.iter().map(|shot| (shot.d, Item::Shot(shot))));
        items.extend(self.pickups.iter().map(|pickup| (pickup.d, Item::Pickup(pickup))));
        if self.alive() {
            items.push((self.distance, Item::Player));
        }
        items.sort_by(|a, b| b.0.total_cmp(&a.0));

        // Shadows lie on the ground, under everything else.
        for enemy in &self.enemies {
            if enemy.kind != Kind::Turret {
                self.shadow(&view, enemy.x, enemy.d, enemy.model.size[0] as f32 * enemy.model.unit);
            }
        }
        if self.alive() {
            self.shadow(&view, self.player.x, self.distance, 11.0);
        }

        let mut image = images::ENEMIES;
        for (_, item) in items {
            match item {
                Item::Enemy(enemy) => {
                    painter.show(image, &enemy.model, &enemy.turn, &view, [enemy.x, enemy.d, enemy.z], enemy.flash > 0);
                    image += 1;
                }
                Item::Cube(cube) => draw_cube(&view, cube),
                Item::Star(star) => {
                    if let Some(spot) = view.place(star.x, star.d, star.z) {
                        images::star(self.time / 3 + star.x as i32, spot.x, spot.y, spot.scale);
                    }
                }
                Item::Shot(shot) => {
                    for step in 0..3 {
                        if let Some(spot) = view.place(shot.x, shot.d - step as f32 * 2.2, shot.z) {
                            images::cube(if step == 0 { Material::Yellow } else { Material::Orange }, 0, spot.x, spot.y, 1.3 * spot.scale);
                        }
                    }
                }
                Item::Pickup(pickup) => {
                    let turn = basis((self.time as f32 * 0.07).sin() * 50.0, 0.0, 0.0);
                    painter.show(image, &self.library.gifts[pickup.gift as usize], &turn, &view, [pickup.x, pickup.d, pickup.z], self.time % 32 < 3);
                    image += 1;
                }
                Item::Player => self.draw_player(painter, &view),
            }
        }
        if self.alive() && !self.calm && !matches!(self.phase, Phase::Clear | Phase::Won) {
            let (locked, place, half) = match self.target() {
                Some(enemy) if enemy.kind != Kind::Boss => (true, [enemy.x, enemy.d, enemy.z], enemy.model.size[0] as f32 * enemy.model.unit * 0.5),
                _ => (false, [self.player.x, self.distance + 85.0, self.player.z], 0.0),
            };
            if let Some(spot) = view.place(place[0], place[1], place[2]) {
                images::sight(locked, spot.x, spot.y, (half * spot.scale).max(8.0));
            }
        }
    }

    fn draw_player(&self, painter: &mut Painter, view: &View) {
        let player = &self.player;
        if !self.calm && player.safe > 0 && self.hurt_flash < 0 && self.time / 3 % 2 == 0 && player.shield < MAX_SHIELD {
            return;
        }
        let turn = basis(player.speed_x * 9.0, player.speed_z * 16.0, player.speed_x * 26.0);
        painter.show(images::PLAYER, &self.library.player, &turn, view, [player.x, self.distance, player.z], self.hurt_flash > 4);
    }

    fn shadow(&self, view: &View, x: f32, d: f32, width: f32) {
        let ground = terrain::height(x, d);
        if let Some(spot) = view.place(x, d, ground)
            && spot.depth < terrain::VIEW - 20.0
            && self.seen(view, [x, d, ground + 1.5])
        {
            images::shadow(spot.x, spot.y, width * spot.scale);
        }
    }

    fn draw_clouds(&self, view: &View) {
        // Over the volcanoes, clouds are smoke.
        let colors = (self.stage == 2).then_some("dark");
        for index in 0..6 {
            let zoom = 1.0 + (index % 3) as f32 * 0.35;
            let across = index as f32 * 83.0 - (view.x - CENTER) * 0.35 * zoom - self.distance * 0.03 * zoom;
            let x = across.rem_euclid(460.0) - 70.0;
            let y = view.horizon - 74.0 + (index * 37 % 5) as f32 * 11.0 + (view.z - 45.0) * 0.12;
            let options = SpriteOptions { priority: 0, zoom, colors, origin: Some(Origin::Center), ..Default::default() };
            sprite_with(image("cloud", index % 2), x as i32, y as i32, options);
        }
    }

    /// Part of the way from the sky of the previous stage to the one of this stage.
    pub fn sky(&self, terrain: &Terrain) -> f32 {
        smoothstep(terrain.biome_start() - 170.0, terrain.biome_start() + 20.0, self.distance)
    }
}

fn draw_cube(view: &View, cube: &Cube) {
    use Material::*;
    let Some(spot) = view.place(cube.x, cube.d, cube.z) else { return };
    let left = 1.0 - cube.age / cube.life;
    // Fire cools down from white to dark; pieces shrink just before they disappear.
    let (material, size) = if cube.fire {
        let colors = if cube.material == Cyan { [Dark, Blue, Blue, Cyan, Cyan, White] } else { [Dark, Red, Orange, Orange, Yellow, White] };
        (colors[(left * 5.99) as usize], cube.size * (0.35 + left * 0.65))
    } else {
        (cube.material, cube.size * (left * 5.0).min(1.0))
    };
    let turn = (cube.age * cube.spin / 9.0) as i32;
    if size * spot.scale >= 0.8 {
        images::cube(material, turn, spot.x, spot.y, size * spot.scale);
    }
}
