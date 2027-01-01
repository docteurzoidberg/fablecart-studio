//! Functions of the console for games in Rust.
//!
//! The screen has 320x240 pixels and 256 colors. It is made of planes, back to front:
//! 0, 1, 2, 3, then [`WINDOW`], which never scrolls. Color 0 is transparent; behind
//! everything, palette entry 0 is the backdrop. At the start, planes 0 and `WINDOW`
//! are bitmaps and the others are off.
//!
//! A game is a type with the [`Game`] trait, given to the [`game!`] macro.

mod raw {
    // The version is part of the import module name: a console that does not
    // provide this version refuses the cartridge at load time.
    #[link(wasm_import_module = "console_v0")]
    unsafe extern "C" {
        /// Fills the current bitmap plane with a color. 0 makes it transparent.
        pub safe fn clear(color: i32);
        /// Changes a palette entry (0 to 255). `rgb` is 0xRRGGBB.
        pub safe fn set_color(index: i32, rgb: i32);
        /// Fills a rectangle of the current bitmap plane.
        pub safe fn rect(x: i32, y: i32, w: i32, h: i32, color: i32);
        pub safe fn button(button: i32) -> i32;
        pub safe fn button_pressed(button: i32) -> i32;
        pub safe fn mouse(part: i32) -> i32;
        pub safe fn capture_mouse(on: i32);
        pub safe fn show_cursor(shown: i32);
        pub fn cursor(name: *const u8, len: usize, origin: i32, origin_x: i32, origin_y: i32) -> i32;
        /// Number of frames since the start.
        pub safe fn frame() -> i32;
        pub safe fn random() -> i32;
        /// Selects the bitmap plane that receives `clear`, `rect` and `text`. Every frame starts with plane 0.
        pub safe fn draw_to(plane: i32);
        /// Hides a plane and forgets its content.
        pub safe fn plane_off(plane: i32);
        /// Turns a plane into a 320x240 bitmap. It keeps its content between frames.
        pub safe fn plane_bitmap(plane: i32);
        pub safe fn plane_tiles(plane: i32, columns: i32, rows: i32, size: i32) -> i32;
        /// Changes one cell of a tile map. Image -1 empties it. Flag 1 flips horizontally, 2 vertically.
        pub safe fn set_tile(plane: i32, column: i32, row: i32, image: i32, flags: i32);
        /// Image number of a cell, or -1 when it is empty or outside of the map.
        pub safe fn tile(plane: i32, column: i32, row: i32) -> i32;
        /// Shows the plane from its pixel (x, y). Cancels `transform` and `floor`.
        pub safe fn scroll(plane: i32, x: i32, y: i32);
        /// Shifts one screen line (0 to 239) of a plane, for waves and parallax. Stays until changed, and does nothing during `transform` and `floor`.
        pub safe fn scroll_line(plane: i32, line: i32, offset: i32);
        /// Shows a plane through a camera above its pixel (x, y), which is at the center of the screen.
        /// `angle` turns the camera clockwise, so the picture turns the other way. A zoom of 2 doubles the size.
        pub safe fn transform(plane: i32, x: f32, y: f32, angle: f32, zoom: f32);
        /// Shows a plane as a floor in perspective, below the screen line `horizon`. The camera is above
        /// pixel (x, y) and looks towards `angle`: 0 is up on the map, 90 is right. `height` is how high it is, in pixels of
        /// the map, 1 to 1024: a point at `d` pixels ahead is on the line `horizon + height * 160 / d`.
        pub safe fn floor(plane: i32, x: f32, y: f32, angle: f32, height: f32, horizon: i32);
        #[allow(clippy::too_many_arguments)]
        pub safe fn sprite_full(
            image: i32, x: i32, y: i32, flags: i32, priority: i32, angle: f32, zoom: f32, origin: i32, origin_x: i32, origin_y: i32, colors: i32,
        );
        pub fn load_sprites(file: *const u8, len: usize) -> i32;
        pub fn unload_sprites(file: *const u8, len: usize) -> i32;
        pub fn sheet_image(sheet: *const u8, len: usize, index: i32) -> i32;
        pub fn animation_image(name: *const u8, len: usize, since: i32) -> i32;
        pub fn color_list(name: *const u8, len: usize) -> i32;
        pub fn font(name: *const u8, len: usize) -> i32;
        pub fn use_palette(name: *const u8, len: usize) -> i32;
        pub fn mix_palettes(from: *const u8, from_len: usize, to: *const u8, to_len: usize, part: f32) -> i32;
        pub fn color(name: *const u8, len: usize) -> i32;
        pub fn model(name: *const u8, len: usize) -> i32;
        pub fn materials(name: *const u8, len: usize) -> i32;
        pub safe fn model_size(model: i32) -> i32;
        pub safe fn texture(index: i32, part: i32) -> i32;
        pub fn read_model(model: i32, materials: i32, cubes: *mut u8, len: usize) -> i32;
        pub fn show_map(plane: i32, name: *const u8, len: usize) -> i32;
        pub fn map_cells(name: *const u8, name_len: usize, letter: i32, cells: *mut u8, len: usize) -> i32;
        pub safe fn plane_colors(plane: i32, colors: i32);
        #[allow(clippy::too_many_arguments)]
        pub fn text_full(bytes: *const u8, len: usize, x: i32, y: i32, color: i32, font: i32, zoom: i32, colors: i32);
        pub fn set_map(plane: i32, cells: *const u8, len: usize) -> i32;
        pub fn load_image(id: i32, w: i32, h: i32, pixels: *const u8, len: usize) -> i32;
        pub safe fn image_size(image: i32) -> i32;
        pub fn read_image(image: i32, pixels: *mut u8, len: usize) -> i32;
        pub fn draw_pixels(x: i32, y: i32, w: i32, h: i32, pixels: *const u8, len: usize) -> i32;
        pub fn load_sounds(text: *const u8, len: usize) -> i32;
        pub fn load_wav(sample: i32, file: *const u8, len: usize) -> i32;
        pub fn load_sample(sample: i32, rate: i32, values: *const u8, len: usize) -> i32;
        pub fn play_sound(name: *const u8, len: usize, note: f32, volume: i32, pan: i32) -> i32;
        pub safe fn tune_sound(sound: i32, note: f32, volume: i32, pan: i32);
        pub safe fn stop_sound(sound: i32);
        pub fn play_music(name: *const u8, len: usize, looped: i32) -> i32;
        /// Ends the song.
        pub safe fn stop_music();
        pub fn last_error(bytes: *mut u8, len: usize) -> i32;
        pub fn text(bytes: *const u8, len: usize, x: i32, y: i32, color: i32);
        pub fn save(bytes: *const u8, len: usize) -> i32;
        pub fn load(bytes: *mut u8, len: usize) -> i32;
        pub fn language(bytes: *mut u8, len: usize) -> i32;
        pub fn button_name(button: i32, bytes: *mut u8, len: usize) -> i32;
        pub fn log(bytes: *const u8, len: usize);
        pub fn watch(name: *const u8, len: usize, value: f64);
        pub fn fail(bytes: *const u8, len: usize);
    }
}

