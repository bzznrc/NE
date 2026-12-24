> Current story/gameplay authority: [V2 implementation](V2_IMPLEMENTATION.md) and
> [story-script-v2.yaml](../src/content/story-script-v2.yaml). Earlier route,
> dialogue and timing-activity descriptions below are historical where superseded.

# Art direction

Current declutter/navigation and environment-repair authority:
[DECLUTTER_PASS.md](DECLUTTER_PASS.md). Photo collection and Amsterdam placement
props are retired; the Long Walk uses one complete illustrated reading pose.

Latest hair, glasses, wardrobe and helmet direction:
[LIKENESS_PASS.md](LIKENESS_PASS.md), with versioned sources and exact prompts in
[LIKENESS_SOURCES.md](LIKENESS_SOURCES.md).

Current refinement direction: [ART_REFINEMENT.md](ART_REFINEMENT.md). The cast
now uses restrained warm pixel clusters and quiet faces; that brief supersedes
older higher-detail illustration guidance below. Environment composition stays
approved, with the rope-corrected Castle hall in full view. Travel arrows sit at fixed screen edges; point labels
are removed and nearby points are separated.

Keep the approved warm detailed illustrated pixel scenery, amber light and
readable silhouettes. Backgrounds, actors, props, equipment and live UI remain
separate. No screenshot-equality target, baked text, moving scenery rectangles,
painted protagonist on the water or personal-original redistribution.

Keep the live interface minimal. Use a centred place title and subtitle,
fixed travel arrows and small scene buttons with an amber rim for activities.
On a touchscreen show the label above the button and accept taps on both.
On desktop show the label on hover.

Journey groups visits by place. Keep Close at the top and Go or Resume
across the bottom while the list scrolls. All places are available from the
start. Dialogue uses a faint edge gradient, the exact source-language text
and delivery notes, and a small portrait where available. The TV has its
own controls. See `src/ui/Interface.ts` and `src/ui/JourneyMenu.ts`.

## Character family

Approved Nur/Enrico are the anchors: recognizable glasses and hair, Enrico's
shorter fair/wavy hair, beard and fine brown rims; Nur's dark hair and familiar
silhouette. Stable pixel density, outline, body proportions and relative height.
Walking uses one side view mirrored left/right. Vertical travel preserves facing.
Cells 176x256, pivot (88,246), idle 0, gait 1–8, seated 9. No changing leg width,
squash/stretch, duplicated hands or scenery contamination. Distance drives gait.

Four independently illustrated clothing presets per protagonist have distinct shapes:
casual, smart city, technical sportswear with shorts/trainers (Enrico has a cap),
and shorty wetsuits. Faces, body dimensions and registration remain canonical.
The cast is redrawn in the shared restrained pixel style, including seated guests
and water poses. Runtime raster cells are 352x512, normalized to the same 176x256 logical
cell and pivot; do not enlarge world actors when increasing asset resolution.
See CHARACTER_STYLE.md for the concise specification and contact-sheet workflow.

## Environment facts and scale

Turin: tall balcony windows, wood floor, large GLASS dining table. Vonder: BLUE
sofa, 55-inch TV. Amsterdam: bright open kitchen/living area, GREEN LEATHER sofa,
matching footstool and wall-mounted TV. Castle: London's modern indoor TOP-ROPE
centre, ropes/trusses, with an optional belayed ascent. Toya: one canoe with two
seated occupants; Nur surfs and Enrico windsurfs at Tenerife.

Use SceneScale's authored near/far adult reference heights for each background,
and explicit chair/wall/boat/board contacts. Preserve aspect ratio and identity
height factors; sails do not determine human scale. F3/F4 are review tools.
Keep conservative lanes around painted people, furniture, flowers and water.

## Rebuild and inspect

Original masters remain in art-source/characters; refined transparent source sheets
and provenance are in its refined/ directory. scripts/build-cast.py is the one
character compiler. It produces dense registered atlases, complete rear climbing frames, all portraits,
guests, canoe and board poses. art:contact-sheet shows the current complete family,
outfits and a separate scripted-character-contact.png with all nine event sheets.
Environment sources/tooling remain intact; no personal photos are shipped.

Review actual runtime size, both facings, stepping/stopping, seating, depth,
activity grips/contacts and paused/resumed motion. JSON checks supplement screenshots
and motion clips; they cannot approve aesthetic quality or likeness.


The Castle ascent uses the ordinary room view and complete sports poses for both protagonists. The canoe and boards keep their whole drawings
and equipment grips. Keep the ordinary action row clear during these shots.

## Scripted supporting cast

The separate hall story uses whole reference-based Yingruo, Flora and Namrata
poses, fixed wall grips and ropes registered to their harness/hand contacts.
Friso's cooking
drawing is an explicitly authorised placeholder pending his reference photograph;
unnamed Graduates and Yingruo's belayer remain invisible artwork-pending roles.

Complete Osaka upper-body poses sit behind the existing table foreground, with
Naru drawn as a toddler sharing Natsumi's coordinated care pose. The Long Walk uses a complete seated reading body; Amsterdam has no object-placement
minigame. Do not rotate walking arms or paste hand chips.
Use shared uniform scale and registered palms/pelvis/feet, not changing pose bounds.
All new source sheets and exact built-in imagegen prompts are under
art-source/characters/supporting. The supplied personal photos informed the
three friends' likenesses and are never included in the runtime asset bundle.
