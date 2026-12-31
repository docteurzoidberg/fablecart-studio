#!/usr/bin/env python3
"""Paints the picture of the demo once, and writes its four palettes. Needs Pillow.

    python3 make_art.py

A pixel of the picture says which entry of the palette it shows, never a color: scene.png looks strange, and that is normal.
"""
import json
import math
import random
from pathlib import Path

from PIL import Image

GAME = Path(__file__).parent / "game"
WIDTH, HEIGHT = 320, 240
random.seed(11)

BANDS, BAND = 24, 6  # the sky: 24 bands of 6 lines
PLACES = 18  # where the sun and the moon can be
WATER, FALL, FIRE = 16, 12, 8

# First entry of each group.
first: dict[str, int] = {}
following = 1


def group(name: str, size: int) -> int:
    global following
    first[name] = following
    following += size
    return first[name]


INK = group("ink", 3)
SKY = group("sky", BANDS)
DISC = group("disc", PLACES * 3)
STAR = group("star", 16)
FAR = group("far", 4)
HILL = group("hill", 4)
CLIFF = group("cliff", 5)
TREE = group("tree", 5)
GRASS = group("grass", 5)
PATH = group("path", 3)
WALL = group("wall", 4)
ROOF = group("roof", 4)
WOOD = group("wood", 3)
WINDOW = group("window", 4)
RIVER = group("river", WATER)
FALLS = group("falls", FALL)
FOAM = group("foam", 4)
FLAME = group("flame", FIRE)
GLOW = group("glow", 6 * 5)  # 6 rings around the fire, each with the 5 greens of the grass
SMOKE = group("smoke", 8)
FLY = group("fly", 4)

