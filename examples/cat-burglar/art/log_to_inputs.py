#!/usr/bin/env python3
"""Turns out/reports/log.txt, written by the robot, into rules for "fablecart run --inputs". Usage: log_to_inputs.py TITLE LAST_FRAME > FILE"""
import re
import sys
from pathlib import Path

LOG = Path(__file__).resolve().parent.parent / "out/reports/log.txt"

print(f"# {sys.argv[1]} Recorded with the robot of game/src/robot.ts.")
for line in LOG.read_text().splitlines():
    rule = re.fullmatch(r"frame \d+: ((\d+)-\d+ [a-z+]+)", line)
    if rule and int(rule[2]) <= int(sys.argv[2]):
        print(rule[1])
