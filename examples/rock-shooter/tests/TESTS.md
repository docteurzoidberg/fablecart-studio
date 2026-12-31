# Tests of Rock Shooter

## One game
- Checks: rocks can be shot, the three lives can be lost, the best score is kept, and the title comes back
- Run: fablecart run --inputs tests/one-game.inputs --frames 2400 --shots 5,130,640,1000,2300
- Expect: score max > 300
- Expect: lives max = 3
- Expect: lives last = 0
- Expect: best last > 300
- Look: the ship leans when it moves, and a broken rock explodes where it was
