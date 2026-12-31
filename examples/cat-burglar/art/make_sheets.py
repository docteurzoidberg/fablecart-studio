#!/usr/bin/env python3
"""Draws the two computed sheets of the game: world.txt (ground, stalls, houses) and letters.txt (big letters).

The other sheets are drawn by hand. Run it again after a change here. Needs nothing else than Python.
The stones of the ground are transparent: the plane behind them gives their color, and shows what the merchants see.
"""
import random
from pathlib import Path

SHEETS = Path(__file__).resolve().parent.parent / "game/assets/sheets"
SIZE = 16


class Tile:
    def __init__(self, fill="."):
        self.rows = [[fill] * SIZE for _ in range(SIZE)]

    def rect(self, x, y, width, height, color):
        for row in range(max(0, y), min(SIZE, y + height)):
            for column in range(max(0, x), min(SIZE, x + width)):
                self.rows[row][column] = color
        return self

    def dot(self, x, y, color):
        return self.rect(x, y, 1, 1, color)

    def ball(self, x, y, size, light, middle, dark):
        """A fruit: a circle in a square of `size` pixels, lit from the top left."""
        radius = size / 2
        for row in range(size):
            for column in range(size):
                dx, dy = column + 0.5 - radius, row + 0.5 - radius
                if dx * dx + dy * dy > radius * radius + 0.3:
                    continue
                shade = dx + dy
                self.dot(x + column, y + row, light if shade < -radius * 0.55 else dark if shade > radius * 0.6 else middle)
        return self


def ground(seed, shaded=False):
    """Paving stones: joints around a few stones, a light edge on some of them."""
    rng = random.Random(seed)
    tile = Tile()
    split = [[5, 11], [3, 9], [6, 12], [4, 10]][seed % 4]
    other = [[2, 8, 13], [6, 13], [1, 9], [7, 12]][seed % 4]
    tile.rect(0, 7, 16, 1, "u").rect(0, 15, 16, 1, "u")
    for x in split:
        tile.rect(x, 0, 1, 7, "u")
    for x in other:
        tile.rect(x, 8, 1, 7, "u")
    for joints, y in ((split, 0), (other, 8)):
        for x in joints:
            if rng.random() < 0.6 and x + 2 < SIZE:
                tile.rect(x + 1, y, min(3, SIZE - x - 1), 1, "v")
                tile.dot(x + 1, y + 1, "v")
            if rng.random() < 0.5:
                tile.dot(x - 1, y + 6, "u")
    if rng.random() < 0.5:
        tile.dot(rng.randrange(2, 14), rng.choice([3, 4, 11, 12]), "u")
    if shaded:
        tile.rect(0, 0, 16, 3, "x")
        for x in range(0, 16, 2):
            tile.dot(x, 3, "x").dot(x + 1, 4, "x")
    return tile


def roof(seed):
    tile = Tile("w")
    for band in range(4):
        y = band * 4
        tile.rect(0, y, 16, 1, "y").rect(0, y + 3, 16, 1, "c")
        for x in range((band % 2) * 2, 18, 4):
            tile.rect(x, y + 1, 1, 2, "c")
    rng = random.Random(seed)
    for _ in range(3 if seed else 0):
        x, y = rng.randrange(4) * 4 + 1, rng.randrange(4) * 4 + 1
        tile.rect(x, y, 2, 1, "y")
    return tile


