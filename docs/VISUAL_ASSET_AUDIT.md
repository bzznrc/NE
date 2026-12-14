# Visual asset and anatomy pass — 2 December 2026

This inventory documents the first visual pass. The follow-up review in
[TEST_REPORT.md](TEST_REPORT.md) covers the shared Castle wall, eyes and book
spine. Use [RUNTIME_ASSETS.json](RUNTIME_ASSETS.json) for the current paths.

V2's wording, 17 maps, stable IDs, saves and intended activities remain unchanged.
The pass corrects held objects and climbing anatomy, removes retired runtime art,
packs identical frames, and reduces delivered image bytes without lossy encoding.

## Required drawings and motion

- Nur and Enrico use everyday, city and sports floor atlases. Casual Enrico
  wears white sneakers in his shared and contextual poses. Five walking cells
  derived from the final montage drawing carry his grown appearance through
  the rest of the Turin apartment visit.
  Waterwear appears in the complete canoe, surf and windsurf drawings. Unused
  water walking atlases and the retired rear-climb atlases are not loaded.
- The Castle ascent uses the shared sports outfits and the existing full hall painting.
- The sofa uses two complete held-controller drawings. Fingers and controllers
  belong to the same illustration; the controllers face the players. No sticker
  props or animated button-press hands remain.
- Reading uses two complete closed/open book poses. Ice cream uses two complete
  transient cone-holding poses. Their books, cones and wrapped fingers are part
  of the drawings, with common scales and registered seat/floor contacts.
- Castle friends, Turin cooking/arrival/timelapse, Osaka's coordinated family,
  the canoe and both water sports retain their distinct required views.
  Missing reference-dependent roles remain invisible rather than invented.

## Inventory and packing

| Measure | Before | After |
| --- | ---: | ---: |
| Declared runtime images | 59 | 55 |
| Delivered image bytes | 53,858,036 | 39,113,416 |
| Decoded RGBA upper bound | 285,591,460 | 246,817,844 |
| Floor walking atlases | 8 | 6 |
| Physical floor-atlas cells | 80 | 36 |

Image payload falls **27.4%** and the decoded RGBA upper bound falls **13.6%**,
including the newly corrected held-object drawings. The RGBA figure is
`width × height × 4` summed over images, not measured browser resident memory.

Each floor atlas uses six cells for ten logical floor poses. Nur's sports atlas also contains her rear-facing ascent poses.
The mapping is `[0,0,1,2,1,0,3,4,3,5]`: idle/neutral and repeated gait positions
share exact drawings. All 80 pre-packing logical frames were verified RGBA-exact;
the existing eight-step walking cadence, dimensions, pivots and proportions do
not change. Runtime and the single compiler read the same `atlasLayout.ts`.

The couch sheet packs two whole selected rectangles into 1190×887. Reading packs
two common-scale whole poses into 630×521; cone holding packs two into 400×512.
These are complete pose regions, with no limb extraction or per-frame body fit.

## Physical encoding and delivery

All 55 active images use smaller lossless WebP files, selected by measured size
and exact decoded RGBA comparison against the selected PNG staging images.
Backgrounds retain their original resolution. Source PNGs, prompts, references
and earlier art remain intact; retired generated files were byte-verified into
the local archive before removal from the active tree.

`runtimeImageFormats.ts` makes physical paths explicit. The flat
[runtime map](RUNTIME_ASSETS.json) supports inspection tools without probing for
old PNG fallbacks. Character compilation writes the selected format directly
and reuses an existing exact image instead of recompressing it unnecessarily.
Portable export writes the actual image MIME. Vite emits only declared runtime
images, excluding offline atlas metadata and any unregistered public files.

The actual Edge decoder/canvas comparison records a useful distinction:
**26 images produce identical canvas RGBA; 29 have RGB rounding in translucent
pixels during browser premultiplication.** Source RGBA bytes, alpha and fully
opaque RGB remain exact for all 55. Straight RGB readback differences reach 128
only at nearly transparent resampling fringes, and at most 4 where alpha is at
least 64. Actual compositing over black and white differs by at most **one RGB
level**. This bounded decoder behavior does not change silhouettes, contacts,
geometry or the registered drawings; it is not described as universal canvas
pixel identity.

## Evidence and tools

- [Machine-readable before/after summary](../tests/results/visual-asset-pass/summary.json)
- [Current runtime import/use graph](../tests/results/visual-asset-pass/current-usage.json)
- [Actual all-17/18-visit draw trace](../tests/results/visual-asset-pass/usage-browser/report.json)
- [Exact logical-frame packing proof](../tests/results/visual-asset-pass/atlas-packing-proof.json)
- [Encoding size/raw-RGBA comparison](../tests/results/visual-asset-pass/encoding-comparison.json)
- [Actual Edge decoding/compositing diagnostic](../tests/results/visual-asset-pass/browser-codec/report.json)
- [Verified retired-file inventory](../tests/results/visual-asset-pass/retired-runtime-files.json)

`scripts/build-cast.py` remains the single character compiler.
`asset-usage.mjs`, `runtime_images.py`, `image-info.mjs` and
`optimize-runtime-assets.py` share its physical-file contract with QA and builds.
Source draw traces confirm neither water walking atlas, the old panel nor Naru's
unused portrait is drawn. Dedicated water poses remain present. Browser captures
and motion review establish visual findings separately from numeric checks;
current final verification is recorded in [TEST_REPORT.md](TEST_REPORT.md).
