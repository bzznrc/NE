# Illustrated memories and privacy

The current local build uses ten illustrated recreations. The author must
review the likenesses before any distribution. Keep every original, chat
screenshot, camera export and side-by-side comparison outside the repository,
including its ignored folders. The Vite build serves the drawings as separate
files. Players can keep a copy of any image they receive.

## Story cues

| When | Illustration |
| --- | --- |
| Modena, after the invitation | Sirmione castle, followed by the return to Goblet |
| Leaving Windsor Town Centre | Drinks with pink-haired Kaye, followed directly by the Long Walk |
| Turin apartment | Nur with the Switch at the close of the hair and beard time-lapse |
| Leaving Olympic Way | The masked concert selfie inside Wembley Stadium |
| Leaving the first Vonder apartment visit | Nur cooking, with the rice cooker and air fryer behind her |
| Leaving the birthday for Concon House | The eighteen friends after Candice’s invitation |
| Leaving the indoor Castle hall for Vonder | Five friends on the rock |
| Leaving Osaka after dinner | 2024 carrier, 2025 restaurant and 2026 stroller by the daruma |

The Osaka years follow the author’s order and the three visits in the story
notes. The supplied images carry no capture dates. The last picture omits
the carousel and profile controls. The existing sunset artwork remains exclusive to the login.

## Likeness review

The Vonder group revision removes the passer-by at the lower right.
Only that corner uses the edited artwork. All eighteen friends keep
their original faces. The prompt is in `groupEdit` in the creation notes.
The game trims 3.5% of the empty right edge to centre the friends inside
the frame. The illustration file keeps its full dimensions.

The Vonder kitchen revision uses the private risotto photo to match Nur’s
upward glance, smile and nose, keeping her loose bun and the strand across
her face. Its prompt is in `kitchenLikeness` in the creation notes.

Sirmione anchors the couple’s facial features. Earlier likeness edits
affected only the face interiors. Wembley keeps its original
masked expressions. Compare the repeated faces across years as well as against
each source. At gameplay size the Vonder portrait has the smallest faces.

The [sprite review](../art-source/characters/study/face-review.json) covers the
existing standing, wardrobe, seated and portrait sheets. The face changes
leave the cast compiler, poses, clothing and every other character intact.

## Working with the illustrations

1. Use the private source photograph for the composition and the existing
   illustrations for style. [Creation notes](../art-source/narrative/memories.json)
   preserve the prompts. Keep full-size lossless illustrations only in
   `public/assets/memories/`. Check faces, expressions, hands, group membership,
   background details and personally identifying text against the source.
2. Remove metadata. Register each illustrated PNG in
   [storyPhotos.ts](../src/content/storyPhotos.ts). Update the matching
   nonspoken cue in V4 and the [playback checks](../scripts/test-script-playback.mjs).
3. Refresh the inventory with `node scripts/asset-usage.mjs --runtime-map`.
   Run `npm run check` and inspect the scene at gameplay resolution on both
   hosts. Keep local gameplay captures in `tests/results/`. Inspect the
   staged files before committing.
4. Keep publication separate from local review. A file without metadata
   can still identify people.
