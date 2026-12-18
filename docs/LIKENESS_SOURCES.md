> V2 additions: [new complete sources and exact built-in imagegen prompts](V2_ART_SOURCES.md).
> Current runtime selection and packing: [visual asset audit](VISUAL_ASSET_AUDIT.md).

# Likeness revision sources

The [December face plates and prompts](../art-source/characters/wardrobe/faces-production.json)
record the standing models, seated outfits, actions, water sports and Turin
progression. Each contextual prompt combines the shared prefix and its own
suffix. The author supplied the two new portrait references privately.
The compiler takes the regular portraits from the everyday drawings and
Nur's facepalm from its own complete illustrated gesture.

The [wardrobe source record](../art-source/characters/wardrobe/production.json)
selects the finished full-size sheets for walking, sitting, climbing, reading,
the sofa, ice cream and the six Turin frames. Osaka's prop gestures use
the [full seated drawings](../art-source/characters/osaka/seated-gestures-production.json).
The [Osaka guest sheets](../art-source/characters/osaka/guests-production.json)
register Yugo, Natsumi and Naru on the adult cushions and the high chair.
It also indexes the original generated drawings and their exact prompts.

[LIKENESS_PASS.md](LIKENESS_PASS.md) is the current appearance brief.
[ART_REFINEMENT.md](ART_REFINEMENT.md) continues to define the restrained pixel
style. These whole-pose edits use built-in imagegen, with the previous selected
sheet as the pose/layout reference and the new walking sheet as the shared
identity and palette anchor. Earlier sources remain intact.

The two supplied Nur/Enrico photographs were used only as authorised identity
references in built-in imagegen. They are not copied into this repository,
compiled assets, the production bundle or portable HTML.

| Selected source in art-source/characters/likeness/ | Runtime use | Exact prompt and provenance |
| --- | --- | --- |
| walking-source.png | Six active floor atlases and protagonist portraits; all eight source outfit anchors remain provenance | [Record](../art-source/characters/likeness/walking-production.json) |
| seated.png | Complete seated drawings in the six active floor atlases; water seating source retained, not shipped as unused walking art | [Record](../art-source/characters/likeness/seated-production.json) |
| tennis-shoes.png | Earlier casual footwear study. Green and blue tabs supplied the colour reference for the finished figures. | [Original study](../art-source/characters/likeness/tennis-shoes-production.json) |
| running-shoes.png | Earlier dark and light trainer studies for the Castle outfits. | [Original study](../art-source/characters/likeness/running-shoes-production.json) |
| nur-climb-rear.png | Whole rear-facing poses for Nur's shared sports atlas. | [Record](../art-source/characters/likeness/nur-climb-rear-production.json) |
| enrico-climb-rear.png | Historical whole-pose source. Enrico belays in his shared sports outfit. | [Record](../art-source/characters/likeness/enrico-climb-rear-production.json) |
| canoe.png | Complete craft and both occupants | [Record](../art-source/characters/likeness/canoe-production.json) |
| water.png | Nur surf and Enrico windsurf bodies | [Record](../art-source/characters/likeness/water-production.json) |
| enrico-arrival.png | Historical source only; Turin suitcase poses and the unused runtime sheet are retired | [Record](../art-source/characters/likeness/enrico-arrival-production.json) |
| meal-nur.png | Original eating and handset gestures used to author the full seated drawings. Resting uses the shared seated atlas. | [Original poses](../art-source/characters/likeness/meal-nur-production.json) |
| meal-enrico.png | Original drinking gesture used to author the full seated drawing. Resting uses the shared seated atlas. | [Original poses](../art-source/characters/likeness/meal-enrico-production.json) |
| placement.png | Historical complete reaching source only; retired Amsterdam placement art is not shipped | [Record](../art-source/characters/likeness/placement-production.json) |
| supporting-yingruo.png | Three helmet-free suspended poses | [Record](../art-source/characters/likeness/supporting-yingruo-production.json) |
| supporting-flora.png | Three helmet-free wall poses | [Record](../art-source/characters/likeness/supporting-flora-production.json) |
| supporting-namrata.png | Three helmet-free belaying/advice poses, warmer brown complexion | [Record](../art-source/characters/likeness/supporting-namrata-production.json) |
| eye-rounded-reference.png + face-detail-retouches.json | Small rounded eyes with tiny highlights registered inside 29 original lens interiors; inherited by gait frames and portraits without changing faces or body geometry | [Record](../art-source/characters/likeness/face-detail-retouches-production.json) |

Unchanged selected sources remain pixel/guests.png and the supporting pixel
sheets for Friso, Yugo and Natsumi/Naru. No extra supporting-role outfits are
needed. Environment art, Castle wall registration, travel/UI design and story
content remain from the preceding refinement.

The single build-cast.py compiler records selected source paths and SHA256s in
docs/ASSET_MANIFEST.json. All runtime registration uses complete frames and one
shared source scale; changed hair margins, blazer hems and pose contacts are
measured in source coordinates.

Runtime files may be lossless WebP while their source/provenance remains PNG.
The exact active file for each stable key is in [RUNTIME_ASSETS.json](RUNTIME_ASSETS.json).
The compiler packs identical floor cells with one shared logical-frame map;
no visible pose or gait timing is discarded by this deduplication.
