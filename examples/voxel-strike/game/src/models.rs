//! Voxel models: their drawings, and the painter that turns them into images cube by cube.
//!
//! The world uses three axes: x to the right, d (distance) forward, z up. A model has the same
//! ones: its front looks towards its own +d.

use crate::palette::{self, SHADES};
use cart_sdk::{Origin, SpriteOptions, load_pixels, read_model, sprite_with};

/// Distance from the eye to the screen, in pixels, in the pictures of the voxel library.
pub const FOCAL: f32 = 160.0;

pub type Vec3 = [f32; 3];
/// The directions of the three axes of a model in the world.
pub type Basis = [Vec3; 3];

/// Angles in degrees. Yaw turns to the right, pitch raises the front, roll lowers the right side.
pub fn basis(yaw: f32, pitch: f32, roll: f32) -> Basis {
    let (sy, cy) = yaw.to_radians().sin_cos();
    let (sp, cp) = pitch.to_radians().sin_cos();
    let (sr, cr) = roll.to_radians().sin_cos();
    let turn = |[x, d, z]: Vec3| {
        let (x, z) = (x * cr + z * sr, z * cr - x * sr);
        let (d, z) = (d * cp - z * sp, d * sp + z * cp);
        [x * cy + d * sy, d * cy - x * sy, z]
    };
    [turn([1.0, 0.0, 0.0]), turn([0.0, 1.0, 0.0]), turn([0.0, 0.0, 1.0])]
}

/// Where the camera is. It always looks straight ahead.
#[derive(Clone, Copy, Default)]
pub struct View {
    pub x: f32,
    pub d: f32,
    pub z: f32,
    pub horizon: f32,
}

/// A point on the screen, with the size of one unit of the world there.
#[derive(Clone, Copy)]
pub struct Spot {
    pub x: f32,
    pub y: f32,
    pub scale: f32,
    pub depth: f32,
}

impl View {
    pub fn place(&self, x: f32, d: f32, z: f32) -> Option<Spot> {
        let depth = d - self.d;
        if depth < 5.0 {
            return None;
        }
        let scale = FOCAL / depth;
        Some(Spot { x: 160.0 + (x - self.x) * scale, y: self.horizon - (z - self.z) * scale, scale, depth })
    }
}

/// What a cube is made of. Same order as in the palette.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Material {
    White,
    Purple,
    Grey,
    Dark,
    Red,
    Orange,
    Yellow,
    Blue,
    Cyan,
    Green,
}
use Material::*;

impl Material {
    const ALL: [Self; 10] = [White, Purple, Grey, Dark, Red, Orange, Yellow, Blue, Cyan, Green];

    /// The material of a cube of sprites.txt: the console gives the first of its colors, or 0 for an empty place.
    fn of_cube(color: u8) -> Option<Self> {
        Some(Self::ALL[usize::from(color.checked_sub(palette::MATERIALS)? / SHADES)])
    }

    /// Its color list in sprites.txt.
    pub fn name(self) -> &'static str {
        ["white", "purple", "grey", "dark", "red", "orange", "yellow", "blue", "cyan", "green"][self as usize]
    }

    /// Its darkest shade.
    fn color(self) -> u8 {
        palette::MATERIALS + self as u8 * SHADES
    }
}

#[derive(Clone)]
pub struct Model {
    /// Number of cubes along x, d and z.
    pub size: [usize; 3],
    cells: Vec<Option<Material>>,
    /// Size of a cube in the world.
    pub unit: f32,
}

impl Model {
    fn index(&self, [x, d, z]: [usize; 3]) -> usize {
        (z * self.size[1] + d) * self.size[0] + x
    }

    /// A model described by a formula: the material of a cube, given its place from the center of the model.
    fn build(size: [usize; 3], unit: f32, paint: impl Fn(f32, f32, f32) -> Option<Material>) -> Self {
        let mut model = Self { size, cells: vec![None; size.iter().product()], unit };
        for index in 0..model.cells.len() {
            let [x, d, z] = model.place(index);
            model.cells[index] = paint(x, d, z);
        }
        model
    }

    /// A model of sprites.txt.
    fn read(name: &str, unit: f32) -> Self {
        let cart_sdk::Model { width, depth, height, cubes } = read_model(name, None);
        // The console goes from the top to the bottom and from the front to the back, and this game the other way.
        let cells = cubes.rchunks(width).flatten().map(|color| Material::of_cube(*color)).collect();
        Self { size: [width, depth, height], cells, unit }
    }

    /// The same one, turned around: gifts and words show their front to the camera, which flies behind them.
    fn facing(name: &str, unit: f32) -> Self {
        let mut model = Self::read(name, unit);
        let [width, depth, _] = model.size;
        model.cells = model.cells.chunks(width * depth).flat_map(|layer| layer.iter().rev().copied()).collect();
        model
    }

