# NE — current handoff

Current appearance brief: `docs/LIKENESS_PASS.md`; shared pixel style:
`docs/ART_REFINEMENT.md`. The one `scripts/build-cast.py` selects
`art-source/characters/likeness/`, retaining the preceding pixel sources for
unchanged guests, Friso and family meals. Exact prompts: `docs/LIKENESS_SOURCES.md`.
See `docs/TEST_REPORT.md` for current verification scope.

Read README.md, docs/LOCATIONS.md, docs/ART_DIRECTION.md, docs/SCENE_SCALE.md,
docs/STORY_BIBLE.md, docs/POLISH_PASS.md and docs/TEST_REPORT.md first.
Latest explicit user direction supersedes historical notes in docs/HISTORY.md.

## Product identity and save continuity

NE is the full game name, not an abbreviation to expand. `src/core/identity.ts`
owns GAME_NAME (`NE`), GAME_SLUG (`ne`), SAVE_KEY (`ne.v06`) and SCRIPT_SCHEMA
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

`src/content/story-script.yaml` is the ONLY source for dialogue and scripted
scenes in all 17 settings. All dialogue edits belong there. Preserve its exact
wording, languages, punctuation, speakers, order, optional interactions, delivery
notes and stage directions; do not add code-side translations, fallback speech or
replacement finale text. Older scripts and this repository's historical personal
notes cannot override it. Directions are nonspoken beats; enact them where
supported and record unsupported staging explicitly, never turn them into speech.
See docs/SCRIPT_INTEGRATION.md for bindings, implemented actions and unresolved gaps.

The latest approved changes set Nur's party to January 2025 and make the Modena
photograph the LAST Amsterdam placement. Spoken dialogue is unchanged. Preserve
those explicit exceptions when comparing the original supplied Draft 2 document.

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
MealAppearance and PlacementAppearance use whole registered poses. No fragmented
limbs, body stretching, per-frame fitting or whole-image clothing recolours.
Exactly one translation phone passes between adjacent Nur/Natsumi seats. Scene
scale and identity height factors apply once; ropes use the actual pose contacts.
Amsterdam uses safe approaches and measured palms, with short table releases.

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
- Journey contains places/memories, Go/Resume, Close and one small Test on/off.
  Test (T in Journey) unlocks travel for this session only; it grants no memories,
  rewards or story completion. Turning it off restores ordinary progression.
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

Keep 17 settings, 18 memory IDs, dialogue/memory content and the relationship outcome.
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

No Git metadata was supplied. Preserve user changes and personal references.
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
Current cast/motion evidence: tests/results/likeness, with exact artifact scope in
docs/TEST_REPORT.md. Earlier art-refinement/anatomy/climbing/activity/scale reports
remain historical. Never present a test count as proof of aesthetic quality.
