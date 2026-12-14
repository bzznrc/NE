# v0.9 environment assets

These source images are AI-generated illustrations, NOT personal photographs.
The user's original photographs were visual references and are not included.
`build-final-places.py` creates the runtime plates and transparent water poses.
It also records exact removal/isolation masks. The earlier Amsterdam canal
pavement clone left a person-shaped tonal artifact. The selected
`amsterdam-canal-repaired-v1.png` now supplies a complete repaired background,
copied intact by the builder; the original source, prior runtime and removal
mask remain provenance. Exact built-in imagegen prompt/review is in
`amsterdam-canal-repair-production.json`. Sea around extracted riders still uses
depth-matched texture in the original preparation. See
`docs/DECLUTTER_ENVIRONMENT_AUDIT.md` for the complete17-background review.
Walking character atlases are unchanged from v0.8.

The Amsterdam home uses the original room with a small repair beside the sink.
The [source record](amsterdam-sink-edge-production.json) gives its placement and
exact prompt. Rebuild with `python scripts/build-environments.py --amsterdam-home-only`.