    /// Place of a cell from the center of the model, in cubes.
    fn place(&self, index: usize) -> Vec3 {
        let [width, depth, _] = self.size;
        let cell = [index % width, index / width % depth, index / width / depth];
        std::array::from_fn(|axis| cell[axis] as f32 - (self.size[axis] as f32 - 1.0) / 2.0)
    }

    /// The same place in the world, once the model is turned.
    fn offset(&self, index: usize, basis: &Basis) -> Vec3 {
        let from = self.place(index);
        std::array::from_fn(|side| (0..3).map(|axis| from[axis] * self.unit * basis[axis][side]).sum())
    }

    /// Every cube left: material, and place in the world from the center of the model.
    pub fn cubes(&self, basis: &Basis) -> Vec<(Material, Vec3)> {
        let cells = self.cells.iter().enumerate();
        cells.filter_map(|(index, material)| Some(((*material)?, self.offset(index, basis)))).collect()
    }

    /// Takes away the `count` cubes closest to a point of the world, given from the center.
    pub fn chip(&mut self, count: usize, near: Vec3, basis: &Basis) -> Vec<(Material, Vec3)> {
        let gap = |place: Vec3| -> f32 { place.iter().zip(near).map(|(a, b)| (a - b) * (a - b)).sum() };
        let left = (0..self.cells.len()).filter(|&index| self.cells[index].is_some());
        let mut found: Vec<(f32, usize)> = left.map(|index| (gap(self.offset(index, basis)), index)).collect();
        // A boss has thousands of cubes and loses a few: only these are put in order.
        let order = |a: &(f32, usize), b: &(f32, usize)| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1));
        if count < found.len() {
            found.select_nth_unstable_by(count, order);
            found.truncate(count);
        }
        found.sort_unstable_by(order);
        found.into_iter().filter_map(|(_, index)| Some((self.cells[index].take()?, self.offset(index, basis)))).collect()
    }
}

/// Paints models in images, one image per object and per frame.
pub struct Painter {
    pixels: Vec<u8>,
}

/// Direction of the light: from the left, above and behind the camera.
const LIGHT: Vec3 = [-0.42, -0.5, 0.757];
const LARGEST: f32 = 250.0;

impl Painter {
    pub fn new() -> Self {
        Self { pixels: Vec::new() }
    }

    /// Paints a model in an image. `slant` tells how the line of sight leaves the forward axis.
    /// Returns the zoom to give to the sprite.
    pub fn paint(&mut self, image: i32, model: &Model, basis: &Basis, mut scale: f32, slant: [f32; 2]) -> f32 {
        // Each axis of the model becomes a step on the screen.
        let steps = |scale: f32| {
            basis.map(|[x, d, z]| [(x - slant[0] * d) * scale * model.unit, -(z - slant[1] * d) * scale * model.unit])
        };
        let mut axes = steps(scale);
        let extent = |axes: &[[f32; 2]; 3], side: usize| (0..3).map(|axis| axes[axis][side].abs() * model.size[axis] as f32).sum::<f32>() + 2.0;
        let largest = extent(&axes, 0).max(extent(&axes, 1));
        let mut zoom = 1.0;
        if largest > LARGEST {
            zoom = largest / LARGEST;
            scale /= zoom;
            axes = steps(scale);
        }
        let width = extent(&axes, 0).ceil() as usize;
        let height = extent(&axes, 1).ceil() as usize;
        self.pixels.clear();
        self.pixels.resize(width * height, 0);

        // Of each pair of opposite faces, only the one turned towards the eye is seen.
        let away = basis.map(|[x, d, z]| x * slant[0] + d + z * slant[1] > 0.0);
        let shades = std::array::from_fn::<u8, 3, _>(|axis| {
            let towards = if away[axis] { -1.0 } else { 1.0 };
            let light: f32 = basis[axis].iter().zip(LIGHT).map(|(a, b)| a * b * towards).sum();
            1 + ((light * 0.62 + 0.42).clamp(0.0, 0.99) * 5.0) as u8
        });
        let order = |axis: usize, step: usize| if away[axis] { model.size[axis] - 1 - step } else { step };
        for step_z in 0..model.size[2] {
            for step_d in 0..model.size[1] {
                for step_x in 0..model.size[0] {
                    let cell = [order(0, step_x), order(1, step_d), order(2, step_z)];
                    let Some(material) = model.cells[model.index(cell)] else { continue };
                    let color = material.color();
                    for axis in 0..3 {
                        // A face against another cube is hidden.
                        let mut next = cell;
                        next[axis] = if away[axis] { cell[axis].wrapping_sub(1) } else { cell[axis] + 1 };
                        if next[axis] < model.size[axis] && model.cells[model.index(next)].is_some() {
                            continue;
                        }
                        let mut corner = [width as f32 / 2.0, height as f32 / 2.0];
                        for other in 0..3 {
                            let far_side = other == axis && !away[axis];
                            let along = cell[other] as f32 - model.size[other] as f32 / 2.0 + if far_side { 1.0 } else { 0.0 };
                            corner[0] += axes[other][0] * along;
                            corner[1] += axes[other][1] * along;
                        }
                        let shade = shades[axis];
                        self.face(width, height, corner, axes[(axis + 1) % 3], axes[(axis + 2) % 3], color + shade, color + shade.saturating_sub(2));
                    }
                }
            }
        }
        load_pixels(image, width as i32, height as i32, &self.pixels);
        zoom
    }

