//! The "voxel" library: landscapes, and objects made of cubes. Its functions are described in `sdk/voxel.d.ts`, with names such
//! as `drawModel` for `draw_model`.
#![allow(dead_code, unused_imports)]

pub use library::{blocks, draw, draw_cube, height, landscape, load, look, project, scale, screen_x, screen_y};

/// How a model stands. `..Default::default()` keeps the usual values.
#[derive(Clone, Copy)]
pub struct ModelOptions {
    /// Side of a cube, in cells of the map.
    pub size: f32,
    /// Turns the object like the camera, in degrees. With the angle of the camera, one sees its back; 180 more shows its front.
    pub angle: f32,
    /// Raises its front, in degrees.
    pub pitch: f32,
    /// Lowers its right side, in degrees.
    pub roll: f32,
    /// Paints it with a single material, for a hit: the first of its 8 colors, such as `color("white")`. 0 keeps its own.
    pub flash: i32,
    /// Another `materials` line, for an enemy of another kind. Only for [`draw_model`].
    pub materials: Option<&'static str>,
}

impl Default for ModelOptions {
    fn default() -> Self {
        Self { size: 1.0, angle: 0.0, pitch: 0.0, roll: 0.0, flash: 0, materials: None }
    }
}

/// Draws a `model` of a sprite file: `draw_model("plane", x, y, z, ModelOptions { size: 2.0, ..Default::default() })`.
#[track_caller]
pub fn draw_model(name: &str, x: f32, y: f32, z: f32, options: ModelOptions) {
    let ModelOptions { size, angle, pitch, roll, flash, materials } = options;
    let materials = materials.map_or(-1, cart_sdk::find_materials);
    library::draw_model(cart_sdk::find_model(name), materials, x, y, z, size, angle, pitch, roll, flash);
}

/// Draws a model that the game computes or breaks: an image cut into layers, whose pixels are those of `cubes` in `read_model`.
pub fn draw_model_image(image: i32, layers: i32, x: f32, y: f32, z: f32, options: ModelOptions) {
    let ModelOptions { size, angle, pitch, roll, flash, .. } = options;
    library::draw_model_image(image, layers, x, y, z, size, angle, pitch, roll, flash);
}

mod library {
    #[link(wasm_import_module = "voxel")]
    unsafe extern "C" {
        pub safe fn landscape(seed: i32, first_color: i32);
        pub safe fn load(heights_image: i32, colors_image: i32, scale: f32);
        pub safe fn blocks(size: i32);
        pub safe fn height(x: f32, y: f32) -> f32;
        pub safe fn draw(x: f32, y: f32, z: f32, angle: f32, horizon: f32, distance: f32);
        pub safe fn look(x: f32, y: f32, z: f32, angle: f32, horizon: f32, distance: f32);
        #[link_name = "drawModel"]
        pub safe fn draw_model(model: i32, materials: i32, x: f32, y: f32, z: f32, size: f32, angle: f32, pitch: f32, roll: f32, flash: i32);
        #[link_name = "drawModelImage"]
        pub safe fn draw_model_image(image: i32, layers: i32, x: f32, y: f32, z: f32, size: f32, angle: f32, pitch: f32, roll: f32, flash: i32);
        #[link_name = "drawCube"]
        pub safe fn draw_cube(x: f32, y: f32, z: f32, size: f32, color: i32);
        pub safe fn project(x: f32, y: f32, z: f32) -> i32;
        #[link_name = "screenX"]
        pub safe fn screen_x() -> f32;
        #[link_name = "screenY"]
        pub safe fn screen_y() -> f32;
        pub safe fn scale() -> f32;
    }
}