def facade(kind):
    """The front of a house, under the edge of its roof."""
    tile = Tile("z").rect(0, 0, 16, 2, "c").rect(0, 2, 16, 1, "a").rect(0, 13, 16, 3, "4").rect(0, 13, 16, 1, "3").rect(0, 15, 16, 1, "5")
    if kind == "window":
        tile.rect(4, 4, 8, 8, "c").rect(5, 5, 6, 5, "h").rect(8, 5, 1, 5, "c").rect(5, 5, 2, 1, "2")
        tile.rect(2, 4, 2, 7, "l").rect(12, 4, 2, 7, "l").rect(2, 4, 1, 7, "m").rect(13, 4, 1, 7, "m")
        tile.rect(3, 11, 10, 1, "l").dot(5, 10, "f").dot(7, 10, "p").dot(9, 10, "f").dot(10, 10, "p")
    elif kind == "door":
        tile.rect(3, 3, 10, 13, "c").rect(4, 4, 8, 12, "e").rect(5, 5, 6, 4, "d").rect(5, 10, 6, 5, "d").dot(10, 9, "n")
    elif kind == "beam":
        tile.rect(0, 3, 2, 10, "e").rect(14, 3, 2, 10, "e").rect(0, 7, 16, 1, "e")
    elif kind == "den":
        tile.rect(2, 4, 12, 12, "1")
        for x, y in ((2, 4), (3, 4), (2, 5), (13, 4), (12, 4), (13, 5)):
            tile.dot(x, y, "z")
        tile.rect(4, 3, 8, 1, "4").rect(1, 6, 1, 9, "4").rect(14, 6, 1, 9, "4").dot(3, 4, "4").dot(12, 4, "4").dot(2, 5, "4").dot(13, 5, "4")
    return tile


def awning(light, dark, part):
    tile = Tile("2")
    for x in range(0, 16, 8):
        tile.rect(x, 0, 4, 16, light)
    tile.rect(0, 0, 16, 1, "1").rect(0, 1, 16, 1, "3")
    for x in range(0, 16, 8):
        tile.rect(x, 9, 4, 2, dark).rect(x + 4, 9, 4, 2, "3")
    # The scalloped edge, and the shade under it.
    tile.rect(0, 14, 16, 2, "c")
    for x in range(0, 16, 4):
        tile.dot(x, 13, "c").dot(x + 3, 13, "c")
    if part == "left":
        tile.rect(0, 0, 1, 16, "1")
    if part == "right":
        tile.rect(15, 0, 1, 16, "1")
    return tile


def counter(goods):
    tile = Tile("e").rect(0, 0, 16, 10, "c").rect(0, 10, 16, 1, "d").rect(0, 11, 16, 1, "d").rect(0, 15, 16, 1, "1")
    for x in (0, 5, 10, 15):
        tile.rect(x, 12, 1, 3, "b")
    rng = random.Random(len(goods) * 7)
    if goods == "oranges":
        for y in (0, 3, 5):
            for x in range(1 + y % 2, 14, 5):
                tile.ball(x, y, 5, "6", "7", "8")
    elif goods == "apples":
        for y in (0, 3, 5):
            for x in range(y % 2, 14, 5):
                tile.ball(x, y, 5, "p", "f", "g")
    elif goods == "cabbages":
        for x, y in ((0, 0), (8, 0), (4, 3), (12, 3), (-4, 3)):
            if x < 0:
                continue
            tile.ball(x, y, 7, "k", "l", "m")
    elif goods == "bread":
        for x, y in ((1, 1), (9, 1), (5, 5)):
            tile.rect(x, y, 6, 4, "d").rect(x + 1, y, 4, 1, "9").rect(x, y + 3, 6, 1, "e").dot(x + 1, y + 1, "9").dot(x + 3, y + 1, "9")
    elif goods == "flowers":
        for y in range(0, 10, 3):
            for x in range(y % 2, 15, 4):
                petal = rng.choice("pfn2h")
                tile.rect(x, y, 3, 3, "l").rect(x, y + 1, 3, 1, petal).rect(x + 1, y, 1, 3, petal).dot(x + 1, y + 1, "o" if petal != "n" else "7")
    elif goods == "cheese":
        for x, y in ((0, 1), (8, 0), (4, 5)):
            tile.rect(x, y, 7, 4, "n").rect(x, y, 7, 1, "2").rect(x, y + 3, 7, 1, "o").dot(x + 2, y + 2, "o").dot(x + 5, y + 1, "o")
    elif goods == "ice":
        tile.rect(0, 0, 16, 10, "r").rect(0, 10, 16, 2, "h").rect(0, 12, 16, 3, "i")
        for x in (0, 5, 10, 15):
            tile.rect(x, 12, 1, 3, "j")
        for _ in range(26):
            tile.dot(rng.randrange(16), rng.randrange(10), rng.choice("qq2h"))
        tile.rect(0, 0, 16, 1, "3")
    return tile


