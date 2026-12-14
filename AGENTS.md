# Production polish — 14 December 2026

The player-facing title is **Nur & Enrico**. NE is the technical project name.
Use [the visual checklist](docs/POLISH_CHECKLIST.md) for all-settings and motion
review. Environmental animation is deferred pending the author's references.

# Current V2 and visual handoff - 2 December 2026

## Reuse and activity design

Use the shared cast, complete pose registry, scale, rendering primitives, UI,
input and save lifecycle as the starting point for every scene and activity.
Keep a scene variant only when a specific action needs a silhouette or contact
the shared pose cannot express. Record that contact with its whole source.
Osaka and the Vonder television share the floor-atlas cast. Osaka retains
whole eating, drinking and phone gestures to meet prop and furniture contacts.

Concentrate play in the five approved V2 activities. Give each a visible goal,
readable cause and effect, and motion tied to its own rules. Share controls and
presentation code where behavior is genuinely shared. Keep the platformer lift
and exit, climbing supports, paddle handoff, wave shoulder and sail course
readable in their own scenes. Keep retries short and travel available.

Every fresh launch opens on the title over Modena. New Game starts at the
original arrival. Continue restores the saved visit and checkpoint. Loaded visits,
observations, sections, memories and bests remain available. Stage/window
restoration from the browser Back cache keeps the current session active.
Save writes merge accumulated progress. Suspension and close preserve the
latest saved location and position checkpoints. Use real Journey input in
browser fixtures for later scenes and `npm run test:browser:smoke` for startup,
travel and save lifecycle checks.

Latest director pass uses authored `trigger: entry` sections. They start on first
entry and use normal dialogue advancement. Return visits keep optional action
buttons, including Yingruo's repeat rope cue. Her `entry_only` line is excluded
from repeats. The Turin square is a quiet crossing and the 240-square-metre
exchange plays in the apartment, before the visit and timelapse. Turin's
standing floor actors replace table seating and luggage staging.

Room actions use one fixed, centered bottom row of labeled choices. The choices
keep their authored world approaches, and route arrows stay visible and usable
in dialogue. Osaka keeps the physical phone and regular dialogue caption.
Castle's decorative walls surround the sparse colored route. All four limbs
can target any physically reachable point. Feet skid faster than hands on the
bare wall, and two unsecured limbs always cause a belayed fall. The rear body
occludes hands and feet where they overlap its silhouette.

The book has an ochre spine and two teal covers. The one Castle wall texture
supplies both the wide view and the activity crop. Shared route coordinates
register the holds in both views. Goblet uses the complete terrace painting and
repaired paving. Temporary stove and timelapse effects fade when they finish.
Successful Castle and Vonder activities fade back to the same room. Their V2
`activity_completion` entries own the settings and Enrico's exact climb line.
Vonder shows the seated gaming poses until a player moves or interacts.

Current visual coverage: complete seated gaming grips, closed/open book poses,
and transient whole-body ice-cream poses in the current standing pixel style.
Do not restore separate controller,
book or cone overlays on empty hands. Canoe paddles draw behind the complete
craft/people illustration so fingers occlude shafts. The free climbing model
uses fixed 3D bones, tapered contours, depth-bending knees/elbows and timed
single-limb reaches with planted supports. Match the shared cast palette.

Six floor atlases store six unique drawings each. Actor animation still has its
existing ten logical states/eight-step cadence through actors/atlasLayout.ts.
Water sports use their complete contextual illustrations, with no unused
water-walking sheets. content/runtimeImageFormats.ts selects measured lossless
runtime files; docs/RUNTIME_ASSETS.json lists the actual paths. Vite and portable
ship the same registered assets only. Preserve source PNGs and exact prompts;
see docs/VISUAL_ASSET_AUDIT.md and docs/V2_ART_SOURCES.md.

Latest explicit user direction and `src/content/story-script-v2.yaml` supersede
historical gameplay/script instructions below. V2 is the only live script.
Preserve its exact dialogue, review statuses, gameplay decisions, story_flow and
interludes. Keep 17 maps, stable scene/memory IDs, schema6 and freely accessible
navigation. Vonder has an initial gaming visit and a later Barilla revisit after
Japan; Tenerife follows that revisit and leads into the non-explorable black-screen
Uniqlo call, then Amsterdam. `journey.ts` derives this flow from YAML.

