# Current V4 handoff — 23 December 2026

Use `src/content/story-script-v4.yaml` as the only story. Earlier route,
dialogue, entry and missing-art notes below are historical. The author’s
V4 request and this source supersede them. Read docs/SCRIPT_INTEGRATION.md,
docs/LOCATIONS.md and the current top of docs/TEST_REPORT.md. Keep the 17 maps,
18 visits, three mapless interludes and the two separate Vonder visits.
Barilla follows Hanoi before Osaka. In Modena, greet includes the montage
and Sirmione invitation. The weekend section plays automatically. Only
forward travel starts depart or Candice’s party-photo section. See
docs/PHOTO_WORKFLOW.md for the eleven illustrations awaiting local review.
Keep original photos and comparisons outside Git. Obtain author approval
before publishing the illustrations.
Keep the party roster intact. Jonathan speaks with Nur in party-friends.
The Amsterdam dinner exchange and shared smile end the story.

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

The Vonder TV is the only minigame. Keep simultaneous movement, head boosts,
lift, checkpoint and the shared exit readable. Elsewhere use the existing story
player, registered poses and short animations. Either paddle key moves the canoe
during dialogue. Both water rides and the belayed Castle ascent play on their own.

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
standing floor actors replace table seating and luggage staging. Enrico keeps his
grown hair and beard after the timelapse for the rest of that Turin visit.

Room actions use one fixed, centered bottom row of labeled choices. The choices
keep their authored world approaches, and route arrows stay visible and usable
in dialogue. Osaka keeps the physical phone and regular dialogue caption.
Enrico takes the Long Walk opening call standing on the path. Its optional Read Sapiens button starts the
separate reading interaction after exploration resumes. The book has an ochre
spine and two teal covers.

Castle stays in the full room during the ascent. Use the existing sports
outfits, belay rope and painted holds across the front and side walls.
Goblet uses the complete terrace painting and
repaired paving. Temporary stove and timelapse effects fade when they finish.
Successful Castle and Vonder activities fade back to the same room. Their V2
`activity_completion` entries own the settings and Enrico's exact climb line.
After a Vonder win, the couple high-five on the sofa, stand and return to exploration.

Current visual coverage: complete seated gaming grips, closed/open book poses,
and transient whole-body ice-cream poses in the current standing pixel style.
Do not restore separate controller,
book or cone overlays on empty hands. Canoe paddles draw behind the complete
craft/people illustration so fingers occlude shafts. Nur's Castle ascent alternates whole rear-facing poses in her sports atlas.

Each floor atlas stores six shared floor drawings. Nur's sports atlas also holds
her rear-facing ascent poses. Floor animation retains its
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

No fabricated WIP/TBD writing, final letter, missing
photograph or missing friend likeness. Approved party dialogue and pending actor
integration roles stay. Long Walk reading is silent and closes the book. Turin's
six-frame timelapse, stove gag and Osaka sushi theft use registered whole sources.

Read README, docs/LOCATIONS.md, docs/ARCHITECTURE.md, docs/SCRIPT_INTEGRATION.md,
docs/V2_IMPLEMENTATION.md and the current top of docs/TEST_REPORT.md. Existing
appearance/source/contact rules below apply where compatible with V2. Older
route, spoken reading and timing-activity descriptions are historical.

---

## Project continuity

V2 owns the route. The Castle hall precedes Japan. Tenerife follows the later
Vonder visit and leads into the Uniqlo call. Keep the existing memory IDs,
fixed route arrows, silent Sapiens reading and authored action row.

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

Read and write only the current `ne.v06` save. Keep in-game Continue and
replay working, including resuming an illustrated memory. Earlier releases
need no migration. Preserve progress when storage is unavailable.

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
Current recordings and screenshots are in docs/gameplay. See docs/TEST_REPORT.md for their scope. Earlier art-refinement/anatomy/climbing/activity/scale reports
remain historical. Never present a test count as proof of aesthetic quality.
