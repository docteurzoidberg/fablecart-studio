// Console functions available to TypeScript cartridges.
// main.ts must export init(), called once, and update(), called 60 times per second, or 30 with `fps=30` in cart.txt.

declare module "cart-sdk" {
  /** The gamepad of the console: a cross, four buttons on the right (A, B, X, Y), two on the shoulders (L, R), START and SELECT. */
  export type Button = "left" | "right" | "up" | "down" | "a" | "b" | "x" | "y" | "l" | "r" | "start" | "select" | MouseButton;
  /** Left and right buttons of the mouse. They need `mouse=yes` in cart.txt, and only player 1 has them. */
  export type MouseButton = "click" | "rightclick";
  /** Players beyond the first need `players=` in cart.txt. */
  export type Player = 1 | 2 | 3 | 4;

  /**
   * The picture is made of planes, back to front: 0, 1, 2, 3, then WINDOW, which never scrolls.
   * Color 0 is transparent; behind everything, palette entry 0 is the backdrop.
   * At the start, planes 0 and WINDOW are bitmaps and the others are off.
   */
  export type Plane = 0 | 1 | 2 | 3 | 4;
  /** The fixed plane, for scores and dialogs. */
  export const WINDOW: 4;

  /** Changes a palette entry (0 to 255). `rgb` is 0xRRGGBB. */
  export function setColor(index: number, rgb: number): void;

  /** Loads an image (0 to 1023) drawn as text: "." is transparent, 0-9 and a-z are colors 0 to 35. */
  export function loadImage(image: number, rows: readonly string[]): void;
  /** Loads an image from palette indices, row by row. */
  export function loadPixels(image: number, width: number, height: number, pixels: readonly number[]): void;

  export interface Flip {
    flipX?: boolean;
    flipY?: boolean;
  }
  /**
   * A point of an image: a corner, the middle of a side ("bottom" is the feet of a character), the center, or
   * [x, y] in its pixels.
   */
  export type Origin =
    | "topleft" | "top" | "topright" | "left" | "center" | "right" | "bottomleft" | "bottom" | "bottomright"
    | readonly [number, number];
  export interface SpriteOptions extends Flip {
    /** The plane just behind the sprite. 3 by default: in front of every scrolling plane. */
    priority?: Plane;
    /** Degrees, clockwise, around the origin. Without an origin, around the center of the image. */
    angle?: number;
    /** 1 is the normal size. The origin stays in place. */
    zoom?: number;
    /** The point of the image that goes to (x, y), and stays there when it turns, grows or flips. */
    origin?: Origin;
    /** A `colors` line of a sprite file: the same image in other colors. */
    colors?: string;
    /** For an animation: the frame when it started, kept from frame(). 0 by default. */
    since?: number;
  }
  /**
   * Shows an image for this frame only: a number, or the name of a sheet (its first image), of an animation or of an
   * image, such as "hero.walk". (x, y) is its top left corner, unless `origin` is given. At most 512 per frame.
   * x and y may be fractions: they are rounded down. With an odd size, the pixel in the middle is the one at (x, y).
   */
  export function sprite(image: number | string, x: number, y: number, options?: SpriteOptions): void;

