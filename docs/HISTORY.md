# Historical design and release notes

These documents are retained as history, not current instructions. README.md,
AGENTS.md and the current story, art, character and scale documents take precedence.
Old counts, controls, source paths and unfinished-status statements describe their
original release and may have been superseded. Exact original files and retired
review scripts are preserved in `.tools/archive/structure-before.zip`.
Historical evidence is retained inside `.tools/before-minimal.zip`; the identical
second evidence archive was removed after full comparison. Its restoration locator
is `.tools/archive/previous-polish-evidence-manifest.json`.


---

## Original: docs/DESIGN_DECISIONS.md

# Latest refinement: minimal design

The latest user request supersedes the prior panel-heavy UI and optional settings.
Use centered unboxed titles, no permanent legends/objectives/dates, a simple
Journey list/memory view and essential activity links. Remove preferences,
reduced-motion/restart/review pickers; developer review is URL-only. One direct
calibration replaces duplicate depth/guide state. See POLISH_PASS.md.

# Retained decisions

The comprehensive polishing request is the latest authority. It explicitly
replaces earlier bans on climbing activities, character asset refinements and
modernizing parchment-heavy UI. Historical release notes do not override this.

Locked:17 settings; six thematic worlds; one relationship outcome; chronological
story intent with story-selected protagonists; optional Tenerife; approved warm
pixel environments; separate live layers; one shared developer/portable game;
mirrored side walking; stable IDs and schema 6; safe corridors; local assets.

Current implementation: one Journey menu; a provisional explicit review route;
four timestamp-based optional activities; shared contact planes; garment-only
outfit derivatives. Derivative clothes and rigid climbing art are prototypes;
guest and water identity mismatches remain explicit art work, not approved finals.

Open: final personal letter, Amsterdam unpacking finale, final chronology and
scripts, personal photo distribution, definitive cast/activity artwork and audio.
No new scene, paid asset service, private image upload or deployment is authorized.

Do not reinstate screenshot-equality tests, mutate bodies for sports, use a paddleboard
for Toya, make Tenerife mandatory or treat Jugo/Hugo as people separate from Yugo.


---

## Original: docs/GAME_DESIGN.md

# Current game design

A fixed chronological relationship story with free discovery within each place,
story-driven protagonist changes and one outcome. Preserve the 17 settings listed
in LOCATIONS.md. The review route is provisional; Japan reunions reuse settings,
and Tenerife stays optional. No new destination or exact unresolved date is implied.

The approved warm illustrated pixel environments remain. Actors, equipment,
props, live interface, collisions and state are independent. One minimal Journey view holds grouped places, per-scene memories, Go/Resume
and Close. Undiscovered memories have quiet placeholders. Live UI is a centered
title/subtitle and Journey link; no boxed HUD, settings or permanent legends.
Developer review access is a URL flag, not a player option.

Climbing at London's Castle, Toya canoeing, Nur's surfing and Enrico's windsurfing
share one optional timing mechanic with practice, judgments, visible connected
motion, retry, assist, skip and exit. Misses hesitate rather than punish. Required
story/memories are available without dexterity. There is no combat, health,
racing, inventory grind, multiplayer, account or backend.

Modena's staged opening is preserved. Other writing remains provisional. Osaka is
a respectful composite meal with Yugo, Natsumi and child Naru; translation is
scripted offline text. Amsterdam's personal letter/unpacking finale and private
photo choices remain open. Future plans stay plans until the user verifies them.

This file replaces obsolete Modena-only counts, parchment requirements and the
previous climbing prohibition. STORY_BIBLE.md supplies history, not final dialogue.


---

## Original: docs/NEXT_STEPS.md

# Next steps after the polishing pass

The actual Vite/Phaser developer and production hosts are now built and browser
verified, alongside the regenerated portable file. See POLISH_PASS.md and
TEST_REPORT.md for current evidence and the two remaining manual desktop checks.

1. Finish the documented guest/water character likenesses in the approved family.
   Keep the working fallbacks and preserve registered body/equipment contacts;
   clothes and the climbing rig are inspectable prototypes, not final artwork.
2. Confirm chronological visits within the existing 17 settings; the explicit
   review itinerary is provisional. Keep Tenerife optional and all stable IDs.
