# Castle hall

The room uses one full-width painting. Its front wall and side walls share
the same illustrated holds, wall volumes, ropes and lighting.
[Selected room painting](../art-source/environments/castle-interior-ropes-v1.png) ·
[Original source prompt](../art-source/environments/castle-refinement-production.json)

Nur faces the wall as she climbs. Each step cycles through three complete
rear-view poses from her sports atlas. She plants her feet, reaches, then
lifts a knee. The drawings share one scale and alternate sides as she moves.
Her rope runs from her waist through the yellow clip at (731, 207) to Enrico's
hands. He belays from below in his usual sports outfit.
[Nur's source poses](../art-source/characters/likeness/nur-climb-rear.png)

Yingruo, Flora and Namrata keep their separate scripted staging.
The painted blue clip at (898, 206) and green clip at (1162, 226) anchor the
friends' ropes.

Run `python scripts/build-environments.py --castle-only` to reproduce
the lossless runtime painting. The compiler repairs two pixels of raster
bleed along the outer edges.