  /**
   * Loads a file of the game whose name ends with "sprites.txt". One line per thing, and "#" begins a comment:
   *
   *   palette day    000000 1a1c2c f4f4f4 38b764       colors of the entries 0, 1, 2... in RRGGBB
   *   palette day    navy=65:16203a 80=shades(e83c3c)  entry 65, named navy; entries 80 to 87, from dark to light
   *   palette night  from=day 3=1f6f50                 the same, except entry 3
   *   palette dusk   from=day tint=60688a              every color multiplied by this one: ffffff changes nothing
   *   colors  red    0 1 2 12                          pixel 1 shows entry 1, 2 shows 2, 3 shows 12
   *   colors  hurt   all=2                             every pixel shows entry 2
   *   colors  gold   17=navy 18=9                      pixel 17 shows navy, 18 shows 9, the others do not change
   *
   *   sheet hero        file=assets/sheets/hero.txt   size=16x16     images of the same size, numbered from 0
   *   anim  hero.walk   frames=0-3    speed=8                 8 images per second
   *   anim  hero.jump   frames=4,5,5  speed=12  loop=no       stays on its last image
   *   image hero.hurt   frame=6                               a name for one image
   *   font  title       file=assets/sheets/title.txt  size=8x8  chars="ABCDEFGHIJKLMNOPQRSTUVWXYZ !"
   *
   *   sheet hud         file=assets/sheets/hud.png               a PNG with images of any size
   *   image hud.heart   at=8,0  size=7x6                         left column, top row, then the size
   *   sheet things      file=assets/sheets/things.txt            the same in text: an empty line between two images
   *   image things.key  frame=0
   *
   *   sheet world       file=assets/sheets/world.png  size=8x8
   *   tiles world       "#"=3 "="=4 "o"=world.stone "S"=.     image of each character, "." for an empty cell
   *   map   level1      file=assets/maps/level1.txt   sheet=world    drawn with these characters
   *
   *   materials ship    r=80 y=88 w=96                       cubes: first of the 8 colors of each letter
   *   model drone       file=assets/models/drone.txt  size=9x5  materials=ship       layers of 9x5 cubes, from top to bottom
   *   model gift        file=assets/models/gift.txt   size=7x7  materials=ship  view=front  depth=3      seen from its front
   *   texture grass     top=blocks.grass  side=blocks.turf              covers the ground cubes of this color in a landscape
   *
   * Animations and images are named SHEET.NAME, anywhere in the file of their sheet. Frames start at 0, may repeat, and
   * may go down: 3-0. Long `palette` and `tiles` lines go on with another line that has the same name.
   * A picture file is a PNG, or text: "." is transparent, 0-9 and a-z are colors 0 to 35, images follow each other
   * from top to bottom, with an empty line or a "#" comment between two of them if wanted.
   * A map file has one character per tile, and "." is an empty cell. It has no comments. Two characters may show the same
   * image: one of them can then be a mark for mapCells, such as "S" where the player starts.
   * Files are checked by "fablecart build", even those that the game does not load.
   */
  export function loadSprites(file: string): void;
  /** Frees what a sprite file loaded, for example at the end of a level. */
  export function unloadSprites(file: string): void;
  /**
   * Number of an image, for setTile, getTile and sprite: image("world", 3) is the fourth one of a sheet, and
   * image("world.stone") the one that an `image` line names. -1 when it is empty. One that does not exist stops the game.
   */
  export function image(name: string, index?: number): number;
  /** Replaces the whole palette by one of a sprite file. */
  export function usePalette(name: string): void;
  /**
   * Replaces the whole palette by a mix of two others, for a dawn or a fade: a `part` of 0 is the first one, 1 the second
   * one. Call it when the part changes.
   */
  export function mixPalettes(from: string, to: string, part: number): void;
  /**
   * Number of a color that a palette names, for rect, text or setColor: color("navy") after a line such as
   * `palette day navy=65:16203a`. It is the same in every palette: ask once, in init().
   */
  export function color(name: string): number;
  /** Size of an image: a number, or a name as for sprite. 0 when it is empty. */
  export function imageSize(image: number | string): { width: number; height: number };
  /**
   * Reads the cubes of a model, to break it into pieces or to draw it in another way. To show it, the voxel library takes its
   * name. Layers from the top, rows from the front, then from left to right: the cube (x, y, z) is
   * cubes[(z * depth + y) * width + x]. Each one is the first of the 8 colors of its material, or 0 for an empty place.
   */
  export function readModel(name: string, materials?: string): { width: number; depth: number; height: number; cubes: number[] };
  /** Shows a map of a sprite file on a plane, which becomes a plane of tiles. Returns its size, in tiles. */
  export function showMap(plane: Plane, name: string): { columns: number; rows: number };
  /**
   * The cells that have this character in the file of a map, in reading order: mapCells("level1", "L") tells where
   * lanterns were drawn. The map does not have to be shown.
   */
  export function mapCells(map: string, letter: string): { column: number; row: number }[];
  /** Shows a whole plane with a `colors` line of a sprite file. Without a name, it has its own colors again. */
  export function planeColors(plane: Plane, colors?: string): void;

  /** Hides a plane and forgets its content. */
  export function planeOff(plane: Plane): void;
  /** Turns a plane into a 320x240 bitmap for clear, rect and text. It keeps its content between frames. */
  export function planeBitmap(plane: Plane): void;
  /** Turns a plane into a map of 8x8 or 16x16 tiles, which repeats endlessly. */
  export function planeTiles(plane: Plane, columns: number, rows: number, tileSize: 8 | 16): void;
  /** Fills the whole map with image numbers, row by row. -1 is an empty cell. */
  export function setMap(plane: Plane, cells: readonly number[]): void;
  export function setTile(plane: Plane, column: number, row: number, image: number, flip?: Flip): void;
  /** Image number of a cell, or -1 when it is empty or outside of the map. */
  export function getTile(plane: Plane, column: number, row: number): number;

