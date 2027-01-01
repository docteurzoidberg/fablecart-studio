//! VOXEL STRIKE: a shooter seen from behind the ship, where everything is made of cubes.

mod bot;
mod images;
mod models;
mod palette;
mod terrain;
mod voxel;
mod waves;
mod world;

use cart_sdk::*;
use models::{Model, Painter, basis};
use palette::{BLACK, CYAN, DARK_RED, GREEN, GREY, NAVY, ORANGE, RED, SKY, SKY_BANDS, SLATE, WHITE, YELLOW};
use terrain::Terrain;
use waves::STAGES;
use world::{Input, MAX_SHIELD, Phase, World};

/// The title waits this long before the game shows itself.
const DEMO_AFTER: i32 = 900;
/// Writes the buttons of the demo in the log, to make a new test of a victory. Also needs `debug=yes` in `cart.txt`.
const RECORD_DEMO: bool = false;

#[derive(Clone, Copy, PartialEq)]
enum Screen {
    Title,
    Play,
    GameOver,
    Victory,
}

struct Shooter {
    screen: Screen,
    /// Frames since the screen appeared.
    time: i32,
    world: World,
    terrain: Terrain,
    painter: Painter,
    paused: bool,
    /// The game plays by itself.
    demo: bool,
    demo_input: Input,
    /// Frame since when these buttons are held.
    demo_since: i32,
    demo_rules: String,
    high: i32,
    new_record: bool,
    title: [Model; 2],
    ending: [Model; 2],
}

game!(Shooter);

impl Game for Shooter {
    fn new() -> Self {
        load_sprites("sprites.txt");
        use_palette("game");
        palette::sky(0, 0, 0.0);
        load_sounds(include_str!("../sounds.txt"));
        // The sky is painted once. Its last color goes on below the horizon.
        for y in 0..240 {
            rect(0, y, 320, 1, SKY + (y * SKY_BANDS / 100).min(SKY_BANDS - 1));
        }
        plane_bitmap(1);
        play_music("title");
        Self {
            screen: Screen::Title,
            time: 0,
            terrain: Terrain::new(),
            world: World::new(0, 1, true),
            painter: Painter::new(),
            paused: false,
            demo: false,
            demo_input: Input::default(),
            demo_since: 0,
            demo_rules: String::new(),
            high: 10000,
            new_record: false,
            title: ["voxel", "strike"].map(models::word),
            ending: ["game-over", "victory"].map(models::word),
        }
    }

    fn update(&mut self) {
        self.time += 1;
        palette::animate(frame());
        let start = button_pressed(Button::Start);
        let confirm = start || button_pressed(Button::A);
        if button_pressed(Button::Select) && matches!(self.screen, Screen::Title | Screen::Play) {
            let cubes = !self.terrain.cubes;
            self.terrain.set_cubes(cubes);
        }
        match self.screen {
            Screen::Title => {
                self.fly_calmly();
                if confirm {
                    self.start(0);
                } else if self.time > DEMO_AFTER {
                    self.start(0);
                    self.demo = true;
                }
            }
            Screen::Play if self.demo => {
                if confirm {
                    self.show_title();
                } else {
                    let input = bot::play(&self.world);
                    if RECORD_DEMO {
                        self.record(input);
                    }
                    self.world.update(input, &mut self.terrain);
                    self.check_end();
                }
            }
            Screen::Play => {
                if start {
                    self.paused = !self.paused;
                    play_sound("hit", SoundOptions::default());
                }
                if !self.paused {
                    let input = Input {
                        left: button(Button::Left),
                        right: button(Button::Right),
                        up: button(Button::Up),
                        down: button(Button::Down),
                        fire: button(Button::A),
                        bomb: button_pressed(Button::B),
                    };
                    self.world.update(input, &mut self.terrain);
                    self.check_end();
                }
            }
            Screen::GameOver | Screen::Victory => {
                self.world.update(Input::default(), &mut self.terrain);
                if (self.demo && self.time > 240) || (button_pressed(Button::B) && self.time > 30) {
                    self.show_title();
                } else if confirm && self.time > 30 {
                    // A lost stage is played again from its beginning.
                    let stage = if self.screen == Screen::GameOver && !self.demo { self.world.stage } else { 0 };
                    self.start(stage);
                }
            }
        }
        self.draw();
        self.watch();
    }
}

