# Tests of Small Time

The recorded games were played by the driver of `game/src/robot.ts`: set `ROBOT` in `game/src/config.ts` to `story`, `tour` or
`brawler` and `debug=yes` in `game/cart.txt`, run, and turn the log into rules. They are exact only as long as the streets, the people and `random` do not change.

## The whole story
- Checks: the eight jobs can be done, the boat leaves, and a new game starts from zero
- Run: fablecart run --inputs tests/win-and-restart.inputs --frames 17300 --shots 60,1500,3000,5230,8000,12000,16105,16300,17000
- Expect: job max = 8
- Expect: job last = 1
- Expect: mode max = 6
- Expect: money max > 80000
- Expect: money last < 1000
- Expect: badges max >= 3
- Expect: lives min = 3
- Expect: lives last = 4
- Look: jobs 1 to 3 by day, 4 and 5 at sunset, the last three at night with lit windows and headlights
- Look: the picture 16300 shows the boat leaving under BON VOYAGE

## Around the city
- Checks: a missed job, the pause and its map, a car sold at the garage, a respray at the spray shop, a dive into the sea
- Run: fablecart run --inputs tests/tour.inputs --frames 12000 --shots 2050,3150,6530,7280,8300
- Expect: mode max = 7
- Expect: job max = 1
- Expect: money max > 700
- Expect: lives min < 4
- Look: the picture 2050 shows the map, with the arrow of the player on a street
- Look: the picture 6530 says SOLD, and 7280 NEW PAINT

## Game over
- Checks: the police and the traffic win against a player who only fights, then a new game starts
- Run: fablecart run --inputs tests/game-over.inputs --frames 12000 --shots 2910,3000,9700,9990
- Expect: mode max = 5
- Expect: lives min = 0
- Expect: lives last = 4
- Expect: job max = 0
- Look: the picture 9700 says GAME OVER, 9990 shows a new game

## By ear
- Checks: each car has its radio, the chase has its song, and neither covers the sirens, the shots and the phones

## With a gamepad
- Checks: driving, the handbrake and the help to aim feel right, and the first job is easy enough
