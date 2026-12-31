//! The endless ground: rows are invented ahead of the camera and written over the ones already
//! flown over, in the 256x256 map of the voxel library.

use crate::images::{COLORS, HEIGHTS};
use crate::palette::ground;
use crate::voxel;
use cart_sdk::load_pixels;

const SIZE: usize = 256;
/// Rows shown at once.
const CHUNK: i32 = 32;
/// Rows of the next chunk that are invented in each frame, long before they are shown: all of them at once would make a slow frame.
const EACH_FRAME: i32 = 2;
/// How far the ground is drawn. The rest of the map is the room needed to write new rows unseen.
pub const VIEW: f32 = 190.0;
const HEIGHT_SCALE: f32 = 0.375;
/// The middle of the valley, on the x axis of the map.
pub const CENTER: f32 = 128.0;

pub struct Terrain {
    heights: Vec<u8>,
    colors: Vec<u8>,
    /// First row that is not shown yet.
    next_row: i32,
    /// Rows from there that are ready in `heights` and `colors`.
    ready: i32,
    pub cubes: bool,
    /// Biome of the rows written from now on, and row where it started.
    biome: usize,
    previous: usize,
    changed_at: i32,
}

fn hash(x: i32, y: i32, seed: i32) -> f32 {
    let mut h = (x.wrapping_mul(374761393) ^ y.wrapping_mul(668265263) ^ seed.wrapping_mul(1274126177)) as u32;
    h = (h ^ (h >> 13)).wrapping_mul(1274126177);
    h ^= h >> 16;
    (h & 0xffff) as f32 / 65535.0
}

/// Smooth noise from 0 to 1. `cell` must divide 256: the map repeats on its x axis.
fn noise(x: i32, row: i32, cell: i32, seed: i32) -> f32 {
    let (cx, cy) = (x.div_euclid(cell), row.div_euclid(cell));
    let ease = |t: f32| t * t * (3.0 - 2.0 * t);
    let tx = ease(x.rem_euclid(cell) as f32 / cell as f32);
    let ty = ease(row.rem_euclid(cell) as f32 / cell as f32);
    let columns = SIZE as i32 / cell;
    let at = |dx: i32, dy: i32| hash((cx + dx).rem_euclid(columns), cy + dy, seed + cell);
    let near = at(0, 0) * (1.0 - tx) + at(1, 0) * tx;
    let far = at(0, 1) * (1.0 - tx) + at(1, 1) * tx;
    near * (1.0 - ty) + far * ty
}

