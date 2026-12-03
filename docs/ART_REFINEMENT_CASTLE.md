# Castle wall refinement

Reference: [current design brief](ART_REFINEMENT.md), Castle wall section.

## Current shared wall — 2 December 2026

`castle-interior-route-v4.png` places the clear front panel from the sparse v2
painting at the painted wall corners and mat edge. The side walls and mat come
from the full rope-corrected hall, which removes the previous visible rectangle
from the old zoom artwork. The central playable route has
16 irregularly placed rounded, colored and shaded rocks. `climbingHolds.ts`
owns those same contacts for gameplay
and both views. Scripted friends retain their four authored contacts and staging.

Rock contact supplies stable support. Clicking the bare central wall reaches
that spot but the limb slips. Any two limbs away from colored holds trigger a
belayed fall. The original side wall holds remain part of the background.

Both views now sample the same `castleHall` texture. The 1.9× camera reads source
rectangle [411,330,880,495] and draws it at that identical world rectangle. There
is no second image to reinterpret geometry or add holds on entry. Nearest-pixel
rendering keeps the illustrated edges crisp; fresh full-size room and zoom
captures were inspected together. The former close-up WebP is hash-verified in
`.tools/archive/castle-cleanup-2026-12-02/`, while all original PNG sources remain.

The two former Castle textures totalled 3,387,572 bytes. The single wall image
saves 6,286,720 bytes of decoded RGBA upper bound. `build-environments.py --castle-only`
reproduces the source composition and selected runtime image through the shared
physical-format contract. It creates no runtime PNG or separate zoom copy.

The exact composition polygon and source choices are recorded in
[`castle-route-production.json`](../art-source/environments/castle-route-production.json).
The retained sparse source's built-in imagegen prompt remains in
[`castle-sparse-production.json`](../art-source/environments/castle-sparse-production.json).
The source proof under `tests/results/castle-route-2026-12-02/` verifies 1,209,075
unchanged pixels outside the front panel and RGBA-exact runtime encoding for
the initial placement. The final staggered route was captured in
`tests/results/climbing-stagger-pass/developer/`. Earlier sparse-side and 36-hold
captures are under `tests/results/castle-cleanup-2026-12-02/`.

## Earlier wall refinement (historical)

The following describes the superseded dedicated zoom image and earlier timing
activity. Its provenance and test evidence remain retained, not current behavior.

The painted floating U loops have been replaced by paired strands descending
from top clips to the mat. The twelve existing rope routes retain their colours
and positions. The outermost strands continue behind the existing bench/shelf;
the furniture still occludes those floor contacts. Scripted friends retain their
independent registered live ropes. Their upper endpoints now meet measured painted
clip centres: Yingruo uses the blue clip at (898,206), Flora the green clip at
(1162,226). The earlier (960,200)/(1260,238) endpoints floated beside/below clips.
Only upper endpoints changed; harness, hands, feet, holds and story timing stayed
fixed. `CASTLE_TOP_CLIPS` owns this registration; `top-clips.png` in the evidence
folder shows the inspected source crop. The optional activity adds no live rope.

The dedicated `castle-closeup.png` is 1672×940 native pixels for the central
880×495 world-pixel rectangle at (411,330). Its inverse downsample occupies that
same rectangle in `castle-interior.png`. The views therefore use the same central
illustration, including all holds, ropes and panel edges. This avoids switching
between two independently interpreted walls. The remaining full-hall image comes
from the rope-corrected master. The source composite seam was inspected at full
resolution, including the floor grid and wall polygon edges. Regenerating that
composite from its two source images produced zero differing pixels; both runtime
PNGs are byte-identical to their selected sources. See
`tests/results/art-refinement/castle/registration.json`.

The 1.9× render-only camera now remains fixed. Complete atlas bounds for both
heights fit across the entire existing 154px ascent, so successful cues visibly
raise the person against a stationary wall. World/contact calibration, saved feet,
identity heights, script and timing remain unchanged. Journey restores the full
hall view. A ±0.132 world-pixel vertical bleed fills the fractional 941/1.9 edge.
The native close-up fills the 941px screen height with one pixel of aspect-ratio
rounding, rather than enlarging the original495px crop to full screen.

Built-in imagegen supplied the rope correction and the dedicated crop redraw.
The tool returned 1672×941 even for explicit larger full-master requests, so the
selected close-up resolves a smaller area at that native output size. Original
environment sheets remain intact. Exact selected prompts, attempts, inputs and
registration are in
`art-source/environments/castle-refinement-production.json`. The one environment
compiler copies the selected registered source pair intact for both hosts.

Typecheck,15 supporting and29 contact-scale checks passed, including clip
registration, native texture density, fixed wall projection, full-atlas margins,
identity factors and Journey switching. The final serialized optional-climb runs
passed52/52 in actual localhost and52/52 in the exact portable file, without
browser errors. Evidence is under `tests/results/art-refinement/castle/`:
`developer-final-serial/` and `portable-final/` contain both protagonists'
recordings, recording filmstrips and full-size reach/settle/miss captures. They
were visually inspected for connected held poses, stationary wall detail, clear
ascent and responsive margins. `full-ascent/` contains an additional complete
40-cue assisted Enrico ascent recording and final image; the taller body remains
fully visible below the subtitle at the top of the route.

Those optional-climb runs used export SHA256
`968b4561d1dcd1127b2e197c98d99100f6441fca101f26576878de2b3c0d7748`.
The later scripted-friend clip registration and separate Toya arrow correction do
not affect that activity rendering; final event routes are checked separately by
the parent verification pass. Earlier partial developer/HMR and parallel-load
timing attempts remain in `developer/` and `developer-final/`; neither is reported
as final acceptance. All browsers opened by these climbing reviews were closed.

The final scripted-friends reruns after the helmet and top-clip repairs passed
40/40 on localhost and 41/41 on the exact final portable export. Their fresh
recordings and full-size captures were inspected under
`tests/results/art-refinement/events/castle-final-developer/` and
`castle-final-portable/`. The full export also passed its all-17 source traversal.
