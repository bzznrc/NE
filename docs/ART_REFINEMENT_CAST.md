# Cast refinement record

The design reference is [ART_REFINEMENT.md](ART_REFINEMENT.md). The new source
family is `art-source/characters/pixel/`; the earlier `refined/` family remains
intact as provenance. `pixel/production.json` records the exact seven built-in
imagegen prompts. No external paid API or original photograph was used here.

Nur and Enrico now share deliberately stepped contours, grouped hair, quiet
small eyes, broad material values and muted highlights. All four distinct
standing outfits, all eight complete seated drawings, both eight-pose rear
climbs, their portraits, one two-person canoe and their separate surf/windsurf
poses use that family. The guest portrait source also matches. Supporting event
poses have their own versioned pixel sheets and source records. The checked-shirt
arrival drawing is a separate whole-body four-pose sheet.

`build-cast.py` remains the single character compiler. It registers the new
sources in the existing 352×512 raster cells / 176×256 logical cells. Nur/Enrico
retain 208/222 logical heights. Seated and rear drawings keep one uniform source
scale and explicit contact pins; Enrico's water seat and Nur's high rear pose
were translated to preserve transparent toe/finger margins. No body was stretched.

The former gait advanced a frame per three logical pixels with a two-degree
leg swing. The new held gait advances per seven pixels with a twelve-degree
whole-leg swing, pairing roughly 28 pixels of travel per stance half-cycle with
29 pixels of source-foot excursion. New dividers follow the actual transparent
gaps between whole source legs and shoes. The clothed pelvis overlaps hip roots;
no fixed bare thigh strip, thigh/shin splice, extra shoe or head patch is used.
Character rendering preserves stepped edges without smoothing. Rotated complete
legs receive only the small upward sole correction needed to keep shoes above
the fixed floor; no limb is scaled to fit a frame.

Transparent-edge preparation now clears generation matte even inside enclosed
leg/arm gaps. The earlier silhouette hole-fill could accidentally retain bright
red pixels there. Multi-pose event sheets use per-pixel alpha preparation while
retaining all complete drawings and all retained colour pixels. Source files are
unchanged. Canoe paddle contacts were remeasured against the new upper fists.

Fresh inspection artifacts belong in `tests/results/art-refinement/protagonists/`
and the current `tests/results/cast/` contact sheets. Behavioral checks supplement
the required runtime stills and recordings; they do not establish likeness or
artistic approval. Unidentified roles retain their existing pending-art status.

## Verification and visual review

Current art checks pass 143/143, including preservation of every opaque pixel
in all nine supporting sources; appearance checks pass 66/66. The final helmet
alpha repair retains real red helmet shading while removing transparent fringe.

Developer and portable anatomy runs each pass 25/25. Their three fresh recordings
per host cover sports walking in both directions, city walking in both directions,
and normal Modena walking/seating. All eight outfit gait rows, all complete seated
cells, both rear sequences, source leg contours and the nine supporting contact
rows were inspected separately. These are whole connected figures with consistent
pixel abstraction, clear held steps and readable garment/shoe silhouettes.

Full activity runs each pass 118/118 in the developer and exact portable hosts:
`tests/results/art-refinement/activities/developer-reviewed/` and
`portable-reviewed/`. All eight fresh sports recordings were inspected through
their decoded filmstrips: the wall stays fixed while complete rear poses ascend;
canoe shafts pass through the fists; Nur balances over her board; Enrico and the
rig lean together. The exact portable SHA256 at this review is
`7bb697e820addf5d947ae438e68e88b18b133e121a6de2b3c515c0a10d3002a0`.

Earlier timing failures remain preserved in the sibling `developer/` and
`developer-final/` folders. The first ran during concurrent browser/build work;
the sequential follow-up proved that PNG inspection itself took over 700 ms and
consumed the next cue. Only the review harness changed: it copies actual painted canvas pixels,
opens Journey with real keyboard input, exports the copied frame while paused,
and resumes after the world paints. It verifies Great/Miss paint before copying
and pauses recording during inspection. No game clock or state is directly
changed. The final sequential runs pass with the original scoring assertions.
Every browser/context owned by these runs was closed after completion.

Final transparency review caught legitimate red helmet shades inside the earlier
broad matte range. `prepare_sheet` now removes red only from translucent fringe
(alpha below 192) and preserves every opaque source pixel exactly. Nine direct
source-colour regressions protect helmets as well as skin/clothes; all three
Castle friends' complete pose sheets were recompiled and visually rechecked.
