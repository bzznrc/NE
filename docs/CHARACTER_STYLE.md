# One restrained pixel cast

Current specification: [ART_REFINEMENT.md](ART_REFINEMENT.md). This pass moves
one step toward To the Moon's visual restraint: modest eyes, grouped hair,
broad flat colour clusters and deliberate stepped edges, replacing the earlier
glossy animoji-like detail. Sources are versioned in `art-source/characters/pixel/`
and `art-source/characters/supporting/*-pixel.png`, with built-in imagegen prompts.
The single compiler retains whole figures, registers contacts and removes only
generation matte at transparent edges. Original refined sheets remain provenance.
The previous specification below records identity/outfit/contact requirements;
its requests for finer shaded illustration are superseded.

Nur and Enrico retain the familiar glasses, hair, silhouettes and warm expression.
Nur has dark tied-back hair and round dark rims. Enrico has short fair/wavy hair,
a short beard and fine brown rims. Yugo, Natsumi and toddler Naru use the same
warm fine outlines and shaded illustration style; they are no longer the old
mismatched restaurant cutouts. Naru keeps child anatomy and the high-chair staging.

The scripted friends use the same family: Yingruo is a woman with black hair and
no facial hair. Her corrected whole-pose sheet supersedes the erroneous earlier
masculine drawing. Her identity stays distinct from Nur.
Flora's short blonde hair and Namrata's dark curls/glasses follow the supplied
references. Red helmets, complete harnesses and blue/grey/navy climbing clothes
keep their silhouettes distinct. Their drawings are reference-based drafts for
likeness review; Friso is an explicitly authorised tall/slim/curly-haired
placeholder. Unnamed Graduates and Yingruo's belayer have no invented artwork.

## Source and resolution

The transparent source sheets in art-source/characters/refined are actual
new high-detail drawings generated with the built-in imagegen tool, using only
existing game artwork as references. That earlier refined-sheet pass used no
personal photograph or paid external API. source.json records its provenance. Original masters
and the pre-pass assets are preserved; sources are never overwritten by the build.

Run python scripts/build-cast.py (npm run art:characters or art:outfits). It
extracts subjects, removes transparent-edge matte speckles, registers them and
builds all eight outfits, intact walking legs, complete seated/rear climbing frames,
portraits, guests, canoe and board poses.

The newer `art-source/characters/supporting/` sheets were made with built-in
imagegen using the supplied friend photographs and approved game art. Original
photos remain references only. Each production JSON records the exact prompt.
The compiler copies the nine selected complete sheets unchanged; no face/limb
patches, filters or body stretching are applied. supportingArt's definePoseSheet
normalizes native density using one standing-equivalent reference per person,
then shared scene scale/relative height apply once. Measured feet/pelvis/harness/
palms and per-frame facing keep the poses registered when mirrored.

MealAppearance uses complete seated upper bodies behind the existing table,
including one coordinated mother/toddler pose set with separate stable IDs.
PlacementAppearance uses whole bent/reaching bodies with grounded shoes. Keep
these context poses separate from ordinary walking and the rear-view climbing
activity. A missing pose is artwork-pending, not permission to stretch a walker.
Current inspectable sheet: tests/results/cast/scripted-character-contact.png.
The earlier scripted-events contact predates Yingruo's v3 appearance correction.
This is one deterministic Pillow/NumPy pipeline, replacing four old character tools.
It does not tint a whole person, sharpen a small sprite or stretch a walking pose
into a water sport. Source figures are roughly 420px high instead of the old 180px.

Each atlas has ten 352x512 raster cells, exactly2x the176x256 logical cell.
The logical foot pivot is88,246; Nur/Enrico upright heights remain208/222. Raster
density changes detail, never world dimensions, movement, relative height or scale.
Walking uses complete source heads and bodies with matching identity across outfits.
No old face/head patches are pasted onto new bodies; those created visible forehead
and neck seams. Enrico's sports cap keeps its own clean posterior silhouette.
Each walking leg has its own uninterrupted source contour and exactly one shoe;
neighbouring feet, fixed thigh strips and copied coat hems must never enter its mask.
Walking uses a restrained two-degree whole-leg hip pivot under a registered torso
and garment layer. Leg roots stay attached; no translated upper-thigh strip or
thigh/shin splice changes the width below the shorts.
Seating uses dedicated whole-body drawings registered to logical chairY186,
with natural bent knees and hands on thighs. No rotated cutout joins or copied
hand fragments. The seated faces are matching new illustrations, not pasted heads.
Climbing uses NEW dedicated
rear-view eight-pose sheets for each protagonist, not walking body parts. Each
frame is a complete newly illustrated body with natural shoulder/elbow/hip/knee
anatomy. The climbing close-up has no live rope or authored route holds.

## Four genuinely different outfits

| Preset | Nur | Enrico |
| --- | --- | --- |
| Everyday | Black tank, cropped dark trousers, sandals | Blue checked shirt, jeans, brown shoes |
| City | Long teal cardigan, cream top, tailored trousers, closed shoes | Camel blazer, white shirt, charcoal chinos, dark shoes |
| Sports | Coral technical T-shirt, running shorts, trainers | Olive technical T-shirt, running shorts, trainers, navy baseball cap |
| Water | Navy/teal shorty wetsuit, bare calves, water shoes | Navy/ochre shorty wetsuit, bare calves, water shoes |

CharacterAppearance.ts selects the outfit by scene, keeping it stable within a
continuous visit. Water poses use the same wetsuit designs; canoeing adds life
jackets. Harnesses, boats, paddles, boards, sail and boom remain contextual.
No wardrobe menu or alternate person identifiers were introduced.

## Contact and inspection

The two Osaka adult chair contacts, static guest bounds, canoe hand grips and board
metrics are authored in CharacterAppearance.ts. Static guests preserve aspect ratio.
Natsumi/Naru's composite fits the table and high chair without oversizing her head.
Canoe occupants remain in one craft, with live paddles/wakes; each paddle's small
stroke stays threaded through both fists. Windsurf body, boom and sail share the
same mirrored/leaned transform and measured grip points. Sail height never sets
human scale. New surf/windsurf artwork includes recognizable protagonist faces.

Run art:contact-sheet and inspect tests/results/cast/wardrobe-contact.png,
current-cast-contact.png and gait-registration-contact.png, then actual walking/seated/activity recordings.
Art tests check alpha/margins/density/registration/face stability and distinct
clothing; they cannot certify likeness or replace visual review. These are integrated
replacement illustrations, with restrained cutout animation rather than a full
artist-drawn animation set. Future changes should refine this one family.

Rear climbing sprites are in refined/nur-climb-rear.png and enrico-climb-rear.png.
Their complete bodies use one uniform sheet scale and authored pelvis registration,
not separate limb transforms, pose-specific stretching or crossfade ghosts.
The complete frame advances with earned progress and rests on misses/pause.
climbing-production.json preserves the exact built-in imagegen prompts/references.
Inspect the actual close-up and motion; metadata cannot certify anatomy.
