//! What comes at the player, and when.

#[derive(Clone, Copy)]
pub enum Wave {
    /// Drones in a V.
    Vee(i32),
    /// Drones one behind the other, on a winding path.
    Snake(i32),
    /// Drones side by side.
    Line(i32),
    /// Fighters that stay in front and shoot.
    Fighters(i32),
    /// Guns on the ground.
    Turrets(i32),
    /// Floating mines, to shoot or to avoid.
    Mines(i32),
    /// Slow and tough: leaves something useful.
    Bomber,
}
use Wave::*;

pub struct Stage {
    pub name: &'static str,
    /// Seconds since the start of the stage.
    pub waves: &'static [(f32, Wave)],
    pub boss_name: &'static str,
    pub boss_health: i32,
    /// How fast enemy shots come closer, per frame.
    pub shot_speed: f32,
    /// Frames between two shots of an enemy.
    pub patience: i32,
}

pub const STAGES: [Stage; 3] = [
    Stage {
        name: "GREEN VALLEY",
        waves: &[
            (2.0, Vee(3)),
            (6.0, Line(3)),
            (10.0, Snake(5)),
            (15.0, Bomber),
            (19.0, Vee(5)),
            (23.0, Turrets(2)),
            (27.0, Fighters(1)),
            (32.0, Snake(6)),
            (36.0, Fighters(2)),
            (42.0, Mines(4)),
            (46.0, Bomber),
        ],
        boss_name: "SAUCER QUEEN",
        boss_health: 380,
        shot_speed: 1.3,
        patience: 130,
    },
    Stage {
        name: "RED CANYON",
        waves: &[
            (2.0, Snake(6)),
            (6.0, Turrets(3)),
            (10.0, Fighters(2)),
            (15.0, Mines(6)),
            (19.0, Bomber),
            (22.0, Vee(5)),
            (26.0, Turrets(3)),
            (29.0, Fighters(3)),
            (35.0, Snake(8)),
            (39.0, Mines(6)),
            (42.0, Fighters(2)),
            (45.0, Vee(7)),
            (49.0, Bomber),
        ],
        boss_name: "IRON SCARAB",
        boss_health: 600,
        shot_speed: 1.55,
        patience: 105,
    },
    Stage {
        name: "EMBER PEAKS",
        waves: &[
            (2.0, Fighters(2)),
            (6.0, Vee(7)),
            (10.0, Turrets(4)),
            (13.0, Mines(7)),
            (17.0, Bomber),
            (20.0, Fighters(3)),
            (26.0, Snake(9)),
            (30.0, Turrets(4)),
            (33.0, Bomber),
            (34.0, Vee(7)),
            (39.0, Fighters(4)),
            (45.0, Mines(8)),
            (49.0, Snake(9)),
            (53.0, Bomber),
        ],
        boss_name: "THE SKULL",
        boss_health: 850,
        shot_speed: 1.8,
        patience: 85,
    },
];