pub use raw::{
    clear, draw_to, floor, frame, plane_bitmap, plane_off, rect, scroll, scroll_line, set_color, set_tile, stop_music,
    tile, transform,
};

/// The fixed plane, in front of everything.
pub const WINDOW: i32 = 4;

/// A game: its state, created once, then updated 60 times per second.
pub trait Game {
    /// Loads images and sounds, and returns the first state.
    fn new() -> Self;
    /// Moves the game by one frame, then draws it.
    fn update(&mut self);
}

/// Makes a type with the [`Game`] trait the game of this cartridge: `game!(MyGame);`
#[macro_export]
macro_rules! game {
    ($game:ty) => {
        thread_local!(static GAME: std::cell::RefCell<Option<$game>> = const { std::cell::RefCell::new(None) });

        #[unsafe(no_mangle)]
        pub extern "C" fn init() {
            $crate::report_panics();
            let game = <$game as $crate::Game>::new();
            GAME.set(Some(game));
        }

        #[unsafe(no_mangle)]
        pub extern "C" fn update() {
            GAME.with_borrow_mut(|game| $crate::Game::update(game.as_mut().expect("init runs first")));
        }
    };
}

/// How an image is shown. `..Default::default()` keeps the usual values.
#[derive(Clone, Copy)]
pub struct SpriteOptions {
    pub flip_x: bool,
    pub flip_y: bool,
    /// The plane just behind the sprite. 3 by default: in front of every scrolling plane.
    pub priority: i32,
    /// Degrees, clockwise, around the origin. Without an origin, around the center of the image.
    pub angle: f32,
    /// 1 is the normal size. The origin stays in place.
    pub zoom: f32,
    /// The point of the image that goes to (x, y). Without it, the top left corner does.
    pub origin: Option<Origin>,
    /// A `colors` line of a sprite file: the same image in other colors.
    pub colors: Option<&'static str>,
    /// For an animation: the frame when it started, kept from [`frame`]. 0 by default.
    pub since: i32,
}