    /// Fills a parallelogram. Large ones get darker edges on two sides, like the cubes of the ground.
    fn face(&mut self, width: usize, height: usize, corner: [f32; 2], u: [f32; 2], v: [f32; 2], color: u8, edge: u8) {
        let area = u[0] * v[1] - u[1] * v[0];
        if area.abs() < 0.05 {
            return;
        }
        let range = |side: usize, limit: usize| {
            let low = corner[side] + u[side].min(0.0) + v[side].min(0.0);
            let high = corner[side] + u[side].max(0.0) + v[side].max(0.0);
            (low.floor().max(0.0) as usize, (high.ceil().max(0.0) as usize).min(limit))
        };
        let (left, right) = range(0, width);
        let (top, bottom) = range(1, height);
        let long = |side: [f32; 2]| (side[0] * side[0] + side[1] * side[1]).sqrt();
        let border = |side: [f32; 2]| if long(side) >= 4.5 { 1.0 / long(side) } else { -1.0 };
        let (border_u, border_v) = (border(u), border(v));
        const SLACK: f32 = 0.03;
        if left >= right {
            return;
        }
        // `a` and `b`, the place in the face along u and v, grow by the same amount from each pixel to the next one.
        let [u, v] = [u, v].map(|side| side.map(|part| part / area));
        let inside = -SLACK..1.0 + SLACK;
        let px = left as f32 + 0.5 - corner[0];
        for y in top..bottom {
            let py = y as f32 + 0.5 - corner[1];
            let (mut a, mut b) = (px * v[1] - py * v[0], u[0] * py - u[1] * px);
            let mut entered = false;
            for pixel in &mut self.pixels[y * width + left..y * width + right] {
                if inside.contains(&a) && inside.contains(&b) {
                    *pixel = if a < border_u || b < border_v { edge } else { color };
                    entered = true;
                } else if entered {
                    break;
                }
                a += v[1];
                b -= u[1];
            }
        }
    }

    /// Paints a model where it stands in the world, and shows it.
    pub fn show(&mut self, image: i32, model: &Model, basis: &Basis, view: &View, [x, d, z]: Vec3, flash: bool) {
        let Some(spot) = view.place(x, d, z) else { return };
        if spot.x < -120.0 || spot.x > 440.0 || spot.y < -120.0 || spot.y > 360.0 {
            return;
        }
        let slant = [(x - view.x) / spot.depth, (z - view.z) / spot.depth];
        let zoom = self.paint(image, model, basis, spot.scale, slant);
        let options = SpriteOptions { zoom, origin: Some(Origin::Center), colors: flash.then_some("flash"), ..Default::default() };
        sprite_with(image, spot.x as i32, spot.y as i32, options);
    }
}

pub fn player() -> Model {
    Model::read("player", 0.85)
}

pub fn drone() -> Model {
    Model::read("drone", 2.4)
}

pub fn fighter() -> Model {
    Model::read("fighter", 2.2)
}

pub fn turret() -> Model {
    Model::read("turret", 2.3)
}

pub fn bomber() -> Model {
    Model::read("bomber", 2.4)
}

pub fn mine() -> Model {
    Model::build([9, 9, 9], 1.6, |x, d, z| {
        let far = (x * x + d * d + z * z).sqrt();
        let on_axis = [x, d, z].iter().filter(|value| value.abs() < 0.5).count() == 2;
        match () {
            _ if on_axis && far > 3.4 => Some(Yellow),
            _ if on_axis && far > 2.2 => Some(Red),
            _ if far < 3.0 => Some(if (x + d + z) as i32 % 2 == 0 { Dark } else { Grey }),
            _ => None,
        }
    })
}