Activities are now distinct physical mechanics: simultaneous WASD/arrows local
cooperative platformer, four independently controlled climbing limbs with holds,
balance and Enrico belaying, alternating A/L canoe momentum/repeat penalties/capsize,
optional Nur surfing and separate Enrico windsurfing markers. Generic timing-cue
activities are retired. Render actual player actions with consistent pixel art,
connected anatomy and the shared SceneScale. The rear climbing body must meet
actual limb contacts with connected anatomy, rather than fixed unrelated poses.

No fabricated WIP/TBD writing, murder-mystery culprit/clues, final letter, missing
photograph or missing friend likeness. Approved party dialogue and pending actor
integration roles stay. Long Walk reading is silent and closes the book. Turin's
six-frame timelapse, stove gag and Osaka sushi theft use registered whole sources.

Read README, docs/LOCATIONS.md, docs/ARCHITECTURE.md, docs/SCRIPT_INTEGRATION.md,
docs/V2_IMPLEMENTATION.md and the current top of docs/TEST_REPORT.md. Existing
appearance/source/contact rules below apply where compatible with V2. Older
route, spoken reading and timing-activity descriptions are historical.

---

# NE — current handoff

Latest gameplay authority: `docs/DECLUTTER_PASS.md` (27 November 2026).
No picture collecting, collection gallery, rewards or Amsterdam object-placement
minigame. Keep legacy save IDs readable. Every setting has one fixed previous
and next arrow in a single freely navigable route; Tenerife follows Vonder and
precedes Castle. One authored dot binds one distinct conversation/action. The
Long Walk bench has the approved Sapiens reading line in the master YAML.
These instructions supersede older collection/progression/placement notes below.

Current appearance brief: `docs/LIKENESS_PASS.md`; shared pixel style:
`docs/ART_REFINEMENT.md`. The one `scripts/build-cast.py` selects
`art-source/characters/likeness/`, retaining the preceding pixel sources for
unchanged guests, Friso and family meals. Exact prompts: `docs/LIKENESS_SOURCES.md`.
See `docs/TEST_REPORT.md` for current verification scope.

Read README.md, docs/LOCATIONS.md, docs/ART_DIRECTION.md, docs/SCENE_SCALE.md,
docs/STORY_BIBLE.md, docs/POLISH_PASS.md and docs/TEST_REPORT.md first.
Latest explicit user direction supersedes historical notes in docs/HISTORY.md.

## Product identity and save continuity

The provisional player-facing title is `Nur & Enrico`. `src/core/identity.ts`
owns PLAYER_TITLE, the project GAME_NAME (`NE`), GAME_SLUG (`ne`), SAVE_KEY (`ne.v06`) and SCRIPT_SCHEMA
(`ne/dialogue-script/v1`). Runtime and build tooling reuse those constants.
Its applyIdentity helper fills the single index.html host template for both
Vite and portable export; do not restore a second hand-maintained HTML page.
Use only current `NE_*` environment controls and `window.__NE__` diagnostics;
do not restore obsolete aliases. The supplied workspace folder stays in place.
Historical evidence, original filenames, private references, art prompts and
authored story wording are not branding-replacement targets.

Save schema remains 6. Prefer a valid `ne.v06`, then valid legacy
`no-expiration-date.v06`, then explicit v4 migration. Write only the canonical
key and retain legacy backups; corrupt data or storage access/quota failures
must not erase recoverable progress. Preserve unknown stable IDs and optional
scriptSections/activityBests during this compatibility read.

## Authoritative story source

`src/content/story-script-v2.yaml` is the ONLY source for dialogue and scripted
scenes in all 17 settings. All dialogue edits belong there. Preserve its exact
wording, languages, punctuation, speakers, order, optional interactions, delivery
notes and stage directions; do not add code-side translations, fallback speech or
replacement finale text. Older scripts and this repository's historical personal
notes cannot override it. Directions are nonspoken beats; enact them where
supported and record unsupported staging explicitly, never turn them into speech.
See docs/SCRIPT_INTEGRATION.md for bindings, implemented actions and unresolved gaps.