/// The point of an image that goes to the position of the sprite, and stays there when it turns, grows or flips.
/// With an odd size, the pixel in the middle goes there.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Origin {
    TopLeft,
    /// The middle of the top side.
    Top,
    TopRight,
    Left,
    Center,
    Right,
    BottomLeft,
    /// The middle of the bottom side: the feet of a character.
    Bottom,
    BottomRight,
    /// A pixel of the image.
    At(i32, i32),
}

/// What a sprite shows: the number of an image, or the name of a sheet (its first image), of an animation or of an image.
pub trait Picture {
    /// Number of the image, or nothing when it is empty.
    fn number(&self, since: i32) -> Option<i32>;
}

impl Picture for i32 {
    fn number(&self, _: i32) -> Option<i32> {
        Some(*self)
    }
}

impl Picture for &str {
    #[track_caller]
    fn number(&self, since: i32) -> Option<i32> {
        let image = unsafe { raw::animation_image(self.as_ptr(), self.len(), since) };
        if image < -1 {
            stop();
        }
        (image >= 0).then_some(image)
    }
}

impl Default for SpriteOptions {
    fn default() -> Self {
        Self { flip_x: false, flip_y: false, priority: 3, angle: 0.0, zoom: 1.0, origin: None, colors: None, since: 0 }
    }
}

/// Shows an image for this frame only. (x, y) is its top left corner. Flag 1 flips it horizontally, 2 vertically, 3 both. At most 512 per
/// frame. See also [`sprite_with`].
pub fn sprite(id: i32, x: i32, y: i32, flags: i32) {
    raw::sprite_full(id, x, y, flags, 3, 0.0, 1.0, 0, 0, 0, -1);
}

/// Shows an image or an animation for this frame only, with options:
/// `sprite_with("hero.walk", x, y, SpriteOptions { origin: Some(Origin::Bottom), ..Default::default() })`.
#[track_caller]
pub fn sprite_with(picture: impl Picture, x: i32, y: i32, options: SpriteOptions) {
    let flags = i32::from(options.flip_x) | i32::from(options.flip_y) << 1;
    let (origin, left, top) = options.origin.map_or((0, 0, 0), Origin::numbers);
    let colors = options.colors.map_or(-1, find_colors);
    if let Some(image) = picture.number(options.since) {
        raw::sprite_full(image, x, y, flags, options.priority, options.angle, options.zoom, origin, left, top, colors);
    }
}

impl Origin {
    /// Its number for the console, then a pixel.
    fn numbers(self) -> (i32, i32, i32) {
        match self {
            Origin::TopLeft => (1, 0, 0),
            Origin::Top => (2, 0, 0),
            Origin::TopRight => (3, 0, 0),
            Origin::Left => (4, 0, 0),
            Origin::Center => (5, 0, 0),
            Origin::Right => (6, 0, 0),
            Origin::BottomLeft => (7, 0, 0),
            Origin::Bottom => (8, 0, 0),
            Origin::BottomRight => (9, 0, 0),
            Origin::At(x, y) => (10, x, y),
        }
    }
}

#[track_caller]
fn find_colors(name: &str) -> i32 {
    checked(unsafe { raw::color_list(name.as_ptr(), name.len()) })
}

