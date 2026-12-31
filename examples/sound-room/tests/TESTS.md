# Tests of the Sound Room

## Every sound
- Checks: the twelve sounds can be played, the engine speeds up while it is held, and the songs follow each other
- Run: fablecart run --inputs tests/every-sound.inputs --frames 700 --shots 60,300,420,560,690
- Expect: chosen max = 11
- Expect: song max = 2
- Look: the notes that touch the red line are white, and the pressed pad is yellow

## With the mouse
- Checks: the mouse chooses and plays a pad, holds the engine, changes the song, and leaves the arrows usable
- Run: fablecart run --inputs tests/mouse.inputs --frames 420 --shots 30,61,150,190,321,391
- Expect: chosen max = 11
- Expect: chosen = 1
- Expect: song = 1
- Expect: engine speed max = 1
- Look: the arrow becomes a hand over the pads and over the button of the songs

## By ear
- Checks: the notes of the screen are the ones that are heard, at the right moment
- Checks: no effect is covered by the songs