  /** Shows the plane from its pixel (x, y). Cancels transform and floor. */
  export function scroll(plane: Plane, x: number, y: number): void;
  /** Shifts one screen line (0 to 239) of a plane, for waves and parallax. Stays until changed, and does nothing during transform and floor. */
  export function scrollLine(plane: Plane, line: number, offset: number): void;
  /**
   * Shows a plane through a camera above its pixel (x, y), which is at the center of the screen.
   * `angle` turns the camera clockwise, so the picture turns the other way: 0 has the top of the map up,
   * 90 has its right side up. A zoom of 2 doubles the size.
   */
  export function transform(plane: Plane, x: number, y: number, angle: number, zoom: number): void;
  /**
   * Shows a plane as a floor in perspective, below the screen line `horizon`.
   * The camera is above pixel (x, y) and looks towards `angle`: 0 is up on the map, 90 is right.
   * `height` is how high it is, in pixels of the map, 1 to 1024: a point at `d` pixels ahead is on the line horizon + height * 160 / d.
   */
  export function floor(plane: Plane, x: number, y: number, angle: number, height: number, horizon: number): void;

  /** Selects the bitmap plane that receives clear, rect and text. Every frame starts with plane 0. */
  export function drawTo(plane: Plane): void;
  export function clear(color: number): void;
  export function rect(x: number, y: number, width: number, height: number, color: number): void;
  export interface TextOptions {
    /** A `font` line of a sprite file. Without it, the usual font. */
    font?: string;
    /** Size of a pixel of the font: a whole number from 1 to 16. */
    zoom?: number;
    /** A `colors` line of a sprite file: replaces the colors of the characters. The color of the text must then be -1. */
    colors?: string;
  }
  /**
   * Each character is 4 pixels wide and 5 high, with accents in the 2 lines above `y` and tails in the line below:
   * leave 9 pixels between lines, 7 in capitals without accents.
   * With a `font` of a sprite file, (x, y) is the top left corner of the first character, every character has the
   * width of the font, and a color of -1 keeps the colors of the characters: text("LEVEL 1", 8, 8, -1, "title"), or
   * text("LEVEL 1", 8, 8, -1, { font: "title", zoom: 2, colors: "gold" }).
   */
  export function text(message: string, x: number, y: number, color: number, options?: string | TextOptions): void;

  /** True while the button is held. */
  export function button(button: Button, player?: Player): boolean;
  /** True only on the frame where the button goes down. */
  export function buttonPressed(button: Button, player?: Player): boolean;
  /**
   * What is written on this button, on what this player holds: "X" on a keyboard, "CROSS" on a PlayStation gamepad. `"cross"` is the name of the
   * four directions together, "ARROWS" or "D-PAD". 8 characters at most, in capitals. It changes when the player plugs a gamepad, so ask again each time
   * the text is drawn: text(`PRESS ${buttonName("a")} TO JUMP`, 8, 8, 7). Never write the name of a key yourself. For texts only: the game must play
   * the same whatever the name.
   */
  export function buttonName(button: Button | "cross", player?: Player): string;
  /**
   * The language of the player among those of the line `languages=fr,en` of cart.txt, such as "fr": always one of them, the first one for a player who
   * reads none. It does not change during the game. Without this line, an empty text.
   */
  export function language(): string;

  /** The mouse, for a game with the line `mouse=yes` in cart.txt. */
  export interface Mouse {
    /** Position in pixels of the screen, which it never leaves. -1 for both as long as the mouse has not moved. */
    x: number;
    y: number;
    /** Movement since the last frame. While the game holds the mouse it has no limit, and (x, y) does not change. */
    dx: number;
    dy: number;
    /** The game holds the mouse: see captureMouse. */
    captured: boolean;
  }
  /** Where the mouse is, and how it moves. Its buttons are read with `button("click")` and `buttonPressed("rightclick")`. */
  export function mouse(): Mouse;
  /**
   * Asks to hold the mouse, to look around in first person: no cursor, no border, only `dx` and `dy`. In a browser it
   * begins with a click of the player, which the page explains, and Escape or another window ends it: pause while
   * `mouse().captured` is false, a click gives it back. `captureMouse(false)` frees it, for a menu.
   */
  export function captureMouse(on: boolean): void;
  /**
   * Chooses the cursor, until the next change: an image or an animation of a sprite file. `origin` is the point of the
   * image that is at the position of the mouse, its top left corner by default. The console draws it above everything.
   * Asking again for the same one does not start its animation again.
   */
  export function cursor(image: string, options?: { origin?: Origin }): void;
  /** `cursor(false)` hides it, `cursor()` gives the arrow of the console again. */
  export function cursor(shown?: boolean): void;

