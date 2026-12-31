#!/usr/bin/env python3
"""Draws the textures of the demo, with the three lightest shades of each color of sprites.txt. Needs Pillow."""
import random
from pathlib import Path

from PIL import Image

SIDE = 8
COLORS = {"water": 0x2F6FC0, "sand": 0xD9C48A, "grass": 0x5FAE45, "forest": 0x3D8A3C, "earth": 0x7A6A52, "rock": 0x8C8A92, "snow": 0xF2F5FB}
random.seed(7)


def color(name: str, dark: int) -> tuple[int, ...]:
    """Same formula as shades() in sprites.txt: `dark` is 0 for the lightest one."""
    light = 55 + (7 - dark) * 9
    return tuple(min((COLORS[name] >> shift & 255) * light // 100, 255) for shift in (16, 8, 0))


def grain(percent: int, darkest: int = 2) -> int:
    return random.randint(1, darkest) if random.randrange(100) < percent else 0


def rock(x: int, y: int) -> tuple[str, int]:
    """Stones, each row moved by half a stone."""
    joint = y % 4 == 3 or (x + (4 if y & 4 else 0)) % 8 == 7
    return "rock", 2 if joint else grain(15, 1)


fringe = [random.randint(1, 3) for _ in range(SIDE)]
DRAWINGS = {
    (0, 0): (SIDE, lambda x, y: ("water", 0 if (y == 2 and x < 4) or (y == 6 and x > 3) else 1)),
    (8, 0): (SIDE, lambda x, y: ("sand", 1 if y % 4 == 0 else grain(8, 1))),
    (16, 0): (SIDE, lambda x, y: ("grass", grain(35))),
    (24, 0): (SIDE, lambda x, y: ("forest", grain(55))),
    (32, 0): (SIDE, lambda x, y: ("earth", grain(35))),
    (40, 0): (SIDE, rock),
    (48, 0): (SIDE, lambda x, y: ("snow", grain(10, 1))),
    (16, 8): (2 * SIDE, lambda x, y: ("grass", grain(30)) if y < fringe[x] else ("earth", grain(35))),
    (24, 8): (2 * SIDE, lambda x, y: ("forest", grain(50)) if y < fringe[x] else ("earth", grain(35))),
    (48, 8): (2 * SIDE, lambda x, y: ("snow", 0) if y < fringe[x] + 2 else rock(x, y)),
}

sheet = Image.new("RGBA", (56, 24))
for (left, top), (rows, paint) in DRAWINGS.items():
    for y in range(rows):
        for x in range(SIDE):
            sheet.putpixel((left + x, top + y), (*color(*paint(x, y)), 255))
path = Path(__file__).parent / "assets/sheets/blocks.png"
path.parent.mkdir(parents=True, exist_ok=True)
sheet.save(path, optimize=True)
print(path.name, path.stat().st_size, "bytes")