/// Loads a file whose name ends with `sprites.txt`: sheets, animations, fonts, palettes, color lists and maps.
/// Paths start from the `game` folder. The format is described in AGENTS.md.
#[track_caller]
pub fn load_sprites(file: &str) {
    checked(unsafe { raw::load_sprites(file.as_ptr(), file.len()) });
}

/// Frees what a sprite file loaded, for example at the end of a level.
#[track_caller]
pub fn unload_sprites(file: &str) {
    checked(unsafe { raw::unload_sprites(file.as_ptr(), file.len()) });
}

/// Number of an image, for [`set_tile`], [`tile`] or [`sprite`]: `image("world", 3)` is the fourth one of a sheet, and
/// `image("world.stone", 0)` the one that an `image` line names. -1 when it is empty. Asking for one that does not exist stops the game.
#[track_caller]
pub fn image(name: &str, index: i32) -> i32 {
    let image = unsafe { raw::sheet_image(name.as_ptr(), name.len(), index) };
    if image < -1 {
        stop();
    }
    image
}

/// Replaces the whole palette by one of a sprite file.
#[track_caller]
pub fn use_palette(name: &str) {
    checked(unsafe { raw::use_palette(name.as_ptr(), name.len()) });
}

/// Replaces the whole palette by a mix of two others, for a dawn or a fade: a `part` of 0.0 is the first one, 1.0 the second one.
#[track_caller]
pub fn mix_palettes(from: &str, to: &str, part: f32) {
    checked(unsafe { raw::mix_palettes(from.as_ptr(), from.len(), to.as_ptr(), to.len(), part) });
}

/// Number of a color that a palette names, for [`rect`], [`text`] or [`set_color`]: `color("navy")` after a line such as
/// `palette day navy=65:16203a`. It is the same in every palette: ask once, in `new`.
#[track_caller]
pub fn color(name: &str) -> i32 {
    checked(unsafe { raw::color(name.as_ptr(), name.len()) })
}

/// Width and height of an image, by its number or its name, or (0, 0) when it is empty.
#[track_caller]
pub fn image_size(picture: impl Picture) -> (i32, i32) {
    let size = picture.number(i32::MAX).map_or(0, |image| raw::image_size(image));
    (size & 0xffff, size >> 16)
}

/// An object made of cubes, from a `model` line of a sprite file.
#[derive(Clone, Debug)]
pub struct Model {
    /// Cubes from left to right, from the front to the back, and from top to bottom.
    pub width: usize,
    pub depth: usize,
    pub height: usize,
    /// Layers from the top, rows from the front, then from left to right: the cube (x, y, z) is `cubes[(z * depth + y) * width + x]`.
    /// Each one is the first of the 8 colors of its material, or 0 for an empty place.
    pub cubes: Vec<u8>,
}

/// Reads the cubes of a model, to break it into pieces or to draw it in another way. Without `materials`, it has its own.
/// To show a model, the `voxel` library takes its name.
#[track_caller]
pub fn read_model(name: &str, materials: Option<&str>) -> Model {
    let (model, materials) = (find_model(name), materials.map_or(-1, find_materials));
    let [width, depth, height] = [0, 8, 16].map(|shift| (raw::model_size(model) >> shift & 255) as usize);
    let mut cubes = vec![0; width * depth * height];
    checked(unsafe { raw::read_model(model, materials, cubes.as_mut_ptr(), cubes.len()) });
    Model { width, depth, height, cubes }
}

/// Number of a model, for the libraries that draw one.
#[track_caller]
pub fn find_model(name: &str) -> i32 {
    checked(unsafe { raw::model(name.as_ptr(), name.len()) })
}

/// Number of a `materials` line, for the libraries that draw a model.
#[track_caller]
pub fn find_materials(name: &str) -> i32 {
    checked(unsafe { raw::materials(name.as_ptr(), name.len()) })
}

/// For the libraries: copies the cubes of a model. Returns their number to the right, to the back and down, or nothing when it
/// does not exist.
pub fn copy_model(model: i32, materials: i32, cubes: &mut [u8]) -> Option<[usize; 3]> {
    let found = unsafe { raw::read_model(model, materials, cubes.as_mut_ptr(), cubes.len()) };
    (found >= 0).then(|| [0, 8, 16].map(|shift| (raw::model_size(model) >> shift & 255) as usize))
}

