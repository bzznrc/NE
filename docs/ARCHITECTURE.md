# Shared runtime

One `Game`, `SceneRenderer` and `InputController` serve Phaser/Vite and the portable
host. `platform/shared.ts` owns lifecycle, asset loading, read-only `window.__NE__`
diagnostics and dirty rendering. `index.html` is the only host template;
`core/identity.ts` supplies the display title, NE, ne, ne.v06 and ne/dialogue-script/v1.
The host template's native title buttons are bound by `TitleScreen` in both hosts.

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

`activities/GameplayController.ts` runs the five physical activities on one
clock with shared input, pause, failure and retry. `VonderPlatformer` owns the
local two-player level and lift. Climbing has four independent contacts, canoeing
has alternating strokes, surfing has balance and wave position, and windsurfing
has course and sail trim. Substeps stabilize integration. OS key repeat cannot
produce extra jumps, grips or paddle strokes. `ActivitySession` maps real progress
to the existing world contact planes and persists completed manual best scores.

`VonderStage` draws the TV level with the shared cast and gait. `ClimbStage`
draws the wall, contacts and rope from the simulated stance. `CoastStage` and
`JapanStage` share water effects driven by speed, paddle contacts and falls.
The renderer takes one activity snapshot per painted frame. `ActivityInterface`
owns the common Start, Again and Leave controls. `Interface` and `tokens` own
responsive dialogue, Journey, replay, bottom-centered choices and fixed route
arrows. A screen choice routes to its authored world approach. Actor identities
stay readonly and navigation endpoints contain only x/y. `ViewportFill` extends
the scenery into decorative space around the proportional playfield.

`SceneForeground` draws a depth-sorted silhouette from the original room
painting when the cast passes behind a painted prop. The same clipping helper
handles Osaka’s table, glasses and high-chair tray. `SceneContacts` draws
feathered shadows at the measured furniture, cushion, floor and water contacts.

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

## Music

`audio/score.ts` defines Italy's eight-bar theme and the five variations of the
complete melody. The variations adapt the harmony, instrumentation and meter.
`renderScore.ts` renders stereo loops through Web Audio and carries room tails
across the loop boundary. The shared session selects the arrangement from the
scene’s world ID. Italy combines Modena and Turin, and the UK combines Windsor,
Wembley and Castle. Scene changes and replays in the same region share one
continuous music clock. `MusicPlayer` eases the score down during departure
and back up during arrival using the visual transition's timing. It prepares
a new regional loop during departure and fades it in when ready. Music sits
lower during dialogue and Journey, and the Uniqlo interlude is silent.
Both hosts use the same playback and persist mute separately from schema 6.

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

Fresh launches open the title. New Game starts at Modena and asks before replacing
a save. Continue resumes the checkpoint and the current visit's consumed choices.
Journey offers all route stops from the title. Ordinary saves merge accumulated
progress from disk. A confirmed restart changes the save generation so that an
older open tab cannot repopulate the new game. Lifecycle saves retain checkpoints.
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