def crate():
    tile = Tile("e").rect(0, 0, 16, 16, "1").rect(1, 1, 14, 9, "d").rect(1, 10, 14, 5, "e")
    tile.rect(1, 4, 14, 1, "e").rect(1, 7, 14, 1, "e").rect(1, 10, 14, 1, "c").rect(2, 1, 1, 9, "e").rect(13, 1, 1, 9, "e")
    return tile.rect(1, 12, 14, 1, "b").rect(4, 11, 1, 4, "b").rect(11, 11, 1, 4, "b").rect(1, 1, 14, 1, "9")


def barrel():
    tile = ground(1)
    tile.rect(2, 1, 12, 14, "1").rect(3, 0, 10, 16, "1").rect(3, 6, 10, 9, "e").rect(4, 1, 8, 5, "d").rect(3, 2, 10, 3, "d")
    tile.rect(5, 2, 6, 3, "h").rect(5, 2, 6, 1, "j").rect(6, 3, 2, 1, "q")
    return tile.rect(3, 8, 10, 1, "4").rect(3, 12, 10, 1, "4").rect(6, 9, 1, 3, "b").rect(9, 9, 1, 3, "b").rect(3, 6, 1, 9, "d")


def planter():
    tile = ground(2)
    tile.rect(0, 0, 16, 11, "1").rect(1, 1, 14, 9, "l").rect(0, 10, 16, 6, "1").rect(1, 11, 14, 4, "8").rect(1, 11, 14, 1, "7")
    rng = random.Random(5)
    for _ in range(18):
        tile.dot(rng.randrange(1, 15), rng.randrange(1, 9), "k")
    for _ in range(12):
        tile.dot(rng.randrange(1, 15), rng.randrange(3, 10), "m")
    for x, y, color in ((3, 2, "p"), (8, 4, "2"), (12, 2, "p"), (5, 6, "2"), (11, 7, "p")):
        tile.rect(x, y, 2, 2, color).dot(x, y, "n")
    return tile


