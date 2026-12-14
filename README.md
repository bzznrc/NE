# Nur & Enrico

A personal browser game for Enrico and Nur, across 17 existing settings.
The shared technical identity remains NE (`ne.v06` saves).

## Run

Use Node 22.19+ or 24. `npm ci` installs the locked dependencies.

```powershell
npm run dev
```

Open http://127.0.0.1:5173/. F5 selects **NE ? Edge** using the existing
managed Windows launcher. `npm run dev:stop` stops only that managed server.
A local Node fallback is available through `scripts\npm-windows.cmd dev`.
`npm run build` creates `dist/`; `npm run preview` serves it on strict loopback
4173. `npm run build:portable` creates the self-contained `preview/PLAY.html`.
Both hosts use the same simulation, input, rendering and single HTML template.

Runtime images use verified lossless PNG/WebP files from the static asset map.
Only registered assets are shipped. The character compiler keeps complete bodies
and packs repeated gait poses once; authoring sources remain outside the builds.
See [the visual asset audit](docs/VISUAL_ASSET_AUDIT.md) and
[artwork/prompt index](docs/V2_ART_SOURCES.md).

## Play

The title opens over Piazza della Pomposa. **New Game** starts with the Modena
arrival and asks before replacing an existing game. **Continue** resumes the
saved visit. **Journey** opens the place list, including the later Vonder visit.

WASD/arrows or click to walk. Choose an action from the bottom center of the
screen, or press E/Space/Enter nearby. Click the dialogue or press E to advance.
Completed actions leave the row for the current visit. Returning to a place
brings back its choices. The replay icon restarts the current stop from its
arrival while keeping saved progress and best scores.
The fixed edge chevrons follow the authored route, including during scene dialogue.
First arrivals with an opening sequence start automatically. The book icon opens
Journey, which is also available with J/M/Escape. Journey visits any place freely
and contains a session-only Test toggle. The route has 17 maps,
a later Vonder revisit after Japan, and a black-screen Uniqlo call after Tenerife.
Optional activities never gate travel, conversations or existing memories.

- In the **Vonder** game, Nur uses A/D to move and W to jump. Enrico uses
  left/right to move and up to jump.
  Stand on one another to reach the switch, raise the lift and reach the exit together.
  Get both players onto the ledge to establish a checkpoint before the final jump.
- At **Castle**, Nur climbs. Select hands with 1/2 or feet with 3/4, or tap a
  limb in the stance controls. Use the arrows to
  reach a neighbouring hold or click any physically reachable point for the
  selected limb. Space releases or regrips. Feet slip faster on the bare wall,
  and taking two limbs off the colored holds triggers a belayed fall.
  When she reaches the top, the view returns to the hall and Enrico speaks.
  Maintain support and balance; Enrico catches falls on the top rope.
- On **Lake Toya**, Enrico presses A and Nur L, alternating to build momentum.
  The screen shows whose stroke comes next. Two consecutive strokes from one
  person rock the boat, and three capsize it.
- In **Tenerife**, each beach sport has its own action. Nur surfs with left/right
  to lean and up/down to move into the bright shoulder. Enrico windsurfs with
  left/right steering and up/down sail trim to follow the course to the buoy.
  WASD also works for both sports.

Click Start or press Enter to begin an activity. R retries and X leaves.
Journey/focus loss pauses the activity
and releases held inputs. Best scores are saved only after completed manual runs.

## Music

Italy introduces the eight-bar piano theme. The UK, Vietnam, Japan, Tenerife
and Amsterdam play the same tune with their own rhythm, harmony and instruments.
Music starts on a click or keypress, fades with scene travel and keeps its
place across scenes in the same region. The music note beside Replay and Journey
toggles the score. Press V to toggle it from anywhere, including Journey.
The game remembers that choice independently of progress.

## Content and architecture

[`src/content/story-script-v2.yaml`](src/content/story-script-v2.yaml) is the
**only authoritative script**. Its exact dialogue, delivery notes, directions,
review statuses, gameplay briefs, `story_flow` and `interludes` drive the game.
WIP/TBD writing has no legacy replacement. The murder mystery's culprit, clues
and accusations remain unauthored; no deduction puzzle has been fabricated.
The Lake Garda photograph and final personal message await the author.

`scripts/script-source.mjs` strictly parses and validates YAML at build time for
Vite and portable export. No parser, generated dialogue cache, translation table
or fallback speech is shipped. `masterScript.ts` binds stable IDs;
`ScriptedStory.ts` plays sections; `Interlude.ts` plays non-explorable transitions.
`journey.ts` derives visits from the source flow, including Vonder's revisit.

`Game` owns session/save/navigation state, `GameplayController` the five distinct
activity simulations, and `ActivitySession` calibrated world contacts. Render
stages and `Interface` draw these states. `platform/shared.ts` owns lifecycle,
input setup and dirty rendering in both hosts. There is no second game engine.

One character compiler, `scripts/build-cast.py`, retains the registered pixel
family. Complete poses, independent props and SceneScale preserve proportions.
Missing friends' likenesses stay registered and invisible pending references.
Personal original photographs are not bundled.

Schema 6 reads valid `ne.v06`, then `no-expiration-date.v06`, then explicit v4
migration. Writes use only the canonical key and preserve legacy backups,
memories, visits, observations and unknown stable IDs. Optional route position
and completed-interlude fields distinguish the Vonder visits without migration.

## Verify

The [polish checklist](docs/POLISH_CHECKLIST.md) covers the Modena benchmark,
the all-settings contact sheet, motion recordings and the VS Code visual QA task.

`npm run check` runs source/playback, mechanics, save, navigation, geometry,
scale and artwork checks. Python 3.13 with the pinned `requirements-art.txt` libraries is used for artwork.
A workspace-local runtime is in `.tools/python-v2` (Pillow 13.0.0, NumPy 2.2.6).
Add it and the local Node directory to PATH when using this machine's fallback tools.

`npm run test:browser:script` exercises V2's exact source through actual pointer
and keyboard input. `npm run test:browser:activities` exercises the distinct
mechanics, failures, retries and navigation. Use `NE_URL` to select the developer
or production URL; `NE_HOST_KIND=portable` selects the exact exported file.
See [V2 implementation](docs/V2_IMPLEMENTATION.md), [script contract](docs/SCRIPT_INTEGRATION.md)
and [verification scope](docs/TEST_REPORT.md). Earlier reports are historical.

Run `npm run test:browser:smoke` with the game served locally for a quick check
of Modena startup, travel, shared saves and browser Back. The smoke check also
accepts a `file:` URL for the portable build through `NE_URL`.

`npm run test:browser:score` follows the route through the six arrangements and
checks the audible output, quiet interlude, focus recovery and mute preference.
