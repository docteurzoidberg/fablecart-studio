# Tests of the Swarm

## The four shapes
- Checks: 512 sprites go from one shape to the next, can be fewer, and can stop turning
- Run: fablecart run --inputs tests/shapes.inputs --frames 1050 --shots 100,240,380,560,740,870
- Expect: shape max = 3
- Expect: count min < 100
- Expect: count last = 512
- Expect: turning last = 0
- Look: a galaxy, a ball and a knot where the big sprites hide the small ones
