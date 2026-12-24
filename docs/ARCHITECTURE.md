# Shared runtime

One `Game`, `SceneRenderer` and `InputController` serve Phaser/Vite and the portable
host. `platform/shared.ts` owns lifecycle, asset loading, read-only `window.__NE__`
diagnostics and dirty rendering. `index.html` is the only host template;
`core/identity.ts` supplies the display title, NE, ne, ne.v06 and ne/dialogue-script/v1.
`TitleScreen` and `JourneyMenu` bind the same native controls in both hosts.
The Journey dialog uses a scrollable list of places between fixed controls.
The browser handles swipes, momentum and wheel input. `Game` keeps the
selected visit and pauses play. Scrolling alone never changes the selection.

## Story data

`content/story-script-v4.yaml` is the only script. `scripts/script-source.mjs`
parses strict YAML at build time, rejects duplicate keys, validates the 17 runtime
bindings, source beats, flow sections and interlude references, and embeds an
object plus source hash. There is no runtime parser or second dialogue source.

`masterScript.ts` binds source sections to world interaction IDs and builds
read-only dialogue views from those same beat objects. `ScriptedStory.ts` owns
ordered source playback, directions and scene staging. WIP/TBD
sections do not display fabricated text or empty interaction markers. Directions
remain nonspoken; unsupported artwork is recorded in the direction ledger.

`journey.ts` derives 18 visits from `story_flow`, using the same 17 scene IDs.
`Game.flowIndex` distinguishes Vonder gaming from the later Barilla visit.
`Interlude.ts` times the COVID, London and Uniqlo beats. `NarrativeStage.ts`
draws the shared calls, broadcast still, lighting, photos and cooking effects.
Each section has an explicit `entry`, `action` or `exit` trigger. The build
checks that order per visit. Only the forward arrow starts an exit.
Illustrated memories close an entry or exit using the regular story player.
`storyPhotos.ts` registers the ordered illustrations. The scene dissolve
guards each advance. Optional `currentVisit.photo` in schema 6 lets Continue
resume the displayed image. Existing memory rewards and IDs are unchanged.
Both kitchens include the appliances in the room painting.
Journey remains freely navigable and its Test toggle is session-only.

## Gameplay and rendering

`PlatformSession` tracks held keys and individual touch pointers independently.
Both feed the same movement and buffered jumps in `VonderPlatformer`. Each
corner uses the hit boxes drawn by `ActivityInterface`. Losing capture releases
one pointer. Pausing, falling or leaving the level clears all holds.
The level simulates both players, their shared lift and exit. `VonderStage`
draws the TV using the floor-atlas cast. Touch controls sit below the TV,
leaving the landing and lift visible.

`StageDirections` advances the canoe and the two optional beach rides inside
the ordinary script timeline. `JapanStage` and `CoastStage` place complete
illustrations on their calibrated water planes. The Castle renderer draws the three live routes
in the hall. A climber and belayer share one set of rope contacts. The upper
strands pass behind the climber and the guide hand, device, brake hand and
slack sit on the belayer’s plane. Only unused routes retain painted ropes.
Opening Journey or suspending the game freezes these presentations.

`Interface` and `tokens` own dialogue, replay, scene buttons
and route arrows. Fixed markers stay aligned as choices disappear. Touch
labels and mouse tooltips share the button text. Tapping the label or the icon starts the same action. In Vonder each guest chat
uses a speech bubble at its authored marker. Drawing and pointer input share
the same bounds. The two approach points stay in the open aisle and the
actors keep their left-to-right order as they walk. Navigation endpoints
contain only x/y. Both hosts center the complete painting at its native aspect
ratio. A flat matte fills any space outside the playfield.

`SceneForeground` draws a depth-sorted silhouette from the original room
painting when the cast passes behind a painted prop. The same clipping helper
handles Osaka’s table, glasses and high-chair tray. `SceneContacts` draws
feathered shadows at the measured furniture, cushion, floor and water contacts.

`SceneScale` is the sole human/contact scale. Raster density is normalized once;
body proportions never derive from a sail or a crouched bounding box. The single
`build-cast.py` preserves registered source art, full poses and source provenance.
Supporting characters have stable roles, reference status and independent props.
Friso and Ale have reference-based dinner and reaction poses. Sixteen friends
use full standing poses at the party. The birthday roster is checked against
the actors on entry, during the three chats and Candice’s invitation and on return. Captions, speech
announcements and the turn toward a guest use the same speaker name.
The original `yingruo-belayer`
ID now binds Alessia. The two complete belay stances use the empty margins
of Namrata’s sheet. Turin’s five consecutive drawings use the ordinary
floor cell and foot pivot. The fifth drawing is also the walking master.

The cast review reads the live sheet rectangles, normalizes each pose to
its registered adult scale and compares the *painted* width of each band
to the two standing leads. See [the review procedure](POLISH_CHECKLIST.md).

`SceneEffects` tracks prop use separately from dialogue and animation playback.
An effect stays fully visible while held or active. A cue that leaves the effect
behind releases it to the scene and starts a three-second fade on the simulation
clock. An owner that carries or stows a prop ends its stationary appearance at
the change of pose. The incoming call uses the interlude clock. Journey and blur pause the clock, and travel or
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
On supporting browsers the player requests the playback audio session
before creating its first context. Mute and focus loss release the request.
Trusted touch-end events can resume the same clock even without a click.

## Save continuity

SaveStore reads and writes schema 6 under `ne.v06` only.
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
