#!/usr/bin/env python3
"""Writes game/src/score.ts from the songs of game/sounds.txt: a game hears its songs, but cannot read their notes.

    python3 make_score.py
"""
import json
import re
from pathlib import Path

GAME = Path(__file__).parent / "game"
SEMITONES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def number(note: str) -> int:
    letter, sharp, octave = re.fullmatch(r"([A-G])([#b]?)(\d)", note).groups()
    return (int(octave) + 1) * 12 + SEMITONES[letter] + {"#": 1, "b": -1, "": 0}[sharp]


songs: dict[str, dict] = {}
steps: dict[str, dict[str, list[str]]] = {}
for line in (GAME / "sounds.txt").read_text().splitlines():
    if found := re.match(r"song (\w+) tempo=(\d+)", line):
        song = found[1]
        songs[song] = {"tempo": int(found[2])}
        steps[song] = {}
    elif found := re.match(r"(\w+(?:#\d)?):(.*)", line):
        steps[song].setdefault(found[1], []).extend(word for word in found[2].split() if word != "|")

for song, tracks in steps.items():
    longest = max(map(len, tracks.values()))
    songs[song]["steps"] = longest
    songs[song]["tracks"] = []
    for name, words in tracks.items():
        notes = []
        # [step, length, note]: 0 for the usual note of a drum.
        for step in range(longest):
            word = words[step % len(words)].rstrip("!")
            if word == "-":
                notes[-1][1] += 1
            elif word != ".":
                notes.append([step, 1, 0 if word == "x" else number(word)])
        songs[song]["tracks"].append({"name": name.split("#")[0], "notes": notes})

text = "// Made by make_score.py from sounds.txt: the notes that the screen shows.\n"
text += "export type Note = [step: number, length: number, note: number];\n"
text += "export interface Song {\n  tempo: number;\n  steps: number;\n  tracks: { name: string; notes: Note[] }[];\n}\n\n"
text += "export const SONGS: Record<string, Song> = {\n"
for song, data in songs.items():
    text += f"  {song}: {{\n    tempo: {data['tempo']}, steps: {data['steps']},\n    tracks: [\n"
    for track in data["tracks"]:
        text += f"      {{ name: \"{track['name']}\", notes: {json.dumps(track['notes'], separators=(',', ':'))} }},\n"
    text += "    ],\n  },\n"
(GAME / "src/score.ts").write_text(text + "};\n")