3. Author final scene beats, dialogue, memories and photograph choices with the
   user. Preserve the fixed relationship history; do not invent the final letter.
4. Refine pacing and Amsterdam's interactive unpacking only with confirmed
   personal content. Audio is optional; all timing activities remain playable muted.

No new destinations, engine rewrite, private image upload, paid service or
publication is authorized by this handoff. Test both hosts after meaningful
changes. Visual/motion evidence supplements typechecks and unit assertions.


---

## Original: docs/TECHNICAL_REFERENCES.md

# Technical reference points

The existing Phaser 4.2.1 dependency was checked against the official release
page during this pass. Its CanvasTexture bridge follows the documented API.
That documentation check is NOT a substitute for installing/building the adapter.

- https://phaser.io/download/release/v4.2.1
- https://docs.phaser.io/api-documentation/class/textures-canvastexture
- https://docs.phaser.io/phaser/concepts/textures

The shared standalone simulation and renderer need no external CDN. The package
retains its TypeScript/Vite dependencies; registry DNS prevented a full npm build
in this environment. See TEST_REPORT.md for exactly what passed and what did not.


---

## Original: docs/FINAL_PLACES_V09.md

# Amsterdam and Tenerife - v0.9

## Source facts and creative treatment

The two attached apartment photographs establish the open kitchen/living room,
white cabinetry, pale walls, light wooden floor, large windows and dining space.
The user's correction overrides the pictured sofa: green leather sofa and matching
footstool. The earlier request puts a flat-screen TV on the red-painting wall.
The furnished room is a compressed illustration, not an architectural survey;
no bedroom or extra kitchen map is introduced.

The exterior is an intentionally generic Amsterdam canal street. No private
address or street identity is inferred. The beach reference is Tenerife, viewed
from the sand in the game rather than the aerial screenshot angle. The important
activity distinction is Nur surfing and Enrico windsurfing.

Art is generated in the established warm illustrated pixel style. Environments are retained. Current live UI and garment refinements follow the
polishing pass; see POLISH_PASS.md. Personal original photos are not redistributed.
All memory rewards remain labelled illustration placeholders.

## Three settings

- amsterdam-canal: clear foreground path, observation, home connection.
- amsterdam-apartment: safe central floor, sofa/kitchen/home observations. The
  unpacking sequence and final personal message have NOT been written.
- tenerife-coast: conservative sand corridor, with a separate optional sea phase
  on the same scenery. Independent surfer/rig layers, small wakes and two turns.

The land sprites do not skate over water. Water poses have transparent mattes;
the windsurf sail is a separate translucent prop so actual water remains visible
through it. Only a rigid body/rig pose is mirrored, never individual limbs.
Movement is deliberately a gentle vignette, not realistic surf physics.
Current water turns use the shared optional timing mechanic with visible flow,
assist/skip, no damage, punishment or rapid tapping.

## Data and extension points

Location content uses the existing ExplorationStory, scene registry, two-anchor
scale system, memory album and save store. CoastStory adds only an optional story
navigation hook for the sea phase. CoastState is transient and resets safely on
scene load; the existing schema 6 memories/observations remain compatible.

The current Journey menu shows the full grouped scenario roster and per-scene
memories. Review mode makes all settings reachable; Tenerife stays optional.

## Still open

Final wording, trip date labels, the fully staged Amsterdam unpacking finale,
photo selection and chronological travel links. Cross-city portals currently
say travel preview; the development browser is not the finished story structure.
The current 17 scenes are a proposed scope boundary, not proof the full game is done.


---

## Original: docs/JAPAN_V08.md

# Japan - implemented setting studies, v0.8

## Four settings, one existing world

| Scene ID | Setting | Representation |
|---|---|---|
| tokyo-night | Tokyo outdoor night street | Nur and Enrico explore a protected foreground lane. |
| osaka-sushi | Osaka wooden sushi restaurant | Fixed seated meal with four adults and Naru in a baby seat. |
| toya-lake | Lake Toya | Both protagonists in one controllable canoe; island/mountain view. |
| toya-farm | Toya ice-cream shop and festival park | Two walking protagonists, ice cream, flowers, open park and tents. |

These are connected in the review route Tokyo -> Osaka -> Toya lake -> ice-cream
park, with return links. This is not a claim about the exact real-world itinerary
or the final chronological chapter structure across 2024, 2025 and 2026.
Use Journey (J / Escape) to select scenes in clearly labelled review mode.