/// For the libraries: a `texture` line of the loaded sprite files, counted from 0. First of the 8 colors that it covers, then
/// numbers of the images of its top and of its sides. Nothing after the last one.
pub fn texture(index: i32) -> Option<(i32, i32, i32)> {
    let color = raw::texture(index, 0);
    (color >= 0).then(|| (color, raw::texture(index, 1), raw::texture(index, 2)))
}

/// Shows a map of a sprite file on a plane, which becomes a plane of tiles. Returns its columns and rows.
#[track_caller]
pub fn show_map(plane: i32, name: &str) -> (i32, i32) {
    let size = checked(unsafe { raw::show_map(plane, name.as_ptr(), name.len()) });
    (size & 0xffff, size >> 16)
}

/// Columns and rows of the cells that have this character in the file of a map: `map_cells("level1", 'L')` tells
/// where lanterns were drawn. The map does not have to be shown.
#[track_caller]
pub fn map_cells(map: &str, letter: char) -> Vec<(i32, i32)> {
    let read = |cells: &mut [u8]| unsafe { raw::map_cells(map.as_ptr(), map.len(), letter as i32, cells.as_mut_ptr(), cells.len()) };
    let count = checked(read(&mut []));
    let mut cells = vec![0; count as usize * 2];
    read(&mut cells);
    cells.chunks_exact(2).map(|c| (i32::from(c[0]), i32::from(c[1]))).collect()
}

/// Shows a whole plane with a `colors` line of a sprite file, or with its own colors again.
#[track_caller]
pub fn plane_colors(plane: i32, colors: Option<&str>) {
    raw::plane_colors(plane, colors.map_or(-1, find_colors));
}

/// How a text is written. `..Default::default()` keeps the usual values.
#[derive(Clone, Copy)]
pub struct TextOptions {
    /// A `font` line of a sprite file. Without it, the usual font.
    pub font: Option<&'static str>,
    /// Size of a pixel of the font: 1 to 16.
    pub zoom: i32,
    /// A `colors` line of a sprite file: replaces the colors of the characters. The color of the text must then be -1.
    pub colors: Option<&'static str>,
}

impl Default for TextOptions {
    fn default() -> Self {
        Self { font: None, zoom: 1, colors: None }
    }
}

/// The name of a font.
impl From<&'static str> for TextOptions {
    fn from(font: &'static str) -> Self {
        Self { font: Some(font), ..Default::default() }
    }
}

/// Writes with a font of a sprite file, `text_with("LEVEL 1", x, y, -1, "title")`, or with more options:
/// `text_with("LEVEL 1", x, y, -1, TextOptions { font: Some("title"), zoom: 2, colors: Some("gold") })`.
/// (x, y) is the top left corner of the first character, and every character has the width of the font. With a color
/// of -1, the characters of a font of a sprite file keep their own colors.
#[track_caller]
pub fn text_with(message: &str, x: i32, y: i32, color: i32, options: impl Into<TextOptions>) {
    let TextOptions { font, zoom, colors } = options.into();
    let font = font.map_or(-1, |font| checked(unsafe { raw::font(font.as_ptr(), font.len()) }));
    let colors = colors.map_or(-1, find_colors);
    assert!((1..=16).contains(&zoom), "the zoom of a text is a whole number from 1 to 16, got {zoom}");
    unsafe { raw::text_full(message.as_ptr(), message.len(), x, y, color, font, zoom, colors) }
}

/// The gamepad of the console: a cross, four buttons on the right (A, B, X, Y), two on the shoulders (L, R), START and SELECT.
#[derive(Clone, Copy)]
pub enum Button {
    Left,
    Right,
    Up,
    Down,
    A,
    B,
    Start,
    Select,
    X,
    Y,
    L,
    R,
    /// Left button of the mouse. It needs `mouse=yes` in cart.txt, and only player 1 has it.
    Click,
    /// Right button of the mouse.
    RightClick,
}

/// True while the button is held.
pub fn button(button: Button) -> bool {
    raw::button(button as i32) != 0
}

