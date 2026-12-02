# Complete environment raster audit — 27 November 2026

Reference: [current declutter brief](DECLUTTER_PASS.md). All17 complete clean
runtime background PNGs were individually inspected at native resolution for
missing paint, alpha holes, cutout silhouettes and obvious malformed patches.
The alpha scan found every background fully opaque; the visual review remains
necessary because the Amsterdam defect was baked into opaque colour pixels.
Per-scene notes, native dimensions and hashes are recorded in
`tests/results/declutter/environment-audit.json`.

Two backgrounds needed repair. Amsterdam canal contained the tonal silhouette
of a removed foreground walker at approximately (498–660,510–835). The old
`build-final-places.py` person-shaped clone mask had copied paving texture into
that outline. This was a source PNG defect, not a runtime mask. Built-in imagegen
restored continuous paving courses while retaining the street composition and
healthy painted people, bicycles, rail, tree, bridge and architecture. The old
runtime is preserved as `amsterdam-canal-before-repair-v1.png`; the selected
`amsterdam-canal-repaired-v1.png` is copied byte-for-byte into the runtime path.
Exact prompt and provenance are in the adjacent repair-production JSON.

The final-places builder now copies the repaired source and cannot reapply the
old clone polygon. The previous original source and removal mask remain historical
evidence. Imagegen returned1671×941 pixels; the shared renderer draws the artwork
at the canonical1672×941 logical scene size, one pixel of horizontal rounding.

Modena's upper facade clone rectangles and paving seam were separately repaired
by the parent pass. The fresh selected runtime was independently re-inspected:
continuous facade edges and paving now replace the pasted rectangles, with the
Goblet terrace, crowd composition and lighting retained. Its provenance is in
`art-source/environments/modena-backdrop-repair-production.json`.

No additional clear missing-paint or cutout defect was found in the other15
backgrounds. Amsterdam home's green sofa/footstool, kitchen, furniture and clear
painted floor were retained. Its removed live boxes/picture clutter did not call
for painting over valid furniture. The previous Castle wall/close-up registration
also remains untouched. Source-raster review is separate from the parent's fresh
all17 navigation and interaction verification, which passed296 checks on each
host under `tests/results/declutter/developer-final/` and `portable-final/`.
