/**
 * Landscape seen from above ground, drawn from a map of heights: a smooth ground, or cubes.
 * On top of it, objects made of cubes: ships, trees, characters, pieces of an explosion.
 *
 * The map has 256x256 cells and repeats endlessly. x goes right and y goes down on the map,
 * z goes up. Angles are in degrees: 0 looks towards the top of the map, 90 towards its right.
 */
declare module "voxel" {
  /**
   * Invents a landscape with lakes and mountains. It takes 56 palette entries, from `firstColor`: 8 shades each for water, sand,
   * grass, forest, earth, rock and snow.
   */
  export function landscape(seed: number, firstColor: number): void;
  /**
   * Uses your own map: two images of 256x256 pixels, loaded with loadPixels.
   * One holds the heights, the other one the colors. `scale` multiplies the heights (0.25 is a good start).
   */
  export function load(heightsImage: number, colorsImage: number, scale: number): void;
  /**
   * Chooses how the ground looks: 0 for a smooth ground (at the start), or cubes of 2, 4, 8 or 16 cells.
   * With your own map, the color of a cell is the top of the cube. Its sides use the palette entries
   * 3 and 5 places before, and the edges 2 places before their face: give each material 8 entries,
   * from dark to light, and use the last one in the map.
   *
   * Cubes can have textures, without anything in the code: `texture` lines of a sprite file, for the colors that it names.
   *
   *     palette grounds  grass=56:shades(5fae45) earth=72:shades(7a6a52)
   *     texture grass    top=blocks.grass  side=blocks.turf
   *
   * Every cube whose color in the map is one of these 8 is then covered with two images of the size of a cube: 4x4, 8x8 or 16x16
   * pixels. Without `side=`, the top is everywhere. A side twice as high has a second drawing, for the cubes below the first one.
   * Draw the images as they are seen from above, with the 3 lightest shades of any material: the sides are darkened.
   */
  export function blocks(size: 0 | 2 | 4 | 8 | 16): void;
  /** Height of the ground at (x, y), as it is drawn. */
  export function height(x: number, y: number): number;
  /**
   * Draws the landscape in the bitmap plane selected with drawTo. The sky stays transparent.
   * `horizon` is the screen line at eye level: move it to look up or down.
   * `distance` is how far one can see, up to 400: 200 is a good start.
   * A point `ahead` cells in front of the eye, `right` cells to the right and at height `h` is drawn at
   * column 160 + right * 160 / ahead, line horizon + (z - h) * 160 / ahead.
   */
  export function draw(x: number, y: number, z: number, angle: number, horizon: number, distance: number): void;
  /** Same as `draw`, without the ground: an empty picture, seen from there. For games that only use models. */
  export function look(x: number, y: number, z: number, angle: number, horizon: number, distance: number): void;

  export interface ModelOptions {
    /** Side of a cube, in cells of the map. 1 by default. */
    size?: number;
    /** Turns the object like the camera, in degrees. With the angle of the camera, one sees its back; 180 more shows its front. */
    angle?: number;
    /** Raises its front, in degrees. */
    pitch?: number;
    /** Lowers its right side, in degrees. */
    roll?: number;
    /** Paints it with a single material, for a hit: the first of its 8 colors, such as color("white"). */
    flash?: number;
    /** Another `materials` line, for an enemy of another kind. Only for drawModel. */
    materials?: string;
  }
  /**
   * Draws an object made of cubes, where it stands in the world. The ground and the other models hide what is behind them.
   * x, y and z are its center. The object is a `model` line of a sprite file, loaded with loadSprites:
   *
   *     palette   day    red=80:shades(e83c3c) gold=88:shades(ffe048)
   *     materials ship   r=red y=gold
   *     model     plane  file=assets/models/plane.txt  size=5x4  materials=ship
   *
   * The file has one drawing of 5x4 letters for each layer, from the top of the object to its bottom. A layer is seen from
   * above, its first row is the front. "." is empty. With view=front depth=3, the file is one drawing of what one sees in
   * front of the object, 3 cubes thick: a sign, a gift, a letter.
   *
   *     drawModel("plane", x, y, z, { size: 2, angle: 90 });
   *
   * Call it after `draw` or `look`, with the same plane selected, and before drawing anything else in that plane.
   */
  export function drawModel(model: string, x: number, y: number, z: number, options?: ModelOptions): void;
  /**
   * Same thing for a model that the game computes or breaks: an image, loaded with loadPixels, cut into `layers` of the same
   * height, one below the other. The pixels are those of `cubes` in readModel: the first of the 8 colors of a material, or 0.
   */
  export function drawModelImage(image: number, layers: number, x: number, y: number, z: number, options?: Omit<ModelOptions, "materials">): void;
  /**
   * Draws one cube, with the same rules: pieces of an explosion, bullets, smoke. `color` is the first of the 8 colors of a
   * material, from dark to light.
   */
  export function drawCube(x: number, y: number, z: number, size: number, color: number): void;

  /**
   * Finds where a point of the world is in the last picture drawn. Returns 0 when it is hidden
   * or out of sight. After a 1, read screenX, screenY and scale to place a sprite.
   * The map repeats: a point more than 400 cells away stands for its nearest copy.
   */
  export function project(x: number, y: number, z: number): 0 | 1;
  export function screenX(): number;
  export function screenY(): number;
  /** Size on the screen of one map cell, in pixels: use it as a zoom. */
  export function scale(): number;
}
