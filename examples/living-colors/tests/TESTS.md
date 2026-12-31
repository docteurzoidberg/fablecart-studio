# Tests of Living Colors

## One day
- Checks: the hours go by, the colors can be stopped, and the palette can be seen
- Run: fablecart run --inputs tests/one-day.inputs --frames 1000 --shots 5,130,170,430,560,690,820,860,990
- Expect: still max = 1
- Expect: palette max = 1
- Expect: hour max = 23
- Expect: hour min = 0
- Look: the sun moves from left to right, the windows light up in the evening, and the fire lights the grass at night