## Supported by the user's account

- Tokyo is an outdoor/night-light setting; no specific district was supplied.
- The Osaka meal includes Enrico, Nur, Yugo, Natsumi and Naru, nigiri and beer.
- Yugo can converse in English; translation is often used with Natsumi.
- Naru has a baby seat; Natsumi occasionally tends to him.
- The restaurant reference is generic inspiration from a favourite restaurant,
  not a requirement to reconstruct an exact floor plan.
- Toya needs two settings. The lake memory is canoeing with green mountain/island
  forms ahead, and being scared of bees and paddling enthusiastically.
- The ice-cream location has a wide park, flowers and a festival during the visit.

No new named friends, actual quotations, exact Tokyo neighbourhood, real food
orders or language-learning outcomes have been invented as confirmed facts.
Dialogue is explicitly a gentle fictional adaptation for later review.

## Implementation boundaries

### Tokyo

Existing exploration, companion, perspective, dialogue, memory and travel
systems. Painted figures remain behind the navigation boundary. No combat.

### Osaka

The scene is seated from arrival; WASD cannot take the actors through the table.
The toast and translated exchange unlock one complete illustrated memory.
The Naru interaction is optional, and exiting the scene is never gated.
An occasional care beat uses the existing mother/toddler pose and a subtle
visual cue, not a complex simulation. This is a restrained first acting pass.

The phone panel shows authored Japanese/English translation context. It sends
nothing to a translation service. The two displayed text rows are the game's
Italian/English presentation, not a claim Natsumi spoke Italian.

Guest upper-body poses are separately masked art; the foreground table occludes
lower bodies. Nur/Enrico use their existing seated sprite pose. Guest likenesses
are stylized interpretations, not exact portraits.

### Lake Toya

T starts the optional shared timing controller. Left/right judgments drive paddle
strokes, wakes and a constrained canoe path; no ordinary walking on the lake.
The one transparent craft keeps both occupants seated. R retries, G assists,
Skip completes and X exits. The bee pattern quickens gently, without injury or
loss. Journey, hidden tabs and blur pause timing. Reduced motion suppresses
decorative oscillations. The Ashore button goes to the park.

### Ice cream and park

The existing exploration system drives both actors. Completing the ice-cream
interaction equips small hand props at documented sprite hand anchors and
unlocks one complete memory. The festival crowd stays in the background.

## Assets and sources

The six attached photos were used as reference material only. Their original
bytes are not in the distribution. Chosen generated backgrounds and seated/
canoe studies are in art-source/japan; extraction polygons and layers are
reproducible with scripts/build-japan-art.py. The image-generation montage is
NOT used as the game screen, and the runtime UI is never baked into a plate.

## Still open

Final scripts and real-photo selection; which Osaka reunion this meal represents
(or whether it changes by visit); any later expansion of Tokyo's specific
memories; additional guest gestures and canoe arm/hand refinement; the exact
place of these scenes in the complete chronological campaign.


---

## Original: docs/LOCATIONS_V06.md

# Playable location previews - v0.6

These are FIVE scenes across THREE of the six planned worlds, not five new worlds.

| Scene ID | Protagonist | Purpose | Connections |
| --- | --- | --- | --- |
| modena-2019 | Nur, Enrico follows after dinner | Complete Goblet opening | Departure -> windsor-town |
| windsor-town | Enrico alone | Apartment exterior, town centre, positive new independence | Long Walk; meanwhile in Turin |
| windsor-long-walk | Enrico alone | A favourite running/reading place | Back to town |
| turin-square | Nur alone | New job, graduate circle, home above the piazza | Upstairs |
| turin-apartment | Nur alone | Home with Giulia, balcony, shared kitchen, dinner memories | Downstairs |

The first two Windsor locations and first Turin visit represent parallel happy
new beginnings, not a sad separation montage. Use story-driven character
switching, not a free character-selection mechanic.

## Input and safety

The renderer uses feet-position depth, not a 3D camera. Every location has a
hand-authored walk polygon and optional obstacle rectangles. `Navigation`
checks the feet with a small radius and routes clicks inside the valid area.