/// The buttons held, with the names of the option `--inputs` of the console command.
fn button_names(input: Input) -> String {
    let names = [(input.left, "left"), (input.right, "right"), (input.up, "up"), (input.down, "down"), (input.fire, "a"), (input.bomb, "b")];
    let held: Vec<&str> = names.into_iter().filter(|&(held, _)| held).map(|(_, name)| name).collect();
    held.join("+")
}

impl Shooter {
    /// Writes the buttons of the demo in the log, as rules `from-to buttons`: given back to the
    /// console, they play the same flight as a player would. The log is short: rules are grouped.
    fn record(&mut self, input: Input) {
        let now = frame();
        let last = self.demo_input;
        if input != last || now - self.demo_since > 600 {
            if last != Input::default() {
                self.demo_rules += &format!("{}-{} {}; ", self.demo_since, now - 1, button_names(last));
            }
            self.demo_since = now;
            self.demo_input = input;
        }
        if self.demo_rules.len() > 800 || (self.world.time == 0 && !self.demo_rules.is_empty()) {
            log(&std::mem::take(&mut self.demo_rules));
        }
    }

    fn enter(&mut self, screen: Screen) {
        self.screen = screen;
        self.time = 0;
    }

    fn show_title(&mut self) {
        self.demo = false;
        self.terrain.restart(0);
        palette::sky(0, 0, 0.0);
        self.world = World::new(0, 1, true);
        play_music("title");
        self.enter(Screen::Title);
    }

    fn start(&mut self, stage: usize) {
        play_sound("start", SoundOptions::default());
        play_music("flight");
        self.demo = false;
        self.demo_input = Input::default();
        self.demo_rules.clear();
        self.paused = false;
        self.new_record = false;
        self.terrain.restart(stage);
        palette::sky(stage, stage, 0.0);
        self.world = World::new(stage, frame() as u32, false);
        self.enter(Screen::Play);
    }

    fn check_end(&mut self) {
        let next = match self.world.phase {
            Phase::Lost if self.world.time > 110 => Screen::GameOver,
            Phase::Won => Screen::Victory,
            _ => return,
        };
        if !self.demo && self.world.score > self.high {
            self.high = self.world.score;
            self.new_record = true;
        }
        self.enter(next);
    }

    /// Behind the title, the ship flies along the valley by itself.
    fn fly_calmly(&mut self) {
        let (x, z) = (terrain::CENTER + (self.time as f32 * 0.012).sin() * 26.0, 30.0 + (self.time as f32 * 0.019).sin() * 5.0);
        let input = Input {
            left: x < self.world.player.x - 2.0,
            right: x > self.world.player.x + 2.0,
            down: z < self.world.player.z - 2.0,
            up: z > self.world.player.z + 2.0,
            ..Default::default()
        };
        self.world.update(input, &mut self.terrain);
    }

    // ---- Picture ----

