#!/usr/bin/env python3
"""Draws the sheets of game/assets: three rocks, an explosion and a planet. Needs Pillow.

    python3 make_art.py
"""
import math
import random
from pathlib import Path

from PIL import Image

SHEETS = Path(__file__).parent / "game/assets/sheets"
SHEETS.mkdir(parents=True, exist_ok=True)
# The same colors as in sprites.txt.
ROCK = ["3a2f3f", "5a4a58", "7d6a70", "a08c88", "c8b8a8"]
FIRE = ["5a2a3a", "b13e53", "ef7d57", "ffcd75", "fff4c8"]
PLANET = ["10132a", "1c2350", "2d3a78", "46589e", "6f84c0"]
random.seed(4)


def rgb(color: str) -> tuple[int, int, int, int]:
    return (*bytes.fromhex(color), 255)


def rock(size: int, shape: int) -> Image.Image:
    """A bumpy ball, lit from the top left, with craters."""
    picture = Image.new("RGBA", (32, 32))
    phases = [random.uniform(0, 6.28) for _ in range(3)]
    craters = [(random.uniform(-0.5, 0.5) * size, random.uniform(-0.5, 0.5) * size, random.uniform(0.12, 0.26) * size) for _ in range(3 + size // 6)]
    for y in range(32):
        for x in range(32):
            dx, dy = x - 15.5, y - 15.5
            angle, away = math.atan2(dy, dx), math.hypot(dx, dy)
            edge = size * (1 + 0.10 * math.sin(3 * angle + phases[0]) + 0.07 * math.sin(5 * angle + phases[1]) + 0.03 * math.sin(11 * angle + phases[2]))
            if away > edge:
                continue
            light = 2.4 - 1.9 * (dx + dy) / (edge * 1.4) - 0.9 * (away / edge) ** 3
            for cx, cy, radius in craters:
                inside = math.hypot(dx - cx, dy - cy) / radius
                if inside < 1:
                    light += 0.9 * ((dx - cx) + (dy - cy)) / radius - 0.7
                elif inside < 1.3:
                    light += 0.4
            light += random.uniform(-0.25, 0.25)
            picture.putpixel((x, y), rgb(ROCK[max(0, min(4, round(light)))]))
    return picture


def explosion(step: int, steps: int) -> Image.Image:
    """Puffs that move away, cool down and break up."""
    picture = Image.new("RGBA", (32, 32))
    age = step / (steps - 1)
    for y in range(32):
        for x in range(32):
            heat = 0.0
            for angle, far, radius in PUFFS:
                reach = far * (0.25 + 0.75 * math.sqrt(age))
                away = math.hypot(x - 15.5 - math.cos(angle) * reach, y - 15.5 - math.sin(angle) * reach)
                heat = max(heat, 1 - away / (radius * (1.25 - 0.55 * age)))
            heat -= age * 0.55 * (0.4 + random.random())
            if heat > 0:
                picture.putpixel((x, y), rgb(FIRE[min(4, int(heat * 6 + (1 - age) * 2.2))]))
    return picture


def planet() -> Image.Image:
    """A quiet ball in the distance, darker than the game, with dithered shades."""
    picture = Image.new("RGBA", (96, 96))
    for y in range(96):
        for x in range(96):
            dx, dy = (x - 47.5) / 46, (y - 47.5) / 46
            if dx * dx + dy * dy > 1:
                continue
            dz = math.sqrt(1 - dx * dx - dy * dy)
            light = max(0, -0.62 * dx - 0.5 * dy + 0.6 * dz)
            bands = 0.10 * math.sin(9 * (dy + 0.25 * dx) + 1.2 * math.sin(4 * dx + 2 * dy))
            shade = (light + bands) * 4.4 + (((x & 1) ^ (y & 1)) * 0.5 - 0.25)
            picture.putpixel((x, y), rgb(PLANET[max(0, min(4, int(shade)))]))
    return picture


def sheet(name: str, pictures: list[Image.Image]) -> None:
    whole = Image.new("RGBA", (32 * len(pictures), 32))
    for index, picture in enumerate(pictures):
        whole.paste(picture, (index * 32, 0))
    whole.save(SHEETS / name, optimize=True)


PUFFS = [(0, 0, 9)] + [(i * 6.28 / 7 + random.uniform(-0.3, 0.3), random.uniform(7, 11), random.uniform(4, 6.5)) for i in range(7)]
sheet("rocks.png", [rock(size, index) for index, size in enumerate([7, 10, 13])])
sheet("explosion.png", [explosion(step, 8) for step in range(8)])
planet().save(SHEETS / "planet.png", optimize=True)