The latest approved changes preserve the January 2025 party and add the Sapiens
bench line. The 27 November declutter pass retires Amsterdam photo placement and
uses one quiet home conversation, with the one approved Goblet recollection
wording change. All other source beats remain exact. See source-preservation.json.

## Scripted friends and objects

Keep all events inside the 17 existing settings. SupportingCharacters defines
stable IDs, reference/art status, poses and scene contacts; supportingArt holds
complete source rectangles/pins. Replace artwork there, never by changing script
logic or borrowing a protagonist. Yingruo, Flora and Namrata use the supplied
photo references. Yingruo is a WOMAN with BLACK hair and no facial hair; her v3
sheet supersedes the wrong earlier masculine/brown-haired art and prompts.
Flora is short blonde, centre in the group photo/top-right in
the star photo. Friso is an explicitly authorised placeholder, not a final likeness.
Unnamed Graduates and Yingruo's unnamed belayer await references/art; keep their
bindings and positions but never invent visible people for them.

Script direction actions and dialogue.stage metadata own event cues/timing.
SupportingStage draws independent actors, fixed holds, ropes, stove and bags;
MealAppearance and ReadingAppearance use whole registered poses. No fragmented
limbs, body stretching, per-frame fitting or whole-image clothing recolours.
Exactly one translation phone passes between adjacent Nur/Natsumi seats. Scene
scale and identity height factors apply once; ropes use the actual pose contacts.
The Long Walk uses a safe bench approach and a complete illustrated reading pose.

`scripts/script-source.mjs` strictly parses/validates YAML at BUILD TIME for both
Vite and the portable builder. Do not add a runtime parser or generated dialogue
source/cache. `content/masterScript.ts` binds typed source sections to existing
scene/interaction/memory IDs; ScriptedStory plays their ordered beats. Scene layout
and non-dialogue memory catalog metadata remain in worlds/. Save schema stays 6:
optional per-scene scriptSections preserves prior memories/visits/observations and
activityBests. Never wipe old saves or infer new script completion from old rewards.

## Current design

- Minimal UI: centered place title/subtitle and quiet Journey link. No boxed HUD,
  permanent instructions, bottom banner, preference/reset menu or reduced motion.
- Mark ordinary interactions with clear white rings (10/12 logical px radius).
  Travel uses literal < and >; activities use a ring with a central dot. Visible
  marks, pointer hits and actions share the same data; no invisible retired controls.
- Journey contains places, Go/Resume, Close and one small Test on/off.
  All known places are accessible in ordinary play. Test (T in Journey) remains
  session-only and never changes story completion or legacy saved IDs.
  ?review=1 and ?review=scale remain developer shortcuts. Do not remove the toggle.
- Text uses shared responsive measurement/wrapping. Long memory text scrolls;
  exact source-language dialogue and delivery notes must fit smaller windows too.

## Small shared implementation

Game owns session/progression/Journey state; Interface+tokens own UI.
platform/shared owns lifecycle/input/save/dirty rendering in both hosts; main.ts is
Phaser, standalone.ts is the portable host. Generated preview/PLAY.html is output.
No React, ECS, new engine, generic event bus or second portable implementation.
Static views skip redundant canvas/GPU uploads; add visible state to visualState.

Actor identity is readonly. Navigation targets MUST contain x/y only. Never spread
an Actor into a path or Object.assign a rich point onto an actor: that caused the
Amsterdam duplicate-Nur bug. Followers step aside continuously within safe bounds.

Actor.calibration/SceneScale remain the only sizing method, including contact
planes. Logical cells stay 176x256/pivot 88,246 and adult heights208/222. Raster
atlases are 2x (352x512 cells); drawCharacter normalizes source density. Do not
multiply human height or collision sizes by raster density.

