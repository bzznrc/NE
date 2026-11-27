# NE

A personal browser game for Enrico and Nur: 17 settings, one relationship story.
NE is the complete game name. `src/core/identity.ts` owns its shared technical
identity; story wording and stable scene, character and memory IDs are separate.
The interface is deliberately quiet: a centered place title, a Journey link and
small contextual actions. Journey holds places and their memories in one view.

## Run on Windows

Use Node 22.19+ or 24 and npm. Dependencies are locked in package-lock.json.

```powershell
$env:NODE_USE_SYSTEM_CA = '1'
npm ci
npm run dev
```

Open http://127.0.0.1:5173/. Changes refresh automatically. The certificate setting
uses Windows' trusted CA store (needed by this machine's proxy); it disables no
validation. This workspace also has a portable Node under .tools; if npm is absent
from PATH, use `scripts\npm-windows.cmd dev`. Press F5 with
**NE — Edge** selected. It waits for the server
and uses Edge at 5173.
Stop an existing server before F5; strict ports prevent stale/duplicate listeners.
Ctrl+C or npm run dev:stop closes only the managed server.

npm run build creates dist/. npm run preview serves it at 127.0.0.1:4173.
npm run build:portable regenerates preview/PLAY.html for offline Edge/Chrome.
Both use the SAME simulation, input, UI, scale and rendering policy. All essential
assets are local. `index.html` is the one host document for Vite and the portable
builder; shared `applyIdentity` fills its game-name tokens. Do not edit generated HTML.

## Play

- WASD/arrows or click to walk; E/Space/Enter to interact or advance dialogue.
- J/Escape opens/closes Journey. M opens the current place's memories there.
- Journey: up/down selects a place, Enter visits; left/right browses memories.
- At Castle/Toya, T enters the optional activity. Practice with Left/A, then follow
  all four arrow cues (or WASD). Finish and Leave stay small; R retries and G assists. X exits.
- Tenerife: the board/water interaction plays the master-script introduction,
  then starts Nur surfing; E or the small turn link gives Enrico his windsurfing turn.

Ordinary play honors earned progression. Open Journey and switch the small **Test**
toggle on (or press T there) to visit all 17 places. It grants no memories/rewards,
resets when the game reloads and can be switched off to restore normal locks.
?review=1 enables it on launch; ?review=scale adds labelled pose inspection.
F3/F4 show developer bounds/references. Clear open white rings mark interactions; larger < and > marks sit at fixed screen edges.
Point labels/tooltips are removed and nearby points are separated.
Climbing, paddling and water activities use a ring with a central dot.
There is no preferences/reduced-motion/reset menu. Existing schema 6 saves retain
memories, observations and visits; the old optional setting is ignored safely.
Source sections remember their completion without replaying rewards. Opening and
closing Journey preserves the underlying dialogue or seated state.

New saves use `ne.v06`. Loading prefers a valid save there, then a valid
`no-expiration-date.v06` backup, then the explicit old v4 migration. Legacy keys
remain available for recovery; renaming the game does not erase progress.

## Edit the game

- src/core/identity.ts: the game name, technical slug, canonical save key and
  script-schema identifier. Use this shared module instead of copying branding.
- [src/content/story-script.yaml](src/content/story-script.yaml): the single source
  for every dialogue line and scripted scene across all 17 settings.
- src/content/masterScript.ts + ScriptedStory.ts: typed scene bindings and ordered
  playback; StageDirections.ts adapts scripted actions to the existing game.
- src/content/worlds/: geometry, interactions, memory catalog metadata and links.
- src/content/sceneHelpers.ts: small location/interaction constructors.
- src/content/journey.ts: explicit provisional route and ordinary access rule.
- src/content/scaleProfiles.ts: two measured adult-height references per plane.
- src/actors/: registered appearance/outfits/rigs and distance-based movement.
- src/activities/: one timing controller, contact routes and scene adapter.
- src/ui/Interface.ts + tokens.ts: one UI and shared drawing helpers.
- src/core/Game.ts: session/progression, dialogue and activity dispatch.
- src/platform/shared.ts: common lifecycle and paint-only-when-changed policy.
- src/main.ts: thin Phaser entry; platform/standalone.ts: portable entry.

Edit dialogue only in the master YAML. Keep exact source-language wording,
punctuation, speakers, sequence, optionality, delivery notes and directions;
there is no separate Italian/English translation dictionary. Directions trigger
staging, pauses or placement input rather than appearing as spoken dialogue.
`scripts/script-source.mjs` validates and compiles the same YAML for Vite and the
portable export, using a locked build-time parser with no runtime CDN/parser.
Do not edit generated dialogue copies or restore the removed legacy story classes.
See [script integration](docs/SCRIPT_INTEGRATION.md) for the compact binding/edit
procedure and acknowledged staging/chronology gaps. Historical story notes are
background references subordinate to the master.

## Check changes

npm run check runs typechecking and all unit/art checks.
npm run build creates the production build; npm run build:portable regenerates
the offline export. Individual test:* commands remain available.