    fn draw(&mut self) {
        if self.world.stage + 1 < STAGES.len() || self.world.phase != Phase::Waves {
            let next = self.world.stage + usize::from(self.world.phase == Phase::Clear && self.world.stage + 1 < STAGES.len());
            if next > 0 && self.world.distance > 300.0 {
                palette::sky(next - 1, next, self.world.sky(&self.terrain));
            }
        }
        self.world.draw(&mut self.painter);
        draw_to(WINDOW);
        clear(0);
        match self.screen {
            Screen::Title => self.draw_title(),
            Screen::Play => {
                self.draw_status();
                self.draw_messages();
            }
            Screen::GameOver => {
                self.draw_status();
                self.show_word(true, 0, 5.4, 84);
                panel(110, 60);
                centered(&format!("STAGE {}: {}", self.world.stage + 1, STAGES[self.world.stage].name), 118, WHITE);
                self.draw_result(130);
                centered(&format!("{}: TRY THIS STAGE AGAIN", button_name(Button::A)), 146, YELLOW);
                centered(&format!("{}: BACK TO THE TITLE", button_name(Button::B)), 156, GREY);
            }
            Screen::Victory => {
                self.draw_status();
                self.show_word(true, 1, 6.4, 78);
                panel(106, 66);
                centered("THE SKULL IS DUST. THE SKIES ARE FREE AGAIN.", 114, WHITE);
                self.draw_result(128);
                centered(&format!("{}: FLY AGAIN", button_name(Button::A)), 148, YELLOW);
                centered(&format!("{}: BACK TO THE TITLE", button_name(Button::B)), 158, GREY);
            }
        }
    }

    fn draw_result(&self, y: i32) {
        let message = if self.new_record { "NEW HIGH SCORE!" } else { "SCORE" };
        centered(&format!("{message} {}   ENEMIES DESTROYED {}", self.world.score, self.world.kills), y, if self.new_record { CYAN } else { WHITE });
    }

    /// Shows a word made of cubes, that swings slowly.
    fn show_word(&mut self, ending: bool, index: usize, scale: f32, y: i32) {
        let model = if ending { &self.ending[index] } else { &self.title[index] };
        let swing = (self.time as f32 * 0.03 + index as f32 * 0.6).sin();
        // Words grow when they appear.
        let grown = (self.time as f32 / 18.0 - if ending { 0.0 } else { index as f32 * 0.5 }).clamp(0.05, 1.0);
        let turn = basis(swing * 14.0, 0.0, 0.0);
        let image = images::WORDS + index as i32;
        let zoom = self.painter.paint(image, model, &turn, scale * grown, [swing * 0.1, -0.35]);
        images::centered(image, 160.0, y as f32, zoom, None);
    }

    fn draw_title(&mut self) {
        self.show_word(false, 0, 7.0, 42);
        self.show_word(false, 1, 7.0, 84);
        if self.time / 30 % 3 != 2 {
            sign(&format!("PRESS {} OR {} TO FLY", button_name(Button::Start), button_name(Button::A)), 113, YELLOW);
        }
        rect(76, 196, 168, 39, NAVY);
        rect(76, 196, 168, 1, SLATE);
        text(&format!("{:<13}FLY", cross_name(1)), 84, 201, WHITE);
        text(&format!("HOLD {:<8}FIRE", button_name(Button::A)), 84, 209, WHITE);
        text(&format!("{:<13}BOMB", button_name(Button::B)), 84, 217, WHITE);
        text(&format!("{:<13}CUBES OR SMOOTH GROUND", button_name(Button::Select)), 84, 225, GREY);
        rect(0, 0, 320, 11, NAVY);
        text(&format!("HIGH SCORE {:06}", self.high), 126, 3, WHITE);
    }

