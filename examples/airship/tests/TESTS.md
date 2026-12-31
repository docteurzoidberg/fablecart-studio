# Tests of the Airship

## The tour
- Checks: without a player, the three views follow each other and the ship stays over the island
- Run: fablecart run --frames 2500 --shots 60,700,1050,1400,1700,1950,2300
- Expect: view max = 2
- Expect: view last = 0
- Look: the mountains go by slower than the houses, the trees stay in their place when the ground turns

## A player
- Checks: the arrows steer the ship in the three views, and X goes to the next one
- Run: fablecart run --inputs tests/player.inputs --frames 1000 --shots 100,190,330,400,550,660,810,990
- Expect: view max = 2
- Expect: view last = 0
- Expect: height max = 100
- Expect: height min = 0
- Look: the picture is clear again after each cloud
