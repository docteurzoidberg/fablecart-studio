# Tests of Voxel Flight

## A flight
- Checks: the plane flies over the three kinds of ground, and catches a balloon
- Run: fablecart run --inputs tests/flight.inputs --frames 760 --shots 60,200,320,480,750
- Expect: ground max = 2
- Expect: balloons last < 12
- Look: the ground has textures in the pictures 60, 200 and 750, plain cubes in 320, and is smooth in 480