scripts/build-cast.py is the ONE character compiler: distinct illustrated outfits,
whole illustrated faces/bodies, intact walking legs, complete seated/rear climbing frames, guests, portraits
and water/canoe art. Selected sources/prompts are indexed in docs/LIKENESS_SOURCES.md;
earlier refined and pixel sources remain provenance.
Do not restore old recolour builders. All four outfits must differ in garment shape;
Enrico sports clothes are a technical T-shirt, shorts, trainers and baseball cap.
Mirrored side walking only; keep identity, transparent margins and equipment grips.
Walking legs must use intact independent source contours with one shoe each;
inspect isolated legs and the full gait for thigh-width jumps or fixed skin ledges.
Keep clothing hems intact above moving legs. Seated cells use dedicated complete
illustrations, never rotated walking pieces or skin-colour-selected hand chips.
Keep the sports cap silhouette
and keep the complete head/neck drawing. Never paste a face/head patch from a
different pose: it introduced forehead seams and a cut rear-neck ledge.

## Current activity direction

All four activities use arrow keys/WASD in their explicit timing context, with
roughly 650-740ms cue spacing and 40-cue introductions. Score rewards exact timing;
wrong/offbeat/missed inputs deduct modest points with a zero floor. Keep the HUD
to the cue lane plus two quiet Score/Best fields. Best is per activity, saved only
for completed manual runs. Optional schema 6 activityBests must preserve old saves;
assist/skip cannot create records or gate memories behind dexterity.

The optional protagonist activity uses dedicated rear-view whole-body sequences for BOTH Nur
and Enrico, on a render-only 1.9x wall close-up. No live rope, belayer or authored
route holds at this stage. Render one complete illustrated frame; never assemble
walking limb fragments, rotate body parts, mirror a side view or crossfade bodies.
Successful timing advances a short complete-body move and ascent; misses hold.
The rear view is a climbing-only exception to the mirrored side-view walking rule.
The separate scripted friends in the same hall DO have attached ropes, a belayer
and four fixed wall contacts. Do not apply the activity's rope-free rule to their
story event or add their equipment to the separate timing close-up.

## Preserve personal content

Keep 17 settings, legacy memory IDs, personal content and the relationship outcome.
The latest authorised book/home edits belong in YAML; no new collection rewards.
Schema 6 saves retain memories/visits/observations; never wipe them to simplify code.
Nur surfs; Enrico windsurfs; Toya is canoeing. Castle is London's climbing centre.
Vonder sofa blue; Amsterdam green leather+matching footstool; Turin glass table.
Canonical people: Nur, Enrico, Giulia, Yugo, Natsumi, Naru. Jugo/Hugo mean Yugo.
Naru remains a child in a high chair. Translation is respectful offline script.
Keep approved environments and painted crowds; live cast/props/UI remain independent.
The master script controls story wording; unresolved chronology/photos/personal
letter remain user content, not invented. Its final-message direction is a gap,
not permission to write the letter. Memory catalogs retain their existing copy;
known conflicts with the master are listed in docs/SCRIPT_INTEGRATION.md.
Activities are optional, timestamp-driven and pause under Journey/blur; no dexterity
story gate, water walking, combat, accounts, multiplayer or new destinations.

## Work and verify

Preserve user Git changes and personal references.
Verified retired files/evidence are under .tools/archive; browser profiles can hold
saves and are not disposable. No deployment or paid API without authorisation.
The supplied photographs were authorised references for the requested built-in
imagegen work; never bundle originals or send them to unrelated services.
Keep package.json, lockfile and the single tsconfig: they are required tooling.
The Explorer hides generated bulk and nests essential configs, transparently.

npm run dev: strict loopback 5173, preview 4173. F5 selects **NE — Edge** and uses the native Windows launcher
and readiness task. Stop only the managed server you own, never a random listener.
Run npm run check, build, build:portable and actual localhost/portable browser
routes. Inspect fresh images AND recordings, including all outfits/seating/sports.
Current cast/motion/interaction evidence: tests/results/declutter, with exact artifact scope in
docs/TEST_REPORT.md. Earlier art-refinement/anatomy/climbing/activity/scale reports
remain historical. Never present a test count as proof of aesthetic quality.