/// Mother ship of the green valley: a saucer.
fn saucer() -> Model {
    Model::build([27, 21, 11], 1.75, |x, d, z| {
        let flat = ((x / 13.4).powi(2) + (d / 10.4).powi(2)).sqrt();
        let dome = (x / 5.5).powi(2) + (d / 5.0).powi(2) + ((z - 1.0) / 4.3).powi(2) < 1.0;
        let belly = (x / 6.5).powi(2) + (d / 6.0).powi(2) + ((z + 1.0) / 4.3).powi(2) < 1.0;
        let rim = flat < 1.0 && z.abs() < 0.6 + (1.0 - flat) * 2.6;
        match () {
            _ if belly && z < -3.4 => Some(Yellow),
            _ if rim && z.abs() < 0.5 && flat > 0.86 => Some(if (x.abs() as i32) % 4 < 2 { Yellow } else { Dark }),
            _ if rim => Some(if z < 0.0 { Dark } else if (flat * 5.0) as i32 % 2 == 0 { Grey } else { Red }),
            _ if dome && z > 0.0 => Some(if x.abs() < 0.6 { White } else { Cyan }),
            _ if belly => Some(Red),
            _ => None,
        }
    })
}

/// Guardian of the canyon: a scarab with claws.
fn scarab() -> Model {
    Model::build([29, 17, 13], 1.75, |x, d, z| {
        let side = x.abs();
        let body = (x / 8.0).powi(2) + (d / 7.5).powi(2) + (z / 5.0).powi(2) < 1.0;
        let head = (x / 4.2).powi(2) + ((d - 6.0) / 2.6).powi(2) + ((z + 1.0) / 3.0).powi(2) < 1.0;
        let arm = side > 6.0 && side < 12.5 && (z + 1.0 - (side - 8.0) * 0.35).abs() < 1.2 && d.abs() < 2.0;
        let claw = side > 10.0 && side < 14.6 && d > -1.0 && d < 8.4 && (z - 0.5).abs() < 2.6 && !(d > 3.0 && (z - 0.5).abs() < 0.8);
        let horn = side < 1.0 && z > 0.0 && z < 6.5 && d > 5.0 && d < 7.0;
        match () {
            _ if head && d > 6.4 && side > 1.6 && side < 3.4 && z.abs() < 0.6 => Some(Yellow),
            _ if horn => Some(Yellow),
            _ if head => Some(Dark),
            _ if claw => Some(if d > 6.0 { White } else { Purple }),
            _ if arm => Some(Dark),
            _ if body && (side < 0.6 && z > 0.0) => Some(Dark),
            _ if body && z > -0.5 => Some(if (d + 20.0) as i32 % 4 == 0 { Cyan } else { Blue }),
            _ if body => Some(Dark),
            _ => None,
        }
    })
}

/// Master of the ember peaks: a skull.
fn skull() -> Model {
    Model::build([21, 17, 23], 1.8, |x, d, z| {
        let side = x.abs();
        let cranium = (x / 10.4).powi(2) + (d / 8.4).powi(2) + ((z - 3.5) / 8.2).powi(2) < 1.0;
        let cheeks = side < 7.6 && d > -3.0 && d < 7.0 && z > -5.0 && z < 1.0;
        let jaw = side < 5.6 && d > -1.0 && d < 7.0 && z > -11.5 && z < -4.0;
        let eye = (side - 4.3).powi(2) + (z - 1.5).powi(2) < 7.0;
        let nose = side < 1.6 - (z + 2.0) * 0.5 && z > -4.0 && z < -0.5;
        let gap = z < -5.0 && z > -9.5 && (side as i32 % 2 == 1 || (z + 7.0).abs() < 0.6);
        let front = d > 2.5;
        match () {
            _ if !(cranium || cheeks || jaw) => None,
            _ if eye && d > 4.0 => None,
            _ if eye && front => Some(if (side - 4.3).powi(2) + (z - 1.5).powi(2) < 2.4 { Yellow } else { Red }),
            _ if nose && d > 4.5 => None,
            _ if nose && front => Some(Dark),
            _ if jaw && gap && d > 5.0 => None,
            _ if jaw && gap && d > 3.0 => Some(Dark),
            _ if cranium && z > 6.0 && side < 0.6 => Some(Red),
            _ if z < -9.5 => Some(Grey),
            _ => Some(White),
        }
    })
}

pub fn boss(stage: usize) -> Model {
    match stage {
        0 => saucer(),
        1 => scarab(),
        _ => skull(),
    }
}

pub fn gift(name: &str) -> Model {
    Model::facing(name, 1.2)
}

/// A word made of cubes, for the titles.
pub fn word(name: &str) -> Model {
    Model::facing(name, 1.0)
}