picture = [[SKY + min(BANDS - 1, y // BAND) for _ in range(WIDTH)] for y in range(HEIGHT)]


def put(x: float, y: float, entry: int) -> None:
    if 0 <= x < WIDTH and 0 <= y < HEIGHT:
        picture[int(y)][int(x)] = entry


def noise(seed: int, x: float) -> float:
    """Smooth random line, from -1 to 1."""
    def at(i: int) -> float:
        return random.Random(seed * 7919 + i).uniform(-1, 1)
    whole, part = math.floor(x), x - math.floor(x)
    part = part * part * (3 - 2 * part)
    return at(whole) * (1 - part) + at(whole + 1) * part


def rough(seed: int, x: float) -> float:
    return noise(seed, x) + noise(seed + 1, x * 2.1) / 2 + noise(seed + 2, x * 4.3) / 4 + noise(seed + 3, x * 9) / 8


def dither(x: int, y: int) -> float:
    return ([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5


def shade(base: int, count: int, value: float, x: int, y: int) -> int:
    return base + max(0, min(count - 1, math.floor(value + dither(x, y) * 0.9)))


# Stars, then the places of the sun, which hide them.
for _ in range(110):
    x, y = random.randrange(WIDTH), random.randrange(16 * BAND)
    put(x, y, STAR + y // BAND)
places = []
for i in range(PLACES):
    part = i / (PLACES - 1)
    x, band = round(14 + part * 292), round(16 - 14.5 * math.sin(math.pi * part) ** 0.8)
    places.append(band)
    for dy in range(18):
        for dx in range(-9, 9):
            if math.hypot(dx + 0.5, dy - 8.5) <= 8.4:
                put(x + dx, band * BAND + dy, DISC + i * 3 + dy // BAND)

# Mountains with snow, then hills with woods.
far = [104 - 34 * abs(rough(3, x / 62)) - 14 * math.sin(x / 52) for x in range(WIDTH)]
for x in range(WIDTH):
    slope = far[min(WIDTH - 1, x + 3)] - far[max(0, x - 3)]
    for y in range(int(far[x]), 160):
        deep = y - far[x]
        if deep < 9 + 5 * noise(20, x / 5) and far[x] < 88:
            entry = FAR + 3 if slope + 8 * noise(31, (x + y) / 7) < 2 else FAR + 2
        else:
            entry = shade(FAR, 2, 1.0 - slope * 0.12 + 0.8 * noise(40 + y // 9, x / 9), x, y)
        put(x, y, entry)
hill = [132 - 16 * rough(9, x / 70) for x in range(WIDTH)]
for x in range(WIDTH):
    top = hill[x] - 3 * abs(math.sin(x * 0.9 + 2 * noise(50, x / 6)))
    for y in range(int(top), 176):
        put(x, y, shade(HILL, 4, 3.0 - (y - top) / 11 + noise(60 + y // 4, x / 4), x, y))

# The river: from the foot of the falls, on the right, to the bottom left corner.
def river(y: float) -> tuple[float, float]:
    """Middle and half width of the water on a line."""
    part = max(0.0, (y - 168) / 72)
    return 247 - 120 * part**1.35 - 16 * math.sin(part * 5), 13 + 50 * part**1.5


for y in range(160, HEIGHT):
    for x in range(WIDTH):
        middle, half = river(y)
        light = 2.4 + 1.1 * noise(70 + y // 5, x / 13) + 0.8 * noise(90 + y // 2, x / 3) - (y - 160) / 60
        put(x, y, shade(GRASS, 5, light, x, y))
        edge = abs(x - middle) + 2 * noise(110 + (x > middle), y / 5)
        if y >= 168 and edge < half + 3 + (y - 160) / 20:
            put(x, y, shade(PATH, 3, 1.6 + noise(130 + y // 2, x / 3), x, y))
        if y >= 168 and edge < half:
            # Numbers grow against the current: the colors go down the river.
            wave = (y - 168) * 0.62 + 2.4 * math.sin(x / (7 + (y - 160) / 9) + y / 9) + 1.6 * noise(140 + y // 3, x / 9)
            put(x, y, RIVER + int(-wave * 1.2) % WATER)
            if half - edge < 1.6:
                put(x, y, FOAM + (x // 3 + y // 2) % 4)

# The cliff and its falls.
for x in range(196, WIDTH):
    top = 100 + 10 * noise(150, x / 12) + (max(0, 222 - x) * 1.6)
    for y in range(int(top), 172 + int(4 * noise(151, x / 6))):
        crack = noise(160 + x // 7, y / 9) + noise(180 + y // 10, x / 5)
        put(x, y, shade(CLIFF, 5, 2.5 + 1.2 * crack - (x - 250) / 60 + (1.5 if y - top < 3 else 0), x, y))
        if y - top < 4 + 2 * noise(190, x / 3):
            put(x, y, shade(GRASS, 5, 2.6 + noise(191, x / 2), x, y))
for x in range(236, 259):
    streak = random.random() * 5
    for y in range(101 + abs(x - 247) // 4, 171):
        if abs(x - 247) < 8 + (y - 100) / 20 + noise(200, y / 6):
            put(x, y, FALLS + int(-y * 0.55 + streak + 2 * noise(210, x / 2)) % FALL)
for _ in range(150):
    angle, away = random.uniform(math.pi, 2 * math.pi), random.random() ** 0.7
    put(247 + math.cos(angle) * away * 19, 174 + math.sin(angle) * away * 9 + random.randrange(4), FOAM + random.randrange(4))


def house(x: int, y: int, width: int, height: int, light: int, smoke: bool) -> None:
    """(x, y) is the bottom left corner."""
    roof = width // 2 + 3
    if smoke:
        for i in range(8 * 6):
            wide, sway = 2 + i / 14, 5 * math.sin(i / 9) * i / 48 + i / 7
            for dx in range(-6, 7):
                if abs(dx) + random.random() < wide:
                    put(x + width - 6 + sway + dx, y - height - roof - 3 - i, SMOKE + 7 - (i // 6) % 8 if random.random() < 0.92 - i / 90 else picture[y - height - roof - 3 - i][int(x + width - 6 + sway + dx)])
        for dy in range(9):
            for dx in range(4):
                put(x + width - 8 + dx, y - height - roof + dy, WALL + (0 if dx == 3 else 1))
    for dy in range(height):
        for dx in range(width):
            beam = dx in (0, width - 1) or dy == height - 1 or dx == width // 2
            put(x + dx, y - 1 - dy, WOOD if beam else shade(WALL, 4, 3.1 - dx / width * 1.5 - (1.2 if dy > height - 4 else 0), dx, dy))
    for dy in range(roof):
        for dx in range(-3 + dy, width + 3 - dy):
            tile = 1 if (dy % 3 == 2 or (dx + dy // 3 * 2) % 5 == 0) else 0
            put(x + dx, y - height - 1 - dy, ROOF + max(0, (3 if dx < width / 2 else 2) - tile - (1 if dy == 0 else 0)))
    for wx in (width // 4 - 2, width * 3 // 4 - 2):
        for dy in range(6):
            for dx in range(5):
                put(x + wx + dx, y - height + 3 + dy, WOOD + 1 if dx in (0, 4) or dy in (0, 5) else WINDOW + light)
    if height > 17:
        for dy in range(9):
            for dx in range(6):
                put(x + width // 2 - 3 + dx, y - 1 - dy, WOOD if dx in (0, 5) or dy == 8 else WOOD + 1)


def fir(x: int, y: int, height: int) -> None:
    for dy in range(height):
        level = dy / height
        wide = (1 - level) * height * 0.30 + 1.2 * ((dy * 7 // height) % 2) + 0.6
        for dx in range(-int(wide) - 1, int(wide) + 2):
            if abs(dx) <= wide - random.random() * 0.8:
                put(x + dx, y - 3 - dy, shade(TREE, 5, 2.4 - 1.7 * dx / max(1, wide) + 0.9 * random.uniform(-1, 1) - (1 if (dy * 7 / height) % 1 < 0.3 else 0), x + dx, dy))
    for dy in range(4):
        put(x, y - dy, WOOD)
        put(x + 1, y - dy, WOOD)


for x, y, height in [(8, 172, 34), (24, 169, 26), (196, 172, 24), (208, 176, 30), (178, 168, 20), (305, 182, 40), (288, 178, 28), (120, 166, 22), (132, 168, 26)]:
    fir(x, y, height)
house(42, 178, 30, 16, 0, True)
house(148, 176, 26, 14, 1, False)
house(84, 184, 36, 19, 2, True)

# The path of the village, and a camp fire in front of it.
FX, FY = 62, 212
for y in range(192, HEIGHT):
    for x in range(140):
        away = math.hypot(x - FX, (y - FY) * 1.9)
        if away < 52 and picture[y][x] in range(GRASS, PATH):
            ring = int((away + 4 * dither(x, y) * 2) / 9)
            if ring < 6:
                put(x, y, GLOW + max(0, ring) * 5 + picture[y][x] - GRASS)
for dx in range(-9, 10):
    for dy in range(4):
        if (dx + dy * 3) % 7 != 0 and abs(dx) < 10 - dy:
            put(FX + dx, FY + 2 - dy, WOOD + (1 if dy % 2 else 0))
for dy in range(25):
    wide = 7.2 * math.sin(math.pi * min(1, (dy + 5) / 30)) ** 0.8 * (1 - dy / 30)
    for dx in range(-9, 10):
        lean = 1.6 * math.sin(dy / 4)
        if abs(dx - lean) < wide + 1.2 * noise(230 + dy, dx / 2):
            put(FX + dx, FY - 1 - dy, FLAME + int(dy * 0.55 + abs(dx - lean) * 0.8 + noise(260 + dx, dy / 3)) % FIRE)


def person(x: int, y: int, flip: bool) -> None:
    rows = ["..##...", ".####..", ".####..", "..##...", ".####..", "######.", "######.", "#####..", "########", "########"]
    for dy, row in enumerate(rows):
        for dx, dot in enumerate(row):
            if dot == "#":
                side = dx if not flip else 7 - dx
                put(x + side, y - 10 + dy, ROOF + 1 if 3 < dy < 8 else WOOD + 2 if dy < 4 else TREE + 1)


person(FX - 27, FY + 3, False)
person(FX + 19, FY + 4, True)
for _ in range(46):
    x, y = random.randrange(WIDTH), random.randrange(180, 236)
    if picture[y][x] in range(GRASS, PATH):
        put(x, y, FLY + random.randrange(4))
for x, y, height in [(300, 238, 62), (322, 244, 70), (276, 246, 44)]:
    fir(x, y, height)


def paint_color(entry: int) -> tuple[int, int, int]:
    """A color of its own for each entry, that no real palette has."""
    return (entry * 53 % 256, entry, 255 - entry)


scene = Image.new("RGB", (WIDTH, HEIGHT))
scene.putdata([paint_color(entry) for row in picture for entry in row])
(GAME / "assets/sheets").mkdir(parents=True, exist_ok=True)
scene.save(GAME / "assets/sheets/scene.png", optimize=True)


def rgb(text: str) -> tuple[int, ...]:
    return tuple(bytes.fromhex(text))


def mix(a: tuple[int, ...], b: tuple[int, ...], part: float) -> tuple[int, ...]:
    return tuple(round(x + (y - x) * part) for x, y in zip(a, b))


def times(a: tuple[int, ...], b: tuple[int, ...]) -> tuple[int, ...]:
    return tuple(x * y // 255 for x, y in zip(a, b))


MATTER = {
    "far": "5a6a8c 7084a4 b8c8dc ffffff", "hill": "24504a 2f6a4c 3f8450 5a9c54", "cliff": "3a3440 544a54 70646a 8e8080 b0a090",
    "tree": "123028 1a4430 26603a 38803f 58a048", "grass": "2c6a34 3c843a 509c40 6cb648 94cc58", "path": "8a7048 a88c5c c8ac78",
    "wall": "8a7a74 b8a898 dccfb8 f4ecd8", "roof": "5c2430 8c3436 b84c3c d87850", "wood": "3a2420 5a3a2c c89070",
}
# For each hour: the sky from top to bottom, the light on everything, then the water, dark and bright.
HOURS = {
    "night": (["060818", "0c1230", "162250", "24346c"], "3c4a86", ("0a1638", "3a5a9c")),
    "dawn": (["2c3a78", "7a6aa8", "f09a90", "ffdca0"], "c8a0a8", ("3a4a80", "ffc8b0")),
    "day": (["2c78d0", "58a4e8", "94ccf4", "d0ecf8"], "ffffff", ("2468b0", "a8e4f8")),
    "dusk": (["241c50", "6c3470", "dc5c58", "ffb458"], "d08474", ("34285c", "ffa070")),
}
lines = ["# Written by make_art.py. The picture is painted once, with 'paint': every entry has a color that only names it."]


def palette_lines(name: str, colors: list[tuple[int, ...]]) -> None:
    for start in range(0, len(colors), 16):
        lines.append(f"palette {name:6} {start}=" + " ".join(f"{r:02x}{g:02x}{b:02x}" for r, g, b in colors[start : start + 16]))


palette_lines("paint", [paint_color(entry) for entry in range(following)])
skies, waters = {}, {}
for name, (stops, light, water) in HOURS.items():
    colors = [(0, 0, 0)] * following
    colors[INK : INK + 3] = [rgb("10101c"), rgb("f4f4f4"), rgb("ffd166")]
    sky = []
    for band in range(BANDS):
        at = band / (BANDS - 1) * (len(stops) - 1)
        step = min(len(stops) - 2, int(at))
        sky.append(mix(rgb(stops[step]), rgb(stops[step + 1]), at - step))
    colors[SKY : SKY + BANDS] = sky
    for i, band in enumerate(places):
        colors[DISC + i * 3 : DISC + i * 3 + 3] = [sky[min(BANDS - 1, band + row)] for row in range(3)]
    colors[STAR : STAR + 16] = sky[:16]
    for matter, shades in MATTER.items():
        haze = {"far": 0.45, "hill": 0.18}.get(matter, 0)
        colors[first[matter] : first[matter] + len(shades.split())] = [mix(times(rgb(c), rgb(light)), sky[-4], haze) for c in shades.split()]
    grass = [times(rgb(c), rgb(light)) for c in MATTER["grass"].split()]
    colors[GLOW : GLOW + 30] = grass * 6
    colors[FLY : FLY + 4] = [grass[2]] * 4
    skies[name], waters[name] = sky, [rgb(c) for c in water]
    palette_lines(name, colors + [(0, 0, 0)] * (256 - following))
lines += ["", "sheet scene  file=assets/sheets/scene.png  size=16x16", "sheet flame  file=assets/sheets/flame.txt"]
(GAME / "sprites.txt").write_text("\n".join(lines) + "\n")

number = lambda color: color[0] << 16 | color[1] << 8 | color[2]
code = "// Written by make_art.py: where the living colors are in the palette, and what they mix.\n"
code += f"export const FIRST = {json.dumps(first)};\n"
code += f"export const GRASS = {json.dumps([int(c, 16) for c in MATTER['grass'].split()])};\n"
code += f"/** The first band of sky behind each place of the sun. */\nexport const PLACES = {json.dumps(places)};\n"
code += "export type Hour = " + " | ".join(f'"{name}"' for name in HOURS) + ";\n"
code += "export const SKY: Record<Hour, number[]> = " + json.dumps({k: [number(c) for c in v] for k, v in skies.items()}) + ";\n"
code += "export const WATER: Record<Hour, [dark: number, bright: number]> = " + json.dumps({k: [number(c) for c in v] for k, v in waters.items()}) + ";\n"
code += "export const LIGHT: Record<Hour, number> = " + json.dumps({k: int(v[1], 16) for k, v in HOURS.items()}) + ";\n"
(GAME / "src/colors.ts").write_text(code)
print(following, "entries")
