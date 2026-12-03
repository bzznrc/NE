# Shared runtime

One `Game`, `SceneRenderer` and `InputController` serve Phaser/Vite and the portable
host. `platform/shared.ts` owns lifecycle, asset loading, read-only `window.__NE__`
diagnostics and dirty rendering. `index.html` is the only host template;
`core/identity.ts` supplies NE, ne, ne.v06 and ne/dialogue-script/v1.

## Story data

`content/story-script-v2.yaml` is the only script. `scripts/script-source.mjs`
parses strict YAML at build time, rejects duplicate keys, validates the 17 runtime
bindings, source beats, flow sections and interlude references, and embeds an
object plus source hash. There is no runtime parser or second dialogue source.

`masterScript.ts` binds source sections to world interaction IDs and builds
read-only dialogue views from those same beat objects. `ScriptedStory.ts` owns
ordered source playback, directions and scene staging. WIP/TBD and pending-photo
sections do not display fabricated text or empty interaction markers. Directions
remain nonspoken; unsupported artwork is recorded in the direction ledger.

`journey.ts` derives 18 visits from `story_flow`, using the same 17 scene IDs.
`Game.flowIndex` distinguishes Vonder gaming from the later Barilla visit.
`Interlude.ts` plays Uniqlo source beats on black; it creates no location.
Journey remains freely navigable and its Test toggle is session-only.

## Gameplay and rendering

`activities/GameplayController.ts` contains five small physical simulations:
local cooperative platforming, four-limb climbing, alternating two-player canoeing,
surf balance/position, and windsurf steering/trim. They share timestamp/pause/input
lifecycle, not game rules. Substeps stabilize integration. OS key repeat cannot
produce extra jumps, grips or paddle strokes. `ActivitySession` maps real progress
to the existing world contact planes and persists completed manual best scores.

`ActivityStage` draws the original TV platformer and actual wall contacts/rope;
`CoastStage` draws the two independent water sports; `JapanStage` draws actual
paddle strokes and capsize. World actor identities stay readonly and navigation
endpoints contain only x/y. `Interface` and `tokens` own responsive text, Journey,
replay, bottom-centered action choices and fixed edge arrows. A screen choice
routes to its authored world approach. Activity UI has concise contextual
controls. `ViewportFill` extends the scene perimeter into the free viewport
space outside the proportional playfield. That space is decorative and does
not participate in pointer hit testing.

`SceneScale` is the sole human/contact scale. Raster density is normalized once;
body proportions never derive from a sail or a crouched bounding box. The single
`build-cast.py` preserves registered source art, full poses and source provenance.
Supporting characters have stable roles, reference status and independent props.
Missing likenesses remain invisible; replacing art does not rewrite story logic.

`SceneEffects` tracks prop use separately from dialogue and animation playback.
An effect stays fully visible while held or active. A cue that leaves the effect
behind releases it to the scene and starts a three-second fade on the simulation
clock. An owner that carries or stows a prop ends its stationary appearance at
the change of pose. The same lifetime rules drive room effects, the stage pan
and the incoming call display. Journey and blur pause the clock, and travel or
replay creates fresh effect state for the next arrival.

## Save continuity

SaveStore keeps schema 6 and prefers valid canonical `ne.v06`, then legacy v6,
then explicit v4 migration. It writes only the canonical key and retains backups.
Unknown stable scene/memory/observation/section IDs survive. Optional
`activityBests`, `storyFlowIndex`, `completedInterludes` and per-scene
`completedActions` tolerate missing or malformed fields without discarding
recoverable progress. `completedActions` records completed optional activities
and user-selected entry repeats. Every arrival uses its own completion state
for visible choices. Saved entry completion prevents automatic openings from
repeating on ordinary travel. Replay begins from the authored spawn and plays
the opening again. Save merges retain the accumulated progress.

Fresh launches open the original Modena arrival and load progress independently
of the saved location. Ordinary saves update scene checkpoints and merge the
accumulated progress from disk. Lifecycle saves retain the existing checkpoints.
A browser Back cache restore continues the live session, with input released on
suspension and the frame loop resumed on return.

Visible state participates in `platform/shared.visualState`; static views skip
redundant canvas uploads. Both builds use these same modules and assets.

Runtime image paths are selected in `content/runtimeImageFormats.ts` and indexed
in `docs/RUNTIME_ASSETS.json`. Vite emits exactly the registered asset set; the
portable builder embeds that same set with its actual MIME types. Atlas packing
is shared with the one character compiler through `actors/atlasLayout.ts`.
`scripts/verify-delivery.mjs` compares the served production bytes and portable
embeds against the current map. Source art and offline review metadata are not
part of the delivered image set.
