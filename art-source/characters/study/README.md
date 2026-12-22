# NE character masters

The source PNGs here are the inputs to `python scripts/build-cast.py`.
The original benchmark remains available separately for comparison.
`masters.json` records the benchmark prompts, including its earlier sketches.
`prompts.json` records the extended outfits, poses, activity drawings and calls.
Names starting with @ refer to review contact sheets made from the preceding
game art. No personal photographs go into the compiler.

## Registration

- Register Enrico at 222 logical pixels and Nur at 196. This gives the
  closest whole-pixel pair at the established 170 cm scale for Enrico and
  150 cm for Nur. Keep the 208-unit room calibration independent.
- Register one standing drawing per outfit on the shared 88,246 foot pivot.
  Trace the cuffs, hips and inseam in the original coordinates. Preview
  both stride extremes against a light ground and a dark ground. The torso,
  hair, face and hands stay identical at rest and throughout the gait.
- Keep the warm outlines and natural edge coverage of the transparent
  originals. Reduce once in the compiler and ship lossless WebP. The
  renderer filters character drawings locally inside a saved canvas state.
- Use whole poses for furniture, harnesses and tools. Register physical
  contacts in the corresponding appearance module and verify them in motion.
  The meal sheets combine the approved seated masters with the established
  family gestures and high-chair choreography in the Osaka source folder.
- Expression columns from left to right are neutral, smiling, laughing,
  concerned and surprised. The calls use their own paired busts. The
  pre-existing broadcast still occupies the lower part of the call atlas.

## Review

`npm run test:art` verifies the shipped cells and full gait against the
selected sources. `npm run test:appearance` regenerates the lineups,
125-pose comparison and measurements under `tests/results/cast`.
Use `node tests/review_v3_gameplay.mjs gait party` with the development
server to record walking and stopping with the cast in the room.