/// True only on the frame where the button goes down.
pub fn button_pressed(button: Button) -> bool {
    raw::button_pressed(button as i32) != 0
}

/// True while a player, from 1 to 4, holds the button. Players beyond the first need `players=` in cart.txt.
#[track_caller]
pub fn button_of(player: i32, button: Button) -> bool {
    raw::button(numbered(player, button)) != 0
}

/// True only on the frame where the button of this player goes down.
#[track_caller]
pub fn button_pressed_of(player: i32, button: Button) -> bool {
    raw::button_pressed(numbered(player, button)) != 0
}

/// What is written on this button, on what the player holds: "X" on a keyboard, "CROSS" on a PlayStation gamepad. 8 characters at most, in
/// capitals. It changes when the player plugs a gamepad, so ask again each time the text is drawn. Never write the name of a key yourself. For texts
/// only: the game must play the same whatever the name.
pub fn button_name(button: Button) -> String {
    short_text(|bytes, len| unsafe { raw::button_name(button as i32, bytes, len) })
}

/// The same for a player from 1 to 4.
#[track_caller]
pub fn button_name_of(player: i32, button: Button) -> String {
    let button = numbered(player, button);
    short_text(|bytes, len| unsafe { raw::button_name(button, bytes, len) })
}

/// The name of the four directions together, for a player from 1 to 4: "ARROWS" or "D-PAD".
#[track_caller]
pub fn cross_name(player: i32) -> String {
    const CROSS: i32 = 14;
    let left = numbered(player, Button::Left);
    short_text(|bytes, len| unsafe { raw::button_name(left + CROSS, bytes, len) })
}

/// The language of the player among those of the line `languages=fr,en` of cart.txt, such as "fr": always one of them, the first one for a player who
/// reads none. It does not change during the game. Without this line, an empty text.
pub fn language() -> String {
    short_text(|bytes, len| unsafe { raw::language(bytes, len) })
}

/// 8 characters for a button, 12 for a language.
fn short_text(read: impl Fn(*mut u8, usize) -> i32) -> String {
    let mut bytes = [0; 32];
    let len = read(bytes.as_mut_ptr(), bytes.len());
    String::from_utf8_lossy(&bytes[..len as usize]).into_owned()
}

#[track_caller]
fn numbered(player: i32, button: Button) -> i32 {
    assert!((1..=4).contains(&player), "player {player} does not exist: use 1 to 4");
    assert!(player == 1 || (button as i32) < Button::Click as i32, "only player 1 has a mouse");
    button as i32 + (player - 1) * 16
}

/// The mouse, for a game with the line `mouse=yes` in cart.txt. See [`mouse`].
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Mouse {
    /// Position in pixels of the screen, which it never leaves. -1 for both as long as the mouse has not moved.
    pub x: i32,
    pub y: i32,
    /// Movement since the last frame. While the game holds the mouse it has no limit, and (x, y) does not change.
    pub dx: i32,
    pub dy: i32,
    /// The game holds the mouse: see [`capture_mouse`].
    pub captured: bool,
}

/// Where the mouse is, and how it moves. Its buttons are `Button::Click` and `Button::RightClick`.
pub fn mouse() -> Mouse {
    let [x, y, dx, dy, captured] = [0, 1, 2, 3, 4].map(|part| raw::mouse(part));
    Mouse { x, y, dx, dy, captured: captured != 0 }
}

/// Asks to hold the mouse, to look around in first person: no cursor, no border, only `dx` and `dy`. In a browser it begins
/// with a click of the player, which the page explains, and Escape or another window ends it: pause while `mouse().captured` is
/// false, a click gives it back. `capture_mouse(false)` frees it, for a menu.
pub fn capture_mouse(on: bool) {
    raw::capture_mouse(i32::from(on));
}

/// What shows the position of the mouse.
#[derive(Clone, Copy)]
pub enum Cursor<'a> {
    /// The arrow of the console, which every game has at the start.
    Arrow,
    Hidden,
    /// An image or an animation of a sprite file, and the point of the image that is at the position of the mouse.
    Picture(&'a str, Origin),
}

