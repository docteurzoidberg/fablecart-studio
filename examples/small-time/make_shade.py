#!/usr/bin/env python3
"""Draws the ground in the shade of the buildings: game/assets/sheets/shaded.txt, from ground.txt and art/shade.txt.

One plane shows the whole ground. A second one, almost empty, for the shade would cost as much as the first.
Run it again after a change of one of these two files. Needs nothing else than Python.
"""
from pathlib import Path

HERE = Path(__file__).resolve().parent
SHEETS = HERE / "game/assets/sheets"
SHAPES = 7
# Name, first image in ground.txt and number of images, in the order of the shapes in shade.txt and of SHADED in city.ts.
KINDS = [("sidewalk", 40, 18), ("lawn", 58, 4), ("yard", 63, 4), ("planks", 67, 2)]


def read(path: Path) -> list[list[str]]:
    lines = [line for line in path.read_text().splitlines() if not line.startswith("#")]
    return [block.split("\n") for block in "\n".join(lines).strip("\n").split("\n\n")]


def main() -> None:
    ground = read(SHEETS / "ground.txt")
    shapes = read(HERE / "art/shade.txt")
    if len(shapes) != SHAPES * len(KINDS):
        raise SystemExit(f"art/shade.txt has {len(shapes)} images instead of {SHAPES * len(KINDS)}")
    out = ["# Made by make_shade.py: the ground in the shade of the buildings. Do not change this file by hand."]
    for place, (name, first, count) in enumerate(KINDS):
        for image in range(count):
            for shape in range(SHAPES):
                shade = shapes[place * SHAPES + shape]
                rows = zip(ground[first + image], shade, strict=True)
                out.append(f"# {name} {image + 1}, shape {shape + 1}")
                out += ["".join(g if s == "." else s for g, s in zip(row, over, strict=True)) for row, over in rows]
                out.append("")
    (SHEETS / "shaded.txt").write_text("\n".join(out))


if __name__ == "__main__":
    main()
