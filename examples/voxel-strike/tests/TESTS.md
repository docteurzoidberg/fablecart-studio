# Tests of Voxel Strike

`screen` is 0 for the title, 1 for the flight, 2 for a defeat, 3 for a victory. `phase` follows a stage: 0 waves, 1 alarm,
2 boss, 3 the boss falls apart, 4 stage clear, 5 the ship is destroyed, 6 the last boss is beaten.

A change of the rules, of the waves or of the calls to `random` makes the recorded games useless. To record a new victory, let the
game show itself: set `RECORD_DEMO` to true in `game/src/lib.rs` and `debug=yes` in `game/cart.txt`, then `fablecart run --frames 16000`
without any button. It logs the buttons that it chooses, as rules: copy them from
`out/reports/log.txt`, one per line and without `frame N:`, after a first line `900 start`.

## Victory
- Checks: the three stages can be won, and the game starts again from the first one after the victory
- Run: fablecart run --inputs tests/win-and-restart.inputs --frames 16700 --shots 60,1500,4400,7000,9000,13800,16200,16600
- Expect: screen max = 3
- Expect: stage max = 3
- Expect: kills max = 139
- Expect: score max = 78550
- Expect: shield min = 1
- Expect: power max = 3
- Expect: screen = 1
- Expect: stage = 1
- Look: each stage has its own ground and sky, and its own boss: a saucer, a scarab, a skull
- Look: the frame 16200 shows VICTORY in yellow cubes, with the new high score

## Defeat and second try
- Checks: a lost stage starts again from its beginning, without the score; B goes back to the title; pause and smooth ground work
- Run: fablecart run --inputs tests/lose-and-retry.inputs --frames 10500 --shots 5990,6100,7050,7150,7220,7300,7550,8600,9600
- Expect: screen max = 2
- Expect: screen changes = 7
- Expect: shield min = 0
- Expect: stage max = 2
- Expect: score max = 29450
- Expect: score = 0
- Expect: stage = 1
- Look: the frame 7150 is paused, the frame 7300 has a smooth ground, the other ones have cubes
- Look: the title of the frame 9600 shows the high score of the first try, 029450

## The game shows itself
- Checks: without any button, the title gives way to a demo that destroys enemies and does not count for the high score
- Run: fablecart run --frames 3000 --shots 850,950,2000,2990
- Expect: screen = 1
- Expect: kills > 15
- Expect: shield > 2
- Look: DEMO - PRESS ENTER blinks at the bottom, and HIGH stays at 010000

## By hand
- Checks: the shots, the hits and the explosions are heard over the music, and a long fight does not tire the ears
- Checks: the ship answers well to the keyboard and to a gamepad