With the dev server running: npm run test:browser, test:browser:journey,
test:browser:activities, test:browser:scale (or python tests/review_v09.py).
`npm run test:browser:script` verifies all 17 settings against the current master,
including exact speech/directions, optional sections, saves and smaller layouts.
`npm run test:browser:events` records the four scripted rooms, checking real
rope/hand/prop contacts, source timing, safe interruption and completion.
The focused rear-climbing review is npm run test:browser:climbing.
Playwright uses installed Edge on Windows. Python/Pillow/NumPy support art checks.
The current appearance/cast evidence belongs in `tests/results/likeness/`.
The preceding visual refinement is retained in `tests/results/art-refinement/`.
The preceding scripted-event pass's screenshots, recordings, all-scene source traversal and
regression results are in `tests/results/scripted-events/`. Earlier anatomy,
climbing, activity, cast and scale evidence remains in its historical folders.
The NE identity/save pass has its own fresh evidence in `tests/results/ne-rename/`.
Browser runners use `NE_URL`, `NE_HOST_KIND=portable` and their `NE_*_OUTPUT`
controls; the read-only runtime diagnostic is `window.__NE__`.
See docs/TEST_REPORT.md for exact commands, measurements and verification limits.

Read AGENTS.md before extending. All 17 scene IDs and 18 memory IDs are preserved.
The supplied master replaces earlier dialogue without rewriting its content.
Photos remain labelled illustrations. The Amsterdam unpacking/photo sequence is
implemented; its final personal message is still the source's unwritten direction.
Known chronology and catalog-caption conflicts are flagged, not resolved by code.
The refined cast, including guests/water poses, is integrated; no personal letter
or destination has been invented.

Castle has dedicated Yingruo/Flora/Namrata reference-based poses; Turin has Friso's
requested cooking placeholder and registered dinner seats. Osaka has whole
eating/drinking/phone/care poses. Amsterdam objects use complete reaching poses
and the Modena photograph is the final placement. The birthday is January 2025.
Unnamed Graduates and Yingruo's belayer still need references/artwork.
Enrico's Turin arrival now uses complete carrying/lowering/release drawings.
Yingruo is a woman with black hair; her corrected v3 sheet and fresh Castle evidence
are recorded in `tests/results/yingruo-correction/`.

For character edits use `src/actors/SupportingCharacters.ts` (identity/status),
`src/actors/supportingArt.ts` (whole drawing bounds/pins) and source sheets/prompts
under `art-source/characters/supporting/`. The existing `scripts/build-cast.py`
copies these sheets reproducibly. MealAppearance/PlacementAppearance register
context poses; the YAML owns when they act. References can change without an
event rewrite. Original reference photographs are not runtime assets.

## A smaller working project

package.json, package-lock.json, tsconfig.json and vite.config.ts are essential:
commands/dependencies, reproducible versions, type safety and local build/server
configuration. The redundant second TypeScript config is gone. VS Code nests the
remaining configs and hides generated exports, dependencies, caches and test media.
These exclusions change the view, not disk usage. Old handoffs are consolidated in
docs/HISTORY.md; verified originals are in .tools/archive. About 563 MiB of disposable
caches and byte-verified duplicate backups were removed; browser profiles/saves and personal references stay.

Selected character source: art-source/characters/likeness; one compiler: scripts/build-cast.py.
The current [appearance brief](docs/LIKENESS_PASS.md) and [source index](docs/LIKENESS_SOURCES.md)
cover hair, glasses, clothing and helmet removal. The shared [art brief](docs/ART_REFINEMENT.md)
defines the restrained pixel style, motion, navigation and Castle wall treatment.
Earlier sources remain intact; unchanged guest/family/Friso art still uses its pixel sheets.
walking-source.png exposes both complete legs/shoes for clean gait extraction;
No pasted head/face patches are used. seated.png supplies whole
seated bodies, with chair-contact pins in seated.json. No rotated walking legs
are used for sitting.
Runtime atlases contain registered 2x pixel artwork with unchanged logical scale and four distinct
wardrobes. art:characters rebuilds the whole cast; art:contact-sheet makes review sheets.
The developer and portable versions share exactly the same models and interaction UI.

## Activities

Cues now arrive about every 0.65-0.74 seconds. Match any of the four arrow directions
at the marker: exact timing earns 1000 points, with fewer points farther from centre.
Wrong/offbeat/missed inputs deduct a little; Score never goes below zero. Best is
saved locally per activity after a completed manual run; assisted/skipped runs do
not replace it. Existing memories/visits and schema 6 saves remain compatible.
Climbing uses dedicated eight-pose rear-view sprites for both protagonists on the
zoomed wall. Each frame is a complete illustrated body, without a live rope or
authored route holds. Successful cues advance the pose and ascent together.
Sources are pixel/nur-climb-rear.png and enrico-climb-rear.png under
art-source/characters; scripts/build-cast.py registers their complete frames.
