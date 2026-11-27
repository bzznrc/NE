# Likeness revision sources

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
| walking-source.png | Eight outfit anchors, walking bodies, protagonist portraits | [Record](../art-source/characters/likeness/walking-production.json) |
| seated.png | Eight dedicated complete seated outfits | [Record](../art-source/characters/likeness/seated-production.json) |
| nur-climb-rear.png | Eight whole rear climbing poses | [Record](../art-source/characters/likeness/nur-climb-rear-production.json) |
| enrico-climb-rear.png | Eight whole rear climbing poses | [Record](../art-source/characters/likeness/enrico-climb-rear-production.json) |
| canoe.png | Complete craft and both occupants | [Record](../art-source/characters/likeness/canoe-production.json) |
| water.png | Nur surf and Enrico windsurf bodies | [Record](../art-source/characters/likeness/water-production.json) |
| enrico-arrival.png | Four complete carry/lower/release/return poses | [Record](../art-source/characters/likeness/enrico-arrival-production.json) |
| meal-nur.png | Four complete meal/phone poses | [Record](../art-source/characters/likeness/meal-nur-production.json) |
| meal-enrico.png | Three complete meal poses | [Record](../art-source/characters/likeness/meal-enrico-production.json) |
| placement.png | Four complete reaching bodies | [Record](../art-source/characters/likeness/placement-production.json) |
| supporting-yingruo.png | Three helmet-free suspended poses | [Record](../art-source/characters/likeness/supporting-yingruo-production.json) |
| supporting-flora.png | Three helmet-free wall poses | [Record](../art-source/characters/likeness/supporting-flora-production.json) |
| supporting-namrata.png | Three helmet-free belaying/advice poses, warmer brown complexion | [Record](../art-source/characters/likeness/supporting-namrata-production.json) |

Unchanged selected sources remain pixel/guests.png and the supporting pixel
sheets for Friso, Yugo and Natsumi/Naru. No extra supporting-role outfits are
needed. Environment art, Castle wall registration, travel/UI design and story
content remain from the preceding refinement.

The single build-cast.py compiler records selected source paths and SHA256s in
docs/ASSET_MANIFEST.json. All runtime registration uses complete frames and one
shared source scale; changed hair margins, blazer hems and pose contacts are
measured in source coordinates.
