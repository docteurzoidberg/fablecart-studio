//! Names for the entries of the palette written in sprites.txt, and the colors that change during the game.

use cart_sdk::set_color;

/// First entry of the materials of the models: 8 colors for each one.
pub const MATERIALS: u8 = 1;
pub const SHADES: u8 = 8;

pub const BLACK: i32 = 208;
pub const NAVY: i32 = 209;
pub const SLATE: i32 = 210;
pub const WHITE: i32 = 211;
pub const YELLOW: i32 = 212;
pub const ORANGE: i32 = 213;
pub const RED: i32 = 214;
pub const CYAN: i32 = 215;
pub const GREEN: i32 = 216;
pub const GREY: i32 = 217;
pub const DARK_RED: i32 = 218;

/// Materials of the ground: 8 shades for each one, the last one is the brightest.
pub mod ground {
    pub const WATER: u8 = 224;
    pub const SAND: u8 = 88;
    pub const GRASS: u8 = 96;
    pub const MEADOW: u8 = 104;
    pub const ROCK: u8 = 112;
    pub const SNOW: u8 = 120;
    pub const TREE: u8 = 128;
    pub const DUNE: u8 = 136;
    pub const RED_ROCK: u8 = 144;
    pub const BASALT: u8 = 152;
    pub const ASH: u8 = 160;
    pub const LAVA: u8 = 168;
    pub const EMBER: u8 = 176;
}

pub const SKY: i32 = 184;
pub const SKY_BANDS: i32 = 24;
/// Top, middle and bottom of the sky of each biome.
const SKIES: [[i32; 3]; 3] = [[0x2c62b8, 0x6cb0e8, 0xd4ecf4], [0x6a4a90, 0xd8806c, 0xffd8a0], [0x180c24, 0x5a1c34, 0xc85030]];

fn mix(from: i32, to: i32, amount: f32) -> i32 {
    let channel = |shift: i32| {
        let (a, b) = ((from >> shift & 255) as f32, (to >> shift & 255) as f32);
        ((a + (b - a) * amount.clamp(0.0, 1.0)) as i32) << shift
    };
    channel(16) | channel(8) | channel(0)
}

/// Sets the sky between those of two biomes. `amount` goes from 0 to 1.
pub fn sky(from: usize, to: usize, amount: f32) {
    let color = |biome: usize, height: f32| {
        let [top, middle, bottom] = SKIES[biome];
        if height < 0.5 { mix(top, middle, height * 2.0) } else { mix(middle, bottom, height * 2.0 - 1.0) }
    };
    for band in 0..SKY_BANDS {
        let height = band as f32 / (SKY_BANDS - 1) as f32;
        set_color(SKY + band, mix(color(from, height), color(to, height), amount));
    }
}

/// Makes the lava glow.
pub fn animate(time: i32) {
    let glow = (time as f32 * 0.07).sin() * 0.5 + 0.5;
    set_color(i32::from(ground::LAVA) + 7, mix(0xf05010, 0xffc040, glow));
}
