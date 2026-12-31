#!/usr/bin/env python3
"""Paints the airship, the country seen from the side and from above, and writes the palettes. Needs Pillow.

    python3 make_art.py
"""
import math
import random
from pathlib import Path

from PIL import Image

GAME = Path(__file__).parent / "game"
SHEETS = GAME / "assets/sheets"
SHEETS.mkdir(parents=True, exist_ok=True)
random.seed(21)

RAMPS = {
    "ink": "10131f f8f8f4 ffd166", "sea": "1f5fa8 2a78c0 3f98d4 7cc8e8 d8f4fa", "sand": "c8a868 dcc488 f0dcaa",
    "grass": "3f8a3e 52a046 68b450 88c860", "wood": "1a4632 24603a 2f7840 48944a", "field": "b08c3c d0ac4c e8cc6c 7a5a3a 926e46",
    "trunk": "3a2622 5e4030", "rock": "56648a 7486aa 9cb0cc c4d4e4 ffffff", "red": "5c1a30 942838 cc3c40 ee6a58 ffb09a",
    "cream": "8a7260 b89c80 e0c8a0 f8ecc8 fffcf0", "metal": "343c54 5a6684 90a0b8 ccd8e4", "roof": "6a2a34 a04038 c85c40 e08458",
    "wall": "a89484 d4c4ac f4ecd8", "cloud": "b8cce4 dcE8f4 fbfdff",
}
COLORS = {f"{name}{i}": tuple(bytes.fromhex(c)) for name, ramp in RAMPS.items() for i, c in enumerate(ramp.split())}
SKY_TOP, SKY_LOW, SKY_BANDS = (0x2C, 0x72, 0xCC), (0xDC, 0xF0, 0xF8), 32


def random_line(seed: int, x: float, period: int = 0) -> float:
    """Smooth random line, from -1 to 1, which can repeat."""
    def at(i: int) -> float:
        return random.Random(seed * 7919 + (i % period if period else i)).uniform(-1, 1)
    whole, part = math.floor(x), x - math.floor(x)
    part = part * part * (3 - 2 * part)
    return at(whole) * (1 - part) + at(whole + 1) * part


def field(seed: int, x: float, y: float, period: int) -> float:
    """The same over a surface."""
    whole, part = math.floor(y), y - math.floor(y)
    part = part * part * (3 - 2 * part)
    return random_line(seed + 131 * (whole % period), x, period) * (1 - part) + random_line(seed + 131 * ((whole + 1) % period), x, period) * part