Modena's rear crowd is not a collision/occlusion simulation: it is painted art.
The previous broad polygon let actors walk into it. The new polygon keeps a
clear foreground corridor and one narrow central viewing pocket, stopping
before the people. The exit has moved to the right foreground; it no longer
requires walking through the distant crowd. Foreground sizes are unchanged.

Fountains, furniture, doors, bench and tree areas are deliberately protected.
Players inspect these things from reachable approach points instead of walking
into the illustration. An interaction's screen hit rectangle is separate from
its safe feet anchor. Include the visible marker in that hit rectangle.

Do not widen paths merely to give the illusion of a larger level. The user asked
for a smaller reliable space, not more movement freedom at any cost.

## Depth calibration

`Actor.ts` contains the default Modena curve. Other curves live with location data.
- Modena walking: scale .53 at y=660, .77 at y=720, 1.09 at y=780,
  1.20 at y=835, 1.30 at y=885. Near values match v0.5.
- Modena seated poses: .988 independent of the walking curve.
- Long Walk narrows rapidly into the distance and uses its own curve.
- Indoor scaling is shallower, with an explicit furniture exclusion.

The same value scales artwork, contact shadow and movement pace. No independent
sprite stretching. The last side-facing orientation is retained for vertical travel.

## Story placeholders and open decisions

Windsor: first home exterior, chores/independence, office atmosphere, Nur's visits,
Long Walk running and reading. No separately playable office or student-room
interior yet. The street compresses several user reference motifs, not a real map.

Turin: square, apartment, graduate friendships, later shared stays in 2020/2021.
The new interiors are designed from the user's description, not an asserted
reconstruction of a private home. The user places the apartment on the right,
roughly the second floor, overlooking the piazza. Preserve that relational detail.

The user called the square Piazza Venti Settembre. The visual references appear
to concern the Piazza Castello area; do not silently replace the user's memory.
The runtime label is neutral. Confirm the final place name before captions/maps
are published. No exact address is stored.

The graduate dinner is presently a draft interaction with an illustrative album
vignette. No independently acted dinner guests, table-arrangement puzzle,
individual friend portraits or precise historical dinner date are claimed.
Giulia uses an explicit initial-based portrait placeholder, not Nur's face.
Final conversations, guest cast, activities and dates remain for the writing pass.

## Prototype scene browser

J opens all five locations for quick review. It is visibly labelled a preview.
Visits via this browser do not award memories. They do preserve existing progress.
This does not change the agreed chronological final story or create an alternate
relationship outcome. Remove or gate the shortcut appropriately for the gift build.


---

## Original: docs/LONDON_V07.md

# London and corrected Turin - v0.7 location studies

These additions are explorations of space, art and scale. The writing is draft,
not a transcript of real conversations. Exact story objectives, photograph
selection and group staging are still open.

| Setting | Character | Connections | Personal details |
|---|---|---|---|
| Olympic Way | Nur + Enrico follows | Vonder apartment, Castle garden, earlier Turin preview | Everyday neighbourhood, concerts, walk home |
| Vonder apartment | Nur + Enrico | Olympic Way, common room | Blue sofa, 55-inch TV, white kitchenette, diagonal window framing, Switch/PS5 gaming |
| Vonder common room | Nur + Enrico | Apartment, Olympic Way | Shared gatherings, London friends, birthday memory context |
| Castle garden | Nur + Enrico | Wembley, indoor hall | Brick castle-like building and outdoor bouldering shapes as arrival setting |
| Castle top-rope hall | Nur + Enrico | Garden | Modern tall white climbing walls, roof trusses, hanging ropes, bench/cubbies; indoor top rope is the focus |

The Castle is not Windsor Castle. London building and climbing environments are
stylized, reference-led interpretations rather than exact architecture.

## Turin correction

The apartment plate was replaced, not merely labelled differently: the table
is visibly glass, large enough for about ten diners, with tall balcony doors,
pale walls and wood flooring. Actor size is calibrated against those tall doors
and the table rather than the old oversized empty room. Dinners remain a memory
interaction; there is not yet a staged ten-person meal.

## New assets

`art-source/environments/london-plates-v07.png`: four clean background plates.
`turin-glass-table-v07.png`: corrected apartment.
`castle-garden-v07.png`: London Castle arrival setting.
`scripts/build-environments.py` reconstructs runtime backgrounds deterministically.
No people or UI are embedded in the new environment plates. The existing
Modena background crowd remains static and outside the safe walk lanes.