/// Chooses the cursor, until the next change: `cursor(Cursor::Picture("aim.turn", Origin::Center))`. The console draws it above
/// everything. Asking again for the same one does not start its animation again.
#[track_caller]
pub fn cursor(cursor: Cursor) {
    match cursor {
        Cursor::Arrow => raw::show_cursor(1),
        Cursor::Hidden => raw::show_cursor(0),
        Cursor::Picture(name, origin) => {
            let (origin, x, y) = origin.numbers();
            checked(unsafe { raw::cursor(name.as_ptr(), name.len(), origin, x, y) });
        }
    }
}

/// Keeps a text for the player (scores, progress), found again by [`load`] the next time they play, on the same
/// device. It replaces what was kept before, so give one text with everything: 64 KB at most.
/// Save when something is won, not on every frame.
#[track_caller]
pub fn save(text: &str) {
    checked(unsafe { raw::save(text.as_ptr(), text.len()) });
}

/// What [`save`] kept, or nothing the first time.
pub fn load() -> Option<String> {
    let size = unsafe { raw::load(std::ptr::null_mut(), 0) };
    let mut bytes = vec![0; usize::try_from(size).ok()?];
    unsafe { raw::load(bytes.as_mut_ptr(), bytes.len()) };
    Some(String::from_utf8_lossy(&bytes).into_owned())
}

/// Random integer in `0..limit`. Other numbers each time that somebody plays; trials and replays always give the same.
pub fn random(limit: u32) -> u32 {
    raw::random() as u32 % limit
}

/// Writes in the current bitmap plane. Each character is 4 pixels wide and 5 high, with
/// accents in the 2 lines above `y` and tails in the line below: leave 9 pixels between lines, 7 in capitals
/// without accents. For the width, count `message.chars()`: `len()` counts an accented letter twice.
pub fn text(message: &str, x: i32, y: i32, color: i32) {
    unsafe { raw::text(message.as_ptr(), message.len(), x, y, color) }
}

/// Makes panics readable: without this, a host only sees an `unreachable` trap.
/// [`game!`] does it already.
pub fn report_panics() {
    std::panic::set_hook(Box::new(|info| {
        let message = info.to_string();
        unsafe { raw::fail(message.as_ptr(), message.len()) }
    }));
}

/// Follows a number of the game: `fablecart run` then tells how it changed, frame by frame.
/// Call it on every update, with the score, the lives, a position... It changes nothing for the player.
pub fn watch(name: &str, value: impl Into<f64>) {
    unsafe { raw::watch(name.as_ptr(), name.len(), value.into()) }
}

/// Writes a line to the log, for whoever fixes the game. Needs `debug=yes` in `cart.txt`: otherwise it writes nothing.
pub fn log(message: &str) {
    unsafe { raw::log(message.as_ptr(), message.len()) }
}

/// Turns a plane into a map of 8x8 or 16x16 tiles.
pub fn plane_tiles(plane: i32, columns: i32, rows: i32, size: i32) {
    assert!(raw::plane_tiles(plane, columns, rows, size) != 0, "plane_tiles: planes 0 to 4, 1 to 256 columns and rows, tiles of 8 or 16");
}

/// Fills the whole map with image numbers, row by row. -1 is an empty cell.
pub fn set_map(plane: i32, cells: &[i16]) {
    let ok = unsafe { raw::set_map(plane, cells.as_ptr().cast(), size_of_val(cells)) };
    assert!(ok != 0, "set_map: plane {plane} must be a tile map with exactly {} cells, and each cell an image from 0 to 1023, or -1", cells.len());
}

/// Loads an image from palette indices, row by row.
#[track_caller]
pub fn load_pixels(id: i32, w: i32, h: i32, pixels: &[u8]) {
    let ok = unsafe { raw::load_image(id, w, h, pixels.as_ptr(), pixels.len()) };
    if ok == 0 {
        stop();
    }
}

/// Copies an image to `pixels`. Returns its width and height, or nothing when it does not exist.
pub fn read_image(id: i32, pixels: &mut [u8]) -> Option<(i32, i32)> {
    let size = raw::image_size(id);
    unsafe { raw::read_image(id, pixels.as_mut_ptr(), pixels.len()) };
    (size != 0).then_some((size & 0xffff, size >> 16))
}