pub fn smoothstep(from: f32, to: f32, value: f32) -> f32 {
    let t = ((value - from) / (to - from)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

/// Height (0 to 255, before the scale) and material of a cell.
fn cell(biome: usize, x: i32, row: i32) -> (f32, u8) {
    let detail = noise(x, row, 8, 3);
    let hills = noise(x, row, 32, 1) * 0.65 + noise(x, row, 16, 2) * 0.35;
    let peaks = noise(x, row, 64, 5) * 0.6 + hills * 0.4;
    let river = CENTER + (row as f32 * 0.021).sin() * 22.0 + (row as f32 * 0.047).sin() * 9.0;
    let from_river = (x as f32 - river).abs();
    let side = smoothstep(46.0, 112.0, (x as f32 - CENTER).abs());
    // Trees, rocks and spikes stand on a grid of cubes.
    let (gx, gy) = (x.div_euclid(4), row.div_euclid(4));
    let lonely = hash(gx, gy, 77);
    match biome {
        0 => {
            let bank = smoothstep(7.0, 30.0, from_river);
            let height = 6.0 + bank * (10.0 + hills * 34.0) + side * peaks * 170.0;
            if bank < 0.02 {
                (6.0, ground::WATER)
            } else if height < 21.0 {
                (height, ground::SAND)
            } else if height > 128.0 + detail * 16.0 {
                (height, ground::SNOW)
            } else if height > 84.0 + detail * 16.0 {
                (height, ground::ROCK)
            } else if lonely < 0.09 {
                (height + 18.0 + lonely * 130.0, ground::TREE)
            } else {
                (height, if noise(x, row, 16, 9) > 0.5 { ground::GRASS } else { ground::MEADOW })
            }
        }
        1 => {
            // Terraces: heights are rounded to large steps, the color follows the layers of rock.
            let rough = 10.0 + hills * 26.0 + side * (40.0 + peaks * 150.0) + smoothstep(0.62, 0.72, noise(x, row, 32, 21)) * 34.0;
            let height = if rough > 40.0 { (rough / 21.0).floor() * 21.0 } else { rough };
            if lonely < 0.012 && height < 40.0 {
                (height + 52.0, ground::RED_ROCK)
            } else if height < 40.0 {
                (height, if noise(x, row, 16, 9) > 0.55 { ground::DUNE } else { ground::SAND })
            } else if (height / 21.0) as i32 % 2 == 0 {
                (height, ground::RED_ROCK)
            } else {
                (height, ground::DUNE)
            }
        }
        _ => {
            let bank = smoothstep(5.0, 22.0, from_river);
            let pools = noise(x, row, 32, 31);
            let height = 6.0 + bank * (12.0 + hills * 38.0) + side * peaks * 185.0;
            if bank < 0.05 || (pools > 0.8 && side < 0.3) {
                (6.0, ground::LAVA)
            } else if lonely < 0.03 {
                (height + 34.0 + detail * 30.0, ground::BASALT)
            } else if height > 110.0 + detail * 30.0 {
                (height, ground::EMBER)
            } else {
                (height, if noise(x, row, 16, 9) > 0.5 { ground::ASH } else { ground::BASALT })
            }
        }
    }
}

impl Terrain {
    pub fn new() -> Self {
        voxel::blocks(4);
        let mut terrain =
            Self { heights: vec![0; SIZE * SIZE], colors: vec![0; SIZE * SIZE], next_row: 0, ready: 0, cubes: true, biome: 0, previous: 0, changed_at: 0 };
        terrain.restart(0);
        terrain
    }

    /// Forgets the whole map and starts again in a biome, for a flight that begins.
    pub fn restart(&mut self, biome: usize) {
        self.biome = biome;
        self.previous = biome;
        self.next_row = -CHUNK;
        self.ready = 0;
        self.changed_at = self.next_row;
        self.write(SIZE as i32);
    }

    /// The ground that comes next, beyond what is already visible, belongs to this biome.
    pub fn set_biome(&mut self, biome: usize) {
        if biome != self.biome {
            self.previous = self.biome;
            self.biome = biome;
            self.changed_at = self.next_row;
            self.ready = 0;
        }
    }

    /// Distance where the current biome starts.
    pub fn biome_start(&self) -> f32 {
        self.changed_at as f32
    }

    pub fn set_cubes(&mut self, cubes: bool) {
        self.cubes = cubes;
        voxel::blocks(if cubes { 4 } else { 0 });
        self.next_row -= SIZE as i32;
        self.ready = 0;
        self.write(SIZE as i32);
    }

    /// Writes new rows once the camera has left enough of them behind.
    pub fn follow(&mut self, distance: f32) {
        if distance as i32 - 4 - (self.next_row - SIZE as i32) >= CHUNK {
            self.write(CHUNK);
        } else {
            self.invent((self.ready + EACH_FRAME).min(CHUNK));
        }
    }

    /// Invents what is missing of the next rows, over the oldest ones. Nothing shows before `write`.
    fn invent(&mut self, rows: i32) {
        for row in self.next_row + self.ready..self.next_row + rows {
            // The two biomes are mixed over 48 rows, cube by cube.
            let progress = (row - self.changed_at) as f32 / 48.0;
            let line = (-row).rem_euclid(SIZE as i32) as usize * SIZE;
            for x in 0..SIZE as i32 {
                let old = hash(x.div_euclid(4), row.div_euclid(4), 55) > progress;
                let biome = if old { self.previous } else { self.biome };
                let (height, material) = cell(biome, x, row);
                let shade = if self.cubes {
                    7
                } else {
                    // A smooth ground shows its relief by its slopes, lit from the left.
                    let slope = height - cell(biome, x - 2, row).0;
                    (5.0 - slope * 0.35 + (hash(x, row, 8) - 0.5)).clamp(1.0, 7.0) as u8
                };
                let index = line + x as usize;
                self.heights[index] = height.clamp(0.0, 255.0) as u8;
                self.colors[index] = material + shade;
            }
        }
        self.ready = rows;
    }

    fn write(&mut self, rows: i32) {
        self.invent(rows);
        self.next_row += rows;
        self.ready = 0;
        load_pixels(HEIGHTS, SIZE as i32, SIZE as i32, &self.heights);
        load_pixels(COLORS, SIZE as i32, SIZE as i32, &self.colors);
        voxel::load(HEIGHTS, COLORS, HEIGHT_SCALE);
    }
}

/// Height of the ground at a place of the world.
pub fn height(x: f32, distance: f32) -> f32 {
    voxel::height(x, map_y(distance))
}

/// The map has its y axis towards the camera, and repeats.
pub fn map_y(distance: f32) -> f32 {
    (-distance).rem_euclid(SIZE as f32)
}