def dither(x: int, y: int) -> float:
    return ([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5


class Picture:
    def __init__(self, width: int, height: int, wraps: bool = False):
        self.image = Image.new("RGBA", (width, height))
        self.width, self.height, self.wraps = width, height, wraps

    def put(self, x: float, y: float, color: str) -> None:
        x, y = int(math.floor(x)), int(math.floor(y))
        if self.wraps:
            x %= self.width
        if 0 <= x < self.width and 0 <= y < self.height:
            self.image.putpixel((x, y), (*COLORS[color], 255))

    def ramp(self, x: float, y: float, name: str, value: float, spread: float = 0.9) -> None:
        last = len(RAMPS[name].split()) - 1
        self.put(x, y, f"{name}{max(0, min(last, math.floor(value + dither(int(x), int(y)) * spread + 0.5)))}")

    def save(self, name: str) -> None:
        self.image.save(SHEETS / name, optimize=True)


# ---- The airship: an egg with stripes, seen from three sides.

def skin(picture: Picture, x: int, y: int, nx: float, ny: float, nz: float, around: float) -> None:
    """One pixel of the envelope. The light comes from the top left, in front."""
    light = max(0.0, -0.45 * nx - 0.68 * ny + 0.58 * nz)
    shine = 1.4 if light > 0.93 else 0
    stripe = "cream" if math.floor(around * 10 / math.pi) % 5 in (1, 2) else "red"
    seam = abs((around * 10 / math.pi) % 1 - 0.5) > 0.44
    picture.ramp(x, y, stripe, 0.5 + light * 3.0 + shine - (0.7 if seam else 0), 0.5)


def side(step: int) -> Picture:
    p = Picture(112, 64)
    # Fins, behind the envelope.
    for dx in range(24):
        for dy in range(-22, 23):
            if 7 < abs(dy) < 22 - abs(dx - 9) * 0.8 and dx < 22:
                p.ramp(3 + dx, 26 + dy, "metal", 2.6 - (dy > 0) * 1.2 - (dx == 0 or abs(dy) > 20 - abs(dx - 9) * 0.8))
    for x in range(8, 110):
        along = (x - 57) / 51
        half = 21.5 * math.sqrt(max(0, 1 - abs(along) ** (2.0 if along > 0 else 1.7)))
        for y in range(64):
            v = (y - 26 + 0.5) / half if half else 9
            if abs(v) <= 1:
                nz = math.sqrt(max(0, 1 - v * v))
                skin(p, x, y, along * 0.55, v, nz, math.acos(-v))
    for dx in range(17):
        for dy in range(-1, 2):
            p.ramp(2 + dx, 26 + dy, "metal", 2 - dy)
    # Gondola, its ropes and its windows.
    for x in range(42, 76, 11):
        for i in range(6):
            p.put(x + i / 3, 44 + i, "trunk0")
    for y in range(48, 60):
        for x in range(40 + max(0, y - 56) * 2, 80 - max(0, y - 54)):
            window = 50 <= y <= 53 and (x - 43) % 7 < 5 and 43 <= x < 77
            p.put(x, y, "sea4" if window and (x + y) % 5 == 0 else "sea3" if window else "trunk0" if y in (48, 59) else "cream2" if y == 55 else "red1" if y > 55 else "trunk1")
    # The propeller, blurred by its speed.
    for dy in range(-7, 8):
        if (dy + step * 2) % 3:
            p.put(37, 54 + dy, "metal3")
        if (dy + step) % 4 == 0:
            p.put(36, 54 + dy, "metal2")
    for x in range(37, 41):
        p.put(x, 54, "metal0")
    return p


def top() -> Picture:
    p = Picture(48, 88)
    for dy in range(20):
        for dx in range(-22, 23):
            if 5 < abs(dx) < 21 - abs(dy - 8) * 0.9:
                p.ramp(23.5 + dx, 66 + dy, "metal", 2.4 - (dx > 0) * 0.9)
    for y in range(2, 86):
        along = (42 - y) / 41
        half = 17 * math.sqrt(max(0, 1 - abs(along) ** (2.0 if along > 0 else 1.7)))
        for x in range(48):
            u = (x - 23.5) / half if half else 9
            if abs(u) <= 1:
                nz = math.sqrt(max(0, 1 - u * u))
                skin(p, x, y, u, -along * 0.55, nz, math.acos(-u))
    for y in range(64, 87):
        p.put(23, y, "metal3")
        p.put(24, y, "metal1")
    return p


def back(step: int) -> Picture:
    p = Picture(80, 80)
    for y in range(80):
        for x in range(80):
            u, v = (x - 39.5) / 27, (y - 31.5) / 27
            away = math.hypot(u, v)
            if away <= 1:
                skin(p, x, y, u, v, math.sqrt(1 - away * away), (math.atan2(v, u) + math.pi) * 1.0)
    for d in range(-36, 37):
        for w in range(-1, 2):
            if abs(d) > 4:
                edge = 3 if abs(d) > 34 else 0
                p.ramp(39.5 + d, 31.5 + w, "metal", 2 - w - edge)
                if d > -33:
                    p.ramp(39.5 + w, 31.5 + d, "metal", 2 - w - edge)
    for y in range(60, 74):
        for x in range(31 + max(0, y - 70), 49 - max(0, y - 70)):
            window = 62 <= y <= 65 and (x - 33) % 5 < 4 and 33 <= x < 47
            p.put(x, y, "sea3" if window else "trunk0" if y in (60, 73) else "cream2" if y == 67 else "red1" if y > 67 else "trunk1")
    for d in range(-8, 9):
        angle = step * math.pi / 4
        p.put(40 + math.cos(angle) * d, 70 + math.sin(angle) * d, "metal3")
        p.put(40 - math.sin(angle) * d, 70 + math.cos(angle) * d, "metal2")
    return p


def shadow(source: Picture, width: int, height: int) -> Picture:
    """A checkerboard: one sees the ground through it."""
    p = Picture(width, height)
    small = source.image.resize((width, height), Image.Resampling.NEAREST)
    for y in range(height):
        for x in range(width):
            if small.getpixel((x, y))[3] and (x + y) % 2 == 0:
                p.put(x, y, "wood0")
    return p


def joined(pictures: list[Picture]) -> Picture:
    whole = Picture(sum(p.width for p in pictures), max(p.height for p in pictures))
    x = 0
    for p in pictures:
        whole.image.paste(p.image, (x, 0))
        x += p.width
    return whole


joined([side(0), side(1)]).save("side.png")
joined([back(0), back(1)]).save("back.png")
joined([top(), shadow(top(), 48, 88)]).save("top.png")
shade = Picture(48, 16)
for y in range(16):
    for x in range(48):
        if math.hypot((x - 23.5) / 24, (y - 7.5) / 8) < 1 and (x + y) % 2 == 0:
            shade.put(x, y, "wood0")
shade.save("shade.png")


# ---- What stands on the ground, from the side then from above: 24x24 each.

def fir(p: Picture, x: int, y: int, height: int, wide: float = 0.32) -> None:
    for dy in range(height):
        level = dy / height
        half = (1 - level) * height * wide + 1.2 * ((dy * 6 // height) % 2) + 0.5
        for dx in range(-int(half) - 1, int(half) + 2):
            if abs(dx) <= half:
                p.ramp(x + dx, y - 3 - dy, "wood", 1.9 - 1.5 * dx / max(1, half) - (0.9 if (dy * 6 / height) % 1 < 0.3 else 0))
    for dy in range(4):
        p.put(x, y - dy, "trunk1")


def oak(p: Picture, x: int, y: int, radius: float) -> None:
    for dy in range(int(radius)):
        p.put(x, y - dy, "trunk0")
        p.put(x - 1, y - dy, "trunk1")
    leaves(p, x, y - radius * 1.7, radius)


def leaves(p: Picture, x: float, y: float, radius: float) -> None:
    for dy in range(-int(radius) - 1, int(radius) + 2):
        for dx in range(-int(radius) - 1, int(radius) + 2):
            away = math.hypot(dx, dy) / (radius * (1 + 0.12 * math.sin(5 * math.atan2(dy, dx) + x)))
            if away <= 1:
                p.ramp(x + dx, y + dy, "grass" if away < 0.35 and dx + dy < 0 else "wood", 2.3 - (dx + dy) / radius * 1.3 - away * 0.6)


def house(p: Picture, x: int, y: int, width: int, height: int) -> None:
    """(x, y) is the bottom left corner."""
    roof = width // 2 + 2
    for dy in range(height):
        for dx in range(width):
            window = 3 <= dy <= 6 and (dx in range(3, 6) or dx in range(width - 6, width - 3)) and height > 7
            p.put(x + dx, y - 1 - dy, "metal0" if window else "trunk1" if dx in (0, width - 1) else "wall2" if dx < width * 0.6 else "wall1")
    for dy in range(roof):
        for dx in range(-2 + dy, width + 2 - dy):
            p.put(x + dx, y - height - 1 - dy, f"roof{max(0, (3 if dx < width / 2 else 2) - (dy % 3 == 2) - (dy == 0))}")


def church(p: Picture, x: int, y: int) -> None:
    house(p, x + 9, y, 20, 14)
    for dy in range(32):
        for dx in range(11):
            p.put(x + dx, y - 1 - dy, "metal0" if 24 <= dy <= 28 and 4 <= dx <= 6 else "wall1" if dx > 7 else "wall2" if dx else "wall0")
    for dy in range(17):
        half = 6.5 * (1 - dy / 17)
        for dx in range(-7, 8):
            if abs(dx) <= half:
                p.put(x + 5 + dx, y - 33 - dy, f"metal{1 if dx > 0 else 2}")


things = Picture(144, 24)
fir(things, 12, 23, 20, 0.36)
oak(things, 36, 23, 8)
house(things, 52, 23, 15, 8)
for i, radius in enumerate((7, 9)):
    leaves(things, 84 + i * 24, 12, radius)
for dy in range(14):
    for dx in range(18):
        things.put(123 + dx, 5 + dy, f"roof{3 if dy < 6 else 1 if dy > 7 else 0}" if dx % 4 else f"roof{2 if dy < 7 else 0}")
things.save("things.png")

clouds = Picture(192, 32)
for i, puffs in enumerate([[(16, 20, 9), (30, 14, 12), (45, 20, 10)], [(12, 22, 7), (24, 17, 10), (38, 20, 9), (50, 23, 6)], [(20, 20, 8), (34, 18, 11)]]):
    for y in range(28):
        for x in range(64):
            depth = max(r - math.hypot(x - cx, (y - cy) * 1.25) for cx, cy, r in puffs)
            if depth > 0 and y < 26:
                clouds.ramp(i * 64 + x, y, "cloud", 0.7 + depth / 4 + (16 - y) / 8)
clouds.save("clouds.png")

# ---- The country from the side: mountains, a village, and the bushes in front. They repeat.

far = Picture(512, 96, True)
tops = [70 - 46 * abs(random_line(3, x / 64, 8)) - 14 * random_line(4, x / 32, 16) - 6 * random_line(5, x / 8, 64) - 2 * random_line(6, x / 3.2, 160) for x in range(512)]
for x in range(512):
    slope = tops[(x + 4) % 512] - tops[x - 4]
    for y in range(max(0, int(tops[x])), 96):
        deep = y - tops[x]
        snow = deep < 12 + 7 * random_line(8, x / 4, 128) and tops[x] < 52
        value = (3.9 if slope < 1 else 2.9) if snow else 1.5 - slope * 0.11 + field(20, x / 8, y / 11, 64) * 0.8 + max(0, y - 52) / 26
        far.ramp(x, y, "rock", value)
far.save("far.png")

near = Picture(1024, 96, True)
ground = [56 - 9 * random_line(30, x / 128, 8) - 3 * random_line(31, x / 32, 32) for x in range(1024)]
back_hill = [22 - 9 * random_line(33, x / 128, 8) - 4 * random_line(34, x / 42.667, 24) for x in range(1024)]
for x in range(1024):
    crown = back_hill[x] - 2.5 * abs(math.sin(x * math.pi / 8))
    for y in range(max(0, int(crown)), 96):
        near.ramp(x, y, "wood", 2.6 - (y - crown) / 14 + 0.8 * random_line(40 + y // 3, x / 4, 256))
for i in range(60):
    x = i * 17 + random.randrange(9)
    if not any(a < x % 1024 < b for a, b in [(90, 330), (560, 800)]):
        (fir if i % 3 else oak)(near, x, int(ground[x % 1024]) + 2, 24 + i * 7 % 13) if i % 3 else oak(near, x, int(ground[x % 1024]) + 2, 8 + i % 4)
for x, width, height in [(105, 24, 13), (140, 28, 15), (232, 26, 14), (268, 22, 12), (300, 27, 15), (575, 26, 14), (612, 22, 12), (690, 28, 16), (730, 24, 13), (768, 24, 14)]:
    house(near, x, int(min(ground[x], ground[x + width])) + 3, width, height)
church(near, 186, int(ground[196]) + 3)
church(near, 648, int(ground[660]) + 3)
for x in range(1024):
    for y in range(int(ground[x]), 96):
        deep = y - ground[x]
        crop = math.sin(x * math.pi / 256) > 0.55 and 10 < deep < 26
        if crop:
            near.ramp(x, y, "field", (x + int(deep) * 2) // 4 % 3)
        else:
            near.ramp(x, y, "grass", 3.2 - deep / 9 + 0.9 * random_line(60 + y // 2, x / 4, 256))
near.save("near.png")

front = Picture(512, 80, True)
for x, height in [(30, 62), (52, 48), (74, 56), (250, 44), (270, 60), (430, 52)]:
    fir(front, x, 70, height, 0.27)
for x, radius in [(100, 13), (122, 10), (300, 12), (406, 11), (455, 14)]:
    oak(front, x, 74, radius)
for x in range(512):
    bank = 62 - 4 * random_line(70, x / 32, 16) - 2 * abs(math.sin(x * math.pi / 5.12))
    for y in range(int(bank), 80):
        if y < 66:
            front.ramp(x, y, "wood", 1.7 + random_line(80 + y, x / 4, 128) - (y - bank) / 5)
        else:
            front.ramp(x, y, "sea", 3.6 if y == 66 else 0.9 + 1.3 * random_line(90 + y // 2, x / 8, 64) + (y - 66) / 20)
front.save("front.png")

# ---- The country from above: 1024x1024 pixels that repeat, cut into tiles of 16x16. Equal tiles are kept once.

SIZE = 1024
VILLAGES = [(470, 330), (690, 560), (380, 650), (610, 760)]
LAKE = (560, 470)
FIELDS = [(400, 256, 64, 48), (512, 256, 48, 64), (720, 480, 64, 48), (432, 688, 48, 48), (656, 720, 64, 48)]
speck = [[random.random() for _ in range(16)] for _ in range(16)]


def road(x: float, y: float) -> float:
    """Distance to the closest road."""
    best = 99.0
    for (ax, ay), (bx, by) in zip(VILLAGES, [VILLAGES[2], VILLAGES[0], VILLAGES[3], VILLAGES[1]]):
        dx, dy = bx - ax, by - ay
        part = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)))
        bend = 26 * math.sin(part * math.pi * 2)
        length = math.hypot(dx, dy)
        best = min(best, math.hypot(x - ax - dx * part + dy / length * bend, y - ay - dy * part - dx / length * bend))
    return best


def shore(x: float, y: float) -> float:
    """How far inside the island: negative in the sea."""
    dx, dy = x - 540, y - 530
    angle = math.atan2(dy, dx)
    return 300 + 30 * math.sin(3 * angle + 1) + 20 * math.sin(5 * angle) + 9 * math.sin(11 * angle + 2) - math.hypot(dx, dy)


def river(x: float, y: float) -> float:
    """Distance to its bank, negative in the water: it leaves the lake and goes down to the south west."""
    lake = math.hypot((x - LAKE[0]) / 1.35, y - LAKE[1]) - 44 - 7 * math.sin(3 * math.atan2(y - LAKE[1], x - LAKE[0]))
    if y < LAKE[1]:
        return lake
    middle = LAKE[0] - 6 + 30 * math.sin((y - LAKE[1]) / 58) - (y - LAKE[1]) * 0.12
    return min(lake, abs(x - middle) - 7 - (y - LAKE[1]) / 60)


def ground_color(x: int, y: int) -> str:
    grain = speck[y % 16][x % 16]
    inside, bank = shore(x, y), river(x, y)
    if inside < 0:
        if inside > -3:
            return "sea4"
        if inside > -22:
            return "sea3" if grain > 0.22 else "sea2"
        return "sea1" if grain > 0.1 else "sea2"
    if bank < 0:
        return "sea4" if bank > -1.6 else "sea2" if grain > 0.14 else "sea3"
    if inside < 13 or bank < 3:
        return "sand1" if grain > 0.3 else "sand2" if grain > 0.12 else "sand0"
    way = road(x, y)
    if way < 3.4 or min(math.hypot(x - vx, y - vy) for vx, vy in VILLAGES) < 30:
        return "sand0" if grain > 0.35 else "field4"
    for left, up, width, height in FIELDS:
        if left <= x < left + width and up <= y < up + height:
            kind = (left + up) // 16 % 3
            line = (x if kind else y) % 4
            return ["field0", "field1", "field2", "field1"][line] if kind != 1 else ["field3", "field4", "grass1", "field3"][line]
    if woods(x, y):
        return "wood1" if grain > 0.4 else "wood2" if grain > 0.12 else "wood0"
    return "grass2" if grain > 0.45 else "grass1" if grain > 0.1 else "grass3"


def woods(x: float, y: float) -> bool:
    return field(300, x / 85.333, y / 85.333, 12) > 0.34


tiles: dict[bytes, int] = {}
cells = []
for row in range(SIZE // 16):
    for column in range(SIZE // 16):
        tile = bytes(b for i in range(256) for b in COLORS[ground_color(column * 16 + i % 16, row * 16 + i // 16)])
        cells.append(tiles.setdefault(tile, len(tiles)))
sheet = Image.new("RGB", (32 * 16, (len(tiles) + 31) // 32 * 16), COLORS["sea1"])
for tile, index in tiles.items():
    sheet.paste(Image.frombytes("RGB", (16, 16), tile), (index % 32 * 16, index // 32 * 16))
sheet.save(SHEETS / "land.png", optimize=True)

# Trees in the woods and along the roads, houses in the villages: [x, y, kind], where 0 is a fir, 1 an oak, 2 a house.
objects = []


def free(x: float, y: float, room: float) -> bool:
    return shore(x, y) > 20 and river(x, y) > 9 and all(math.hypot(x - ox, y - oy) > room for ox, oy, _ in objects)


for vx, vy in VILLAGES:
    for ring, count in ((17, 4), (37, 8)):
        for i in range(count):
            angle = (i + ring / 40) * 2 * math.pi / count
            x, y = round(vx + math.cos(angle) * ring), round(vy + math.sin(angle) * ring)
            if free(x, y, 17):
                objects.append((x, y, 2))
for _ in range(9000):
    x, y = random.randrange(150, 930), random.randrange(150, 930)
    in_field = any(a - 6 <= x < a + w + 6 and b - 6 <= y < b + h + 6 for a, b, w, h in FIELDS)
    if road(x, y) > 9 and not in_field and free(x, y, 19) and (woods(x, y) or random.random() < 0.006):
        objects.append((x, y, 0 if (x * 7 + y) % 5 < 3 else 1))

letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
code = "// Written by make_art.py: the country seen from above.\n\n/** Side of the map, in pixels. It repeats. */\nexport const SIZE = 1024;\n"
code += "const LETTERS = " + repr(letters).replace("'", '"') + ";\n/** Two letters for each tile, row by row. */\nconst CELLS =\n"
packed = "".join(letters[c // 64] + letters[c % 64] for c in cells)
code += " +\n".join(f'  "{packed[i : i + 128]}"' for i in range(0, len(packed), 128)) + ";\n"
code += "export const LAND = Array.from({ length: CELLS.length / 2 }, (_, i) => LETTERS.indexOf(CELLS[i * 2]!) * 64 + LETTERS.indexOf(CELLS[i * 2 + 1]!));\n"
code += "\nexport const FIR = 0, OAK = 1, HOUSE = 2;\n/** What stands on the ground: x, y and kind. */\nexport const OBJECTS: [x: number, y: number, kind: number][] = [\n"
code += "".join("  " + " ".join(f"[{x}, {y}, {k}]," for x, y, k in objects[i : i + 8]) + "\n" for i in range(0, len(objects), 8)) + "];\n"
(GAME / "src").mkdir(exist_ok=True)
(GAME / "src/land.ts").write_text(code)

# ---- Palettes: the real one, and an all white one for the clouds between two views.

lines = ["# Written by make_art.py.", "palette day    0=000000 " + " ".join(f"{name}={i * 5 + 1}:{ramp}" for i, (name, ramp) in enumerate(RAMPS.items()))]
sky = [tuple(round(a + (b - a) * i / (SKY_BANDS - 1)) for a, b in zip(SKY_TOP, SKY_LOW)) for i in range(SKY_BANDS)]
lines.append("palette day    sky=80:" + " ".join(f"{r:02x}{g:02x}{b:02x}" for r, g, b in sky))
for start in range(0, 256, 16):
    lines.append(f"palette mist   {start}=" + " ".join(["f4f8fc"] * 16))
(GAME / "palettes.sprites.txt").write_text("\n".join(lines) + "\n")
print(len(tiles), "tiles,", len(objects), "objects")
