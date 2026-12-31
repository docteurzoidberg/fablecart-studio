# Tests of Lantern Keep

`fablecart test` runs them all, in this order. Each recorded game is a list of buttons, and the same buttons always give the same game. A change of the
rules or of a level can make a recording useless: record it again with the robot of `game/src/robot.ts`, and `debug=yes` in `game/cart.txt`.

## Solo victory

- Checks: one player can finish the six levels with every ember
- Run: `fablecart run --inputs tests/solo_victory.inputs --frames 7150 --end-save out/solo.save`
- Expect: level = 6
- Expect: won = 1
- Expect: lost max = 0
- Expect: ending = 1

## Lose and try again

- Checks: the progress is found again, then pause, defeat, new try and defeat
- Run: `fablecart run --inputs tests/lose_and_retry.inputs --frames 2000 --start-save out/solo.save`
- Expect: level = 6
- Expect: lost = 1
- Expect: lost changes = 4

It starts from the save of "Solo victory", which must run first.

## Victory with a friend

- Checks: two players finish the six levels together, without losing a heart
- Run: `fablecart run --inputs tests/friend_victory.inputs --frames 5000`
- Expect: ending = 1
- Expect: lost max = 0
- Expect: hearts min = 3
- Expect: friend hearts min = 3

## The friend falls

- Checks: a friend who loses every heart does not stop the game, and comes back with the next lantern
- Run: `fablecart run --inputs tests/friend_falls.inputs --frames 7150`
- Expect: friend stands min = 0
- Expect: friend stands = 1
- Expect: ending = 1

## By ear

- Checks: the music does not cover the effects, and no sound is cut

## Two gamepads

- Checks: with two real gamepads, the second player joins with A on the title screen

## Browser

- Checks: finish a level, reload the page: the level is still finished

## Difficulty

- Checks: a person can finish level 6 without being discouraged, the robot never hesitates
