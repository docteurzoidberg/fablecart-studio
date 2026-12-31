//! Numbers of the images painted by the game, and the sprites that do not come from a model.

use crate::models::Material;
use cart_sdk::{Origin, SpriteOptions, image, sprite_with};

// The sheets of sprites.txt take the last numbers.
pub const HEIGHTS: i32 = 0;
pub const COLORS: i32 = 1;
pub const PLAYER: i32 = 2;
pub const WORDS: i32 = 3;
pub const ENEMIES: i32 = 5;

/// Pictures of a turning cube or star.
const TURNS: i32 = 8;
/// Size of one unit of the world in the pictures of cubes and stars.
const CUBE_SCALE: f32 = 12.0;
const STAR_SCALE: f32 = 5.0;
const SHADOW_WIDTH: f32 = 32.0;

/// Shows an image around a point.
pub fn centered(image: i32, x: f32, y: f32, zoom: f32, colors: Option<&'static str>) {
    if x > -60.0 && x < 380.0 && y > -60.0 && y < 300.0 {
        sprite_with(image, x.round() as i32, y.round() as i32, SpriteOptions { origin: Some(Origin::Center), zoom, colors, ..Default::default() });
    }
}

/// Shows a cube, `size` pixels wide, at one moment of its rotation.
pub fn cube(material: Material, turn: i32, x: f32, y: f32, size: f32) {
    centered(image("cube", turn.rem_euclid(TURNS)), x, y, size / CUBE_SCALE, Some(material.name()));
}

/// Shows an enemy shot. `scale` is the size of one unit of the world.
pub fn star(turn: i32, x: f32, y: f32, scale: f32) {
    centered(image("star", turn % TURNS), x, y, scale / STAR_SCALE, None);
}

pub fn shadow(x: f32, y: f32, width: f32) {
    centered(image("shadow", 0), x, y, width / SHADOW_WIDTH, Some("shadow"));
}

/// Shows the four corners of the sight, `half` pixels away from a point.
pub fn sight(locked: bool, x: f32, y: f32, half: f32) {
    let colors = Some(if locked { "locked" } else { "sight" });
    for (flip_x, flip_y) in [(false, false), (true, false), (false, true), (true, true)] {
        let edge = |middle: f32, far: bool| (if far { middle + half } else { middle - half }).round() as i32;
        let options = SpriteOptions { flip_x, flip_y, origin: Some(Origin::TopLeft), colors, ..Default::default() };
        sprite_with("sight", edge(x, flip_x), edge(y, flip_y), options);
    }
}