    fn draw_status(&self) {
        let world = &self.world;
        rect(0, 0, 320, 11, NAVY);
        text(&format!("SCORE {:06}", world.score), 4, 3, WHITE);
        text(&format!("HIGH {:06}", self.high.max(if self.demo { 0 } else { world.score })), 272, 3, GREY);
        if world.multiplier() > 1 {
            text(&format!("X{}", world.multiplier()), 58, 3, YELLOW);
        }
        // The shield, in blocks.
        rect(0, 226, 104, 14, NAVY);
        text("SHIELD", 4, 231, WHITE);
        let low = world.player.shield <= 2;
        for index in 0..MAX_SHIELD {
            let color = if index >= world.player.shield { SLATE } else if low { if world.time / 8 % 2 == 0 { RED } else { ORANGE } } else { GREEN };
            rect(32 + index * 11, 229, 9, 8, color);
        }
        rect(216, 226, 104, 14, NAVY);
        text("GUN", 220, 231, WHITE);
        for index in 0..3 {
            rect(235 + index * 6, 229, 4, 8, if index < world.player.power { CYAN } else { SLATE });
        }
        text("BOMBS", 258, 231, WHITE);
        for index in 0..5 {
            rect(281 + index * 7, 230, 5, 6, if index < world.player.bombs { ORANGE } else { SLATE });
        }
        if let Some(boss) = world.boss() {
            let stage = &STAGES[world.stage];
            rect(88, 11, 144, 18, NAVY);
            text(stage.boss_name, 160 - stage.boss_name.len() as i32 * 2, 14, WHITE);
            rect(89, 20, 142, 7, BLACK);
            rect(90, 21, 140, 5, DARK_RED);
            rect(90, 21, (boss.health.max(0) * 140 / stage.boss_health).max(0), 5, RED);
        } else {
            let progress = format!("STAGE {}", world.stage + 1);
            text(&progress, 146, 3, CYAN);
        }
        if world.hurt_flash > 0 {
            for (x, y, w, h) in [(0, 11, 320, 4), (0, 222, 320, 4), (0, 11, 4, 215), (316, 11, 4, 215)] {
                rect(x, y, w, h, RED);
            }
        }
    }

    fn draw_messages(&self) {
        let world = &self.world;
        let stage = &STAGES[world.stage];
        if self.paused {
            panel(104, 26);
            centered("PAUSED", 110, YELLOW);
            centered(&format!("{}: GO ON", button_name(Button::Start)), 120, WHITE);
            return;
        }
        if self.demo && self.time / 40 % 3 != 2 {
            sign(&format!("DEMO - PRESS {}", button_name(Button::Start)), 210, YELLOW);
        }
        match world.phase {
            Phase::Waves if (10..150).contains(&world.time) => {
                panel(60, 27);
                centered(&format!("STAGE {}", world.stage + 1), 66, CYAN);
                centered(stage.name, 76, WHITE);
            }
            Phase::Warning if world.time / 12 % 2 == 0 => {
                rect(0, 60, 320, 27, DARK_RED);
                centered("WARNING", 66, YELLOW);
                centered(&format!("{} IS COMING", stage.boss_name), 76, WHITE);
            }
            Phase::Clear if world.time > 20 => {
                panel(60, 27);
                centered(&format!("STAGE {} CLEAR", world.stage + 1), 66, GREEN);
                centered(&format!("SHIELD BONUS {}", world.player.shield * 500), 76, WHITE);
            }
            _ => {}
        }
    }

    fn watch(&self) {
        let world = &self.world;
        watch("screen", self.screen as i32);
        watch("stage", world.stage as i32 + 1);
        watch("phase", world.phase as i32);
        watch("score", world.score);
        watch("shield", world.player.shield);
        watch("bombs", world.player.bombs);
        watch("power", world.player.power);
        watch("kills", world.kills);
        watch("enemies", world.enemies.len() as i32);
        watch("boss", world.boss().map_or(0, |boss| boss.health));
        watch("cubes", world.cube_count() as i32);
        watch("x", world.player.x.round());
        watch("z", world.player.z.round());
    }
}

/// A dark strip across the screen, that keeps texts readable.
fn panel(y: i32, height: i32) {
    rect(0, y, 320, height, NAVY);
    rect(0, y, 320, 1, SLATE);
    rect(0, y + height - 1, 320, 1, SLATE);
}

fn centered(message: &str, y: i32, color: i32) {
    text(message, 160 - message.len() as i32 * 2, y, color);
}

/// A centered text on a small dark plate.
fn sign(message: &str, y: i32, color: i32) {
    let width = message.len() as i32 * 4 + 8;
    rect(160 - width / 2, y, width, 11, NAVY);
    centered(message, y + 3, color);
}
