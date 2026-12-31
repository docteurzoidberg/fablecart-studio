# Tests of Cat Burglar

`fablecart test` runs them all, in this order. The same buttons always give the same game, so a change of a map, of a speed or of `random` can make a recording useless: record
it again. In `game/src/robot.ts` set `ROBOT` to true, in `game/cart.txt` write `debug=yes`, run 20500 frames, then
`python3 art/log_to_inputs.py "TITLE" 20350 > tests/victory.inputs`. For the defeat, `ROBOT_WANTS` is "lose". Then put everything back.

## Victory

- Checks: the six markets can be robbed one after the other, the ending is shown, and the game goes back to the title
- Run: fablecart run --inputs tests/victory.inputs --frames 20300 --end-save out/victory.save --shots 160,1420,4320,6900,9000,10950,12820,13500,17500,19500,20190,20290
- Expect: level max = 6
- Expect: stars max = 3
- Expect: ending = 1
- Expect: phase = -1
- Expect: lives min >= 1
- Look: morning, day, golden afternoon, dusk, night; the light of the merchants is always clear, and stops at the stalls

## Defeat and new try

- Checks: caught three times is a defeat, and A starts the same market again with three lives
- Run: fablecart run --inputs tests/game_over.inputs --frames 1100 --shots 200,430,780,900
- Expect: lives min = 0
- Expect: lives max = 3
- Expect: phase max = 6
- Expect: lives = 2
- Look: the picture 780 says NO SUPPER!

## Box and meow

- Checks: the save is found again, another market is chosen, the cat waits in a box, her meow brings merchants who do not see her
- Run: fablecart run --inputs tests/box_and_meow.inputs --start-save out/victory.save --frames 1300 --shots 40,130,420,520,600,700,900,1200
- Expect: level = 2
- Expect: hidden = 1
- Expect: chased max = 0
- Expect: lives min = 3
- Look: question marks and orange light around the box, then everybody goes back to work

It starts from the save of "Victory", which must run first.

## The dog

- Checks: a meow wakes the dog of market 4, he barks, merchants come to look, and he bites within his leash
- Run: fablecart run --inputs tests/dog.inputs --start-save out/victory.save --frames 900 --shots 440,460,490,620
- Expect: dog awake max = 1
- Expect: chased max = 0
- Expect: lives = 2
- Look: a red ring shows how far the leash goes, and he sleeps again afterwards

## Pause and leave

- Checks: START stops the game and starts it again, SELECT goes back to the title
- Run: fablecart run --press "20 start; 100 start; 200 start; 260 start; 320 start; 380 select" --frames 500 --shots 230,480
- Expect: phase max = 6
- Expect: phase = -1

## By ear

- Checks: the music does not cover the effects, the change to the song of the chase is exciting and not annoying

## Difficulty

- Checks: the first market is easy for a person, the last one is hard but fair, and a chase can be escaped with a dash or a box
