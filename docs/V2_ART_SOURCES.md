# V2 artwork and prompt index

These raster sources were generated with the **built-in image_gen tool**
using existing approved game illustrations as identity/style references. No CLI,
paid API or original private photograph was used. Exact final prompts and
registration notes are preserved in the linked production JSON files.

| Complete source asset | Exact prompt / registration | Runtime output |
| --- | --- | --- |
| [Six-frame Enrico timelapse](../art-source/characters/likeness/enrico-timelapse.png) | [Production JSON](../art-source/characters/likeness/enrico-timelapse-production.json) | public/assets/characters/enrico-timelapse.png |
| [Natsumi and Naru sushi theft](../art-source/characters/likeness/meal-family-steal.png) | [Production JSON](../art-source/characters/likeness/meal-family-steal-production.json) | public/assets/characters/meal-family-steal.png |
| [Enrico belaying](../art-source/characters/likeness/enrico-belay.png) | [Production JSON](../art-source/characters/likeness/enrico-belay-production.json) | public/assets/characters/enrico-belay.png |
| [Capsized canoe and swimmers](../art-source/characters/likeness/canoe-capsize.png) | [Production JSON](../art-source/characters/likeness/canoe-capsize-production.json) | public/assets/characters/canoe-capsize.png |
| [Nur and Enrico holding controllers](../art-source/characters/likeness/couch-gaming.png) | [Production JSON](../art-source/characters/likeness/couch-gaming-production.json) | couchGaming: two complete static seated bodies with inward-facing controls and wrapped fingers |
| [Enrico holding closed/open book](../art-source/characters/likeness/enrico-reading-pair.png) | [Production JSON](../art-source/characters/likeness/enrico-reading-pair-production.json), [registration](../art-source/characters/likeness/reading-pair.json) | enricoReading: two registered complete poses; the book is part of each illustration |
| [Nur and Enrico holding ice creams](../art-source/characters/likeness/icecream-holding.png) | [Production JSON](../art-source/characters/likeness/icecream-holding-production.json), [registration](../art-source/characters/likeness/icecream-holding.json) | icecreamHolding: two static complete bodies for the brief authored pause; cones clear after they finish |

The single `scripts/build-cast.py` selects and prepares these whole sheets.
It also registers small pupil details inside previously empty lenses and the open
book's spine between its two covers. The source rectangles, silhouettes, hands
and registration points remain intact. The precise edits are indexed in
[face and book detail prompts](../art-source/characters/likeness/face-detail-retouches-production.json).
The wide Castle hall and climb zoom share the sparse wall from the
[Castle wall source recipe](../art-source/environments/castle-sparse-production.json).

The freely controlled Nur climb uses a connected drawing in
`src/actors/ContactClimber.ts`, painted as one coherent body from four actual
contacts with fixed-length arm/leg geometry. It uses the shared scene calibration
and existing sports palette. Knees and elbows bend in depth, one limb reaches at
a time, and three planted contacts support the other limbs. Tapered closed
contours, articulated wrists and shoes replace round-stroked tube limbs.
The cooperative TV level is original code-native pixel artwork, as requested by V2.

Runtime PNG/WebP choices and asset IDs are recorded in [RUNTIME_ASSETS.json](RUNTIME_ASSETS.json).
The original authoring PNGs remain provenance, even where a smaller lossless
runtime file is selected. No photograph is bundled.

Final aesthetic/likeness approval remains the author's. Missing supporting-person
references remain pending; no invented guest likeness was generated.