def fountain(right, bottom):
    tile = Tile()
    for y in range(SIZE):
        for x in range(SIZE):
            dx, dy = x + right * 16 + 0.5 - 16, y + bottom * 16 + 0.5 - 16
            away = (dx * dx + dy * dy) ** 0.5
            if away < 3.2:
                tile.dot(x, y, "3" if dx + dy < 0 else "4")
            elif away < 4.4:
                tile.dot(x, y, "5")
            elif away < 11.4:
                tile.dot(x, y, "A" if (int(away * 1.2) + int(dx) % 7 // 6) % 3 else "B")
            elif away < 12.4:
                tile.dot(x, y, "5")
            elif away < 14.8:
                tile.dot(x, y, "3" if dx + dy < 4 else "4")
            elif away < 16:
                tile.dot(x, y, "1")
    return tile


def water(seed):
    rng = random.Random(seed)
    tile = Tile("A")
    for _ in range(4):
        x, y = rng.randrange(-2, 13), rng.randrange(16)
        tile.rect(x, y, rng.randrange(3, 7), 1, "B")
    return tile


def quay():
    tile = water(9)
    return tile.rect(0, 0, 16, 1, "3").rect(0, 1, 16, 3, "4").rect(0, 4, 16, 1, "5").rect(5, 1, 1, 3, "5").rect(12, 1, 1, 3, "5").rect(0, 5, 16, 2, "j")


AWNINGS = [("red", "f", "g"), ("blue", "i", "j"), ("green", "l", "m"), ("yellow", "n", "o")]
GOODS = ["oranges", "apples", "cabbages", "bread", "flowers", "cheese", "ice"]


def world():
    """The images in the order of their numbers, with the names that sprites.txt gives them."""
    images = [(f"stones{i}", ground(i)) for i in range(4)] + [(f"shaded{i}", ground(i, shaded=True)) for i in range(4)]
    images += [("roof", roof(0)), ("roof2", roof(3))]
    images += [(kind, facade(kind)) for kind in ("wall", "window", "door", "beam", "den")]
    images += [(f"{name}_{part}", awning(light, dark, part)) for name, light, dark in AWNINGS for part in ("left", "middle", "right")]
    images += [(goods, counter(goods)) for goods in GOODS]
    images += [("crate", crate()), ("barrel", barrel()), ("planter", planter())]
    images += [(f"fountain{i}", fountain(i % 2, i // 2)) for i in range(4)]
    return images + [("water", water(3)), ("water2", water(4)), ("quay", quay())]


FONT = {
    "A": "01110 10001 10001 11111 10001 10001 10001", "B": "11110 10001 10001 11110 10001 10001 11110",
    "C": "01110 10001 10000 10000 10000 10001 01110", "D": "11110 10001 10001 10001 10001 10001 11110",
    "E": "11111 10000 10000 11110 10000 10000 11111", "F": "11111 10000 10000 11110 10000 10000 10000",
    "G": "01110 10001 10000 10111 10001 10001 01110", "H": "10001 10001 10001 11111 10001 10001 10001",
    "I": "11111 00100 00100 00100 00100 00100 11111", "J": "00111 00010 00010 00010 00010 10010 01100",
    "K": "10001 10010 10100 11000 10100 10010 10001", "L": "10000 10000 10000 10000 10000 10000 11111",
    "M": "10001 11011 10101 10101 10001 10001 10001", "N": "10001 11001 10101 10011 10001 10001 10001",
    "O": "01110 10001 10001 10001 10001 10001 01110", "P": "11110 10001 10001 11110 10000 10000 10000",
    "Q": "01110 10001 10001 10001 10101 10010 01101", "R": "11110 10001 10001 11110 10100 10010 10001",
    "S": "01111 10000 10000 01110 00001 00001 11110", "T": "11111 00100 00100 00100 00100 00100 00100",
    "U": "10001 10001 10001 10001 10001 10001 01110", "V": "10001 10001 10001 10001 10001 01010 00100",
    "W": "10001 10001 10001 10101 10101 11011 10001", "X": "10001 10001 01010 00100 01010 10001 10001",
    "Y": "10001 10001 01010 00100 00100 00100 00100", "Z": "11111 00001 00010 00100 01000 10000 11111",
    "!": "00100 00100 00100 00100 00100 00000 00100", "'": "00100 00100 01000 00000 00000 00000 00000",
}


def letter(name):
    """12x16: a letter of 5x7 twice as large, with a dark edge and a light that goes down."""
    dots = [row.ljust(5, "0") for row in FONT[name].split()]
    inside = [["."] * 12 for _ in range(16)]
    for y, row in enumerate(dots):
        for x, dot in enumerate(row):
            if dot == "1":
                for down in range(2):
                    for across in range(2):
                        inside[y * 2 + down + 1][x * 2 + across + 1] = "2" if y < 2 else "6" if y < 4 else "7" if y < 6 else "8"
    out = [["."] * 12 for _ in range(16)]
    for y in range(16):
        for x in range(12):
            if inside[y][x] != ".":
                out[y][x] = inside[y][x]
                for down in (-1, 0, 1, 2):
                    for across in (-1, 0, 1):
                        if 0 <= y + down < 16 and 0 <= x + across < 12 and inside[y + down][x + across] == ".":
                            out[y + down][x + across] = "1"
    return ["".join(row) for row in out]


# The water has two colors of its own, which the game exchanges: more letters than the format has, so they are renamed.
RENAMED = {"A": "s", "B": "t"}


def main():
    out = ["# Made by art/make_sheets.py: do not change this file by hand."]
    for number, (name, tile) in enumerate(world()):
        out += ["", f"# {number} {name}"] + ["".join(RENAMED.get(c, c) for c in row) for row in tile.rows]
    (SHEETS / "world.txt").write_text("\n".join(out) + "\n")
    out = ["# Made by art/make_sheets.py: do not change this file by hand."]
    for name in FONT:
        out += ["", f"# {name}"] + letter(name)
    (SHEETS / "letters.txt").write_text("\n".join(out) + "\n")
    print("images of world.txt:", ", ".join(f"{name}={number}" for number, (name, _) in enumerate(world())))
    print("letters:", "".join(FONT))


if __name__ == "__main__":
    main()