The imagery used in the album is deliberately a labelled illustration
placeholder. No original couple photo or reference-photo library is published.

## Navigation and chronology

Normal scene links preserve the opening's chronological framing. A clearly
labelled 'Later: our London life (preview)' exit links from Turin, without claiming
that the London years directly followed a specific Turin evening. J and 1-9/0
are development-review shortcuts. They do not unlock memories or invent progress.


---

## Original: docs/MODENA_LEVEL.md

# Modena - playable level specification

**Place:** Piazza della Pomposa, outside Goblet. **Time:** August 2019, summer evening.
**Protagonist:** Nur. **Tone:** relaxed after-work beers, curiosity, humour, possibility.
The dialogue is an authored draft, not a factual transcript.

## Flow implemented

1. ARRIVE: Nur enters the walkable piazza. Explore with keyboard or pointer.
   Enrico is a separate actor waiting near Goblet. Speak to him.
2. TAKE SEAT: after the greeting, the outside table becomes the next objective.
3. SEATING: both characters follow their own paths and change to seated poses.
4. CONVERSATION: bilingual text, correct speaker portrait, reveal/advance input.
   No fake background swap when either speaker changes.
5. MEMORY: one complete illustration placeholder unlocks in the album.
6. TOGETHER: both stand. Enrico follows Nur along the navigable piazza.
   Chalkboard, summer atmosphere and weekend plans are optional observations.
7. DEPARTURE: take the right-foreground exit. A short conversation echoes
   the original expectation of an expiration date and choosing long distance.
8. CONTINUE: a chapter transition offers a return to the piazza or continuation
   to the playable Windsor preview. Nur hands the story to Enrico.

## Design constraints

Do not make the happy first meetings mostly about impending sadness. Do not
invent private quotes, first-date details, family encounters or arbitrary puzzles.
Do not force optional observations before the ending. Do not turn the first
scene into a chores game, fetch quest, relationship choice or combat tutorial.

## Technical editing notes

Map coordinates and props are in `modena.ts`, not baked into the renderer.
Masks and atlases can be inspected in `public/assets`. Press F3 for navigation.
The first full-memory unlock is the save checkpoint. Current dialogue and photo
selection are deliberately easy to replace independently of movement code.


---

## Original: src/content/worlds/amsterdam/README.md

# Amsterdam

Two v0.9 exploration settings: canal street and apartment. `amsterdam.ts` contains
layout, draft observations, portal connections and memories. The reference home
has a green leather sofa, matching footstool, flat-screen TV and open kitchen.
The location is furnished for review. The agreed interactive unpacking finale and
personal message are still to be scripted; do not replace them with a generic letter.


---

## Original: src/content/worlds/england/README.md

# England - location previews

Windsor town and Long Walk are playable in windsor.ts. Enrico is the protagonist. London, Wembley and the Castle remain planned.

Read docs/LOCATIONS_V06.md, docs/STORY_BIBLE.md and AGENTS.md first.


---

## Original: src/content/worlds/islands/README.md

# Optional Islands world

Tenerife is now the concrete playable location: one setting, sand and sea phases.
Nur surfs; Enrico windsurfs. See `tenerife.ts`, `CoastStory.ts` and `CoastStage.ts`.
The earlier Sicily/Sardinia/Canary composite concept can survive as memories and
references, not automatic additional maps. Keep this chapter optional.


---

## Original: src/content/worlds/japan/README.md

# Japan

Implemented setting studies in v0.8: Tokyo night street, Osaka sushi meal,
Toya lake/canoe, Toya ice-cream shop and festival park.

`japan.ts` owns layouts, provisional dialogue, memories and links.
`JapanStories.ts` supplies small meal/canoe behaviour hooks.
`render/JapanStage.ts` owns separated visual layers, not narrative text.
See docs/JAPAN_V08.md. Future multi-year revisit states are not implemented.


---

## Original: src/content/worlds/turin/README.md

# Turin - location previews

Square and apartment are playable in turin.ts. Nur is the protagonist. Final group activities, dialogue, dates and dinner choreography remain open.

Read docs/LOCATIONS_V06.md, docs/STORY_BIBLE.md and AGENTS.md first.