/// Copies a block to the current bitmap plane, transparent pixels included.
pub fn draw_pixels(x: i32, y: i32, w: i32, h: i32, pixels: &[u8]) {
    let ok = unsafe { raw::draw_pixels(x, y, w, h, pixels.as_ptr(), pixels.len()) };
    assert!(ok != 0, "draw_pixels: the current plane must be a bitmap, and the size must match the pixels");
}

/// Stops the game with the message of the console when a function failed.
#[track_caller]
fn checked(answer: i32) -> i32 {
    if answer < 0 {
        stop();
    }
    answer
}

#[track_caller]
fn stop() -> ! {
    let mut message = vec![0; 1024];
    let len = unsafe { raw::last_error(message.as_mut_ptr(), message.len()) };
    panic!("{}", String::from_utf8_lossy(&message[..len as usize]));
}

/// Loads every sound and song of the game from text, usually with `include_str!`.
/// The format is described in AGENTS.md.
#[track_caller]
pub fn load_sounds(text: &str) {
    checked(unsafe { raw::load_sounds(text.as_ptr(), text.len()) });
}

/// Loads a WAV file as sample 0 to 63, usually with `include_bytes!`. Together, samples hold 2 MB.
#[track_caller]
pub fn load_wav(sample: i32, file: &[u8]) {
    checked(unsafe { raw::load_wav(sample, file.as_ptr(), file.len()) });
}

/// Loads a computed sample, `rate` values per second, 1000 to 48000.
#[track_caller]
pub fn load_sample(sample: i32, rate: i32, values: &[i16]) {
    checked(unsafe { raw::load_sample(sample, rate, values.as_ptr().cast(), size_of_val(values)) });
}

/// How a sound is played. What is not given keeps its usual value.
#[derive(Clone, Copy, Default)]
pub struct SoundOptions {
    /// In semitones: 60 is C4.
    pub note: Option<f32>,
    /// 0 to 100.
    pub volume: Option<i32>,
    /// -100 for the left, 100 for the right.
    pub pan: Option<i32>,
}

/// A sound that was started. Nothing happens once it is over.
#[derive(Clone, Copy)]
pub struct Sound(i32);

/// Plays a sound by its name. 16 sounds are heard together, notes of the song included:
/// beyond that, the one with the lowest priority is cut.
#[track_caller]
pub fn play_sound(name: &str, options: SoundOptions) -> Sound {
    let (note, volume, pan) = (options.note.unwrap_or(-1.0), options.volume.unwrap_or(100), options.pan.unwrap_or(0));
    Sound(checked(unsafe { raw::play_sound(name.as_ptr(), name.len(), note, volume, pan) }))
}

impl Sound {
    /// Changes the sound while it plays.
    pub fn tune(self, options: SoundOptions) {
        raw::tune_sound(self.0, options.note.unwrap_or(-1.0), options.volume.unwrap_or(-1), options.pan.unwrap_or(i32::MIN));
    }

    /// Ends the sound, with its release. Needed for the sounds with `length=hold`.
    pub fn stop(self) {
        raw::stop_sound(self.0);
    }
}

/// Plays a song again and again, in place of the current one.
#[track_caller]
pub fn play_music(name: &str) {
    checked(unsafe { raw::play_music(name.as_ptr(), name.len(), 1) });
}

/// Plays a song once, in place of the current one.
#[track_caller]
pub fn play_music_once(name: &str) {
    checked(unsafe { raw::play_music(name.as_ptr(), name.len(), 0) });
}

/// Loads an image drawn as text: `.` is transparent, `0`-`9` and `a`-`z` are colors 0 to 35.
#[track_caller]
pub fn load_image(id: i32, rows: &[&str]) {
    let width = rows.first().map_or(0, |row| row.len());
    for (index, row) in rows.iter().enumerate() {
        assert!(row.len() == width, "image {id}: row {index} has {} pixels, expected {width}", row.len());
    }
    let pixels: Vec<u8> = rows
        .iter()
        .flat_map(|row| row.bytes())
        .map(|c| (c as char).to_digit(36).unwrap_or(0) as u8)
        .collect();
    load_pixels(id, width as i32, rows.len() as i32, &pixels);
}