  /**
   * Keeps a value for the player (scores, progress), found again by load() the next time they play, on the same device.
   * It replaces what was kept before, so give one object with everything: 64 KB at most, as JSON.
   * Save when something is won, not on every frame.
   */
  export function save(value: unknown): void;
  /** What save() kept, or undefined the first time: `const best = load<{ best: number }>()?.best ?? 0`. */
  export function load<T = unknown>(): T | undefined;

  /**
   * Loads every sound and song of the game from a text file of its folder, usually "sounds.txt".
   * One line per sound, then songs with one line per track:
   *
   *   echo delay=250 feedback=35 volume=50
   *   sound lead wave=square duty=25 attack=5 decay=80 sustain=60 release=100 echo=30
   *   sound coin wave=square notes=B5,E6 step=70 length=300
   *   sound snare sample=0
   *
   *   song theme tempo=132 beats=2
   *   lead:  C4 - E4 . G4! - - - | A4 - - - G4 - - .
   *   snare: . . . . x . . .     | . . . . x . . x
   *
   * Waves: square, triangle, saw, sine, noise, shape=32 digits from 0 to f, or sample=NUMBER.
   * Settings, with the value used when it is missing: volume=70, pan=0 (-100 to 100), duty=50; attack=2,
   * decay=100, release=60 (ms), sustain=60 (percent); length=100 (ms, or hold); note=C4, or notes=C4,E4 with
   * step=60 (ms each); slide=0 (semitones per second), vibrato=0 (hundredths of a semitone), speed=6 (vibrato
   * waves per second); echo=0 (percent), priority=5 (0 to 9, songs have 3), loop=no (samples).
   * A sample plays to its end, at its own level, unless length= or sustain= says otherwise.
   * A step of a song is a note, "x" for the usual note of the sound, "-" to hold, "." for silence, and "!" after
   * a note makes it louder. There are 4 steps per beat and 4 beats per bar, unless the song says steps= or beats=.
   * Lines with the same name follow each other. "lead#2:" is a second track with the sound "lead".
   * A shorter track repeats. "#" at the start of a word begins a comment.
   */
  export function loadSounds(file: string): void;
  /** Loads a WAV file of the game as sample 0 to 63. Together, samples hold 2 MB: 21 seconds at 48000 Hz. */
  export function loadWav(sample: number, file: string): void;
  /** Loads a computed sample: values from -1 to 1, `rate` of them per second, 1000 to 48000. */
  export function loadSample(sample: number, rate: number, values: readonly number[]): void;

  type Digit = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  export type Note = `${"A" | "B" | "C" | "D" | "E" | "F" | "G"}${"" | "#" | "b"}${Digit}`;
  export interface SoundOptions {
    /** "C4", "F#3", "Bb2", or a number of semitones where 60 is C4. The note of the sound by default. */
    note?: Note | number;
    /** 0 to 100. 100 by default. */
    volume?: number;
    /** -100 is left, 100 is right. */
    pan?: number;
  }
  /**
   * Plays a sound by its name. 16 sounds are heard together, notes of the song included: beyond that, the one with
   * the lowest priority is cut. Returns a number for tuneSound and stopSound, or 0 when the sound was not played.
   */
  export function playSound(name: string, options?: SoundOptions): number;
  /** Changes a sound while it plays: an engine, for example. What is not given stays as it is. */
  export function tuneSound(sound: number, options: SoundOptions): void;
  /** Ends a sound, with its release. Needed for the sounds with length=hold. */
  export function stopSound(sound: number): void;
  /** Plays a song again and again, in place of the current one. */
  export function playMusic(name: string, options?: { loop?: boolean }): void;
  export function stopMusic(): void;

  /** Number of frames since the start. */
  export function frame(): number;
  /** Random integer from 0 to `limit` - 1. Other numbers each time that somebody plays; trials and replays always give the same. */
  export function random(limit: number): number;
  /**
   * Follows a number of the game: "fablecart run" then tells how it changed, frame by frame.
   * Call it on every update, with the score, the lives, a position... It changes nothing for the player.
   */
  export function watch(name: string, value: number | boolean): void;
  /**
   * Writes a line to the log, for whoever fixes the game. For an object, use JSON.stringify.
   * Needs `debug=yes` in `cart.txt`: otherwise it writes nothing.
   */
  export function log(...values: unknown[]): void;
}

declare const console: { log(...values: unknown[]): void };
